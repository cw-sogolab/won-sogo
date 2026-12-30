// node supabase/test/quiz.test.mjs — 퀴즈 서버 함수(who · stats · log)와 「관리자 토큰으로 학생 분석」(quizStats) 검사
import { PGlite } from '@electric-sql/pglite';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import assert from 'node:assert';
import { makeRunner } from '../functions/api-dev/pgstore.js';
import * as quiz from '../functions/api-dev/quiz.js';
const require = createRequire(import.meta.url);
process.env.TZ = 'Asia/Seoul';
const Logic = require('../../docs/dev/assets/logic.js');
const NOW = new Date('2026-11-24T12:00:00+09:00');

const db = new PGlite();
await db.exec('create schema storage; create table storage.buckets(id text primary key, name text, public boolean);');
for (const f of ['001_grades.sql', '002_qna.sql', '003_char.sql']) await db.exec(fs.readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));
await db.exec(fs.readFileSync(new URL('../migrations/004_shop.sql', import.meta.url), 'utf8'));
await db.exec(fs.readFileSync(new URL('../migrations/005_char_bg.sql', import.meta.url), 'utf8'));
await db.exec(fs.readFileSync(new URL('../migrations/006_indexes.sql', import.meta.url), 'utf8'));
const q = async (t, p) => (await db.query(t, p)).rows;
const tx = async fn => { await db.query('begin'); try { const r = await fn(q); await db.query('commit'); return r; } catch (e) { await db.query('rollback'); throw e; } };
let seq = 0;
const runner = makeRunner({ Logic, q, tx, now: () => NOW, uuid: () => 'tok-' + (++seq), storage: { remove: async () => {}, upload: async () => {}, download: async () => null } });

// 가상 학생 한 명만 (실제 명단 아님) · 퀴즈 기록 두 줄 (한 줄은 원외생)
await q(`insert into public."원생"("일련번호","이름","상태") values('KM482919','테스트학생','')`);
await q(`insert into public.kv_props(k,v) values('ADMIN_PASSWORD','pw-test'),('QUIZ_KEY','key-test')`);
await q(`insert into public."퀴즈기록"("번호","이름","반","범위","첫시도정답","걸린시간","틀린문항","시도횟수") values('KM482919','테스트학생','화목반','일본 지리 · 토도부현','8/10','120','P01 가','2'),('','손님','원외생','연습 · 세계','5/10','200','','1')`);
const ok = (name) => console.log('  ok  ' + name);

// 1) 관리자 로그인 → 토큰 (성적노트와 같은 흐름)
const login = await runner.run('adminLogin', { password: 'pw-test', dev: 'd1' }, { write: Logic.WRITES.includes('adminLogin') });
assert.ok(login.ok && login.data.token, '관리자 로그인');
const token = login.data.token;
ok('adminLogin → 토큰');

// 2) 토큰 검사
assert.strictEqual(await quiz.isAdmin(q, token), true); ok('isAdmin(진짜 토큰)');
assert.strictEqual(await quiz.isAdmin(q, 'tok-nope'), false); ok('isAdmin(없는 토큰)');
assert.strictEqual(await quiz.isAdmin(q, ''), false); assert.strictEqual(await quiz.isAdmin(q, undefined), false); ok('isAdmin(빈 값)');
assert.strictEqual(await quiz.isAdmin(q, "x' or '1'='1"), false); ok('isAdmin(이상한 값)');

// 3) 토큰으로 학생 분석 — 응답 모양은 key 방식과 같음
const a = await quiz.stats(q, token);
assert.ok(a.ok); assert.deepStrictEqual(a.head, ['타임스탬프', '이름', '반', '범위', '첫 시도 정답', '걸린 시간(초)', '틀린 문항', '시도 횟수', '언어', '복습 문항']);
assert.strictEqual(a.rows.length, 2); assert.ok(a.at);
assert.strictEqual(a.rows[0][1], '테스트학생'); assert.strictEqual(a.rows[0][4], '8/10'); assert.strictEqual(a.rows[0][5], 120);
ok('stats(token) → {ok,head,rows,at}');
let r = await quiz.stats(q, 'key-test'); assert.deepStrictEqual([r.ok, r.needLogin], [false, true]); assert.ok(!r.rows); ok('옛 QUIZ_KEY 로는 못 봄');

