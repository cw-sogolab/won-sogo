/* 내 오답 복습 목록 계산 (2026-12-23) — 퇴근 미션(quiz.js)과 홈(home.js)이 같이 씀.
   recs = [{ts(ms), wrong:[문항 번호], asked:[복습에서 낸 번호]}], okLocal = {번호: 복습에서 맞힌 시각(ms)}
   → { due: 어제까지 틀려 아직 못 맞힌 번호(오래된 것부터), today: 오늘 틀린 번호 } */
(function () {
  function pile(recs, okLocal, now) {
    var wrongAt = {};
    recs.slice().sort(function (a, b) { return a.ts - b.ts; }).forEach(function (r) {
      (r.asked || []).forEach(function (id) { if (r.wrong.indexOf(id) < 0) delete wrongAt[id]; });
      r.wrong.forEach(function (id) { if (id) wrongAt[id] = r.ts; });
    });
    Object.keys(okLocal || {}).forEach(function (id) { if (wrongAt[id] && okLocal[id] >= wrongAt[id]) delete wrongAt[id]; });
    var d = new Date(now || Date.now()); d.setHours(0, 0, 0, 0);
    var ids = Object.keys(wrongAt).sort(function (a, b) { return wrongAt[a] - wrongAt[b]; });
    return { due: ids.filter(function (id) { return wrongAt[id] < d.getTime(); }), today: ids.filter(function (id) { return wrongAt[id] >= d.getTime(); }) };
  }
  /** 서버 quizMine 의 {head, rows} → pile 에 넣을 꼴 */
  function fromRows(head, rows) {
    var w = head.indexOf('틀린 문항'), rv = head.indexOf('복습 문항');
    return (rows || []).map(function (r) {
      var ids = String(r[w] || '').split(/, (?=(?:P\d{2}|L\d{3}|J\d{3}|G[\w-]+|CL\d+|EV-\d+|WL\d{3}|LL\d{2}|WS\d{3}|K\d{4}-[\w-]+) )/).map(function (x) { return x.split(' ')[0]; }).filter(Boolean);
      return { ts: new Date(r[0]).getTime(), wrong: ids, asked: rv < 0 ? [] : String(r[rv] || '').split(' ').filter(Boolean) };
    });
  }
  window.HubReview = { pile: pile, fromRows: fromRows };
})();
