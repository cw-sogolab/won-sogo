// 자동 생성 (supabase/sync-engine.sh) — 직접 고치지 말 것. 원본: docs/dev/assets/core.js · plan.js · logic.js
/* 成績ノート 공통 함수 — 브라우저(docs/), 서버(supabase/functions/api-dev·api-prod 의 engine.js), node 테스트가 같은 파일을 씁니다.
 * 이 파일을 고치면 sh supabase/sync-engine.sh 로 서버 engine.js 를 다시 만드세요.
 */
var Core = (function () {
  var LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // I, O 제외 (1, 0과 헷갈림) → 24자

  function S(v) { return v === null || v === undefined ? '' : String(v); }

  /** 입력값 정리: 공백·하이픈 제거, 대문자 */
  function normCode(s) { return S(s).replace(/[\s\-]/g, '').toUpperCase(); }

  /** 번호 = 영문 2자(I·O 제외) + 숫자 6자리, 끝자리는 확인숫자 (예: KM482913)
   *  퇴실퀴즈(kitaku-quiz)와 같은 번호 — 영문은 A=10…Z=35 로 바꿔 Luhn 검사 */
  var CODE_RE = /^[A-HJ-NP-Z]{2}[0-9]{6}$/;
  function luhnOk(s) {
    var ds = s.split('').map(function (c) { return /\d/.test(c) ? c : String(c.charCodeAt(0) - 55); }).join('');
    var t = 0;
    ds.split('').reverse().forEach(function (ch, i) { var d = +ch; if (i % 2) { d *= 2; if (d > 9) d -= 9; } t += d; });
    return t % 10 === 0;
  }
  function isValidCode(c) { return CODE_RE.test(c) && luhnOk(c); }
  /** 앞 7자리에 확인숫자를 붙임 */
  function withCheck(c7) {
    for (var d = 0; d < 10; d++) if (luhnOk(c7 + d)) return c7 + d;
    throw new Error('확인숫자를 만들지 못했어요');
  }
  /** 형식만 맞고 확인숫자가 틀린 경우를 구분해서 안내할 때 */
  function codeProblem(c) {
    if (!CODE_RE.test(c)) return c.length < 8 ? 'short' : 'format';
    return luhnOk(c) ? '' : 'check';
  }

  function fmtCode(c) { return S(c); }

  /** rand32(): 0 이상 2^32 미만 정수, exists(code): 이미 쓰는 번호인지 */
  function genCode(rand32, exists) {
    for (var t = 0; t < 2000; t++) {
      var c = LETTERS.charAt(rand32() % 24) + LETTERS.charAt(rand32() % 24) + ('00000' + (rand32() % 100000)).slice(-5);
      c = withCheck(c);
      if (!exists(c)) return c;
    }
    throw new Error('새 번호를 만들지 못했어요. 다시 시도해 주세요.');
  }

  /** 답안 정리: 숫자 0~9만 남김(0 = 무응답), 문항 수까지 자름. EJU 는 보기가 5~8개인 문항도 있어서 4보다 큰 번호도 받음 */
  function cleanAnswers(s, total) { return S(s).replace(/[^0-9]/g, '').slice(0, total); }

  /** 정답: 1~9 */
  function cleanKey(s) { return S(s).replace(/[^1-9]/g, ''); }

  function padAnswers(a, total) { a = S(a); while (a.length < total) a += '0'; return a.slice(0, total); }

  /** 채점 → { score, wrong:[{n,key,ans}] } */
  function grade(key, ans) {
    key = S(key); ans = padAnswers(ans, key.length);
    var wrong = [], score = 0;
    for (var i = 0; i < key.length; i++) {
      if (ans.charAt(i) === key.charAt(i)) score++;
      else wrong.push({ n: i + 1, key: key.charAt(i), ans: ans.charAt(i) });
    }
    return { score: score, wrong: wrong };
  }

  function mean(arr) {
    if (!arr.length) return null;
    var s = 0; for (var i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }

  function squash(s) { return S(s).replace(/[\s()（）\[\]·.]/g, '').toLowerCase(); }

  /** 이름 비교용: 괄호(지역·학교)와 띄어쓰기 제거 */
  function baseName(n) { return S(n).replace(/\(.*?\)/g, '').replace(/\s+/g, ''); }

  /** 한 칸의 반 이름을 반 목록과 맞춰 봄 → 반코드 또는 '' */
  function matchClass(seg, classes) {
    var q = squash(seg), best = '', bestScore = 0, tie = false;
    if (!q) return '';
    classes.forEach(function (c) {
      var sc = 0;
      if (c.code && q.indexOf(squash(c.code)) >= 0) sc += 3;
      if (c.name && q.indexOf(squash(c.name)) >= 0) sc += 3;
      if (c.time && q.indexOf(squash(c.time)) >= 0) sc += 1;
      if (c.kind && q.indexOf(squash(c.kind)) >= 0) sc += 1;
      if (sc > bestScore) { best = c.code; bestScore = sc; tie = false; }
      else if (sc === bestScore && sc > 0) tie = true;
    });
    return bestScore >= 2 && !tie ? best : '';
  }

  /** 이름과 반을 한 칸만 띄운 줄 → [이름, 반]. 반 종류·이름·코드로 시작하는 첫 낱말부터 반으로 봄(띄어 쓴 이름 「다나카 유키」도 그대로).
   *  그런 낱말이 없으면 첫 낱말을 이름으로 (반을 못 찾았다고 알려 줌) */
  function splitNameClass(raw, classes) {
    var t = raw.split(/\s+/); if (t.length < 2) return [raw];
    var heads = [];
    classes.forEach(function (c) { [c.kind, c.code, S(c.name).split(/\s+/)[0]].forEach(function (h) { h = squash(h); if (h) heads.push(h); }); });
    var at = 1;
    for (var i = 1; i < t.length; i++) { var q = squash(t[i]); if (heads.some(function (h) { return q.indexOf(h) === 0; })) { at = i; break; } }
    return [t.slice(0, at).join(' ').replace(/ \(/g, '('), t.slice(at).join(' ')];
  }

  /** aca2000에서 복사한 명단 → { rows:[{name, classes:[반코드]}], unknown:[{line, reason}] }
   *  한 줄 = 이름 + (탭/쉼표/띄어쓰기) + 반. 반이 여러 개면 / 로 구분 */
  function parseRoster(text, classes) {
    var rows = [], unknown = [], byName = {};
    S(text).split(/\r?\n/).forEach(function (line) {
      var raw = line.trim();
      if (!raw) return;
      var parts = raw.split(/\t|,|\s{2,}/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (parts.length === 1) parts = splitNameClass(parts[0], classes);
      var name = parts[0], rest = parts.slice(1).join('/');
      if (!rest) { unknown.push({ line: raw, reason: '반이 적혀 있지 않아요' }); return; }
      var codes = [], bad = [];
      rest.split('/').forEach(function (seg) {
        if (!seg.trim()) return;
        var c = matchClass(seg, classes);
        if (c) { if (codes.indexOf(c) < 0) codes.push(c); } else bad.push(seg.trim());
      });
      if (!codes.length) { unknown.push({ line: raw, reason: '반을 찾지 못했어요: ' + bad.join(', ') }); return; }
      if (bad.length) unknown.push({ line: raw, reason: '일부 반을 찾지 못했어요: ' + bad.join(', ') });
      if (byName[name]) {
        codes.forEach(function (c) { if (byName[name].classes.indexOf(c) < 0) byName[name].classes.push(c); });
      } else {
        byName[name] = { name: name, classes: codes };
        rows.push(byName[name]);
      }
    });
    return { rows: rows, unknown: unknown };
  }

  /* ---------- 수업 달력 (숙제 마감 계산용) ----------
   * cal = { 'YYYY-MM': { start, end, off:['YYYY-MM-DD'] } } — 기록장 「달력」 탭(학원 연간 계획표)에서 읽음 (logic.js calendar()).
   * 달력에 없는 달은 달력상 1일~말일로 계산하고, 강사 화면이 경고함. */
  var WD = '일월화수목금토';
  function ymd(t) { var d = new Date(t); return d.getUTCFullYear() + '-' + ('0' + (d.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + d.getUTCDate()).slice(-2); }
  function utc(s) { var p = S(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  /** 반의 요일시간(예: 「토일 15:00」) → { days:[0~6], time:'15:00' } */
  function classDays(time) {
    var s = S(time), days = [], m = /(\d{1,2}):(\d{2})/.exec(s);
    for (var i = 0; i < s.length; i++) { var k = WD.indexOf(s.charAt(i)); if (k >= 0 && days.indexOf(k) < 0) days.push(k); }
    return { days: days, time: m ? ('0' + m[1]).slice(-2) + ':' + m[2] : '' };
  }
  /** 그 달(학원 달력 기준) 수업일 목록 ['YYYY-MM-DD'] — 달력에 없는 달은 달력상 1일~말일 */
  function lessons(ym, days, cal) {
    var m = (cal || {})[ym], out = [];
    if (!days || !days.length) return out;
    var s = m ? m.start : ym + '-01', e = m ? m.end : ymd(Date.UTC(+ym.slice(0, 4), +ym.slice(5), 0)), off = m ? m.off : [];
    for (var t = utc(s); t <= utc(e); t += 86400000) {
      var d = ymd(t);
      if (days.indexOf(new Date(t).getUTCDay()) >= 0 && off.indexOf(d) < 0) out.push(d);
    }
    return out;
  }
  function nextMonth(ym) { var y = +ym.slice(0, 4), m = +ym.slice(5) + 1; if (m > 12) { y++; m = 1; } return y + '-' + ('0' + m).slice(-2); }
  /** 숙제 k 마감 = 그 달 2k+1번째 수업 시작 (2번 수업마다 숙제 하나). 그 달에 그 수업이 없으면 다음 달 첫 수업. → 'YYYY-MM-DD HH:MM' 또는 '' */
  function hwDue(ym, time, k, cal) {
    var cd = classDays(time);
    if (!cd.days.length || !(k >= 1)) return '';
    var l = lessons(ym, cd.days, cal), d = l[2 * k] || lessons(nextMonth(ym), cd.days, cal)[0];
    return d ? d + ' ' + (cd.time || '00:00') : '';
  }
  /** 'YYYY-MM-DD HH:MM' → 「10/24(토) 15:00」 */
  function fmtDue(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(S(s));
    if (!m) return '';
    return (+m[2]) + '/' + (+m[3]) + '(' + WD.charAt(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()) + ')' + (m[4] && m[4] !== '00:00' ? ' ' + m[4] : '');
  }

  /* ---------- 같은 사진 찾기 ----------
   * 화면이 사진을 17×16 회색으로 줄여 옆 칸과 밝기를 비교한 256비트(16진수 64자) 지문을 보냄.
   * 같은 사진을 다시 보내거나 카톡으로 받아 올리면 거의 같고(몇 비트 차이), 새로 찍은 사진은 수십 비트 넘게 다름. */
  var DUP_BITS = 20;
  /* 다른 학생 사진과 비교할 때는 더 엄격하게 (2026-12-29): 같은 PDF 쪽에 각자 필기한 스크린샷은 인쇄가 같아 15~20비트밖에 안 다름. 시험: 다른 필기 최소 14, 같은 사진 다시 저장 0~10 */
  var DUP_BITS_OTHER = 10;
  function hashDist(a, b) {
    a = S(a); b = S(b);
    if (!/^[0-9a-f]{64}$/.test(a) || !/^[0-9a-f]{64}$/.test(b)) return 999;
    var n = 0;
    for (var i = 0; i < 64; i++) { var x = parseInt(a.charAt(i), 16) ^ parseInt(b.charAt(i), 16); while (x) { n += x & 1; x >>= 1; } }
    return n;
  }
  function sameHash(a, b) { return hashDist(a, b) <= DUP_BITS; }

  /* ---------- 득점등화 (Rasch) — 실전반 환산점수 ----------
   * 선생님 실전 채점 파일(실전.xlsx 「등화_*」 시트)과 같은 방식:
   * 한 달 안의 모든 회차·모든 학생 응답(문항마다 맞음 1 / 틀림 0 / 안 씀 빈칸)으로 문항 난이도 b 를 함께 추정(학생 능력은 그 달 동안 같다고 봄, 난이도 평균 0).
   * 회차마다 정답 수 r → 능력 θ (그 회차 문항으로 Σσ(θ−b) = r, 0점·만점은 0.3 보정),
   * 환산점수 = 200 × (그 달 모든 문항에서 θ 의 평균 정답 확률) — 「그 달 평균 난이도 시험을 봤다면 받았을 점수」.
   * 같은 회차에서 정답 수가 같으면 환산점수도 같음. 실전.xlsx 7~10월 값과 비교: 84% 같음, 99.5% ±1점 안, 최대 2점 차이.
   * rows: [{ p: 학생, exam: 시험ID, x: [1|0|null, …] (문항 수만큼) }] → { b: {시험ID: [난이도…]}, score(exam, r, mask) } 또는 null(자료 부족) */
  function sig(z) { return 1 / (1 + Math.exp(-z)); }
  function equate(rows) {
    var items = [], idx = {}, persons = [], pi = {}, cells = [];
    rows.forEach(function (r) {
      if (!(r.p in pi)) { pi[r.p] = persons.length; persons.push(r.p); }
      (r.x || []).forEach(function (v, j) {
        if (v === null || v === undefined) return;
        var k = r.exam + '#' + j;
        if (!(k in idx)) { idx[k] = items.length; items.push({ exam: r.exam, j: j }); }
        cells.push([pi[r.p], idx[k], v ? 1 : 0]);
      });
    });
    var P = persons.length, I = items.length;
    if (P < 2 || I < 2) return null;
    var pk = [], ik = [], k, c;
    for (k = 0; k < P; k++) pk.push(true);
    for (k = 0; k < I; k++) ik.push(true);
    for (var pass = 0; pass < 5; pass++) {   // 모두 맞힘·모두 틀림인 학생·문항은 추정에서 빼고 (문항은 아래에서 따로)
      var ps = new Array(P).fill(0), pn = new Array(P).fill(0), is = new Array(I).fill(0), inn = new Array(I).fill(0);
      cells.forEach(function (e) { if (pk[e[0]] && ik[e[1]]) { ps[e[0]] += e[2]; pn[e[0]]++; is[e[1]] += e[2]; inn[e[1]]++; } });
      for (k = 0; k < P; k++) if (pk[k] && (ps[k] === 0 || ps[k] === pn[k])) pk[k] = false;
      for (k = 0; k < I; k++) if (ik[k] && (is[k] === 0 || is[k] === inn[k])) ik[k] = false;
    }
    var live = cells.filter(function (e) { return pk[e[0]] && ik[e[1]]; });
    if (!live.length) return null;
    var th = new Array(P).fill(0), b = new Array(I).fill(0);
    for (var it = 0; it < 500; it++) {
      var gp = new Array(P).fill(0), hp = new Array(P).fill(0);
      live.forEach(function (e) { var q = sig(th[e[0]] - b[e[1]]); gp[e[0]] += e[2] - q; hp[e[0]] += q * (1 - q); });
      for (k = 0; k < P; k++) if (pk[k]) th[k] += Math.max(-1, Math.min(1, gp[k] / Math.max(hp[k], 1e-9)));
      var gi = new Array(I).fill(0), hi = new Array(I).fill(0);
      live.forEach(function (e) { var q = sig(th[e[0]] - b[e[1]]); gi[e[1]] += e[2] - q; hi[e[1]] += q * (1 - q); });
      var mx = 0, sum = 0, cnt = 0;
      for (k = 0; k < I; k++) if (ik[k]) { var db = Math.max(-1, Math.min(1, -gi[k] / Math.max(hi[k], 1e-9))); b[k] += db; mx = Math.max(mx, Math.abs(db)); sum += b[k]; cnt++; }
      for (k = 0; k < I; k++) if (ik[k]) b[k] -= sum / cnt;
      if (mx < 1e-6) break;
    }
    for (k = 0; k < I; k++) if (!ik[k]) {   // 극단 문항: 푼 학생들의 능력으로 0.5 보정해서 난이도 추정
      var tt = [], s = 0;
      cells.forEach(function (e) { if (e[1] === k && pk[e[0]]) { tt.push(th[e[0]]); s += e[2]; } else if (e[1] === k) s += e[2]; });
      var N = cells.filter(function (e) { return e[1] === k; }).length, tgt = Math.min(Math.max(s, 0.5), N - 0.5), bb = 0;
      if (!tt.length) { b[k] = s ? -4 : 4; continue; }
      for (var t2 = 0; t2 < 100; t2++) { var f = 0, h2 = 0; tt.forEach(function (x) { var q = sig(x - bb); f += q; h2 += q * (1 - q); }); bb -= (tgt - f) / Math.max(h2, 1e-9); }
      b[k] = bb;
    }
    var byExam = {};
    items.forEach(function (x, k2) { (byExam[x.exam] || (byExam[x.exam] = []))[x.j] = b[k2]; });
    function score(exam, r, mask) {
      var bs = (byExam[exam] || []).filter(function (v, j) { return v !== undefined && (!mask || mask[j]); });
      if (!bs.length) return null;
      var n = bs.length, rr = Math.min(Math.max(r, 0.3), n - 0.3), t = 0;
      for (var i = 0; i < 100; i++) { var f = 0, h = 0; bs.forEach(function (x) { var q = sig(t - x); f += q; h += q * (1 - q); }); var st = (rr - f) / Math.max(h, 1e-9); t += st; if (Math.abs(st) < 1e-9) break; }
      var m = 0; b.forEach(function (x) { m += sig(t - x); });
      return Math.round(200 * m / b.length);
    }
    return { b: byExam, score: score };
  }

  /** 'YYYY-MM' */
  function monthOf(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2); }
  function dateOf(d) { return monthOf(d) + '-' + ('0' + d.getDate()).slice(-2); }

  return {
    LETTERS: LETTERS, normCode: normCode, isValidCode: isValidCode, luhnOk: luhnOk, withCheck: withCheck, codeProblem: codeProblem, fmtCode: fmtCode, genCode: genCode,
    cleanAnswers: cleanAnswers, cleanKey: cleanKey, padAnswers: padAnswers,
    grade: grade, mean: mean, parseRoster: parseRoster, matchClass: matchClass, monthOf: monthOf, dateOf: dateOf, baseName: baseName, S: S,
    classDays: classDays, lessons: lessons, nextMonth: nextMonth, hwDue: hwDue, fmtDue: fmtDue, hashDist: hashDist, sameHash: sameHash, DUP_BITS: DUP_BITS, DUP_BITS_OTHER: DUP_BITS_OTHER, equate: equate
  };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Core;

/* 월초 강의계획서 — 반마다 시트 하나, 학원 워드 양식(26MM과목개념.docx 등) 그대로.
 * 수업 내용·교재 범위는 기록장 「계획서」 탭(1~10월에 선생님이 쓴 계획서를 옮겨 둔 것)에서,
 * 날짜는 「달력」 탭 + 「반」 탭 요일시간에서 (Core.lessons — 숙제 마감과 같은 계산).
 *
 * Plan.build(spec) → { sheet, title, subtitle, head, rows, from, warn }   (화면 미리보기·엑셀 공통, 저장은 안 함)
 *   spec = { ym, kind: '개념'|'단풀'|'실전', subj, ban, time, cal, bank: { rows, heads } }
 * Plan.xlsx(ExcelJS, plans, images) → Workbook      images = { head: ArrayBuffer, foot: ArrayBuffer } (없으면 그림 없이)
 */
var Plan = (function () {
  var C = (typeof Core !== 'undefined') ? Core : require('./core.js');
  var SUBJ_NAME = { '현사': '현대사회', '세계사': '역사' };   // 이 사이트에서는 「세계사」 → 「역사」 (2026-10-22)
  function subjKey(x) { x = S(x); return x === '세계사' ? '역사' : x; }
  var MAX_ROWS = 13;   // 워드 표는 늘 01~13 줄
  var MOCK = '모의고사 1회 실시 및 해설', FINAL = '월말테스트', HW = '주간 숙제';

  function S(v) { return v === null || v === undefined ? '' : String(v).trim(); }
  function dateLabel(d) { return (+d.slice(5, 7)) + '월' + (+d.slice(8, 10)) + '일'; }
  function pagesOf(r) { var m = /p\.?\s*(\d+)\s*[-~]\s*(\d+)/.exec(S(r)); return m ? +m[2] - +m[1] + 1 : 0; }
  function splitLines(s) { return S(s).split(/\n|\s*\/\s*(?=\d+강)/).map(S).filter(Boolean); }

  /** 계획서 날짜 「10월3일」·「1월 31일」 → 'YYYY-MM-DD' (계획서 달 기준, 해를 넘긴 것도) */
  function parseDate(label, ym) {
    var m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일/.exec(S(label)); if (!m) return '';
    var y = +ym.slice(0, 4), pm = +ym.slice(5), mm = +m[1];
    if (mm - pm > 6) y--; else if (pm - mm > 6) y++;
    return y + '-' + ('0' + mm).slice(-2) + '-' + ('0' + m[2]).slice(-2);
  }
  /** 지난달 계획서가 이번 달 수업까지 잡아 둔 날 (예: 10월 실전D 계획서의 11/1). 실전은 같은 D·E,
   *  개념·단풀은 과목이 달마다 바뀌니 같은 반 종류에 수업 요일이 같은 계획서로 봄 */
  function carriedUntil(bank, ym, kind, ban, days) {
    var prev = ym.slice(0, 4) + '-' + ('0' + (+ym.slice(5) - 1)).slice(-2);
    if (+ym.slice(5) === 1) prev = (+ym.slice(0, 4) - 1) + '-12';
    var g = {}, best = '';
    (bank.rows || []).forEach(function (r) {
      if (S(r['월']) !== prev || S(r['반종류']) !== kind || (kind === '실전' && S(r['반']) !== ban)) return;
      var k = S(r['과목']) + '|' + S(r['반']), d = parseDate(r['날짜'], prev);
      if (d) (g[k] = g[k] || []).push(d);
    });
    Object.keys(g).forEach(function (k) {
      var ds = g[k], wd = {}; ds.forEach(function (d) { wd[new Date(d + 'T00:00:00Z').getUTCDay()] = 1; });
      var same = kind === '실전' || (Object.keys(wd).length === days.length && days.every(function (x) { return wd[x]; }));
      var last = ds.sort().pop();
      if (same && last.slice(0, 7) === ym && last > best) best = last;
    });
    return best;
  }
  /** 같은 반 종류·과목의 지난 계획서들 (달마다 묶음, 회차 순) */
  function groups(bank, kind, subj, ban) {
    var g = {};
    (bank.rows || []).forEach(function (r) {
      if (S(r['반종류']) !== kind) return;
      if (kind === '실전' ? false : subjKey(r['과목']) !== subjKey(subj)) return;
      var key = S(r['월']) + '|' + S(r['반']);
      (g[key] = g[key] || { m: S(r['월']), ban: S(r['반']), rows: [] }).rows.push(r);
    });
    return Object.keys(g).map(function (k) {
      var x = g[k]; x.rows.sort(function (a, b) { return +S(a['회차']) - +S(b['회차']); });
      x.sameBan = kind !== '실전' || x.ban === ban; return x;
    });
  }
  function headFor(bank, kind, subj, ban) {
    var hs = (bank.heads || []).filter(function (h) { return S(h['반종류']) === kind; });
    var exact = hs.filter(function (h) { return kind === '실전' ? S(h['반']) === ban : subjKey(h['과목']) === subjKey(subj); });
    var pick = (exact.length ? exact : hs).slice().sort(function (a, b) { return S(b['월']).localeCompare(S(a['월'])); })[0];
    if (!pick) return null;
    var h = {}; Object.keys(pick).forEach(function (k) { h[k] = S(pick[k]); });
    if (!exact.length) {   // 다른 과목 머리를 빌려 온 것: 과목 이름만 바꿈
      var from = SUBJ_NAME[h['과목']] || h['과목'], to = kind === '실전' ? '' : (SUBJ_NAME[subj] || subj);
      ['부제', '강의명', '강의목표'].forEach(function (k) { if (from && to) h[k] = h[k].split(from).join(to); if (kind === '실전') h[k] = h[k].replace(/[DE](\s*>?)$/, ban + '$1'); });
      h._borrowed = true;
    }
    return h;
  }
  function merge(a, b) {
    var ra = S(a.range), rb = S(b.range), ma = /^p\.(\d+)-(\d+)$/.exec(ra), mb = /^p\.(\d+)-(\d+)$/.exec(rb);
    var range = ma && mb && +mb[1] >= +ma[2] ? 'p.' + ma[1] + '-' + mb[2] : [ra, rb].filter(Boolean).join('\n');
    return { content: [a.content, b.content].filter(Boolean).join('\n'), range: range };
  }
  /** 내용 줄 수를 n 개로 맞춤: 많으면 쪽수가 가장 적은 이웃 둘을 합치고, 적으면 두 강이 한 줄에 있는 것을 나눔 */
  function fit(items, n, warn) {
    items = items.slice();
    while (items.length > n && items.length > 1) {
      var best = 0, bv = Infinity;
      for (var i = 0; i < items.length - 1; i++) { var v = pagesOf(items[i].range) + pagesOf(items[i + 1].range) || (items[i].content.length + items[i + 1].content.length); if (v < bv) { bv = v; best = i; } }
      items.splice(best, 2, merge(items[best], items[best + 1]));
    }
    var guard = 0;
    while (items.length < n && guard++ < 50) {
      var j = -1, most = 1;
      items.forEach(function (it, k) { var l = splitLines(it.content).length; if (l > most) { most = l; j = k; } });
      if (j < 0) break;
      var ls = splitLines(items[j].content), rs = splitLines(items[j].range), h = Math.ceil(ls.length / 2);
      var r1 = rs.length === ls.length ? rs.slice(0, h).join('\n') : items[j].range, r2 = rs.length === ls.length ? rs.slice(h).join('\n') : items[j].range;
      items.splice(j, 1, { content: ls.slice(0, h).join('\n'), range: r1 }, { content: ls.slice(h).join('\n'), range: r2 });
    }
    if (items.length < n) { warn.push('지난 계획서보다 수업이 ' + (n - items.length) + '번 많아서 「총정리」 줄을 넣었어요. 내용을 확인해 주세요.'); while (items.length < n) items.push({ content: '총정리', range: '' }); }
    return items;
  }

  function blank(n) { var a = []; while (a.length < n) a.push(0); return a; }
  /** 개념·단풀: 수업 n 번에 맞춘 내용 줄 (마지막은 월말테스트) */
  function fillRows(bank, kind, subj, ban, n, warn) {
    var from = '';
    var gs = groups(bank, kind, subj, ban);
    // 같은 수업 수의 가장 최근 계획서 → 없으면 가장 최근 계획서를 맞춰서
    gs.sort(function (a, b) { return ((b.rows.length === n) - (a.rows.length === n)) || b.m.localeCompare(a.m); });
    var g = gs[0];
    if (!g) warn.push('「계획서」 탭에 ' + kind + ' ' + subj + ' 지난 계획서가 없어서 내용을 비워 뒀어요.');
    else from = g.m;
    var content = g ? g.rows.filter(function (r) { return S(r['내용']) !== FINAL; }).map(function (r) { return { content: S(r['내용']), range: S(r['범위']) }; }) : [];
    var need = Math.max(n - 1, 0);
    if (g && g.rows.length !== n) warn.push(g.m.slice(5).replace(/^0/, '') + '월 계획서는 수업이 ' + g.rows.length + '번, 이번 달은 ' + n + '번이라 줄을 맞췄어요. 내용을 확인해 주세요.');
    content = g ? fit(content, need, warn) : blank(need).map(function () { return { content: '', range: '' }; });
    var rows = content.slice(0, need).map(function (x) { return { content: x.content, range: x.range, hw: '' }; });
    if (n) rows.push({ content: FINAL, range: '', hw: '' });
    if (kind === '개념') rows.forEach(function (r, i) { if (i % 2 === 1 && r.content !== FINAL) r.hw = HW; });   // 2번 수업마다 숙제 (숙제 마감 계산과 같은 규칙). 월말테스트 날은 숙제 없음
    return { rows: rows, from: from };
  }
  /** 수업 맵용 (logic.js autoMonths): 줄 [{content, hw}] 만 */
  function lines(rows, kind, subj, n) { return fillRows({ rows: rows }, kind, subj, '', n, []).rows; }

  function build(spec) {
    var warn = [], kind = spec.kind, subj = kind === '실전' ? '실전' : spec.subj, ban = S(spec.ban);
    var y = spec.ym.slice(0, 4), m = +spec.ym.slice(5);
    var cd = C.classDays(spec.time), dates = C.lessons(spec.ym, cd.days, spec.cal || {});
    var carried = carriedUntil(spec.bank || {}, spec.ym, kind, ban, cd.days);
    if (carried && dates.length && dates[0] <= carried) {
      var cut = dates.filter(function (d) { return d <= carried; });
      dates = dates.filter(function (d) { return d > carried; });
      warn.push('지난달 계획서에 ' + cut.map(dateLabel).join('·') + ' 수업이 이미 들어 있어서 그 다음 수업부터 잡았어요.');
    }
    if (!cd.days.length) warn.push('「반」 탭 요일시간에서 수업 요일을 못 읽었어요.');
    if (spec.cal && !spec.cal[spec.ym]) warn.push('「달력」 탭에 ' + m + '월이 없어서 1일~말일로 계산했어요.');
    var n = dates.length, rows = [], from = '';
    if (kind === '실전') {
      rows = dates.map(function () { return { content: MOCK, range: '', hw: '' }; });
      var gs0 = groups(spec.bank || {}, kind, subj, ban); if (gs0.length) from = gs0.sort(function (a, b) { return b.m.localeCompare(a.m); })[0].m;
    } else {
      var got = fillRows(spec.bank || {}, kind, subj, ban, n, warn);
      rows = got.rows; from = got.from;
    }
    rows.forEach(function (r, i) { r.no = ('0' + (i + 1)).slice(-2); r.date = dates[i] ? dateLabel(dates[i]) : ''; });
    if (n > MAX_ROWS) warn.push('수업이 ' + n + '번이라 표 줄을 ' + n + '줄로 늘렸어요.');
    var head = headFor(spec.bank || {}, kind, subj, ban) || {};
    if (head._borrowed) warn.push('「계획서머리」 탭에 이 과목 머리말이 없어서 다른 과목 것을 빌려 왔어요. 강의목표를 확인해 주세요.');
    var subName = SUBJ_NAME[subj] || subj;
    var subtitle = head['부제'] || (kind === '실전' ? '<실전 문제풀이' + ban + '>' : kind === '개념' ? '< 종과개념 개념- ' + subName + ' >' : '< 종합과목 문제풀이(단원별-' + subName + ') >');
    var sheet = String(y).slice(2) + ('0' + m).slice(-2) + (kind === '실전' ? '실전문제풀이' + ban : subj + kind);
    return { sheet: sheet, title: y + '년' + m + '월강의계획', subtitle: subtitle, head: head, rows: rows, from: from, warn: warn, kind: kind, subj: subj, ban: ban };
  }

  /* ---------- 엑셀 (워드 양식 그대로) ----------
   * 워드 표 칸 너비(twip) 569·1052·497·2351·358·1134·84·792·859·1370 → 엑셀 A~J 열.
   * 위 8줄(연분홍 FDE9D9, 안쪽 줄 없음) · 「강 의 세 부 일 정」(FBD4B4) · 머리글(FABF8F) · 01~13 줄. 바깥 테두리 가는 검정. */
  var TW = [569, 1052, 497, 2351, 358, 1134, 84, 792, 859, 1370];
  var F_LABEL = '한컴 윤고딕 230', F_TITLE = 'HY울릉도B', F_HEAD = 'HY울릉도M', F_BODY = 'HY그래픽';
  function fill(argb) { return { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + argb } }; }
  var THIN = { style: 'thin', color: { argb: 'FF000000' } };
  function cellsOf(ws, r, c1, c2) { var out = []; for (var c = c1; c <= c2; c++) out.push(ws.getCell(r, c)); return out; }
  function box(ws, r1, r2, c1, c2, inner) {
    for (var r = r1; r <= r2; r++) for (var c = c1; c <= c2; c++) {
      var b = {};
      if (inner || r === r1) b.top = THIN; if (inner || r === r2) b.bottom = THIN;
      if (inner || c === c1) b.left = THIN; if (inner || c === c2) b.right = THIN;
      ws.getCell(r, c).border = b;
    }
  }
  function put(ws, r, c1, c2, v, o) {
    if (c2 > c1) ws.mergeCells(r, c1, r, c2);
    var cell = ws.getCell(r, c1);
    cell.value = v === undefined || v === null ? '' : v;
    cell.font = { name: o.font, size: o.size, color: { argb: 'FF000000' } };
    cell.alignment = { horizontal: o.h || 'left', vertical: o.v || 'middle', wrapText: true };
    if (o.fill) cellsOf(ws, r, c1, c2).forEach(function (x) { x.fill = o.fill; });
    return cell;
  }
  /** 줄 높이: 워드는 글이 길면 줄이 늘어나니 엑셀도 글 줄 수만큼 (9pt 한 줄 ≈ 12pt) */
  function linesIn(text, perLine) { return S(text).split('\n').reduce(function (s, l) { return s + Math.max(1, Math.ceil(l.length / perLine)); }, 0); }

  function sheet(wb, p, img) {
    var ws = wb.addWorksheet(p.sheet.slice(0, 31), {
      pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 1, horizontalCentered: true,
        margins: { left: 1, right: 1, top: 851 / 1440, bottom: 992 / 1440, header: 0.3, footer: 0.3 } },   // 워드 머리글·바닥글 그림까지 본문에 넣으니 여백 = 머리글·바닥글 거리
      views: [{ showGridLines: false }]
    });
    ws.columns = TW.map(function (tw) { return { width: Math.max(0.6, Math.round(((tw / 15) - 5) / 7 * 100) / 100) }; });
    var LIGHT = fill('FDE9D9'), r = 1;
    // 머리 그림 자리 (워드 머리글의 학원 로고 1.95"×0.52"): 제목은 워드처럼 위에서 1701twip(=머리글 851 + 42.5pt)에서 시작
    ws.getRow(1).height = 37; ws.getRow(2).height = 5.5;
    if (img) ws.addImage(img.head, { tl: { col: 0, row: 0.1 }, ext: { width: 187, height: 50 } });
    r = 3;
    put(ws, r, 1, 10, p.title, { font: F_TITLE, size: 23, h: 'center' }); ws.getRow(r).height = 36; r++;
    put(ws, r, 1, 10, p.subtitle, { font: F_TITLE, size: 23, h: 'center' }); ws.getRow(r).height = 36; r++;
    var h = p.head, top = r;
    function lab(row, c1, c2, t) { put(ws, row, c1, c2, t, { font: F_LABEL, size: 11, h: 'right', v: 'top', fill: LIGHT }); }
    function val(row, c1, c2, t, hh) { put(ws, row, c1, c2, t, { font: F_LABEL, size: 10, h: hh || 'left', v: 'top', fill: LIGHT }); }
    var info = [
      [17.25, function (x) { lab(x, 1, 2, '● 강 의 명 : '); val(x, 3, 10, h['강의명']); }],
      [17.25, function (x) { lab(x, 1, 2, '● 강의목표 :'); val(x, 3, 10, h['강의목표']); }],
      [17.25, function (x) { lab(x, 1, 2, '● 담당강사 : '); val(x, 3, 4, h['담당강사']); val(x, 5, 6, '[연락처/톡ID]', 'right'); val(x, 7, 10, h['연락처']); }],
      [17.25, function (x) { lab(x, 1, 2, '● 강의기간 : '); val(x, 3, 5, h['강의기간']); lab(x, 6, 8, '● 강의시간 : '); val(x, 9, 10, h['강의시간']); }],
      [17.25, function (x) { lab(x, 1, 2, '● 강 의 실 : '); val(x, 3, 10, h['강의실']); }],
      [33.3, function (x) { lab(x, 1, 2, '● 교    재 : '); val(x, 3, 10, h['교재']); }],
      [17.8, function (x) { lab(x, 1, 2, '● 질문시간 : '); val(x, 3, 5, h['질문시간']); lab(x, 6, 8, '● 질문방법 :'); val(x, 9, 10, h['질문방법']); }],
      [36, function (x) { lab(x, 1, 2, '● 평가방법 : '); val(x, 3, 10, h['평가방법']); }]
    ];
    var LONG = ['강의명', '강의목표', '', '', '강의실', '교재', '', '평가방법'];   // 길면 줄이 늘어나는 칸 (값 칸 너비 ≈ 한 줄 45자)
    info.forEach(function (it, i) {
      it[1](r);
      var ln = Math.max(LONG[i] ? linesIn(h[LONG[i]], 45) : 1, i === 3 ? linesIn(h['강의시간'], 14) : 1, i === 6 ? linesIn(h['질문방법'], 14) : 1, i === 2 ? linesIn(h['연락처'], 28) : 1);
      ws.getRow(r).height = Math.max(it[0], ln * 13.5 + 4); r++;
    });
    box(ws, top, r - 1, 1, 10, false);
    put(ws, r, 1, 10, '강 의 세 부 일 정', { font: F_HEAD, size: 10, h: 'center', fill: fill('FBD4B4') }); box(ws, r, r, 1, 10, true); ws.getRow(r).height = 17.25; r++;
    var HEADS = [[1, 1, 'No.'], [2, 3, '날 짜 (요일)'], [4, 7, '수 업 내 용'], [8, 9, '주 교재 범위'], [10, 10, '과 제']];
    HEADS.forEach(function (x) { put(ws, r, x[0], x[1], x[2], { font: F_HEAD, size: 10, h: 'center', fill: fill('FABF8F') }); });
    box(ws, r, r, 1, 10, true); ws.getRow(r).height = 17.25; r++;
    var n = Math.max(MAX_ROWS, p.rows.length), first = r;
    for (var i = 0; i < n; i++) {
      var x = p.rows[i] || { no: ('0' + (i + 1)).slice(-2), date: '', content: '', range: '', hw: '' };
      var o = { font: F_BODY, size: 9, h: 'center' };
      put(ws, r, 1, 1, x.no, o); put(ws, r, 2, 3, x.date, o); put(ws, r, 4, 7, x.content, o); put(ws, r, 8, 9, x.range, o); put(ws, r, 10, 10, x.hw, o);
      ws.getRow(r).height = Math.max(17.25, Math.max(linesIn(x.content, 24), linesIn(x.range, 12)) * 12 + 5); r++;
    }
    box(ws, first, r - 1, 1, 10, true);
    // 바닥 그림 (워드 바닥글의 학원 로고, 가운데): 빈 줄로 쪽 맨 아래까지 내림 (A4 높이 − 머리글·바닥글 거리 = 749.75pt)
    var used = 0; for (var k = 1; k < r; k++) used += ws.getRow(k).height || 15;
    ws.getRow(r).height = Math.max(6, Math.min(409, 749.75 - used - 26)); r++;
    if (img) {
      var totalPx = TW.reduce(function (s, t) { return s + t / 15; }, 0), w = 104, hh = 34, left = (totalPx - w) / 2, acc = 0, col = 0;
      while (col < TW.length && acc + TW[col] / 15 <= left) { acc += TW[col] / 15; col++; }
      ws.getRow(r).height = 26;
      ws.addImage(img.foot, { tl: { col: col + (left - acc) / (TW[col] / 15), row: r - 1 }, ext: { width: w, height: hh } });
    }
    ws.pageSetup.printArea = 'A1:J' + r;
    return ws;
  }

  /** plans: build() 결과 여러 개 → 반마다 시트 하나인 통합 문서 */
  function xlsx(ExcelJS, plans, images) {
    var wb = new ExcelJS.Workbook(), img = null, used = {};
    if (images && images.head && images.foot) img = { head: wb.addImage({ buffer: images.head, extension: 'png' }), foot: wb.addImage({ buffer: images.foot, extension: 'png' }) };
    plans.forEach(function (p) {
      var name = p.sheet, k = 2; while (used[name]) name = p.sheet + '(' + (k++) + ')'; used[name] = 1;
      sheet(wb, Object.assign({}, p, { sheet: name }), img);
    });
    return wb;
  }

  /* ---------- 워드 (학원 공식 양식 assets/plan-template.docx 에 그대로 채움) ----------
   * 양식의 글꼴·칸·색·머리글·바닥글 그림은 손대지 않고, 빈 칸에 글만 넣음 (글자 모양은 그 칸에 정해진 것).
   * 표: 0~7줄 머리(강의명·목표·강사·기간/시간·강의실·교재·질문·평가방법), 8 「강 의 세 부 일 정」, 9 머리글, 10~22 = 01~13. 수업이 13번보다 많으면 줄을 늘림. */
  var WNS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', XNS = 'http://www.w3.org/XML/1998/namespace';
  function kids(el, name) { var out = []; for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 1 && c.namespaceURI === WNS && c.localName === name) out.push(c); return out; }
  function kid(el, name) { return kids(el, name)[0] || null; }
  function dropIds(el) {   // 줄을 복사할 때 문단 ID(w14:paraId 등)가 겹치지 않게 지움
    if (el.nodeType !== 1) return;
    for (var i = el.attributes.length - 1; i >= 0; i--) { var a = el.attributes[i]; if (/^w14:(paraId|textId)$/.test(a.name) || /^w:rsid/.test(a.name)) el.removeAttribute(a.name); }
    for (var c = el.firstChild; c; c = c.nextSibling) dropIds(c);
  }
  /** 문단 하나에 글 한 줄: 글자 모양은 그 문단 첫 글자(없으면 문단 기호)의 것 */
  function setPara(p, text, rPr) {
    var doc = p.ownerDocument, pPr = kid(p, 'pPr');
    if (!rPr) { var r0 = kid(p, 'r'); rPr = r0 && kid(r0, 'rPr') ? kid(r0, 'rPr') : (pPr && kid(pPr, 'rPr')); }
    rPr = rPr ? rPr.cloneNode(true) : null;
    for (var c = p.firstChild; c;) { var n = c.nextSibling; if (c !== pPr) p.removeChild(c); c = n; }
    if (!text) return;
    var r = doc.createElementNS(WNS, 'w:r'); if (rPr) r.appendChild(rPr);
    var t = doc.createElementNS(WNS, 'w:t'); t.setAttributeNS(XNS, 'xml:space', 'preserve'); t.textContent = text;
    r.appendChild(t); p.appendChild(r);
  }
  /** 칸 하나에 글 (줄바꿈은 문단을 나눔 — 선생님이 워드에서 엔터 친 것과 같게) */
  function setCell(tc, text, rPrUse) {
    var ps = kids(tc, 'p'), p0 = ps[0], doc = tc.ownerDocument; if (!p0) return;
    var r0 = kid(p0, 'r'), pPr0 = kid(p0, 'pPr'), rPr = rPrUse || (r0 && kid(r0, 'rPr') ? kid(r0, 'rPr') : (pPr0 && kid(pPr0, 'rPr')));
    rPr = rPr ? rPr.cloneNode(true) : null;
    ps.slice(1).forEach(function (p) { tc.removeChild(p); });
    var lines = S(text).split('\n').map(function (l) { return l.replace(/\s+$/, ''); });
    setPara(p0, lines[0], rPr);
    var after = p0;
    lines.slice(1).forEach(function (l) {
      var p = doc.createElementNS(WNS, 'w:p'); if (pPr0) p.appendChild(pPr0.cloneNode(true));
      setPara(p, l, rPr); tc.insertBefore(p, after.nextSibling); after = p;
    });
  }
  function fillDoc(xmlDoc, p) {
    var body = xmlDoc.getElementsByTagNameNS(WNS, 'body')[0], paras = kids(body, 'p'), tbl = kid(body, 'tbl');
    setPara(paras[0], p.title); setPara(paras[1], p.subtitle);
    var rows = kids(tbl, 'tr'), h = p.head || {};
    function tc(r, i) { return kids(rows[r], 'tc')[i]; }
    setCell(tc(0, 1), h['강의명']); setCell(tc(1, 1), h['강의목표']);
    setCell(tc(2, 1), h['담당강사']); setCell(tc(2, 3), h['연락처']);
    setCell(tc(3, 1), h['강의기간']); setCell(tc(3, 3), h['강의시간']);
    setCell(tc(4, 1), h['강의실']); setCell(tc(5, 1), h['교재']);
    setCell(tc(6, 1), h['질문시간']); setCell(tc(6, 3), h['질문방법']);
    if (S(h['평가방법'])) setCell(tc(7, 1), h['평가방법']);   // 비어 있으면 양식의 「Daily Test ( ) 단원평가 ( ) …」 그대로
    var FIRST = 10, base = rows.length - FIRST, last = rows[rows.length - 1];
    for (var k = base; k < p.rows.length; k++) { var nr = last.cloneNode(true); dropIds(nr); tbl.appendChild(nr); rows.push(nr); last = nr; }
    // 양식 몇 줄은 문단 설정이 조금 다름(04 줄 수업 내용만 가운데 정렬이 빠짐 등) → 모든 줄을 01 줄 칸과 같은 문단·글자 모양으로
    var ref = kids(rows[FIRST], 'tc').map(function (c) {
      var p0 = kid(c, 'p'), pPr = p0 && kid(p0, 'pPr'), r0 = p0 && kid(p0, 'r');
      return { pPr: pPr, rPr: r0 && kid(r0, 'rPr') ? kid(r0, 'rPr') : (pPr && kid(pPr, 'rPr')) };
    });
    for (var i = 0; i < rows.length - FIRST; i++) {
      var x = p.rows[i] || {}, cs = kids(rows[FIRST + i], 'tc');
      cs.forEach(function (c, j) {
        var p0 = kid(c, 'p'); if (!p0 || !ref[j] || !ref[j].pPr) return;
        var old = kid(p0, 'pPr'), nu = ref[j].pPr.cloneNode(true);
        if (old) p0.replaceChild(nu, old); else p0.insertBefore(nu, p0.firstChild);
      });
      var put = function (j, v) { if (cs[j]) setCell(cs[j], v, ref[j] && ref[j].rPr); };
      put(0, ('0' + (i + 1)).slice(-2)); put(1, x.date); put(2, x.content); put(3, x.range); put(4, x.hw);
    }
  }
  /** 반 하나 → 워드 파일 (Uint8Array). xml = { parse(str) → Document, serialize(Document) → str } (브라우저는 기본값) */
  function docx(JSZip, template, p, xml) {
    xml = xml || { parse: function (s) { return new DOMParser().parseFromString(s, 'application/xml'); }, serialize: function (d) { return new XMLSerializer().serializeToString(d); } };
    return JSZip.loadAsync(template).then(function (zip) {
      return zip.file('word/document.xml').async('string').then(function (s) {
        var d = xml.parse(s); fillDoc(d, p);
        var out = xml.serialize(d);
        if (!/^<\?xml/.test(out)) out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + out;
        zip.file('word/document.xml', out);
        return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
      });
    });
  }
  function docName(p) { return p.sheet + '.docx'; }

  return { build: build, xlsx: xlsx, docx: docx, docName: docName, fit: fit, lines: lines, parseDate: parseDate, MAX_ROWS: MAX_ROWS };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Plan;

/* 成績ノート 요청 처리 — 저장소에 상관없이 같은 규칙으로 동작합니다.
 * 실제 서버: supabase/functions/api-dev·api-prod 의 index.ts 가 DB(pgstore.js)로 env 를 만들어 Logic.handle 을 부릅니다.
 * 미리보기:  docs/assets/mock.js 가 메모리로 env 를 만들어 같은 함수를 부릅니다.
 * 이 파일을 고치면 sh supabase/sync-engine.sh 로 서버 engine.js 를 다시 만드세요.
 *
 * env = {
 *   store: { all(t), append(t,obj), update(t,pred,patch) -> n, remove(t,pred) -> n },
 *   cache: { get(k), put(k,v,sec), remove(k) },
 *   props: { get(k) },
 *   now(): Date, uuid(): string, rand32(): int,
 *   saveImage({ folders:[...], name, mime, b64 }) -> fileId,
 *   readImage(fileId) -> {mime,b64},  trashImage(fileId) (선택: QnA 질문을 지울 때 사진 파일도 지움)
 * }
 */
var Logic = (function () {
  // Apps Script는 파일을 읽는 순서가 정해져 있지 않아서 Core 는 처음 요청 때 찾습니다.
  var C = null;
  function S(v) { return v === null || v === undefined ? '' : String(v); }
  function loadCore() { if (!C) C = (typeof Core !== 'undefined') ? Core : require('./core.js'); }
  function loadPlan() { return typeof Plan !== 'undefined' ? Plan : typeof require === 'function' ? require('./plan.js') : null; }   // 강의계획서 계산 (서버는 engine.js 에 같이 들어 있음)

  /** 시트(탭) 이름과 열 — Code.gs 초기 설정이 이대로 만듭니다. 열 이름을 바꾸면 기존 시트도 같이 바꿔야 합니다. */
  var TABLES = {
    '반': ['반코드', '반이름', '종류', '요일시간', '활성'],
    // 원생: 퇴실퀴즈와 같이 쓰는 「원생명단」 시트 (Code.gs 가 ROSTER_ID 시트로 연결). 연결 전에는 기록장 안의 「원생」 탭.
    '원생': ['일련번호', '이름', '상태', '발급일', '메모'],
    // 수강: 성적노트에서만 쓰는 반 정보 (원생명단에는 반을 넣지 않음 — 2026-10-17 사용자 결정)
    '수강': ['번호', '반코드', '수정일'],
    '시험': ['시험ID', '반코드', '월', '종류', '이름', '문항수', '정답', '시험일', '등록일'],
    // 오답답안: 소테스트 뒤 학생이 종이로 다시 써 온 틀린 문항의 답 (문항 수만큼 이어 쓰고, 처음 틀린 자리에만 값, 나머지는 0). 점수·평균에는 안 들어감
    '시험결과': ['시험ID', '번호', '답안', '맞은개수', '틀린번호', '환산점수', '입력일', '오답답안'],
    // 마감: 비워 두면 자동(숙제 k = 그 달 2k+1번째 수업 시작). 「YYYY-MM-DD HH:MM」을 넣으면 그걸 씀
    '숙제': ['숙제ID', '반코드', '월', '이름', '교재', '시작쪽', '끝쪽', '문항수', '등록일', '마감'],
    // 처음제출일: 늦음 판단용 (사진을 더 올려도 바뀌지 않음). 비어 있으면 최종제출일
    '숙제제출': ['숙제ID', '번호', '맞은개수', '사진수', '확인', '대리입력', '최종제출일', '처음제출일', '확인문제', '답안', '틀린번호'],   // 확인문제: 개념반 교재 확인 문제 맞은 개수(10문, 2026-12-04) · 답안·틀린번호: 교재 숙제 자동 채점(2026-12-05)
    // 해시: 같은 사진 찾기용 지문(16진수 64자). 검사 「확인필요」 + 검사메모 = 강사 화면 ⚠
    '숙제사진': ['숙제ID', '번호', '순서', '파일ID', '올린시각', '검사', '검사메모', '해시'],
    '평가': ['월', '번호', '코멘트', '수정일'],
    // 시험지: 수업 폴더 답지에서 뽑은 정답·문항 수 (강사 화면에서 시험·숙제 등록 때 골라 씀). 학생에게는 보내지 않음
    '시험지': ['시험지ID', '반종류', '과목', '종류', '회차', '이름', '문항수', '정답', '출처', '문항과목', '문항단원'],   // 문항과목: 실전 시험 문항마다 정·경·현·지·역 한 글자 (취약 과목용) · 문항단원: 문항마다 단원 번호(ECO-003 꼴)를 쉼표로 (단원별 정답률, 2026-12-30)
    // 달력: 학원 연간 계획표 (숙제 마감 계산). 월 = 'YYYY-MM', 휴강 = 날짜를 쉼표로 (예: 2026-11-08, 2026-11-09)
    '달력': ['월', '개강', '종강', '휴강', '메모'],
    // 계획서: 지난 월간 강의계획서의 일정 줄 (월초 강의계획서 내려받기가 내용·교재 범위를 이어서 씀). 반 = 실전 D·E
    '계획서': ['월', '반종류', '과목', '반', '회차', '날짜', '내용', '범위', '과제'],
    // 계획서머리: 계획서 위쪽 칸 (반 종류·과목마다 가장 최근 것을 씀)
    '계획서머리': ['월', '반종류', '과목', '반', '부제', '강의명', '강의목표', '담당강사', '연락처', '강의기간', '강의시간', '강의실', '교재', '질문시간', '질문방법', '평가방법'],
    // 질문: 학생 QnA (2026-11-24). 공개 = Y/N (학생이 질문마다 고름), 상태 = 대기/답변, 사진·답변사진 = 파일ID 를 쉼표로 이은 문자열.
    //   시험 ID 처럼 「질문ID」 로 찾음. 서버 마이그레이션은 supabase/migrations/002_qna.sql (001 과 따로)
    '질문': ['질문ID', '번호', '과목', '제목', '내용', '공개', '작성일', '상태', '답변', '답변일', '사진', '답변사진'],
    // 캐릭터: 몽글이 꾸미기 (2026-11-26). 학생마다 한 줄. 몸·모자·안경·키링 = 아이템 id(CHAR_ITEMS), 표시 = Y/N(N 이면 랭킹 등에서 이름 첫 글자 동그라미).
    //   얻은 아이템은 저장하지 않고 쌓인 기록(출석·숙제·퇴근 미션·질문·시험)으로 그때그때 계산. 서버 마이그레이션은 supabase/migrations/003_char.sql
    //   배경·소지품 (2026-11-30 추가 — 005_char_bg.sql 로 열 추가)
    '캐릭터': ['번호', '몸', '모자', '안경', '키링', '표시', '수정일', '배경', '소지품'],
    // 별구매: 별 상점에서 산 아이템 (2026-11-29). 학생·아이템마다 한 줄. 별 = 그때 쓴 별 수. 남은 별 = 모은 별 − 별 합. 마이그레이션 004_shop.sql
    '별구매': ['번호', '종류', '아이템', '별', '시각']
  };
  /** 규칙이 읽기만 하는 표 (Logic.TABLES 밖 — 시트 초기 설정·스키마 생성에 안 들어감, 쓰면 오류).
   *  퀴즈기록: 퇴근 미션 결과(quiz.js log 가 씀). 서버 pgstore 는 「시각」을 한국 시각 'YYYY-MM-DD HH:MM' 글자로 바꿔 읽음. Apps Script 에는 없음(읽으면 빈 목록) */
  var READONLY = {
    '퀴즈기록': ['시각', '번호', '이름', '반', '범위', '첫시도정답', '시도횟수']
  };
  /** 서버·화면 코드 버전 — supabase/sync-engine.sh 가 core.js·logic.js 내용으로 자동으로 바꿈. 화면이 서버 응답의 ver 와 비교해 다르면 경고 */
  var VERSION = '3632ec10c3';
  /** 숫자로 바뀌면 안 되는 열(앞자리 0, 긴 숫자열) — Code.gs 가 텍스트 서식으로 고정 */
  var TEXT_COLS = ['시험지ID', '일련번호', '번호', '정답', '답안', '오답답안', '틀린번호', '반코드', '시험ID', '숙제ID', '파일ID', '월', '시험일', '개강', '종강', '휴강', '마감', '질문ID', '작성일', '답변일', '사진', '답변사진'];
  var STU_TTL = 6 * 3600;            // 학생 로그인 열쇠 유효 시간
  var PHOTO_MAX_B64 = 4 * 1024 * 1024; // 사진 한 장 3MB (base64 로는 약 4MB)
  var PHOTO_MAX_PER_HW = 24;         // 숙제 하나에 한 학생 사진 최대 (화면은 한 번에 12장)
  var DUP_DAYS = 120;                // 같은 사진 찾기는 최근 넉 달 사진과만 비교
  var PHOTO_KEEP_DAYS = 90;          // 3개월 지난 사진은 드라이브에서 지움 (Code.gs cleanupPhotos)

  var LOGIN_FAILS = 5, LOCK_SEC = 60, ADMIN_TTL = 6 * 3600;
  // 기기를 바꿔 가며 맞혀 보는 것은 서버 입구에서 접속 위치별로 셈 (functions/api-dev/limit.js, 2026-12-23)

  function ok(data) { return { ok: true, data: data }; }
  function fail(msg) { return { ok: false, error: msg }; }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function stamp(env) { return stampOf(env.now()); }
  function stampOf(d) { return C.dateOf(d) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }

  /* 한 요청 안에서 같은 표를 여러 번 계산하지 않게 (저장하면 비움) */
  var M = {};
  function memo(k, fn) { return Object.prototype.hasOwnProperty.call(M, k) ? M[k] : (M[k] = fn()); }
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function upsert(env, t, pred, obj) {
    if (env.store.update(t, pred, obj) === 0) env.store.append(t, obj);
  }

  /* ---------- 읽기 ---------- */
  function classes(env) {
    return memo('classes', function () {
      return env.store.all('반').map(function (r) {
        return { code: S(r['반코드']), name: S(r['반이름']), kind: S(r['종류']), time: S(r['요일시간']), active: S(r['활성']) !== 'N' };
      }).filter(function (c) { return c.code; });
    });
  }
  /** 「달력」 탭 → { 'YYYY-MM': {start, end, off:[...]} }. 탭이 없으면 {} (강사 화면 경고) */
  function calendar(env) {
    return memo('cal', function () {
      var rows, out = {};
      try { rows = env.store.all('달력'); } catch (e) { out._missing = true; return out; }
      rows.forEach(function (r) {
        var m = /^(\d{4})[-.\/](\d{1,2})/.exec(S(r['월']).trim()), a = normDate(r['개강']), b = normDate(r['종강']);
        if (!m || !a || !b) return;
        out[m[1] + '-' + ('0' + m[2]).slice(-2)] = { start: a, end: b, off: S(r['휴강']).split(/[,\s]+/).map(normDate).filter(Boolean) };
      });
      return out;
    });
  }
  /** 수업 기준 이번 달 (2026-12-01 선생님): 「달력」의 개강~종강 안에 오늘이 들어 있는 달. 11월 수업이 12/1 에 끝나면 12/1 까지는 11월.
   *  달력에 오늘이 없으면 달력상 이번 달. 학생 화면의 「이번 달」 시험·숙제(안 낸 숙제가 보이는 달)·기출 입력 달이 이것을 따름 */
  function courseMonth(env) {
    var now = env.now(), today = C.dateOf(now), cal = calendar(env), hit = '';
    Object.keys(cal).forEach(function (m) { if (m.charAt(0) !== '_' && cal[m].start <= today && today <= cal[m].end && (!hit || m < hit)) hit = m; });
    return hit || C.monthOf(now);
  }
  /** 그 달 수강 기간(달력 종강일)이 지났는지 — 지나면 학생은 그 달 과제를 못 냄 (2026-12-31 선생님). 달력에 없는 달은 그 달 말일까지. 강사 대신 입력은 그대로 */
  var CLOSED_MSG = '수강 기간이 끝난 달의 과제는 낼 수 없어요.';
  function monthClosed(env, month) {
    var m = /^(\d{4})-(\d{2})/.exec(S(month)); if (!m) return false;
    var c = calendar(env)[m[1] + '-' + m[2]], today = C.dateOf(env.now());
    return c ? today > c.end : today.slice(0, 7) > m[1] + '-' + m[2];
  }
  /** 화면에 보일 시험 날짜 = 점수를 입력한 날. 단 그 달 수업 기간(달력 개강 ~ 종강 + 7일) 안일 때만 — 옛 성적을 한꺼번에 옮겨 넣은 날(예: 8월 시험에 10/18)은
   *  시험 본 날이 아니므로 비움 (2026-12-01). 달력에 없으면 그 달 1일 ~ 다음 달 7일 */
  function takenDay(env, month, at) {
    var d = normDate(at), m = /^(\d{4})-(\d{2})/.exec(S(month)); if (!d || !m) return '';
    var c = calendar(env)[m[1] + '-' + m[2]], from = c ? c.start : m[1] + '-' + m[2] + '-01', end = c ? new Date(+c.end.slice(0, 4), +c.end.slice(5, 7) - 1, +c.end.slice(8, 10) + 7) : new Date(+m[1], +m[2], 7);
    return d >= from && d <= C.dateOf(end) ? d : '';
  }
  function normDate(v) { var m = /(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})/.exec(S(v)); return m ? m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) : ''; }
  /** 원생명단 + 수강 → [{code, name, classes, active, status, issued}]  (active = 상태가 「차단」이 아님) */
  /* ---------- 원외생 임시 코드 (2026-12-01 선생님) ----------
   * 강사 화면에서 이름을 넣어 만듦 → 원생 표에 상태 「원외생」·발급일(시각)로 한 줄. 발급하고 GUEST_HOURS 시간 지나면 로그인 안 됨.
   * 원외생이 쓸 수 있는 것: 퇴근 미션 연습(일부 범위·10문항, 화면 qz) · 전체 커리큘럼 · 질문하기. 반·성적·숙제·꾸미기·별은 없음 */
  var GUEST_ST = '원외생', GUEST_HOURS = 24;
  var GUEST_OK = { login: 1, curriculum: 1, qnaList: 1, qnaAsk: 1, qnaPhoto: 1, qnaDelete: 1, qnaView: 1 };
  function guestUntil(issued) {   // 'YYYY-MM-DD HH:MM' → 기한 Date (발급 + GUEST_HOURS). 모양이 이상하면 null
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(S(issued).trim());
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0) + GUEST_HOURS, +(m[5] || 0)) : null;
  }
  function guestExpired(env, issued) { var u = guestUntil(issued); return !u || env.now().getTime() >= u.getTime(); }
  /** 강사: 원외생 임시 코드 만들기 {name} → {code, name, until} */
  function guestCode(env, p) {
    var name = S(p.name).replace(/\s+/g, ' ').trim().slice(0, 20);
    if (!name) return fail('이름을 넣어 주세요.');
    var used = {}; env.store.all('원생').forEach(function (r) { used[C.normCode(r['일련번호'])] = 1; });
    var code = C.genCode(env.rand32, function (c) { return !!used[c]; }), at = stamp(env);
    env.store.append('원생', { '일련번호': code, '이름': name, '상태': GUEST_ST, '발급일': at, '메모': '원외생 임시 코드 (' + GUEST_HOURS + '시간)' });
    return ok({ code: code, name: name, until: stampOf(guestUntil(at)) });
  }
  function students(env) { return memo('students', function () { return students_(env); }); }
  function students_(env) {
    var cls = {};
    env.store.all('수강').forEach(function (r) {
      var c = C.normCode(r['번호']);
      if (c) cls[c] = S(r['반코드']).split(',').map(function (x) { return x.trim(); }).filter(Boolean);
    });
    var seen = {};
    return env.store.all('원생').map(function (r) {
      var code = C.normCode(r['일련번호']), st = S(r['상태']).trim(), guest = st === GUEST_ST, gone = guest && guestExpired(env, S(r['발급일']));
      return { code: code, name: S(r['이름']).trim(), classes: guest ? [] : cls[code] || [], active: st !== '차단' && !gone, status: st, issued: S(r['발급일']), guest: guest, expired: gone };
    }).filter(function (s) {
      if (!s.code || !s.name || seen[s.code]) return false;
      seen[s.code] = 1; return true;
    });
  }
  function exams(env) { return memo('exams', function () { return exams_(env); }); }
  function exams_(env) {
    return env.store.all('시험').map(function (r) {
      return { id: S(r['시험ID']), cls: S(r['반코드']), month: S(r['월']), kind: S(r['종류']), label: S(r['이름']),
        total: num(r['문항수']), key: C.cleanKey(r['정답']), date: S(r['시험일']), created: S(r['등록일']) };
    }).filter(function (e) { return e.id; });
  }
  function results(env) { return memo('results', function () { return results_(env); }); }
  function results_(env) {
    return env.store.all('시험결과').map(function (r) {
      return { exam: S(r['시험ID']), code: S(r['번호']), answers: S(r['답안']), score: num(r['맞은개수']),
        wrong: S(r['틀린번호']).split(',').filter(Boolean).map(Number), conv: S(r['환산점수']) === '' ? null : num(r['환산점수']), at: S(r['입력일']), retry: S(r['오답답안']) };
    }).filter(function (r) { return r.exam; });
  }
  /** 개발 전용 번호(설정 DEV_ONLY — QA 계정): 평균·등수·인원·환산점수 계산·랭킹 같은 집계에서 뺌 (2026-12-05 선생님). 본인 점수는 본인 화면에 보임.
   *  본판 서버는 읽을 때 이미 거르지만, 개발판도 같은 DB 라 집계에서는 여기서 뺌 */
  function qaCodes(env) {
    return memo('qaCodes', function () {
      var m = {}; S(env.props.get('DEV_ONLY')).toUpperCase().replace(/[^A-Z0-9,]/g, '').split(',').forEach(function (c) { if (c) m[c] = 1; }); return m;
    });
  }
  /** 실전반 환산점수(득점등화, Core.equate) — 「시험결과」 환산점수 칸이 비어 있는 실전 모의고사·월말에 씀.
   *  칸에 값이 있으면(7~10월 실전.xlsx 에서 옮겨 온 공식 값) 그 값을 그대로 둠. 달마다 그 달 실전 응답 전부로 다시 계산되므로 새 답안이 들어오면 자동 반영.
   *  → { '시험ID|번호': 환산점수 } */
  function equated(env) {
    return memo('equated', function () {
      // 시험결과·시험이 바뀌지 않았으면 캐시 (계산은 수십 ms 지만 학생 로그인마다 하지 않게)
      var rs = results(env), last = '';
      rs.forEach(function (r) { if (r.at > last) last = r.at; });
      var qa = qaCodes(env);
      var ck = 'eq2:' + rs.length + ':' + last + ':' + exams(env).length + ':' + Object.keys(qa).join('.');
      var hit = env.cache && env.cache.get(ck);
      if (hit) { try { return JSON.parse(hit); } catch (e) { /* 다시 계산 */ } }
      var kind = {}, out = {}, byMonth = {};
      classes(env).forEach(function (c) { kind[c.code] = c.kind; });
      var ex = {};
      exams(env).forEach(function (e) { if (kind[e.cls] === '실전' && (e.kind === '모의고사' || e.kind === '월말테스트') && e.total) ex[e.id] = e; });
      results(env).forEach(function (r) {
        var e = ex[r.exam]; if (!e || r.score > e.total) return;
        var v = itemVec(r, e), x = v ? v.x : null, mask = v ? v.mask : null;
        (byMonth[e.month] || (byMonth[e.month] = [])).push({ r: r, row: x ? { p: r.code, exam: e.id, x: x } : null, mask: mask });
      });
      Object.keys(byMonth).forEach(function (m) {
        var list = byMonth[m], q = C.equate(list.map(function (o) { return own(qa, o.r.code) ? null : o.row; }).filter(Boolean));   // 기준은 실제 학생만, QA 점수는 그 기준으로 환산만
        if (!q) return;
        list.forEach(function (o) { var v = q.score(o.r.exam, o.r.score, o.mask); if (v !== null) out[o.r.exam + '|' + o.r.code] = v; });
      });
      try { if (env.cache) env.cache.put(ck, JSON.stringify(out), 21600); } catch (e) { /* 캐시 크기 넘으면 그냥 둠 */ }
      return out;
    });
  }
  /** 한 응답의 문항별 정오 { x:[1|0|null], mask } — 답안이 있으면 답안으로(안 쓴 문항 = null), 옮겨 온 성적은 틀린 번호로. 알 수 없으면 null */
  function itemVec(r, e) {
    var x = [], mask = null, i;
    if (r.answers && e.key && e.key.length === e.total) {
      var a = C.padAnswers(r.answers, e.total); mask = [];
      for (i = 0; i < e.total; i++) { var ch = a.charAt(i); x.push(ch === '0' ? null : (ch === e.key.charAt(i) ? 1 : 0)); mask.push(ch !== '0'); }
      return { x: x, mask: mask };
    }
    if (r.score === e.total || (r.wrong.length && r.score + r.wrong.length === e.total)) {
      for (i = 1; i <= e.total; i++) x.push(r.wrong.indexOf(i) >= 0 ? 0 : 1);
      return { x: x, mask: null };
    }
    return null;
  }
  var SUBJ_CODE = { '경': '경제', '정': '정치', '현': '현대사회', '지': '지리', '역': '역사' }, SUBJ_ORDER = ['경제', '정치', '현대사회', '지리', '역사'];
  function labelKey(l) { return S(l).replace(/\s+/g, '').replace(/\((\d)\)$/, '-$1'); }   // 「EJU 2011(2)」 = 「EJU 2011-2」
  /** 실전반 과목별 정답률: 학생이 본 실전 시험(시험지 「문항과목」이 있는 것)마다 문항을 과목으로 나눠
   *  내 정답률과 반 평균(같은 시험을 본 학생 전체 합산)을 달별·종합으로. 취약 = (내 정답률 − 반 평균)이 가장 낮은 과목(4문항 이상)
   *  → { all: {subs, weak, n}, months: [{m, subs, weak, n}] } 또는 null */
  /** 실전반 D·E 는 같은 달 같은 이름 시험을 한 묶음으로 (반 평균·등수용). 다른 반 종류는 시험 하나가 한 묶음 */
  function groupKey(e, kindOfCls) { return kindOfCls[e.cls] === '실전' ? '실전|' + e.month + '|' + labelKey(e.label) + '|' + e.total : 'x|' + e.id; }
  function subjStats(env, stu, exById, byExam, kindOfCls, groupOf) {
    var sub = {};
    papers(env).forEach(function (p) { if (p.subjs && p.subjs.length === p.total) sub[labelKey(p.label)] = p.subjs; });
    var groups = {}, any = false;
    function grp(k) { return groups[k] || (groups[k] = { me: {}, all: {}, n: 0 }); }
    Object.keys(byExam).forEach(function (id) {
      var e = exById[id]; if (!e || kindOfCls[e.cls] !== '실전' || !e.total) return;
      var sj = sub[labelKey(e.label)]; if (!sj || sj.length !== e.total) return;
      var rs = groupOf ? groupOf(e) : byExam[id], mine = null;
      byExam[id].forEach(function (r) { if (r.code === stu.code) mine = r; });
      if (!mine) return;
      var mv = itemVec(mine, e); if (!mv) return;
      any = true;
      [grp('all'), grp(e.month)].forEach(function (g) {
        g.n++;
        function add(bag, v) {
          for (var i = 0; i < e.total; i++) {
            if (v.x[i] === null) continue;
            var nm = SUBJ_CODE[sj.charAt(i)]; if (!nm) continue;
            var o = bag[nm] || (bag[nm] = [0, 0]); o[0] += v.x[i]; o[1]++;
          }
        }
        add(g.me, mv);
        rs.forEach(function (r) { if (r.score > e.total) return; var v = itemVec(r, e); if (v) add(g.all, v); });
      });
    });
    if (!any) return null;
    function pack(g) {
      var subs = SUBJ_ORDER.filter(function (nm) { return g.me[nm]; }).map(function (nm) {
        var a = g.me[nm], b = g.all[nm] || [0, 0];
        return { s: nm, c: a[0], t: a[1], me: Math.round(a[0] / a[1] * 1000) / 10, avg: b[1] ? Math.round(b[0] / b[1] * 1000) / 10 : null };
      });
      var weak = null, gap = Infinity;
      subs.forEach(function (o) { if (o.t < 4 || o.avg === null) return; var d = o.me - o.avg; if (d < gap || (d === gap && o.me < weak.me)) { gap = d; weak = o; } });
      return { subs: subs, weak: weak ? weak.s : null, n: g.n };
    }
    return { all: pack(groups.all), months: Object.keys(groups).filter(function (k) { return k !== 'all'; }).sort().map(function (m) { var o = pack(groups[m]); o.m = m; return o; }) };
  }
  /** 문항 분석 (강사 화면 「문항 분석」): 시험 하나의 문항마다 그 반 정답률·고른 답 분포와,
   *  같은 시험의 누적(반 종류 + 시험 이름이 같고 문항 수·정답이 같은 모든 달·모든 반) 정답률·분포.
   *  D = 강사 bootstrap 데이터 { exams, results, classes, papers }. 빈칸('0')은 틀린 것으로 셈(점수와 같게).
   *  답안이 없는 옮겨 온 성적은 틀린 번호로 정답률에만, 점수만 있으면 평균에만 들어감.
   *  flags: low(그 반 정답률 50% 미만) · below(누적보다 15%p 이상 낮음) · cumLow(누적 50% 미만) · trap(한 오답에 30% 이상 몰림)
 *  — 이 반은 4명, 누적은 6명 이상 답했을 때만 */
  var ITEM_LOW = 50, ITEM_BELOW = 15, ITEM_TRAP = 30, ITEM_MIN = 4, ITEM_MIN_CUM = 6;   // 몇 명 안 되는 반에서 한 명 차이로 표시되지 않게
  /** 실전반 교재 숙제(WON STEP Final 등, 답안 입력 → 자동 채점)를 시험 하나처럼 꾸밈: id = 'hw:' + 숙제ID.
   *  정답은 시험지(반종류 = 교재)에서, 답·틀린 번호는 숙제 제출에서. 답안이 없는 제출(서버가 아직 답안을 안 보냄)은 틀린 번호로 정답률만. */
  function hwAsExams(D) {
    var kindOf = {}, key = {}, out = { exams: [], results: [] };   // 정답이 없는 숙제(사진·맞은 개수만)는 key '' · 결과에 noItem → 평균만
    (D.classes || []).forEach(function (c) { kindOf[c.code] = c.kind; });
    (D.papers || []).forEach(function (p) { if (p.ban === '교재' && p.key && p.key.length === p.total) key[p.label] = p; });
    var byId = {};
    (D.homework || []).forEach(function (h) {
      var p = kindOf[h.cls] === '실전' && own(key, h.label) ? key[h.label] : null, total = p ? p.total : h.total;
      if (!kindOf[h.cls] || kindOf[h.cls] === '개념' || !total || ((kindOf[h.cls] === '단풀' || kindOf[h.cls] === '개념') && /EJU 기출/.test(h.label))) return;   // 개념·단풀 「EJU 기출」 숙제는 시험(문항 기록 있음)과 같은 것이라 뺌
      byId[h.id] = p ? 2 : 1;
      out.exams.push({ id: 'hw:' + h.id, cls: h.cls, month: h.month, label: h.label, total: total, key: p ? p.key : '', date: '', created: h.created || '', hw: true });
    });
    (D.hwSubs || []).forEach(function (x) {
      if (!byId[x.hw] || x.count === null) return;
      out.results.push({ exam: 'hw:' + x.hw, code: x.code, score: x.count, wrong: x.wrong || [], answers: x.answers || '', noItem: byId[x.hw] !== 2 });
    });
    return out;
  }
  /** 이번 달 시험·숙제의 「이 반」 인원에서 뺄 학생인가 = 지금 그 반에 없는 학생 (숙제 화면 명단과 같은 기준, 2026-12-23 선생님).
   *  실전반 통합은 A·B 어느 쪽이든 실전반이면 셈. 지난달은 그때 기록 그대로, 누적에는 언제나 남김 */
  function leftClass(D, e, code, only) {
    if (!D.students || !D.today || e.month < S(D.today).slice(0, 7)) return false;
    var s = D.students.filter(function (x) { return x.code === code; })[0], kindOf = {};
    if (!s || !s.active) return true;
    (D.classes || []).forEach(function (c) { kindOf[c.code] = c.kind; });
    if (kindOf[e.cls] === '실전' && !only) return !s.classes.some(function (c) { return kindOf[c] === '실전'; });
    return s.classes.indexOf(e.cls) < 0;
  }
  /* ---------- 단원별 정답률 (2026-12-30) ----------
   * 시험지 「문항단원」 = 문항마다 단원 번호(ECO-003 꼴)를 쉼표로 이은 글. 모르는 문항은 빈칸으로 둠(쉼표만).
   * 문항 수와 개수가 같을 때만 씀. 단원 이름은 공개 저장소에 두지 않고 설정 UNIT_NAMES(JSON)에서 읽어 강사 화면에만 보냄. */
  var UNIT_RE = /^[A-Z]{2,4}-\d{1,3}$/;
  function unitList(s, n) { var a = S(s).replace(/\s+/g, '').split(','); return S(s) && a.length === n ? a : null; }
  function unitNames(env) {
    var o = {}, j; try { j = JSON.parse(S(env.props.get('UNIT_NAMES')) || '{}'); } catch (e) { j = {}; }
    if (j && typeof j === 'object') Object.keys(j).forEach(function (k) { if (UNIT_RE.test(k)) o[k] = S(j[k]); });
    return o;
  }
  /** 시험에 맞는 시험지 한 줄: 이름·문항 수가 같은 것 가운데 ① 그 반 종류이고 정답도 같은 것 ② 정답이 같은 것 ③ 그 반 종류 ④ 하나뿐이고 정답이 어긋나지 않는 것.
   *  개념반·단풀반의 「경제 월말」처럼 이름·문항 수가 같은 시험지가 있어 이름만으로 고르면 남의 반 것을 씀 (2026-12-30) */
  function paperFor(papers, e, kind) {
    var lk = labelKey(e.label), c = (papers || []).filter(function (p) { return labelKey(p.label) === lk && p.total === e.total; });
    var same = function (p) { return !!e.key && p.key === e.key; }, mine = c.filter(function (p) { return p.ban === kind; });
    return mine.filter(same)[0] || c.filter(same)[0] || mine[0] || (c.length === 1 && (!e.key || !c[0].key) ? c[0] : null) || null;
  }
  /** 그 시험의 문항별 단원 (없으면 null) */
  function unitsFor(papers, e, kind) { var p = paperFor(papers, e, kind); return p ? unitList(p.units, e.total) : null; }
  /** 단원별 정답률 (강사 화면 「문항 분석」→「단원」): 그 반 종류에서 단원이 붙은 시험 전부를 단원으로 묶음.
   *  here = 고른 달(실전반은 only 가 있으면 그 반만) · cum = 모든 달(나간 학생 포함). 문항별 기록(답안 또는 틀린 번호)이 있는 성적만 셈. 빈칸은 틀린 것으로(문항 분석과 같게).
   *  → { kind, month, tagged(단원이 붙은 시험 수), untagged, units: [{ id, subj, items(문항 수), exams(시험 수), here:{c,t,rate}, cum:{c,t,rate}, flags }] }
   *  flags: low(이 달 50% 미만) · cumLow(누적 50% 미만) — 응답이 UNIT_MIN(20) 이상일 때만 */
  var UNIT_MIN = 20;
  function unitStats(D, kind, month, only) {
    loadCore();
    var kindOf = {}, exOf = {}, U = {}, tagged = 0, untagged = 0, skip = D.qa || [], seenLabel = {};
    (D.classes || []).forEach(function (c) { kindOf[c.code] = c.kind; });
    (D.exams || []).forEach(function (e) {
      if (kindOf[e.cls] !== kind || !e.total) return;
      var u = unitsFor(D.papers, e, kind), lk = labelKey(e.label) + '|' + e.total, sj = '';
      if (!seenLabel[lk]) { seenLabel[lk] = 1; if (u) tagged++; else untagged++; }
      if (!u) return;
      (D.papers || []).forEach(function (p) { if (!sj && labelKey(p.label) === labelKey(e.label) && p.subjs && p.subjs.length === e.total) sj = p.subjs; });
      exOf[e.id] = { e: e, u: u, sj: sj, lk: lk };
      var isNow = e.month === month && (!only || e.cls === only);
      u.forEach(function (id, i) {
        if (!id) return;
        var o = U[id] || (U[id] = { id: id, subj: {}, items: {}, now: {}, exams: {}, here: [0, 0], cum: [0, 0] });
        o.items[lk + '#' + i] = 1; o.exams[lk] = 1;
        if (isNow) o.now[lk + '#' + i] = 1;   // 고른 달(· 그 반) 시험에 나온 문항 수
        var nm = sj ? SUBJ_CODE[sj.charAt(i)] : ''; if (nm) o.subj[nm] = (o.subj[nm] || 0) + 1;
      });
    });
    (D.results || []).forEach(function (r) {
      var x = exOf[r.exam]; if (!x || skip.indexOf(r.code) >= 0 || r.score > x.e.total) return;
      var v = itemVec(r, x.e); if (!v) return;
      var here = x.e.month === month && (!only || x.e.cls === only) && !leftClass(D, x.e, r.code, only);
      for (var i = 0; i < x.e.total; i++) {
        var o = U[x.u[i]]; if (!o) continue;
        var c = v.x[i] === 1 ? 1 : 0;   // 빈칸(null)도 틀린 것으로
        o.cum[0] += c; o.cum[1]++;
        if (here) { o.here[0] += c; o.here[1]++; }
      }
    });
    function pack(a) { return { c: a[0], t: a[1], rate: a[1] ? Math.round(a[0] / a[1] * 1000) / 10 : null }; }
    var units = Object.keys(U).sort().map(function (id) {
      var o = U[id], h = pack(o.here), c = pack(o.cum), f = [], top = '';
      Object.keys(o.subj).forEach(function (nm) { if (!top || o.subj[nm] > o.subj[top]) top = nm; });
      if (h.t >= UNIT_MIN && h.rate < ITEM_LOW) f.push('low');
      if (c.t >= UNIT_MIN && c.rate < ITEM_LOW) f.push('cumLow');
      return { id: id, subj: top, now: Object.keys(o.now).length, items: Object.keys(o.items).length, exams: Object.keys(o.exams).length, here: h, cum: c, flags: f };
    });
    return { kind: kind, month: month, tagged: tagged, untagged: untagged, min: UNIT_MIN, units: units };
  }
  /** 학생 한 명의 약한 단원 (퇴근 미션 개인화, 2026-12-30): 단원이 붙은 시험(반 종류 상관없이)의 내 문항별 기록을 단원으로 묶어,
   *  WEAK_MIN(4)문항 이상 풀었고 정답률이 WEAK_RATE(60)% 미만인 단원을 낮은 순으로 WEAK_MAX(12)개까지. 빈칸은 틀린 것으로. → ['ECO-003', ...] */
  var WEAK_MIN = 4, WEAK_RATE = 60, WEAK_MAX = 12;
  function weakUnits(env, code) {
    loadCore();
    var norm = function (v) { return S(v).toUpperCase().replace(/[^A-Z0-9]/g, ''); }, me = norm(code), P = papers(env), exOf = {}, U = {}, kindOf = {};
    classes(env).forEach(function (c) { kindOf[c.code] = c.kind; });
    if (!me) return [];
    exams(env).forEach(function (e) { if (!e.total) return; var u = unitsFor(P, e, kindOf[e.cls]); if (u) exOf[e.id] = { e: e, u: u }; });
    results(env).forEach(function (r) {
      var x = exOf[r.exam]; if (!x || norm(r.code) !== me || r.score > x.e.total) return;
      var v = itemVec(r, x.e); if (!v) return;
      for (var i = 0; i < x.e.total; i++) { var id = x.u[i]; if (!id) continue; var o = U[id] || (U[id] = [0, 0]); if (v.x[i] === 1) o[0]++; o[1]++; }
    });
    return Object.keys(U).filter(function (id) { return U[id][1] >= WEAK_MIN && U[id][0] / U[id][1] * 100 < WEAK_RATE; })
      .sort(function (a, b) { return U[a][0] / U[a][1] - U[b][0] / U[b][1] || U[b][1] - U[a][1] || (a < b ? -1 : 1); }).slice(0, WEAK_MAX);
  }
  function itemStats(D, id, only) {
    loadCore();
    if (/^hw:/.test(id)) { var H = hwAsExams(D); D = { classes: D.classes, papers: D.papers, qa: D.qa, students: D.students, today: D.today, exams: (D.exams || []).concat(H.exams), results: (D.results || []).concat(H.results) }; }
    var kindOf = {}, e = null;
    (D.classes || []).forEach(function (c) { kindOf[c.code] = c.kind; });
    (D.exams || []).forEach(function (x) { if (x.id === id) e = x; });
    if (!e || !e.total) return null;
    var n = e.total, kind = kindOf[e.cls], lk = labelKey(e.label), subjs = '', units = unitsFor(D.papers, e, kind);
    (D.papers || []).forEach(function (p) { if (labelKey(p.label) === lk && p.subjs && p.subjs.length === n) subjs = p.subjs; });
    var same = (D.exams || []).filter(function (x) {
      return kindOf[x.cls] === kind && !!x.hw === !!e.hw && labelKey(x.label) === lk && x.total === n && (!e.key || !x.key || x.key === e.key);   // 정답이 다르면 다른 버전
    });
    var sameId = {}; same.forEach(function (x) { sameId[x.id] = x; });
    function bag() { var it = []; for (var i = 0; i < n; i++) it.push({ c: 0, t: 0, d: 0, blank: 0, dist: {} }); return { n: 0, sum: 0, items: it, months: {} }; }
    var here = bag(), cum = bag();
    function add(b, r, x) {
      if (r.score > n) return;   // 입력 오타
      b.n++; b.sum += r.score / n; b.months[x.month] = 1;
      var key = x.key && x.key.length === n ? x.key : e.key, i, it;
      if (r.noItem) { /* 맞은 개수만 있는 숙제: 평균에만 */ }
      else if (r.answers && key && key.length === n) {
        var a = C.padAnswers(r.answers, n);
        for (i = 0; i < n; i++) {
          it = b.items[i]; var ch = a.charAt(i);
          it.t++; it.d++; if (ch === key.charAt(i)) it.c++;
          if (ch === '0') it.blank++; else it.dist[ch] = (it.dist[ch] || 0) + 1;
        }
      } else if (r.score === n || (r.wrong.length && r.score + r.wrong.length === n)) {
        for (i = 0; i < n; i++) { it = b.items[i]; it.t++; if (r.wrong.indexOf(i + 1) < 0) it.c++; }
      }
    }
    // 실전반은 D·E 를 하나로: 「이 반」 = 그 달 같은 이름 실전 시험 전체 (2026-10-22 사용자)
    function isHere(x) { return kind === '실전' ? (x.month === e.month && (!only || x.cls === only)) : x.id === e.id; }   // only = 실전반 한 반(D 또는 E)만 볼 때 그 반 코드
    var skip = D.qa || [];
    (D.results || []).forEach(function (r) {
      var x = sameId[r.exam]; if (!x || skip.indexOf(r.code) >= 0) return;   // QA 계정은 집계에서 뺌
      add(cum, r, x);
      if (isHere(x) && !leftClass(D, x, r.code, only)) add(here, r, x);   // 나간 학생은 누적에만
    });
    function pct(a, t) { return t ? Math.round(a / t * 1000) / 10 : null; }
    function one(it, k) {
      var top = null;
      Object.keys(it.dist).forEach(function (ch) { if (ch !== k && (!top || it.dist[ch] > it.dist[top])) top = ch; });
      var dist = {}; Object.keys(it.dist).forEach(function (ch) { dist[ch] = pct(it.dist[ch], it.d); });
      return { rate: pct(it.c, it.t), t: it.t, d: it.d, blank: pct(it.blank, it.d), dist: dist,
        trap: top ? { ch: top, pct: pct(it.dist[top], it.d), cnt: it.dist[top] } : null };
    }
    var items = [];
    for (var i = 0; i < n; i++) {
      var k = e.key ? e.key.charAt(i) : '', h = one(here.items[i], k), c = one(cum.items[i], k), f = [];
      if (h.t >= ITEM_MIN && h.rate < ITEM_LOW) f.push('low');
      if (h.t >= ITEM_MIN && c.t >= ITEM_MIN_CUM && c.t > h.t && h.rate - c.rate <= -ITEM_BELOW) f.push('below');
      if (c.t >= ITEM_MIN_CUM && c.rate < ITEM_LOW) f.push('cumLow');
      // 오답 쏠림: 한 오답을 30% 이상이 고름 (이 반은 2명 이상, 누적은 3명 이상이 같은 오답)
      if ((h.trap && h.d >= ITEM_MIN && h.trap.cnt >= 2 && h.trap.pct >= ITEM_TRAP) || (c.trap && c.d >= ITEM_MIN_CUM && c.trap.cnt >= 3 && c.trap.pct >= ITEM_TRAP)) f.push('trap');
      items.push({ i: i + 1, key: k, subj: subjs ? (SUBJ_CODE[subjs.charAt(i)] || '') : '', unit: units ? units[i] : '', here: h, cum: c, flags: f });
    }
    return { id: e.id, label: e.label, month: e.month, cls: e.cls, kind: kind, total: n, hasUnits: !!units,
      here: { n: here.n, avg: here.n ? Math.round(here.sum / here.n * 1000) / 10 : null },
      cum: { n: cum.n, avg: cum.n ? Math.round(cum.sum / cum.n * 1000) / 10 : null, exams: same.length, months: Object.keys(cum.months).sort() },
      items: items };
  }
  /** 학생에게 보여 줄 환산점수: 칸에 득점등화 값(7~10월 실전.xlsx)이 있으면 그 값, 비었거나 단순 비례 값(6월처럼 정답 수/문항 수×200)이면 계산한 득점등화 값 */
  function convOf(env, r) {
    var e = memo('exById', function () { var m = {}; exams(env).forEach(function (x) { m[x.id] = x; }); return m; })[r.exam];
    var simple = r.conv !== null && e && e.total && Math.abs(r.conv - r.score / e.total * 200) < 0.06;
    if (r.conv !== null && !simple) return r.conv;
    var v = equated(env)[r.exam + '|' + r.code];
    return v === undefined ? r.conv : v;
  }
  /** 숙제 목록 + 마감(due). 마감 칸이 비면 숙제 k(이름의 「N주차」, 없으면 그 반·그 달 등록 순서) = 2k+1번째 수업 시작 */
  var CHECK_TOTAL = 10;   // 교재 확인 문제 문항 수
  function homework(env) { return memo('homework', function () { return homework_(env); }); }
  function homework_(env) {
    var cal = calendar(env);
    var list = env.store.all('숙제').map(function (r) {
      return { id: S(r['숙제ID']), cls: S(r['반코드']), month: S(r['월']), label: S(r['이름']), book: S(r['교재']),
        p0: num(r['시작쪽']), p1: num(r['끝쪽']), total: num(r['문항수']), created: S(r['등록일']), dueSet: normDue(r['마감']) };
    }).filter(function (h) { return h.id; });
    var time = {}, kind = {};
    classes(env).forEach(function (c) { time[c.code] = c.time; kind[c.code] = c.kind; });
    list.forEach(function (h) {
      h.checkTotal = kind[h.cls] === '개념' && !/EJU 기출/.test(h.label) ? CHECK_TOTAL : 0;   // 개념반 숙제는 일문일답과 함께 확인 문제 점수도 받음
      h.auto = !!bookPaper(env, h.label, kind[h.cls]);   // 교재 숙제: 답안 입력 → 자동 채점
      var k = 0, m = /(\d+)\s*주차/.exec(h.label);
      if (m) k = +m[1];
      else {
        var same = list.filter(function (x) { return x.cls === h.cls && x.month === h.month && !/\d+\s*주차/.test(x.label); })
          .sort(function (a, b) { return a.created.localeCompare(b.created) || a.id.localeCompare(b.id); });
        k = same.indexOf(h) + 1;
      }
      h.week = k;
      h.due = h.dueSet || C.hwDue(h.month, time[h.cls], k, cal);
    });
    return list;
  }
  /* ---------- 교재 숙제: 답안 입력 → 자동 채점 (2026-12-05, WON STEP Final) ----------
   * 시험지의 「반종류 = 교재」 줄(정답)과 이름이 같은 실전반 숙제. 사진 없이 답을 넣으면 서버가 채점해 숙제제출에 맞은 개수·답안·틀린번호를 남김.
   * 시험·성적·랭킹에는 들어가지 않음. 한 번만 낼 수 있고, 정답은 학생에게 보내지 않음. 정답은 DB(시험지)에만 둠 — 이 저장소에 넣지 않음 */
  var BOOK_CHOICES = { 'WON STEP Final 현대사회': { 26: 6, 31: 6 } };   // 선지가 4개가 아닌 문항
  function bookPaper(env, label, kind) {
    if (kind !== '실전') return null;
    var by = memo('bookPapers', function () { var o = {}; papers(env).forEach(function (p) { if (p.ban === '교재' && p.key.length === p.total) o[p.label] = p; }); return o; });
    return own(by, label) ? by[label] : null;
  }
  function hwAnswers(env, p) {
    var stu = studentFor(env, p), h = hwFor(env, stu, p.hw);
    if (monthClosed(env, h.month)) return fail(CLOSED_MSG);
    var cc = classes(env).filter(function (c) { return c.code === h.cls; })[0], pp = bookPaper(env, h.label, cc && cc.kind);
    if (!pp) return fail('답안을 입력하는 숙제가 아니에요.');
    if (hwSubs(env).some(function (x) { return x.hw === h.id && x.code === stu.code && x.count !== null; }))
      return fail('이미 낸 숙제예요. 한 번만 낼 수 있어요. 고쳐야 하면 선생님께 말해 주세요.');
    var ans = S(p.answers).replace(/[^0-9]/g, '');
    if (ans.length > pp.total) return fail('답이 문항 수(' + pp.total + '개)보다 많아요.');
    ans = C.padAnswers(ans, pp.total);
    if (!/[1-9]/.test(ans)) return fail('답을 입력해 주세요.');
    var g = C.grade(pp.key, ans), now = stamp(env);
    upsert(env, '숙제제출', function (r) { return S(r['숙제ID']) === h.id && S(r['번호']) === stu.code; },
      { '숙제ID': h.id, '번호': stu.code, '맞은개수': g.score, '확인문제': '', '사진수': 0, '확인': 'Y', '대리입력': 'N', '최종제출일': now, '처음제출일': now,
        '답안': ans, '틀린번호': g.wrong.map(function (w) { return w.n; }).join(',') });
    return ok(studentView(env, stu));
  }

  /** 마감 입력 정리: 「2026-10-24」「2026-10-24 15:00」「2026.10.24 15:00」 → 'YYYY-MM-DD HH:MM' (날짜만이면 00:00), 못 읽으면 '' */
  function normDue(v) {
    var m = /^\s*(\d{4})[-.\/](\d{1,2})[-.\/](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2}))?/.exec(S(v));
    if (!m) return '';
    return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2) + ' ' + ('0' + (m[4] || '0')).slice(-2) + ':' + (m[5] || '00');
  }
  /** 늦게 냈는지: 학생이 직접 낸 것만 (선생님 대신 입력은 늦음 아님), 처음 낸 시각 > 마감 */
  function isLate(h, s) { return !!(h && s && !s.proxy && h.due && s.first && s.first > h.due); }
  function hwSubs(env) { return memo('hwSubs', function () { return hwSubs_(env); }); }
  function hwSubs_(env) {
    return env.store.all('숙제제출').map(function (r) {
      return { hw: S(r['숙제ID']), code: S(r['번호']), count: S(r['맞은개수']) === '' ? null : num(r['맞은개수']), check: S(r['확인문제']) === '' ? null : num(r['확인문제']), photos: num(r['사진수']),
        wrong: S(r['틀린번호']).split(',').map(function (x) { return +x; }).filter(Boolean), answers: S(r['답안']),
        checked: S(r['확인']) === 'Y', proxy: S(r['대리입력']) === 'Y', at: S(r['최종제출일']), first: S(r['처음제출일']) || S(r['최종제출일']) };
    }).filter(function (r) { return r.hw; });
  }
  /** AI 사진 확인에서 걸린 사진 (강사 화면 ⚠ 표시용) */
  function photoWarns(env) {
    return env.store.all('숙제사진').filter(function (r) { return S(r['검사']) === '확인필요'; })
      .map(function (r) { return { hw: S(r['숙제ID']), code: S(r['번호']), order: num(r['순서']), msg: S(r['검사메모']) }; });
  }
  function evals(env) {
    return env.store.all('평가').map(function (r) { return { month: S(r['월']), code: S(r['번호']), text: S(r['코멘트']) }; });
  }
  /** 지난 강의계획서 (탭이 아직 없는 기록장이면 빈 목록) — 강사 화면 「강의계획서」 내려받기용 */
  function planBank(env) {
    function rows(t) {
      var out; try { out = env.store.all(t); } catch (e) { return []; }
      return out.map(function (r) { var o = {}; TABLES[t].forEach(function (k) { o[k] = S(r[k]); }); return o; }).filter(function (o) { return o['월'] && o['반종류']; });
    }
    return { rows: rows('계획서'), heads: rows('계획서머리') };
  }
  /** 시험지 목록 (탭이 아직 없는 기록장이면 빈 목록) */
  function papers(env) {
    var rows;
    try { rows = env.store.all('시험지'); } catch (e) { return []; }
    return rows.map(function (r) {
      return { id: S(r['시험지ID']), ban: S(r['반종류']), subj: S(r['과목']), kind: S(r['종류']), round: num(r['회차']),
        label: S(r['이름']), total: num(r['문항수']), key: C.cleanKey(r['정답']), src: S(r['출처']), subjs: S(r['문항과목']).replace(/\s+/g, ''), units: S(r['문항단원']).replace(/\s+/g, '') };
    }).filter(function (p) { return p.id && p.label && p.total > 0; });
  }
  /* ---------- 단풀반 EJU 기출: 학생이 직접 입력 (2026-10-25) ----------
   * 단풀반에서만 푸는 과목별 「EJU 기출」(시험지 DP-과목-G, 소테스트)은 선생님이 「답안 입력」으로 넣기도 하고 학생이 직접 넣기도 함 —
   * 같은 시험·같은 시험결과 칸에 저장(둘 중 나중에 넣은 것이 남음). 이번 달 그 시험이 아직 등록 안 됐으면 시험지로 자동 등록. 정답은 학생에게 안 보냄. */
  function practicePapers(env) {
    // 개념반·단풀반 둘 다 입력 (2026-10-30 사용자) — 시험지는 반 종류마다 따로(문항 수가 다를 수 있음)
    return papers(env).filter(function (x) { return (x.ban === '단풀' || x.ban === '개념') && /EJU 기출/.test(x.label) && x.key.length === x.total; });
  }
  /** 기출을 입력할 수 있는 내 반: 단풀반·개념반 (kind 를 주면 그 종류만) */
  function danpulClasses(env, stu, kinds) {
    var kind = {}; classes(env).forEach(function (c) { kind[c.code] = c.kind; });
    var want = kinds || ['단풀', '개념'];
    return stu.classes.filter(function (c) { return want.indexOf(kind[c]) >= 0; });
  }
  function classKind(env, code) { var c = classes(env).filter(function (x) { return x.code === code; })[0]; return c ? c.kind : ''; }
  function subjWord(label) { var w = S(label).split(' ')[0]; return w === '현대사회' ? '현사' : w === '세계사' ? '역사' : w; }
  /** 학생이 이번 달 입력할 수 있는 과목: 내 단풀반의 이번 달 과목만 (그 반에 과목이 아직 없으면 제한 없음 '*') — 2026-10-25 사용자: 자기 반만 */
  function practiceSubjects(env, stu, kinds) {
    var month = courseMonth(env), out = {}, open = false;
    danpulClasses(env, stu, kinds).forEach(function (cc) {
      var found = false;
      exams(env).concat(homework(env)).forEach(function (x) { if (x.cls === cc && x.month === month && /^(경제|정치|지리|현사|현대사회|역사|세계사)\s/.test(S(x.label))) { out[subjWord(x.label)] = 1; found = true; } });
      if (!found) open = true;
    });
    return open ? ['*'] : Object.keys(out);
  }
  function practiceAllowed(env, stu) {
    var a = practiceSubjects(env, stu);
    return function (pp) { return a.indexOf('*') >= 0 || a.indexOf(subjWord(pp.label)) >= 0; };
  }
  /** 학생: 입력할 수 있는 기출 목록(과목·문항 수만, 정답은 안 보냄) */
  function practiceList(env, p) {
    var stu = studentFor(env, p);
    if (!danpulClasses(env, stu).length) return fail('개념반·단풀반 학생만 쓸 수 있어요.');
    var okp = practiceAllowed(env, stu);
    var kinds = {}; danpulClasses(env, stu).forEach(function (c) { kinds[classKind(env, c)] = 1; });
    return ok(practicePapers(env).filter(function (x) { return kinds[x.ban] && okp(x); }).map(function (x) { return { id: x.id, label: x.label, subj: x.subj, n: x.total, ban: x.ban }; }));
  }
  /** 학생: 답안 제출 → 서버가 채점해 시험결과에 저장 (정답은 안 알려 주고 틀린 번호만). 한 번만 낼 수 있음 */
  function practiceSubmit(env, p) {
    var stu = studentFor(env, p), mine = danpulClasses(env, stu);
    if (!mine.length) return fail('개념반·단풀반 학생만 쓸 수 있어요.');
    var pp0 = practicePapers(env).filter(function (x) { return x.id === S(p.paper); })[0];
    if (pp0) { var mk = danpulClasses(env, stu, [pp0.ban]); if (!mk.length) return fail('내 반 종류의 기출이 아니에요.'); mine = mk; }   // 그 시험지 반 종류의 내 반에만 등록
    var pp = practicePapers(env).filter(function (x) { return x.id === S(p.paper); })[0];
    if (!pp) return fail('시험지를 찾지 못했어요.');
    if (!practiceAllowed(env, stu)(pp)) return fail('내 단풀반 과목의 기출만 입력할 수 있어요.');
    var month = courseMonth(env), ex = exams(env);
    if (monthClosed(env, month)) return fail(CLOSED_MSG);
    // 이번 달 이 과목 시험이 이미 있는 내 단풀반을 먼저, 없으면 첫 단풀반
    var e = null;
    mine.forEach(function (cc) { if (!e) e = ex.filter(function (x) { return x.cls === cc && x.month === month && x.label === pp.label; })[0] || null; });
    if (!e) {
      // 그 과목(이번 달 시험·숙제 이름)을 하는 내 반에 등록, 못 찾으면 첫 반
      var home = mine.filter(function (cc) {
        return exams(env).concat(homework(env)).some(function (x) { return x.cls === cc && x.month === month && subjWord(x.label) === subjWord(pp.label); });
      })[0] || mine[0];
      var row = { '시험ID': newId(env, 'E'), '반코드': home, '월': month, '종류': pp.kind || '소테스트', '이름': pp.label, '문항수': pp.total, '정답': pp.key,
        '시험일': C.dateOf(env.now()), '등록일': stamp(env) };
      env.store.append('시험', row); M = {};
      e = { id: row['시험ID'], total: pp.total, key: pp.key };
    }
    // 한 번만 (2026-10-26 사용자): 이미 결과가 있으면(선생님이 넣은 것 포함) 학생은 다시 못 냄 — 맞은 개수·답안을 고칠 수 없음
    if (env.store.all('시험결과').some(function (r) { return S(r['시험ID']) === e.id && S(r['번호']) === stu.code && S(r['맞은개수']) !== ''; }))
      return fail('이미 낸 기출이에요. 한 번만 낼 수 있어요. 고쳐야 하면 선생님께 말해 주세요.');
    var ans = S(p.answers).replace(/[^0-9]/g, '');
    if (ans.length > e.total) return fail('답이 문항 수(' + e.total + '개)보다 많아요.');
    ans = C.padAnswers(ans, e.total);
    if (!/[1-9]/.test(ans)) return fail('답을 입력해 주세요.');
    var g = C.grade(e.key, ans), wrong = g.wrong.map(function (w) { return w.n; });
    upsert(env, '시험결과', function (r) { return S(r['시험ID']) === e.id && S(r['번호']) === stu.code; },
      { '시험ID': e.id, '번호': stu.code, '답안': ans, '맞은개수': g.score, '틀린번호': wrong.join(','), '입력일': stamp(env) });
    // 단풀반 「EJU 기출」은 숙제이기도 함 (2026-10-25)
    var ecls = exams(env).filter(function (x) { return x.id === e.id; })[0];
    if (ecls) practiceHw(env, ecls, stu.code, g.score, false);
    var v = studentView(env, stu);
    v.last = { label: pp.label, subj: pp.subj, score: g.score, total: e.total, wrong: wrong };
    return ok(v);
  }

  function findStudent(env, code) {
    return students(env).filter(function (s) { return s.code === code; })[0] || null;
  }
  function examSort(a, b) { return (a.date || a.created).localeCompare(b.date || b.created); }

  /* ---------- 로그인 잠금 ---------- */
  function lockCheck(env, key) {
    if (env.cache.get('lock:' + key)) return '여러 번 틀려서 잠시 막혔어요. 1분 뒤에 다시 해 주세요.';
    return '';
  }
  function lockFail(env, key) {
    var n = num(env.cache.get('fail:' + key)) + 1;
    env.cache.put('fail:' + key, String(n), LOCK_SEC * 5);
    if (n >= LOGIN_FAILS) { env.cache.put('lock:' + key, '1', LOCK_SEC); env.cache.remove('fail:' + key); return 0; }
    return LOGIN_FAILS - n;
  }

  /* ---------- 학생 ---------- */
  /** 점수 높은 순 목록 → 1~5등(최대 5줄). 이름은 성만(「홍○○」, 2026-12-05 선생님) 보내고 번호는 안 보냄. me = 본인 줄 */
  function surnameOnly(n) { var a = Array.from(C.baseName(n)); return a.length > 1 ? a[0] + '○○' : '○'; }
  function topFive(list, nameOf, meCode, higher, pick) {
    return list.map(function (x) {
      var o = pick(x);
      o.rank = 1 + list.filter(function (y) { return higher(y, x); }).length; o.name = surnameOnly(S(nameOf[x.code])); o.me = x.code === meCode;
      return o;
    }).filter(function (o) { return o.rank <= 5; }).slice(0, 5);
  }
  function studentView(env, stu) {
    var showKey = S(env.props.get('SHOW_KEY')) === 'Y';
    var cls = classes(env), ex = exams(env), rs = results(env), hw = homework(env), subs = hwSubs(env);
    var curMonth = courseMonth(env), nowStamp = stamp(env);
    // 한 번 훑어서 색인을 만들어 둠 (시험마다 결과 전체를 다시 훑지 않게)
    var kindOfCls = {}, exById = {}, hwById = {}, byExam = {}, cum = {}, mySub = {};
    var qa = qaCodes(env), nameOf = {};
    students(env).forEach(function (s) { nameOf[s.code] = s.name; });
    cls.forEach(function (c) { kindOfCls[c.code] = c.kind; });
    ex.forEach(function (e) { exById[e.id] = e; });
    hw.forEach(function (h) { hwById[h.id] = h; });
    // 지금 듣는 반 + 예전에 기록이 있는 반 (반이 매달 바뀌어도 지난 성적이 보이게)
    var mine = stu.classes.slice();
    function add(c) { if (c && mine.indexOf(c) < 0) mine.push(c); }
    rs.forEach(function (r) {
      var e = exById[r.exam];
      (byExam[r.exam] || (byExam[r.exam] = [])).push(r);
      if (r.code === stu.code && e) add(e.cls);
      // 같은 시험의 누적 평균 (반 종류 + 시험 이름이 같으면 같은 시험 — 달·반이 달라도 모두 모아서). 그달 학생 수준에 덜 흔들리게
      if (!e || !e.total || r.score > e.total || own(qa, r.code)) return;   // 문항 수보다 큰 점수(입력 오타)·QA 계정은 빼고
      var k = (kindOfCls[e.cls] || '') + '|' + e.label, o = cum[k] || (cum[k] = { s: 0, n: 0 });
      o.s += r.score / e.total; o.n++;
    });
    subs.forEach(function (x) { if (x.code === stu.code) { mySub[x.hw] = x; if (hwById[x.hw]) add(hwById[x.hw].cls); } });
    // 실전반은 D·E 가 같은 시험을 따로 등록해도 하나로 봄 (2026-10-22 사용자): 반 평균·등수·인원·환산 평균을 그 달 같은 이름 시험 전체로
    var byGroup = {};
    rs.forEach(function (r) { var e = exById[r.exam]; if (e && !own(qa, r.code)) (byGroup[groupKey(e, kindOfCls)] || (byGroup[groupKey(e, kindOfCls)] = [])).push(r); });
    function groupOf(e) { return byGroup[groupKey(e, kindOfCls)] || []; }
    var exByCls = {}, hwByCls = {};
    ex.forEach(function (e) { (exByCls[e.cls] || (exByCls[e.cls] = [])).push(e); });
    hw.forEach(function (h) { (hwByCls[h.cls] || (hwByCls[h.cls] = [])).push(h); });
    var subjInfo = null;
    try { subjInfo = subjStats(env, stu, exById, byExam, kindOfCls, groupOf); } catch (err) { subjInfo = null; }   // 시험지 탭이 없거나 이상해도 로그인은 되게
    // 실전반 달마다 환산점수 평균·등수 (2026-10-22 사용자): 그 달 실전 시험(D·E 합쳐서)을 하나라도 본 학생마다 환산점수 평균 → 내 평균의 등수(같은 평균은 같은 등수)
    var realMonth = {};
    try {
      var perM = {};
      rs.forEach(function (r) {
        var e = exById[r.exam]; if (!e || kindOfCls[e.cls] !== '실전' || !e.month || (e.total && r.score > e.total)) return;
        var cv = convOf(env, r); if (cv === null || cv === undefined || isNaN(cv)) return;
        var m = perM[e.month] || (perM[e.month] = {}); (m[r.code] || (m[r.code] = [])).push(+cv);
      });
      Object.keys(perM).forEach(function (mo) {
        var codes = Object.keys(perM[mo]).filter(function (c) { return !own(qa, c); }), avgs = codes.map(function (c) { return C.mean(perM[mo][c]); });
        var mineL = perM[mo][stu.code]; if (!mineL || !codes.length) return;
        var mine = C.mean(mineL);
        var board = codes.map(function (c) { return { code: c, v: C.mean(perM[mo][c]), tests: perM[mo][c].length }; }).sort(function (a, b) { return b.v - a.v; });
        realMonth[mo] = { avg: Math.round(mine * 10) / 10, rank: Math.min(codes.length, 1 + avgs.filter(function (v) { return v > mine + 1e-9; }).length), n: codes.length,
          classAvg: Math.round(C.mean(avgs) * 10) / 10, tests: mineL.length,
          top: topFive(board, nameOf, stu.code, function (a, b) { return a.v > b.v + 1e-9; }, function (x) { return { conv: Math.round(x.v * 10) / 10, tests: x.tests }; }) };
      });
    } catch (err2) { realMonth = {}; }
    return {
      name: stu.name, code: stu.code, subj: subjInfo, realMonth: realMonth, courseMonth: curMonth,
      danpul: danpulClasses(env, stu).length > 0 ? practiceSubjects(env, stu) : [],
      monthClosed: monthClosed(env, curMonth),   // 이번 달 수강 기간이 끝남 → 기출 입력 버튼을 감춤
      pracBy: { '개념': danpulClasses(env, stu, ['개념']).length ? practiceSubjects(env, stu, ['개념']) : [], '단풀': danpulClasses(env, stu, ['단풀']).length ? practiceSubjects(env, stu, ['단풀']) : [] },
      classes: cls.filter(function (c) { return mine.indexOf(c.code) >= 0; }).sort(function (a, b) {
        return (stu.classes.indexOf(a.code) < 0) - (stu.classes.indexOf(b.code) < 0); // 지금 듣는 반 먼저
      }).map(function (c) {
        var current = stu.classes.indexOf(c.code) >= 0;
        var tests = (exByCls[c.code] || []).slice().sort(examSort).map(function (e) {
          var me = null, all = [], convs = [];
          (byExam[e.id] || []).forEach(function (r) { if (r.code === stu.code) me = r; });
          groupOf(e).forEach(function (r) {
            if (!(e.total && r.score > e.total)) all.push(r.score);   // 입력 오타(문항 수보다 큰 점수)는 반 평균에서 뺌
            var cv = convOf(env, r); if (cv !== null) convs.push(cv);
          });
          // 등수: 같은 시험(그 반·그 달)에서 나보다 점수가 높은 사람 수 + 1 (같은 점수는 같은 등수). 다른 학생 이름·점수는 안 보냄
          var rank = me && all.length && !(e.total && me.score > e.total) ? Math.min(all.length, 1 + all.filter(function (x) { return x > me.score; }).length) : null;
          // at = 내 성적을 입력한 날 (2026-12-01 선생님: 화면 날짜는 시험 등록일이 아니라 성적 입력일). 옮겨 온 옛 성적처럼 입력일이 없으면 빈 값
          var t = { id: e.id, month: e.month, kind: e.kind, label: e.label, date: e.date, at: me ? takenDay(env, e.month, me.at) : '', total: e.total,
            score: me ? me.score : null, avg: C.mean(all), n: all.length, rank: rank,
            conv: me ? convOf(env, me) : null, convAvg: C.mean(convs), wrong: me ? me.wrong : [],
            fixed: me ? retryFixed(e.key, me.wrong, me.retry) : [] };   // fixed: 오답 채점에서 다시 맞힌 번호 (정답은 안 보냄)
          var ck = cum[c.kind + '|' + e.label];
          t.cum = ck && me ? { pct: Math.round(ck.s / ck.n * 1000) / 10, n: ck.n } : null;   // 같은 시험 누적 평균 정답률(%)·인원 — 내가 아직 안 본 시험에는 안 보냄(2026-10-26 사용자: 안 본 시험에 퍼센트가 붙음)
          if (rank) {   // 1~5등 (등수에 마우스를 올리면): 가린 이름 · 맞은 개수 · 환산점수. 내가 본 시험만
            var seat = groupOf(e).filter(function (r) { return !(e.total && r.score > e.total); }).map(function (r) { return { code: r.code, score: r.score, conv: convOf(env, r) }; })
              .sort(function (a, b) { return b.score - a.score || (b.conv || 0) - (a.conv || 0); });
            t.top = topFive(seat, nameOf, stu.code, function (a, b) { return a.score > b.score; }, function (x) { return { score: x.score, conv: x.conv }; });
          }
          if (showKey && me && me.answers) t.wrongDetail = C.grade(e.key, me.answers).wrong;   // 답안 기록이 없는(옮겨 온) 성적은 제외
          return t;
        }).filter(function (t) {
          // 지난 달은 본 시험만, 이번 달은 지금 듣는 반의 시험 전부 (반이 달마다 바뀌어도 남의 달 시험이 「미응시」로 쌓이지 않게)
          return t.score !== null || (t.month >= curMonth && current);
        });
        var hws = (hwByCls[c.code] || []).map(function (h) {
          var x = mySub[h.id];
          return { id: h.id, month: h.month, label: h.label, book: h.book, p0: h.p0, p1: h.p1, total: h.total,
            done: !!x, count: x ? x.count : null, checkTotal: h.checkTotal, check: x ? x.check : null, photos: x ? x.photos : 0, checked: x ? x.checked : false,
            due: h.due, late: isLate(h, x), overdue: !x && !!h.due && nowStamp > h.due, closed: monthClosed(env, h.month),
            practice: (c.kind === '단풀' || c.kind === '개념') && /EJU 기출/.test(S(h.label)),   // 개념·단풀반 EJU 기출 숙제: 사진 없이 답안 입력 (개념반도 2026-12-17)
            auto: !!h.auto, choices: h.auto && own(BOOK_CHOICES, h.label) ? BOOK_CHOICES[h.label] : null, wrong: h.auto && x ? x.wrong : [] };   // 교재 숙제: 답안 입력 → 자동 채점
        }).filter(function (w) { return w.done || (w.month >= curMonth && current); });
        // subj: 홈 머리의 반 칩에 시간 대신 적는 이 달 과목 (2027-01-01 선생님). 실전·특강은 없음
        var subj = c.kind === '개념' || c.kind === '단풀' ? subjShow(subjInClass(env, c.code, curMonth)) : '';
        return { code: c.code, name: c.name, kind: c.kind, time: c.time, subj: subj, current: current, tests: tests, hw: hws };
      })
    };
  }

  /* 한 번호 = 브라우저 3개까지 (2026-12-15 선생님, 그 전에는 1개): 설정 ONE_DEVICE=Y 이면 먼저 들어온 브라우저(기기 ID) BIND_MAX 개에 번호를 묶고, 그다음 브라우저에서는 로그인을 막음.
   * 묶음은 캐시 「bind:번호」(첫 브라우저)와 「bind+:번호」(나머지, 쉼표로 구분), 400일. 첫 칸의 꼴을 그대로 둔 것은 1개만 보던 옛 서버 코드와 같은 DB 를 써도 안 막히게.
   * 기기를 바꾼 학생은 선생님 화면 「학생별」의 「기기 연결 풀기」(unbindDevice)로 모두 풀면 다음에 들어온 브라우저부터 다시 묶임.
   * 개발 전용 번호(DEV_ONLY — QA 계정)는 묶지 않음. 기기 ID 가 없으면(저장소를 못 쓰는 브라우저) 묶지 않고, 이미 묶인 번호면 막음
   * 계속 풀어 둘 번호는 설정 ONE_DEVICE_SKIP (쉼표로 구분, 2026-12-13)
   * 오래된 칸 자동 교체 (2026-12-26 선생님): 같은 폰이라도 저장 공간이 지워지면(아이폰 사파리 7일 등) 기기 ID 가 새로 생겨 잠김 → 3칸이 다 찼을 때
   * 가장 오래 안 쓴 칸이 BIND_IDLE(7일) 넘게 안 쓰였으면 새 브라우저로 바꿈. 마지막 사용 시각은 캐시 「bind@:번호」(ID:시각, 쉼표로 구분)에 1시간에 한 번만 적음.
   * 시각이 없는 칸(이 기능 전에 묶인 것)은 오래된 것으로 봄 */
  var BIND_SEC = 400 * 86400, BIND_MAX = 3, BIND_IDLE = 7 * 86400000;
  function oneDevice(env, stu, dev) {
    if (S(env.props.get('ONE_DEVICE')).trim().toUpperCase() !== 'Y') return '';
    var skip = (S(env.props.get('DEV_ONLY')) + ',' + S(env.props.get('ONE_DEVICE_SKIP'))).toUpperCase().replace(/[^A-Z0-9,]/g, '').split(',');
    if (skip.indexOf(stu.code) >= 0) return '';
    var k = 'bind:' + stu.code, k2 = 'bind+:' + stu.code, k3 = 'bind@:' + stu.code, cur = S(env.cache.get(k)), real = dev && dev !== 'anon' && dev !== 'nostore';
    var list = cur ? [cur].concat(S(env.cache.get(k2)).split(',').filter(Boolean)) : [], id = S(dev).replace(/[,:]/g, ''), now = env.now().getTime(), used = {};
    S(env.cache.get(k3)).split(',').forEach(function (x) { var a = x.split(':'); if (a[0]) used[a[0]] = Number(a[1]) || 0; });
    function save() {   // 묶인 칸만 남겨 저장
      env.cache.put(k, list[0], BIND_SEC);
      if (list.length > 1) env.cache.put(k2, list.slice(1).join(','), BIND_SEC); else env.cache.remove(k2);
      env.cache.put(k3, list.filter(function (d) { return used[d]; }).map(function (d) { return d + ':' + used[d]; }).join(','), BIND_SEC);
    }
    if (list.indexOf(id) >= 0) { if (!used[id] || now - used[id] > 3600000) { used[id] = now; save(); } return ''; }
    if (!real) return cur ? '이 브라우저에서는 들어올 수 없어요. 시크릿(비공개) 창이 아닌 일반 창으로 열어 주세요.' : '';
    if (list.length < BIND_MAX) list.push(id);
    else {
      var old = 0;
      for (var n = 1; n < list.length; n++) if ((used[list[n]] || 0) < (used[list[old]] || 0)) old = n;
      if (now - (used[list[old]] || 0) < BIND_IDLE) return '이 번호는 이미 다른 브라우저 ' + BIND_MAX + '개에서 쓰고 있어요. 쓰던 브라우저로 들어오거나 선생님께 말해 주세요.';
      list[old] = id;
    }
    used[id] = now; save(); return '';
  }
  function unbindDevice(env, p) {
    var code = C.normCode(p.code), stu = findStudent(env, code);
    if (!stu) return fail('학생을 찾지 못했어요.');
    env.cache.remove('bind:' + code); env.cache.remove('bind+:' + code); env.cache.remove('bind@:' + code);
    return ok({ code: code });
  }
  function login(env, p) {
    var dev = S(p.dev).slice(0, 40) || 'anon';
    var locked = lockCheck(env, 's:' + dev);
    if (locked) return fail(locked);
    var code = C.normCode(p.code), prob = C.codeProblem(code);
    if (prob === 'short' || prob === 'format') return fail('영문 2자 + 숫자 6자리를 모두 넣어 주세요. (예: AB123456, I와 O는 쓰지 않아요)');
    if (prob === 'check') { var l2 = lockFail(env, 's:' + dev); return fail(l2 ? '번호를 다시 확인해 주세요. (남은 기회 ' + l2 + '번)' : '5번 틀렸어요. 1분 뒤에 다시 해 주세요.'); }
    var stu = findStudent(env, code);
    if (stu && stu.guest && stu.expired) return fail('임시 코드 기한(' + GUEST_HOURS + '시간)이 지났어요. 현채원T 카카오톡으로 새 임시 코드를 받아 주세요.');
    if (!stu || !stu.active) {
      var left = lockFail(env, 's:' + dev);
      return fail(left ? '없는 번호예요. 선생님께 받은 번호를 다시 확인해 주세요. (남은 기회 ' + left + '번)' : '5번 틀렸어요. 1분 뒤에 다시 해 주세요.');
    }
    if (env.cache.get('fail:s:' + dev)) env.cache.remove('fail:s:' + dev);
    var bound = oneDevice(env, stu, dev); if (bound) return fail(bound);
    logAccess(env, stu, p);
    // 학생 열쇠: 숙제 제출은 번호 대신 이 열쇠로만 받음 (번호를 넣어 보며 맞히는 길을 막음)
    // 자동 갱신(poll)이 자기 열쇠를 같이 보내면 그 열쇠를 그대로 씀 — 10초마다 캐시에 새 줄이 쌓이지 않게 (2026-11-30)
    var tok = p.poll && S(p.tok) && S(env.cache.get('stu:' + S(p.tok))) === stu.code ? S(p.tok) : '';
    if (!tok) { tok = env.uuid(); env.cache.put('stu:' + tok, stu.code, STU_TTL); }
    var v = studentView(env, stu); v.tok = tok;
    if (stu.guest) { v.guest = true; v.until = stampOf(guestUntil(stu.issued)); }   // 원외생: 화면이 일부만 보여 줌
    v.classToday = hasClassToday(env, stu);   // 홈 「오늘 할 일」에 퇴근 미션을 넣을지 (2026-11-30)
    return ok(v);
  }

  /* ---------- 접속기록 (2026-10-22 사용자) ----------
   * 기록장이 아니라 따로 둔 접속기록 스프레드시트(해마다 파일 하나)에 쌓음. 서버는 로그인 때 캐시에만 적고 10분마다 모아서 붙임(로그인이 느려지지 않게).
   * 구분: 로그인(번호를 넣고 들어옴) / 자동(「기억하기」로 열어 뒤에서 새로 불러옴, 숙제 내다 열쇠가 지나 다시 들어옴). 강사 「학생별」로 본 것은 남기지 않음 */
  var ACCESS_HEAD = ['시각', '번호', '이름', '구분', '기기'];
  function logAccess(env, stu, p) {
    if (!env.logAccess || S(p.poll) === '1') return;   // 10초마다 자동으로 새로 불러오는 것(poll)은 남기지 않음
    var row = { '시각': stamp(env), '번호': stu.code, '이름': stu.name, '구분': S(p.auto) === '1' ? '자동' : '로그인', '기기': S(p.dev).replace(/[^A-Za-z0-9]/g, '').slice(0, 8) };
    try { env.logAccess(row); } catch (e) { /* 기록을 못 해도 로그인은 그대로 */ }
  }
  /** 강사: 학생마다 마지막 접속·최근 30일 중 들어온 날 수·전체 횟수, code 를 주면 그 학생의 최근 기록 100개 */
  function accessLog(env, p) {
    var rows;
    try { rows = env.readLog ? env.readLog() : []; } catch (e) { return fail('접속기록을 읽지 못했어요: ' + (e && e.message || e)); }
    var since = C.dateOf(new Date(env.now().getTime() - 29 * 86400000)), sum = {}, code = C.normCode(p.code || ''), mine = [];
    rows.forEach(function (r) {
      var c = C.normCode(r['번호']), t = S(r['시각']); if (!c || !t) return;
      var o = sum[c] || (sum[c] = { last: '', total: 0, days: {} });
      o.total++; if (t > o.last) o.last = t;
      if (t.slice(0, 10) >= since) o.days[t.slice(0, 10)] = 1;
      if (code && c === code) mine.push({ at: t, kind: S(r['구분']), dev: S(r['기기']) });
    });
    Object.keys(sum).forEach(function (c) { sum[c].days30 = Object.keys(sum[c].days).length; delete sum[c].days; });
    mine.sort(function (a, b) { return b.at.localeCompare(a.at); });
    return ok({ sum: sum, rows: mine.slice(0, 100) });
  }

  /** 숙제 제출하는 학생: 로그인 때 받은 열쇠(tok)로만 찾음. 열쇠가 없거나 지났으면 화면이 다시 로그인하고 한 번 더 보냄 */
  function studentFor(env, p) {
    var code = S(p.tok) ? S(env.cache.get('stu:' + S(p.tok))) : '';
    var stu = code ? findStudent(env, code) : null;
    if (!stu || !stu.active) { var e = new Error('다시 로그인해 주세요.'); e.needLogin = true; throw e; }
    return stu;
  }
  function hwFor(env, stu, id) {
    var h = homework(env).filter(function (x) { return x.id === S(id); })[0];
    if (!h || stu.classes.indexOf(h.cls) < 0) throw new Error('이 숙제를 찾지 못했어요.');
    return h;
  }

  /** 단풀반 「과목 EJU 기출」 숙제는 사진이 아니라 답안을 입력해서 냄 (2026-10-26 사용자: 사진 안 찍음) */
  function isPracticeHw(env, h) {
    if (h.auto) return true;
    var cc = classes(env).filter(function (c) { return c.code === h.cls; })[0];
    return !!cc && (cc.kind === '단풀' || cc.kind === '개념') && /EJU 기출/.test(S(h.label));
  }
  function hwPhoto(env, p) {
    var stu = studentFor(env, p), h = hwFor(env, stu, p.hw);
    if (monthClosed(env, h.month)) return fail(CLOSED_MSG);
    if (isPracticeHw(env, h)) return fail('이 숙제는 사진이 아니라 답안을 직접 입력해서 내요.');
    var b64 = S(p.b64), hash = S(p.hash).toLowerCase();
    if (!b64) return fail('사진이 비어 있어요.');
    if (b64.length > PHOTO_MAX_B64) return fail('사진이 너무 커요 (한 장 3MB까지). 다시 찍어 주세요.');
    if (b64.slice(0, 4) !== '/9j/') return fail('사진 파일만 올릴 수 있어요.');   // JPEG (화면이 항상 JPEG로 줄여 보냄)
    if (!/^[0-9a-f]{64}$/.test(hash)) hash = '';
    var since = stampOf(new Date(env.now().getTime() - DUP_DAYS * 86400000));
    var mineN = 0;
    // 같은 사진 찾기: 같은 숙제에 이미 올린 사진이면 다시 저장하지 않음, 내 다른 숙제 사진이면 거절, 다른 학생 사진과 같으면 받되 선생님 화면에 ⚠
    var dupMsg = '';
    if (hash) {
      var rows = env.store.all('숙제사진'), hwAll = null, stAll = null;
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (S(r['숙제ID']) === h.id && S(r['번호']) === stu.code) mineN++;
        if (S(r['올린시각']) < since || !C.sameHash(hash, r['해시'])) continue;
        var rc = S(r['번호']), rh = S(r['숙제ID']);
        if (rc === stu.code && rh === h.id) return ok({ fileId: S(r['파일ID']), check: null, dup: 'same' });
        hwAll = hwAll || homework(env);
        var oh = hwAll.filter(function (x) { return x.id === rh; })[0], olabel = oh ? oh.label + (oh.month !== h.month ? ' (' + (+oh.month.slice(5)) + '월)' : '') : '다른 숙제';
        if (rc === stu.code) return fail('「' + olabel + '」에 올린 사진과 같아요. 이번 숙제 쪽을 새로 찍어 주세요.');
        if (!dupMsg && C.hashDist(hash, r['해시']) <= C.DUP_BITS_OTHER) {
          stAll = stAll || students(env);
          var os = stAll.filter(function (x) { return x.code === rc; })[0];
          dupMsg = (os ? os.name : rc) + '(' + rc + ')이 「' + olabel + '」에 올린 사진과 같아요';
        }
      }
    }
    if (b64.length > 10 * 1024 * 1024) return fail('사진이 너무 커요. 다시 찍어 주세요.');
    if (!hash) mineN = env.store.all('숙제사진').filter(function (r) { return S(r['숙제ID']) === h.id && S(r['번호']) === stu.code; }).length;
    if (mineN >= PHOTO_MAX_PER_HW) return fail('숙제 하나에 사진은 ' + PHOTO_MAX_PER_HW + '장까지 올릴 수 있어요.');
    var mime = 'image/jpeg';
    // 순서는 서버가 정함 (2026-10-23): 화면이 보낸 순서는 다시 낼 때 1부터 다시 세는 일이 있어 「1·1·2·2…」로 겹쳤음 → 이 숙제에 올린 사진 중 가장 큰 순서 + 1
    var order = env.store.all('숙제사진').reduce(function (m, r) { return S(r['숙제ID']) === h.id && S(r['번호']) === stu.code ? Math.max(m, num(r['순서']) || 0) : m; }, 0) + 1;
    var c = classes(env).filter(function (x) { return x.code === h.cls; })[0];
    var fileId = env.saveImage({
      folders: [(c ? c.name : h.cls), h.month, h.label],
      name: stu.code + '_' + h.id + '_' + ('0' + order).slice(-2) + '.' + mime.split('/')[1].replace('jpeg', 'jpg'),
      mime: mime, b64: b64
    });
    // AI 사진 확인 (서버에 API 키가 있을 때만): 맞는 숙제인지, 이름 칸에 자기 이름을 썼는지. 실패해도 제출은 받음
    var chk = null;
    if (env.checkPhoto) {
      try { chk = env.checkPhoto({ b64: b64, mime: mime, name: S(stu.name).replace(/\(.*\)$/, '').trim(), label: h.label, order: order }); }
      catch (e) { chk = null; }
    }
    var flag = dupMsg ? '확인필요' : chk ? (chk.ok ? 'OK' : '확인필요') : '';
    var note = [dupMsg, chk && !chk.ok ? S(chk.msg) : ''].filter(Boolean).join(' / ');
    env.store.append('숙제사진', { '숙제ID': h.id, '번호': stu.code, '순서': order, '파일ID': fileId, '올린시각': stamp(env),
      '검사': flag, '검사메모': note, '해시': hash });
    // 다른 학생 사진과 같은 것은 학생에게 알리지 않음 (선생님이 보고 판단)
    return ok({ fileId: fileId, check: chk ? { ok: !!chk.ok, msg: S(chk.msg) } : null });
  }

  function hwFinish(env, p) {
    var stu = studentFor(env, p), h = hwFor(env, stu, p.hw);
    if (monthClosed(env, h.month)) return fail(CLOSED_MSG);
    if (isPracticeHw(env, h)) return fail('이 숙제는 사진이 아니라 답안을 직접 입력해서 내요.');
    var count = S(p.count) === '' ? '' : Math.max(0, Math.min(h.total || 9999, Math.round(num(p.count))));
    var photos = env.store.all('숙제사진').filter(function (r) { return S(r['숙제ID']) === h.id && S(r['번호']) === stu.code; }).length;
    if (!photos) return fail('사진을 한 장 이상 올려 주세요.');
    var prev = hwSubs(env).filter(function (x) { return x.hw === h.id && x.code === stu.code; })[0], now = stamp(env);
    if (count === '' && prev && prev.count !== null) count = prev.count;   // 사진만 더 올릴 때는 맞은 개수 그대로
    if (count === '') return fail('맞은 개수를 적어 주세요.');   // 사진과 맞은 개수 둘 다 있어야 제출 (2026-11-30 선생님)
    // 확인 문제 점수(개념반): 처음 낼 때 필수, 낸 적이 있으면 비워 두면 그대로 (2026-12-03 선생님)
    var check = '';
    if (h.checkTotal) check = S(p.check) !== '' ? Math.max(0, Math.min(h.checkTotal, Math.round(num(p.check)))) : (prev && prev.check !== null ? prev.check : '');
    if (h.checkTotal && check === '') return fail('확인 문제 맞은 개수를 적어 주세요.');
    upsert(env, '숙제제출', function (r) { return S(r['숙제ID']) === h.id && S(r['번호']) === stu.code; },
      { '숙제ID': h.id, '번호': stu.code, '맞은개수': count, '확인문제': check, '사진수': photos, '확인': 'N', '대리입력': 'N', '최종제출일': now,
        '처음제출일': prev && !prev.proxy && prev.first ? prev.first : now });
    return ok(studentView(env, stu));
  }

  /* ---------- 강사 ---------- */
  function adminLogin(env, p) {
    var dev = S(p.dev).slice(0, 40) || 'anon';
    var locked = lockCheck(env, 'a:' + dev);
    if (locked) return fail(locked);
    var pw = S(env.props.get('ADMIN_PASSWORD')).trim();
    if (!pw) return fail('관리자 비밀번호가 아직 없어요. 구글 시트 메뉴 「성적노트 → 관리자 비밀번호 설정」에서 정해 주세요.');
    if (S(p.password).trim() !== pw) {   // 휴대폰 자동완성이 붙이는 앞뒤 빈칸은 무시
      var left = lockFail(env, 'a:' + dev);
      return fail(left ? '비밀번호가 달라요. (남은 기회 ' + left + '번)' : '5번 틀렸어요. 1분 뒤에 다시 해 주세요.');
    }
    var token = env.uuid();
    env.cache.put('adm:' + token, adminGen(env), ADMIN_TTL);
    return ok({ token: token, boot: bootstrap(env).data });   // 로그인과 첫 불러오기를 한 번에 (왕복 한 번 줄임)
  }
  /** 비밀번호를 바꾸면 ADMIN_GEN 이 바뀌어, 그 전에 받은 로그인은 더 쓸 수 없음 */
  function adminGen(env) { return S(env.props.get('ADMIN_GEN')) || '1'; }
  function isAdmin(env, token) { return !!token && env.cache.get('adm:' + S(token)) === adminGen(env); }

  function bootstrap(env) {
    var hw = homework(env), byId = {};
    hw.forEach(function (h) { byId[h.id] = h; });
    var subs = hwSubs(env);
    subs.forEach(function (s) { s.late = isLate(byId[s.hw], s); });
    return ok({ qa: Object.keys(qaCodes(env)), classes: classes(env), students: students(env), exams: exams(env), results: results(env),
      homework: hw, hwSubs: subs, photoWarns: photoWarns(env), evals: evals(env), papers: papers(env), units: unitNames(env), plans: planBank(env), cal: calendar(env), today: C.dateOf(env.now()), now: stamp(env),
      warnings: warnings(env) });
  }

  /** 강사 화면 맨 위 경고: 달력에 없는 달, 수업 요일을 모르는 반, 시트에 없는 칸 */
  function warnings(env) {
    var out = [], cal = calendar(env), cur = C.monthOf(env.now());
    if (cal._missing) out.push('기록장에 「달력」 탭이 없어요. 숙제 마감을 달력상 1일~말일로 계산하고 있어요. 「달력」 탭(월·개강·종강·휴강·메모)을 만들어 주세요.');
    else {
      var need = [cur, C.nextMonth(cur)];
      homework(env).forEach(function (h) { if (h.month >= cur && need.indexOf(h.month) < 0) need.push(h.month); });
      var miss = need.filter(function (m) { return !cal[m]; }).sort();
      if (miss.length) out.push('「달력」 탭에 ' + miss.map(function (m) { return (+m.slice(0, 4)) + '년 ' + (+m.slice(5)) + '월'; }).join(', ') + '이 없어요. 학원 계획표의 개강·종강·휴강을 넣어 주세요. (없으면 숙제 마감을 1일~말일로 계산)');
    }
    classes(env).forEach(function (c) {
      if (c.active && !C.classDays(c.time).days.length) out.push('「반」 탭의 ' + c.name + ' 요일시간(「' + c.time + '」)에서 수업 요일을 못 읽었어요. 「화목 20:20」처럼 적어 주세요. (숙제 마감 계산에 씀)');
    });
    if (env.store.head) Object.keys(TABLES).forEach(function (t) {
      var head; try { head = env.store.head(t); } catch (e) { return; }
      if (!head) return;
      var lack = TABLES[t].filter(function (h) { return head.indexOf(h) < 0; });
      if (lack.length) out.push('「' + t + '」 탭 첫 줄에 ' + lack.map(function (h) { return '「' + h + '」'; }).join('') + ' 칸이 없어요. 이 칸에 저장할 내용이 빠져요. 첫 줄 오른쪽 끝에 칸 이름을 적어 주세요.');
    });
    return out;
  }

  /** 3개월 지난 숙제 사진 지우기 (Code.gs 의 매일 트리거가 부름). trash(fileId) 는 드라이브 휴지통으로 옮김. 한 번에 max 장까지 */
  function cleanupPhotos(env, trash, max) {
    loadCore(); M = {};
    var before = stampOf(new Date(env.now().getTime() - PHOTO_KEEP_DAYS * 86400000)), done = 0, failed = 0;
    var old = env.store.all('숙제사진').filter(function (r) { return S(r['파일ID']) && S(r['올린시각']) && S(r['올린시각']) < before; }).slice(0, max || 200);
    old.forEach(function (r) {
      var id = S(r['파일ID']);
      try { trash(id); } catch (e) { failed++; }
      env.store.update('숙제사진', function (x) { return S(x['파일ID']) === id; },
        { '파일ID': '', '검사메모': (S(r['검사메모']) ? S(r['검사메모']) + ' · ' : '') + '3개월 지나 지움 (' + C.dateOf(env.now()) + ')' });
      done++;
    });
    return { removed: done, failed: failed, left: Math.max(0, env.store.all('숙제사진').filter(function (r) { return S(r['파일ID']) && S(r['올린시각']) < before; }).length) };
  }

  /** 숙제 마감 직접 정하기 (빈 값이면 자동 계산으로 되돌림) */
  function setHwDue(env, p) {
    var id = S(p.hw), due = S(p.due).trim() ? normDue(p.due) : '';
    if (S(p.due).trim() && !due) return fail('마감을 「2026-10-24 15:00」처럼 적어 주세요.');
    var n = env.store.update('숙제', function (r) { return S(r['숙제ID']) === id; }, { '마감': due });
    if (!n) return fail('숙제를 찾지 못했어요.');
    return ok(homework(env).filter(function (x) { return x.id === id; })[0]);
  }

  /** 단풀반 「EJU 기출」은 숙제이기도 함 (2026-10-25): 그 반·그 달 숙제가 없으면 등록하고, 결과가 들어오면 낸 것으로 기록 (맞은 개수 = 점수).
   *  학생이 직접 넣든(byTeacher=false) 선생님이 「답안 입력」으로 넣든(true) 같다. 학생이 낸 기록이 있으면 처음 낸 시각은 그대로. */
  /** 개념·단풀반 「EJU 기출」 시험에 맞는 숙제 줄을 보장하고 그 ID (해당 없으면 ''). 시험을 등록할 때도 불러서 낸 학생이 없어도 강사 「숙제」 탭에 보이게 (2026-12-17) */
  function practiceHwId(env, ex) {
    var cc = classes(env).filter(function (c) { return c.code === ex.cls; })[0];
    if (!cc || (cc.kind !== '단풀' && cc.kind !== '개념') || !/EJU 기출/.test(S(ex.label))) return '';
    var hw = homework(env).filter(function (h) { return h.cls === ex.cls && h.month === ex.month && h.label === ex.label; })[0], hid;
    if (hw) return hw.id;
    hid = newId(env, 'H');
    env.store.append('숙제', { '숙제ID': hid, '반코드': ex.cls, '월': ex.month, '이름': ex.label, '교재': '', '시작쪽': '', '끝쪽': '', '문항수': ex.total, '등록일': stamp(env) });
    M = {};
    return hid;
  }
  function practiceHw(env, ex, code, score, byTeacher) {
    var hid = practiceHwId(env, ex);
    if (!hid) return;
    var prev = hwSubs(env).filter(function (x) { return x.hw === hid && x.code === code; })[0], now = stamp(env);
    var mineSub = prev && !prev.proxy;   // 학생이 직접 낸 기록
    upsert(env, '숙제제출', function (r) { return S(r['숙제ID']) === hid && S(r['번호']) === code; },
      { '숙제ID': hid, '번호': code, '맞은개수': score, '사진수': prev ? prev.photos : 0, '확인': byTeacher ? 'Y' : (prev && prev.checked ? 'Y' : 'N'),
        '대리입력': byTeacher && !mineSub ? 'Y' : 'N', '최종제출일': now, '처음제출일': mineSub && prev.first ? prev.first : (byTeacher ? '' : now) });
  }

  function saveResult(env, p) {
    var e = exams(env).filter(function (x) { return x.id === S(p.exam); })[0];
    if (!e) return fail('시험을 찾지 못했어요.');
    var stu = findStudent(env, C.normCode(p.code));
    if (!stu) return fail('학생을 찾지 못했어요.');
    var raw = C.cleanAnswers(p.answers, e.total);
    if (!raw) return fail('답안을 입력해 주세요.');
    var ans = C.padAnswers(raw, e.total), g = C.grade(e.key, ans);
    var row = { '시험ID': e.id, '번호': stu.code, '답안': ans, '맞은개수': g.score,
      '틀린번호': g.wrong.map(function (w) { return w.n; }).join(','), '입력일': stamp(env) };
    var old = results(env).filter(function (x) { return x.exam === e.id && x.code === stu.code; })[0];
    if (old && old.retry && old.answers !== ans) row['오답답안'] = '';   // 답안이 바뀌면 틀린 문항이 달라지니 지난 오답 채점은 지움
    upsert(env, '시험결과', function (r) { return S(r['시험ID']) === e.id && S(r['번호']) === stu.code; }, row);
    practiceHw(env, e, stu.code, g.score, true);
    return ok({ exam: e.id, code: stu.code, answers: ans, score: g.score, wrong: g.wrong.map(function (w) { return w.n; }), conv: null, at: row['입력일'] });
  }

  /** 오답 채점 (2026-10-27 사용자, 개발판): 소테스트를 채점한 뒤 학생이 종이로 틀린 문항을 다시 풀어 오면, 강사가 그 답을 틀린 문항 순서대로 이어서 입력. 아직 틀린 문항이 남으면 다음 차례에는 그 문항만 입력(여러 번).
   *  원점수·평균은 그대로, 「오답답안」 칸에만 저장. 처음 틀린 문항 중 다시 맞힌 번호가 학생 화면에서 ✓ 가 됨. */
  function saveRetry(env, p) {
    var e = exams(env).filter(function (x) { return x.id === S(p.exam); })[0];
    if (!e) return fail('시험을 찾지 못했어요.');
    var stu = findStudent(env, C.normCode(p.code));
    if (!stu) return fail('학생을 찾지 못했어요.');
    var r = results(env).filter(function (x) { return x.exam === e.id && x.code === stu.code; })[0];
    if (!r || !r.answers) return fail('먼저 이 시험 답안을 입력해 주세요.');
    var wrong = C.grade(e.key, r.answers).wrong;
    if (!wrong.length) return fail('틀린 문항이 없어요.');
    // 여러 번 (2026-10-29 사용자): 이미 다시 맞힌 문항은 두고, 아직 틀린 문항만 순서대로 받음
    var left = wrong.filter(function (w) { return !(r.retry && r.retry.charAt(w.n - 1) === w.key); });
    if (!left.length) return fail('틀린 문항을 전부 고쳤어요.');
    var raw = C.cleanAnswers(p.answers, left.length);
    if (!raw) return fail('다시 쓴 답을 입력해 주세요.');
    var retry = (r.retry ? r.retry : C.padAnswers('', e.total)).split('');
    left.forEach(function (w, i) { retry[w.n - 1] = raw.charAt(i) || '0'; });
    retry = retry.join('');
    env.store.update('시험결과', function (x) { return S(x['시험ID']) === e.id && S(x['번호']) === stu.code; }, { '오답답안': retry });
    return ok({ exam: e.id, code: stu.code, retry: retry, fixed: retryFixed(e.key, r.wrong, retry) });
  }
  /** 처음 틀린 문항(wrong 번호들) 중 오답답안이 정답과 같은 번호들 */
  function retryFixed(key, wrong, retry) {
    if (!retry) return [];
    return wrong.filter(function (n) { return retry.charAt(n - 1) === S(key).charAt(n - 1); });
  }

  function deleteResult(env, p) {
    var n = env.store.remove('시험결과', function (r) { return S(r['시험ID']) === S(p.exam) && S(r['번호']) === S(p.code); });
    return ok({ removed: n });
  }

  function newId(env, prefix) { return prefix + env.now().getTime().toString(36).toUpperCase() + (env.rand32() % 1296).toString(36).toUpperCase(); }

  function addExam(env, p) {
    var total = Math.round(num(p.total)), key = C.cleanKey(p.key);
    if (!S(p.label).trim()) return fail('시험 이름을 적어 주세요.');
    if (!classes(env).some(function (c) { return c.code === S(p.cls); })) return fail('반을 골라 주세요.');
    if (total < 1 || total > 80) return fail('문항 수를 확인해 주세요.');
    if (key.length !== total) return fail('정답 개수가 문항 수와 달라요. (' + key.length + '/' + total + ')');
    var e = { '시험ID': newId(env, 'E'), '반코드': S(p.cls), '월': S(p.month) || C.monthOf(env.now()), '종류': S(p.kind) || '소테스트',
      '이름': S(p.label).trim(), '문항수': total, '정답': key, '시험일': S(p.date) || C.dateOf(env.now()), '등록일': stamp(env) };
    env.store.append('시험', e);
    practiceHwId(env, { cls: e['반코드'], month: e['월'], label: e['이름'], total: total });   // 개념·단풀 EJU 기출은 숙제 줄도 같이
    return ok(exams(env).filter(function (x) { return x.id === e['시험ID']; })[0]);
  }

  function updateExamKey(env, p) {
    var e = exams(env).filter(function (x) { return x.id === S(p.exam); })[0];
    if (!e) return fail('시험을 찾지 못했어요.');
    var key = C.cleanKey(p.key);
    if (key.length !== e.total) return fail('정답 개수가 문항 수와 달라요.');
    env.store.update('시험', function (r) { return S(r['시험ID']) === e.id; }, { '정답': key });
    // 정답을 고치면 이미 입력한 결과를 다시 채점
    results(env).filter(function (r) { return r.exam === e.id; }).forEach(function (r) {
      var g = C.grade(key, r.answers);
      env.store.update('시험결과', function (x) { return S(x['시험ID']) === e.id && S(x['번호']) === r.code; },
        { '맞은개수': g.score, '틀린번호': g.wrong.map(function (w) { return w.n; }).join(',') });
    });
    return bootstrap(env);
  }

  /** 실전 시험 문항 과목 (2026-11-12 사용자 「문항 과목 고르기」): 시험 하나를 골라 문항마다 정·경·현·지·역 한 글자를 정함.
   *  저장 자리는 「시험지」 탭 「문항과목」 — 이름(labelKey)·문항 수가 같은 시험지 줄을 모두 고치고, 없으면 시험에서 시험지 줄을 새로 만듦(출처 「강사 화면」).
   *  같은 이름의 다른 달 시험에도 그대로 적용됨(과목별 정답률·문항 분석이 시험지를 이름으로 찾음). 빈 값이면 지움. */
  function setExamSubjs(env, p) {
    var e = exams(env).filter(function (x) { return x.id === S(p.exam); })[0];
    if (!e) return fail('시험을 찾지 못했어요.');
    var sj = S(p.subjs).replace(/\s+/g, '');
    if (/[^정경현지역]/.test(sj)) return fail('과목은 정·경·현·지·역 한 글자씩만 적어요.');
    if (sj && sj.length !== e.total) return fail('과목 수가 문항 수와 달라요. (' + sj.length + '/' + e.total + ')');
    var lk = labelKey(e.label), hit = papers(env).filter(function (x) { return labelKey(x.label) === lk && x.total === e.total; });
    if (hit.length) {
      hit.forEach(function (x) { env.store.update('시험지', function (r) { return S(r['시험지ID']) === x.id; }, { '문항과목': sj }); });
    } else if (sj) {
      var kind = ''; classes(env).forEach(function (c) { if (c.code === e.cls) kind = c.kind; });
      env.store.append('시험지', { '시험지ID': newId(env, 'P'), '반종류': kind, '과목': '', '종류': e.kind, '회차': '', '이름': e.label,
        '문항수': e.total, '정답': e.key, '출처': '강사 화면', '문항과목': sj, '문항단원': '' });
    }
    return bootstrap(env);
  }

  /** 시험 문항 단원 (2026-12-30): 시험 하나를 골라 문항마다 단원 번호(ECO-003 꼴)를 쉼표로 이어 적음. 모르는 문항은 비워 둠(쉼표만).
   *  저장 자리는 「시험지」 탭 「문항단원」 — 문항 과목과 같게 이름(labelKey)·문항 수가 같은 시험지 줄을 모두 고치고, 없으면 새 줄. 빈 값이면 지움. */
  function setExamUnits(env, p) {
    var e = exams(env).filter(function (x) { return x.id === S(p.exam); })[0];
    if (!e) return fail('시험을 찾지 못했어요.');
    // 쉼표로 적었으면 쉼표 사이 빈칸(모르는 문항)을 살리고, 쉼표가 없으면 띄어쓰기·줄바꿈으로 나눔
    var txt = S(p.units).toUpperCase().replace(/[，、]/g, ',').trim(), u = '';
    if (txt.replace(/[\s,]/g, '')) {
      var a = txt.indexOf(',') >= 0 ? txt.replace(/\s+/g, '').split(',') : txt.split(/\s+/);
      var bad = a.filter(function (x) { return x && !UNIT_RE.test(x); });
      if (bad.length) return fail('단원 번호 꼴이 아니에요: ' + bad.slice(0, 3).join(', ') + ' (ECO-003 처럼 적어요)');
      if (a.length !== e.total) return fail('단원 수가 문항 수와 달라요. (' + a.length + '/' + e.total + ')');
      u = a.join(',');
    }
    var kind = ''; classes(env).forEach(function (c) { if (c.code === e.cls) kind = c.kind; });
    var lk = labelKey(e.label), all = papers(env), own = paperFor(all, e, kind);
    var hit = own ? all.filter(function (x) { return labelKey(x.label) === lk && x.total === e.total && x.ban === own.ban; }) : [];
    if (hit.length) {
      hit.forEach(function (x) { env.store.update('시험지', function (r) { return S(r['시험지ID']) === x.id; }, { '문항단원': u }); });
    } else if (u) {
      env.store.append('시험지', { '시험지ID': newId(env, 'P'), '반종류': kind, '과목': '', '종류': e.kind, '회차': '', '이름': e.label,
        '문항수': e.total, '정답': e.key, '출처': '강사 화면', '문항과목': '', '문항단원': u });
    }
    return bootstrap(env);
  }

  function deleteExam(env, p) {
    var id = S(p.exam);
    if (results(env).some(function (r) { return r.exam === id; })) return fail('입력된 결과가 있는 시험은 지울 수 없어요.');
    env.store.remove('시험', function (r) { return S(r['시험ID']) === id; });
    return ok({ removed: id });
  }

  function addHomework(env, p) {
    if (!S(p.label).trim()) return fail('숙제 이름을 적어 주세요.');
    if (!classes(env).some(function (c) { return c.code === S(p.cls); })) return fail('반을 골라 주세요.');
    var p0 = num(p.p0), p1 = num(p.p1) || num(p.p0), total = num(p.total);
    if ((p0 || num(p.p1)) && (!p0 || p1 < p0)) return fail('쪽 범위를 확인해 주세요. (쓰지 않아도 돼요)');
    var h = { '숙제ID': newId(env, 'H'), '반코드': S(p.cls), '월': S(p.month) || C.monthOf(env.now()), '이름': S(p.label).trim(),
      '교재': S(p.book).trim(), '시작쪽': p0 || '', '끝쪽': p0 ? p1 : '', '문항수': total || '', '등록일': stamp(env) };
    env.store.append('숙제', h);
    return ok(homework(env).filter(function (x) { return x.id === h['숙제ID']; })[0]);
  }

  /** 그 달 과목만 고르면 시험·숙제를 한꺼번에 등록 (2026-12-24 선생님): 소테스트·월말·EJU 기출(숙제 줄도 같이), 개념반은 일문일답 숙제까지. 이미 있는 것은 두고 빠진 것만.
   *  다른 과목이 이미 등록돼 있으면 swap 일 때만, 그것도 낸 기록이 하나도 없을 때만 지우고 바꿈 */
  function setMonthSubj(env, p) {
    var c = classes(env).filter(function (x) { return x.code === S(p.cls); })[0], ym = S(p.month), subj = subjNorm(p.subj);
    if (!c || (c.kind !== '개념' && c.kind !== '단풀')) return fail('반을 골라 주세요.');
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) return fail('달을 골라 주세요.');
    var set = papers(env).filter(function (x) { return x.ban === c.kind && subjNorm(x.subj) === subj &&
      (((x.kind === '소테스트' || x.kind === '월말테스트') && x.key.length === x.total) || (c.kind === '개념' && x.kind === '일문일답')); })
      .sort(function (a, b) { return (a.round || 99) - (b.round || 99) || a.id.localeCompare(b.id); });
    if (!subj || !set.length) return fail('이 과목은 등록할 시험지가 없어요.');
    function here(x) { return x.cls === c.code && x.month === ym; }
    function subjOfRow(x) { var w = S(x.label).split(' ')[0]; return SUBJ_LIST.indexOf(w) >= 0 ? subjNorm(w) : ''; }
    function other(x) { var s = subjOfRow(x); return here(x) && s && s !== subj; }
    var oe = exams(env).filter(other), oh = homework(env).filter(other), gone = {};
    if (oe.length || oh.length) {
      if (!p.swap) return fail('이미 ' + subjShow(subjOfRow(oe[0] || oh[0])) + '이 등록돼 있어요.');
      oe.concat(oh).forEach(function (x) { gone[x.id] = 1; });
      if (results(env).some(function (r) { return gone[r.exam]; }) || hwSubs(env).some(function (s) { return gone[s.hw]; }) ||
        env.store.all('숙제사진').some(function (r) { return gone[S(r['숙제ID'])]; })) return fail('학생이 낸 기록이 있어서 과목을 바꿀 수 없어요.');
      if (oe.length) env.store.remove('시험', function (r) { return !!gone[S(r['시험ID'])]; });
      if (oh.length) env.store.remove('숙제', function (r) { return !!gone[S(r['숙제ID'])]; });
      M = {};
    }
    var used = {}, added = 0;
    exams(env).concat(homework(env)).forEach(function (x) { used[x.id] = 1; });
    function id(prefix) { var v = newId(env, prefix); while (used[v]) v = newId(env, prefix); used[v] = 1; return v; }   // 한꺼번에 여러 줄이라 같은 시각의 ID 가 겹치지 않게
    function flat(a) { return S(a).replace(/현대사회/g, '현사').replace(/^세계사/, '역사').replace(/\s+/g, ''); }
    var he = exams(env).filter(here), hh = homework(env).filter(here);
    function has(list, x) { return list.some(function (y) { return flat(y.label) === flat(x.label); }); }
    set.forEach(function (x) {
      var isHw = x.kind === '일문일답';
      if ((isHw || /EJU 기출/.test(x.label)) && !has(hh, x)) {   // EJU 기출은 시험이면서 숙제 (practiceHwId 와 같은 줄)
        env.store.append('숙제', { '숙제ID': id('H'), '반코드': c.code, '월': ym, '이름': x.label, '교재': '', '시작쪽': '', '끝쪽': '', '문항수': x.total, '등록일': stamp(env) });
        added++;
      }
      if (!isHw && !has(he, x)) {
        env.store.append('시험', { '시험ID': id('E'), '반코드': c.code, '월': ym, '종류': x.kind, '이름': x.label, '문항수': x.total, '정답': x.key, '시험일': C.dateOf(env.now()), '등록일': stamp(env) });
        added++;
      }
    });
    M = {};
    var r = bootstrap(env); r.added = added; return r;
  }

  function deleteHomework(env, p) {
    var id = S(p.hw);
    if (hwSubs(env).some(function (s) { return s.hw === id; })) return fail('제출이 있는 숙제는 지울 수 없어요.');
    env.store.remove('숙제', function (r) { return S(r['숙제ID']) === id; });
    return ok({ removed: id });
  }

  function setChecked(env, p) {
    var n = env.store.update('숙제제출', function (r) { return S(r['숙제ID']) === S(p.hw) && S(r['번호']) === S(p.code); }, { '확인': p.checked ? 'Y' : 'N' });
    return n ? ok({ hw: S(p.hw), code: S(p.code), checked: !!p.checked }) : fail('제출 기록이 없어요.');
  }

  function proxyHw(env, p) {
    var h = homework(env).filter(function (x) { return x.id === S(p.hw); })[0];
    if (!h) return fail('숙제를 찾지 못했어요.');
    upsert(env, '숙제제출', function (r) { return S(r['숙제ID']) === h.id && S(r['번호']) === S(p.code); },
      { '숙제ID': h.id, '번호': S(p.code), '맞은개수': S(p.count) === '' ? '' : num(p.count), '사진수': 0, '확인': 'Y', '대리입력': 'Y', '최종제출일': stamp(env) });
    var sub = hwSubs(env).filter(function (s) { return s.hw === h.id && s.code === S(p.code); })[0];
    sub.late = false;
    return ok(sub);
  }

  function hwPhotos(env, p) {
    return ok(env.store.all('숙제사진').filter(function (r) { return S(r['숙제ID']) === S(p.hw) && S(r['번호']) === S(p.code); })
      .map(function (r, i) { return { order: num(r['순서']), fileId: S(r['파일ID']), gone: !S(r['파일ID']), at: S(r['올린시각']), check: S(r['검사']), note: S(r['검사메모']), i: i }; })
      // 올린 순서대로 1, 2, 3… (예전에 다시 내며 순서가 겹친 기록도 겹치지 않게)
      .sort(function (a, b) { return a.at.localeCompare(b.at) || a.order - b.order || a.i - b.i; })
      .map(function (x, k) { delete x.i; x.order = k + 1; return x; }));
  }

  /** 월초 명단 붙여넣기: 원생명단에서 이름을 찾아 번호를 쓰고, 없는 이름만 새 번호로 원생명단에 추가. 반은 수강 탭에 */
  function importRoster(env, p) {
    var cls = classes(env), parsed = C.parseRoster(p.text, cls), every = students(env), all = every.filter(function (s) { return !s.guest; });   // 원외생 임시 코드는 이름으로 잇지 않음
    var used = {}; every.forEach(function (s) { used[s.code] = 1; });
    var byName = {}, byBase = {};
    all.forEach(function (s) { byName[s.name] = s; var b = C.baseName(s.name); (byBase[b] = byBase[b] || []).push(s); });
    var added = [], updated = [], cleared = [], seen = {}, ambiguous = [], notes = [], pasted = {};
    parsed.rows.forEach(function (r) { pasted[r.name] = true; });
    parsed.rows.forEach(function (r) {
      var same = byName[r.name];
      if (!same) {
        var cand = byBase[C.baseName(r.name)] || [];
        if (cand.length === 1 && C.baseName(cand[0].name) === cand[0].name) {  // 명단에 괄호 없이 한 명뿐일 때만
          var old = cand[0], paren = /\(.*?\)/.test(r.name);
          // 괄호 붙은 새 이름은 퇴원 기록, 같은 명단에 따로 적힌 이름에는 잇지 않고 새 번호 (2026-12-04)
          if (paren && old.status === '퇴원') notes.push({ line: r.name, reason: '이름이 비슷한 퇴원 기록 「' + old.name + '」에는 잇지 않고 새 번호를 만들었어요. 다시 온 같은 학생이면 기록을 합쳐야 하니 알려 주세요' });
          else if (paren && pasted[old.name]) notes.push({ line: r.name, reason: '같은 명단에 「' + old.name + '」도 있어 다른 학생으로 보고 새 번호를 만들었어요' });
          else same = old;
        }
        else if (cand.length) { ambiguous.push({ line: r.name, reason: '원생명단에 비슷한 이름이 있어요: ' + cand.map(function (x) { return x.name; }).join(', ') + ' — 명단과 같은 표기로 다시 넣어 주세요' }); return; }
      }
      var code;
      if (same) { code = same.code; updated.push({ name: same.name, code: code, classes: r.classes }); }
      else {
        code = C.genCode(env.rand32, function (c) { return !!used[c]; });
        used[code] = 1;
        env.store.append('원생', { '일련번호': code, '이름': r.name, '상태': '', '발급일': C.dateOf(env.now()), '메모': '성적노트에서 추가' });
        added.push({ name: r.name, code: code, classes: r.classes });
      }
      seen[code] = 1;
      upsert(env, '수강', function (x) { return C.normCode(x['번호']) === code; }, { '번호': code, '반코드': r.classes.join(','), '수정일': C.dateOf(env.now()) });
    });
    if (p.deactivateMissing && parsed.rows.length) {
      all.forEach(function (s) {
        if (!seen[s.code] && s.classes.length) {
          env.store.update('수강', function (x) { return C.normCode(x['번호']) === s.code; }, { '반코드': '', '수정일': C.dateOf(env.now()) });
          cleared.push({ name: s.name, code: s.code });
        }
      });
    }
    return ok({ added: added, updated: updated, deactivated: cleared, unknown: parsed.unknown.concat(ambiguous, notes), students: students(env) });
  }

  /** 한 학생의 반 바꾸기 (빈 배열이면 이번 달 수강 없음) */
  function setClasses(env, p) {
    var code = C.normCode(p.code);
    if (!students(env).some(function (s) { return s.code === code; })) return fail('원생명단에 없는 번호예요.');
    var valid = classes(env).map(function (c) { return c.code; });
    var list = (p.classes || []).map(S).filter(function (c) { return valid.indexOf(c) >= 0; });
    upsert(env, '수강', function (x) { return C.normCode(x['번호']) === code; }, { '번호': code, '반코드': list.join(','), '수정일': C.dateOf(env.now()) });
    return ok({ code: code, classes: list });
  }

  function saveEval(env, p) {
    upsert(env, '평가', function (r) { return S(r['월']) === S(p.month) && S(r['번호']) === S(p.code); },
      { '월': S(p.month), '번호': S(p.code), '코멘트': S(p.text), '수정일': stamp(env) });
    return ok({ month: S(p.month), code: S(p.code), text: S(p.text) });
  }

  /** 강사 화면 「학생별」: 그 학생이 보는 화면 그대로 (학생 열쇠·로그인 잠금 없이, 퇴원생도) */
  function studentAs(env, p) {
    var stu = findStudent(env, C.normCode(p.code));
    if (!stu) return fail('학생을 찾지 못했어요.');
    var v = studentView(env, stu);
    v.char = { state: charStateOf(charRow(env, stu.code)) };   // 강사 미리보기 제목 옆 몽글이 = 그 학생이 꾸민 캐릭터 (표시를 꺼 둔 학생도 강사에겐 보임)
    return ok(v);
  }

  /** 숙제 사진 한 장을 서버가 읽어 보냄 (2026-10-23) — 브라우저가 구글 드라이브 썸네일을 못 받을 때(구글 로그인 안 됨·다른 구글 계정·쿠키 차단) 강사 화면이 대신 부름.
   *  「숙제사진」 탭에 있는 파일만 (드라이브의 다른 파일은 못 읽게) */
  function photo(env, p) {
    var id = S(p.id);
    if (!id || !env.readImage || !env.store.all('숙제사진').some(function (r) { return S(r['파일ID']) === id; })) return fail('사진을 찾지 못했어요.');
    return ok(env.readImage(id));
  }

  /* ---------- 커리큘럼 (2026-11-24): 학생이 지금 듣는 반마다 월별 수업계획서 ----------
   * 자료는 강사 화면 「강의계획서」와 같은 「계획서」·「계획서머리」·「달력」 표. 반코드 ↔ 계획서 줄 연결도 같은 규칙(docs/assets/plan.js):
   *   실전 = 반종류 「실전」 + 반 「D/E」(반코드 끝 글자), 개념·단풀 = 반종류 + 과목 (과목은 그 달 그 반의 시험·숙제 이름에서 — 강사 화면 subjIn 과 같음).
   *   그 달 그 반의 과목을 모르면 그 달 그 반종류 계획서의 과목이 하나뿐일 때만 그 과목으로 봄.
   * 학생에게 안 보내는 것: 머리말의 「연락처」(강사 연락처/톡ID) — 월·반종류·과목·반은 식별용이라 따로 안 보냄(month·subj 로 줌). */
  var CUR_HEAD = ['강의명', '부제', '강의목표', '담당강사', '강의기간', '강의시간', '강의실', '교재', '질문시간', '질문방법', '평가방법'];
  var SUBJ_LIST = ['경제', '정치', '지리', '현사', '현대사회', '세계사', '역사', '일본사'];
  function subjNorm(x) { x = S(x).trim(); return x === '현대사회' ? '현사' : x === '세계사' ? '역사' : x; }
  function subjShow(x) { x = subjNorm(x); return x === '현사' ? '현대사회' : x; }
  function subjInClass(env, code, month) {
    var hit = '';
    exams(env).concat(homework(env)).some(function (x) {
      if (x.cls !== code || x.month !== month) return false;
      var w = S(x.label).split(' ')[0]; if (SUBJ_LIST.indexOf(w) < 0) return false;
      hit = subjNorm(w); return true;
    });
    return hit;
  }
  function curriculumOf(env, c, bank, cal) {
    var months = {}, ban = c.code.split('-').pop();
    bank.rows.concat(bank.heads).forEach(function (r) { if (r['반종류'] === c.kind) months[r['월']] = 1; });
    var out = [];
    Object.keys(months).sort().reverse().forEach(function (m) {
      var subj = '', pick;
      if (c.kind === '실전') pick = function (r) { return r['반'] === ban; };
      else {
        subj = subjInClass(env, c.code, m);
        if (!subj) {
          var seen = {}; bank.rows.concat(bank.heads).forEach(function (r) { if (r['월'] === m && r['반종류'] === c.kind) seen[subjNorm(r['과목'])] = 1; });
          var ks = Object.keys(seen); if (ks.length === 1) subj = ks[0];
        }
        if (!subj) return;
        pick = function (r) { return subjNorm(r['과목']) === subj; };
      }
      var inM = function (r) { return r['월'] === m && r['반종류'] === c.kind && pick(r); };
      var rows = bank.rows.filter(inM).sort(function (a, b) { return num(a['회차']) - num(b['회차']); });
      var hr = bank.heads.filter(inM)[0] || null;
      if (!rows.length && !hr) return;
      var head = null;
      if (hr) { head = {}; CUR_HEAD.forEach(function (k) { head[k] = hr[k]; }); }
      out.push({ month: m, subj: subjShow(subj), head: head,
        rows: rows.map(function (r) { return { round: r['회차'], date: r['날짜'], content: r['내용'], range: r['범위'], homework: r['과제'] }; }),
        cal: cal[m] ? { start: cal[m].start, end: cal[m].end, off: cal[m].off.slice() } : null });
    });
    return out;
  }
  /* ---------- 출석·완강 (2026-11-30 선생님: 수업 날 퇴근 미션 기록으로 판정, 완강하면 별) ----------
   * 출석 = 그 수업 날짜에 내 퇴근 미션 기록(연습·원외생 제외)이 있음. 사이트에 출석부가 없어서 이 기록을 씀.
   * 수업 날 상태(att): 'yes' 출석 · 'no' 지난 날인데 기록 없음 · 'free' 지난 날인데 그 반 아무도 미션 기록이 없음(미션을 안 한 날 — 결석으로 안 셈) · 없음(아직 안 온 날, 오늘 아직 안 냄)
   * 완강(한 반의 한 달) — 2026-12-01 선생님:
   *   단풀·실전 = 모든 수업 날이 yes/free 이고, 「미션 날」(같은 반 HELD_MIN(3)명 이상 제출)에 한 번 이상 출석. 미션 없는 날은 결석으로 안 셈
   *   개념(퇴근 미션 없음) = 그 달 숙제 · 주차 소테스트 · 월말테스트를 전부 냄(늦게 낸 것·선생님 대리 입력 포함, 「EJU 기출」은 조건 아님)
   *   완강 1번 = 별 CHAR_FULL_STAR 개 (지난 달도 인정) */
  var HELD_MIN = 3;
  var CHAR_FULL_STAR = 20;   // 2026-11-30 선생님: 30 → 20
  function planDate(v, ym) {
    var d = normDate(v); if (d) return d;
    var m = /(\d{1,2})\s*월\s*(\d{1,2})/.exec(S(v)) || /(\d{1,2})\s*\/\s*(\d{1,2})/.exec(S(v));
    return m ? S(ym).slice(0, 4) + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2) : '';
  }
  function isClassRow(r) { return !(/휴강/.test(S(r.content)) && !S(r.range).trim()) && !!(S(r.date).trim() || S(r.content).trim() || S(r.round).trim()); }
  function missionDays(env) {
    return memo('missionDays', function () {
      var by = {}, pairs = env.quizDays ? env.quizDays() : null;
      if (pairs) { pairs.forEach(function (x) { if (x.code && x.d) (by[x.code] || (by[x.code] = {}))[x.d] = 1; }); return by; }   // Postgres: (번호, 날짜) 쌍만 읽음 (2026-12-01)
      quizRows(env).forEach(function (r) {
        var code = C.normCode(r['번호']), cls = S(r['반']).trim(), d = normDate(r['시각']);
        if (!code || !d || cls === '원외생' || cls === '연습' || /^연습 · /.test(S(r['범위'])) || !/\d+\s*\/\s*[1-9]/.test(S(r['첫시도정답']))) return;
        (by[code] || (by[code] = {}))[d] = 1;
      });
      return by;
    });
  }
  function heldDays(env, cc) {   // 날짜 → 그날 미션을 낸 그 반 학생 수. 「미션 날」인지는 isHeld
    return memo('held:' + cc, function () {
      var by = missionDays(env), o = {}, members = 0;
      students(env).forEach(function (s) { if (s.classes.indexOf(cc) < 0) return; members++; if (by[s.code]) Object.keys(by[s.code]).forEach(function (d) { o[d] = (o[d] || 0) + 1; }); });
      return { n: o, min: Math.min(HELD_MIN, Math.max(1, members)) };
    });
  }
  function isHeld(env, cc, d) { var h = heldDays(env, cc); return (h.n[d] || 0) >= h.min; }
  function dayState(env, code, cc, d) {
    var today = C.dateOf(env.now()), mine = missionDays(env)[code] || {};
    if (!d || d > today) return '';
    if (mine[d]) return 'yes';
    if (d === today) return '';
    return isHeld(env, cc, d) ? 'no' : 'free';
  }
  function classMonths(env, cc) {
    return memo('classMonths:' + cc, function () {
      var c = classes(env).filter(function (x) { return x.code === cc; })[0];
      var bank = planBank(env), cal = calendar(env);
      return c ? autoMonths(env, c, curriculumOf(env, c, bank, cal), cal, bank) : [];
    });
  }
  /** 오늘 내 반에 수업이 있는지: 이번 달 수업계획서의 수업 날짜(휴강 뺌). 계획서가 없는 반은 반의 요일(「화목 20:20」)로 */
  function hasClassToday(env, stu) {
    var today = C.dateOf(env.now()), ym = today.slice(0, 7), wd = '일월화수목금토'.charAt(new Date(dayNum(today) * 86400000).getUTCDay());
    return stu.classes.some(function (cc) {
      var c = classes(env).filter(function (x) { return x.code === cc; })[0]; if (!c || !c.active || c.kind === '개념') return false;   // 개념반은 퇴근 미션 없음
      var m = classMonths(env, cc).filter(function (x) { return x.month === ym; })[0];
      var days = m ? m.rows.filter(isClassRow).map(function (r) { return planDate(r.date, ym); }) : [];
      if (days.length) return days.indexOf(today) >= 0;
      return S(c.time).split(/\s+/)[0].indexOf(wd) >= 0;
    });
  }
  function isEju(label) { return /EJU 기출/.test(S(label)); }
  /** 수업계획서가 없는 달은 연간 계획표(달력)와 반의 요일로 회차를 만들고, 내용은 같은 과목의 지난 계획서를 그 달 횟수에 맞춰 채움 (2026-12-23 선생님: 이제 계획서를 따로 안 올림 — Plan.build 와 같은 계산).
   *  2026-11 부터 이번 달까지. 지난 달은 과목을 알 때(실전은 그 달 시험·숙제가 있을 때)만. 쪽수는 옛 교재 것이라 비움 */
  var AUTO_FROM = '2026-11';
  function autoMonths(env, c, months, cal, bank) {
    var cur = courseMonth(env), out = months;
    Object.keys(cal).forEach(function (ym) {
      if (!/^\d{4}-\d{2}$/.test(ym) || ym > cur || (ym < AUTO_FROM && ym !== cur)) return;
      if (months.some(function (m) { return m.month === ym && m.rows.length; })) return;
      var days = C.lessons(ym, C.classDays(c.time).days, cal); if (!days.length) return;
      var subj = c.kind === '실전' ? '' : subjInClass(env, c.code, ym);
      if (ym !== cur && !subj && !(c.kind === '실전' && exams(env).concat(homework(env)).some(function (x) { return x.cls === c.code && x.month === ym; }))) return;
      var txt = [], P = loadPlan();
      if (c.kind === '실전') txt = days.map(function () { return { content: '실전 문제 풀이 및 해설' }; });
      else if (subj && P) {
        var same = bank.rows.filter(function (r) { return r['월'] < ym && subjNorm(r['과목']) === subj; }).map(function (r) { var o = {}; for (var k in r) o[k] = r[k]; o['과목'] = subj; return o; });
        if (same.some(function (r) { return r['반종류'] === c.kind; })) txt = P.lines(same, c.kind, subj, days.length);
      }
      var made = { month: ym, subj: subjShow(subj), head: null, cal: { start: cal[ym].start, end: cal[ym].end, off: cal[ym].off.slice() },
        rows: days.map(function (d, i) { var x = txt[i] || {}; return { round: ('0' + (i + 1)).slice(-2), date: d, content: S(x.content), range: '', homework: S(x.hw) }; }) };
      out = out.filter(function (m) { return m.month !== ym; }).concat(made);
    });
    return out === months ? months : out.sort(function (a, b) { return b.month.localeCompare(a.month); });
  }
  /** 개념반 수업 맵: 지난 회차마다 그 주차의 숙제·소테스트를 냈는지(sub 'yes'|'no'|''), 달마다 안 낸 개수(miss). 주 2회 = 1·2회가 1주차, 4주차에 월말 포함.
   *  숙제는 마감이 지나야, 시험은 반에 점수가 들어온 뒤에야 「안 냄」 */
  function conceptMarks(env, stu, c, months) {
    var today = C.dateOf(env.now()), now = stamp(env), has = {}, graded = {}, sub = {};
    results(env).forEach(function (r) { graded[r.exam] = 1; if (r.code === stu.code) has[r.exam] = 1; });
    hwSubs(env).forEach(function (x) { if (x.code === stu.code) sub[x.hw] = 1; });
    months.forEach(function (m) {
      var week = {}, miss = { hw: 0, test: 0 };
      var put = function (w, st, kind) { (week[w] || (week[w] = [])).push(st); if (st === 'no') miss[kind]++; };
      var weekOf = function (label) { var x = /(\d+)\s*주차/.exec(S(label)); return x ? Math.min(4, +x[1]) : 0; };
      exams(env).forEach(function (e) {
        if (e.cls !== c.code || e.month !== m.month || isEju(e.label)) return;
        var w = e.kind === '월말테스트' ? 4 : e.kind === '소테스트' ? weekOf(e.label) : 0; if (!w) return;
        put(w, has[e.id] ? 'yes' : graded[e.id] ? 'no' : '', 'test');
      });
      homework(env).forEach(function (h) {
        if (h.cls !== c.code || h.month !== m.month || isEju(h.label)) return;
        var w = weekOf(h.label); if (!w) return;
        put(w, sub[h.id] ? 'yes' : h.due && now > h.due ? 'no' : '', 'hw');
      });
      var i = 0;
      m.rows.forEach(function (r) {
        if (!isClassRow(r)) return;
        var list = week[Math.min(4, Math.floor(i++ / 2) + 1)] || [], d = planDate(r.date, m.month);
        if (!d || d >= today) return;
        r.sub = list.indexOf('no') >= 0 ? 'no' : list.length && list.every(function (s) { return s === 'yes'; }) ? 'yes' : '';
      });
      m.miss = miss;
    });
  }
  /** 개념반 완강: 그 달 숙제 · 주차 소테스트 · 월말테스트를 전부 낸 (반, 달). date = 마지막으로 낸 날(없으면 '') */
  function conceptDone(env, stu) {
    return memo('concept:' + stu.code, function () {
      var kind = {}; classes(env).forEach(function (c) { kind[c.code] = c.kind; });
      var res = memo('resByStu', function () { var by = {}; results(env).forEach(function (r) { (by[r.code] || (by[r.code] = {}))[r.exam] = r; }); return by; })[stu.code] || {};
      var subs = memo('subByStu', function () { var by = {}; hwSubs(env).forEach(function (x) { (by[x.code] || (by[x.code] = {}))[x.hw] = x; }); return by; })[stu.code] || {};
      var idx = memo('conceptIdx', function () {
        var o = {}, at = function (cls, m) { var k = cls + '|' + m; return o[k] || (o[k] = { cls: cls, month: m, week: [], fin: [], hw: [] }); };
        exams(env).forEach(function (e) { if (kind[e.cls] !== '개념' || !e.month || isEju(e.label)) return; if (e.kind === '월말테스트') at(e.cls, e.month).fin.push(e.id); else if (e.kind === '소테스트') at(e.cls, e.month).week.push(e.id); });
        homework(env).forEach(function (h) { if (kind[h.cls] !== '개념' || !h.month || isEju(h.label)) return; at(h.cls, h.month).hw.push(h.id); });
        return o;
      });
      var out = [];
      Object.keys(idx).forEach(function (k) {
        var m = idx[k]; if (!m.week.length || !m.fin.length) return;
        var tests = m.week.concat(m.fin);
        if (!tests.every(function (id) { return !!res[id]; }) || !m.hw.every(function (id) { return !!subs[id]; })) return;
        var days = tests.map(function (id) { return normDate(res[id].at); }).concat(m.hw.map(function (id) { return normDate(subs[id].first); })).filter(Boolean).sort();
        out.push({ cls: m.cls, month: m.month, kind: '개념', date: days.length ? days[days.length - 1] : '' });
      });
      return out;
    });
  }
  /** 완강 목록 [{cls, month, kind, date}]. cut 을 주면 cut 전에 끝난 것만 */
  function completions(env, stu, cut) {
    var out = conceptDone(env, stu).filter(function (x) { return !cut || !x.date || x.date < cut; });
    if (!Object.keys(missionDays(env)[stu.code] || {}).length) return out;
    var kind = {}; classes(env).forEach(function (c) { kind[c.code] = c.kind; });
    stu.classes.forEach(function (cc) {
      if (kind[cc] === '개념') return;
      classMonths(env, cc).forEach(function (m) {
        var days = m.rows.filter(isClassRow).map(function (r) { return planDate(r.date, m.month); });
        if (!days.length) return;
        var attended = 0;
        var all = days.every(function (d) { if (cut && !(d && d < cut)) return false; var st = dayState(env, stu.code, cc, d); if (st === 'yes' && isHeld(env, cc, d)) attended++; return st === 'yes' || st === 'free'; });
        if (all && attended) out.push({ cls: cc, month: m.month, kind: kind[cc] || '', date: days.slice().sort()[days.length - 1] });
      });
    });
    return out;
  }
  /** 완강한 (반, 달) 수 */
  function fullMonths(env, stu, cut) { return completions(env, stu, cut).length; }

  /** 학생: 내가 지금 듣는 반(수강 + 반 활성)의 월별 수업계획서. 최근 달이 먼저 */
  function curriculum(env, p) {
    var stu = studentFor(env, p), bank = planBank(env), cal = calendar(env), out = [];
    stu.classes.forEach(function (code) {
      var c = classes(env).filter(function (x) { return x.code === code; })[0];
      if (!c || !c.active) return;
      var months = autoMonths(env, c, curriculumOf(env, c, bank, cal), cal, bank), done = {};
      completions(env, stu).forEach(function (x) { done[x.cls + '|' + x.month] = 1; });
      months.forEach(function (m) {
        m.full = !!done[c.code + '|' + m.month];   // 완강 여부는 서버가 판정(화면은 그대로 보여 줌)
        if (c.kind === '개념') return;   // 개념반은 퇴근 미션(출석)이 없음 — 낸 것 표시는 conceptMarks
        m.rows.forEach(function (r) { if (!isClassRow(r)) return; var st = dayState(env, stu.code, c.code, planDate(r.date, m.month)); if (st) r.att = st; });
      });
      if (c.kind === '개념') conceptMarks(env, stu, c, months);
      out.push({ code: c.code, name: c.name, kind: c.kind, time: c.time, months: months });
    });
    return ok({ classes: out });
  }

  /* ---------- QnA (2026-11-24): 학생이 질문(공개/비공개는 질문마다) → 선생님이 답변 ----------
   * 답변이 달린 공개 질문은 모든 학생이 봄(작성자는 「홍○동」식으로 가림, 번호·이름은 안 보냄).
   * 사진: 질문·답변 각각 최대 3장. 파일 이름에 학생 번호를 넣지 않음(공개 질문 사진의 파일ID 가 다른 학생에게 가므로). 학생은 qnaPhoto 로만 읽음. */
  var QNA_SUBJECTS = ['정치', '경제', '현대사회', '지리', '역사', '기타'];
  var QNA_TITLE_MAX = 80, QNA_BODY_MAX = 2000, QNA_ANSWER_MAX = 3000, QNA_PHOTOS = 3, QNA_RATE = 5, QNA_RATE_SEC = 60, QNA_PUB_MAX = 300;
  function qnaRows(env) {
    return memo('qnaRows', function () {
      var rows; try { rows = env.store.all('질문'); } catch (e) { return []; }
      return rows.filter(function (r) { return S(r['질문ID']); });
    });
  }
  function ids(v) { return S(v).split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function maskName(n) {
    var a = Array.from(C.baseName(n)), L = a.length;
    if (L <= 1) return '○';
    if (L === 2) return a[0] + '○';
    var mid = ''; for (var i = 0; i < L - 2; i++) mid += '○';
    return a[0] + mid + a[L - 1];
  }
  function qOf(r, code, who) {
    var mine = !!code && S(r['번호']) === code;
    return { id: S(r['질문ID']), subject: S(r['과목']) || '기타', title: S(r['제목']), body: S(r['내용']), public: S(r['공개']) === 'Y', at: S(r['작성일']),
      status: S(r['상태']) === '답변' ? '답변' : '대기', answer: S(r['답변']), answerAt: S(r['답변일']), photos: ids(r['사진']), answerPhotos: ids(r['답변사진']),
      mine: mine, who: mine ? '나' : who };
  }
  function qBool(v) { return v === true || v === 1 || /^(y|yes|true|1)$/i.test(S(v).trim()); }
  /** [{b64}] → 검사만 (저장 전). 문제 있으면 오류 문장, 없으면 '' */
  function qPhotoCheck(list, max) {
    if (list === undefined || list === null || list === '') return '';
    if (!Array.isArray(list)) return '사진 목록이 이상해요.';
    if (list.length > max) return '사진은 ' + max + '장까지 올릴 수 있어요.';
    for (var i = 0; i < list.length; i++) {
      var b64 = S(list[i] && typeof list[i] === 'object' ? list[i].b64 : list[i]);
      if (!b64) return '사진이 비어 있어요.';
      if (b64.length > PHOTO_MAX_B64) return '사진이 너무 커요 (한 장 3MB까지). 다시 찍어 주세요.';
      if (b64.slice(0, 4) !== '/9j/') return '사진 파일(JPEG)만 올릴 수 있어요.';
    }
    return '';
  }
  function qPhotoSave(env, qid, kind, list) {   // kind: 'q' 질문 사진 · 'a' 답변 사진
    return (list || []).map(function (x, i) {
      var b64 = S(typeof x === 'object' ? x.b64 : x);
      return env.saveImage({ folders: ['질문', C.monthOf(env.now())], name: 'QNA_' + qid + '_' + kind + env.rand32().toString(36) + '_' + ('0' + (i + 1)).slice(-2) + '.jpg', mime: 'image/jpeg', b64: b64 });
    });
  }
  function qPhotoTrash(env, fileIds) { if (env.trashImage) fileIds.forEach(function (id) { try { env.trashImage(id); } catch (e) { /* 파일이 이미 없으면 그냥 둠 */ } }); }

  function qnaList(env, p) {
    var stu = studentFor(env, p), rows = qnaRows(env), names = {};
    // 같은 시각이면 나중에 올린 것이 먼저 (줄 순서로 — 정렬은 안정 정렬)
    var mine = rows.slice().reverse().filter(function (r) { return S(r['번호']) === stu.code; }).map(function (r) { return qOf(r, stu.code, '나'); })
      .sort(function (a, b) { return b.at.localeCompare(a.at); });
    students(env).forEach(function (s) { names[s.code] = s.name; });
    var pub = rows.slice().reverse().filter(function (r) { return S(r['번호']) !== stu.code && S(r['공개']) === 'Y' && S(r['상태']) === '답변'; })
      .map(function (r) { return qOf(r, stu.code, S(r['번호']) ? maskName(names[S(r['번호'])] || '') : '선생님'); })
      .sort(function (a, b) { return b.answerAt.localeCompare(a.answerAt); }).slice(0, QNA_PUB_MAX);
    return ok({ mine: mine, pub: pub });
  }

  function qnaAsk(env, p) {
    var stu = studentFor(env, p);
    var subject = S(p.subject).trim(), title = S(p.title).trim(), body = S(p.body).trim();
    if (QNA_SUBJECTS.indexOf(subject) < 0) return fail('과목을 골라 주세요.');
    if (!title) return fail('제목을 적어 주세요.');
    if (!body) return fail('질문 내용을 적어 주세요.');
    if (title.length > QNA_TITLE_MAX) return fail('제목은 ' + QNA_TITLE_MAX + '자까지 쓸 수 있어요.');
    if (body.length > QNA_BODY_MAX) return fail('내용은 ' + QNA_BODY_MAX + '자까지 쓸 수 있어요. (지금 ' + body.length + '자)');
    var bad = qPhotoCheck(p.photos, QNA_PHOTOS); if (bad) return fail(bad);
    var rk = 'qna:rate:' + stu.code, n = num(env.cache.get(rk));
    if (n >= QNA_RATE) return fail('질문을 너무 빨리 올리고 있어요. 1분 뒤에 다시 해 주세요.');
    env.cache.put(rk, String(n + 1), QNA_RATE_SEC);
    var id = newId(env, 'Q'), files = qPhotoSave(env, id, 'q', p.photos);
    env.store.append('질문', { '질문ID': id, '번호': stu.code, '과목': subject, '제목': title, '내용': body, '공개': qBool(p.public) ? 'Y' : 'N', '작성일': stamp(env),
      '상태': '대기', '답변': '', '답변일': '', '사진': files.join(','), '답변사진': '' });
    return ok({ id: id });
  }

  /** 사진 파일ID 가 든 질문 줄 찾기 (질문 사진 또는 답변 사진) */
  function qnaRowOfPhoto(env, fileId) {
    return qnaRows(env).filter(function (r) { return ids(r['사진']).indexOf(fileId) >= 0 || ids(r['답변사진']).indexOf(fileId) >= 0; })[0] || null;
  }
  function qnaReadImage(env, fileId) {
    var im = env.readImage ? env.readImage(fileId) : null;
    if (!im || !im.b64) return fail('사진을 찾지 못했어요.');
    return ok({ mime: im.mime || 'image/jpeg', b64: im.b64 });
  }
  function qnaPhoto(env, p) {
    var stu = studentFor(env, p), id = S(p.id), r = id ? qnaRowOfPhoto(env, id) : null;
    // 내 질문의 사진(답변 사진 포함)이거나, 공개 + 답변된 질문의 사진만
    if (!r || !(S(r['번호']) === stu.code || (S(r['공개']) === 'Y' && S(r['상태']) === '답변'))) return fail('사진을 찾지 못했어요.');
    return qnaReadImage(env, id);
  }
  /** 조회수 (2026-12-24): 볼 수 있는 질문인지만 확인 — 기록은 서버(seen.js)가 함. count = 남의 공개·답변 질문일 때만 */
  function qnaView(env, p) {
    var stu = studentFor(env, p), id = S(p.id);
    var r = qnaRows(env).filter(function (x) { return S(x['질문ID']) === id; })[0];
    var other = !!r && S(r['번호']) !== stu.code && S(r['공개']) === 'Y' && S(r['상태']) === '답변';
    return ok({ id: id, code: stu.code, count: other });
  }
  function qnaDelete(env, p) {
    var stu = studentFor(env, p), id = S(p.id);
    var r = qnaRows(env).filter(function (x) { return S(x['질문ID']) === id && S(x['번호']) === stu.code; })[0];
    if (!r) return fail('질문을 찾지 못했어요.');
    if (S(r['상태']) === '답변') return fail('답변이 달린 질문은 지울 수 없어요.');
    env.store.remove('질문', function (x) { return S(x['질문ID']) === id; });
    qPhotoTrash(env, ids(r['사진']).concat(ids(r['답변사진'])));
    return ok({ removed: id });
  }

  /** 강사: 모든 질문 (대기 먼저 · 오래된 순, 답변은 최근 답변 먼저). 번호·실제 이름·지금 듣는 반 이름 포함. status = '대기' | '답변' 로 거름 */
  function qnaAdminOf(env, r, stuBy, clsBy) {
    var code = S(r['번호']), s = stuBy[code], o = qOf(r, '', '');
    o.mine = false; o.who = s ? s.name : '';
    o.code = code; o.name = s ? s.name : (code ? '' : '선생님'); o.classes = s ? s.classes.map(function (c) { return clsBy[c] ? clsBy[c].name : c; }) : [];
    return o;
  }
  function qnaAdminMaps(env) {
    var stuBy = {}, clsBy = {};
    students(env).forEach(function (s) { stuBy[s.code] = s; }); classes(env).forEach(function (c) { clsBy[c.code] = c; });
    return { stuBy: stuBy, clsBy: clsBy };
  }
  function qnaAdminList(env, p) {
    var want = S(p.status).trim(), m = qnaAdminMaps(env);
    var list = qnaRows(env).map(function (r) { return qnaAdminOf(env, r, m.stuBy, m.clsBy); }).filter(function (q) { return !want || q.status === want; });
    list.sort(function (a, b) {   // 같은 시각이면 줄 순서 그대로(안정 정렬): 대기는 먼저 올린 것부터
      if (a.status !== b.status) return a.status === '대기' ? -1 : 1;
      return a.status === '대기' ? a.at.localeCompare(b.at) : b.answerAt.localeCompare(a.answerAt);
    });
    return ok(list);
  }
  /** 강사: 질문과 답을 함께 올림 (2026-12-23 선생님 — 자주 받는 질문을 미리). 번호 '' = 선생님 글, 항상 공개·답변 */
  function qnaPost(env, p) {
    var subject = S(p.subject).trim(), title = S(p.title).trim(), body = S(p.body).trim(), answer = S(p.answer).trim();
    if (QNA_SUBJECTS.indexOf(subject) < 0) return fail('과목을 골라 주세요.');
    if (!title) return fail('제목을 적어 주세요.');
    if (!body) return fail('질문 내용을 적어 주세요.');
    if (!answer) return fail('답변을 적어 주세요.');
    if (title.length > QNA_TITLE_MAX) return fail('제목은 ' + QNA_TITLE_MAX + '자까지 쓸 수 있어요.');
    if (body.length > QNA_BODY_MAX) return fail('내용은 ' + QNA_BODY_MAX + '자까지 쓸 수 있어요.');
    if (answer.length > QNA_ANSWER_MAX) return fail('답변은 ' + QNA_ANSWER_MAX + '자까지 쓸 수 있어요.');
    var bad = qPhotoCheck(p.photos, QNA_PHOTOS); if (bad) return fail(bad);
    var id = newId(env, 'Q'), files = qPhotoSave(env, id, 'q', p.photos), now = stamp(env);
    env.store.append('질문', { '질문ID': id, '번호': '', '과목': subject, '제목': title, '내용': body, '공개': 'Y', '작성일': now,
      '상태': '답변', '답변': answer, '답변일': now, '사진': files.join(','), '답변사진': '' });
    return ok({ id: id });
  }

  /** 답변 저장 (다시 부르면 수정). photos = 새로 올릴 사진, removePhotos = 지울 기존 답변 사진 파일ID, public 을 생략하면 학생이 고른 값 그대로 */
  function qnaAnswer(env, p) {
    var id = S(p.id), r = qnaRows(env).filter(function (x) { return S(x['질문ID']) === id; })[0];
    if (!r) return fail('질문을 찾지 못했어요.');
    var answer = S(p.answer).trim();
    if (!answer) return fail('답변을 적어 주세요.');
    if (answer.length > QNA_ANSWER_MAX) return fail('답변은 ' + QNA_ANSWER_MAX + '자까지 쓸 수 있어요.');
    var old = ids(r['답변사진']), drop = (Array.isArray(p.removePhotos) ? p.removePhotos : []).map(S).filter(function (x) { return old.indexOf(x) >= 0; });
    var keep = old.filter(function (x) { return drop.indexOf(x) < 0; });
    var bad = qPhotoCheck(p.photos, QNA_PHOTOS); if (bad) return fail(bad);
    if (keep.length + (Array.isArray(p.photos) ? p.photos.length : 0) > QNA_PHOTOS) return fail('답변 사진은 ' + QNA_PHOTOS + '장까지 올릴 수 있어요.');
    var added = qPhotoSave(env, id, 'a', p.photos);
    var patch = { '답변': answer, '답변일': stamp(env), '상태': '답변', '답변사진': keep.concat(added).join(',') };
    if (p.public !== undefined && p.public !== null) patch['공개'] = qBool(p.public) ? 'Y' : 'N';
    env.store.update('질문', function (x) { return S(x['질문ID']) === id; }, patch);
    qPhotoTrash(env, drop);
    var m = qnaAdminMaps(env), now = qnaRows(env).filter(function (x) { return S(x['질문ID']) === id; })[0];
    return ok(qnaAdminOf(env, now, m.stuBy, m.clsBy));
  }
  function qnaAdminDelete(env, p) {
    var id = S(p.id), r = qnaRows(env).filter(function (x) { return S(x['질문ID']) === id; })[0];
    if (!r) return fail('질문을 찾지 못했어요.');
    env.store.remove('질문', function (x) { return S(x['질문ID']) === id; });
    qPhotoTrash(env, ids(r['사진']).concat(ids(r['답변사진'])));
    return ok({ removed: id });
  }
  function qnaAdminPhoto(env, p) {
    var id = S(p.id);
    if (!id || !qnaRowOfPhoto(env, id)) return fail('사진을 찾지 못했어요.');
    return qnaReadImage(env, id);
  }

  /* ---------- 몽글이 꾸미기 (2026-11-26, docs/dev/DESIGN.md 2·3번) ----------
   * 아이템 목록은 DESIGN.md 표와 id·kind·grade 가 같아야 함 (3D 렌더 파일 이름). id 는 종류(kind) 안에서만 하나 — 「none」「star」는 여러 종류에 있음.
   * 얻는 조건은 쌓인 기록으로 계산(따로 저장 안 함): basic = 처음부터, hip = 성실(출석·숙제·퇴근 미션·질문), rare = 성적(아래).
   *   출석한 날 = 접속기록(로그인·자동 로그인) 날짜 ∪ 퇴근 미션(수업, 연습 제외) 기록 날짜. 연속 = 지금까지 가장 길게 이어진 날 수.
   *   퇴근 미션 = 퀴즈기록 중 번호가 내 번호인 줄(원외생 제외). 「연습」(반 「연습」 또는 범위 「연습 · …」)은 참가·통과에 안 넣고 연습 문제 수에만.
   *   첫 도전 통과 = 첫시도정답이 n/n. 숙제 기한 내 = 학생이 직접 낸(대리입력 아님) 숙제 중 처음 낸 시각 ≤ 마감(마감을 모르면 기한 내로 셈).
   *   rare = 성적 달성 횟수(rareWin)마다 하나씩 (2026-11-30): 개념·단풀 월말테스트 반 3등 안, 실전 EJU 기출 회차 1등, 4명 이상 응시한 시험만.
   * * 별(★) = 얻은 아이템 수(기본·상점 제외) × 10 + 퇴근 미션 첫 도전 통과 수 × 2 + 완강(반·달) 수 × 30 (값은 가안 — 완강은 아래 「출석·완강」). 남은 별 = 모은 별 − 상점에서 쓴 별.
 * 별 상점(grade 'shop', 2026-11-29): 「별구매」 표에 줄이 있으면 가짐. CHAR_UNLOCK_ALL 과 상관없이 산 것만.
 * 이번 달 별 = (지금 모은 별) − (이번 달 첫날 전까지의 기록으로 계산한 모은 별). 별 랭킹(starRank)은 이 값으로 전체 한 줄(반 구분 없음).
   * 서버 설정 CHAR_UNLOCK_ALL=Y 면 모든 아이템 owned (시험용) — cond·progress·별은 그대로 규칙대로. */
  var CHAR_KINDS = ['body', 'hat', 'glasses', 'charm', 'bg', 'hand'];
  var CHAR_COL = { body: '몸', hat: '모자', glasses: '안경', charm: '키링', bg: '배경', hand: '소지품' };
  var CHAR_DEFAULT = { body: 'lavender', hat: 'none', glasses: 'none', charm: 'none', bg: 'none', hand: 'none' };
  // [kind, id, 이름, 등급, 조건 문구, 계산값(charStats 의 키), 목표]
  var CHAR_ITEMS = [
    ['body', 'lavender', '라벤더', 'basic'], ['body', 'peach', '피치', 'basic'],
    ['body', 'mint', '민트', 'hip', '3일 연속 출석', 'streak', 3],
    ['body', 'sky', '스카이', 'hip', '7일 연속 출석', 'streak', 7],
    ['body', 'butter', '버터', 'rare', '성적 달성 2번', 'rareWin', 2],
    ['hat', 'none', '없음', 'basic'], ['hat', 'cap', '캡', 'basic'],
    ['hat', 'beanie', '비니', 'hip', '퇴근 미션 10회 참가', 'quizN', 10],
    ['hat', 'headphone', '헤드폰', 'hip', '퇴근 미션 30회 참가', 'quizN', 30],
    ['hat', 'hood', '후드', 'hip', '숙제 기한 내 10번', 'hwOnTime', 10],
    ['hat', 'bucket', '버킷햇', 'hip', '숙제 기한 내 30번', 'hwOnTime', 30],
    ['hat', 'crown', '왕관', 'rare', '성적 달성 8번', 'rareWin', 8],
    ['hat', 'beretstar', '별 베레모', 'rare', '성적 달성 3번', 'rareWin', 3],   // 2026-11-30 선생님 추가 — 희귀 순서: 별 안경1·버터2·별 베레모3·후지산4·벚꽃5·트로피6·벚꽃길7·왕관8
    ['glasses', 'none', '없음', 'basic'], ['glasses', 'round', '동글 안경', 'basic'],
    ['glasses', 'sun', '선글라스', 'hip', '퇴근 미션 첫 도전 통과 5번', 'passN', 5],
    ['glasses', 'square', '네모 안경', 'hip', '퇴근 미션 첫 도전 통과 20번', 'passN', 20],
    ['glasses', 'star', '별 안경', 'rare', '성적 달성 1번', 'rareWin', 1],
    ['charm', 'none', '없음', 'basic'], ['charm', 'star', '별 키링', 'basic'],
    ['charm', 'heart', '하트', 'hip', 'QnA 첫 질문', 'qna', 1],
    ['charm', 'bolt', '번개', 'hip', '퇴근 미션 연습 100문제', 'pracQ', 100],
    ['charm', 'chain', '체인', 'hip', '출석 30일', 'days', 30],
    ['charm', 'fuji', '후지산', 'rare', '성적 달성 4번', 'rareWin', 4],
    ['charm', 'sakura', '벚꽃', 'rare', '성적 달성 5번', 'rareWin', 5],
    // 별 상점 (2026-11-29 — 조건 아이템과 따로, 별로 삼. 값은 가안): [kind, id, 이름, 'shop', 별]
    //   단색 몸 색 40 · 그라데이션 몸 색 120~150(별로만 살 수 있음) · 동물 귀·리본 등 머리 장식 · 간식 키링
    ['body', 'coral', '코랄', 'shop', 40], ['body', 'mocha', '모카', 'shop', 40], ['body', 'night', '나이트', 'shop', 40], ['body', 'cream', '크림', 'shop', 40],
    ['body', 'cherry', '체리', 'shop', 40], ['body', 'matcha', '말차', 'shop', 40], ['body', 'gray', '그레이', 'shop', 40],
    ['body', 'sunset', '선셋', 'shop', 120], ['body', 'cotton', '솜사탕', 'shop', 120], ['body', 'soda', '레몬소다', 'shop', 120], ['body', 'aurora', '오로라', 'shop', 150],
    ['hat', 'beret', '베레모', 'shop', 40], ['hat', 'ribbon', '리본', 'shop', 50], ['hat', 'bearear', '곰 귀', 'shop', 60], ['hat', 'catear', '고양이 귀', 'shop', 60], ['hat', 'bunnyear', '토끼 귀', 'shop', 60],
    ['glasses', 'heart', '하트 안경', 'shop', 50], ['glasses', 'monocle', '모노클', 'shop', 60], ['glasses', 'goggle', '스키 고글', 'shop', 60], ['glasses', 'threed', '3D 안경', 'shop', 40], ['glasses', 'cateye', '캣아이 안경', 'shop', 50],
    ['charm', 'clover', '네잎클로버', 'shop', 30], ['charm', 'onigiri', '주먹밥', 'shop', 30], ['charm', 'strawberry', '딸기', 'shop', 30], ['charm', 'taiyaki', '붕어빵', 'shop', 40],
    ['charm', 'dango', '당고', 'shop', 30], ['charm', 'daruma', '다루마', 'shop', 30], ['charm', 'donut', '도넛', 'shop', 30], ['charm', 'paw', '고양이 발바닥', 'shop', 30], ['charm', 'moon', '초승달', 'shop', 40], ['charm', 'rainbow', '무지개', 'shop', 40], ['charm', 'macaron', '마카롱', 'shop', 30], ['charm', 'mikan', '귤', 'shop', 30],
    // 배경(bg)·소지품(hand) — 2026-11-30 추가. 조건·값은 가안
    ['bg', 'none', '없음', 'basic'],
    ['bg', 'desk', '공부방', 'hip', '출석 14일', 'days', 14],
    ['bg', 'sakura', '벚꽃길', 'rare', '성적 달성 7번', 'rareWin', 7],
    ['bg', 'sky', '푸른 하늘', 'shop', 40], ['bg', 'night', '밤하늘', 'shop', 60], ['bg', 'beach', '바닷가', 'shop', 60], ['bg', 'torii', '도리이', 'shop', 80], ['bg', 'tokyo', '도쿄 야경', 'shop', 100],
    ['bg', 'bamboo', '대나무숲', 'shop', 80], ['bg', 'goldengate', '금문교', 'shop', 100], ['bg', 'eiffel', '에펠탑', 'shop', 100], ['bg', 'greenwich', '그리니치 천문대', 'shop', 80],
    ['bg', 'liberty', '자유의 여신상', 'shop', 100], ['bg', 'akamon', '아카몬', 'shop', 80], ['bg', 'ranch', '홋카이도 목장', 'shop', 80],
    ['hand', 'none', '없음', 'basic'], ['hand', 'pencil', '연필', 'basic'],
    ['hand', 'book', '책', 'hip', '숙제 기한 내 20번', 'hwOnTime', 20],
    ['hand', 'trophy', '트로피', 'rare', '성적 달성 6번', 'rareWin', 6],
    ['hand', 'balloon', '풍선', 'shop', 30], ['hand', 'icecream', '아이스크림', 'shop', 30], ['hand', 'bubbletea', '버블티', 'shop', 40], ['hand', 'passport', '여권', 'shop', 50], ['hand', 'lightstick', '응원봉', 'shop', 50],
    ['hand', 'umbrella', '우산', 'shop', 40], ['hand', 'bouquet', '꽃다발', 'shop', 40], ['hand', 'camera', '카메라', 'shop', 50], ['hand', 'globe', '지구본', 'shop', 50], ['hand', 'uchiwa', '부채', 'shop', 30], ['hand', 'magnifier', '돋보기', 'shop', 40], ['hand', 'wordcard', '단어 카드', 'shop', 30], ['hand', 'tumbler', '텀블러', 'shop', 40]
  ].map(function (a) {
    if (a[3] === 'shop') return { kind: a[0], id: a[1], name: a[2], grade: 'shop', cond: '상점 · 별 ' + a[4] + '개', price: a[4], stat: '', goal: 0, alt: null };
    // a[7]·a[8] = 또 다른 길(실전반: 모의고사 3등 안 횟수, 2026-11-26 사용자 결정). 둘 중 하나만 채우면 얻음
    var alt = a[7] ? { stat: a[7], goal: a[8], cond: '모의고사 3등 안' + (a[8] > 1 ? ' ' + a[8] + '번' : '') } : null;
    return { kind: a[0], id: a[1], name: a[2], grade: a[3], cond: (a[4] || '처음부터') + (alt ? ' · 또는 ' + alt.cond : ''), stat: a[5] || '', goal: a[6] || 0, alt: alt };
  });
  var RARE_MIN = 4;   // 성적 달성은 이만큼 이상 응시한 시험만 인정
  var CHAR_RATE = 30, CHAR_RATE_SEC = 60;   // 꾸미기 저장은 1분에 30번까지
  function charItem(kind, id) { return CHAR_ITEMS.filter(function (x) { return x.kind === kind && x.id === id; })[0] || null; }
  function quizRows(env) {
    return memo('quizRows', function () {
      var rows; try { rows = env.store.all('퀴즈기록'); } catch (e) { return []; }   // Apps Script 등 표가 없으면 빈 목록
      return rows || [];
    });
  }
  function quizRowsOf(env, code) {
    // 저장소가 학생별로 읽을 수 있으면(Postgres) 그 학생 줄만 — 표 전체를 읽지 않음 (2026-12-01). 아니면(미리보기·Apps Script) 전체에서 나눔
    if (env.quizOf) { var mine = env.quizOf(code); if (mine) return mine; }
    return memo('quizBy', function () { var by = {}; quizRows(env).forEach(function (r) { var c = C.normCode(r['번호']); (by[c] || (by[c] = [])).push(r); }); return by; })[code] || [];
  }
  function dayNum(d) { return Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000; }
  /** 한 학생의 꾸미기 조건 계산값. cut('YYYY-MM-DD')를 주면 그날 전(cut 미만)까지의 기록만 셈 — 이번 달 별(달 첫날 전과 비교)용 */
  function charStats(env, stu, cut) {
    var before = function (v) { if (!cut) return true; var d = normDate(v); return !!d && d < cut; };
    var code = stu.code, days = {}, seen1 = {}, pracDay = {}, o = { streak: 0, days: 0, quizN: 0, passN: 0, passStar: 0, pracQ: 0, hwOnTime: 0, qna: 0, rareWin: 0 };
    quizRowsOf(env, code).forEach(function (r) {
      if (!before(r['시각'])) return;
      var cls = S(r['반']).trim(); if (cls === '원외생') return;
      var m = /(\d+)\s*\/\s*(\d+)/.exec(S(r['첫시도정답'])); if (!m || !+m[2]) return;
      if (cls === '연습' || /^연습 · /.test(S(r['범위']))) {
        o.pracQ += +m[2];
        // 혼자 연습도 같은 규칙으로 별 (2026-12-01 선생님). 범위가 많아 끝없이 쌓이지 않게 하루 PRAC_STAR_DAY 개까지. 출석·참가 횟수에는 안 넣음
        var pd = normDate(r['시각']), pk = 'p|' + pd + '|' + S(r['범위']).trim(); if (!pd || seen1[pk]) return; seen1[pk] = 1;
        var pn = Math.min(quizStar(+m[1]), PRAC_STAR_DAY - (pracDay[pd] || 0)); if (pn <= 0) return;
        pracDay[pd] = (pracDay[pd] || 0) + pn; o.passStar += pn;
        (o.starRows || (o.starRows = [])).push({ d: pd, t: '혼자 연습', s: S(r['범위']).trim().replace(/^연습 · /, ''), n: pn });
        return;
      }
      var d = normDate(r['시각']); if (d) days[d] = 1;
      // 같은 날 같은 범위는 첫 기록만 셈 — 다시 풀어서(또는 기록을 여러 번 보내서) 별·횟수를 불리지 못하게 (2026-11-30 보안 점검)
      var k1 = (d || '') + '|' + S(r['범위']).trim(); if (seen1[k1]) return; seen1[k1] = 1;
      o.quizN++; if (+m[1] === +m[2]) o.passN++;
      o.passStar += quizStar(+m[1]);
      if (quizStar(+m[1])) (o.starRows || (o.starRows = [])).push({ d: d, s: S(r['범위']).trim(), n: quizStar(+m[1]) });
    });
    var log = [];
    try { log = env.readLog ? env.readLog(code) || [] : []; } catch (e) { log = []; }
    log.forEach(function (r) { if (C.normCode(r['번호']) === code && before(r['시각'])) { var d = normDate(r['시각']); if (d) days[d] = 1; } });
    var ds = Object.keys(days).sort(), run = 0, prev = null;
    ds.forEach(function (d) { var n = dayNum(d); run = prev !== null && n - prev === 1 ? run + 1 : 1; prev = n; if (run > o.streak) o.streak = run; });
    o.days = ds.length;
    // 숙제 찾기·학생별 제출은 요청마다 한 번만 만듦 (별 랭킹이 학생마다 전체 제출을 다시 훑던 것, 2026-12-01)
    var hx = memo('hwIdx', function () {
      var byId = {}, bySt = {};
      homework(env).forEach(function (h) { byId[h.id] = h; });
      hwSubs(env).forEach(function (s) { (bySt[s.code] || (bySt[s.code] = [])).push(s); });
      return { byId: byId, bySt: bySt };
    });
    (hx.bySt[code] || []).forEach(function (s) {
      var h = hx.byId[s.hw];
      if (h && !s.proxy && s.first && before(s.first) && !isLate(h, s)) o.hwOnTime++;
    });
    o.qna = qnaRows(env).filter(function (r) { return S(r['번호']) === code && before(r['작성일']); }).length;
    // 성적 달성(희귀, 2026-11-30 선생님): 개념·단풀 = 월말테스트에서 반 3등 안 · 실전 = EJU 기출 회차에서 1등(실전반 전체를 합친 등수, groupKey).
    //   RARE_MIN(4)명 이상 응시한 시험만. 같은 점수는 같은 등수. 문항 수보다 큰 점수(입력 오타)는 뺌. 달성 1번 = 시험 하나
    var grp = memo('rareGrp:' + (cut || ''), function () {
      var exById = {}, kindOfCls = {}, g0 = {};
      classes(env).forEach(function (c) { kindOfCls[c.code] = c.kind; });
      exams(env).forEach(function (e) { if (!cut || before(e.date || (e.month ? e.month + '-01' : ''))) exById[e.id] = e; });
      results(env).forEach(function (r) {
        var e = exById[r.exam]; if (!e || !e.total || r.score > e.total) return;
        var kind = kindOfCls[e.cls], need = 0;
        if ((kind === '개념' || kind === '단풀') && e.kind === '월말테스트') need = 3;
        else if (kind === '실전' && /EJU/.test(e.label)) need = 1;
        if (!need) return;
        var g = groupKey(e, kindOfCls), x = g0[g] || (g0[g] = { need: need, rs: [], takers: {}, n: 0 });
        x.rs.push(r); if (!x.takers[r.code]) { x.takers[r.code] = 1; x.n++; }
      });
      return g0;
    });
    Object.keys(grp).forEach(function (g) {
      var qa = qaCodes(env), others = function (c) { return c === code || !own(qa, c); };   // 다른 QA 계정은 인원·등수에서 뺌
      if (!grp[g].takers[code] || Object.keys(grp[g].takers).filter(others).length < RARE_MIN) return;
      var rs = grp[g].rs.filter(function (r) { return others(r.code); }), me = rs.filter(function (r) { return r.code === code; })[0];
      if (me && 1 + rs.filter(function (r) { return r.score > me.score; }).length <= grp[g].need) o.rareWin++;
    });
    return o;
  }
  function charUnlockAll(env) { return !env.prod && S(env.props.get('CHAR_UNLOCK_ALL')).trim().toUpperCase() === 'Y'; }   // 개발판 서버에서만(본판 서버는 env.prod — 같은 설정 표를 써도 안 열림)
  /** [{id,kind,grade,name,owned,cond,progress}] + 규칙으로 얻은 개수(기본 제외) */
  /** 희귀 조건 문구: 「성적 달성 N번」이 무슨 뜻인지 알 수 있게 내 반 종류에 맞춰 풀어 씀 (2026-11-30 선생님) */
  function rareLabel(env, stu, n) {
    var kinds = {}; classes(env).forEach(function (c) { if (stu.classes.indexOf(c.code) >= 0) kinds[c.kind] = 1; });
    var a = kinds['개념'] || kinds['단풀'], b = kinds['실전'];
    var what = a && b ? '월말 반 3등 안·EJU 기출 1등' : b ? 'EJU 기출 회차 1등' : '월말테스트 반 3등 안';
    return what + ' ' + n + '번';
  }
  function charItemsFor(env, stu, st) {
    var all = charUnlockAll(env), earned = 0, won = [], bought = charBought(env, stu.code);
    var items = CHAR_ITEMS.map(function (x) {
      if (x.grade === 'shop') return { id: x.id, kind: x.kind, grade: 'shop', name: x.name, owned: !!bought.has[x.kind + ':' + x.id], cond: x.cond, price: x.price, progress: null };
      var got = x.grade === 'basic' || st[x.stat] >= x.goal || !!(x.alt && st[x.alt.stat] >= x.alt.goal);
      if (got && x.grade !== 'basic') { earned++; won.push(x.name); }
      // 진행도: 두 길 중 더 많이 찬 쪽
      var pg = x.grade === 'basic' ? null : { now: Math.min(x.goal, st[x.stat]), goal: x.goal };
      if (pg && x.alt && Math.min(1, st[x.alt.stat] / x.alt.goal) > pg.now / pg.goal) pg = { now: Math.min(x.alt.goal, st[x.alt.stat]), goal: x.alt.goal };
      return { id: x.id, kind: x.kind, grade: x.grade, name: x.name, owned: all || got, cond: x.stat === 'rareWin' ? rareLabel(env, stu, x.goal) : x.cond, progress: pg };
    });
    return { items: items, earned: earned, won: won };
  }
  /** 별 상점에서 산 것: {has:{'kind:id':1}, spent:<쓴 별 합>} */
  function charBought(env, code) {
    var rows, o = { has: {}, spent: 0 }; try { rows = memo('starBuy', function () { return env.store.all('별구매'); }); } catch (e) { return o; }
    rows.forEach(function (r) { if (C.normCode(r['번호']) !== code) return; o.has[S(r['종류']).trim() + ':' + S(r['아이템']).trim()] = 1; o.spent += num(r['별']); });
    return o;
  }
  /** 모은 별(쓴 것 빼기 전) */
  /** 퇴근 미션 한 번의 별 (2026-11-30 선생님): 첫 시도에 맞힌 문제 10개마다 1개 — 10~19개 = 1, 20~29개 = 2, 30~39개 = 3 … (10개 미만은 0). 같은 날 같은 범위는 첫 기록만 */
  function quizStar(first) { return first >= 10 ? Math.floor(first / 10) : 0; }
  var PRAC_STAR_DAY = 5;   // 혼자 연습으로 하루에 받는 별의 상한
  function starOf(env, stu, st, cut) { return charItemsFor(env, stu, st).earned * 10 + st.passStar + fullMonths(env, stu, cut) * CHAR_FULL_STAR; }
  function monthFirst(env) { return C.dateOf(env.now()).slice(0, 8) + '01'; }
  function charRow(env, code) {
    var rows; try { rows = env.store.all('캐릭터'); } catch (e) { return null; }
    return rows.filter(function (r) { return C.normCode(r['번호']) === code; })[0] || null;
  }
  function charStateOf(r) {
    var st = {};
    CHAR_KINDS.forEach(function (k) { var v = r ? S(r[CHAR_COL[k]]).trim() : ''; st[k] = charItem(k, v) ? v : CHAR_DEFAULT[k]; });
    return st;
  }
  /** 학생: 내 캐릭터 · 표시 여부 · 별 · 아이템 목록(얻었는지·조건·진행) */
  function charGet(env, p) {
    var stu = studentFor(env, p);
    return ok(charData(env, stu));
  }
  function charData(env, stu) {
    var row = charRow(env, stu.code), st = charStats(env, stu), it = charItemsFor(env, stu, st), full = fullMonths(env, stu), total = it.earned * 10 + st.passStar + full * CHAR_FULL_STAR;
    var cut = monthFirst(env), month = total - starOf(env, stu, charStats(env, stu, cut), cut);
    return { state: charStateOf(row), show: !row || S(row['표시']).trim() !== 'N', star: Math.max(0, total - charBought(env, stu.code).spent), starTotal: total, starMonth: Math.max(0, month), fullMonths: full, items: it.items };
  }
  /** 학생: 내 별 적립 내역 → {rows:[{d,t,s,n}], total, spent, left}. 합계는 charGet 의 별과 같은 계산 (2026-12-01) */
  var STAR_LOG_MAX = 200;
  function starLog(env, p) {
    var stu = studentFor(env, p), st = charStats(env, stu), it = charItemsFor(env, stu, st), done = completions(env, stu), rows = [], spent = 0;
    var name = {}; classes(env).forEach(function (c) { name[c.code] = c.kind && c.kind !== '특강' ? c.kind + '반' : c.name; });
    (st.starRows || []).forEach(function (r) { rows.push({ d: r.d, t: r.t || '퇴근 미션', s: r.s, n: r.n }); });
    done.forEach(function (x) { rows.push({ d: x.date, t: '완강', s: (+x.month.slice(5)) + '월 ' + (name[x.cls] || ''), n: CHAR_FULL_STAR }); });
    it.won.forEach(function (n) { rows.push({ d: '', t: '아이템 달성', s: n, n: 10 }); });
    var bought; try { bought = env.store.all('별구매'); } catch (e) { bought = []; }
    bought.forEach(function (r) {
      if (C.normCode(r['번호']) !== stu.code) return;
      var x = charItem(S(r['종류']).trim(), S(r['아이템']).trim()), n = num(r['별']); spent += n;
      rows.push({ d: normDate(r['시각']), t: '상점', s: x ? x.name : S(r['아이템']), n: -n });
    });
    rows.sort(function (a, b) { return String(b.d || '').localeCompare(String(a.d || '')); });
    var total = it.earned * 10 + st.passStar + done.length * CHAR_FULL_STAR;
    return ok({ rows: rows.slice(0, STAR_LOG_MAX), total: total, spent: spent, left: Math.max(0, total - spent) });
  }
  /** 학생: 별 상점에서 사기 {kind,id} → charGet 과 같은 모양. 남은 별이 모자라면 오류 */
  function charBuy(env, p) {
    var stu = studentFor(env, p), k = S(p.kind).trim(), id = S(p.id).trim(), x = charItem(k, id);
    if (!x || x.grade !== 'shop') return fail('상점에서 살 수 없는 아이템이에요.');
    var b = charBought(env, stu.code);
    if (b.has[k + ':' + id]) return fail('이미 가진 아이템이에요.');
    var left = starOf(env, stu, charStats(env, stu)) - b.spent;
    if (left < x.price) return fail('별이 ' + (x.price - left) + '개 모자라요.');
    env.store.append('별구매', { '번호': stu.code, '종류': k, '아이템': id, '별': String(x.price), '시각': stamp(env) });
    return ok(charData(env, stu));
  }
  /** 학생: 이번 달 별 랭킹 — 반 구분 없이 전체 한 줄(2026-11-29 선생님: 반은 하나로 합침). 차단·RANK_EXCLUDE 빼고, 별 많은 순 위 STAR_TOP 명 + 나.
   *  이름은 퇴근 미션 랭킹처럼 「홍○동」 꼴로 가림, 캐릭터를 끈 학생은 char null. 응답 모양은 lists 하나(code 'all')로 — 화면이 반 탭을 그리지 않음 */
  var STAR_TOP = 20;
  function starSkip(env) {
    var skip = {};
    S(env.props.get('RANK_EXCLUDE')).split(',').forEach(function (n) { n = n.replace(/\s+/g, ''); if (n) skip[n] = 1; });
    return skip;
  }
  function monthStar(env, s, cut) { return Math.max(0, starOf(env, s, charStats(env, s)) - starOf(env, s, charStats(env, s, cut), cut)); }
  /** 강사: 이번 달 별 랭킹 전체(실명·반). 순위·빼는 이름은 학생의 별 랭킹과 같음 */
  function starRankAll(env) {
    var cut = monthFirst(env), skip = starSkip(env), label = {}, qa = qaCodes(env);
    classes(env).forEach(function (c) { label[c.code] = c.time && S(c.name).indexOf(c.time) < 0 ? c.name + ' ' + c.time : c.name; });
    var rows = students(env).filter(function (s) { return s.active && s.classes.length && !own(qa, s.code) && !skip[s.name.replace(/\s+/g, '')]; }).map(function (s) {
      return { name: s.name, classes: s.classes.map(function (c) { return label[c] || c; }), star: monthStar(env, s, cut) };
    }).sort(function (a, b) { return b.star - a.star || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0); });
    rows.forEach(function (r) { r.rank = 1 + rows.filter(function (o) { return o.star > r.star; }).length; });
    return ok({ month: cut.slice(0, 7), total: rows.length, rows: rows });
  }
  function starRank(env, p) {
    var stu = studentFor(env, p), cut = monthFirst(env), skip = starSkip(env);
    var chars = {}; try { env.store.all('캐릭터').forEach(function (r) { chars[C.normCode(r['번호'])] = r; }); } catch (e) { /* */ }
    var qa = qaCodes(env), mates = students(env).filter(function (s) { return s.active && s.classes.length && (s.code === stu.code || (!own(qa, s.code) && !skip[s.name.replace(/\s+/g, '')])); });
    if (!mates.some(function (s) { return s.code === stu.code; })) mates.push(stu);
    var rows = mates.map(function (s) {
      var r = chars[s.code], show = !r || S(r['표시']).trim() !== 'N';
      var star = monthStar(env, s, cut);
      return { name: maskName(s.name), ini: s.name.charAt(0), star: star, me: s.code === stu.code, char: show ? charStateOf(r) : null, sortName: s.name };
    }).sort(function (a, b) { return b.star - a.star || (a.sortName < b.sortName ? -1 : a.sortName > b.sortName ? 1 : 0); });
    rows.forEach(function (r) { delete r.sortName; r.rank = 1 + rows.filter(function (o) { return o.star > r.star; }).length; });
    var top = rows.slice(0, STAR_TOP), mine = rows.filter(function (r) { return r.me; })[0], at = rows.indexOf(mine);
    var around = at < 0 ? [] : rows.slice(Math.max(0, at - 2), at + 4);   // 화면의 「내 주변」(위 2명 · 나 · 아래 3명)
    if (mine && top.indexOf(mine) < 0) top.push(mine);
    return ok({ month: cut.slice(0, 7), total: rows.length, lists: [{ code: 'all', name: '전체', rows: top, around: around }] });
  }
  /** 학생: 입기·끄기 저장. 빠진 칸은 지금 것 그대로. 새로 입는 아이템은 얻은 것만(지금 입고 있는 것은 그대로 둘 수 있음) */
  function charSet(env, p) {
    var stu = studentFor(env, p), row = charRow(env, stu.code), cur = charStateOf(row), next = {}, list = null, i;
    for (i = 0; i < CHAR_KINDS.length; i++) {
      var k = CHAR_KINDS[i], v = p[k] === undefined || p[k] === null || S(p[k]).trim() === '' ? cur[k] : S(p[k]).trim();
      if (!charItem(k, v)) return fail('없는 아이템이에요.');
      if (v !== cur[k]) {
        list = list || charItemsFor(env, stu, charStats(env, stu)).items;
        if (!list.some(function (x) { return x.kind === k && x.id === v && x.owned; })) return fail('아직 얻지 못한 아이템이에요');
      }
      next[k] = v;
    }
    var curShow = !row || S(row['표시']).trim() !== 'N', show = p.show === undefined || p.show === null || p.show === '' ? curShow : qBool(p.show);
    // 저장된 칸이 비어 있어도(배경·소지품 열을 나중에 추가함) 기본 모습과 같으면 「같음」
    var same = row && show === curShow && CHAR_KINDS.every(function (k) { var sv = S(row[CHAR_COL[k]]).trim(); return next[k] === cur[k] && (sv === cur[k] || (sv === '' && cur[k] === CHAR_DEFAULT[k])); });
    if (!same) {
      var rk = 'char:rate:' + stu.code, n = num(env.cache.get(rk));
      if (n >= CHAR_RATE) return fail('너무 자주 바꾸고 있어요. 1분 뒤에 다시 해 주세요.');
      env.cache.put(rk, String(n + 1), CHAR_RATE_SEC);
      var o = { '번호': stu.code, '표시': show ? 'Y' : 'N', '수정일': stamp(env) };
      CHAR_KINDS.forEach(function (k) { o[CHAR_COL[k]] = next[k]; });
      upsert(env, '캐릭터', function (r) { return C.normCode(r['번호']) === stu.code; }, o);
    }
    return ok({ state: next, show: show });
  }

  var STUDENT = { docWho: docWho, login: login, hwPhoto: hwPhoto, hwFinish: hwFinish, hwAnswers: hwAnswers, practiceList: practiceList, practiceSubmit: practiceSubmit,
    curriculum: curriculum, qnaList: qnaList, qnaAsk: qnaAsk, qnaPhoto: qnaPhoto, qnaDelete: qnaDelete, qnaView: qnaView, charGet: charGet, charSet: charSet, charBuy: charBuy, starRank: starRank, starLog: starLog };
  var ADMIN = { bootstrap: bootstrap, saveResult: saveResult, saveRetry: saveRetry, deleteResult: deleteResult, addExam: addExam, updateExamKey: updateExamKey, setExamSubjs: setExamSubjs, setExamUnits: setExamUnits,
    deleteExam: deleteExam, addHomework: addHomework, setMonthSubj: setMonthSubj, deleteHomework: deleteHomework, setChecked: setChecked, proxyHw: proxyHw,
    hwPhotos: hwPhotos, importRoster: importRoster, setClasses: setClasses, saveEval: saveEval, setHwDue: setHwDue, studentAs: studentAs, unbindDevice: unbindDevice, accessLog: accessLog, photo: photo,
    docMonth: docMonth, qnaAdminList: qnaAdminList, qnaPost: qnaPost, qnaAnswer: qnaAnswer, qnaAdminDelete: qnaAdminDelete, qnaAdminPhoto: qnaAdminPhoto, guestCode: guestCode, starRankAll: starRankAll };

  /** 자료실(files.js)이 누구인지·어느 반인지 물음. STUDENT 에만 있어 원외생은 거절됨 */
  function docWho(env, p) {
    var s = studentFor(env, p);
    return ok({ code: s.code, name: s.name, classes: s.classes, month: courseMonth(env), cls: docCls(env) });
  }
  /** 자료실이 반을 「내 반 → 과목」(학생, 2027-01-01) · 「단풀 경제」(강사, 2027-01-02 선생님)로 적는 데 씀. subj = 달 → 그 달 그 반 과목 */
  function docCls(env) {
    var subj = {};
    exams(env).concat(homework(env)).forEach(function (x) {
      var w = S(x.label).split(' ')[0]; if (SUBJ_LIST.indexOf(w) < 0) return;
      var o = subj[x.cls] || (subj[x.cls] = {}); if (!o[x.month]) o[x.month] = subjShow(w);
    });
    return classes(env).map(function (c) { return { code: c.code, name: c.name, kind: c.kind, time: c.time, subj: subj[c.code] || {} }; });
  }
  function docMonth(env) { return ok({ month: courseMonth(env), cls: docCls(env) }); }

  function isGuestTok(env, p) { var c = S(p.tok) ? S(env.cache.get('stu:' + S(p.tok))) : ''; var st = c ? findStudent(env, c) : null; return !!(st && st.guest); }
  function handle(env, action, p) {
    p = p || {};
    loadCore();
    M = {};
    // 저장할 때마다 계산해 둔 표를 비움
    var st = env.store, env2 = Object.assign({}, env, { store: Object.assign({}, st, {
      append: function (t, o) { M = {}; return st.append(t, o); },
      update: function (t, f, o) { M = {}; return st.update(t, f, o); },
      remove: function (t, f) { M = {}; return st.remove(t, f); }
    }) });
    var res;
    try {
      if (action === 'ping') res = ok({ time: stamp(env2) });
      else if (action === 'adminLogin') res = adminLogin(env2, p);
      else if (own(STUDENT, action)) res = !GUEST_OK[action] && isGuestTok(env2, p) ? fail('원외생은 쓸 수 없는 기능이에요. 수업 문의는 현채원T 카카오톡으로 해 주세요.') : STUDENT[action](env2, p);
      else if (own(ADMIN, action)) res = isAdmin(env2, p.token) ? ADMIN[action](env2, p) : { ok: false, error: '관리자 로그인이 필요해요.', needLogin: true };
      else res = fail('알 수 없는 요청이에요: ' + action);
    } catch (e) {
      res = fail(e && e.message ? e.message : String(e));
      if (e && e.needLogin) res.needLogin = true;
    }
    M = {};
    res.ver = VERSION;
    return res;
  }

  /** 쓰기 요청인지 (서버에서 잠금 걸 때 사용). adminLogin 은 틀린 횟수를 세므로 한 번에 하나씩(동시에 여러 번 넣어 보기 방지, 2026-11-30) */
  var WRITES = ['adminLogin', 'hwPhoto', 'hwFinish', 'hwAnswers', 'practiceSubmit', 'saveResult', 'saveRetry', 'deleteResult', 'addExam', 'updateExamKey', 'setExamSubjs', 'setExamUnits', 'deleteExam', 'addHomework', 'setMonthSubj',
    'deleteHomework', 'setChecked', 'proxyHw', 'importRoster', 'setClasses', 'saveEval', 'setHwDue', 'qnaAsk', 'qnaDelete', 'qnaPost', 'qnaAnswer', 'qnaAdminDelete', 'charSet', 'charBuy', 'guestCode'];

  return { TABLES: TABLES, READONLY: READONLY, CHAR_ITEMS: CHAR_ITEMS, CHAR_DEFAULT: CHAR_DEFAULT, ACCESS_HEAD: ACCESS_HEAD, TEXT_COLS: TEXT_COLS, WRITES: WRITES, VERSION: VERSION, handle: handle, cleanupPhotos: cleanupPhotos, itemStats: itemStats, unitStats: unitStats, weakUnits: weakUnits, leftClass: leftClass, hwExams: hwAsExams };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Logic;

export { Core, Logic };
