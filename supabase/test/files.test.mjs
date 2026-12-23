// 자료실: node supabase/test/files.test.mjs (가짜 DB·저장소)
import assert from 'node:assert';
import * as files from '../functions/api-dev/files.js';

let kv = '', sizes = {}, n = 0;
const q = async (sql, params) => {
  if (sql.startsWith('select v')) return kv ? [{ v: kv }] : [];
  if (sql.startsWith('insert')) { kv = params[0]; return []; }
  return [{ code: 'A', name: '개념반', active: 'Y' }, { code: 'X', name: '옛 반', active: 'N' }];
};
const blobs = { ensure: async () => {}, uploadUrl: async (p) => 'up:' + p, size: async (p) => sizes[p] || 0, url: async (p) => 'get:' + p, remove: async (p) => { delete sizes[p]; } };
const who = async (tok) => tok === 'a' ? { ok: true, data: { classes: ['A'] } } : tok === 'b' ? { ok: true, data: { classes: ['B'] } } : { ok: false, error: '다시 로그인해 주세요.', needLogin: true };
const h = (a, p) => files.handle(a, p, { q, blobs, who, isAdmin: async (t) => t === 'T', now: () => '2026-12-23 10:00', uuid: () => 'abcdef000' + (++n) + '-1111-2222-3333-444444444444' });

const up = async (title, classes) => {
  const u = await h('docUpload', { token: 'T', name: title + '.pdf', size: 1000 });
  assert.ok(u.ok, u.error);
  assert.ok(!(await h('docSave', { token: 'T', id: u.data.id, title, cat: '지리', classes })).ok, '올라가기 전에는 저장 안 됨');
  sizes[u.data.id + '.pdf'] = 1000;
  assert.ok((await h('docSave', { token: 'T', id: u.data.id, title, cat: '지리', classes })).ok);
  return u.data.id;
};
const all = await up('세계지리', []), onlyB = await up('B반 자료', ['B']);
assert.deepStrictEqual((await h('docList', { tok: 'a' })).data.map((d) => d.id), [all], '반이 다르면 안 보임');
assert.strictEqual((await h('docList', { tok: 'b' })).data.length, 2);
assert.ok(!('classes' in (await h('docList', { tok: 'b' })).data[0]), '학생 응답에 반 목록 없음');
assert.strictEqual((await h('docList', { tok: 'x' })).needLogin, true);
assert.ok(!(await h('docUrl', { tok: 'a', id: onlyB })).ok, '다른 반 자료는 못 받음');
assert.strictEqual((await h('docUrl', { tok: 'a', id: all })).data.url, 'get:' + all + '.pdf');
assert.strictEqual((await h('docUrl', { token: 'T', id: onlyB })).data.url, 'get:' + onlyB + '.pdf');
assert.strictEqual((await h('docUrl', { token: 'bad', id: all, tok: 'a' })).needLogin, true);
for (const a of ['docAdminList', 'docUpload', 'docSave', 'docDelete']) assert.strictEqual((await h(a, { tok: 'a' })).needLogin, true, a);
assert.ok(!(await h('docUpload', { token: 'T', name: 'a.exe', size: 1 })).ok);
assert.ok(!(await h('docUpload', { token: 'T', name: 'a.pdf', size: files.MAX_BYTES + 1 })).ok);
assert.deepStrictEqual((await h('docAdminList', { token: 'T' })).data.classes, [{ code: 'A', name: '개념반' }]);
assert.ok((await h('docSave', { token: 'T', id: onlyB, title: '새 제목', cat: '기타', classes: [] })).ok);
assert.strictEqual((await h('docList', { tok: 'a' })).data.length, 2);
assert.ok((await h('docDelete', { token: 'T', id: all })).ok);
assert.strictEqual((await h('docList', { tok: 'a' })).data.length, 1);
assert.ok(!sizes[all + '.pdf'], '파일도 지움');
console.log('files.test 통과');
