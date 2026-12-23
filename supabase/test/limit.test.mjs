// 로그인 한도: node supabase/test/limit.test.mjs
import { PGlite } from '@electric-sql/pglite';
import assert from 'node:assert';
import { guard, hit, ipOf, RULES } from '../functions/api-dev/limit.js';
import { who } from '../functions/api-dev/quiz.js';
const db = new PGlite();
await db.exec('create table kv_cache(k text primary key, v text, exp timestamptz); create table kv_props(k text primary key, v text); create table "원생"("일련번호" text,"이름" text,"상태" text,"발급일" text);');
const q = async (t, p) => (await db.query(t, p)).rows;
const H = (o) => new Headers(o);
assert.strictEqual(ipOf(H({ 'cf-connecting-ip': '1.2.3.4', 'x-forwarded-for': '9.9.9.9' })), '1.2.3.4');
assert.strictEqual(ipOf(H({ 'x-forwarded-for': '5.6.7.8, 10.0.0.1' })), '5.6.7.8');
assert.strictEqual(ipOf(H({ 'x-forwarded-for': '2001:db8:0:1:aaaa::1' })), ipOf(H({ 'x-forwarded-for': '2001:db8:0:1:bbbb:1:2:3' })), 'IPv6 은 앞 네 칸');
assert.strictEqual(ipOf(H({ 'x-forwarded-for': '2001:db8::1' })), '2001:db8:0:0');
assert.strictEqual(ipOf(H({})), 'none');
const bad = async () => ({ ok: false, error: '달라요' }), good = async () => ({ ok: true });
const val = async (k) => Number(((await q('select v from kv_cache where k=$1', [k]))[0] || {}).v || 0);
// 강사: 한 위치에서 20번 틀리면 그 위치만 막히고 다른 위치(선생님)는 들어감
for (let i = 0; i < 20; i++) assert.strictEqual((await guard(q, 'adminLogin', 'A', bad)).error, '달라요');
let ran = 0;
assert.ok(/1시간/.test((await guard(q, 'adminLogin', 'A', async () => { ran++; return { ok: true }; })).error)); assert.strictEqual(ran, 0, '막히면 비밀번호를 보지도 않음');
assert.ok((await guard(q, 'adminLogin', 'B', good)).ok, '다른 위치는 들어감');
// 막힌 위치가 계속 두드려도 전체 칸은 안 늘어남
for (let i = 0; i < 300; i++) await guard(q, 'adminLogin', 'A', bad);
assert.strictEqual(await val('lim:adminLogin:*'), 20); assert.ok((await guard(q, 'adminLogin', 'B', good)).ok);
// 한꺼번에 보내도 한도만큼만 통과
ran = 0; await Promise.all(Array.from({ length: 100 }, () => guard(q, 'adminLogin', 'C', async () => { ran++; return { ok: false, error: 'x' }; })));
assert.ok(ran <= 20, '동시에 100번 → ' + ran + '번만 확인');
// 맞게 들어온 로그인·서버 오류는 횟수에 안 남음 (한 교실이 같은 와이파이로 들어와도)
for (let i = 0; i < 150; i++) assert.ok((await guard(q, 'login', 'S', good)).ok);
await assert.rejects(guard(q, 'login', 'S', async () => { throw new Error('db'); }));
assert.strictEqual(await val('lim:login:S'), 0); assert.strictEqual(await val('lim:login:*'), 0);
// 기한이 지나면 1부터
await q("update kv_cache set exp=now()-interval '1 second' where k='lim:adminLogin:A'");
assert.strictEqual(await hit(q, 'lim:adminLogin:A', RULES.adminLogin.sec), 1);
// 번호 확인도 위치별
const t = new Date('2026-12-23T12:00:00Z');
for (let i = 0; i < 121; i++) await who(q, 'KM482919', t, null, 'X');
assert.strictEqual((await who(q, 'KM482919', t, null, 'X')).error, 'busy'); assert.ok((await who(q, 'KM482919', t, null, 'Y')).ok);
console.log('limit.test 통과');
process.exit(0);