// 4) 거절
r = await quiz.stats(q, 'tok-nope'); assert.deepStrictEqual([r.ok, r.needLogin], [false, true]); assert.ok(!r.rows); ok('틀린 토큰 → needLogin');
r = await quiz.stats(q, ''); assert.strictEqual(r.ok, false); ok('둘 다 없음 → 거절');

// 5) 토큰이 만료되면(캐시 exp 지남) 거절
await q(`update public.kv_cache set exp=now()-interval '1 minute' where k=$1`, ['adm:' + token]);
r = await quiz.stats(q, token); assert.deepStrictEqual([r.ok, r.needLogin], [false, true]); ok('만료된 토큰 거절');

// 6) 비밀번호를 바꿔(ADMIN_GEN 변경) 예전 토큰이 무효가 되는지 — 새 로그인은 통과, 바뀐 뒤 예전 토큰은 거절
const l2 = await runner.run('adminLogin', { password: 'pw-test', dev: 'd2' }, { write: true });
assert.strictEqual(await quiz.isAdmin(q, l2.data.token), true);
await q(`insert into public.kv_props(k,v) values('ADMIN_GEN','2')`);
assert.strictEqual(await quiz.isAdmin(q, l2.data.token), false); ok('ADMIN_GEN 이 바뀌면 예전 토큰 무효');

// 7) 성적노트 쪽 검사와 같은 결과인지: 성적노트 강사 요청도 같은 토큰으로 통과/거절
await q(`delete from public.kv_props where k='ADMIN_GEN'`);
const l3 = await runner.run('adminLogin', { password: 'pw-test', dev: 'd3' }, { write: true });
const gr = await runner.run('bootstrap', { token: l3.data.token }, { write: Logic.WRITES.includes('bootstrap') });
assert.strictEqual(gr.ok, true); assert.strictEqual(await quiz.isAdmin(q, l3.data.token), true);
const gr2 = await runner.run('bootstrap', { token: 'tok-nope' }, {});
assert.strictEqual(gr2.ok, false); assert.strictEqual(await quiz.isAdmin(q, 'tok-nope'), false); ok('성적노트 isAdmin 과 같은 판정');

// 8) 랭킹 top[i] 에 캐릭터(char)·이름 첫 글자(ini) — 기존 칸(name·acc·q·c)은 그대로 (2026-11-26)
await q(`insert into public."원생"("일련번호","이름","상태") values('TR520615','둘째학생',''),('AB123450','셋째학생(동작)','')`);
await q(`insert into public."캐릭터"("번호","몸","모자","안경","키링","표시") values('KM482919','mint','cap','round','star','Y'),('TR520615','peach','none','none','none','N')`);
await q(`insert into public."퀴즈기록"("시각","번호","이름","반","범위","첫시도정답","걸린시간") values
  ('2026-11-23 21:00+09','KM482919','테스트학생','화목반','경제 1회','10/10','100'),('2026-11-23 21:01+09','TR520615','둘째학생','화목반','경제 1회','9/10','100'),
  ('2026-11-23 21:02+09','AB123450','셋째학생(동작)','화목반','경제 1회','8/10','100'),('2026-11-23 21:03+09','','이름만','화목반','경제 1회','7/10','100')`);
