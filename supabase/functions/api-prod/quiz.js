// 帰宅クイズ 서버 기능 (예전 Apps Script kitaku_apps_script.gs 를 Postgres 로): 번호 확인(who) · 랭킹(rank) · 강사용 기록(stats) · 결과 기록(log)
// q(text, params) → Promise<rows[]>.  원생 = 「원생」 표(성적노트와 같은 명단). 막을 때는 상태 「차단」.
import { gen } from './qgen.js';
const SID_RE = /^[A-HJ-NP-Z]{2}\d{6}$/;
const RANK_TOP = 5, RANK_MIN = { prac: 50, clsWeek: 1, clsMonth: 3 }, GUEST_CLS = '원외생';
const sidNorm = v => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const base = n => String(n).replace(/\(.*?\)/g, '').replace(/\s+/g, '');
const mask = n => { const b = base(n); return b.length <= 1 ? b : b.length === 2 ? b[0] + '○' : b[0] + '○'.repeat(b.length - 2) + b[b.length - 1]; };
const kst = d => new Date(d.getTime() + 9 * 3600e3);                 // KST 로 옮긴 뒤 UTC 값을 읽으면 한국 날짜·요일
const day = d => kst(d).toISOString().slice(0, 10);
// 몽글이 꾸미기 (2026-11-26): 「캐릭터」 표 열 ↔ 상태 칸. 기본 모습·아이템 id 는 logic.js 의 CHAR_DEFAULT·CHAR_ITEMS 와 같음 (quiz.js 는 engine.js 를 안 읽어서 여기에 기본값만 둠)
const CHAR_COL = { body: '몸', hat: '모자', glasses: '안경', charm: '키링', bg: '배경', hand: '소지품' };   // 배경·소지품은 2026-11-30 추가(005) — 열이 아직 없으면 기본값
const CHAR_DEFAULT = { body: 'lavender', hat: 'none', glasses: 'none', charm: 'none', bg: 'none', hand: 'none' };
const ini = n => Array.from(base(n))[0] || '';
/** 번호들 → { 번호: {body,hat,glasses,charm} | null(캐릭터를 끔) }. 줄이 없으면 기본 모습. 표가 없으면(003 실행 전) 모두 기본 모습 */
async function chars(q, ids) {
  const out = {};
  ids.forEach(id => { out[id] = Object.assign({}, CHAR_DEFAULT); });
  if (!ids.length) return out;
  let rows = [];
  try { rows = await q('select *, "번호" as no from public."캐릭터" where "번호" = any($1::text[]) order by id', [ids]); } catch (e) { return out; }
  for (const r of rows) {
    const id = sidNorm(r.no); if (!(id in out)) continue;
    if (String(r['표시'] || '').trim() === 'N') { out[id] = null; continue; }
    const st = {}; Object.keys(CHAR_COL).forEach(k => { st[k] = String(r[CHAR_COL[k]] || '').trim() || CHAR_DEFAULT[k]; });
    out[id] = st;
  }
  return out;
}

// 원외생 임시 코드 (logic.js 의 GUEST_ST·GUEST_HOURS 와 같음): 발급일 'YYYY-MM-DD HH:MM' + 24시간까지
const GUEST_ST = '원외생', GUEST_HOURS = 24;
function guestGone(issued, now = new Date()) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(String(issued || '').trim());
  return !m || now.getTime() >= new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0) + GUEST_HOURS, +(m[5] || 0)).getTime();
}
async function roster(q, hide, now = new Date()) {   // hide = 본판 서버에서 숨길 번호(개발 전용 계정)
  const R = { ids: {}, base: {}, full: {} };
  for (const r of await q('select "일련번호" a, "이름" b, "상태" c, "발급일" d from public."원생"')) {
    const id = sidNorm(r.a), name = String(r.b || '').trim(), st = String(r.c || '').trim();
    if (!SID_RE.test(id) || !name || (hide && hide.has(id))) continue;
    if (st === GUEST_ST) { { const gone = guestGone(r.d, now); R.ids[id] = { name, out: gone, guest: true, expired: gone }; } continue; }   // 원외생 임시 코드: 이름으로는 잇지 않음
    R.ids[id] = { name, out: st === '차단' };
    (R.base[base(name)] = R.base[base(name)] || []).push(id);
    R.full[name.replace(/\s+/g, '')] = id;
  }
  return R;
}
function match(R, v) {   // 일련번호 → 명단 / 이름 그대로 → 명단 / 예전 이름 → 같은 이름이 명단에 하나뿐이면 그 학생
  const s = String(v || '').trim(), sn = sidNorm(s);
  if (SID_RE.test(sn)) return R.ids[sn] ? Object.assign({ id: sn }, R.ids[sn]) : null;
  const fid = R.full[s.replace(/\s+/g, '')];
  if (fid) return Object.assign({ id: fid }, R.ids[fid]);
  const ids = R.base[base(s)];
  return ids && ids.length === 1 ? Object.assign({ id: ids[0] }, R.ids[ids[0]]) : null;
}
const showName = (R, name) => ((R.base[base(name)] || []).length > 1 ? name : base(name));
async function prop(q, k) { const r = await q('select v from public.kv_props where k=$1', [k]); return r.length ? r[0].v : ''; }

