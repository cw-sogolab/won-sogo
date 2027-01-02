// 成績ノート + 帰宅クイズ 서버 (Supabase Edge Function). 화면은 예전 Apps Script 웹앱과 똑같이 {action, payload} 를 POST 합니다.
// 규칙은 전부 engine.js(= core.js + logic.js)에 있고, 여기는 Postgres·Storage 에 연결만 합니다.
import postgres from "npm:postgres@3.4.4";
import { createClient } from "npm:@supabase/supabase-js@2";
import { Logic } from "./engine.js";
import { makeRunner, pollCheck, kstNow } from "./pgstore.js";
import * as quiz from "./quiz.js";
import { makeStorage } from "./photostore.js";
import * as files from "./files.js";
import * as notice from "./notice.js";
import * as telegram from "./telegram.js";
import * as seen from "./seen.js";
import { guard, hit, ipOf } from "./limit.js";

const sql = postgres(Deno.env.get("SUPABASE_DB_URL")!, { max: 4, prepare: false, idle_timeout: 20 });
const q = (text: string, params: unknown[] = []) => sql.unsafe(text, params as never[]) as Promise<Record<string, unknown>[]>;
const tx = <T>(fn: (qq: typeof q) => Promise<T>) => sql.begin((t) => fn((text, params = []) => t.unsafe(text, params as never[]) as never)) as Promise<T>;

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const BUCKET = "hw-photos";
const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const bytesToB64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const supaStorage = {
  async upload(path: string, mime: string, b64: string) {
    const { error } = await sb.storage.from(BUCKET).upload(path, b64ToBytes(b64), { contentType: mime, upsert: true });
    if (error) throw new Error("사진을 저장하지 못했어요: " + error.message);
  },
  async remove(path: string) { await sb.storage.from(BUCKET).remove([path]); },
  async download(path: string) {
    const { data, error } = await sb.storage.from(BUCKET).download(path);
    if (error || !data) return null;
    return { mime: data.type || "image/jpeg", b64: bytesToB64(new Uint8Array(await data.arrayBuffer())) };
  },
};
// 사진: kv_props 에 PHOTO_URL·PHOTO_KEY 가 있으면 선생님 구글 드라이브, 없으면 Supabase Storage
const storage = makeStorage({ q, fallback: supaStorage });
// 자료실 PDF: 비공개 버킷 materials. 올리기·받기는 화면이 서명 주소로 Storage 와 직접 주고받음(큰 파일이 함수를 거치지 않게)
const DOCS = "materials";
const blobs = {
  async ensure() {
    const { error } = await sb.storage.createBucket(DOCS, { public: false, fileSizeLimit: files.MAX_BYTES, allowedMimeTypes: ["application/pdf"] });
    if (error && !/exist/i.test(error.message)) throw new Error("자료 저장소를 만들지 못했어요: " + error.message);
  },
  async uploadUrl(path: string) {
    const { data, error } = await sb.storage.from(DOCS).createSignedUploadUrl(path);
    if (error || !data) throw new Error("올리기 주소를 만들지 못했어요.");
    return data.signedUrl;
  },
  async size(path: string) {
    const { data } = await sb.storage.from(DOCS).list("", { search: path, limit: 1 });
    return data && data.length && data[0].name === path ? Number(data[0].metadata?.size || 0) : 0;
  },
  async url(path: string, name: string) {
    const { data, error } = await sb.storage.from(DOCS).createSignedUrl(path, 300, { download: name });
    if (error || !data) throw new Error("파일을 찾지 못했어요.");
    return data.signedUrl;
  },
  async remove(path: string) { await sb.storage.from(DOCS).remove([path]); },
};
// 이 파일은 개발판 서버(api)용. 본판 서버(api-prod)는 tools/promote.sh server 가 이 폴더를 통째로 복사하면서 아래 한 줄만 true 로 바꿈.
const IS_PROD = false;
// 본판 서버에서 숨길 번호 = 설정(kv_props) DEV_ONLY (쉼표로 구분, 개발판에서만 쓰는 QA 계정). 60초 기억
let hideMemo: { at: number; set: Set<string> } | null = null;
async function devOnly(): Promise<Set<string> | null> { return IS_PROD ? await qaSet() : null; }
// 퇴근 미션 랭킹·통계 같은 집계에서는 개발판에서도 QA 계정을 뺌 (2026-12-05 선생님)
async function qaSet(): Promise<Set<string>> {
  if (hideMemo && Date.now() - hideMemo.at < 60000) return hideMemo.set;
  const r = await q("select v from public.kv_props where k='DEV_ONLY'");
  const set = new Set(String(r.length ? r[0].v : "").split(",").map((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "")).filter(Boolean));
  hideMemo = { at: Date.now(), set };
  return set;
}
// 요청마다 새 러너 — 러너 안의 「읽어 둔 표」를 겹친 요청끼리 같이 쓰면 서로 지워서 저장이 실패하거나 꼬임 (2026-11-30)
const run = async (action: string, payload: unknown, opt?: Record<string, unknown>) => makeRunner({ Logic, q, tx, storage, hide: await devOnly(), prod: IS_PROD }).run(action, payload, opt);
const KO = /^[가-힣「]/;   // 우리 코드가 낸 안내 문구만 그대로 보냄. 그 밖의 오류(SQL 등)는 속 내용을 내보내지 않음
const errText = (e: unknown) => { const m = String((e as Error)?.message || e); return KO.test(m) ? m : "서버에서 문제가 생겼어요. 잠시 뒤에 다시 해 주세요."; };
const WRITES = new Set(Logic.WRITES);
/* 매일 DB 백업 (2026-12-01 선생님): 모든 표를 JSON 하나로 → gzip → 사진 창고(선생님 드라이브)의 「DB백업」 폴더. 사진 창고가 없으면 Supabase Storage.
 * 파일 이름 won-sogo-YYYYMMDD.json.gz (한국 날짜), BACKUP_KEEP_DAYS 지난 같은 이름 파일은 지움. 학생 정보가 들어 있으니 공개 장소(저장소·Actions 결과물)에 두지 않음 */