const rk = await quiz.rank(q, NOW);
const top = rk.lists['cls|전체|week'].top;
assert.deepStrictEqual(top.map(x => x.name), ['테○○○생', '둘○○생', '셋○○생'], '번호 없는 기록(이름만)은 날짜와 상관없이 랭킹에 안 들어감');
assert.deepStrictEqual(Object.keys(top[0]), ['name', 'acc', 'q', 'c', 'char', 'ini']);
assert.deepStrictEqual(top[0].char, { body: 'mint', hat: 'cap', glasses: 'round', charm: 'star', bg: 'none', hand: 'none' }); assert.strictEqual(top[0].ini, '테');
assert.strictEqual(top[1].char, null, '캐릭터를 끈 학생은 null'); assert.strictEqual(top[1].ini, '둘');
assert.deepStrictEqual(top[2].char, { body: 'lavender', hat: 'none', glasses: 'none', charm: 'none', bg: 'none', hand: 'none' }, '줄이 없으면 기본 모습'); assert.strictEqual(top[2].ini, '셋');
assert.deepStrictEqual([top[0].acc, top[0].q, top[0].c], [90, 20, 2]);   // 위 1)의 8/10 기록 + 10/10
assert.ok(Object.values(rk.lists).every(l => l.top.every(x => 'char' in x && 'ini' in x)), '모든 랭킹 목록에');
ok('rank: top 에 char·ini');
const no = await quiz.adminRank(q, 'tok-nope', NOW);
assert.deepStrictEqual([no.ok, no.needLogin, 'lists' in no], [false, true, false], '토큰이 틀리면 실명 랭킹을 안 줌');
const adm = await quiz.adminRank(q, l3.data.token, NOW), al = adm.lists['cls|전체|week'];
assert.deepStrictEqual(al.top.map(x => x.name), ['테스트학생', '둘째학생', '셋째학생(동작)'], '강사용은 실명(명단 표기)·같은 순서');
assert.deepStrictEqual(Object.keys(al.top[0]), ['name', 'acc', 'q', 'c']);
assert.deepStrictEqual(al.rest, []);
const am = adm.lists['cls|전체|month'];
assert.strictEqual(am.top.length + am.rest.length, am.total, '조건 미달도 rest 에 모두');
assert.ok((await quiz.rank(q, NOW)).lists['cls|전체|week'].top.every(x => /○/.test(x.name) && !('rest' in x)), '학생용 랭킹은 그대로 가림');
ok('adminRank: 관리자만 실명·전체');
await db.exec('drop table public."캐릭터"');
const rk2 = await quiz.rank(q, NOW);
assert.deepStrictEqual(rk2.lists['cls|전체|week'].top[1].char, { body: 'lavender', hat: 'none', glasses: 'none', charm: 'none', bg: 'none', hand: 'none' }, '캐릭터 표가 없어도(003 실행 전) 랭킹은 됨');
ok('rank: 캐릭터 표가 없어도 동작');
// 9) 결과 기록(log) 방어 (2026-11-30 보안 점검)
const cnt = async () => +(await q('select count(*) c from public."퀴즈기록"'))[0].c;
let n0 = await cnt();
// 시도 없는 기록은 늘 거절(2026-12-15 ATTEMPT_FROM 날짜 갈래 뺌) → 서버 채점 시도를 바로 만들어 붙임
const mkAtt = async (rid, n = 5) => { const id = 'tA' + (++seq) + Math.random().toString(36).slice(2, 8);
  await q(`insert into public.kv_cache(k,v,exp) values($1,$2,now()+interval '1 hour')`, ['qa:' + id, JSON.stringify({ rid, set: 'all', n, seed: 1, t0: NOW.getTime() })]); return id; };
