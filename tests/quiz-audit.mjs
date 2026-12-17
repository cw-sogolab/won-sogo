// node tests/quiz-audit.mjs — 퀴즈 문제 전수 검사: 모든 세트·종류를 시드 40번씩 만들어 보기 개수(4)·중복·정답 번호·해설·연표 모호성(같은 해 오답)을 봄. 2026-12-17
import fs from 'node:fs';
const root = new URL('../', import.meta.url).pathname;
const { gen } = await import(root + 'supabase/functions/api-dev/qgen.js');
const G = gen();
const src = fs.readFileSync(root + 'docs/dev/qz/quiz.js', 'utf8');
const sets = [...new Set([...src.slice(src.indexOf('const SETS = ['), src.indexOf('const PRAC_SETS')).matchAll(/\{id:"([^"]+)"/g)].map(m => m[1]))];
const probs = {}, seen = new Set();
const bump = (k, ex) => { (probs[k] ||= { n: 0, ex: [] }).n++; if (probs[k].ex.length < 4) probs[k].ex.push(ex); };
let total = 0, errs = 0;
const strip = s => String(s ?? '').replace(/<[^>]+>/g, '');
for (const id of sets) {
  let set; try { set = G.setById(id); } catch (e) { bump('setById 실패', id); continue; }
  if (!set) { bump('set 없음', id); continue; }
  for (let seed = 1; seed <= 40; seed++) {
    let plans; try { plans = G.planSet(set, 40, seed * 977); } catch (e) { bump('planSet 오류', id + ' ' + e.message); continue; }
    plans.forEach((pl, i) => {
      total++;
      let q; try { q = G.buildQ(set, pl, G.QSEED(seed * 977, i, 0)); } catch (e) { errs++; bump('buildQ 오류 ' + pl.kind, id + ' · ' + (pl.it.ko || pl.it.q || pl.it.id) + ' · ' + e.message.slice(0, 80)); return; }
      const label = id + '/' + pl.kind + ' · ' + strip(q.prompt).slice(0, 40) + ' · ' + (pl.it.ko || pl.it.q || pl.it.id || '').toString().slice(0, 30);
      const key = id + pl.kind + (pl.it.id || pl.it.ko || pl.it.q || JSON.stringify(pl.it).slice(0, 40));
      const once = (k, ex) => { const kk = k + '|' + key; if (seen.has(kk)) return; seen.add(kk); bump(k, ex); };
      const ch = q.choices;
      if (!ch || !ch.length) { once('보기 없음 ' + pl.kind, label); return; }
      const mains = ch.map(c => strip(c.main));
      if (q.order) { if (!q.correctOrder || q.correctOrder.length !== ch.length) once('순서 배열 오류', label); if (ch.length < 3) once('순서 보기 3개 미만', label); }
      else {
        if (ch.length !== 4) once(`보기 ${ch.length}개 (4 아님) ${pl.kind}`, label + ' → ' + mains.join(' | '));
        if (!(q.answer >= 0 && q.answer < ch.length)) once('정답 번호 범위 밖', label);
        if (new Set(mains).size !== mains.length) once('보기 중복 ' + pl.kind, label + ' → ' + mains.join(' | '));
      }
      if (mains.some(m => !m.trim() || /undefined|NaN|null|\[object/.test(m))) once('보기 값 이상', label + ' → ' + mains.join(' | '));
      if (/undefined|NaN|\[object/.test(strip(q.prompt) + strip(q.explain || ''))) once('문제·해설 값 이상', label);
      if (!q.explain) once('해설 없음 ' + pl.kind, label);
      // 연도→사건: 오답 사건이 같은 해(발효 포함)에 있으면 모호
      if (pl.kind === 'yearToEvent' && q.choices) {
        const poolItems = set.pool ? set.pool() : [];
        const bad = ch.filter((c, j) => j !== q.answer).map(c => strip(c.main)).map(m => poolItems.find(x => x.ko === m)).filter(x => x && (x.y === pl.it.y || x.eff === pl.it.y));
        if (bad.length) once('연도→사건 오답이 같은 해', label + ' → ' + bad.map(b => b.ko + ' ' + b.y + (b.eff ? '/' + b.eff : '')).join(', '));
      }
    });
  }
}
console.log('세트', sets.length, '문제', total, '오류', errs);
for (const [k, v] of Object.entries(probs).sort((a, b) => b[1].n - a[1].n)) console.log(`${v.n}건  ${k}\n    ` + v.ex.join('\n    '));