// 캐시 표의 숫자를 1 올리고 올린 값을 돌려줌(여러 요청이 겹쳐도 정확히 셈). min = 줄이 남아 있는 분
async function bump(q, key, min) {
  const c = await q(`insert into public.kv_cache(k,v,exp) values($1,'1',now()+make_interval(mins=>$2))
                     on conflict(k) do update set v=(public.kv_cache.v::int+1)::text returning v`, [key, min]);
  return +c[0].v;
}
const LOG_MAX_N = 100, LOG_PER_MIN = 300, LOG_PER_ID = 30;
// 번호가 있는 기록만 학생 기록으로 봄 — 남의 이름을 적어 보내는 것 방지. 전환 전 이름만 온 옛 기록은 link-quiz-names.sql 로 번호를 이어 둠 (날짜 갈래 NAME_MATCH_UNTIL 은 2026-12-15 뺌)

export async function who(q, idRaw, now = new Date(), hide = null, ip = 'none') {
  const id = sidNorm(idRaw);
  if (!SID_RE.test(id)) return { ok: false, error: 'id' };
  // 1분에 한 접속 위치에서 120번, 전체 300번 넘게 물으면 잠시 막음 (번호 마구 넣어 보기 방지. 위치별은 2026-12-23 — 한 사람 때문에 모두 막히지 않게)
  const mk = 'qwho:' + Math.floor(now.getTime() / 60000);
  if (await bump(q, mk + ':' + ip, 2) > 120 || await bump(q, mk, 2) > 300) return { ok: false, error: 'busy' };
  const R = await roster(q, hide, now), r = R.ids[id];
  if (r && r.guest && r.expired) return { ok: true, member: false, expired: true };   // 원외생 임시 코드 기한 지남
  if (!r || r.out) return { ok: true, member: false };
  return r.guest ? { ok: true, member: true, guest: true, nm: mask(r.name) } : { ok: true, member: true, nm: mask(r.name) };
}

