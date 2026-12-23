// 일본어 모드 점검: 모든 범위·여러 시드로 ko·ja 를 만들어 ① 정답 위치가 같은지 ② ja 에 한글이 남는지 ③ ja 보기가 겹치는지. 쓰기: node tools/check-ja.js [시드 수]
const path = require('path'), fs = require('fs'), dir = path.join(__dirname, '../docs/dev/qz/');
global.window = { KQ_SERVER: true, HUB: true, addEventListener() {} };
const document = { querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
const location = { pathname: '/', search: '', hash: '' }, localStorage = { getItem: () => null, setItem() {} };
require(dir + 'data.js'); require(dir + 'data_ja.js');
new Function('window', 'document', 'location', 'localStorage', fs.readFileSync(dir + 'quiz.js', 'utf8'))(window, document, location, localStorage);
const G = window.KQ_GEN, D = window.KITAKU_DATA, HG = /[가-힣]/;
const sets = ['jp-region','jp-pref','jp-feature','jp-capital','jp-land','g-country','g-capital','g-feature','g-land','g-climate','g-stat','jp-his','w-pol','w-eco','w-soc','w-his','w-geo','c-all','all'];
const strip = h => String(h || '').replace(/<svg[\s\S]*?<\/svg>/g, m => (m.match(/<text[^>]*>[^<]*<\/text>/g) || []).join(' ')).replace(/<[^>]+>/g, ' ');
const bad = new Map(); let count = 0; const N = +process.argv[2] || 60;
const note = (k, v) => { if (!bad.has(k)) bad.set(k, []); if (bad.get(k).length < 400) bad.get(k).push(v); };
for (const id of sets) for (let s = 1; s <= N; s++) {
  const set = G.setById(id), plans = G.planSet(set, 30, s * 7717);
  plans.forEach((pl, i) => {
    const seed = G.QSEED(s * 7717, i, 1), ko = G.buildQ(set, pl, seed), ja = G.buildQ(set, pl, seed, 'ja'); count++;
    if (JSON.stringify([ko.answer, ko.correctOrder]) !== JSON.stringify([ja.answer, ja.correctOrder])) note('answer', pl.kind);
    const txt = [ja.tag, ja.prompt, ja.subPrompt, ja.explain, ...(ja.pass || []), ja.svg, ja.svgAfter, ...ja.choices.map(c => c.main + ' ' + (c.sub || ''))].map(strip).join(' ');
    (txt.match(/[^ ]*[가-힣][^ ]*/g) || []).forEach(w => note('hangul', pl.kind + ':' + w));
    const m = ja.choices.map(c => c.main), mk = ko.choices.map(c => c.main);
    if (new Set(m).size !== m.length && new Set(mk).size === mk.length) note('dupJa', pl.kind + ':' + m.join('|'));
    if (m.some(x => !x || x === 'undefined') || /undefined|NaN/.test(txt)) note('undefined', pl.kind + ':' + txt.slice(0, 100));
  });
}
console.log('문항', count);
for (const [k, v] of bad) { const u = [...new Set(v)]; console.log(k, u.length, u.slice(0, 30)); }
if (!bad.size) console.log('이상 없음');
