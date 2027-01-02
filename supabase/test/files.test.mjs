// 자료실: node supabase/test/files.test.mjs (가짜 DB·저장소)
import assert from 'node:assert';
import * as files from '../functions/api-dev/files.js';

const kv = {}, sizes = {}, tried = {};
let n = 0, month = '2026-12';
let rows = [{ code: 'AA000111', cls: 'A' }, { code: 'BB000222', cls: 'B' }];
const q = async (sql, params) => {
  if (sql.startsWith('select k')) return Object.keys(kv).filter((k) => k.startsWith(params[0].slice(0, -1))).map((k) => ({ k, v: kv[k] }));
  if (sql.startsWith('delete')) { delete kv[params[0]]; return []; }
  if (sql.includes('jsonb_build_object')) { kv[params[0]] = JSON.stringify({ ...JSON.parse(kv[params[0]] || '{}'), [params[1]]: 1 }); return []; }
  if (sql.startsWith('select v')) return kv[params[0]] ? [{ v: kv[params[0]] }] : [];
  if (sql.startsWith('insert')) { kv[params[0]] = params[1]; return []; }
  if (sql.includes('"수강"')) return rows;
  return [{ code: 'A', name: '개념반', active: 'Y' }, { code: 'X', name: '옛 반', active: 'N' }];
};
const blobs = { ensure: async () => {}, uploadUrl: async (p) => 'up:' + p, size: async (p) => sizes[p] || 0, url: async (p) => 'get:' + p, remove: async (p) => { delete sizes[p]; } };
const who = async (tok) => {
  const code = { a: 'AA000111', b: 'BB000222', c: 'CC000333' }[tok], r = rows.find((x) => x.code === code);
  return code ? { ok: true, data: { code, name: '가상민(광주)', classes: r ? r.cls.split(',') : [], month } } : { ok: false, error: '다시 로그인해 주세요.', needLogin: true };
};
const h = (a, p) => files.handle(a, p, { q, blobs, who, isAdmin: async (t) => t === 'T', month: async () => month, tries: async (c, k = 1) => (tried[c] = (tried[c] || 0) + k), now: () => '2026-12-23 10:00', uuid: () => 'abcdef000' + (++n) + '-1111-2222-3333-444444444444' });
const ids = async (tok) => (await h('docList', { tok })).data.map((d) => d.id);

const up = async (title, classes, m) => {
  const u = await h('docUpload', { token: 'T', name: title + '.pdf', size: 1000 });
  assert.ok(u.ok, u.error);
  assert.ok(!(await h('docSave', { token: 'T', id: u.data.id, title, cat: '지리', classes, month: m })).ok, '올라가기 전에는 저장 안 됨');
  sizes[u.data.id + '.pdf'] = 1000;
  const r = await h('docSave', { token: 'T', id: u.data.id, title, cat: '지리', classes, month: m });
  assert.ok(r.ok, r.error);
  return u.data.id;
};
assert.ok(!(await h('docPassword', { token: 'T', month: '2026-12', pw: '한글비번' })).ok);
assert.ok(!(await h('docPassword', { token: 'T', month: '2026-12', pw: 'ab' })).ok);
const u0 = await h('docUpload', { token: 'T', name: 'x.pdf', size: 1 });
sizes[u0.data.id + '.pdf'] = 1;
assert.ok(!(await h('docSave', { token: 'T', id: u0.data.id, title: 'x', cat: '지리', month: '2026-12' })).ok, '비밀번호 없는 달에는 못 올림');
assert.ok((await h('docPassword', { token: 'T', month: '2026-12', pw: 'dec1234' })).ok);
assert.ok((await h('docPassword', { token: 'T', month: '2027-01', pw: 'jan1234' })).ok);

const all = await up('상시 자료', [], ''), onlyB = await up('B반 자료', ['B'], ''), dec = await up('12월', [], '2026-12'), jan = await up('1월', [], '2027-01');
assert.deepStrictEqual(await ids('a'), [dec, all], '12월 수강생: 상시 + 12월 (다른 반·다음 달은 안 보임)');
assert.deepStrictEqual(await ids('b'), [dec, onlyB, all]);
assert.deepStrictEqual(await ids('c'), [], '지금 반이 없으면 아무것도 안 보임');
assert.strictEqual((await h('docList', { tok: 'x' })).needLogin, true);