export async function rank(q, now = new Date(), hide = null, full = false) {   // full = 강사용(adminRank): 실명·전체. 학생용 GET ?mode=rank 는 항상 false
  const R = await roster(q, hide), skip = new Set(String(await prop(q, 'RANK_EXCLUDE')).split(',').map(s => s.replace(/\s+/g, '')).filter(Boolean));
  const dow = kst(now).getUTCDay() || 7;                                   // 1=월 … 7=일
  const weekStart = day(new Date(now.getTime() - (dow - 1) * 864e5)), monthStart = day(now).slice(0, 7) + '-01';
  const from = weekStart < monthStart ? weekStart : monthStart;
  const rows = await q('select "시각" t, "번호" no, "이름" nm, "반" cls, "범위" setn, "첫시도정답" f, "걸린시간" tm from public."퀴즈기록" where "시각" >= $1::date - 1', [from]);
  const agg = {};
  const add = (k, key, name, f, qn, t, sid) => { const m = agg[k] || (agg[k] = {}); const x = m[key] || (m[key] = { name, f: 0, q: 0, c: 0, t: 0, sid }); x.name = name; x.f += f; x.q += qn; x.c++; x.t += t; };
  for (const r of rows) {
    const cls = String(r.cls || '').trim(); if (cls === GUEST_CLS) continue;
    if (hide && hide.has(sidNorm(r.no))) continue;
    const raw = String(r.no || r.nm || '').trim(), hasNo = SID_RE.test(sidNorm(r.no));
    if (!hasNo) continue;   // 번호가 있어야 랭킹에 들어감
    const mt = match(R, raw) || match(R, r.nm);
    if (!mt && SID_RE.test(sidNorm(raw))) continue;
    const key = mt ? mt.id : String(r.nm || '').replace(/\s+/g, '');
    if (!key || skip.has(base(mt ? mt.name : r.nm)) || (!mt && !/^[가-힣A-Za-z]{2,}$/.test(key))) continue;
    const name = mt ? showName(R, mt.name) : String(r.nm).trim();
    const m = String(r.f).match(/(\d+)\s*\/\s*(\d+)/); if (!m || !+m[2]) continue;
    const prac = cls === '연습' || /^연습 · /.test(String(r.setn || ''));
    const d = day(new Date(r.t)), f = +m[1], qn = +m[2], t = +r.tm || 0;
    for (const [per, fr] of [['week', weekStart], ['month', monthStart]]) {
      if (d < fr) continue;
      const sid = mt ? mt.id : '';   // 명단에 없는 이름만 온 기록은 캐릭터 없음(null)
      if (prac) add('prac|' + per, key, name, f, qn, t, sid);
      else { add('cls|전체|' + per, key, name, f, qn, t, sid); if (cls) add('cls|' + cls + '|' + per, key, name, f, qn, t, sid); }
    }
  }
  const out = { ok: true, at: now.toISOString(), weekStart, monthStart, min: RANK_MIN, lists: {} };
  const tops = [];
  Object.keys(agg).forEach(k => {
    const prac = k.indexOf('prac|') === 0, all = Object.keys(agg[k]).map(key => agg[k][key]);
    const need = prac ? RANK_MIN.prac : /\|week$/.test(k) ? RANK_MIN.clsWeek : RANK_MIN.clsMonth;
    const ok = all.filter(x => (prac ? x.q : x.c) >= need);
    ok.sort((a, b) => b.f / b.q - a.f / a.q || b.q - a.q || a.t / a.q - b.t / b.q);   // 정답률 → 푼 문항 수 → 문항당 시간
    if (full) {
      const frow = x => ({ name: x.sid && R.ids[x.sid] ? R.ids[x.sid].name : x.name, acc: Math.round(x.f / x.q * 1000) / 10, q: x.q, c: x.c });
      out.lists[k] = { n: ok.length, total: all.length, top: ok.map(frow), rest: all.filter(x => ok.indexOf(x) < 0).sort((a, b) => b.q - a.q).map(frow) };
      if (prac) out.lists[k + '|qty'] = { n: all.length, total: all.length, top: all.slice().sort((a, b) => b.q - a.q || b.f / b.q - a.f / a.q).map(frow), rest: [] };
      return;
    }
    // char·ini 는 아래에서 한 번에 채움 (char = 캐릭터 상태 또는 null(끈 학생·명단 밖), ini = 이름 첫 글자)
    // 이름은 「홍○동」 꼴로 가려 보냄 (2026-11-30 선생님: 랭킹에 이름이 그대로 안 나오게)
    const row = x => { const o = { name: mask(x.name), acc: Math.round(x.f / x.q * 1000) / 10, q: x.q, c: x.c, char: null, ini: ini(x.name) }; tops.push([o, x.sid]); return o; };
    out.lists[k] = { n: ok.length, total: all.length, top: ok.slice(0, RANK_TOP).map(row) };
    if (prac) { const qty = all.slice().sort((a, b) => b.q - a.q || b.f / b.q - a.f / a.q); out.lists[k + '|qty'] = { n: qty.length, total: all.length, top: qty.slice(0, RANK_TOP).map(row) }; }
  });
  const ch = await chars(q, [...new Set(tops.map(t => t[1]).filter(Boolean))]);
  tops.forEach(([o, sid]) => { o.char = sid && ch[sid] ? Object.assign({}, ch[sid]) : null; });
  return out;
}

