// 공지 팝업: node supabase/test/notice.test.mjs (가짜 DB)
import assert from 'node:assert';
import * as notice from '../functions/api-dev/notice.js';

const kv = {};
let n = 0, today = '2026-12-23';
const q = async (sql, params) => {
  if (sql.startsWith('select v')) return kv[params[0]] !== undefined ? [{ v: kv[params[0]] }] : [];
  if (sql.startsWith('insert')) { kv[params[0]] = params[1]; return []; }
  if (sql.startsWith('delete')) { delete kv[params[0]]; return []; }
  return [{ code: 'A', name: '개념반', active: 'Y' }];
};
const who = async (tok) => tok === 'a' ? { ok: true, data: { classes: ['A'] } } : tok === 'b' ? { ok: true, data: { classes: ['B'] } } : { ok: false, error: '다시 로그인해 주세요.', needLogin: true };
const h = (a, p) => notice.handle(a, p, { q, who, isAdmin: async (t) => t === 'T', now: () => today + ' 10:00', uuid: () => 'abc' + (++n) + '-0000-0000-0000-000000000000' });
const titles = async (tok, seen) => (await h('noticeList', { tok, seen })).data.map((x) => x.title);

for (const a of ['noticeAdminList', 'noticeSave', 'noticeSwitch', 'noticeDelete']) assert.strictEqual((await h(a, { tok: 'a' })).needLogin, true, a);
assert.ok(!(await h('noticeSave', { token: 'T', title: '', body: 'x' })).ok);
assert.ok(!(await h('noticeSave', { token: 'T', title: 'x', body: '' })).ok);
assert.ok(!(await h('noticeSave', { token: 'T', title: 'x', img: 'abcd' })).ok, 'JPEG 만');
const all = (await h('noticeSave', { token: 'T', title: '모두', body: '내용' })).data.id;
const onlyA = (await h('noticeSave', { token: 'T', title: 'A만', classes: ['A'], img: '/9j/AAAA', until: '2026-12-31' })).data.id;
assert.deepStrictEqual(await titles('a'), ['A만', '모두']);
assert.deepStrictEqual(await titles('b'), ['모두']);
assert.strictEqual((await h('noticeList', { tok: 'a' })).data[0].img, '/9j/AAAA');
assert.deepStrictEqual(await titles('a', [onlyA]), ['모두'], '본 것은 안 뜸');
assert.strictEqual((await h('noticeList', { tok: 'x' })).needLogin, true);
today = '2027-01-01';
assert.deepStrictEqual(await titles('a'), ['모두'], '끝나는 날이 지나면 안 뜸');
await h('noticeSwitch', { token: 'T', id: all, on: false });
assert.deepStrictEqual(await titles('a'), []);
assert.ok((await h('noticeSave', { token: 'T', id: onlyA, title: 'A만 고침', body: 'y', keepImg: true })).ok);
assert.strictEqual((await h('noticeList', { tok: 'a' })).data[0].img, '/9j/AAAA', '사진 그대로');
await h('noticeDelete', { token: 'T', id: onlyA });
assert.ok(!kv['NOTICE_IMG_' + onlyA], '사진도 지움');
assert.strictEqual((await h('noticeAdminList', { token: 'T' })).data.notices.length, 1);
console.log('notice.test 통과');
