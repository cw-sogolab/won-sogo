// 자료실 (2026-12-23 선생님): 수업 때 배부하는 PDF. 파일은 비공개 Storage 버킷 materials, 목록은 kv_props 'DOCS'(JSON).
// 원생만 받음(원외생·퇴원 제외) · 반을 고른 자료는 그 반만. 받기 주소는 잠깐(5분) 쓰는 서명 주소. 저장소(GitHub)는 공개라 파일을 거기 두지 않음.
// 기한(until, 선택): 그날(한국 시간)까지만 학생에게 보이고 받을 수 있음. 지나도 파일·목록은 남아 강사가 날짜를 바꾸면 다시 보임.
// 달이 있는 자료: 그 달에 수강한 학생만 보고, 그 달 비밀번호를 맞혀야 받음. 화면이 받은 PDF 에 번호를 찍고 그 비밀번호로 잠금.
// 달별 수강생(kv_props 'DOC_ENROLL')은 그 달에 누가 자료실을 열 때마다 「수강」 표를 보태 적어 둠(수강 표는 지금 반만 남아서). 강사가 지금 명단으로 다시 저장할 수 있음.
import * as seen from './seen.js';
export const CATS = ['정치', '경제', '현대사회', '지리', '역사', '공통'];   // 2026-12-23 선생님: 과목만 (옛 「단어」·「기타」는 공통)
const catOf = (c) => (c === '단어' || c === '기타' ? '공통' : c);
/** 자료의 분류들 (2026-12-23: 여러 개). 옛 자료는 cat 하나 */
const catsOf = (d) => { const a = (Array.isArray(d.cats) && d.cats.length ? d.cats : [d.cat]).map(catOf); return CATS.filter((c) => a.indexOf(c) >= 0); };
export const MAX_BYTES = 50 * 1024 * 1024;
export const ACTIONS = ['docList', 'docUrl', 'docAdminList', 'docUpload', 'docSave', 'docDelete', 'docPassword', 'docEnroll'];
const fail = (error, more) => Object.assign({ ok: false, error }, more);
const ok = (data) => ({ ok: true, data });
const S = (v) => String(v == null ? '' : v);