// 관리자 토큰 확인 — 성적노트 engine.js 의 isAdmin(env, token) 과 같은 검사:
// adminLogin 이 넣어 둔 캐시 「adm:<토큰>」이 아직 살아 있고(exp), 그 값이 ADMIN_GEN(비밀번호를 바꾸면 달라짐, 없으면 '1')과 같아야 함.
export async function isAdmin(q, token) {
  const t = String(token || '');
  if (!t || t.length > 100) return false;
  const c = await q('select v from public.kv_cache where k=$1 and exp>now()', ['adm:' + t]);
  if (!c.length) return false;
  const g = await prop(q, 'ADMIN_GEN');
  return String(c[0].v) === (g === null || g === undefined || g === '' ? '1' : String(g));
}

// 강사 화면 「랭킹」: 학생 랭킹과 같은 순위를 실명·전체로. 관리자 토큰만
/** 내 기록 (2026-12-16): 로그인한 원생 본인의 퀴즈기록만, stats 와 같은 {head,rows} 꼴로. 번호는 로그인 열쇠(tok)에서 읽음 — 다른 사람 번호는 못 봄.
 *  판(dev|prod)이 같은 기록만 (같은 DB 를 개발판·본판이 같이 씀). 원외생(번호 없음)은 이 기기 기록만 쓰므로 빈 목록. */
export async function mine(q, p) {
  const tr = await q('select v from public.kv_cache where k=$1 and exp>now()', ['stu:' + String(p.tok || '').slice(0, 80)]);
  const code = tr.length ? sidNorm(tr[0].v) : '';
  if (!code) return { ok: false, error: 'login' };
  const env = String(p.env || '') === 'prod' ? 'prod' : 'dev';
  const rows = SID_RE.test(code) ? await q('select *, "시각" t, "이름" nm, "반" cls, "범위" setn, "첫시도정답" f, "걸린시간" tm, "틀린문항" w, "시도횟수" r from public."퀴즈기록" where "번호"=$1 and "판"=$2 order by "시각" desc, id desc limit 500', [code, env]) : [];
  return { ok: true, head: ['타임스탬프', '이름', '반', '범위', '첫 시도 정답', '걸린 시간(초)', '틀린 문항', '시도 횟수', '언어', '복습 문항'],
    rows: rows.reverse().map(r => [kst(new Date(r.t)).toISOString().slice(0, 19) + '+09:00', r.nm, r.cls, r.setn, r.f, r.tm === '' ? '' : +r.tm, r.w, r.r === '' ? '' : +r.r, r['언어'] || '', r['복습문항'] || '']), at: new Date().toISOString() };
}
export async function adminRank(q, token, now = new Date(), hide = null) {
  if (!(await isAdmin(q, token))) return { ok: false, error: '관리자 로그인이 필요해요.', needLogin: true };
  return rank(q, now, hide, true);
}

// 강사 화면 「학생 분석」: 예전 구글 시트와 같은 열 모양으로 돌려줌.
// 관리자 토큰(허브 강사 로그인)만. 틀리면 성적노트 강사 요청과 같은 needLogin 응답. (옛 화면의 QUIZ_KEY 길은 2026-12-23 닫음)
export async function stats(q, token, hide = null) {
  if (!(await isAdmin(q, token))) return { ok: false, error: '관리자 로그인이 필요해요.', needLogin: true };
  const R = await roster(q, hide);
  const rows = (await q('select *, "시각" t, "번호" no, "이름" nm, "반" cls, "범위" setn, "첫시도정답" f, "걸린시간" tm, "틀린문항" w, "시도횟수" r from public."퀴즈기록" order by "시각", id')).filter(r => !(hide && hide.has(sidNorm(r.no))));
  return { ok: true, head: ['타임스탬프', '이름', '반', '범위', '첫 시도 정답', '걸린 시간(초)', '틀린 문항', '시도 횟수', '언어', '복습 문항'],
    rows: rows.map(r => {
      const nameOnly = !SID_RE.test(sidNorm(r.no));   // 번호가 없으면 적어 보낸 이름 그대로(명단 학생으로 잇지 않음)
      const mt = String(r.cls).trim() !== GUEST_CLS && !nameOnly ? match(R, r.no || r.nm) : null;
      return [kst(new Date(r.t)).toISOString().slice(0, 19) + '+09:00', mt ? mt.name : r.nm, r.cls, r.setn, r.f, r.tm === '' ? '' : +r.tm, r.w, r.r === '' ? '' : +r.r, r['언어'] || '', r['복습문항'] || ''];
    }), at: new Date().toISOString() };
}

