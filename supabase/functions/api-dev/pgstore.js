// Postgres 저장소로 Logic.handle 을 돌리는 어댑터 (Deno Edge Function 과 node 테스트가 같이 씀).
// Logic 은 동기 코드(store.all()이 바로 배열을 돌려줌)라서, 필요한 표·캐시·설정을 「빈 값으로 한 번 돌려 보며 무엇이 필요한지 적어 두고 → 읽어 오고 → 더 필요한 게 없을 때까지 반복」 방식으로 채웁니다.
//    (예외를 던지지 않는 이유: handle() 안의 try/catch 가 예외를 삼킴.) 마지막 한 번은 필요한 것이 전부 읽힌 채로 도는 진짜 실행입니다.
//  - 한 요청 안에서 쓰는 쓰기는 메모리 사본에만 하고, 끝나면 바뀐 줄만 한 트랜잭션으로 저장(= Code.gs 의 flush 와 같은 모양).
//  - 쓰기 요청은 pg_advisory_xact_lock 으로 한 번에 하나만(= Apps Script 의 LockService).
// q(text, params) → Promise<rows[]>  /  tx(fn) → fn(q) 를 한 트랜잭션으로
const S = v => (v === null || v === undefined ? '' : String(v));
const Q = s => '"' + String(s).replace(/"/g, '""') + '"';
const LAZY = new Set(['숙제사진', '평가', '질문']);   // 로그인 같은 흔한 요청이 읽지 않는 큰 표 — 필요할 때만 읽음

// hide(Set<번호>) · prod(true) = 본판 서버. 본판에서는 개발 전용 번호(설정 DEV_ONLY — QA 계정)의 줄을 읽을 때 걸러서, 로그인도 안 되고 반 평균·등수에도 안 섞임.
//   DB 의 줄은 그대로 있고(개발판 서버는 다 봄), 저장할 때 비교하는 기준(base)도 같이 걸러져 있어 그 줄을 지우거나 고치지 않음.
// 한국 시각 (2026-12-01 전환 날 발견): Logic 은 getHours·getDate 같은 「그 자리 시각」으로 날짜·마감·이번 달을 계산하는데(옛 Apps Script 는 한국 시간대),
//   Edge Function 은 UTC 라서 접속기록·입력일이 9시간 느리게 찍히고 0~9시에는 「오늘」이 어제였음. 어느 시간대에서 돌아도 읽으면 한국 시각이 나오는 Date 를 줌.
export const kstNow = () => new Date(Date.now() + (540 + new Date().getTimezoneOffset()) * 60000);
export function makeRunner({ Logic, q, tx, storage, hide = null, prod = false, now = kstNow, uuid = () => crypto.randomUUID(), rand32 = () => crypto.getRandomValues(new Uint32Array(1))[0] }) {
  const codeOf = r => S(r['번호'] !== undefined ? r['번호'] : r['일련번호']).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const vis = rows => (hide && hide.size ? rows.filter(r => !hide.has(codeOf(r))) : rows);
  const base = {};          // 표 이름 → [{id, ...열}]   (읽어 온 그대로, 요청 동안 안 바뀜)
  const kv = new Map();     // 캐시 키 → 값|null
  const props = new Map();  // 설정 키 → 값|null
  const imgs = new Map();   // 사진 경로 → {mime,b64}
  let logRows = null, propsAll = false;
  const logBy = new Map();  // 학생 번호 → 그 학생 접속기록 (readLog(code))
  // 퀴즈기록은 학생별로만 읽음 (2026-12-01): 꾸미기·별은 그 학생(별 랭킹은 명단 학생들) 줄만, 출석·완강은 (번호, 날짜) 쌍만 — 표 전체를 읽던 것
  const quizBy = new Map(), quizWant = new Set(); let quizDayRows = null;
  const logWant = new Set();   // 이번 판에 접속기록을 읽어야 할 번호들 — 한 번의 쿼리로 모아 읽음(2026-12-01: 별 랭킹이 학생마다 한 번씩 읽어 200번 쿼리하던 것)
  const stats = { passes: 0 };
  const RO = Logic.READONLY || {};   // 규칙이 읽기만 하는 표 (퀴즈기록) — 쓰면 오류
  const cols = t => Logic.TABLES[t] || RO[t] || (t === '접속기록' ? Logic.ACCESS_HEAD : null);
  const roCheck = t => { if (RO[t]) throw new Error('표 「' + t + '」는 읽기만 해요.'); };
  // 읽기 전용 표 읽기: 퀴즈기록 「시각」은 timestamptz 라서 한국 시각 'YYYY-MM-DD HH:MM' 글자로 (성적노트 다른 표의 시각 모양과 같게)
  const roSql = (t, where) => 'select id, ' + RO[t].map(h => h === '시각' ? `to_char(${Q(h)} at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') as ${Q(h)}` : Q(h)).join(', ') + ' from public.' + Q(t) + (where ? ' where ' + where : '') + ' order by id';
  const roObj = (t, r) => { const o = {}; RO[t].forEach(h => { o[h] = S(r[h]); }); return o; };
  const logObj = r => { const o = {}; Logic.ACCESS_HEAD.forEach(h => { o[h] = S(r[h]); }); return o; };

  async function run(action, payload, { write, fn } = {}) {
    // 요청마다 처음부터 읽음(다른 Edge 인스턴스가 쓴 것을 놓치지 않게). 쓰기 요청은 읽기 전에 잠금부터 잡아 읽고-고치고-쓰는 사이에 끼어들지 못하게 함
    Object.keys(base).forEach(k => delete base[k]); kv.clear(); props.clear(); imgs.clear(); logRows = null; logBy.clear(); logWant.clear(); quizBy.clear(); quizWant.clear(); quizDayRows = null; propsAll = false; stats.passes = 0;
    if (write) return tx(async qq => { await qq('select pg_advisory_xact_lock(7101)'); return go(qq, true, action, payload, fn); });
    return go(q, false, action, payload, fn);
  }
  // 왕복 줄이기: 첫 왕복에 모든 표(접속기록 제외)와 설정을 한 번에 읽음 → 대부분 요청이 두 번째 판에서 끝남
  async function preload(qr) {
    const names = Object.keys(Logic.TABLES).filter(t => !LAZY.has(t));   // 큰 표는 쓸 때만 읽음(아래 T 의 missing 길)
    const sqlText = names.map(t => "select '" + t.replace(/'/g, "''") + "' as t, coalesce(json_agg(row_to_json(x) order by x.id), '[]'::json) as d from public." + Q(t) + " x")
      .concat("select 'kv_props' as t, coalesce(json_object_agg(k, v), '{}'::json) as d from public.kv_props where k not like 'SEEN:%'").join(' union all ');
    for (const r of await qr(sqlText)) {
      const d = typeof r.d === 'string' ? JSON.parse(r.d) : r.d;
      if (r.t === 'kv_props') { Object.keys(d).forEach(k => props.set(k, d[k])); propsAll = true; }
      else base[r.t] = vis(d.map(o => Object.assign(o, { id: Number(o.id) })));
    }
  }
  async function go(qr, inTx, action, payload, fn) {
    await preload(qr);
    // 요청에서 미리 알 수 있는 캐시 열쇠(잠금·열쇠·득점등화)를 한 번에 읽음 → 「한 판 돌려 보고 다시 읽기」가 대부분 없어짐
    {
      const p = payload || {}, dev = S(p.dev).slice(0, 40) || 'anon';
      const want = ['lock:s:' + dev, 'fail:s:' + dev, 'lock:a:' + dev, 'fail:a:' + dev];
      if (p.tok) want.push('stu:' + S(p.tok));
      if (p.token) want.push('adm:' + S(p.token));
      // 득점등화(eq1:)는 가장 최근 것 하나만 — 저장할 때마다 열쇠가 바뀌어 옛 줄(각 40KB)이 6시간 쌓이는데, 전부 읽으면 요청마다 수백 KB (2026-12-01)
      const rows = await qr("select k, v from public.kv_cache where exp>now() and (k = any($1::text[]) or k = (select k from public.kv_cache where k like 'eq1:%' and exp>now() order by exp desc limit 1))", [want]);
      want.forEach(k => kv.set(k, null)); rows.forEach(r => kv.set(r.k, r.v));
    }
    for (let attempt = 0; attempt < 60; attempt++) {
      stats.passes++;
      const work = {}, cacheW = new Map(), accessNew = [], uploads = [], removes = [], missing = new Map();
      const T = t => {
        if (!cols(t)) throw new Error('표 「' + t + '」가 없어요.');
        if (!base[t]) { missing.set('t:' + t, async () => { base[t] = vis((await qr(RO[t] ? roSql(t) : 'select * from public.' + Q(t) + ' order by id')).map(r => Object.assign(r, { id: Number(r.id) }))); }); return { rows: [], ids: new Set() }; }
        return work[t] || (work[t] = { rows: base[t].map(r => Object.assign({}, r)), ids: new Set(base[t].map(r => r.id)) });
      };
      const env = {
        store: {
          all: t => T(t).rows.map(r => { const o = {}; cols(t).forEach(h => { o[h] = S(r[h]); }); return o; }),
          head: t => cols(t).slice(),
          append: (t, o) => { roCheck(t); const w = T(t), r = { id: null }; cols(t).forEach(h => { r[h] = o[h] === undefined || o[h] === null ? '' : S(o[h]); }); w.rows.push(r); },
          update: (t, pred, patch) => { roCheck(t); let n = 0; T(t).rows.forEach(r => { if (!pred(shape(t, r))) return; Object.keys(patch).forEach(k => { if (cols(t).indexOf(k) >= 0) r[k] = S(patch[k]); }); n++; }); return n; },
          remove: (t, pred) => { roCheck(t); const w = T(t), before = w.rows.length; w.rows = w.rows.filter(r => !pred(shape(t, r))); return before - w.rows.length; },
          flush() {}, warm() {}
        },
        cache: {
          get: k => {
            if (cacheW.has(k)) return cacheW.get(k).v;
            if (!kv.has(k)) { missing.set('c:' + k, async () => { const r = await qr('select v from public.kv_cache where k=$1 and exp>now()', [k]); kv.set(k, r.length ? r[0].v : null); }); return null; }
            return kv.get(k);
          },
          put: (k, v, sec) => { cacheW.set(k, { v: S(v), sec: Math.max(1, sec | 0) }); },
          remove: k => { cacheW.set(k, { v: null }); }
        },
        props: { get: k => {
          if (!props.has(k) && propsAll) props.set(k, null);
          if (!props.has(k)) { missing.set('p:' + k, async () => { const r = await qr('select v from public.kv_props where k=$1', [k]); props.set(k, r.length ? r[0].v : null); }); return ''; }
          return props.get(k) || '';
        } },
        now, uuid, rand32, prod: !!prod,
        logAccess: row => { accessNew.push(row); },
        // 접속기록 줄은 {시각,번호,이름,구분,기기} 객체 (Code.gs·mock 과 같은 모양 — 예전에는 배열이라 강사 「접속」 요약이 비었음).
        // code 를 주면 그 학생 줄만 (꾸미기 출석 계산 — 전체 최근 20000줄 제한에 옛 기록이 잘리지 않게)
        quizOf: code => {   // 한 학생의 퀴즈기록 (Logic quizRowsOf). 이번 판에 부른 번호들을 한 쿼리로 모아 읽음
          if (!RO['퀴즈기록']) return null;
          const c = S(code);
          if (!quizBy.has(c)) {
            quizWant.add(c);
            missing.set('q:codes', async () => {
              const cs = [...quizWant].filter(x => !quizBy.has(x)); cs.forEach(x => quizBy.set(x, []));
              for (const r of vis(await qr(roSql('퀴즈기록', '"번호" = any($1::text[])'), [cs]))) { const k = codeOf(r); if (quizBy.has(k)) quizBy.get(k).push(roObj('퀴즈기록', r)); }
            });
            return [];
          }
          return quizBy.get(c);
        },
        quizDays: () => {   // 출석·완강용 (번호, 한국 날짜) 쌍 — 연습·원외생·0문항 기록은 뺌 (Logic missionDays 와 같은 거르기)
          if (!RO['퀴즈기록']) return null;
          if (!quizDayRows) {
            missing.set('q:days', async () => {
              quizDayRows = vis(await qr(`select distinct "번호", to_char("시각" at time zone 'Asia/Seoul', 'YYYY-MM-DD') as d from public."퀴즈기록"
                where "번호" <> '' and "반" not in ('원외생', '연습') and "범위" not like '연습 · %' and "첫시도정답" ~ '[0-9]+\\s*/\\s*[1-9]'`));
            });
            return [];
          }
          return quizDayRows.map(r => ({ code: codeOf(r), d: S(r.d) }));
        },
        readLog: code => {
          if (code) {
            const c = S(code);
            if (!logBy.has(c)) {
              logWant.add(c);
              missing.set('l:codes', async () => {
                const cs = [...logWant].filter(x => !logBy.has(x)); cs.forEach(x => logBy.set(x, []));
                for (const r of await qr('select * from public."접속기록" where "번호" = any($1::text[]) order by id', [cs])) { const k = S(r['번호']); if (logBy.has(k)) logBy.get(k).push(r); }
              });
              return [];
            }
            return logBy.get(c).map(logObj).concat(accessNew.filter(r => S(r['번호']) === c).map(logObj));
          }
          if (!logRows) { missing.set('l', async () => { logRows = vis(await qr('select * from public."접속기록" order by id desc limit 20000')); }); return []; }
          return logRows.map(logObj).reverse().concat(accessNew.map(logObj));
        },
        saveImage: o => {
          // Storage 경로는 영문·숫자·._- 만 (한글·공백·콜론이 든 반 이름·숙제 이름은 경로에 안 씀 — 뜻은 「숙제사진」 표가 가짐)
          const safe = x => String(x).replace(/[^A-Za-z0-9._-]/g, '_');
          const path = safe(String(o.name).split('_')[0]) + '/' + safe(o.name);
          uploads.push({ path, mime: o.mime, b64: o.b64 }); return path;
        },
        trashImage: id => { removes.push(id); },   // QnA 질문을 지울 때 사진 파일도 지움 (저장이 끝난 뒤 Storage 에서)
        readImage: id => {
          if (!imgs.has(id)) { missing.set('i:' + id, async () => { imgs.set(id, await storage.download(id)); }); return { mime: 'image/jpeg', b64: '' }; }
          return imgs.get(id);
        }
      };
      let result;
      result = fn ? fn(env, { trash: id => { removes.push(id); } }) : Logic.handle(env, action, payload);
      if (missing.size) { await Promise.all([...missing.values()].map(f => f())); continue; }
      // 저장: 사진 먼저(실패하면 DB 는 그대로), 그다음 바뀐 줄·캐시·접속기록을 한 트랜잭션으로
      await Promise.all(uploads.map(u => storage.upload(u.path, u.mime, u.b64)));   // 한꺼번에 (드라이브는 장당 2~4초 — 쓰기 잠금을 오래 잡지 않게)
      const dataChanged = Object.keys(work).some(t => diff(t, work[t]).any), changed = dataChanged || cacheW.size || accessNew.length;
      if (changed) {
        const commit = async qq => {
          for (const t of Object.keys(work)) await save(qq, t, work[t]);
          // 자료 판 번호(DATA_VER): 표 내용이 바뀔 때만 1 올림 — 성적 탭 60초 갱신이 「바뀐 게 없음」을 표를 안 읽고 알 수 있게 (2026-12-01). 로그인 열쇠·접속기록만 쓴 요청은 안 올림
          if (dataChanged) await qq("insert into public.kv_props(k,v) values('DATA_VER','1') on conflict(k) do update set v=(coalesce(nullif(public.kv_props.v,''),'0')::bigint+1)::text");
          for (const [k, o] of cacheW) {
            if (o.v === null) await qq('delete from public.kv_cache where k=$1', [k]);
            else await qq('insert into public.kv_cache(k,v,exp) values($1,$2,now()+make_interval(secs=>$3)) on conflict(k) do update set v=excluded.v, exp=excluded.exp', [k, o.v, o.sec]);
          }
          for (const r of accessNew) await qq('insert into public."접속기록"(' + Logic.ACCESS_HEAD.map(Q).join(',') + ') values(' + Logic.ACCESS_HEAD.map((_, i) => '$' + (i + 1)).join(',') + ')', Logic.ACCESS_HEAD.map(h => S(r[h])));
        };
        if (inTx) await commit(qr); else await tx(commit);
        // 다음 요청이 새 내용을 보게 함 (이 러너가 오래 살아 있을 때 대비)
        Object.keys(work).forEach(t => { delete base[t]; }); kv.clear(); logRows = null; logBy.clear(); quizBy.clear(); quizDayRows = null;
      }
      for (const id of removes) { try { await storage.remove(id); } catch (e) { /* 파일이 이미 없으면 그냥 둠 */ } }
      return result;
    }
    throw new Error('저장소를 읽는 데 너무 오래 걸려요.');
  }
  function shape(t, r) { const o = {}; cols(t).forEach(h => { o[h] = S(r[h]); }); return o; }
  function diff(t, w) {
    const b = base[t] || [], bm = new Map(b.map(r => [r.id, r]));
    const ins = w.rows.filter(r => r.id === null);
    const keep = w.rows.filter(r => r.id !== null);
    const keepIds = new Set(keep.map(r => r.id));   // 줄 수의 제곱으로 비교하지 않게 (숙제사진처럼 큰 표에서 몇 초씩 걸렸음)
    const del = b.filter(r => !keepIds.has(r.id)).map(r => r.id);
    const upd = keep.filter(r => cols(t).some(h => S(r[h]) !== S(bm.get(r.id)[h])));
    return { ins, del, upd, any: ins.length || del.length || upd.length };
  }
  async function save(qq, t, w) {
    const d = diff(t, w), c = cols(t);
    if (d.del.length) await qq('delete from public.' + Q(t) + ' where id = any($1::bigint[])', [d.del]);
    for (const r of d.upd) await qq('update public.' + Q(t) + ' set ' + c.map((h, i) => Q(h) + '=$' + (i + 2)).join(',') + ' where id=$1', [r.id].concat(c.map(h => S(r[h]))));
    for (const r of d.ins) await qq('insert into public.' + Q(t) + '(' + c.map(Q).join(',') + ') values(' + c.map((_, i) => '$' + (i + 1)).join(',') + ')', c.map(h => S(r[h])));
  }
  return { run, stats };
}

/** 성적 탭 자동 갱신 빠른 길 (2026-12-01): 자료 판 번호(DATA_VER) + 10분 칸이 화면이 가진 dver 와 같고 열쇠가 그 학생 것이면 same=true.
 *  ver 는 표를 읽기 「전에」 정함 — 읽는 사이에 저장이 끼면 다음 갱신에서 다시 받게 */
export async function pollCheck(q, payload, nowMs = Date.now()) {
  const tok = S(payload.tok), code = S(payload.code).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const [r] = await q("select (select v from public.kv_props where k='DATA_VER') as dv, (select v from public.kv_cache where k=$1 and exp>now()) as who", ['stu:' + tok]);
  const ver = S((r && r.dv) || '0') + '|' + Math.floor(nowMs / 600000);
  return { ver, same: S(payload.poll) === '1' && !!tok && S(payload.dver) === ver && !!r && S(r.who) === code };
}