r = await quiz.log(q, { rid: 'AB123450', cls: '화목반', setName: 'x', first: 5, n: 5, attempt: await mkAtt('AB123450') }, NOW); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(await cnt(), n0 + 1); ok('log: 명단 번호는 적음');
r = await quiz.log(q, { rid: 'ZZ999990', cls: '화목반', setName: 'x', first: 5, n: 5, attempt: await mkAtt('ZZ999990') }, NOW); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(await cnt(), n0 + 1); ok('log: 명단에 없는 번호는 같은 응답 · 안 적음');
for (const bad of [{ first: 0.5, n: 1 }, { first: -1, n: 0 }, { first: 6, n: 5 }, { first: 1, n: 101 }, { first: 'a', n: 5 }]) {
  r = await quiz.log(q, Object.assign({ rid: 'ZZ999990', cls: '화목반', setName: 'x' }, bad), NOW); assert.deepStrictEqual(r, { ok: false, error: 'score' });
  r = await quiz.log(q, Object.assign({ rid: 'AB123450', cls: '화목반', setName: 'x' }, bad), NOW); assert.deepStrictEqual(r, { ok: false, error: 'score' });
}
assert.strictEqual(await cnt(), n0 + 1); ok('log: 이상한 점수는 번호와 상관없이 같은 거절');
for (let i = 0; i < 40; i++) await quiz.log(q, { rid: 'AB123450', cls: '화목반', setName: 'y' + i, first: 1, n: 5, attempt: await mkAtt('AB123450') }, NOW);
assert.strictEqual(await cnt(), n0 + 30, '한 학생 10분에 30건까지만'); ok('log: 한 번호가 몰아 보내면 버림');
// 번호 없는 기록은 날짜와 상관없이 명단 학생으로 잇지 않고 랭킹에도 넣지 않음
const DEC = new Date('2026-12-02T12:00:00+09:00');
await q(`insert into public."퀴즈기록"("시각","번호","이름","반","범위","첫시도정답","걸린시간") values('2026-12-02 10:01+09','KM482919','테스트학생','화목반','경제 2회','10/10','100')`);
const rkA = await quiz.rank(q, DEC);
await q(`insert into public."퀴즈기록"("시각","번호","이름","반","범위","첫시도정답","걸린시간") values('2026-12-02 10:00+09','','테스트학생','화목반','경제 2회','0/10','100'),('2026-12-02 10:02+09','','지어낸이름','화목반','경제 2회','10/10','100')`);
const rkB = await quiz.rank(q, DEC);
assert.ok(rkA.lists['cls|전체|week'].top.some(x => x.ini === '테'));
assert.deepStrictEqual(rkB.lists, rkA.lists, '번호 없이 이름만 적어 보낸 기록은 랭킹을 바꾸지 못함'); ok('rank: 새 기록은 번호가 있어야 들어감');
await q(`insert into public.kv_cache(k,v,exp) values('adm:tok-st3','1',now()+interval '1 hour')`);
const st3 = await quiz.stats(q, 'tok-st3');
assert.ok(st3.rows.some(x => x[1] === '테스트학생' && x[4] === '0/10'), '강사 화면에는 적어 보낸 이름 그대로 남음'); ok('stats: 이름만 온 새 기록');
// 10) 본판 서버 모드: 개발 전용 번호(DEV_ONLY)는 없는 학생처럼 — 로그인·번호 확인·랭킹·기록 모두. DB 줄은 그대로
for (const f of ['003_char.sql', '005_char_bg.sql']) await db.exec(fs.readFileSync(new URL('../migrations/' + f, import.meta.url), 'utf8'));   // 위에서 지운 캐릭터 표를 다시 만듦
const HIDE = new Set(['AB123450']);
const prodRun = (a, p, o) => makeRunner({ Logic, q, tx, hide: HIDE, prod: true, now: () => NOW, uuid: () => 'ptok-' + (++seq), storage: { remove: async () => {}, upload: async () => {}, download: async () => null } }).run(a, p, o);
const devRun = (a, p, o) => makeRunner({ Logic, q, tx, now: () => NOW, uuid: () => 'dtok-' + (++seq), storage: { remove: async () => {}, upload: async () => {}, download: async () => null } }).run(a, p, o);
r = await prodRun('login', { code: 'AB123450', dev: 'pp' }); assert.strictEqual(r.ok, false, '본판: 숨긴 번호는 로그인 안 됨');
r = await devRun('login', { code: 'AB123450', dev: 'dd' }); assert.ok(r.ok, '개발판: 그대로 로그인');
r = await prodRun('login', { code: 'KM482919', dev: 'pp2' }); assert.ok(r.ok, '본판: 다른 학생은 그대로'); ok('prod: 숨긴 번호 로그인 거절');
assert.deepStrictEqual(await quiz.who(q, 'AB123450', NOW, HIDE), { ok: true, member: false }); assert.strictEqual((await quiz.who(q, 'AB123450', NOW)).member, true); ok('prod: who');
n0 = await cnt(); r = await quiz.log(q, { rid: 'AB123450', cls: '화목반', setName: 'p', first: 5, n: 5, attempt: await mkAtt('AB123450') }, new Date(NOW.getTime() + 3600e3), HIDE); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(await cnt(), n0); ok('prod: log 안 적음');
const rkP = await quiz.rank(q, DEC, HIDE), rkD = await quiz.rank(q, DEC);
assert.ok(!JSON.stringify(rkP.lists).includes('셋○○생') && JSON.stringify(rkD.lists).includes('셋○○생'), '본판 랭킹에는 없고 개발판에는 있음'); ok('prod: rank');
const before10 = +(await q(`select count(*) c from public."원생"`))[0].c;
await q(`insert into public.kv_props(k,v) values('CHAR_UNLOCK_ALL','Y') on conflict(k) do update set v='Y'`);
const tokP = (await prodRun('login', { code: 'KM482919', dev: 'pp3' })).data.tok, tokD = (await devRun('login', { code: 'KM482919', dev: 'dd3' })).data.tok;
const cgP = await prodRun('charGet', { tok: tokP }), cgD = await devRun('charGet', { tok: tokD });
assert.ok(cgP.ok && cgD.ok); assert.ok(cgD.data.items.filter(x => x.grade !== 'shop').every(x => x.owned), '개발판: 전부 열림'); assert.ok(cgP.data.items.some(x => x.grade !== 'shop' && !x.owned), '본판: 설정이 있어도 안 열림'); ok('prod: CHAR_UNLOCK_ALL 무시');
r = await prodRun('charSet', { tok: tokP, body: 'lavender' }, { write: true }); assert.ok(r.ok, r.error);
assert.strictEqual(+(await q(`select count(*) c from public."원생"`))[0].c, before10, '본판 쓰기가 숨긴 학생 줄을 지우지 않음');
assert.strictEqual(+(await q(`select count(*) c from public."원생" where "일련번호"='AB123450'`))[0].c, 1); ok('prod: 쓰기 뒤에도 숨긴 줄 그대로');