/* ── 서버 채점 (2026-12-01) ──
 * 시작(quizStart): 서버가 시드를 정해 「시도」로 3시간 기억(kv_cache qa:<id>) → 화면은 그 시드로 문제를 만듦.
 * 기록(quizLog): 화면이 보낸 첫 시도 답(ans, 문항 순서대로)을 서버가 같은 시드로 문제를 다시 만들어(qgen.js = 화면 quiz.js 의 문제 만들기) 채점.
 *   첫시도정답·문항 수·걸린 시간은 서버 값으로 적고, 화면이 보낸 first 는 쓰지 않음. 시도는 한 번만 쓸 수 있음.
 *   시도 없는 기록은 받지 않음 (전환 직후까지 받던 ATTEMPT_FROM 갈래는 2026-12-15 뺌) */
const ATTEMPT_MIN = 180, START_PER_MIN = 600;
const randU32 = () => crypto.getRandomValues(new Uint32Array(1))[0];
export async function start(q, p, now = new Date(), hide = null, weakOf = null) {
  const n = Number(p.n), G = gen(), set = G.setById(String(p.set || ''));
  if (!(Number.isInteger(n) && n > 0 && n <= LOG_MAX_N) || set.id !== String(p.set || '')) return { ok: false, error: 'set' };
  // 번호로 로그인한 사람만 (2026-12-02 선생님): 로그인 열쇠(tok)는 로그인(한 번호 = 브라우저 3개까지 검사)을 통과해야 받음.
  //   원생은 열쇠의 번호 = rid, 원외생은 열쇠가 원외생 임시 코드여야 함(rid 는 쓴 이름)
  const tr = await q('select v from public.kv_cache where k=$1 and exp>now()', ['stu:' + String(p.tok || '').slice(0, 80)]);
  const code = tr.length ? sidNorm(tr[0].v) : '';
  if (!code) return { ok: false, error: 'login' };
  const ridN = sidNorm(p.rid || '');
  if (SID_RE.test(ridN)) { if (ridN !== code) return { ok: false, error: 'login' }; }
  else { const R = await roster(q, hide, now), r = R.ids[code]; if (!r || !r.guest || r.expired) return { ok: false, error: 'login' }; }
  if (await bump(q, 'qstart:' + Math.floor(now.getTime() / 60000), 2) > START_PER_MIN) return { ok: false, error: 'busy' };
  const id = crypto.randomUUID(), seed = randU32();
  // 약한 단원 먼저 (2026-12-30): 원생이고 화면이 안다고 할 때(p.wk)만. 시도에 같이 기억해 채점 때 같은 문제를 다시 만듦. 못 구하면 없이 진행
  let weak = [];
  if (weakOf && p.wk && SID_RE.test(ridN) && !String(set.id).startsWith('rv:')) {
    try { weak = (await weakOf(code) || []).filter(u => /^[A-Z]{2,4}-\d{1,3}$/.test(String(u))).slice(0, 20); } catch (e) { console.error('weak', e); weak = []; }
  }
  const att = { rid: String(p.rid || '').slice(0, 40), set: set.id, n, seed, t0: now.getTime(), practice: !!p.practice };
  if (weak.length) att.weak = weak;
  await q(`insert into public.kv_cache(k,v,exp) values($1,$2,now()+make_interval(mins=>$3))`, ['qa:' + id, JSON.stringify(att), ATTEMPT_MIN]);
  return weak.length ? { ok: true, id, seed, weak } : { ok: true, id, seed };
}
/** 시도(att)와 첫 시도 답(ans) → { first, n }. 답은 객관식 = 고른 번호, 순서 맞히기 = 고른 순서를 「.」으로 이은 것 */
export function grade(att, ans) {
  const G = gen(), set = G.setById(att.set), plans = G.planSet(set, att.n, att.seed, att.weak);
  let first = 0;
  plans.forEach((pl, i) => {
    const qq = G.buildQ(set, pl, G.QSEED(att.seed, i, 1)), a = String((ans || [])[i] ?? '');
    if (qq.order ? a === qq.correctOrder.join('.') : a !== '' && a === String(qq.answer)) first++;
  });
  return { first, n: plans.length };
}

