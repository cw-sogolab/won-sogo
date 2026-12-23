// 질문 알림: node supabase/test/telegram.test.mjs (가짜 DB·가짜 텔레그램)
import assert from 'node:assert';
import * as tg from '../functions/api-dev/telegram.js';

const kv = {}, sent = [];
let updates = [];
const q = async (sql, p) => {
  if (sql.startsWith('select')) return kv[p[0]] !== undefined ? [{ v: kv[p[0]] }] : [];
  if (sql.startsWith('insert')) kv[p[0]] = p[1];
  if (sql.startsWith('delete')) delete kv[p[0]];
  return [];
};
const fetchFn = async (url, o) => {
  const method = url.split('/').pop(), body = JSON.parse(o.body);
  if (method === 'sendMessage') sent.push(body);
  return { json: async () => ({ ok: true, result: method === 'getMe' ? { username: 'test_bot' } : method === 'getUpdates' ? updates : {} }) };
};
const deps = { q, fetchFn, token: 'x', isAdmin: async (t) => t === 'T', uuid: () => '1234abcd-1234-abcd-1234-abcdabcdabcd' };
const h = (a, p, d) => tg.handle(a, p, d || deps);

for (const a of tg.ACTIONS) assert.strictEqual((await h(a, { token: 'no' })).needLogin, true, a);
assert.strictEqual(await tg.notifyAsk(deps, '경제', false), false, '연결 전에는 안 보냄');
assert.strictEqual((await h('tgStatus', { token: 'T' }, { ...deps, token: '' })).data.hasToken, false);
const link = (await h('tgLink', { token: 'T' })).data.url;
const code = link.split('start=')[1];
updates = [{ message: { text: '/start', chat: { id: 1, type: 'private', first_name: '남' } } }];
assert.ok(!(await h('tgConfirm', { token: 'T' })).ok, '코드 없는 대화는 연결 안 됨');
updates.push({ message: { text: '/start ' + code, chat: { id: 2, type: 'private', first_name: '선생님' } } });
assert.strictEqual((await h('tgConfirm', { token: 'T' })).data.name, '선생님');
assert.ok(await tg.notifyAsk(deps, '경제', false));
assert.strictEqual(sent.at(-1).chat_id, 2);
assert.ok(/^새 질문 · 경제\n/.test(sent.at(-1).text));
assert.strictEqual(await tg.notifyAsk({ ...deps, fetchFn: async () => { throw new Error('down'); } }, '경제', true), false);
await h('tgUnlink', { token: 'T' });
assert.strictEqual(await tg.notifyAsk(deps, '경제', false), false);
console.log('telegram.test 통과');
