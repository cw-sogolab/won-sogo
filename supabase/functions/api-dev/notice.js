// 공지 팝업 (2026-12-23 선생님): 강사가 올리면 학생이 들어올 때 한 번 뜸. 목록 = kv_props 'NOTICES', 사진 = 'NOTICE_IMG_<id>' (작게 줄인 JPEG).
// 원생만(원외생 제외) · 반을 고르면 그 반만 · 끝나는 날까지(그날 포함).
export const ACTIONS = ['noticeList', 'noticeAdminList', 'noticeSave', 'noticeSwitch', 'noticeDelete'];
export const IMG_MAX = 400 * 1024;   // base64 글자 수
const fail = (error, more) => Object.assign({ ok: false, error }, more);
const ok = (data) => ({ ok: true, data });
const S = (v) => String(v == null ? '' : v);

async function prop(q, k) {
  const r = await q('select v from public.kv_props where k=$1', [k]);
  return r.length ? S(r[0].v) : '';
}
const setProp = (q, k, v) => q('insert into public.kv_props(k,v) values($1,$2) on conflict(k) do update set v=excluded.v', [k, v]);
async function load(q) { try { const a = JSON.parse(await prop(q, 'NOTICES')); return Array.isArray(a) ? a : []; } catch { return []; } }
const save = (q, list) => setProp(q, 'NOTICES', JSON.stringify(list));
const imgKey = (id) => 'NOTICE_IMG_' + id;

/** deps: q · isAdmin(token) · who(tok) = 엔진 docWho · now() 'YYYY-MM-DD HH:MM' · uuid() */
export async function handle(action, p, { q, isAdmin, who, now, uuid }) {
  p = p || {};
  const today = now().slice(0, 10);
  if (action === 'noticeList') {
    const w = await who(S(p.tok));
    if (!w.ok) return w;
    const seen = Array.isArray(p.seen) ? p.seen.map(S) : [];
    const mine = (await load(q)).filter((n) => n.on && (!n.until || today <= n.until) && seen.indexOf(n.id) < 0 &&
      (!n.classes.length || n.classes.some((c) => w.data.classes.indexOf(c) >= 0))).reverse().slice(0, 3);
    const out = [];
    for (const n of mine) out.push({ id: n.id, title: n.title, body: n.body, img: n.img ? await prop(q, imgKey(n.id)) : '' });
    return ok(out);
  }
  if (!S(p.token) || !(await isAdmin(S(p.token)))) return fail('관리자 로그인이 필요해요.', { needLogin: true });
  const list = await load(q);
  if (action === 'noticeAdminList') {
    const cls = await q('select "반코드" as code, "반이름" as name, "활성" as active from public."반" order by id');
    return ok({ notices: list.slice().reverse(), classes: cls.filter((c) => S(c.active) !== 'N').map((c) => ({ code: S(c.code), name: S(c.name) })), today });
  }
  if (action === 'noticeSave') {
    const title = S(p.title).trim(), body = S(p.body).trim(), until = S(p.until), img = S(p.img);
    const classes = Array.isArray(p.classes) ? p.classes.map(S).filter(Boolean).slice(0, 50) : [];
    if (!title || title.length > 60) return fail('제목은 1~60자로 적어 주세요.');
    if (body.length > 2000) return fail('내용은 2000자까지 쓸 수 있어요.');
    if (!body && !img && !p.keepImg) return fail('내용이나 사진을 넣어 주세요.');
    if (until && !/^\d{4}-\d\d-\d\d$/.test(until)) return fail('끝나는 날짜를 다시 골라 주세요.');
    if (img && (img.length > IMG_MAX || img.indexOf('/9j/') !== 0)) return fail('사진이 너무 크거나 형식이 달라요.');
    let n = list.find((x) => x.id === S(p.id));
    if (p.id && !n) return fail('이 공지를 찾지 못했어요.');
    if (!n) { n = { id: 'N' + uuid().replace(/-/g, '').slice(0, 16), at: now(), on: true, img: false }; list.push(n); }
    Object.assign(n, { title, body, classes, until });
    if (img) { await setProp(q, imgKey(n.id), img); n.img = true; }
    else if (!p.keepImg) { n.img = false; await q('delete from public.kv_props where k=$1', [imgKey(n.id)]); }
    await save(q, list.slice(-30));
    return ok({ id: n.id });
  }
  const n = list.find((x) => x.id === S(p.id));
  if (!n) return fail('이 공지를 찾지 못했어요.');
  if (action === 'noticeSwitch') { n.on = !!p.on; await save(q, list); return ok({}); }
  if (action === 'noticeDelete') {
    await save(q, list.filter((x) => x !== n));
    await q('delete from public.kv_props where k=$1', [imgKey(n.id)]);
    return ok({});
  }
  return fail('알 수 없는 요청이에요: ' + action);
}