// 결과 기록. 원생은 일련번호(rid)로 오고 서버가 명단 이름을 붙임. 원외생·이름만 온 것은 그대로.
export async function log(q, p, now = new Date(), hide = null) {
  const s = (v, n) => String(v == null ? '' : v).slice(0, n);
  // 점수부터 봄(정수 · 문항 수 1~LOG_MAX_N). 그다음 번호 — 명단에 없는 번호는 「받았다」고만 답하고 적지 않음(번호가 맞는지 알려 주지 않게, 2026-11-30)
  let first = Number(p.first), n = Number(p.n), sec = Math.max(0, Math.round(Number(p.elapsed) || 0));
  if (!(Number.isInteger(first) && Number.isInteger(n) && n > 0 && n <= LOG_MAX_N && first >= 0 && first <= n)) return { ok: false, error: 'score' };
  if (p.attempt) {   // 서버 채점: 시도는 한 번만(지우면서 읽음), 시작한 사람과 같은 번호(이름)여야 함
    const rows = await q('delete from public.kv_cache where k=$1 returning v, exp > now() as live', ['qa:' + s(p.attempt, 60)]);
    if (!rows.length || !rows[0].live) return { ok: false, error: 'attempt' };
    let att; try { att = JSON.parse(rows[0].v); } catch (e) { return { ok: false, error: 'attempt' }; }
    if (String(att.rid) !== s(p.rid, 40)) return { ok: false, error: 'attempt' };
    const g = grade(att, Array.isArray(p.ans) ? p.ans.slice(0, LOG_MAX_N).map(x => s(x, 20)) : []);
    first = g.first; n = g.n; sec = Math.max(0, Math.round((now.getTime() - att.t0) / 1000));
  } else return { ok: false, error: 'attempt' };
  if (await bump(q, 'qlog:' + Math.floor(now.getTime() / 60000), 2) > LOG_PER_MIN) return { ok: false, error: 'busy' };
  const R = await roster(q, hide), rid = sidNorm(p.rid || '');
  let no = '', nm = s(p.name, 40);
  if (SID_RE.test(rid)) {
    const r = R.ids[rid]; if (!r || r.out) return { ok: true };
    if (await bump(q, 'qlog:' + rid + ':' + Math.floor(now.getTime() / 600000), 11) > LOG_PER_ID) return { ok: true };   // 한 학생이 10분에 LOG_PER_ID 건 넘게 보내면 버림
    no = rid; nm = r.name;
  }
  if (!nm) return { ok: false, error: 'name' };
  const row = [no, nm, s(p.cls, 20), s(p.setName, 80), first + '/' + n, String(sec), s(p.wrong, 1500), String(Math.round(Number(p.rounds) || 1)), s(p.env, 10)];
  const lang = p.lang === 'ja' ? 'ja' : p.lang === 'ko' ? 'ko' : '', review = s(p.review, 600);   // 문제 언어 · 오답 복습에서 낸 번호 (009)
  try {
    await q('insert into public."퀴즈기록"("번호","이름","반","범위","첫시도정답","걸린시간","틀린문항","시도횟수","판","언어","복습문항") values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)', row.concat([lang, review]));
  } catch (e) {   // 009 를 아직 안 돌렸으면 옛 칸에만 적음 (기록은 잃지 않게)
    if (!/언어|복습문항/.test(String(e && e.message))) throw e;
    await q('insert into public."퀴즈기록"("번호","이름","반","범위","첫시도정답","걸린시간","틀린문항","시도횟수","판") values($1,$2,$3,$4,$5,$6,$7,$8,$9)', row);
  }
  return { ok: true };
}
