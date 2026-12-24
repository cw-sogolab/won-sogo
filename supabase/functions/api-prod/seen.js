// 받은 사람·본 사람 세기 (2026-12-24 선생님): 자료실 PDF 를 몇 명이 받았는지, 공개 질문을 몇 명이 열었는지.
// kv_props 'SEEN:<종류>:<id>' = {"번호":1,…}. 같은 학생은 몇 번을 해도 1명. 한 문장으로 더해서 동시에 와도 안 빠짐.
// 요청마다 읽는 설정(pgstore preload)에서는 SEEN: 을 뺌 — 커져도 다른 요청이 느려지지 않게.
const keyOf = (kind, id) => 'SEEN:' + kind + ':' + id;
export const mark = (q, kind, id, code) => q('insert into public.kv_props(k,v) values($1,jsonb_build_object($2::text,1)::text) on conflict(k) do update set v=(public.kv_props.v::jsonb || excluded.v::jsonb)::text', [keyOf(kind, id), code]);
export const forget = (q, kind, id) => q('delete from public.kv_props where k=$1', [keyOf(kind, id)]);
/** 종류 하나의 {id: 사람 수}. hide = 세지 않을 번호(QA 계정) */
export async function counts(q, kind, hide) {
  const head = keyOf(kind, ''), out = {};
  for (const r of await q('select k, v from public.kv_props where k like $1', [head + '%'])) {
    try { out[String(r.k).slice(head.length)] = Object.keys(JSON.parse(r.v)).filter((c) => !(hide && hide.has(c))).length; } catch { /* 깨진 칸은 0 */ }
  }
  return out;
}