// 학생 목록의 반 묶음 (2027-01-01): 반을 고른 자료 = 그 반, 모든 원생 자료 = 그 달 과목이 분류와 같은 반, 나머지 「공통」
{
  const cls = [{ code: 'A', name: '개념반', kind: '개념', subj: { '2026-12': '지리' } }, { code: 'B', name: '단풀반', kind: '단풀', subj: { '2026-12': '정치' } }];
  const who2 = async () => ({ ok: true, data: { code: 'BB000222', name: '가상', classes: ['B'], month, cls } });
  const got = (await files.handle('docList', { tok: 'b' }, { q, blobs, who: who2, isAdmin: async () => false, month: async () => month, now: () => '2026-12-23 10:00' })).data;
  const g = (id) => got.find((d) => d.id === id).groups;
  assert.deepStrictEqual(g(onlyB), ['단풀반']); assert.deepStrictEqual(g(all), ['공통']); assert.deepStrictEqual(g(dec), ['공통'], '과목이 다르면 공통');
  cls[1].subj['2026-12'] = '지리';
  const again = (await files.handle('docList', { tok: 'b' }, { q, blobs, who: who2, isAdmin: async () => false, month: async () => month, now: () => '2026-12-23 10:00' })).data;
  assert.deepStrictEqual(again.find((d) => d.id === dec).groups, ['단풀반']);
}
assert.strictEqual((await h('docUrl', { tok: 'a', id: dec, pw: 'no' })).badPw, true);
const got = (await h('docUrl', { tok: 'a', id: dec, pw: 'dec1234' })).data;
assert.deepStrictEqual(got, { url: 'get:' + dec + '.pdf', name: '12월.pdf', stamp: '가상민 AA000***' });
for (let i = 0; i < 15; i++) assert.ok((await h('docUrl', { tok: 'a', id: dec, pw: 'dec1234' })).ok, '맞는 비밀번호로는 몇 번 받아도 안 막힘');
assert.ok((await h('docUrl', { tok: 'a', id: all })).ok, '상시 비밀번호가 없으면 바로');
assert.ok(!(await h('docUrl', { tok: 'a', id: jan, pw: 'jan1234' })).ok, '등록 안 한 달은 비밀번호를 알아도 못 받음');
assert.ok(!(await h('docUrl', { tok: 'a', id: onlyB })).ok);
for (let i = 0; i < 12; i++) await h('docUrl', { tok: 'a', id: dec, pw: 'no' });
assert.ok(/10분/.test((await h('docUrl', { tok: 'a', id: dec, pw: 'dec1234' })).error), '너무 많이 틀리면 막힘');

// 다음 달: A 는 그만두고, C 가 새로 등록
month = '2027-01';
rows = [{ code: 'BB000222', cls: 'B' }, { code: 'CC000333', cls: 'A' }];
assert.deepStrictEqual(await ids('c'), [jan, all], '새 학생은 지난달 자료가 안 보임');
assert.deepStrictEqual(await ids('b'), [jan, dec, onlyB, all], '계속 다닌 학생은 둘 다');
assert.deepStrictEqual(await ids('a'), [dec], '그만둔 학생에게는 다녔던 달만 남음');
// 강사가 지금 명단으로 다시 저장
assert.strictEqual((await h('docEnroll', { token: 'T', month: '2026-12' })).data.count, 2);
assert.deepStrictEqual(await ids('a'), []);