// 서버 채점 (2026-12-01)
{
  const { gen } = await import('../functions/api-dev/qgen.js');
  const G = gen();
  const ids = ['all','mix-jp','mix-w','jp-region','jp-pref','jp-feature','jp-capital','jp-land','jp-his','g-country','g-capital','g-feature','g-land','g-climate','g-stat','w-pol','w-eco','w-soc','w-his','w-geo','w-top','c-pol','c-eco','c-soc','c-his','c-geo','c-all','g-country,c-soc'];
  const key = (set, seed, n) => G.planSet(set, n, seed).map((pl, i) => { const x = G.buildQ(set, pl, G.QSEED(seed, i, 1)); return JSON.stringify([x.answer, x.correctOrder, (x.choices || []).map(c => typeof c === 'string' ? c : (c.main || c.ja || c.ko || JSON.stringify(c)))]); }).join('|');
  for (const id of ids) { const set = G.setById(id); assert.strictEqual(set.id, id, id); for (const seed of [1, 98765, 4000000000]) assert.strictEqual(key(set, seed, 30), key(set, seed, 30), id + ' 같은 시드 = 같은 문제'); }
  ok('서버 채점: 모든 범위에서 같은 시드면 같은 문제·같은 정답');
  const answers = (att) => G.planSet(G.setById(att.set), att.n, att.seed).map((pl, i) => { const x = G.buildQ(G.setById(att.set), pl, G.QSEED(att.seed, i, 1)); return x.order ? x.correctOrder.join('.') : String(x.answer); });
  const cnt2 = async () => (await q('select count(*)::int c from public."퀴즈기록"'))[0].c;
  const last = async () => (await q('select "첫시도정답" f, "걸린시간" t from public."퀴즈기록" order by id desc limit 1'))[0];
  await q(`insert into public.kv_cache(k,v,exp) values('stu:T1','KM482919',now()+interval '1 hour'),('stu:T2','AB123450',now()+interval '1 hour')`);
  // 내 기록(mine): 열쇠에서 읽은 본인 번호의 같은 판 기록만
  await q(`insert into public."퀴즈기록"("시각","번호","이름","반","범위","첫시도정답","걸린시간","판") values('2026-12-10 10:00+09','KM482919','테스트학생','화목반','일본 지리 · 토도부현','7/10','90','dev'),('2026-12-11 10:00+09','KM482919','테스트학생','연습','연습 · 경제','9/10','80','dev'),('2026-12-11 11:00+09','KM482919','테스트학생','화목반','경제 2회','1/10','80','prod'),('2026-12-11 12:00+09','AB123450','다른학생','화목반','경제 2회','2/10','80','dev')`);
  assert.deepStrictEqual(await quiz.mine(q, {}), { ok: false, error: 'login' });
  assert.deepStrictEqual(await quiz.mine(q, { tok: 'nope' }), { ok: false, error: 'login' });
  let mn = await quiz.mine(q, { tok: 'T1', env: 'dev' });
  assert.ok(mn.ok && mn.rows.length === 2 && mn.rows.every(r => r[1] === '테스트학생'), '본인·같은 판만'); assert.deepStrictEqual(mn.rows.map(r => r[4]), ['7/10', '9/10'], '오래된 것부터');
  assert.strictEqual((await quiz.mine(q, { tok: 'T1', env: 'prod' })).rows.length, 1); assert.strictEqual((await quiz.mine(q, { tok: 'T2', env: 'dev' })).rows[0][1], '다른학생');
  ok('내 기록(mine): 열쇠의 본인·같은 판 기록만, 열쇠 없으면 login');
  assert.deepStrictEqual(await quiz.start(q, { rid: 'KM482919', set: 'all', n: 10 }, NOW), { ok: false, error: 'login' });
  assert.deepStrictEqual(await quiz.start(q, { tok: 'nope', rid: 'KM482919', set: 'all', n: 10 }, NOW), { ok: false, error: 'login' });
  assert.deepStrictEqual(await quiz.start(q, { tok: 'T2', rid: 'KM482919', set: 'all', n: 10 }, NOW), { ok: false, error: 'login' });
  assert.deepStrictEqual(await quiz.start(q, { tok: 'T1', rid: '손님', set: 'all', n: 10 }, NOW), { ok: false, error: 'login' });
  ok('퇴근 미션 시작: 로그인 열쇠가 없거나 · 남의 번호거나 · 원생 열쇠로 원외생 이름이면 막음');
  let st = await quiz.start(q, { tok: 'T1', rid: 'KM482919', set: 'all', n: 20 }, NOW); assert.ok(st.ok && st.id && Number.isInteger(st.seed));
  const att = { set: 'all', n: 20, seed: st.seed }, right = answers(att);
  let n1 = await cnt2(); let r = await quiz.log(q, { rid: 'KM482919', cls: '화목반', setName: 'x', first: 0, n: 20, attempt: st.id, ans: right }, new Date(NOW.getTime() + 95e3));
  assert.deepStrictEqual(r, { ok: true }); assert.strictEqual(await cnt2(), n1 + 1); assert.deepStrictEqual(await last(), { f: '20/20', t: '95' }); ok('서버 채점: 화면이 0점이라 보내도 맞힌 답이면 20/20 · 걸린 시간은 서버 시각');
  r = await quiz.log(q, { rid: 'KM482919', cls: '화목반', setName: 'x', first: 20, n: 20, attempt: st.id, ans: right }, NOW); assert.deepStrictEqual(r, { ok: false, error: 'attempt' }); ok('서버 채점: 같은 시도로 두 번 못 냄');
  st = await quiz.start(q, { tok: 'T1', rid: 'KM482919', set: 'jp-pref', n: 10 }, NOW);
  r = await quiz.log(q, { rid: 'KM482919', cls: '화목반', setName: 'x', first: 10, n: 10, attempt: st.id, ans: Array(10).fill('9') }, NOW); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual((await last()).f, '0/10'); ok('서버 채점: 화면이 10/10 이라 보내도 틀린 답이면 0/10');
  st = await quiz.start(q, { tok: 'T1', rid: 'KM482919', set: 'c-pol', n: 10 }, NOW);
  r = await quiz.log(q, { rid: 'AB123450', cls: '화목반', setName: 'x', first: 10, n: 10, attempt: st.id, ans: [] }, NOW); assert.deepStrictEqual(r, { ok: false, error: 'attempt' }); ok('서버 채점: 다른 번호의 시도는 못 씀');
  r = await quiz.log(q, { rid: 'KM482919', cls: '화목반', setName: 'x', first: 5, n: 5 }, new Date('2026-12-02T07:00:00+09:00')); assert.deepStrictEqual(r, { ok: false, error: 'attempt' }); ok('서버 채점: 시도 없는 기록은 안 받음');
  // 약한 단원 먼저 (2026-12-30)
  {
    const all = G.setById('all'), key = pl => (pl.sid || '') + '|' + (pl.it.n || pl.it.id), W = ['GEO-013', 'SOC-001'];
    assert.deepStrictEqual(G.planSet(all, 20, 777).map(key), G.planSet(all, 20, 777, []).map(key)); ok('약한 단원: 없으면 예전과 같은 문제');
    const share = wk => { let k = 0, n = 0; for (let s = 1; s <= 40; s++) G.planSet(all, 20, s * 7919, wk).forEach(pl => { n++; if (W.includes(G.itemSec(pl.it))) k++; }); return k / n; };
    const s0 = share(null), s1 = share(W); assert.ok(s1 > s0 * 1.15, '약한 단원 문항 비율이 늘어야 함: ' + s0.toFixed(3) + ' → ' + s1.toFixed(3)); ok('약한 단원: 그 단원 문항이 더 자주 나옴 (' + Math.round(s0 * 100) + '% → ' + Math.round(s1 * 100) + '%)');
    // 상한 10문항: 50문항을 뽑아도 약한 단원은 10개까지 (다른 단원이 있는 범위)
    for (const sid of ['c-all', 'all', 'w-his', 'g-country']) {
      const set = G.setById(sid), sec = [...new Set(set.pool().map(G.itemSec))].filter(Boolean).slice(0, 2);
      let max = 0, len = 0; for (let s = 1; s <= 30; s++) { const pl = G.planSet(set, 40, s * 104729, sec); len = Math.max(len, pl.length); max = Math.max(max, pl.filter(p => sec.includes(G.itemSec(p.it))).length); }
      assert.ok(max <= 10, sid + ' 약한 단원 ' + max + '개'); assert.strictEqual(len, G.planSet(set, 40, 1).length, sid + ' 문항 수');
    }
    ok('약한 단원: 한 세트에 최대 10문항 · 문항 수는 그대로');
    { const set = G.setById('jp-pref'); assert.strictEqual(G.planSet(set, 20, 5, ['GEO-013']).length, 20); ok('약한 단원: 범위가 그 단원뿐이면 문항 수를 줄이지 않음'); }
    let asked = ''; const weakOf = async code => { asked = code; return ['GEO-013', 'SOC-001', '이상한 값']; };
    st = await quiz.start(q, { tok: 'T1', rid: 'KM482919', set: 'all', n: 20 }, NOW, null, weakOf); assert.strictEqual(st.weak, undefined); assert.strictEqual(asked, ''); ok('약한 단원: 옛 화면(wk 없음)에는 주지 않음');
    st = await quiz.start(q, { tok: 'T1', rid: 'KM482919', set: 'all', n: 20, wk: 1 }, NOW, null, weakOf); assert.deepStrictEqual(st.weak, W); assert.strictEqual(asked, 'KM482919'); ok('약한 단원: 아는 화면에는 단원 번호만 걸러서 줌');
    const right2 = G.planSet(all, 20, st.seed, st.weak).map((pl, i) => { const x = G.buildQ(all, pl, G.QSEED(st.seed, i, 1)); return x.order ? x.correctOrder.join('.') : String(x.answer); });
    r = await quiz.log(q, { rid: 'KM482919', cls: '화목반', setName: 'x', first: 0, n: 20, attempt: st.id, ans: right2 }, NOW); assert.deepStrictEqual(r, { ok: true }); assert.strictEqual((await last()).f, '20/20'); ok('약한 단원: 서버가 같은 약한 단원으로 다시 만들어 채점');
    st = await quiz.start(q, { tok: 'T1', rid: 'KM482919', set: 'all', n: 20, wk: 1 }, NOW, null, async () => { throw new Error('x'); }); assert.ok(st.ok && st.weak === undefined); ok('약한 단원: 계산이 실패해도 시작은 됨');
  }
  assert.deepStrictEqual(await quiz.start(q, { tok: 'T1', rid: 'KM482919', set: 'nope', n: 10 }, NOW), { ok: false, error: 'set' }); assert.deepStrictEqual(await quiz.start(q, { tok: 'T1', rid: 'KM482919', set: 'all', n: 500 }, NOW), { ok: false, error: 'set' }); ok('서버 채점: 없는 범위·너무 많은 문항은 거절');
}
// 원외생 임시 코드 (2026-12-01): who 가 guest 로 알려 주고, 24시간 지나면 expired · 이름으로는 잇지 않음
{
  await q(`insert into public."원생"("일련번호","이름","상태","발급일") values('GQ482911','손님학생','원외생','2026-11-24 10:00')`);
  let w = await quiz.who(q, 'GQ482911', new Date('2026-11-24T12:00:00+09:00')); assert.deepStrictEqual([w.member, w.guest], [true, true]); ok('who: 원외생 임시 코드 → guest');
  w = await quiz.who(q, 'GQ482911', new Date('2026-11-25T10:01:00+09:00')); assert.deepStrictEqual([w.member, w.expired], [false, true]); ok('who: 24시간 지나면 expired');
}
console.log('quiz.test 통과');
