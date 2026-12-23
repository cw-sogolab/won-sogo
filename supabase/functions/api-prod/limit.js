// 로그인 한도 (2026-12-23): 틀린 횟수를 접속 위치(IP)마다 따로 셈 — 전에는 모두 합쳐 세서 한 사람이 계속 틀리면 전원이 막혔음.
// 먼저 한 칸 쓰고(한 문장이라 동시에 여러 번 보내도 정확) 맞으면 돌려줌. 전체 한도는 여러 곳에서 나눠 시도할 때의 마지막 울타리.
// 기기마다 5번 틀리면 1분 막는 것은 그대로 logic.js 에 있음.
export const RULES = {
  login: { sec: 60, ip: 60, all: 200, msg: '번호를 여러 번 틀렸어요. 1분 뒤에 다시 해 주세요.' },            // 학원 와이파이는 여러 학생이 한 위치라 넉넉히
  adminLogin: { sec: 3600, ip: 20, all: 200, msg: '관리자 비밀번호가 여러 번 틀려서 1시간 동안 막혔어요. 그 뒤에 다시 해 주세요.' },
};
/** 요청 머리말 → 접속 위치. cf-connecting-ip 는 앞단이 적어 줌. IPv6 은 한 집이 주소를 많이 가지므로 앞 네 칸만 */
export function ipOf(headers) {
  const s = String(headers.get('cf-connecting-ip') || (headers.get('x-forwarded-for') || '').split(',')[0] || '').trim().toLowerCase().replace(/[^0-9a-f:.]/g, '').slice(0, 45);
  if (!s) return 'none';
  if (s.indexOf(':') < 0 || s.indexOf('.') >= 0) return s;
  const [head, tail] = s.split('::'), a = head ? head.split(':') : [];
  if (tail !== undefined) { const b = tail ? tail.split(':') : []; while (a.length + b.length < 8) a.push('0'); a.push(...b); }
  return a.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
}
/** 횟수 칸에 n 을 더하고 지금 값을 돌려줌. 기한이 지난 칸은 1부터. 돌려줄 때(n<0)는 살아 있는 칸만, 0 밑으로는 안 감 */
export async function hit(q, key, sec, n = 1) {
  if (n < 0) { await q('update public.kv_cache set v=greatest(0, v::int+$2::int)::text where k=$1 and exp>now()', [key, n]); return 0; }
  const r = await q(`insert into public.kv_cache(k,v,exp) values($1,'1',now()+make_interval(secs=>$2))
    on conflict(k) do update set v=case when public.kv_cache.exp>now() then (public.kv_cache.v::int+1)::text else '1' end,
    exp=case when public.kv_cache.exp>now() then public.kv_cache.exp else excluded.exp end returning v`, [key, sec]);
  return Number(r[0].v);
}
/** 로그인 요청을 한도 안에서만 돌림. fn() 이 {ok:true} 를 주거나 서버 오류로 끝나면 쓴 칸을 돌려줌 */
export async function guard(q, action, ip, fn) {
  const R = RULES[action], keys = ['lim:' + action + ':' + ip, 'lim:' + action + ':*'];
  const back = (ks) => Promise.all(ks.map((k) => hit(q, k, R.sec, -1)));
  if (await hit(q, keys[0], R.sec) > R.ip) { await back([keys[0]]); return { ok: false, error: R.msg }; }   // 이 위치만 막힘 — 전체 칸은 안 씀
  if (await hit(q, keys[1], R.sec) > R.all) { await back(keys); return { ok: false, error: R.msg }; }
  let res;
  try { res = await fn(); } catch (e) { await back(keys); throw e; }
  if (res && res.ok) await back(keys);
  return res;
}
