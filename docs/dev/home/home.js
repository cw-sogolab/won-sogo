/* 허브 홈 화면 — 시안 sian-final ① 메인: 내 몽글이(주인공) · 오늘 할 일 · 다음 아이템까지 · 연속 출석·별 · 이번 주 랭킹 미니 카드 · 숙제·최근 테스트.
 *   HubHome.mount(rootEl, { session, name, go(tabId), open(screen) })
 *     go   : 허브가 탭을 바꿔 주는 함수 (id: quiz | grades | curriculum | qna)
 *     open : 홈에서 들어가는 화면 (closet | settings | rank) — 없으면 go 로 대신
 *   캐릭터를 끈 학생(charGet show=false)은 히어로가 「오늘 할 일」 카드로 바뀜.
 * 숫자·점수는 서버(login·charGet·rank 응답)에서 받은 그대로 — 계산하지 않음(남은 수 = goal − now 만). CSS 는 home.css (.home 아래). */
(function () {
  'use strict';
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n) { return window.HubIcons ? HubIcons.ic(n) : ''; }
  function dow(d) { return '일월화수목금토'.charAt(d.getDay()); }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function todayTxt() { var d = new Date(); return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + dow(d) + '요일'; }
  function due(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(String(s || '')); if (!m) return '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return (+m[2]) + '/' + (+m[3]) + '(' + dow(d) + ')' + (m[4] && m[4] !== '00:00' ? ' ' + m[4] : '');
  }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  /** 이니셜: 세 글자 한국 이름이면 가운데(이름 첫 글자), 아니면 첫 글자 */
  function initial(nm) { nm = String(nm || '').trim(); return nm.length >= 3 && /^[가-힣]+$/.test(nm) ? nm.charAt(1) : nm.charAt(0) || '?'; }
  /** 몽글이 그리기 — 몽글이 파일이 없으면 빈 자리, 캐릭터를 끈 학생은 이니셜 동그라미 */
  function mg(state, size, opts) {
    opts = opts || {};
    if (opts.show === false) {
      if (window.HubMongle && HubMongle.avatar) return HubMongle.avatar(state, size, opts);
      return '<span class="hub-ini" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.42) + 'px" role="img" aria-label="' + esc(opts.initial || '') + ' (캐릭터 끔)">' + esc(opts.initial || '') + '</span>';
    }
    if (window.HubMongle && HubMongle.svg) return HubMongle.svg(state, size, opts);
    return '<span class="hub-mg-empty" style="width:' + size + 'px;height:' + size + 'px" aria-hidden="true"></span>';
  }
  /** 이 기기에서 오늘 퇴근 미션을 끝냈는지 (퀴즈가 남기는 기록 hist.<번호>.<세트> 의 날짜) */
  function missionDoneToday(code, name, env) {
    var pre = (env === 'prod' ? 'kitaku.' : 'kitaku-dev.') + 'hist.', t = ymd(new Date()), ids = [code, name].filter(Boolean);
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i); if (!k || k.indexOf(pre) !== 0) continue;
        var who = k.slice(pre.length); if (!ids.some(function (x) { return who.indexOf(x + '.') === 0; })) continue;
        var h = JSON.parse(localStorage.getItem(k) || '[]'); if (h.some && h.some(function (r) { return r && r.date === t; })) return true;
      }
    } catch (e) {}
    return false;
  }

  /* ── 랭킹 (퀴즈 랭킹과 같은 GET ?mode=rank — 한 번 받아 1분 동안 씀) ── */
  var RK = { at: 0, d: null, p: null };
  function rankLoad(api) {
    if (RK.d && Date.now() - RK.at < 60000) return Promise.resolve(RK.d);
    if (RK.p) return RK.p;
    if (!api) return Promise.resolve(null);
    RK.p = fetch(api + (api.indexOf('?') > -1 ? '&' : '?') + 'mode=rank', { credentials: 'omit', cache: 'no-store' })
      .then(function (r) { return r.json(); }).then(function (d) { RK.p = null; if (d && d.ok) { RK.d = d; RK.at = Date.now(); } return RK.d; })
      .catch(function () { RK.p = null; return RK.d; });
    return RK.p;
  }
  function pickList(d) {
    var L = d && d.lists || {}, w = L['cls|전체|week'];
    if (w && w.top && w.top.length) return { per: '이번 주', top: w.top };
    var m = L['cls|전체|month'];
    if (m && m.top && m.top.length) return { per: '이번 달', top: m.top };
    return { per: '이번 주', top: [] };
  }

  var root = null, gen = 0, O = {}, DATA = { view: null, ch: null, rk: undefined };

  /* 오늘 수업이 있는지: 서버 값(classToday — 수업계획서 날짜). 없으면(옛 서버) 지금 듣는 반의 요일로 */
  function classToday(view) {
    if (view && typeof view.classToday === 'boolean') return view.classToday;
    var cls = (view && view.classes || []).filter(function (c) { return c.current; }), wd = '일월화수목금토'.charAt(new Date().getDay());
    if (!cls.length) return false;
    return cls.some(function (c) { var d = String(c.time || '').split(/\s+/)[0]; return !d || d.indexOf(wd) >= 0; });
  }
  /* 때에 맞춘 인사말 (2026-11-30) */
  function greet() { var h = new Date().getHours(); return h >= 5 && h < 11 ? '좋은 아침이에요' : h >= 11 && h < 18 ? '안녕하세요' : '좋은 저녁이에요'; }
  /** 이번 주 할 일 (2026-11-30 선생님: 「오늘 할 일」 → 「이번 주 할 일」): 이번 주(월~일) 마감 숙제만 (퇴근 미션은 넣지 않음).
   *  지난 주 이전에 마감이 지난 숙제는 넣지 않음(아래 「숙제」 칸의 「마감 지남」). 수업 요일은 반의 요일시간(예: 「화목 20:20」)에서 읽음 */
  function todoItems(view, done) {
    var cls = (view && view.classes || []).filter(function (c) { return c.current; }), now = new Date(), t = ymd(now), out = [];
    var DOW = '일월화수목금토', dw = now.getDay(), mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (dw + 6) % 7), days = [], i;
    for (i = 0; i < 7; i++) days.push(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i));
    var md = function (d) { return (d.getMonth() + 1) + '/' + d.getDate() + '(' + DOW.charAt(d.getDay()) + ')'; };
    // 퇴근 미션은 넣지 않음 (2026-11-30 선생님: 수업 때 선생님이 정해서 냄)
    var w0 = ymd(days[0]), w6 = ymd(days[6]);
    cls.forEach(function (c) {
      (c.hw || []).forEach(function (h) {
        if (h.done || h.closed) return;
        var d = String(h.due || '').slice(0, 10); if (!d || d < w0 || d > w6) return;
        var dd = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
        out.push({ label: '숙제 · ' + h.label, sub: h.overdue ? '마감 지남' : d === t ? '오늘까지' : md(dd) + '까지', done: false, late: !!h.overdue, go: 'grades', at: d + ' ' + String(h.due || '').slice(11, 16) });
      });
    });
    return out.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
  }

  function nextItem(ch) {
    if (!ch || !ch.items) return null;
    var best = null, names = {};
    (window.HubSession && HubSession.items ? HubSession.items() : []).forEach(function (x) { names[x.kind + ':' + x.id] = x.name; });
    ch.items.forEach(function (it) {
      var p = it.progress; if (it.owned || !p || !(p.goal > 0) || p.now >= p.goal) return;
      var r = p.now / p.goal; if (!best || r > best.r) best = { r: r, it: it, left: p.goal - p.now, name: names[it.kind + ':' + it.id] || it.name || '' };
    });
    return best;
  }
  function streak(ch) {
    if (!ch || !ch.items) return null;
    var v = null;
    ch.items.forEach(function (it) { if (/연속 출석/.test(it.cond || '') && it.progress && typeof it.progress.now === 'number') v = Math.max(v || 0, it.progress.now); });
    return v;
  }

  /* 랭킹 이름은 「홍○동」 꼴 (서버도 가려 보냄) */
  function maskNm(n) { var a = Array.from(String(n || '').replace(/\(.*?\)/g, '').replace(/\s+/g, '')); if (a.length <= 1) return a.join(''); if (a.length === 2) return a[0] + '○'; return a[0] + new Array(a.length - 1).join('○') + a[a.length - 1]; }
  function rankCard() {
    var me = (O.name || '').trim(), rk = DATA.rk, ch = DATA.ch || {}, show = ch.show !== false;
    if (rk === undefined) return '<div class="card hm-rk is-load" aria-hidden="true"><div class="tx"><small>이번 주 랭킹</small><strong>불러오는 중</strong></div></div>';
    var L = pickList(rk), top = L.top.slice(0, 3), mine = -1;
    L.top.forEach(function (x, i) { if (mine < 0 && me && maskNm(x.name) === maskNm(me)) mine = i; });
    var strong = mine > -1 ? '나 <span class="num">' + (mine + 1) + '</span>위' : (top.length ? 'TOP <span class="num">3</span>' : '첫 도전자를 기다려요');
    var three = top.map(function (x, i) {
      var isMe = i === mine, st = isMe ? ch.state : x.char, off = isMe ? !show : !x.char;
      return '<div class="p' + (i === 0 ? ' p1' : '') + (isMe ? ' me' : '') + '"><i>' + (i + 1) + '</i><div class="ch">' +
        mg(st || null, i === 0 ? 46 : 38, { show: !off, initial: x.ini || initial(x.name), anim: false, shadow: false }) +
        '</div><span>' + (isMe ? '나' : esc(maskNm(x.name))) + '</span></div>';
    }).join('');
    return '<div class="card hm-rk" data-open="rank" role="button" tabindex="0" aria-label="' + L.per + ' 랭킹 보기"><div class="tx"><small>' + L.per + ' 랭킹</small><strong>' + strong + '</strong></div><div class="three">' + three + '</div></div>';
  }

  // EJU 시험일 (JASSO 2027년도 실시요항 — 1회 6/20, 2회 11/14). 지난 날짜는 건너뜀, 다 지나면 카드가 사라짐
  var EJU = [['2027-06-20', '2027년 1회'], ['2027-11-14', '2027년 2회']];
  function ddayCard() {
    var t = new Date(); t.setHours(0, 0, 0, 0);
    for (var i = 0; i < EJU.length; i++) {
      var p = EJU[i][0].split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), left = Math.round((d - t) / 864e5);
      if (left < 0) continue;
      return '<div class="card hm-dday"><div class="tx"><small>EJU ' + EJU[i][1] + '</small><strong>' + (+p[1]) + '월 ' + (+p[2]) + '일 (' + dow(d) + ')</strong></div><b class="num">' + (left ? 'D-' + left : 'D-DAY') + '</b></div>';
    }
    return '';
  }
  /** 내 오답 복습 (qz/review.js): 어제까지 틀려 아직 못 맞힌 문항 수 */
  function reviewCard() {
    var n = DATA.rv ? Math.min(DATA.rv, 20) : 0;
    return n ? '<div class="card hm-mission hm-review"><div class="tile"><i class="ic">' + ic('check') + '</i></div><div class="tx"><small>내 오답 ' + DATA.rv + '문항</small><strong>오답 다시 풀기</strong></div><button class="go" type="button" data-open="review">복습 ' + n + '문항</button></div>' : '';
  }
  function reviewLoad(S, g) {
    var code = O.session && O.session.code, env = O.session && O.session.env;
    if (!window.HubReview || !window.HubSession || !HubSession.tok) return;
    HubSession.tok().then(function (t) {
      if (!t || !t.ok) return null;
      return fetch(S.apiUrl, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ action: 'quizMine', payload: { tok: t.tok, env: env === 'dev' ? 'dev' : 'prod' } }) }).then(function (r) { return r.json(); });
    }).then(function (d) {
      if (g !== gen || !d || !d.ok) return;
      var ok = {}; try { ok = JSON.parse(localStorage.getItem((env === 'dev' ? 'kitaku-dev.' : 'kitaku.') + 'rvok.' + code) || '{}'); } catch (e) {}
      DATA.rv = HubReview.pile(HubReview.fromRows(d.head, d.rows), ok).due.length; render();
    }).catch(function () {});
  }

  /** 질문 게시판 (2026-12-23 선생님): 아직 안 본 내 답변, 없으면 최근 7일의 새 공개 답변. 본 것은 「질문」 탭이 기기에 적어 둠(qna.js markSeen) */
  function qaCard() {
    var qa = DATA.qa, env = O.session && O.session.env, code = O.session && O.session.code;
    if (!qa) return '';
    var seen = []; try { seen = JSON.parse(localStorage.getItem((env === 'prod' ? 'hub.' : 'hub-dev.') + 'qnaSeen.' + code) || '[]'); } catch (e) {}
    var fresh = function (q) { return q.status === '답변' && seen.indexOf(String(q.id)) < 0; };
    var mine = qa.mine.filter(fresh).length, week = ymd(new Date(Date.now() - 7 * 864e5));
    var pub = qa.pub.filter(function (q) { return fresh(q) && String(q.answerAt || '').slice(0, 10) >= week; }).length;
    if (!mine && !pub) return '';
    return '<div class="card hm-mission hm-review hm-qa"><div class="tile"><i class="ic">' + ic('check') + '</i></div><div class="tx"><small>' + (mine ? '내 질문 ' + mine + '개' : '모두의 질문 ' + pub + '개') +
      '</small><strong>' + (mine ? '답변이 도착했어요' : '새 답변이 올라왔어요') + '</strong></div><button class="go" type="button" data-go="qna">보기</button></div>';
  }
  function qaLoad(S, g) {
    if (!S || !S.call) return;
    S.call('qnaList', {}).then(function (r) {
      if (g !== gen || !r || !r.ok || !r.data) return;
      DATA.qa = { mine: r.data.mine || [], pub: r.data.pub || [] }; render();
    }).catch(function () {});
  }

  /** 반 칩 = 과목 + 반 종류 (2027-01-01 선생님: 「화목 20:20」 같은 시간은 빼고). 과목이 아직 없으면 반 종류만 */
  function clsChip(c) {
    if (c.kind === '개념' || c.kind === '단풀') return (c.subj ? c.subj + ' ' : '') + c.kind + '반';
    if (c.kind === '실전') return '실전반';
    return String(c.name || c.kind || '').replace(/\[?[월화수목금토일]+\s*\d{1,2}:\d{2}\]?/g, '').trim() || '특강';
  }

  function render() {
    if (!root) return;
    var view = DATA.view || {}, ch = DATA.ch, name = view.name || O.name || '';   // 인사는 로그인 응답의 내 이름으로(번호 확인 단계의 이름은 「홍○동」처럼 가려져 있음)
    var show = !ch || ch.show !== false, st = ch && ch.state || null;
    var done = missionDoneToday(O.session && O.session.code, name, O.session && O.session.env);
    var todo = todoItems(view, done), left = todo.filter(function (x) { return !x.done; }).length, has = classToday(view);
    var nx = nextItem(ch), sk = streak(ch), star = ch && !ch.local && typeof ch.star === 'number' ? ch.star : null;

    var cls = (view.classes || []).filter(function (c) { return c.current; });
    var hw = [], tests = [];
    cls.forEach(function (c) {
      (c.hw || []).forEach(function (h) { if (!h.done && !h.closed) hw.push({ h: h, c: c }); });   // EJU 기출(답안 입력) 숙제도 (2026-12-23 선생님)
      (c.tests || []).forEach(function (t) { if (!(c.kind === '단풀' && /EJU 기출/.test(t.label))) tests.push({ t: t, c: c }); });   // 단풀반 EJU 기출은 숙제
    });
    hw.sort(function (a, b) { return String(a.h.due || '9').localeCompare(String(b.h.due || '9')); });
    tests.sort(function (a, b) { return String(b.t.at || b.t.date || '').localeCompare(String(a.t.at || a.t.date || '')); });
    var overdue = hw.filter(function (x) { return x.h.overdue; }).length;

    var bar = '<div class="hm-bar"><div class="who"><div class="hello">' + todayTxt() + '</div><div class="name">' + greet() + (name ? ', ' + esc(name) + '님' : '') + '</div>' +
      (cls.length ? '<div class="hm-cls" aria-label="내 반">' + cls.map(clsChip).filter(function (x, i, a) { return a.indexOf(x) === i; }).map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') + '</div>' : '') + '</div><div class="acts">' +
      (star !== null ? '<span class="coin" aria-label="별 ' + star + '"><i class="ic">' + ic('coin') + '</i><span class="num">' + star + '</span></span>' : '') +
      '<button type="button" class="hm-gear" data-open="settings" aria-label="설정">' + (window.HubIcons ? HubIcons.ic('gear') : '⚙') + '</button></div></div>';   // 설정은 위쪽 내 동그라미(허브)에서 — 겹치는 톱니는 뺌(2026-11-30)

    var sayTxt = left ? '이번 주 할 일 <b class="num">' + left + '</b>개 남음' : '이번 주 할 일 끝';
    var todoHtml = '<div class="todo"><small>이번 주 할 일</small><div class="big"><span class="num">' + left + '</span><em>개 남음</em></div><ul>' +
      todo.slice(0, 3).map(function (x) {
        return '<li class="' + (x.done ? 'done' : (x === todo.filter(function (y) { return !y.done; })[0] ? 'now' : '')) + (x.late ? ' late' : '') + '" data-go="' + x.go + '"><i class="dot ' + (x.done ? 'done' : 'yet') + '">' +
          (x.done ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6.2l2.3 2.3 4.7-5" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '') +
          '</i><span>' + esc(x.label) + '</span><b>' + esc(x.sub) + '</b></li>';
      }).join('') + '</ul></div>';
    var scene = show && st && st.bg && st.bg !== 'none' && window.HubMongle && HubMongle.backdrop ? HubMongle.backdrop(st.bg) : '';   // 배경 아이템
    var hero = show
      ? '<div class="card hm-hero' + (scene ? ' has-bg' : '') + (scene.indexOf('data-tone="dark"') >= 0 ? ' hm-on-dark' : '') + '">' + (scene ? '<div class="bd" aria-hidden="true">' + scene + '</div>' : '') + '<button class="say" type="button" data-todo aria-expanded="false" aria-label="오늘 할 일 목록 보기">' + sayTxt + '<i class="chev" aria-hidden="true"></i></button>' +
        // 말풍선을 누르면 남은 일 목록(퇴근 미션 + 마감 지났거나 오늘까지인 숙제)이 펼쳐짐 — 2026-11-30
        '<div class="say-list" hidden><ul>' + (todo.length ? '' : '<li class="done"><span>남은 일이 없어요</span></li>') + todo.map(function (x) {
          return '<li class="' + (x.done ? 'done' : '') + (x.late ? ' late' : '') + '" data-go="' + x.go + '"><i class="dot ' + (x.done ? 'done' : 'yet') + '"></i><span>' + esc(x.label) + '</span><b>' + esc(x.sub) + '</b></li>';
        }).join('') + '</ul></div>' +
        '<button class="dress" type="button" data-open="closet">꾸미기</button><div class="ped"></div>' +
        '<button class="ch" type="button" data-open="closet" aria-label="내 몽글이 꾸미기">' + mg(st, 140, { expr: left ? 'base' : 'happy', anim: true }) + '</button></div>'
      : '<div class="card hm-hero off">' + todoHtml + '</div>';

    var mission = '<div class="card hm-mission"><div class="tile"><i class="ic">' + ic('house') + '</i></div><div class="tx"><small>' + (done || has ? '오늘 할 일' : cls.length && cls.every(function (c) { return c.kind === '개념'; }) ? '혼자 연습' : '오늘은 수업이 없어요') + '</small><strong>' + (done ? '퇴근 미션 마침' : '퇴근 미션') + '</strong></div>' +
      '<button class="go' + (done || !has ? ' sub' : '') + '" type="button" data-go="quiz">' + (done ? '다시 보기' : has ? '시작' : '연습하기') + '</button></div>';

    var next = nx ? '<div class="card hm-next" data-open="closet" role="button" tabindex="0"><div class="rowx"><span>다음 아이템까지</span><b><span class="num">' + nx.left + '</span> 남음</b></div>' +
      '<div class="track"><div class="prog"><i style="width:' + Math.max(4, Math.round(nx.r * 100)) + '%"></i></div><i class="ic">' + ic('gift') + '</i></div>' +
      '<div class="cond">' + esc(nx.name) + (nx.it.cond ? ' · ' + esc(nx.it.cond) : '') + ' <span class="num">' + nx.it.progress.now + '/' + nx.it.progress.goal + '</span></div></div>' : '';

    var stats = (sk !== null || star !== null) ? '<div class="hm-stats">' +
      (sk !== null ? '<div class="card"><i class="ic">' + ic('flame') + '</i><div><small>연속 출석</small><b><span class="num">' + sk + '</span>일</b></div></div>' : '') +
      (star !== null ? '<div class="card"><i class="ic">' + ic('coin') + '</i><div><small>모은 별</small><b><span class="star">★</span> <span class="num">' + star + '</span></b></div></div>' : '') +
      '</div>' : '';

    var hwHtml = !hw.length ? '<div class="hm-empty">제출할 숙제가 없어요</div>' : hw.slice(0, 3).map(function (x) {
      return '<div class="tr' + (x.h.overdue ? ' late' : '') + '"><div class="t"><b>' + esc(x.h.label) + '</b><small>' + esc(x.c.kind || '') + '</small></div><span class="bdg ' + (x.h.overdue ? 'no' : 'yet') + '">' + (x.h.overdue ? '마감 지남' : (x.h.due ? esc(due(x.h.due)) + '까지' : '제출 전')) + '</span></div>';
    }).join('') + (hw.length > 3 ? '<div class="hm-more">외 ' + (hw.length - 3) + '개</div>' : '');
    var tHtml = !tests.length ? '<div class="hm-empty">아직 본 테스트가 없어요</div>' : tests.slice(0, 2).map(function (x) {
      var t = x.t, has = !(t.score === null || t.score === undefined || t.score === '');
      var dd = t.at || (has && t.at === undefined ? t.date : '');   // 성적 노트와 같게 점수 입력일 (2026-12-01 선생님)
      return '<div class="tr"><div class="t"><b>' + esc(t.label) + '</b><small>' + esc(dd ? due(dd) : '') + '</small></div><span class="sc">' +
        (has ? '<span class="num">' + esc(t.score) + '</span><em> / ' + esc(t.total) + '</em>' + (t.total ? '<small class="num">' + pct(+t.score, +t.total) + '%</small>' : '') : '<em>—</em>') + '</span></div>';
    }).join('');

    root.innerHTML = '<div class="hm-in">' + bar +
      '<div class="hm-cols"><div class="hm-a">' + hero + ddayCard() + qaCard() + mission + reviewCard() + next + stats + '</div>' +
      '<div class="hm-b"><div class="hm-rk-slot">' + rankCard() + '</div>' +
        '<section class="card hm-list"><div class="hd"><strong>숙제</strong>' + (overdue ? '<span class="bdg no">마감 지남 ' + overdue + '</span>' : '') + '<button class="more" data-go="grades" type="button">더 보기</button></div>' + hwHtml + '</section>' +
        '<section class="card hm-list"><div class="hd"><strong>최근 테스트</strong><button class="more" data-go="grades" type="button">더 보기</button></div>' + tHtml + '</section>' +
      '</div></div></div>';
  }
  function act(e) {
    var td = e.target.closest && e.target.closest('[data-todo]');
    if (td && root && root.contains(td)) { var l = root.querySelector('.say-list'); if (l) { l.hidden = !l.hidden; td.setAttribute('aria-expanded', String(!l.hidden)); } return; }
    var o = e.target.closest && e.target.closest('[data-open],[data-go]'); if (!o || !root || !root.contains(o)) return;
    var sc = o.getAttribute('data-open'), tab = o.getAttribute('data-go');
    if (sc) { if (O.open) O.open(sc); else if (O.go) O.go(sc === 'rank' ? 'quiz' : 'home'); }
    else if (tab && O.go) O.go(tab);
  }
  function onKey(e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[role="button"][data-open]')) { e.preventDefault(); act(e); } }
  function onChar(e) { if (DATA.ch && e.detail) { DATA.ch.state = e.detail.state || DATA.ch.state; DATA.ch.show = e.detail.show; } render(); }

  function mount(rootEl, o) {
    unmount(); root = rootEl; gen++; var g = gen; O = o || {}; DATA = { view: null, ch: null, rk: undefined };
    root.classList.add('home', 'hub-ui');
    root.innerHTML = '<div class="hm-load"><span class="hm-spin" aria-hidden="true"></span><span>불러오는 중</span></div>';
    root.addEventListener('click', act); root.addEventListener('keydown', onKey);
    window.addEventListener('hub:char', onChar);
    var S = O.session;
    Promise.all([S.view(), S.char ? S.char() : Promise.resolve({ ok: true, data: null })]).then(function (rs) {
      if (g !== gen) return;
      var r = rs[0];
      if (!r.ok) { root.innerHTML = '<div class="hm-err"><p>' + esc(r.error || '불러오지 못했어요.') + '</p><button class="go" type="button" data-retry>다시 불러오기</button></div>'; var b = root.querySelector('[data-retry]'); if (b) b.onclick = function () { mount(rootEl, o); }; return; }
      DATA.view = r.data; DATA.ch = rs[1] && rs[1].data || null; render(); reviewLoad(S, g); qaLoad(S, g);
      rankLoad(S.apiUrl).then(function (d) { if (g !== gen) return; DATA.rk = d; var s = root.querySelector('.hm-rk-slot'); if (s) s.innerHTML = rankCard(); });
    });
  }
  /** 다시 그리기 (허브가 홈 탭으로 돌아올 때 — 오늘 미션 마침 여부 갱신) */
  function refresh() { if (root && DATA.view) render(); }
  function unmount() {
    gen++;
    if (root) { root.removeEventListener('click', act); root.removeEventListener('keydown', onKey); root.innerHTML = ''; root.classList.remove('home', 'hub-ui'); }
    window.removeEventListener('hub:char', onChar); root = null;
  }
  window.HubHome = { mount: mount, unmount: unmount, refresh: refresh, _mg: mg, _initial: initial };
})();
