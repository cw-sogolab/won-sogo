// 자료실 (2026-12-23 선생님): 수업 때 배부하는 PDF. 파일은 비공개 Storage 버킷 materials, 목록은 kv_props 'DOCS'(JSON).
// 원생만 받음(원외생·퇴원 제외) · 반을 고른 자료는 그 반만. 받기 주소는 잠깐(5분) 쓰는 서명 주소. 저장소(GitHub)는 공개라 파일을 거기 두지 않음.
export const CATS = ['지리', '역사', '정치', '경제', '현대사회', '단어', '기타'];
export const MAX_BYTES = 50 * 1024 * 1024;
export const ACTIONS = ['docList', 'docUrl', 'docAdminList', 'docUpload', 'docSave', 'docDelete'];
const fail = (error, more) => Object.assign({ ok: false, error }, more);
const ok = (data) => ({ ok: true, data });
const S = (v) => String(v == null ? '' : v);

async function load(q) {
  const r = await q("select v from public.kv_props where k='DOCS'");
  try { const a = JSON.parse(r.length ? r[0].v : '[]'); return Array.isArray(a) ? a : []; } catch { return []; }
}
const store = (q, list) => q("insert into public.kv_props(k,v) values('DOCS',$1) on conflict(k) do update set v=excluded.v", [JSON.stringify(list)]);
const pathOf = (id) => id + '.pdf';
const pub = (d) => ({ id: d.id, title: d.title, cat: d.cat, size: d.size, at: d.at });
const sees = (d, classes) => !d.classes.length || d.classes.some((c) => classes.indexOf(c) >= 0);

/** deps: q(SQL) · blobs{ensure,uploadUrl,size,url,remove} · isAdmin(token) · who(tok) = 엔진 docWho 응답 · now() 'YYYY-MM-DD HH:MM' · uuid() */
export async function handle(action, p, { q, blobs, isAdmin, who, now, uuid }) {
  p = p || {};
  const admin = !!S(p.token) && await isAdmin(S(p.token));
  if (action === 'docList' || (action === 'docUrl' && !admin)) {
    if (action === 'docUrl' && p.token) return fail('관리자 로그인이 필요해요.', { needLogin: true });
    const w = await who(S(p.tok));
    if (!w.ok) return w;
    const mine = (await load(q)).filter((d) => sees(d, w.data.classes));
    if (action === 'docList') return ok(mine.map(pub).reverse());
    const d = mine.find((x) => x.id === S(p.id));
    return d ? ok({ url: await blobs.url(pathOf(d.id), d.title + '.pdf') }) : fail('이 자료를 찾지 못했어요.');
  }
  if (!admin) return fail('관리자 로그인이 필요해요.', { needLogin: true });
  const list = await load(q);
  if (action === 'docAdminList') {
    const cls = await q('select "반코드" as code, "반이름" as name, "활성" as active from public."반" order by id');
    return ok({ docs: list.slice().reverse(), classes: cls.filter((c) => S(c.active) !== 'N').map((c) => ({ code: S(c.code), name: S(c.name) })), cats: CATS });
  }
  if (action === 'docUrl') {
    const d = list.find((x) => x.id === S(p.id));
    return d ? ok({ url: await blobs.url(pathOf(d.id), d.title + '.pdf') }) : fail('이 자료를 찾지 못했어요.');
  }
  if (action === 'docUpload') {
    const size = Number(p.size) || 0;
    if (!/\.pdf$/i.test(S(p.name))) return fail('PDF 파일만 올릴 수 있어요.');
    if (!(size > 0) || size > MAX_BYTES) return fail('파일은 한 개 50MB까지 올릴 수 있어요.');
    await blobs.ensure();
    const id = 'D' + uuid().replace(/-/g, '').slice(0, 20);
    return ok({ id, url: await blobs.uploadUrl(pathOf(id)) });
  }
  if (action === 'docSave') {
    const id = S(p.id), title = S(p.title).trim(), cat = S(p.cat), classes = Array.isArray(p.classes) ? p.classes.map(S).filter(Boolean).slice(0, 50) : [];
    if (!/^D[0-9a-zA-Z]{6,40}$/.test(id)) return fail('파일을 다시 골라 주세요.');
    if (!title || title.length > 80) return fail('제목은 1~80자로 적어 주세요.');
    if (CATS.indexOf(cat) < 0) return fail('분류를 골라 주세요.');
    const old = list.find((x) => x.id === id);
    if (old) Object.assign(old, { title, cat, classes });
    else {
      const size = await blobs.size(pathOf(id));
      if (!size) return fail('파일이 다 올라가지 않았어요. 다시 올려 주세요.');
      list.push({ id, title, cat, classes, size, at: now() });
    }
    await store(q, list);
    return ok({ id });
  }
  if (action === 'docDelete') {
    const i = list.findIndex((x) => x.id === S(p.id));
    if (i < 0) return fail('이 자료를 찾지 못했어요.');
    const [d] = list.splice(i, 1);
    await store(q, list);
    await blobs.remove(pathOf(d.id));
    return ok({});
  }
  return fail('알 수 없는 요청이에요: ' + action);
}