async function prop(q, k, empty) {
  const r = await q('select v from public.kv_props where k=$1', [k]);
  try { const v = JSON.parse(r.length ? r[0].v : ''); return v && typeof v === 'object' ? v : empty; } catch { return empty; }
}
const setProp = (q, k, v) => q('insert into public.kv_props(k,v) values($1,$2) on conflict(k) do update set v=excluded.v', [k, JSON.stringify(v)]);
const load = async (q) => { const a = await prop(q, 'DOCS', []); return Array.isArray(a) ? a : []; };
const store = (q, list) => setProp(q, 'DOCS', list);
const pathOf = (id) => id + '.pdf';
const pub = (d, pws) => ({ id: d.id, title: d.title, cat: catsOf(d).join(' · '), cats: catsOf(d), size: d.size, at: d.at, month: d.month || '', until: d.until || '', lock: !!pws[d.month || 'all'] });
const fits = (d, classes) => classes.length > 0 && (!d.classes.length || d.classes.some((c) => classes.indexOf(c) >= 0));
/** 학생 화면의 반 묶음 이름 (2027-01-01 선생님: 과목별 대신 「내 반 → 과목」). 특강은 반 이름에서 요일·시간을 뺌 */
const groupName = (c) => (c.kind === '특강' ? S(c.name).replace(/\[?[월화수목금토일]+\s*\d{1,2}:\d{2}\]?/g, '').trim() || '특강' : c.kind + '반');
/** 이 자료가 들어갈 내 반들. 반을 고른 자료 = 그 반, 모든 원생 자료 = 그 달 과목이 분류와 같은 내 반, 어디에도 안 맞으면 「공통」 */
function groupsOf(d, have, info) {
  const cats = catsOf(d);
  const hit = have.filter((x) => (d.classes.length ? d.classes.indexOf(x) >= 0 : !!d.month && cats.indexOf(((info[x] || {}).subj || {})[d.month]) >= 0));
  const names = [...new Set(hit.map((x) => info[x]).filter((c) => c && c.kind).map(groupName))];
  return names.length ? names : ['공통'];
}
const MONTH = /^20\d\d-(0[1-9]|1[0-2])$/;
export const PW = /^[A-Za-z0-9!@#$%^&*._-]{4,20}$/;   // PDF 암호는 영문·숫자만 (한글은 일부 앱에서 안 열림)

/** 「수강」 표 → {번호: [반]} */
async function roster(q) {
  const out = {};
  (await q('select "번호" as code, "반코드" as cls from public."수강" order by id')).forEach((r) => {
    const code = S(r.code).toUpperCase().replace(/[^A-Z0-9]/g, ''), cls = S(r.cls).split(',').map((x) => x.trim()).filter(Boolean);
    if (code && cls.length) out[code] = cls;
  });
  return out;
}
/** 이번 달 수강생을 보태 적음 (반이 바뀐 학생은 옛 반도 남김) */
async function remember(q, month) {
  const all = await prop(q, 'DOC_ENROLL', {}), cur = all[month] || {}, now = await roster(q);
  let changed = false;
  for (const code in now) {
    const merged = [...new Set([...(cur[code] || []), ...now[code]])];
    if (merged.length !== (cur[code] || []).length) { cur[code] = merged; changed = true; }
  }
  if (changed) { all[month] = cur; await setProp(q, 'DOC_ENROLL', all); }
  return all;
}

/** deps: q(SQL) · blobs{ensure,uploadUrl,size,url,remove} · isAdmin(token) · who(tok) = 엔진 docWho · month() 수업 기준 이번 달 · info() 반 정보 [{code, kind, time, subj{달: 과목}}] · tries(번호, 더할 수=1) 비밀번호 시도 횟수 · now() · uuid() */
export async function handle(action, p, { q, blobs, isAdmin, who, month, info, tries, now, uuid, hide }) {
  p = p || {};
  const admin = !!S(p.token) && await isAdmin(S(p.token));
  if (action === 'docList' || (action === 'docUrl' && !admin)) {
    if (action === 'docUrl' && p.token) return fail('관리자 로그인이 필요해요.', { needLogin: true });
    const w = await who(S(p.tok));
    if (!w.ok) return w;
    const { code, classes } = w.data, thisMonth = w.data.month, enroll = await remember(q, thisMonth), pws = await prop(q, 'DOC_PW', {});
    const today = now().slice(0, 10);
    const sees = (d) => (!d.until || today <= d.until) && (!d.month ? fits(d, classes) : fits(d, (enroll[d.month] || {})[code] || []) || (d.month === thisMonth && fits(d, classes)));
    const mine = (await load(q)).filter(sees);
    if (action === 'docList') {
      const info = Object.fromEntries((w.data.cls || []).map((c) => [c.code, c]));
      const have = (m) => (!m ? classes : [...new Set([...((enroll[m] || {})[code] || []), ...(m === thisMonth ? classes : [])])]);
      return ok(mine.map((d) => ({ ...pub(d, pws), groups: groupsOf(d, have(d.month), info) })).reverse());
    }
    const d = mine.find((x) => x.id === S(p.id));
    if (!d) return fail('이 자료를 찾지 못했어요.');
    const pw = pws[d.month || 'all'] || '';
    if (pw) {
      if (await tries(code) > 10) return fail('비밀번호를 여러 번 틀렸어요. 10분 뒤에 다시 해 주세요.');
      if (S(p.pw) !== pw) return fail('비밀번호가 달라요.', { badPw: true });
      await tries(code, -1);   // 맞으면 횟수를 돌려줌 (2026-12-23: 맞게 받아도 11번째부터 막히던 것)
    } else if (d.month) return fail('이 달 비밀번호가 아직 정해지지 않았어요. 선생님께 말해 주세요.');
    try { await seen.mark(q, 'doc', d.id, code); } catch (e) { console.error('seen doc', e); }   // 세기를 못 해도 받기는 됨
    // 이름(괄호의 지역 표시는 뺌) + 번호. 번호는 로그인 열쇠이기도 해서 뒤 3자리는 가려 찍음
    return ok({ url: await blobs.url(pathOf(d.id), d.title + '.pdf'), name: d.title + '.pdf', stamp: (S(w.data.name).replace(/\(.*?\)/g, '').trim() + ' ' + code.slice(0, -3) + '***').trim() });
  }
  if (!admin) return fail('관리자 로그인이 필요해요.', { needLogin: true });
  const list = await load(q);
  if (action === 'docAdminList') {
    const thisMonth = await month(), enroll = await remember(q, thisMonth), pws = await prop(q, 'DOC_PW', {});
    const cls = await q('select "반코드" as code, "반이름" as name, "활성" as active from public."반" order by id');
    const more = {}; (info ? await info() : []).forEach((c) => { more[c.code] = { kind: c.kind, time: c.time, subj: c.subj }; });
    const counts = {};
    for (const m in enroll) counts[m] = Object.keys(enroll[m]).length;
    const got = await seen.counts(q, 'doc', hide ? await hide() : null);
    return ok({ docs: list.slice().reverse().map((d) => ({ ...d, got: got[d.id] || 0, cat: catsOf(d).join(' · '), cats: catsOf(d) })), classes: cls.filter((c) => S(c.active) !== 'N').map((c) => ({ code: S(c.code), name: S(c.name), ...(more[S(c.code)] || {}) })), cats: CATS, today: now().slice(0, 10), month: thisMonth, passwords: pws, counts });
  }
  if (action === 'docPassword') {
    const m = S(p.month), pw = S(p.pw).trim();
    if (m !== 'all' && !MONTH.test(m)) return fail('달을 골라 주세요.');
    if (pw && !PW.test(pw)) return fail('비밀번호는 영문·숫자 4~20자로 정해 주세요.');
    const pws = await prop(q, 'DOC_PW', {});
    if (pw) pws[m] = pw; else delete pws[m];
    await setProp(q, 'DOC_PW', pws);
    return ok({});
  }
  if (action === 'docEnroll') {
    const m = S(p.month);
    if (!MONTH.test(m)) return fail('달을 골라 주세요.');
    const all = await prop(q, 'DOC_ENROLL', {});
    all[m] = await roster(q);
    await setProp(q, 'DOC_ENROLL', all);
    return ok({ count: Object.keys(all[m]).length });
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
    const id = S(p.id), title = S(p.title).trim(), asked = (Array.isArray(p.cats) ? p.cats : [p.cat]).map(S), cats = CATS.filter((c) => asked.indexOf(c) >= 0), classes = Array.isArray(p.classes) ? p.classes.map(S).filter(Boolean).slice(0, 50) : [], m = S(p.month), until = S(p.until);
    if (until && !/^\d{4}-\d\d-\d\d$/.test(until)) return fail('기한 날짜를 다시 골라 주세요.');
    if (!/^D[0-9a-zA-Z]{6,40}$/.test(id)) return fail('파일을 다시 골라 주세요.');
    if (!title || title.length > 80) return fail('제목은 1~80자로 적어 주세요.');
    if (!cats.length || asked.some((c) => CATS.indexOf(c) < 0)) return fail('분류를 골라 주세요.');
    if (m && !MONTH.test(m)) return fail('달을 다시 골라 주세요.');
    if (m && !(await prop(q, 'DOC_PW', {}))[m]) return fail('이 달 비밀번호를 먼저 정해 주세요.');
    const old = list.find((x) => x.id === id);
    if (old) Object.assign(old, { title, cat: cats[0], cats, classes, month: m, until });
    else {
      const size = await blobs.size(pathOf(id));
      if (!size) return fail('파일이 다 올라가지 않았어요. 다시 올려 주세요.');
      list.push({ id, title, cat: cats[0], cats, classes, month: m, until, size, at: now() });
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
    await seen.forget(q, 'doc', d.id);
    return ok({});
  }
  return fail('알 수 없는 요청이에요: ' + action);
}