for (const a of ['docAdminList', 'docUpload', 'docSave', 'docDelete', 'docPassword', 'docEnroll']) assert.strictEqual((await h(a, { tok: 'a' })).needLogin, true, a);
assert.strictEqual((await h('docUrl', { token: 'bad', id: all, tok: 'a' })).needLogin, true);
assert.strictEqual((await h('docUrl', { token: 'T', id: jan })).data.url, 'get:' + jan + '.pdf');
assert.ok(!(await h('docUpload', { token: 'T', name: 'a.exe', size: 1 })).ok);
assert.ok(!(await h('docUpload', { token: 'T', name: 'a.pdf', size: files.MAX_BYTES + 1 })).ok);
const adm = (await h('docAdminList', { token: 'T' })).data;
assert.deepStrictEqual(adm.classes, [{ code: 'A', name: '개념반' }]);
assert.strictEqual(adm.passwords['2027-01'], 'jan1234');
// 강사 화면의 반 이름 「단풀 경제」 (2027-01-02): 종류·요일·달별 과목이 같이 감
{
  const info = async () => [{ code: 'A', name: '개념반 토일 13:00', kind: '개념', time: '토일 13:00', subj: { '2027-01': '지리' } }];
  const r = (await files.handle('docAdminList', { token: 'T' }, { q, blobs, who, info, isAdmin: async (t) => t === 'T', month: async () => month, now: () => '2026-12-23 10:00' })).data;
  assert.deepStrictEqual(r.classes, [{ code: 'A', name: '개념반', kind: '개념', time: '토일 13:00', subj: { '2027-01': '지리' } }]);
}
assert.strictEqual(adm.docs.find((d) => d.id === dec).got, 1, '같은 학생이 여러 번 받아도 1명, 강사가 받은 것은 안 셈');
assert.strictEqual(adm.docs.find((d) => d.id === jan).got, 0);
assert.ok((await h('docDelete', { token: 'T', id: all })).ok);
assert.ok(!kv['SEEN:doc:' + all], '지우면 센 것도 지움');
assert.ok(!sizes[all + '.pdf'], '파일도 지움');
// 기한: 그날까지만 보이고, 지나면 학생에게 안 보임 (강사 목록에는 남음)
{
  const u = await h('docUpload', { token: 'T', name: 'u.pdf', size: 10 });
  sizes[u.data.id + '.pdf'] = 10;
  const base = { token: 'T', id: u.data.id, title: '기한', cat: '지리', classes: [], month: '' };
  assert.ok(!(await h('docSave', { ...base, until: '12/31' })).ok);
  assert.ok((await h('docSave', { ...base, until: '2026-12-23' })).ok);
  const tok = 'c';
  assert.ok((await ids(tok)).includes(u.data.id), '그날까지는 보임');
  assert.ok((await h('docSave', { ...base, until: '2026-12-22' })).ok);
  assert.ok(!(await ids(tok)).includes(u.data.id), '지나면 안 보임');
  assert.ok(!(await h('docUrl', { tok, id: u.data.id })).ok, '받기도 안 됨');
  assert.ok((await h('docAdminList', { token: 'T' })).data.docs.some((d) => d.id === u.data.id));
}
// 분류 여러 개 (2026-12-23). 옛 자료(cat 하나)와 옛 화면의 요청도 그대로 됨
{
  const u = await h('docUpload', { token: 'T', name: 'm.pdf', size: 10 }), id = u.data.id;
  sizes[id + '.pdf'] = 10;
  const base = { token: 'T', id, title: '지도', classes: [], month: '' }, seen = async () => (await h('docList', { tok: 'c' })).data.find((d) => d.id === id);
  for (const cats of [[], ['지리', '단어'], undefined]) assert.ok(!(await h('docSave', { ...base, cats })).ok, '없거나 모르는 분류는 거절');
  assert.ok((await h('docSave', { ...base, cats: ['역사', '지리', '역사'] })).ok);
  assert.deepStrictEqual((await seen()).cats, ['지리', '역사']); assert.strictEqual((await seen()).cat, '지리 · 역사');
  assert.deepStrictEqual((await h('docAdminList', { token: 'T' })).data.docs.find((d) => d.id === id).cats, ['지리', '역사']);
  assert.ok((await h('docSave', { ...base, cat: '경제' })).ok); assert.deepStrictEqual((await seen()).cats, ['경제']);
  const raw = JSON.parse(kv.DOCS), old = raw.find((d) => d.id === id); delete old.cats; old.cat = '단어'; kv.DOCS = JSON.stringify(raw);
  assert.deepStrictEqual((await seen()).cats, ['공통']);
}

console.log('files.test 통과');