const BACKUP_TABLES = [...new Set([...Object.keys(Logic.TABLES), ...Object.keys(Logic.READONLY || {}), "접속기록", "질문", "캐릭터", "별구매"])];
// 설정·자료실 목록·달별 수강생·공지(kv_props)도 담음 (2026-12-23). 비밀번호와 열쇠는 빼고 — 잃어버리면 새로 정하면 됨
const BACKUP_SKIP = ["ADMIN_PASSWORD", "CRON_KEY", "PHOTO_KEY", "QUIZ_KEY", "TG_CODE"];
const BACKUP_KEEP_DAYS = 30;
const BACKUP_DIR = "db-backup";   // 드라이브 「일공_사진」/db-backup — 사진 창고는 폴더 이름에 영문·숫자만 받음(2026-12-02: 「DB백업」이라 매일 실패했음)
const kstDay = (ms: number) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
async function backupDb() {
  const out: Record<string, unknown> = { at: new Date().toISOString(), ver: Logic.VERSION };
  for (const t of BACKUP_TABLES) {
    try { const r = await q(`select coalesce(json_agg(x order by x.id), '[]'::json) as d from public."${t.replace(/"/g, '""')}" x`); out[t] = typeof r[0].d === "string" ? JSON.parse(r[0].d as string) : r[0].d; }
    catch (_e) { out[t] = null; }   // 표가 없으면(마이그레이션 전) 빈 칸
  }
  out.kv_props = await q("select k, v from public.kv_props where not (k = any($1::text[])) order by k", [BACKUP_SKIP]);
  const gz = new Uint8Array(await new Response(new Blob([JSON.stringify(out)]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer());
  const name = "won-sogo-" + kstDay(Date.now()) + ".json.gz";
  await storage.upload(BACKUP_DIR + "/" + name, "application/gzip", bytesToB64(gz));
  let removed = "";
  try { const old = "won-sogo-" + kstDay(Date.now() - BACKUP_KEEP_DAYS * 86400e3) + ".json.gz"; await storage.remove(BACKUP_DIR + "/" + old); removed = old; } catch (_e) { /* 없으면 그만 */ }
  return { file: name, bytes: gz.length, tables: BACKUP_TABLES.length, removed };
}
let rankMemo: { at: number; v: unknown } | null = null;
// 퇴근 미션 「약한 단원 먼저」 (2026-12-30): 학생 번호 → 약한 단원 번호들. 성적 표를 통째로 읽어야 해서 계산해 둔 것을 쓰되,
// 자료 판 번호(DATA_VER = 성적·시험지가 저장될 때마다 +1)가 그대로일 때만 — 성적을 넣으면 다음 시작부터 바로 반영
async function weakOf(code: string): Promise<string[]> {
  const k = "wk:" + code;
  const [row] = await q("select (select v from public.kv_props where k='DATA_VER') as dv, (select v from public.kv_cache where k=$1 and exp>now()) as hit", [k]);
  const dv = String(row?.dv ?? "");
  if (row?.hit) { try { const c = JSON.parse(String(row.hit)); if (c.dv === dv && Array.isArray(c.u)) return c.u; } catch (_e) { /* 아래에서 다시 계산 */ } }
  const list = (await run("weakUnits", {}, { fn: (env: unknown) => Logic.weakUnits(env, code) })) as string[];
  const out = Array.isArray(list) ? list : [];
  await q("insert into public.kv_cache(k,v,exp) values($1,$2,now()+interval '1 day') on conflict (k) do update set v=excluded.v, exp=excluded.exp", [k, JSON.stringify({ dv, u: out })]);
  return out;
}

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, authorization, apikey", "access-control-allow-methods": "POST, OPTIONS" };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method === "GET") {
    const u = new URL(req.url), mode = u.searchParams.get("mode");
    try {
      const hide = await devOnly();
      if (mode === "who") return json(await quiz.who(q, u.searchParams.get("id") || "", new Date(), hide, ipOf(req.headers)));
      if (mode === "rank") {   // 랭킹은 30초 기억 — 홈을 열 때마다·랭킹 화면 60초마다 명단·퀴즈기록·캐릭터를 다시 읽던 것 (2026-12-01)
        if (!rankMemo || Date.now() - rankMemo.at > 30000) rankMemo = { at: Date.now(), v: await quiz.rank(q, new Date(), await qaSet()) };
        return json(rankMemo.v);
      }
    } catch (e) { console.error(mode, e); return json({ ok: false, error: "server" }); }
    return json({ ok: true, data: { app: "성적노트", time: new Date().toISOString(), kst: kstNow().toTimeString().slice(0, 5) }, ver: Logic.VERSION, env: IS_PROD ? "prod" : "dev" });
  }
  let body: { action?: string; payload?: Record<string, unknown> } = {};
  try { body = await req.json(); } catch { return json({ ok: false, error: "요청을 읽지 못했어요." }); }
  const action = String(body.action || ""), payload = body.payload || {};
  if (action === "quizStart") { try { return json(await quiz.start(q, payload as never, new Date(), await devOnly(), weakOf)); } catch (e) { console.error(e); return json({ ok: false, error: "server" }); } }   // 퇴근 미션 시작: 서버가 시드를 정함(서버 채점)
  if (action === "quizLog") { try { return json(await quiz.log(q, payload as never, new Date(), await devOnly())); } catch (e) { console.error(e); return json({ ok: false, error: "server" }); } }
  if (action === "quizMine") { try { return json(await quiz.mine(q, payload as never)); } catch (e) { console.error(e); return json({ ok: false, error: "server" }); } }   // 학생 본인 기록(내 기록 화면) — 번호는 로그인 열쇠에서
  if (action === "quizStats") { try { return json(await quiz.stats(q, String(payload.token || ""), await qaSet())); } catch (e) { console.error(e); return json({ ok: false, error: "server" }); } }   // 허브 강사 화면(관리자 토큰) — 응답 {ok,head,rows,at}
  if (action === "quizRank") { try { return json(await quiz.adminRank(q, String(payload.token || ""), new Date(), await qaSet())); } catch (e) { console.error(e); return json({ ok: false, error: "server" }); } }   // 강사 화면 랭킹(실명) — 관리자 토큰만
  if (action === "cron") {   // 정기 작업(GitHub Actions 가 부름): CRON_KEY 를 아는 쪽만. job = keepalive | cleanupPhotos
    const rows = await q("select v from public.kv_props where k='CRON_KEY'");
    if (!rows.length || String(payload.key || "") !== String(rows[0].v)) return json({ ok: false, error: "key" });
    try {
      if (payload.job === "backup") return json({ ok: true, data: await backupDb() });   // 매일 DB 통째 백업 → 선생님 드라이브 DB백업 폴더 (2026-12-01)
      if (payload.job === "cleanupPhotos") return json({ ok: true, data: await run("cleanupPhotos", {}, { write: true, fn: (env: unknown, h: { trash: (id: string) => void }) => Logic.cleanupPhotos(env, h.trash, 200) }) });
      await q("delete from public.kv_cache where exp < now()");   // 기한 지난 캐시 줄 치우기(지우는 곳이 없어 계속 쌓였음)
      return json({ ok: true, data: { job: "keepalive", time: new Date().toISOString() } });
    } catch (e) { console.error(e); return json({ ok: false, error: errText(e) }); }
  }
  // 성적 탭 자동 갱신(login + poll): 자료 판 번호와 10분 칸(마감 지남·이번 달처럼 시간으로 바뀌는 것)이 지난번과 같고 열쇠가 맞으면 표를 안 읽고 「같음」만 (2026-12-01)
  if (action === "login") {
    let ver = "";
    try { const pc = await pollCheck(q, payload); ver = pc.ver; if (pc.same) return json({ ok: true, same: true, dver: ver }); } catch (e) { console.error("pollCheck", e); }
    // 자료 번호는 dver 칸에 (ver 는 서버 코드 버전 Logic.VERSION 칸)
    try { const res = await guard(q, action, ipOf(req.headers), () => run(action, payload, { write: WRITES.has(action) })) as Record<string, unknown>; if (res && res.ok && ver) res.dver = ver; return json(res); }
    catch (e) { console.error(action, e); return json({ ok: false, error: errText(e) }); }
  }
  if (action === "ping") return json({ ok: true, data: { time: new Date().toISOString(), kst: kstNow().toTimeString().slice(0, 5) }, ver: Logic.VERSION, env: IS_PROD ? "prod" : "dev" });
  try {
    const tg = { q, token: Deno.env.get("TELEGRAM_BOT_TOKEN") || "", fetchFn: fetch };
    if (action === "adminLogin") return json(await guard(q, action, ipOf(req.headers), () => run(action, payload, { write: true })));
    if (telegram.ACTIONS.includes(action)) return json(await telegram.handle(action, payload, { ...tg, isAdmin: (t: string) => quiz.isAdmin(q, t), uuid: () => crypto.randomUUID() }));
    if (action === "qnaAsk") {   // 질문이 저장되면 선생님께 알림 (학생 응답은 기다리지 않음)
      const res = await run(action, payload, { write: true }) as { ok?: boolean };
      if (res && res.ok) {
        const sent = telegram.notifyAsk(tg, String((payload as { subject?: string }).subject || ""), !IS_PROD).catch(() => false);
        (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime?.waitUntil(sent);
      }
      return json(res);
    }
    if (notice.ACTIONS.includes(action)) return json(await notice.handle(action, payload, {
      q, isAdmin: (t: string) => quiz.isAdmin(q, t), who: (tok: string) => run("docWho", { tok }) as Promise<never>,
      now: () => kstNow().toISOString().slice(0, 16).replace("T", " "), uuid: () => crypto.randomUUID(),
    }));
    let docGot: Promise<{ month: string; cls: unknown[] }> | null = null;   // 자료실: 이번 달과 반 정보(달별 과목)를 한 번만 물음
    const docInfo = () => docGot ??= (run("docMonth", { token: (payload as { token?: string }).token }) as Promise<{ data: { month: string; cls: unknown[] } }>).then((r) => r.data);
    if (files.ACTIONS.includes(action)) return json(await files.handle(action, payload, {
      q, blobs, isAdmin: (t: string) => quiz.isAdmin(q, t), who: (tok: string) => run("docWho", { tok }) as Promise<never>,
      month: async () => (await docInfo()).month, info: async () => (await docInfo()).cls,
      tries: (code: string, n = 1) => hit(q, "docpw:" + code, 600, n), hide: qaSet,
      now: () => kstNow().toISOString().slice(0, 16).replace("T", " "), uuid: () => crypto.randomUUID(),
    }));
    if (action === "qnaView") {   // 학생이 공개 질문을 펼침 → 조회 1명 (자기 질문은 안 셈)
      const res = await run(action, payload) as { ok?: boolean; data?: { code: string; id: string; count: boolean } };
      if (res && res.ok && res.data?.count) await seen.mark(q, "qna", res.data.id, res.data.code);
      return json(res && res.ok ? { ok: true, data: {} } : res);
    }
    const res = await run(action, payload, { write: WRITES.has(action) }) as { ok?: boolean; data?: unknown };
    if (res && res.ok && action === "qnaAdminList") {
      const views = await seen.counts(q, "qna", await qaSet()) as Record<string, number>;
      for (const x of res.data as { id: string; views?: number }[]) x.views = views[x.id] || 0;
    }
    if (res && res.ok && (action === "qnaDelete" || action === "qnaAdminDelete")) await seen.forget(q, "qna", String((payload as { id?: string }).id || ""));
    return json(res);
  } catch (e) {
    console.error(action, e);
    return json({ ok: false, error: errText(e) });
  }
});
