// 받은·본 사람 세기: node supabase/test/seen.test.mjs (PGlite — 진짜 SQL)
import assert from 'node:assert';
import { PGlite } from '@electric-sql/pglite';
import * as seen from '../functions/api-dev/seen.js';

const db = new PGlite();
await db.exec('create table public.kv_props(k text primary key, v text)');
const q = async (s, p = []) => (await db.query(s, p)).rows;
await seen.mark(q, 'qna', 'Q1', 'AA000111');
await seen.mark(q, 'qna', 'Q1', 'AA000111');
await Promise.all(['BB000222', 'CC000333'].map((c) => seen.mark(q, 'qna', 'Q1', c)));
await seen.mark(q, 'qna', 'Q2', 'AA000111');
await seen.mark(q, 'doc', 'Q1', 'ZZ000999');
assert.deepStrictEqual(await seen.counts(q, 'qna', new Set(['CC000333'])), { Q1: 2, Q2: 1 }, '같은 학생은 1명 · QA 계정은 뺌 · 종류끼리 안 섞임');
await seen.forget(q, 'qna', 'Q1');
assert.deepStrictEqual(await seen.counts(q, 'qna'), { Q2: 1 });
console.log('seen.test 통과');
