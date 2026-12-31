/* 허브 안에서 바로 그려지는 「내 성적」 학생 화면 (성적 노트 학생 화면의 네이티브 모듈, 2026-11-24).
 * 사용: HubGrades.mount(rootEl, { code, name, apiUrl, env }) / HubGrades.unmount()
 *   code    이미 확인된 번호 (서버 login 요청을 보내 화면을 그림)
 *   name    번호 확인 때 알게 된 이름 — 서버 응답이 오기 전 제목에 임시로 씀 (선택)
 *   apiUrl  서버 주소 (Supabase Edge Function). 비면 미리보기(mock.js 가 있을 때만)
 *   env     'dev' | 'prod' — 기기 번호 저장 키 구분 (기본 'dev')
 *   demo    true 면 서버 없이 window.SeisekiMock(mock.js + core.js + logic.js 필요)으로 동작
 *   onAuthError(msg)  서버가 번호를 못 찾겠다고 할 때(퇴원·차단 등) 허브가 로그인 화면으로 돌리게 부름 (선택)
 * 규칙·계산은 서버(logic.js)가 하고 이 파일은 그리기만 한다. CSS 는 gr.css (전부 .gr 아래). 전역에는 window.HubGrades 하나만 둠. */
(function () {
  'use strict';
  var root = null, gen = 0, opts = null, demo = false, apiUrl = '', env = 'dev';
  var view = null, code = '', tok = '', kindSel = '', subjSel = '', wkSel = '', tmSel = '', tmKey = '', busy = false, pracList = null, TIPS = [], TOPS = [], GID = 0;
  var timers = [], listeners = [];

  /* ---------- 작은 도우미 (api.js 의 UI 와 같은 동작, 전역을 안 씀) ---------- */
  function $(s, r) { return (r || root).querySelector(s); }
  function all(s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function monthLabel(m) { var p = String(m).split('-'); return p.length === 2 ? p[0] + '년 ' + (+p[1]) + '월' : m; }
  function dateLabel(d) { var p = String(d).split('-'); return p.length >= 3 ? (+p[1]) + '/' + (+p[2]) : d; }
  /** core.js fmtDue: 'YYYY-MM-DD HH:MM' → 「10/24(토) 15:00」 */
  function fmtDue(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(s === null || s === undefined ? '' : String(s));
    if (!m) return '';
    return (+m[2]) + '/' + (+m[3]) + '(' + '일월화수목금토'.charAt(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()) + ')' + (m[4] && m[4] !== '00:00' ? ' ' + m[4] : '');
  }
  /** core.js hashDist·sameHash: 사진 지문(16진수 64자) 비교 — 20비트 이하 차이면 같은 사진 */
  function sameHash(a, b) {
    a = String(a || ''); b = String(b || '');
    if (!/^[0-9a-f]{64}$/.test(a) || !/^[0-9a-f]{64}$/.test(b)) return false;
    var n = 0;
    for (var i = 0; i < 64; i++) { var x = parseInt(a.charAt(i), 16) ^ parseInt(b.charAt(i), 16); while (x) { n += x & 1; x >>= 1; } }
    return n <= 20;
  }
  function on(target, ev, fn, o) { target.addEventListener(ev, fn, o); listeners.push([target, ev, fn, o]); }
  function vw() { return (root && root.clientWidth) || window.innerWidth; }
  /** 허브 안에서는 화면 전체가 아니라 안쪽 칸이 스크롤될 수 있음 — 가장 가까운 스크롤 칸을 찾아 씀 */
  function scroller() {
    var e = root && root.parentElement;
    while (e && e !== document.documentElement) { var o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.scrollHeight > e.clientHeight + 1) return e; e = e.parentElement; }
    return null;
  }
  function getY() { var s = scroller(); return s ? s.scrollTop : window.scrollY; }
  function setY(y) { var s = scroller(); if (s) s.scrollTop = y; else window.scrollTo(0, y); }
  function setBusy(btn, on, label) { busy = on; btn.disabled = on; if (label) btn.textContent = label; }

  /* ---------- 서버 호출 (api.js 와 같은 방식: text/plain POST, 기기 번호 dev) ---------- */
  function deviceId() {
    try {
      var k = env === 'dev' ? 'seiseki-dev.device' : 'seiseki.device';   // 옛 성적 노트 화면과 같은 키 — 같은 기기로 셈
      var d = localStorage.getItem(k);
      if (!d) { d = Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem(k, d); }
      return d;
    } catch (e) { return 'nostore'; }
  }
  function call(action, payload) {
    payload = Object.assign({ dev: deviceId() }, payload || {});
    if (demo) {
      if (!window.SeisekiMock) return Promise.resolve({ ok: false, error: '미리보기 데이터(mock.js)가 없어요.' });
      return window.SeisekiMock.api(action, payload);
    }
    return fetch(apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, payload: payload }) })
      .then(function (r) { return r.ok ? r.json() : { ok: false, error: '서버 응답 오류 (' + r.status + ')' }; })
      .catch(function () { return { ok: false, error: '인터넷 연결을 확인하고 다시 시도해 주세요.' }; });
  }
  /** 숙제 제출 요청: 로그인 열쇠(tok)가 없거나 지났으면 다시 로그인하고 한 번 더 보냄 */
  function stuCall(action, payload) {
    function go() { return call(action, Object.assign({ tok: tok }, payload)); }
    return (tok ? go() : Promise.resolve({ ok: false, needLogin: true })).then(function (r) {
      if (!r.needLogin) return r;
      return call('login', { code: code, auto: 1 }).then(function (l) {
        if (!l.ok) return l;
        tok = l.data.tok || ''; return go();
      });
    });
  }

  /* ---------- 틀 ---------- */
  var SKELETON =
    '<div class="gr-demo" id="gr-demo" hidden>미리보기 모드예요. 실제 성적이 아니고, 사진도 저장되지 않아요.</div>' +
    '<section id="gr-login" class="gr-state" role="status"></section>' +
    '<section id="gr-app" hidden>' +
      '<div class="gr-head"><div class="gr-who"><div class="gr-ttl"><h1 class="title">성적 노트</h1><span class="gr-mg" id="gr-mg" aria-hidden="true" hidden></span></div>' +
        '<p class="sub"><span id="gr-nm"></span>님 · <span id="gr-idshow"></span></p></div>' +
      '<button id="gr-refresh" class="linkbtn" type="button">새로고침</button></div>' +
      '<div id="gr-modes" class="seg modes" role="tablist" aria-label="보기"></div>' +
      '<div id="gr-tabs" class="tabsrow" role="tablist" aria-label="내 과목"></div>' +
      '<div id="gr-months" class="tabsrow months" aria-label="달"></div>' +
      '<div id="gr-panel"></div>' +
    '</section>';

  /** 제목 옆 작은 몽글이 (허브에 HubMongle·HubSession.char 가 있을 때만, 캐릭터를 끈 학생은 안 그림). 공부 화면이라 움직임 없이 */
  function drawMongle(d) {
    var el = root && $('#gr-mg'); if (!el) return;
    function paint(x) {
      if (!root || !el.isConnected) return;
      var st = x && (x.state || (x.data && x.data.state)), sh = x && (x.show !== undefined ? x.show : x.data && x.data.show);
      if (!window.HubMongle || sh === false || (x && x.ok === false)) { el.innerHTML = ''; el.hidden = true; return; }
      try { if (HubMongle.mount) HubMongle.mount(); el.innerHTML = HubMongle.svg(st || null, 36, { expr: 'base', anim: false, shadow: false }); el.hidden = false; }
      catch (e) { el.innerHTML = ''; el.hidden = true; }
    }
    if (d) return paint(d);
    if (opts && opts.char) return paint({ state: opts.char.state, show: true });   // 강사 미리보기: 내 몽글이가 아니라 그 학생 것
    if (!window.HubMongle || !window.HubSession || typeof HubSession.char !== 'function') { el.hidden = true; return; }
    var g = gen;
    Promise.resolve(HubSession.char()).then(function (r) { if (g === gen) paint(r); }, function () { el.hidden = true; });
  }

  function showState(html) { $('#gr-login').innerHTML = html; $('#gr-login').hidden = false; $('#gr-app').hidden = true; }
  function showLoading() {
    showState('<div class="gr-skel"><i class="s1"></i><i class="s2"></i><div class="gr-skt"><i></i><i></i><i></i><i></i></div><i class="s3"></i></div><p class="gr-loadmsg">내 성적을 불러오는 중…</p>');
  }
  function showError(msg) {
    showState('<div class="card gr-err"><p class="msg err" role="alert">' + esc(msg) + '</p><button class="btn" type="button" id="gr-retry">다시 불러오기</button></div>');
    $('#gr-retry').onclick = function () { firstLoad(); };
  }

    /** quiet: 이미 그려 둔 화면을 두고 뒤에서 새로 불러올 때 (새로고침 버튼 · 자동 갱신) */
  function login(quiet) {
    var g = gen, btn = $('#gr-refresh');
    if (busy && quiet) return Promise.resolve();
    if (quiet) btn.textContent = '새로 불러오는 중…';
    return call('login', { code: code, auto: quiet ? 1 : 0 }).then(function (r) {
      if (g !== gen) return r;   // 그 사이에 unmount·다시 mount 됨
      btn.textContent = '새로고침';
      if (r.ok && r.dver) dver = r.dver;
      if (!r.ok) {
        if (quiet && !/번호|없는/.test(r.error)) return r;   // 인터넷이 잠깐 끊긴 것: 그려 둔 화면을 그대로 둠
        view = null;
        showError(r.error || '불러오지 못했어요.');
        if (/번호|없는/.test(r.error || '') && opts && typeof opts.onAuthError === 'function') opts.onAuthError(r.error);
        return r;
      }
      tok = r.data.tok || '';
      if (!(quiet && $('#gr-panel .up'))) show(r.data);   // 사진 올리는 중이면 화면을 다시 그리지 않음 (제출하면 새로 그려짐)
      return r;
    });
  }
  function firstLoad() {
    // 허브가 방금 받은 내 로그인 응답이 있으면 그것으로 바로 그림 (같은 번호일 때만) — 탭을 열 때마다 로그인이 한 번 더 나가던 것 (2026-12-01)
    var hv = window.HubSession && typeof HubSession.fresh === 'function' ? HubSession.fresh(60000) : null;
    if (hv && hv.tok && String(hv.code || '').toUpperCase() === String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')) { tok = hv.tok; show(hv); return Promise.resolve({ ok: true, data: hv }); }
    showLoading(); return login(false);
  }

  /** 이번 달 (한국 시간). 선생님이 다음 달 시험·숙제를 미리 등록해 둬도 학생에게는 그 달이 시작되기 전까지 안 보이게 */
  /* 이번 달 = 서버가 준 수업 기준 달(달력 개강~종강, 2026-12-01). 없으면 달력상 이번 달 (한국 시간) */
  var CM = '';
  function thisMonth() { if (CM) return CM; var d = new Date(Date.now() + 9 * 3600 * 1000); return d.toISOString().slice(0, 7); }
  function show(data) {
    CM = /^\d{4}-\d{2}$/.test(String(data && data.courseMonth || '')) ? data.courseMonth : '';
    var tm = thisMonth();
    (data.classes || []).forEach(function (c) {
      c.tests = (c.tests || []).filter(function (t) { return !t.month || t.month <= tm; });
      c.hw = (c.hw || []).filter(function (h) { return !h.month || h.month <= tm; });
      // 개념·단풀반 「EJU 기출」은 숙제 (단풀 2026-12-01, 개념 2026-12-17 선생님) — 테스트 목록·평균·그래프에서 빼고, 숙제 줄의 틀린 문항 표시에만 씀(c.prac)
      if (kindOf(c) === '단풀' || kindOf(c) === '개념') {
        var isPrac = function (t) { return /EJU 기출/.test(t.label); };
        c.prac = (c.prac || []).concat(c.tests.filter(isPrac));
        c.tests = c.tests.filter(function (t) { return !isPrac(t); });
      }
    });
    view = data;
    $('#gr-nm').textContent = view.name;
    $('#gr-idshow').textContent = view.code;
    $('#gr-login').hidden = true; $('#gr-app').hidden = false;
    renderTabs();
  }

  var SUBJS = { '경제': '경제', '정치': '정치', '지리': '지리', '현사': '현대사회', '현대사회': '현대사회', '세계사': '역사', '역사': '역사', '일본사': '일본사' };
  var KIND_COLOR = { '개념': 'var(--me)', '단풀': 'var(--orange)', '실전': 'var(--green)' };
  /** 과목마다 그래프 색 — 수업 자료(개념·단풀 PPT·워드)의 과목색과 같게 (2026-10-21) */
  var SUBJ_COLOR = { '경제': '#5A6FD6', '정치': '#FC5230', '지리': '#5F9467', '현대사회': '#2E9ED8', '역사': '#D99A00', '일본사': '#64748B', '실전 (EJU)': '#10B981', '기타': '#94A3B8' };
  function subjColor(sj) { return SUBJ_COLOR[sj] || '#94A3B8'; }
  /** 과목 색: 개념반은 진하게·단풀반은 연하게 (과목이 없으면 반 색) */
  function toneOf(k, sj) {
    if (!sj) return KIND_COLOR[k] || 'var(--me)';
    var base = subjColor(sj);
    return k === '단풀' ? 'color-mix(in srgb, ' + base + ' 50%, #fff)' : base;   // 단풀반은 같은 과목색을 연하게 (다크 모드에서도 밝게)
  }
  function kindOf(c) { return c.kind || ({ GN: '개념', DP: '단풀', SJ: '실전' })[String(c.code).split('-')[0]] || ''; }
  function hwName(l) { return String(l).replace(/일문일답$/, '숙제'); }   // 학생 화면: 「경제 1주차 일문일답」→「경제 1주차 숙제」(2026-12-03 선생님). 저장된 이름은 그대로(답지 연결용)
  function subjOfT(c, t) { return kindOf(c) === '실전' ? '실전 (EJU)' : (SUBJS[String(t.label).split(' ')[0]] || '기타'); }
  /** 반 평균 정답률 — 누적 평균처럼 소수 첫째 자리까지 (%) */
  function pct1(a, t) { return t ? Math.round(a / t * 1000) / 10 : 0; }
  function pct(a, t) { return t ? Math.round(a / t * 100) : 0; }
  /** 같은 달 안에서 1주차 → 2주차 → … → 월말 순서 */
  function rank(t) { var m = /(\d+)\s*주차/.exec(t.label); return m ? +m[1] : (/월말/.test(t.label) ? 90 : 50); }
  function order(a, b) { return (a.t.month || '').localeCompare(b.t.month || '') || (a.t.date || '').localeCompare(b.t.date || '') || rank(a.t) - rank(b.t) || String(a.t.label).localeCompare(String(b.t.label)); }
  /** 그래프 아래에 쓸 짧은 이름: 과목명은 빼고 (「역사 1주차」 → 「1주차」, 「EJU 2024(2)」 → 「2024(2)」) */
  function shortLabel(t) {
    var s = String(t.label).replace(/^(경제|정치|지리|현사|현대사회|세계사|역사|일본사)\s*/, '');
    var m = /^EJU\s*(\d{4})\s*(?:\((\d)\)|-(\d))?$/.exec(s);
    if (m) return m[1] + (m[2] || m[3] ? '-' + (m[2] || m[3]) : '');           // EJU 2011(2) → 2011-2
    m = /Final\s*\(?\s*(\d+\s*-\s*\d+)/i.exec(s); if (m) return 'Final ' + m[1].replace(/\s/g, '');   // 啓程 Final(7-10회) → Final 7-10
    return s.replace(/^啓程\s*/, '啓程 ');
  }
  /** 점수가 들어간 시험 전부 (반 정보 붙여서) */
  function allTaken() {
    var out = [];
    view.classes.forEach(function (c) { c.tests.forEach(function (t) { if (t.score !== null) out.push({ c: c, t: t, kind: kindOf(c), subj: subjOfT(c, t) }); }); });
    return out.sort(order);
  }
  function avgPct(list) { return list.length ? Math.round(list.reduce(function (s, x) { return s + x.t.score / x.t.total; }, 0) / list.length * 100) : null; }
  /** 같은 시험 누적 평균(지금까지 본 모든 학생·모든 달)보다 몇 %p 위/아래인지. 그달 반 평균은 그달 학생 수준에 흔들려서 안 씀 */
  function gapPct(list) {
    var xs = list.filter(function (x) { return x.t.cum && x.t.total; });
    if (!xs.length) return null;
    return Math.round(xs.reduce(function (s, x) { return s + (x.t.score / x.t.total * 100 - x.t.cum.pct); }, 0) / xs.length);
  }
  function cumAvg(list) { var xs = list.filter(function (x) { return x.t.cum; }); return xs.length ? Math.round(xs.reduce(function (s, x) { return s + x.t.cum.pct; }, 0) / xs.length) : null; }
  function tile(label, val, unit, cls, note, color, attr) {
    return '<div class="tile' + (cls ? ' ' + cls : '') + '"' + (attr || '') + '><span>' + label + '</span><b' + (color ? ' style="color:' + color + '"' : '') + '>' + (val === null || val === undefined ? '-' : val + (unit ? '<small>' + unit + '</small>' : '')) + '</b>' + (note ? '<em>' + note + '</em>' : '') + '</div>';
  }
  function gapText(g) { return g === null ? '' : (g > 0 ? '누적 평균보다 ' + g + '%p 높아요' : g < 0 ? '누적 평균보다 ' + (-g) + '%p 낮아요' : '누적 평균과 같아요'); }

  /* ---------- 등수에 마우스를 올리면(휴대폰은 누르면) 1~5등 (2026-12-05 선생님): 성만 · 맞은 개수 · 환산점수. 서버가 가려서 보냄 ---------- */
  function topAttr(list, head, total) { if (!list || !list.length) return ''; TOPS.push({ list: list, head: head, total: total }); return ' data-top="' + (TOPS.length - 1) + '" tabindex="0"'; }
  function topHtml(d) {
    return '<b>' + esc(d.head) + '</b><table>' + d.list.map(function (x) {
      var conv = x.conv !== null && x.conv !== undefined ? Math.round(x.conv) + '점' : '';
      return '<tr' + (x.me ? ' class="me"' : '') + '><td>' + x.rank + '등</td><td>' + (x.me ? '나' : esc(x.name)) + '</td>' +
        (d.total ? '<td>' + x.score + ' / ' + d.total + '개</td><td>' + conv + '</td>' : '<td>평균 ' + conv + '</td><td>시험 ' + x.tests + '개</td>') + '</tr>';
    }).join('') + '</table>';
  }
  function hideTop() { var p = root && root.querySelector('.tpop'); if (p) p.hidden = true; }
  function showTop(host) {
    var d = TOPS[+host.getAttribute('data-top')]; if (!d) return;
    var p = root.querySelector('.tpop');
    if (!p) { p = document.createElement('div'); p.className = 'tpop'; p.setAttribute('role', 'tooltip'); root.appendChild(p); }
    p.innerHTML = topHtml(d); p.hidden = false;
    var rb = root.getBoundingClientRect(), hb = host.getBoundingClientRect();
    // 허브에서는 root 자체가 스크롤 칸(.hub-pane)이라 스크롤한 만큼 더해야 함 (2026-12-05: 화면 밖 위쪽에 떠서 안 보였음)
    p.style.left = Math.max(8, Math.min(hb.left - rb.left + root.scrollLeft, root.clientWidth - p.offsetWidth - 8)) + 'px';
    p.style.top = (hb.bottom - rb.top + root.scrollTop + 6) + 'px';
  }
  function bindTop() {
    function host(e) { return e.target && e.target.closest ? e.target.closest('[data-top]') : null; }
    on(root, 'mouseover', function (e) { var h = host(e); if (h) showTop(h); });
    on(root, 'mouseout', function (e) { var h = host(e); if (h && !h.contains(e.relatedTarget)) hideTop(); });
    on(root, 'focusin', function (e) { var h = host(e); if (h) showTop(h); });
    on(root, 'focusout', hideTop);
    on(document, 'click', function (e) { var h = host(e); if (h && root && root.contains(h)) showTop(h); else hideTop(); }, true);
  }

  /* ---------- 그래프 + 마우스를 올리면(휴대폰은 누르면) 점수 말풍선 ---------- */
  function tipHtml(it) {
    return '<b>' + esc(it.title) + '</b>' + (it.m ? '<span class="tm">' + esc(monthLabel(it.m)) + '</span>' : '') +
      '<div><i style="background:' + it.col + '"></i>내 점수 <b>' + (it.sc !== undefined ? it.sc + '/' + it.tot + ' · ' : '') + it.p + '%</b></div>' +
      (it.av !== null && it.av !== undefined && it.tot ? '<div><i class="av"></i>' + (it.real ? '실전반' : '우리반') + ' 평균 ' + pct1(it.av, it.tot) + '%</div>' : '') +
      (it.cum ? '<div><i class="cu"></i>누적 평균 ' + it.cum.pct + '%' + (it.cum.n ? ' <small>(' + it.cum.n + '명)</small>' : '') + '</div>' : '');
  }
  function hit(x, w, H, it) { TIPS.push(it); return '<rect class="hit" x="' + x + '" y="0" width="' + w + '" height="' + H + '" fill="transparent" data-tip="' + (TIPS.length - 1) + '"/>'; }
  function bindTips(root) {
    all('.chartwrap', root).forEach(function (w) {
      var tip = document.createElement('div'); tip.className = 'ctip'; tip.hidden = true; w.appendChild(tip);
      var guide = w.querySelector('.guide');
      function show(r) {
        var it = TIPS[+r.getAttribute('data-tip')]; if (!it) return;
        tip.innerHTML = tipHtml(it); tip.hidden = false;
        var wb = w.getBoundingClientRect(), rb = r.getBoundingClientRect(), cx = rb.left + rb.width / 2 - wb.left + w.scrollLeft;
        var left = Math.max(4 + w.scrollLeft, Math.min(cx - tip.offsetWidth / 2, w.scrollLeft + w.clientWidth - tip.offsetWidth - 4));
        tip.style.left = left + 'px'; tip.style.top = '4px';
        if (guide) { var svg = w.querySelector('svg'), sc = svg.viewBox.baseVal.width / svg.getBoundingClientRect().width; guide.setAttribute('x1', (cx - (svg.getBoundingClientRect().left - wb.left + w.scrollLeft)) * sc); guide.setAttribute('x2', guide.getAttribute('x1')); guide.style.display = ''; }
      }
      all('.hit', w).forEach(function (r) {
        r.addEventListener('mouseenter', function () { show(r); });
        r.addEventListener('click', function () { show(r); });
      });
      w.addEventListener('mouseleave', function () { tip.hidden = true; if (guide) guide.style.display = 'none'; });
    });
  }
  function svgBox(half) {
    var pw = ($('#gr-panel') && $('#gr-panel').clientWidth) || vw() - 32, pad = vw() <= 480 ? 36 : 44;
    return Math.max(260, Math.round((half && vw() > 860 ? (pw - 14) * 1.35 / 2.35 : pw) - pad));
  }

  /** 꺾은선 그래프. items: [{p 내 정답률, cum 누적 평균, s 계열(과목), col 색, lab, m 달, title, sc, tot, av}]
   *  점은 과목 색, 점선은 같은 시험 누적 평균 */
  function chartX(items, half) {
    if (!items.length) return '<p class="empty">아직 입력된 점수가 없어요.</p>';
    var series = []; items.forEach(function (it) { if (series.indexOf(it.s) < 0) series.push(it.s); });
    var n = items.length, fs = vw() > 860 ? 12 : 10;
    var W = Math.max(svgBox(half), n * 46), H = fs === 12 ? 230 : 190, L = 34, R = 26, T = 14, B = fs * 4;
    function x(i) { return n === 1 ? L + (W - L - R) / 2 : L + i * (W - L - R) / (n - 1); }
    function y(p) { return T + (100 - Math.min(100, p)) * (H - T - B) / 100; }
    var gid = 'gr-g' + (++GID);
    var s = '<div class="chartwrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" style="min-width:' + Math.min(W, n * 40) + 'px" role="img" aria-label="시험별 정답률">';
    [0, 50, 100].forEach(function (g) {
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="var(--line)" stroke-width="1.5" stroke-linecap="round"/>';
      s += '<text x="' + (L - 8) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="' + fs + '" fill="var(--muted)">' + g + '</text>';
    });
    s += '<line class="guide" x1="0" x2="0" y1="' + T + '" y2="' + y(0) + '" stroke="var(--line)" stroke-width="2" style="display:none"/>';
    items.forEach(function (it, i) {
      s += '<text x="' + x(i) + '" y="' + (H - fs * 2.2) + '" text-anchor="middle" font-size="' + fs + '" fill="var(--muted)">' + esc(it.lab) + '</text>';
      if (it.m && (i === 0 || items[i - 1].m !== it.m)) s += '<text x="' + x(i) + '" y="' + (H - fs * 0.6) + '" text-anchor="middle" font-size="' + fs + '" font-weight="800" fill="var(--ink2)">' + monthAxis(it.m) + '</text>';
    });
    // 내 점수 선 아래 옅은 면 (계열이 하나일 때만 — 여러 과목이면 겹쳐 지저분함)
    if (series.length === 1 && n > 1) {
      var c1 = items[0].col;
      s += '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c1 + '" stop-opacity=".22"/><stop offset="1" stop-color="' + c1 + '" stop-opacity="0"/></linearGradient></defs>';
      s += '<path d="M' + items.map(function (it, i) { return x(i) + ' ' + y(it.p); }).join('L') + 'L' + x(n - 1) + ' ' + y(0) + 'L' + x(0) + ' ' + y(0) + 'Z" fill="url(#' + gid + ')"/>';
    }
    var cu = items.map(function (it, i) { return it.cum ? x(i) + ',' + y(it.cum.pct) : null; });
    if (n > 1 && cu.filter(Boolean).length > 1) s += '<polyline points="' + cu.filter(Boolean).join(' ') + '" fill="none" stroke="var(--avg)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="5 6"/>';
    items.forEach(function (it, i) { if (it.cum) s += '<circle cx="' + x(i) + '" cy="' + y(it.cum.pct) + '" r="2.5" fill="var(--avg)"/>'; });
    var lastPt = null;
    series.forEach(function (key) {
      var pts = []; items.forEach(function (it, i) { if (it.s === key) pts.push([x(i), y(it.p), it, i]); });
      var col = pts[0][2].col;
      // 같은 과목끼리만 잇되, 사이에 다른 과목이 끼면 끊어서 그림
      var seg = [];
      function line() { if (seg.length > 1) s += '<polyline points="' + seg.join(' ') + '" fill="none" stroke="' + col + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'; }
      pts.forEach(function (p, k) {
        if (k && p[3] !== pts[k - 1][3] + 1) { line(); seg = []; }
        seg.push(p[0] + ',' + p[1]);
      });
      line();
      pts.forEach(function (p) {
        if (p[3] === n - 1) { lastPt = p; return; }
        s += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="5" fill="' + col + '" stroke="var(--surface)" stroke-width="2.5"/>';
      });
    });
    // 마지막(가장 최근) 점 강조 + 정답률 말풍선
    if (lastPt) {
      var lc = lastPt[2].col, lx = lastPt[0], ly = lastPt[1], lt = lastPt[2].p + '%', lw = 12 + lt.length * (fs * 0.62), bx = Math.max(2, Math.min(W - lw - 2, lx - lw / 2)), by = ly - 30 < 0 ? ly + 12 : ly - 30;
      s += '<circle cx="' + lx + '" cy="' + ly + '" r="11" fill="' + lc + '" opacity=".18"/>';
      s += '<circle cx="' + lx + '" cy="' + ly + '" r="7" fill="' + lc + '" stroke="var(--surface)" stroke-width="2.5"/>';
      s += '<rect x="' + bx + '" y="' + by + '" width="' + lw + '" height="' + (fs + 7) + '" rx="' + ((fs + 7) / 2) + '" fill="var(--ink)"/>';
      s += '<text x="' + (bx + lw / 2) + '" y="' + (by + fs + 1.5) + '" text-anchor="middle" font-size="' + fs + '" font-weight="800" fill="var(--surface)">' + lt + '</text>';
    }
    var slot = n === 1 ? W - L - R : (W - L - R) / (n - 1);
    items.forEach(function (it, i) { s += hit(Math.max(0, x(i) - slot / 2), slot, H, it); });
    s += '</svg></div><div class="legend">';
    series.forEach(function (key) { var c0 = items.filter(function (it) { return it.s === key; })[0].col; s += '<span><i style="background:' + c0 + '"></i>' + esc(series.length === 1 ? '내 정답률' : key) + '</span>'; });
    s += '<span><i class="a"></i>누적 평균</span><span class="hint">점에 마우스를 올리면(휴대폰은 누르면) 점수가 나와요</span>';
    return s + '</div>';
  }
  /** 막대그래프 (단풀반: 달마다 월말 하나). 막대는 과목 색, 가로 점선은 누적 평균 */
  function barsX(items, half) {
    if (!items.length) return '<p class="empty">아직 입력된 점수가 없어요.</p>';
    var n = items.length, fs = vw() > 860 ? 12 : 10;
    var W = Math.max(svgBox(half), n * 64), H = fs === 12 ? 230 : 190, L = 34, R = 10, T = 20, B = fs * 4;
    var slot = (W - L - R) / n, bw = Math.min(46, slot * 0.55);
    function y(p) { return T + (100 - Math.min(100, p)) * (H - T - B) / 100; }
    var s = '<div class="chartwrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="월말 정답률">';
    [0, 50, 100].forEach(function (g) {
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="var(--line)" stroke-width="1.5" stroke-linecap="round"/>';
      s += '<text x="' + (L - 8) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="' + fs + '" fill="var(--muted)">' + g + '</text>';
    });
    var subs = [];
    items.forEach(function (it, i) {
      var cx = L + slot * i + slot / 2, top = y(it.p);
      if (subs.indexOf(it.s) < 0) subs.push(it.s);
      s += '<rect x="' + (cx - bw / 2) + '" y="' + top + '" width="' + bw + '" height="' + (y(0) - top) + '" rx="' + Math.min(10, bw / 3) + '" fill="' + it.col + '"/>';
      s += '<text x="' + cx + '" y="' + (top - 5) + '" text-anchor="middle" font-size="' + fs + '" font-weight="700" fill="var(--ink2)">' + it.p + '</text>';
      if (it.cum) s += '<line x1="' + (cx - bw / 2 - 6) + '" x2="' + (cx + bw / 2 + 6) + '" y1="' + y(it.cum.pct) + '" y2="' + y(it.cum.pct) + '" stroke="var(--ink2)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 4"/>';
      s += '<text x="' + cx + '" y="' + (H - fs * 2.2) + '" text-anchor="middle" font-size="' + fs + '" fill="var(--muted)">' + esc(it.lab) + '</text>';
      s += '<text x="' + cx + '" y="' + (H - fs * 0.6) + '" text-anchor="middle" font-size="' + fs + '" font-weight="700" fill="var(--ink2)">' + monthAxis(it.m) + '</text>';
      s += hit(L + slot * i, slot, H, it);
    });
    s += '</svg></div><div class="legend">' + subs.map(function (sj) { var c0 = items.filter(function (it) { return it.s === sj; })[0].col; return '<span><i class="sq" style="background:' + c0 + '"></i>' + esc(sj) + '</span>'; }).join('') +
      '<span><i class="a ink"></i>누적 평균</span><span class="hint">막대에 마우스를 올리면(휴대폰은 누르면) 점수가 나와요</span></div>';
    return s;
  }
  function itemsOf(list, seriesFn, labFn) {
    return list.map(function (x) {
      var sj = x.subj || subjOfT(x.c, x.t), ser = seriesFn ? seriesFn(x) : sj;
      return { p: pct(x.t.score, x.t.total), s: ser, col: x.kind ? toneOf(x.kind, sj) : subjColor(sj),
        lab: labFn ? labFn(x) : shortLabel(x.t), m: x.t.month, title: (x.kind ? x.kind + '반 ' : '') + x.t.label, sc: x.t.score, tot: x.t.total, av: x.t.avg, cum: x.t.cum, real: x.kind === '실전' };
    });
  }

  /* ---------- 보기: 반 종류(개념·단풀·실전) → 과목. 달은 과목 화면 안에서 묶어 보여 줌 ---------- */
  var KINDS = ['개념', '단풀', '실전'];
  /** 묶는 기준: 개념·단풀은 과목(시험·숙제 이름 첫 낱말), 실전은 D·E */
  function grpOf(c, x) { return kindOf(c) === '실전' ? '실전반' : (SUBJS[String(x.label).split(' ')[0]] || '기타'); }   // 실전반은 D·E 를 하나로 (2026-10-22 사용자)
  /** 들은 달 — 연도까지: 「2026년 2·6·10월」 (해가 다르면 「2025년 11월 · 2026년 2·6월」, 한 해에 5달 넘으면 「2026년 2~10월 · 9달」) */
  function monthsText(ms) {
    ms = ms.slice().sort(); if (!ms.length) return '';
    var by = {}, ys = [];
    ms.forEach(function (m) { var y = m.slice(0, 4); if (!by[y]) { by[y] = []; ys.push(y); } by[y].push(+m.slice(5)); });
    return ys.map(function (y) {
      var l = by[y];
      return y + '년 ' + (l.length > 4 ? l[0] + '~' + l[l.length - 1] + '월 · ' + l.length + '달' : l.join('·') + '월');
    }).join(' · ');
  }
  function monthShort(m) { return monthLabel(m); }
  /** 그래프 아래 달 표시(좁음): 「26.10」 — 연도 두 자리 + 월 */
  function monthAxis(m) { return m.slice(2, 4) + '.' + m.slice(5); }
  /** 반 종류 하나의 과목들: 지금 듣는 과목 먼저, 그다음 최근에 들은 순 */
  function subjList(k) {
    var m = {}, tm = thisMonth(), out = [];
    view.classes.forEach(function (c) {
      if (kindOf(c) !== k) return;
      var items = c.tests.concat(c.hw);
      if (k === '실전' && !items.length && c.current !== false) items = [{ label: '', month: tm }];   // 실전반은 첫 시험 전이어도 보이게
      items.forEach(function (x) {
        var s = grpOf(c, x), mo = x.month || '', e = m[s] || (m[s] = { s: s, last: '', now: false, time: '', ms: [] });
        if (mo && e.ms.indexOf(mo) < 0) e.ms.push(mo);
        if (mo >= e.last) e.last = mo;
        if (c.current !== false && c.time) { e.time = c.time; e.cur = true; } else if (!e.cur && mo >= e.last) e.time = c.time || '';   // 지금 듣는 반의 요일시간
        if (c.current !== false && mo === tm) e.now = true;
      });
    });
    Object.keys(m).forEach(function (s) { out.push(m[s]); });
    return out.sort(function (a, b) { return (b.now - a.now) || b.last.localeCompare(a.last); });
  }
  /** 보기: 「과목」(개념반+단풀반을 과목으로 합침) / 「실전」 / 「요약」 */
  var MODES = [['과목', '과목별'], ['실전', '실전반']];
  function kindsOfMode(m) { return m === '과목' ? ['개념', '단풀'] : [m]; }
  /** 그 보기의 칩: 과목(개념·단풀 합침) 또는 실전 D·E */
  function chips(mode) {
    var m = {}, out = [];
    kindsOfMode(mode).forEach(function (k) {
      subjList(k).forEach(function (e) {
        var x = m[e.s] || (m[e.s] = { s: e.s, last: '', now: false, ms: [], parts: [] });
        if (e.last > x.last) x.last = e.last;
        if (e.now) x.now = true;
        e.ms.forEach(function (mo) { if (x.ms.indexOf(mo) < 0) x.ms.push(mo); });
        x.parts.push({ k: k, now: e.now, time: e.time, ms: e.ms });
      });
    });
    Object.keys(m).forEach(function (s) { out.push(m[s]); });
    return out.sort(function (a, b) { return (b.now - a.now) || b.last.localeCompare(a.last); });
  }
  function modesHave() { return MODES.map(function (x) { return x[0]; }).filter(function (md) { return chips(md).length; }); }
  /** 처음 열 때: 지금 듣는 과목 (여럿이면 가장 최근 것) */
  function pickDefault(ms) {
    var best = null;
    ms.forEach(function (md) { var e = chips(md)[0]; if (!best || (e.now && !best.e.now) || (e.now === best.e.now && e.last > best.e.last)) best = { k: md, e: e }; });
    return best;
  }

  function renderModes(ms) {
    var M = MODES.filter(function (x) { return ms.indexOf(x[0]) >= 0; }).concat([['요약', '요약']]);
    $('#gr-modes').innerHTML = M.map(function (m) { return '<button type="button" role="tab" data-mode="' + m[0] + '" aria-selected="' + (m[0] === kindSel) + '">' + m[1] + '</button>'; }).join('');
    all('#gr-modes [data-mode]').forEach(function (b) { b.onclick = function () { kindSel = b.getAttribute('data-mode'); subjSel = ''; renderTabs(); }; });
  }

  /* 그래프는 그릴 때의 칸 폭으로 크기를 정함 — 허브의 숨은 탭(display:none, 폭 0)에서 먼저 그려졌다가 보이게 되면
   * 납작하게 남으므로, 칸 폭이 그린 때와 달라지면(0 → 실제 폭, 화면 회전 등) 다시 그림 (2026-11-26) */
  var drawnW = -1, ro = null, roT = 0;
  function watchSize() {
    if (!window.ResizeObserver || !root) return;
    ro = new ResizeObserver(function () {
      var w = root ? root.clientWidth : 0;
      if (!w || !view || Math.abs(w - drawnW) < 24) return;
      clearTimeout(roT);
      roT = setTimeout(function () {
        if (!root || !view || $('#gr-app').hidden || $('#gr-panel .up') || busy) return;   // 사진·기출 입력 중이면 그대로 둠
        var a = document.activeElement; if (a && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
        var y = getY(); renderTabs(); setY(y);
      }, 120);
    });
    ro.observe(root);
  }

  function renderTabs() {
    drawnW = root ? root.clientWidth : 0;
    var ms = modesHave();
    $('#gr-months').innerHTML = '';
    if (!ms.length) { $('#gr-modes').innerHTML = ''; $('#gr-tabs').innerHTML = ''; $('#gr-panel').innerHTML = '<div class="card blank"><p class="empty">아직 등록된 반이 없어요. 선생님께 말씀해 주세요.</p></div>'; return; }
    if (kindSel !== '요약' && ms.indexOf(kindSel) < 0) { var d = pickDefault(ms); kindSel = d.k; subjSel = d.e.s; }
    renderModes(ms);
    if (kindSel === '요약') { $('#gr-tabs').innerHTML = ''; return renderSum(); }
    var subs = chips(kindSel);
    if (!subs.some(function (e) { return e.s === subjSel; })) subjSel = subs[0].s;
    $('#gr-tabs').innerHTML = subs.map(function (e) {
      var big = e.s;
      /* 칩 아래: 반 종류마다 들은 달 — 「개념 2026년 2·6월 · 단풀 2026년 10월」 (요일시간은 안 보임) */
      var small = e.parts.map(function (p) { var t = monthsText(p.ms); return t ? (kindSel === '실전' ? '' : p.k + ' ') + t : ''; }).filter(Boolean).join(' · ');
      return '<button class="tab" type="button" role="tab" data-s="' + esc(e.s) + '" aria-selected="' + (e.s === subjSel) + '">' + esc(big) + (small ? '<small>' + esc(small) + '</small>' : '') + '</button>';
    }).join('');
    all('#gr-tabs [data-s]').forEach(function (b) { b.onclick = function () { subjSel = b.getAttribute('data-s'); renderTabs(); }; });
    renderSubject(kindSel, subjSel);
  }

  /** 틀린 문항 (정답 공개를 켠 때만 정답·내 답까지). 점수만 옮겨 온 지난 성적은 틀린 번호 기록이 없어 아무것도 안 붙임 */
  function wrongBlock(t) {
    if (t.score === null) return '';
    if (t.wrongDetail) return '<div class="chips"><span class="lbl">틀린 문항</span>' + t.wrongDetail.map(function (w) { return '<span class="chip">' + w.n + '번 정답 ' + w.key + ' · 내 답 ' + (w.ans === '0' ? '-' : w.ans) + '</span>'; }).join('') + '</div>';
    if (t.wrong && t.wrong.length) {
      var fx = t.fixed || [], left = t.wrong.length - fx.length;   // 오답 채점에서 다시 맞힌 문항 (2026-10-27 사용자, 개발판)
      return '<div class="wrongs"><span class="lbl">틀린 문항 ' + t.wrong.length + '개' + (fx.length ? (left ? ' · ' + fx.length + '개 고침' : ' · 전부 고침') : '') + '</span><span class="wn">' + t.wrong.map(function (n) {
        return fx.indexOf(n) >= 0 ? '<i class="fx" title="오답 확인함">' + n + '✓</i>' : '<i>' + n + '</i>';
      }).join('') + '</span></div>';
    }
    if (t.score === t.total) return '<div class="chips"><span class="pill ok">전부 맞았어요</span></div>';
    return '';
  }

  /** 틀린 문항은 개념반·단풀반 월말까지 모두 보여 줌 (2026-12-27 선생님 — 개념반 월말을 숨기던 10-22 규칙은 없앰).  prac: 단풀반 EJU 기출 — 아직 안 냈으면 이 줄 안에서 바로 답안 입력 (2026-10-26 사용자) */
  function testItem(t, extra, noDate, prac) {
    // 시안 ②: 이름 아래 작은 줄에 날짜 · 등수, 오른쪽에 점수 크게
    var sub = [];
    var dd = t.at || (t.score !== null && t.at === undefined ? t.date : '');   // 성적 입력일 (옛 서버면 시험일)
    if (!noDate && dd) sub.push('<span>' + esc(dateLabel(dd)) + '</span>');
    var ban = view && view.classes.some(function (c) { return c.kind === '실전' && c.tests.indexOf(t) >= 0; }) ? '실전반' : '우리반';
    if (t.rank) sub.push('<span class="rk"' + topAttr(t.top, '1~5등', t.total) + '>' + t.rank + '등<em>/ ' + t.n + '명</em></span>');
    var h = '<div class="item"><div class="row"><div class="tt"><b>' + esc(t.label) + (extra ? ' <span class="meta">' + esc(extra) + '</span>' : '') + '</b>' +
      (sub.length ? '<p class="meta">' + sub.join('') + '</p>' : '') + '</div>' +
      (t.score === null ? '<span class="pills"><span class="pill wait">아직 입력 전</span>' + (prac ? '<button class="btn sm" type="button" data-prac="' + esc(prac) + '">입력하기</button>' : '') + '</span>'
        : '<span class="score">' + t.score + '<small> / ' + t.total + '</small></span>') + '</div>';
    // 한 줄로 길게 늘어놓지 않고 작은 칸으로 (2026-10-22 사용자: 가독성)
    var my = t.score !== null && t.total ? pct1(t.score, t.total) : null, av = t.avg !== null && t.total ? pct1(t.avg, t.total) : null;
    function st(lbl, val, sub, cls) { return '<div class="st' + (cls ? ' ' + cls : '') + '"><span>' + lbl + '</span><b>' + val + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>'; }
    var cells = [];
    if (my !== null) cells.push(st('정답률', my + '%', '', av !== null ? (my >= av ? 'sgood' : 'sbad') : ''));
    if (av !== null && my !== null) cells.push(st(ban + ' 평균', av + '%', my !== null ? (my - av >= 0 ? '+' : '') + Math.round((my - av) * 10) / 10 + '%p' : ''));
    if (t.cum && my !== null) cells.push(st('누적 평균', t.cum.pct + '%', t.cum.n + '명'));   // 내가 아직 안 본 시험에는 안 붙임 (2026-10-26 사용자)
    if (t.conv !== null) cells.push(st('환산점수', t.conv, t.convAvg !== null ? ban + ' 평균 ' + Math.round(t.convAvg) : ''));
    if (cells.length) h += '<div class="stats">' + cells.join('') + '</div>';
    h += wrongBlock(t);
    if (prac && t.score === null) h += '<div class="upbox"></div>';
    return h + '</div>';
  }

  /** 숙제 마감 안내: 「마감 10/24(토) 15:00 · 2일 남음」 / 「마감 지남」 */
  function dueLine(w) {
    if (!w.due) return '';
    var t = '마감 ' + fmtDue(w.due);
    if (w.done) return t;
    if (w.closed) return t + ' · <b>제출 마감</b>';
    if (w.overdue) return t + ' · <b>마감 지났어요</b>';
    var today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10), d = Math.round((Date.parse(w.due.slice(0, 10)) - Date.parse(today)) / 86400000);
    return t + (d === 0 ? ' · <b>오늘 마감</b>' : d === 1 ? ' · 내일 마감' : d > 1 ? ' · ' + d + '일 남음' : '');
  }

  /** 교재 숙제 (WON STEP Final, 2026-12-05): 사진 없이 답을 넣으면 바로 채점. 틀린 번호만 알려 주고 한 번만 */
  function autoHwItem(w) {
    var detail = [w.book ? esc(w.book) : '', w.p0 ? 'p.' + w.p0 + '~' + w.p1 : '', w.total ? w.total + '문' : '', w.done ? '맞은 개수 ' + w.count + (w.total ? ' / ' + w.total : '') : '답안을 입력해서 내요'].filter(Boolean).join(' · ');
    var due = dueLine(w), go = !w.closed && (!w.done || w.count === null);
    return '<div class="item"><div class="row"><div><b>' + esc(hwName(w.label)) + '</b><p class="meta">' + detail + '</p>' + (due ? '<p class="meta due' + (w.overdue ? ' over' : '') + '">' + due + '</p>' : '') + '</div>' +
      (go ? '<span class="pills">' + (w.overdue ? '<span class="pill no">미제출</span>' : '') + '<button class="btn sm" type="button" data-ans="' + esc(w.id) + '">' + (w.overdue ? '늦게 내기' : '입력하기') + '</button></span>'
        : w.closed && !w.done ? '<span class="pill no">미제출 · 마감</span>' : '<span class="pills">' + (w.late ? '<span class="pill late">늦음</span>' : '') + '<span class="pill ok">채점 완료</span></span>') + '</div>' +
      (!go && w.done && (w.wrong.length || w.count === w.total) ? wrongBlock({ score: w.count, total: w.total, wrong: w.wrong }) : '') +
      (go ? '<div class="upbox" data-box="' + esc(w.id) + '"></div>' : '') + '</div>';
  }
  function openAnswers(hwId) {
    var w = null;
    view.classes.forEach(function (c) { c.hw.forEach(function (x) { if (x.id === hwId) w = x; }); });
    var box = $('#gr-panel [data-box="' + hwId + '"]'); if (!w || !box) return;
    all('#gr-panel .upbox').forEach(function (b) { b.innerHTML = ''; });
    answerForm(box, { label: w.label, n: w.total, choices: w.choices, send: function (str) { return stuCall('hwAnswers', { hw: w.id, answers: str }); } });
  }

  function hwItem(w, s, k) {
    if (w.practice) return pracHwItem(w, s, k);
    if (w.auto) return autoHwItem(w);
    var detail = [w.book ? esc(w.book) : '', w.p0 ? 'p.' + w.p0 + '~' + w.p1 : '', w.total ? w.total + '문' : ''].filter(Boolean).join(' · ');
    if (w.done) detail += (detail ? ' · ' : '') + (w.photos ? '사진 ' + w.photos + '장' : '선생님 입력') + (w.count !== null ? ' · 맞은 개수 ' + w.count : '') + (w.checkTotal ? ' · 확인 문제 ' + (w.check !== null && w.check !== undefined ? w.check + ' / ' + w.checkTotal : '미입력') : '');
    var due = dueLine(w);
    return '<div class="item"><div class="row"><div><b>' + esc(hwName(w.label)) + '</b><p class="meta">' + detail + '</p>' + (due ? '<p class="meta due' + (w.overdue ? ' over' : '') + '">' + due + '</p>' : '') + '</div>' +
      (w.done ? '<span class="pills">' + (w.late ? '<span class="pill late">늦음</span>' : '') + '<span class="pill ' + (w.checked ? 'ok">선생님 확인' : 'ok">제출 완료') + '</span></span>'
        : w.closed ? '<span class="pill no">미제출 · 마감</span>' : (w.overdue ? '<span class="pills"><span class="pill no">미제출</span><button class="btn sm" type="button" data-hw="' + esc(w.id) + '">늦게 내기</button></span>' : '<button class="btn sm" type="button" data-hw="' + esc(w.id) + '">제출하기</button>')) + '</div>' +
      (w.done && !w.closed ? '<button class="linkbtn" type="button" data-hw="' + esc(w.id) + '">사진 더 올리기</button>' : '') +
      '<div class="upbox" data-box="' + esc(w.id) + '"></div></div>';
  }
  /** 단풀반 「과목 EJU 기출」 숙제 (2026-10-26 사용자): 사진 없이 답안만 입력 → 바로 채점·틀린 문항 표시, 한 번만 낼 수 있고 맞은 개수는 고칠 수 없음 */
  function pracHwItem(w, s, k) {
    var due = dueLine(w), detail = [w.total ? w.total + '문' : '', w.done ? '맞은 개수 ' + w.count + (w.total ? ' / ' + w.total : '') : '답안을 입력해서 내요'].filter(Boolean).join(' · ');
    var t = null; view.classes.forEach(function (c) { (c.prac || []).forEach(function (x) { if (x.month === w.month && x.label === w.label && x.score !== null) t = x; }); });
    var go = !w.done && !w.closed && w.month === thisMonth() && canPractice(s, k || '단풀');
    return '<div class="item"><div class="row"><div><b>' + esc(hwName(w.label)) + '</b><p class="meta">' + detail + '</p>' + (due ? '<p class="meta due' + (w.overdue ? ' over' : '') + '">' + due + '</p>' : '') + '</div>' +
      (w.done ? '<span class="pills">' + (w.late ? '<span class="pill late">늦음</span>' : '') + '<span class="pill ok">채점 완료</span></span>'
        : '<span class="pills">' + (w.overdue || w.closed ? '<span class="pill no">' + (w.closed ? '미제출 · 마감' : '미제출') + '</span>' : '') + (go ? '<button class="btn sm" type="button" data-prac="' + esc(s) + '|' + (k || '단풀') + '">' + (w.overdue ? '늦게 내기' : '입력하기') + '</button>' : '') + '</span>') + '</div>' +
      (w.done && t ? wrongBlock(t) : '') + (go ? '<div class="upbox"></div>' : '') + '</div>';
  }
  /** 달마다 묶기 (최근 달 먼저) */
  function byMonth(list, getM) {
    var ms = [], g = {};
    list.forEach(function (x) { var m = getM(x) || ''; if (!g[m]) { g[m] = []; ms.push(m); } g[m].push(x); });
    return ms.sort().reverse().map(function (m) { return { m: m, l: g[m] }; });
  }

  /** 달마다 막대 두 개(개념반 월말·단풀반 월말). rows: [{m, vals: {kind: pct|null}, by: {kind: [...]}}] */
  function barChart(rows, kinds, sj, half) {
    if (!rows.length) return '<p class="empty">아직 입력된 월말 점수가 없어요.</p>';
    kinds = kinds.filter(function (kd) { return rows.some(function (r) { return r.vals[kd] !== null && r.vals[kd] !== undefined; }); });   // 점수가 있는 반만 (막대 자리·범례)
    var pw = (($('#gr-panel') && $('#gr-panel').clientWidth) || vw() - 32) / (half && vw() > 860 ? 2 : 1), pad = vw() <= 480 ? 36 : 44;
    var fs = vw() > 860 ? 12 : 10, n = rows.length, k = kinds.length;
    var W = Math.max(260, pw - pad, n * (k * 26 + 30)), H = fs === 12 ? 230 : 190, L = 34, R = 10, T = 20, B = fs * 2.6;
    var slot = Math.min((W - L - R) / n, 160), bw = Math.min(34, (slot - 18) / k), x0s = L + ((W - L - R) - slot * n) / 2;   // 달이 적어도 막대가 넓게 퍼지지 않게 가운데로
    function y(p) { return T + (100 - Math.min(100, p)) * (H - T - B) / 100; }
    var s = '<div class="chartwrap"><svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="달마다 개념반·단풀반 월말 정답률">';
    [0, 50, 100].forEach(function (g) {
      s += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="var(--line)" stroke-width="1.5" stroke-linecap="round"/>';
      s += '<text x="' + (L - 8) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="' + fs + '" fill="var(--muted)">' + g + '</text>';
    });
    rows.forEach(function (r, i) {
      var cx = x0s + slot * i + slot / 2, x0 = cx - bw * k / 2 - (k - 1) * 2;
      kinds.forEach(function (kd, j) {
        var v = r.vals[kd]; if (v === null || v === undefined) return;
        var x = x0 + j * (bw + 4), top = y(v), lst = r.by[kd], ca = cumAvg(lst);
        s += '<rect x="' + x + '" y="' + top + '" width="' + bw + '" height="' + (y(0) - top) + '" rx="' + Math.min(10, bw / 3) + '" fill="' + toneOf(kd, sj) + '"/>';
        if (ca !== null) s += '<line x1="' + (x - 3) + '" x2="' + (x + bw + 3) + '" y1="' + y(ca) + '" y2="' + y(ca) + '" stroke="var(--ink2)" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 4"/>';
        s += hit(x - 2, bw + 4, H, { title: kd + '반 ' + lst[0].t.label, m: r.m, p: v, col: toneOf(kd, sj), sc: lst.length === 1 ? lst[0].t.score : undefined, tot: lst.length === 1 ? lst[0].t.total : undefined,
          av: lst.length === 1 ? lst[0].t.avg : null, cum: ca === null ? null : { pct: ca } });
        s += '<text x="' + (x + bw / 2) + '" y="' + (top - 4) + '" text-anchor="middle" font-size="' + (fs - 1) + '" font-weight="700" fill="var(--ink2)">' + v + '</text>';
      });
      s += '<text x="' + cx + '" y="' + (H - fs * 0.8) + '" text-anchor="middle" font-size="' + fs + '" font-weight="700" fill="var(--ink2)">' + monthAxis(r.m) + '</text>';
    });
    s += '</svg></div><div class="legend">' + kinds.map(function (kd) { return '<span><i class="sq" style="background:' + toneOf(kd, sj) + '"></i>' + kd + '반 월말</span>'; }).join('') +
      '<span><i class="a ink"></i>누적 평균</span><span class="hint">막대에 마우스를 올리면(휴대폰은 누르면) 점수가 나와요</span></div>';
    return s;
  }

  /* 과목 하나: 모든 달의 테스트·숙제. 「과목」 보기는 개념반·단풀반을 한 화면에 (위에 합친 그래프, 아래에 반마다) */
  function renderSubject(mode, s) {
    TIPS = []; hideTop();
    var kinds = kindsOfMode(mode), tests = [], hws = [], hwBy = { '개념': [], '단풀': [], '실전': [] }, timeBy = {};
    view.classes.forEach(function (c) {
      var k = kindOf(c); if (kinds.indexOf(k) < 0) return;
      c.tests.forEach(function (t) { if (grpOf(c, t) === s) tests.push({ c: c, t: t, kind: k, subj: subjOfT(c, t) }); });
      c.hw.forEach(function (w) { if (grpOf(c, w) === s) { hws.push(w); hwBy[k].push(w); } });
      if (c.time && c.current !== false && (c.tests.some(function (t) { return grpOf(c, t) === s; }) || c.hw.some(function (w) { return grpOf(c, w) === s; }))) timeBy[k] = c.time;
    });
    tests.sort(order);
    var real = mode === '실전', taken = tests.filter(function (x) { return x.t.score !== null; }), gap = gapPct(taken), last = taken[taken.length - 1];
    var by = {}; kinds.forEach(function (k) { by[k] = taken.filter(function (x) { return x.kind === k; }); });
    var both = !real && by['개념'].length && by['단풀'].length;
    var done = hws.filter(function (w) { return w.done; }).length, nm = byMonth(taken, function (x) { return x.t.month; }).length;
    var col = subjColor(real ? '실전 (EJU)' : s);
    var conv = taken.filter(function (x) { return x.t.conv !== null && x.t.conv !== undefined; });
    var h = '<div class="tiles four">';
    if (both) h += tile('<i class="kdot" style="background:' + toneOf('개념', s) + '"></i>개념반 평균', avgPct(by['개념']), '%', 'hi', '테스트 ' + by['개념'].length + '개', col) +
      tile('<i class="kdot" style="background:' + toneOf('단풀', s) + '"></i>단풀반 평균', avgPct(by['단풀']), '%', 'hi', '월말 ' + by['단풀'].length + '번', col);
    else h += tile('평균 정답률', avgPct(taken), '%', 'hi', taken.length ? (nm > 1 ? nm + '달 · ' : '') + '테스트 ' + taken.length + '개' : '', col);
    h += tile('누적 평균과 비교', gap === null ? null : (gap > 0 ? '+' : '') + gap, '%p', gap === null ? '' : gap >= 0 ? 'gpos' : 'gneg', gap === null ? '' : gapText(gap));
    if (!both) h += conv.length ? tile('환산점수 평균', Math.round(conv.reduce(function (a, x) { return a + +x.t.conv; }, 0) / conv.length), '', '', '모의고사 ' + conv.length + '개')
      : tile('최근 테스트', last ? pct(last.t.score, last.t.total) : null, '%', '', last ? esc(monthShort(last.t.month) + ' ' + shortLabel(last.t)) : '');
    if (!real) h += tile('숙제 제출', hws.length ? done + ' / ' + hws.length : null, '', '', hws.length ? '숙제·EJU 기출' : '');
    else {   // 실전반 네 번째 칸: 최근 시험 환산점수 + 등수 (2026-10-22 사용자)
      var lc = last && last.t.conv !== null && last.t.conv !== undefined;
      h += tile('최근 시험', last ? (lc ? last.t.conv : pct(last.t.score, last.t.total)) : null, last ? (lc ? '' : '%') + (last.t.rank ? ' · ' + last.t.rank + '등' : '') : '', '',
        last ? esc(shortLabel(last.t)) + (lc ? ' 환산점수' : ' 정답률') + (last.t.rank ? ' · ' + last.t.n + '명 중' : '') : '', '', last ? topAttr(last.t.top, '1~5등', last.t.total) : '');
    }
    h += '</div>';
    // 그래프 두 개: ① 개념반 소테스트·월말 꺾은선  ② 월말 비교 — 개념반 월말과 단풀반 월말을 달마다 나란히 (단풀반을 들었을 때)
    if (real) {
      h += '<div class="card"><h2>점수 추이 <span class="meta">' + esc(s) + ' · 모든 달 · 정답률 %</span></h2>' + chartX(itemsOf(taken)) + '</div>';
      if (view.subj) h += '<div class="card" id="gr-wk"></div>';
    }
    else {
      var g2 = by['단풀'].length > 0, gc = '';
      if (by['개념'].length) gc += '<div class="card"><h2><i class="kdot" style="background:' + toneOf('개념', s) + '"></i>개념반 <span class="meta">' + esc(s) + ' · 소테스트·월말 · 정답률 %</span></h2>' + chartX(itemsOf(by['개념']), g2) + '</div>';
      if (g2) {
        var fin = taken.filter(function (x) { return x.t.kind === '월말테스트' || /월말/.test(x.t.label); }), ms2 = [];
        fin.forEach(function (x) { if (ms2.indexOf(x.t.month) < 0) ms2.push(x.t.month); });
        var rows2 = ms2.sort().map(function (m) {
          var r = { m: m, vals: {}, by: {} };
          ['개념', '단풀'].forEach(function (k) { var l = fin.filter(function (x) { return x.kind === k && x.t.month === m; }); r.by[k] = l; r.vals[k] = l.length ? avgPct(l) : null; });
          return r;
        });
        gc += '<div class="card"><h2>월말 비교 <span class="meta">' + esc(s) + ' · 개념반 월말 · 단풀반 월말 · 정답률 %</span></h2>' + barChart(rows2, ['개념', '단풀'], s, by['개념'].length > 0) + '</div>';
      }
      h += by['개념'].length && g2 ? '<div class="sgrid two">' + gc + '</div>' : gc;
    }
    // 테스트 결과는 달마다 한 페이지 (2026-10-21 사용자): 위에 달 고르기, 기본은 가장 최근 달
    var tMonths = []; tests.forEach(function (x) { if (x.t.month && tMonths.indexOf(x.t.month) < 0) tMonths.push(x.t.month); });
    var pracOK = !real && mode === '과목' && canPractice(s);
    var pracKind = { '개념': canPractice(s, '개념'), '단풀': canPractice(s, '단풀') };
    if (pracOK && tMonths.indexOf(thisMonth()) < 0) tMonths.push(thisMonth());   // 이번 달 기출 입력칸이 보이게
    tMonths.sort().reverse();
    if (tmKey !== mode + '|' + s || tMonths.indexOf(tmSel) < 0) { tmKey = mode + '|' + s; tmSel = tMonths[0] || ''; }
    function testsCard(k, ttl) {
      var all = tests.filter(function (x) { return x.kind === k; }), pm = thisMonth(), canP = pracOK && !!pracKind[k] && k !== '단풀' && k !== '개념';   // 개념·단풀반 기출 입력은 숙제 줄에서 (개념반도 2026-12-17 선생님)
      if (!all.length && !canP) return '';
      if (!real) {   // 개념반·단풀반: 달로 나누지 않고 한 페이지에 달마다 묶어서 (2026-10-26 사용자: 수강 이력이 있으면 언제 들었는지만 표기)
        var ms = []; all.forEach(function (x) { if (ms.indexOf(x.t.month) < 0) ms.push(x.t.month); });
        if (canP && ms.indexOf(pm) < 0) ms.push(pm);
        ms.sort().reverse();
        var c2 = '<div class="card"><h2><i class="kdot" style="background:' + toneOf(k, s) + '"></i>' + esc(ttl) + '</h2>';
        ms.forEach(function (m) {
          var l = all.filter(function (x) { return x.t.month === m; }), pi = '';
          if (canP && m === pm && !l.some(function (x) { return /EJU 기출/.test(x.t.label); }))   // 이번 달 기출이 아직 시험으로 등록 안 됐으면 입력할 줄을 먼저 보여 줌 (낼 때 서버가 등록)
            pi = testItem({ id: '', month: pm, kind: '소테스트', label: s + ' EJU 기출', date: '', total: 0, score: null, avg: null, n: 0, rank: null, conv: null, convAvg: null, wrong: [], cum: null }, null, true, s + '|' + k);
          c2 += '<h3 class="mhd">' + esc(m ? monthLabel(m) : '') + '</h3>' + l.map(function (x) {
            return testItem(x.t, null, false, canP && /EJU 기출/.test(x.t.label) && x.t.month === pm ? s + '|' + k : '');
          }).join('') + pi;
        });
        return c2 + '</div>';
      }
      var list = all.filter(function (x) { return x.t.month === tmSel; });
      var pracItems = '';
      if (canP && tmSel === pm && !list.some(function (x) { return /EJU 기출/.test(x.t.label); }))   // 이번 달 기출이 아직 시험으로 등록 안 됐으면 입력할 줄을 먼저 보여 줌 (낼 때 서버가 등록)
        pracItems = testItem({ id: '', month: pm, kind: '소테스트', label: s + ' EJU 기출', date: '', total: 0, score: null, avg: null, n: 0, rank: null, conv: null, convAvg: null, wrong: [], cum: null }, null, true, s + '|' + k);
      var c = '<div class="card"><h2>' + (real ? '' : '<i class="kdot" style="background:' + toneOf(k, s) + '"></i>') + esc(ttl) + ' <span class="meta">' + esc(tmSel ? monthLabel(tmSel) : '') + '</span></h2>';
      var rm = real && view.realMonth && view.realMonth[tmSel];   // 실전반: 이 달 환산점수 평균·등수 (D·E 합쳐서)
      if (rm) c += '<p class="mlbl">이 달 종합 · 환산점수</p><div class="stats mstats">' +
        '<div class="st' + (rm.avg >= rm.classAvg ? ' sgood' : ' sbad') + '"><span>내 평균</span><b>' + rm.avg + '</b><em>시험 ' + rm.tests + '개</em></div>' +
        '<div class="st"' + topAttr(rm.top, '이 달 1~5등 · 환산점수 평균', 0) + '><span>등수</span><b>' + rm.rank + '등</b><em>' + rm.n + '명 중</em></div>' +
        '<div class="st"><span>실전반 평균</span><b>' + rm.classAvg + '</b><em>' + (rm.avg - rm.classAvg >= 0 ? '+' : '') + Math.round((rm.avg - rm.classAvg) * 10) / 10 + '</em></div></div>';
      c += list.length || pracItems ? list.map(function (x) {
        return testItem(x.t, null, real, canP && /EJU 기출/.test(x.t.label) && x.t.month === pm ? s + '|' + k : '');
      }).join('') + pracItems : '<p class="empty">이 달에는 ' + esc(ttl) + ' 기록이 없어요.</p>';
      return c + '</div>';
    }
    var pager = real && tMonths.length > 1 ? '<div class="card mpg"><span class="lbl">달</span><div class="chiprow">' + tMonths.map(function (m) {
      return '<button type="button" class="tab" data-tm="' + m + '" aria-selected="' + (m === tmSel) + '">' + esc(monthShort(m)) + '</button>';
    }).join('') + '</div></div>' : '';
    function hwCard(k, list) {
      var nd = list.filter(function (x) { return x.done; }).length;
      var w = '<div class="card"><h2>' + (real ? '' : '<i class="kdot" style="background:' + toneOf(k, s) + '"></i>') + '숙제<span class="hwn" aria-label="제출 ' + nd + '개 / 전체 ' + list.length + '개"><b>' + nd + '</b> / ' + list.length + '</span></h2>';
      byMonth(list, function (x) { return x.month; }).forEach(function (g) { w += '<h3 class="mhd">' + esc(g.m ? monthLabel(g.m) : '') + '</h3>' + g.l.map(function (x) { return hwItem(x, s, k); }).join(''); });
      return w + '</div>';
    }
    if (real) {
      var left = testsCard('실전', '테스트 결과');
      left = left ? pager + left : '<div class="card"><p class="empty">아직 등록된 테스트가 없어요.</p></div>';
      if (hws.length) h += '<div class="sgrid hwfirst"><div class="col1">' + left + '</div><div class="col2">' + hwCard('실전', hws) + '</div></div>';
      else h += left;
    } else {
      // 개념반·단풀반은 반마다 한 덩어리로 (2026-10-26 사용자: 성적을 반별로 그룹져서 구분) — 덩어리 안에 그 반의 테스트·숙제
      var groups = '', none = [];
      [['개념', '개념반', '소테스트·월말'], ['단풀', '단풀반', '월말']].forEach(function (g) {
        var k = g[0], tc = testsCard(k, g[2]), hk = hwBy[k];
        // 이번 달 기출 숙제가 아직 없으면 입력할 숙제 줄을 먼저 보여 줌 (낼 때 서버가 등록)
        if ((k === '단풀' || k === '개념') && pracOK && pracKind[k] && !hk.some(function (w) { return w.month === thisMonth() && /EJU 기출/.test(w.label); }))
          hk = hk.concat([{ id: '', month: thisMonth(), label: s + ' EJU 기출', practice: true, done: false, count: null, total: 0, due: '', overdue: false }]);
        if (!tc && !hk.length) { none.push(g); return; }
        var body = '<div class="kbody">' + (tc || ((k === '단풀' || k === '개념') && hk.length ? '' : '<div class="card"><p class="empty">아직 등록된 테스트가 없어요.</p></div>')) + (hk.length ? '<div class="hwc">' + hwCard(k, hk) + '</div>' : '') + '</div>';
        groups += '<section class="kgrp" style="--tone:' + toneOf(k, s) + '"><h2 class="kh"><i class="kdot" style="background:' + toneOf(k, s) + '"></i>' + g[1] + (function () { var mm = []; tests.filter(function (x) { return x.kind === k; }).forEach(function (x) { if (x.t.month && mm.indexOf(x.t.month) < 0) mm.push(x.t.month); }); hwBy[k].forEach(function (w) { if (w.month && mm.indexOf(w.month) < 0) mm.push(w.month); }); var tx = [timeBy[k], monthsText(mm)].filter(Boolean).join(' · '); return tx ? '<small>' + esc(tx) + '</small>' : ''; })() + '</h2>' + body + '</section>';
      });
      // 한쪽 반 기록이 없으면 그 자리에 「수강 이력 없음」 — 한쪽만 넓게 그리지 않음 (2026-10-26 사용자)
      if (groups) none.forEach(function (g) {
        var ph = '<section class="kgrp none" style="--tone:' + toneOf(g[0], s) + '"><h2 class="kh"><i class="kdot" style="background:' + toneOf(g[0], s) + '"></i>' + g[1] + '</h2><div class="kbody"><div class="card"><p class="empty">수강 이력 없음</p></div></div></section>';
        groups = g[0] === '개념' ? ph + groups : groups + ph;
      });
      h += groups ? '<div class="kgrid">' + groups + '</div>' : '<div class="card"><p class="empty">아직 등록된 테스트가 없어요.</p></div>';   // 넓은 화면: 왼쪽 개념반 · 오른쪽 단풀반 (2026-10-26 사용자)
    }
    $('#gr-panel').innerHTML = h; bindTips($('#gr-panel'));
    if ($('#gr-wk')) drawWeak();
    all('#gr-panel [data-tm]').forEach(function (b) { b.onclick = function () { tmSel = b.getAttribute('data-tm'); var y = b.getBoundingClientRect().top; renderSubject(mode, s); var nb = $('#gr-panel [data-tm="' + tmSel + '"]'); if (nb) setY(getY() + nb.getBoundingClientRect().top - y); }; });
    all('#gr-panel [data-hw]').forEach(function (b) { b.onclick = function () { openUpload(b.getAttribute('data-hw')); }; });
    all('#gr-panel [data-ans]').forEach(function (b) { b.onclick = function () { openAnswers(b.getAttribute('data-ans')); }; });
    all('#gr-panel [data-prac]').forEach(function (b) { b.onclick = function () { var it = b.closest('.item'); var pk = b.getAttribute('data-prac').split('|'); openPractice(pk[0], it && it.querySelector('.upbox'), pk[1]); }; });
  }

  /* ---------- 단풀반 EJU 기출 (2026-10-25): 학생이 기출 한 과목씩 답을 넣으면 서버가 채점. 월말 평균에는 안 들어감 ----------
   * 2026-10-26 사용자: 별도 카드가 아니라 「과목 EJU 기출」 테스트·숙제 줄 안에서 바로 입력, 한 번만 낼 수 있음 (사진 없음) */
  function pracKey(sj) { return SUBJS[sj] || sj; }
  /** 이 과목의 기출을 내가 지금 입력할 수 있는지 (단풀반 학생, 내 반 과목만 — 서버가 다시 확인) */
  function canPractice(s, k) {
    if (view.monthClosed) return false;
    var a = (view.pracBy && k ? view.pracBy[k] : view.danpul) || [];
    return !!(a.length && /경제|정치|지리|현대사회|역사/.test(s) && (a.indexOf('*') >= 0 || a.some(function (w) { return pracKey(w) === s; })));
  }
  function openPractice(s, box, kind) {
    if (!box) return;
    all('#gr-panel .upbox').forEach(function (b) { if (b !== box) b.innerHTML = ''; });
    box.innerHTML = '<p class="meta">불러오는 중…</p>';
    (pracList ? Promise.resolve({ ok: true, data: pracList }) : stuCall('practiceList', {})).then(function (r) {
      if (!r.ok) { box.innerHTML = '<p class="msg err">' + esc(r.error) + '</p>'; return; }
      pracList = r.data;
      var x = pracList.filter(function (y) { return pracKey(y.subj) === s && (!kind || y.ban === kind); })[0];
      if (!x) { box.innerHTML = '<p class="empty">이 과목 기출은 아직 준비 중이에요.</p>'; return; }
      answerForm(box, { label: x.label, n: x.n, send: function (str) { return stuCall('practiceSubmit', { paper: x.id, answers: str }); } });
    });
  }
  /** 답안 칸 (단풀 기출·교재 숙제 같이 씀): 번호마다 선지 버튼, 두 번 눌러 제출. o = { label, n, choices: { 문항: 선지 수 }(기본 4), send(답 문자열) } */
  function answerForm(box, o) {
    var ans = {}, rows = '', armed = false;
    for (var n = 1; n <= o.n; n++) {
      var opts = ''; for (var v = 1; v <= ((o.choices && o.choices[n]) || 4); v++) opts += '<button type="button" class="pc" data-n="' + n + '" data-v="' + v + '" aria-pressed="false">' + v + '</button>';
      rows += '<div class="prow"><span class="pn">' + n + '번</span>' + opts + '</div>';
    }
    box.innerHTML = '<div class="up"><p class="uphint"><b>' + esc(o.label) + '</b> · ' + o.n + '문항. 모르는 문항은 비워 두세요 (틀린 것으로 셈). 제출하면 바로 채점되고 틀린 문항 번호가 나와요. <b>한 번만 낼 수 있어요.</b></p><div class="pgrid">' + rows + '</div>' +
      '<p class="msg" id="gr-pMsg" role="status"></p><button id="gr-pSend" class="btn block" type="button">제출하기</button></div>';
    all('.pgrid .pc', box).forEach(function (b) { b.onclick = function () {
      var k = b.getAttribute('data-n'), v = b.getAttribute('data-v'), on = ans[k] === v;
      if (on) delete ans[k]; else ans[k] = v;
      all('.pgrid .pc[data-n="' + k + '"]', box).forEach(function (x) { x.setAttribute('aria-pressed', String(!on && x === b)); });
      armed = false; $('#gr-pSend').textContent = '제출하기'; $('#gr-pMsg').textContent = '';
    }; });
    $('#gr-pSend').onclick = function () {
      var msg = $('#gr-pMsg'), btn = $('#gr-pSend'), str = '', cnt = 0;
      for (var k = 1; k <= o.n; k++) { str += ans[k] || '0'; if (ans[k]) cnt++; }
      if (!cnt) { msg.className = 'msg err'; msg.textContent = '답을 하나 이상 골라 주세요.'; return; }
      if (!armed) { armed = true; btn.textContent = '정말 제출할게요 (고칠 수 없어요)'; msg.className = 'msg'; msg.textContent = o.n + '문항 중 ' + cnt + '개에 답했어요. 한 번 내면 다시 낼 수 없으니 한 번 더 확인해 주세요.'; return; }
      setBusy(btn, true, '채점하는 중…'); msg.textContent = '';
      o.send(str).then(function (r2) {
        if (!r2.ok) { setBusy(btn, false, '제출하기'); armed = false; msg.className = 'msg err'; msg.textContent = r2.error; return; }
        show(r2.data);
      });
    };
  }

  /* 실전반 과목별 정답률 · 취약 과목 (서버 view.subj: 시험지 「문항과목」으로 문항을 과목별로 나눔). 종합 | 달마다 */
  function sjCol(sj) { return subjColor(sj === '세계사' ? '역사' : sj); }
  function gapP(o) { return o.avg === null ? null : Math.round((o.me - o.avg) * 10) / 10; }
  function drawWeak() {
    var S = view.subj, box = $('#gr-wk'); if (!S || !box) return;
    var g = wkSel ? S.months.filter(function (m) { return m.m === wkSel; })[0] : null;
    if (!g) { wkSel = ''; g = S.all; }
    var h = '<h2>과목별 정답률 · 취약 과목 <span class="meta">내 정답률 · 반 평균(같은 시험을 본 학생 전체) · 취약 = 반 평균과 비교해 가장 약한 과목</span></h2>';
    h += '<div class="chiprow" role="tablist"><button type="button" class="tab" role="tab" data-wm="" aria-selected="' + (!wkSel) + '">종합</button>' +
      S.months.map(function (m) { return '<button type="button" class="tab" role="tab" data-wm="' + m.m + '" aria-selected="' + (wkSel === m.m) + '">' + esc(monthShort(m.m)) + '</button>'; }).join('') + '</div>';
    var w = g.weak ? g.subs.filter(function (o) { return o.s === g.weak; })[0] : null, d = w ? gapP(w) : null;
    if (w) h += '<p class="wkline">' + (d < 0
      ? '취약 과목 <b><i class="kdot" style="background:' + sjCol(w.s) + '"></i>' + esc(w.s) + '</b> — 반 평균보다 <b class="neg">' + Math.abs(d) + '%p</b> 낮아요'
      : '취약 과목 <b><i class="kdot" style="background:' + sjCol(w.s) + '"></i>' + esc(w.s) + '</b> — 모든 과목이 반 평균 이상이지만, 반 평균과 차이가 가장 작아요 (+' + d + '%p)') + '</p>';
    h += '<div class="wk">' + g.subs.map(function (o) {
      var dd = gapP(o), weak = o.s === g.weak;
      return '<div class="wkrow' + (weak ? ' weak' : '') + '"><div class="wkn"><i class="kdot" style="background:' + sjCol(o.s) + '"></i>' + esc(o.s) + (weak ? '<span class="wktag">취약</span>' : '') + '</div>' +
        '<div class="wkb"><span class="me" style="width:' + o.me + '%;background:' + sjCol(o.s) + '"></span>' + (o.avg === null ? '' : '<span class="av" style="width:' + o.avg + '%"></span>') + '</div>' +
        '<div class="wkv"><b>' + o.me + '%</b><small>반 평균 ' + (o.avg === null ? '-' : o.avg + '%') + '</small><small>' + (dd === null ? '' : '<em class="' + (dd >= 0 ? 'pos' : 'neg') + '">' + (dd > 0 ? '+' : '') + dd + '%p</em>') + '<span class="ct">' + (dd === null ? '' : ' · ') + o.c + '/' + o.t + '문항</span></small></div></div>';
    }).join('') + '</div>';
    h += '<div class="legend"><span><i class="bm"></i>내 정답률</span><span><i class="ba"></i>반 평균</span><span>시험 ' + g.n + '개</span></div>';
    if (!wkSel && S.months.length > 1) h += '<p class="wkm"><span>달마다 취약 과목</span>' + S.months.map(function (m) {
      var o = m.weak ? m.subs.filter(function (x) { return x.s === m.weak; })[0] : null, dd = o ? gapP(o) : null;
      return '<button type="button" class="sjb" data-wm="' + m.m + '"><b>' + esc(monthShort(m.m)) + '</b> ' + (o ? '<i class="kdot" style="background:' + sjCol(o.s) + '"></i>' + esc(o.s) + ' <small class="' + (dd < 0 ? 'gneg' : 'gpos') + '">' + (dd > 0 ? '+' : '') + dd + '%p</small>' : '<em>-</em>') + '</button>';
    }).join('') + '</p>';
    box.innerHTML = h;
    all('#gr-wk [data-wm]').forEach(function (b) { b.onclick = function () { wkSel = b.getAttribute('data-wm'); drawWeak(); }; });
  }

  /* 요약: 반 종류 × 과목 표 하나 */
  function renderSum() {
    TIPS = []; hideTop();
    var tk = allTaken(), hwAll = [];
    view.classes.forEach(function (c) { hwAll = hwAll.concat(c.hw); });
    var g = gapPct(tk), hd = hwAll.filter(function (w) { return w.done; }).length;
    var cols = ['경제', '정치', '지리', '현대사회', '역사', '일본사', '기타'].filter(function (s) { return tk.some(function (x) { return x.kind !== '실전' && x.subj === s; }); });
    var sj = tk.filter(function (x) { return x.kind === '실전'; }), sjG = [];
    sj.forEach(function (x) { var gg = grpOf(x.c, x.t); if (sjG.indexOf(gg) < 0) sjG.push(gg); });
    var h = '<div class="tiles four">' + tile('전체 평균 정답률', avgPct(tk), '%', 'hi', '테스트 ' + tk.length + '개') +
      tile('누적 평균과 비교', g === null ? null : (g > 0 ? '+' : '') + g, '%p', g === null ? '' : g >= 0 ? 'gpos' : 'gneg', gapText(g)) +
      tile('들은 과목', cols.length + sjG.length, '개', '', sjG.length ? '실전반 포함' : '') + tile('숙제 제출', hwAll.length ? hd + ' / ' + hwAll.length : null, '', '', '') + '</div>';
    function gapTag(l) { var gg = gapPct(l); return gg === null ? '' : '<small class="' + (gg >= 0 ? 'gpos' : 'gneg') + '">' + (gg > 0 ? '+' : '') + gg + '%p</small>'; }
    var span = Math.max(cols.length, 1);
    h += '<div class="card"><h2>반 종류 × 과목 <span class="meta">평균 정답률 · 누적 평균과 차이 · 누르면 그 과목으로</span></h2>';
    if (!tk.length) h += '<p class="empty">아직 입력된 점수가 없어요.</p>';
    else {
      h += '<div class="tw"><table class="stab mtx"><thead><tr><th></th>' + (cols.length ? cols.map(function (s) { return '<th><i class="kdot" style="background:' + subjColor(s) + '"></i>' + esc(s) + '</th>'; }).join('') : '<th></th>') + '</tr></thead><tbody>';
      ['개념', '단풀'].forEach(function (k) {
        if (!tk.some(function (x) { return x.kind === k; })) return;
        h += '<tr><th>' + k + '반</th>' + cols.map(function (s) {
          var l = tk.filter(function (x) { return x.kind === k && x.subj === s; });
          return l.length ? '<td class="cell" data-k="' + k + '" data-s="' + esc(s) + '"><b>' + avgPct(l) + '%</b>' + gapTag(l) + '<em>' + l.length + '개</em></td>' : '<td class="nil">-</td>';
        }).join('') + '</tr>';
      });
      if (sjG.length) h += '<tr><th>실전반</th><td colspan="' + span + '" class="sjcell">' + sjG.map(function (gg) {
        var l = sj.filter(function (x) { return grpOf(x.c, x.t) === gg; }), cv = l.filter(function (x) { return x.t.conv !== null && x.t.conv !== undefined; });
        return '<button type="button" class="sjb" data-k="실전" data-s="' + esc(gg) + '"><b>' + esc(gg) + '</b> ' + avgPct(l) + '%' + (cv.length ? ' · 환산 ' + Math.round(cv.reduce(function (a, x) { return a + +x.t.conv; }, 0) / cv.length) : '') + ' ' + gapTag(l) + ' <em>' + l.length + '개</em></button>';
      }).join('') + '</td></tr>';
      h += '</tbody></table></div>';
    }
    h += '</div>';
    $('#gr-panel').innerHTML = h;
    all('#gr-panel [data-k]').forEach(function (r) { r.onclick = function () { kindSel = r.getAttribute('data-k') === '실전' ? '실전' : '과목'; subjSel = r.getAttribute('data-s'); renderTabs(); setY(0); }; });
  }

  /** 사진 줄이기(긴 쪽 1600px JPEG) + 같은 사진 찾기용 지문(17×16 회색 → 옆 칸 밝기 비교 256비트, 16진수 64자) */
  function compress(file) {
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1600, s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var cv = document.createElement('canvas');
        cv.width = Math.round(img.naturalWidth * s); cv.height = Math.round(img.naturalHeight * s);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        URL.revokeObjectURL(url);
        var hash = '';
        try { hash = dhash(cv); } catch (e) { hash = ''; }
        res({ b64: cv.toDataURL('image/jpeg', 0.82).split(',')[1], hash: hash });
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('사진을 읽지 못했어요: ' + file.name)); };
      img.src = url;
    });
  }
  function dhash(src) {
    function shrink(from, w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; var x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, w, h); return c; }
    var c = shrink(shrink(src, 136, 128), 17, 16), d = c.getContext('2d').getImageData(0, 0, 17, 16).data, g = [], out = '', nib = 0, nb = 0;
    for (var i = 0; i < 17 * 16; i++) g.push(d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114);
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
      nib = (nib << 1) | (g[y * 17 + x] < g[y * 17 + x + 1] ? 1 : 0);
      if (++nb === 4) { out += nib.toString(16); nib = 0; nb = 0; }
    }
    return out;
  }

  // 카메라로 바로 찍은 사진만: 휴대폰은 「사진 찍기」가 카메라를 바로 열고, 앨범의 오래된 사진(찍은 지 30분 넘은 파일)은 받지 않음
  // 개념반만: PDF로 푼 학생은 스크린샷도 냄 (2026-12-13 선생님). 앨범에서 고르되 하루 안에 만든 것만
  var FRESH_MS = 30 * 60 * 1000, SHOT_MS = 24 * 60 * 60 * 1000, MAX_BATCH = 12;
  function openUpload(hwId) {
    var w = null, shot = false;
    view.classes.forEach(function (c) { c.hw.forEach(function (x) { if (x.id === hwId) { w = x; shot = kindOf(c) === '개념'; } }); });
    all('#gr-panel .upbox').forEach(function (b) { b.innerHTML = ''; });
    var box = $('#gr-panel [data-box="' + hwId + '"]');
    var needCnt = !w.done || w.count === null;
    var needChk = !!w.checkTotal && (w.check === null || w.check === undefined);   // 개념반 확인 문제 점수도 필수 (2026-12-03)   // 맞은 개수는 처음 낼 때, 그리고 아직 개수가 없는 숙제(선생님 대리 입력 등)에 사진을 더할 때 필수 (2026-11-30)
    box.innerHTML = '<div class="up"><p class="uphint">문제집을 <b>한 쪽씩 바로 찍어</b> 올려요. 문항 번호가 보이게 찍어 주세요. ' + (shot ? 'PDF로 풀었으면 스크린샷을 올려 주세요.' : '앨범에 있던 사진은 올릴 수 없어요.') + '</p>' +
      '<label class="btn sub block cam" for="gr-ph">📷 사진 찍기' + (w.done && w.photos ? '' : ' <span class="req">필수</span>') + '</label><input id="gr-ph" class="vh" type="file" accept="image/*" capture="environment">' +
      (shot ? '<label class="btn sub block" for="gr-ss">PDF로 풀었어요 (스크린샷 올리기)</label><input id="gr-ss" class="vh" type="file" accept="image/*" multiple>' : '') +
      '<div id="gr-th" class="thumbs"></div><p id="gr-phMsg" class="msg" role="status"></p>' +
      (function () {   // 맞은 개수: 일문일답 · 확인 문제 두 칸을 한 줄에 나란히 (2026-12-03 선생님)
        var tag = function (need) { return need ? ' <span class="req">필수</span>' : ' <span class="opt">비우면 그대로</span>'; };
        var cell = function (id, name, tot, need) { return '<div style="flex:1;min-width:0"><label for="' + id + '">' + name + (tot ? ' <span class="meta">(' + tot + '문 중)</span>' : '') + tag(need) + '</label><input id="' + id + '" type="number" inputmode="numeric" min="0"' + (tot ? ' max="' + tot + '"' : '') + ' style="width:100%"></div>'; };
        return '<p class="meta" style="margin:10px 0 4px">맞은 개수</p><div style="display:flex;gap:10px;align-items:flex-end">' + cell('gr-cnt', w.checkTotal ? '일문일답' : '맞은 개수', w.total, needCnt) + (w.checkTotal ? cell('gr-chk', '확인 문제', w.checkTotal, needChk) : '') + '</div>';
      })() +
      '<button id="gr-send" class="btn block" type="button">제출하기</button><div class="bar" hidden><i></i></div><p id="gr-upMsg" class="msg" role="status"></p></div>';
    var files = [];
    function drawThumbs() {
      $('#gr-th').innerHTML = files.map(function (f, i) {
        return '<span class="th"><img alt="' + (i + 1) + '번째 사진" src="' + f.url + '"><button type="button" class="x" data-rm="' + i + '" aria-label="' + (i + 1) + '번째 사진 빼기">×</button></span>';
      }).join('');
      all('#gr-th [data-rm]').forEach(function (b) { b.onclick = function () { var k = +b.getAttribute('data-rm'); URL.revokeObjectURL(files[k].url); files.splice(k, 1); drawThumbs(); }; });
      $('#gr-panel label.cam').textContent = files.length ? '📷 한 장 더 찍기 (' + files.length + '장)' : '📷 사진 찍기';
    }
    function pick(e, maxAge, oldMsg) {
      var pm = $('#gr-phMsg'), list = Array.prototype.slice.call(e.target.files);
      pm.className = 'msg'; pm.textContent = '';
      list.forEach(function (f) {
        if (files.length >= MAX_BATCH) { pm.className = 'msg err'; pm.textContent = '한 번에 ' + MAX_BATCH + '장까지 올릴 수 있어요. 먼저 제출하고 「사진 더 올리기」로 이어서 올려 주세요.'; return; }
        if (f.lastModified && Date.now() - f.lastModified > maxAge) { pm.className = 'msg err'; pm.textContent = oldMsg; return; }
        files.push({ file: f, url: URL.createObjectURL(f) });
      });
      e.target.value = '';   // 같은 버튼으로 계속 찍을 수 있게
      drawThumbs();
    }
    $('#gr-ph').onchange = function (e) { pick(e, FRESH_MS, '방금 찍은 사진만 올릴 수 있어요. 「사진 찍기」를 눌러 문제집을 바로 찍어 주세요.'); };
    if (shot) $('#gr-ss').onchange = function (e) { pick(e, SHOT_MS, '하루 안에 찍은 스크린샷만 올릴 수 있어요. PDF 화면을 다시 캡처해 주세요.'); };
    $('#gr-send').onclick = function () {
      var msg = $('#gr-upMsg'), btn = $('#gr-send'), bar = box.querySelector('.bar'), fill = bar.querySelector('i');
      var noPh = !files.length, noCnt = $('#gr-cnt').value.trim() === '' && needCnt, noChk = needChk && $('#gr-chk').value.trim() === '';   // 사진·맞은 개수·(개념반) 확인 문제 점수가 다 있어야 제출 — 하나라도 없으면 사진을 올리지 않고 멈춤
      var miss = [noPh ? '사진' : '', noCnt ? (w.checkTotal ? '일문일답 맞은 개수' : '맞은 개수') : '', noChk ? '확인 문제 맞은 개수' : ''].filter(Boolean);
      if (miss.length) { msg.className = 'msg err'; msg.textContent = '아직 안 넣은 것: ' + miss.join(', ') + '. 모두 넣어 주세요.'; return; }
      setBusy(btn, true, '올리는 중…'); bar.hidden = false; msg.className = 'msg'; msg.textContent = '';
      var start = (w.photos || 0) + 1, i = 0, sent = 0, hashes = [], skipped = 0;
      function next() {
        if (i >= files.length) {
          if (!sent && !skipped && !w.done) { setBusy(btn, false, '제출하기'); msg.className = 'msg err'; msg.textContent = '이미 올린 사진이에요. 다른 쪽을 찍어 주세요.'; return; }
          return stuCall('hwFinish', { hw: hwId, count: $('#gr-cnt').value, check: $('#gr-chk') ? $('#gr-chk').value : '' }).then(function (r) {
            setBusy(btn, false, '제출하기');
            if (!r.ok) { msg.className = 'msg err'; msg.textContent = r.error; return; }
            files.forEach(function (f) { URL.revokeObjectURL(f.url); });
            show(r.data);
          });
        }
        msg.textContent = (i + 1) + ' / ' + files.length + '장 올리는 중';
        return compress(files[i].file).then(function (x) {
          // 한 번에 고른 사진 중 같은 사진은 한 장만
          if (x.hash && hashes.some(function (h) { return sameHash(h, x.hash); })) return { ok: true, data: { dup: 'same' } };
          if (x.hash) hashes.push(x.hash);
          return stuCall('hwPhoto', { hw: hwId, order: start + sent, mime: 'image/jpeg', b64: x.b64, hash: x.hash });
        }).then(function (r) {
          if (!r.ok) throw new Error(r.error);
          if (r.data && r.data.dup === 'same') skipped++; else sent++;
          i++; fill.style.width = Math.round(i / files.length * 100) + '%';
          return next();
        });
      }
      next().catch(function (e) {
        setBusy(btn, false, '다시 제출하기');
        msg.className = 'msg err';
        // 실패한 사진부터 다시: 저장된 사진은 목록에서 뺌
        files.splice(0, i + (/새로 찍어/.test(e.message || '') ? 1 : 0)).forEach(function (f) { URL.revokeObjectURL(f.url); });
        w.photos = (w.photos || 0) + sent;
        drawThumbs();
        msg.textContent = (e.message || '올리지 못했어요.') + (sent ? ' (앞의 ' + sent + '장은 저장됐어요.)' : '');
      });
    };
  }
  /* ---------- 자동 갱신: 60초마다 (2026-10-30 사용자: 시험 보는 동안 본인 성적·등수를 띄워 두기 · 2026-11-30 10초 → 60초) ----------
   * 접속기록에는 안 남김(poll). 화면이 보일 때만, 사진·기출 입력 중이거나 글자 칸에 커서가 있으면 건너뜀,
   * 30분 동안 아무것도 안 만지면 멈췄다가 만지면 다시 시작. 허브의 다른 탭이 가려져 있으면(offsetParent 없음) 건너뜀 */
  var POLL_MS = 60000, IDLE_MS = 30 * 60 * 1000, polling = false, lastTouch = Date.now(), lastJson = '', dver = '';   // dver = 서버 자료 판 번호(지난 응답)
  function poll() {
    if (!root || !code || !view || polling || busy || document.hidden || $('#gr-app').hidden || !root.getClientRects().length) return;
    if (Date.now() - lastTouch > IDLE_MS || $('#gr-panel .up')) return;
    var a = document.activeElement; if (a && root.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return;
    var g = gen; polling = true;
    call('login', { code: code, auto: 1, poll: 1, tok: tok, dver: dver }).then(function (r) {   // 내 열쇠를 같이 보내면 서버가 새 열쇠를 만들지 않음 · ver 가 같으면 서버가 「같음」만 답함
      polling = false;
      if (g !== gen || !r || !r.ok || !view || $('#gr-panel .up')) return;
      if (r.dver) dver = r.dver;
      if (r.same) return;   // 바뀐 게 없음 (서버가 표를 읽지 않음)
      tok = r.data.tok || tok;
      var keep = Object.assign({}, r.data); delete keep.tok;
      var js = JSON.stringify(keep);
      if (js === lastJson) return;   // 바뀐 게 없으면 다시 그리지 않음 (스크롤·펼침 그대로)
      lastJson = js;
      var y = getY(); show(r.data); setY(y);
    });
  }

  /* ---------- 공개 인터페이스 ---------- */
  function unmount() {
    gen++;
    timers.forEach(clearInterval); timers = [];
    if (ro) { ro.disconnect(); ro = null; } clearTimeout(roT); drawnW = -1;
    listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); }); listeners = [];
    if (root) { root.innerHTML = ''; root.classList.remove('gr'); }
    root = null; opts = null; view = null; code = ''; tok = ''; pracList = null; TIPS = [];
    kindSel = ''; subjSel = ''; wkSel = ''; tmSel = ''; tmKey = ''; busy = false; polling = false; lastJson = '';
  }
  function mount(rootEl, o) {
    if (!rootEl) throw new Error('HubGrades.mount: rootEl 이 없어요');
    if (root) unmount();
    opts = o || {};
    root = rootEl; gen++;
    env = opts.env === 'prod' ? 'prod' : 'dev';
    apiUrl = opts.apiUrl || '';
    demo = !!opts.demo || !apiUrl;
    code = String(opts.code || '').replace(/[\s\-]/g, '').toUpperCase();
    view = null; tok = ''; pracList = null; kindSel = ''; subjSel = ''; wkSel = ''; tmSel = ''; tmKey = ''; busy = false; polling = false; lastJson = ''; lastTouch = Date.now();
    root.classList.add('gr');
    root.innerHTML = SKELETON;
    bindTop();
    if (demo) $('#gr-demo').hidden = false;
    if (opts.name) $('#gr-nm').textContent = opts.name;
    $('#gr-refresh').onclick = function () { if (code) login(true); };
    ['click', 'touchstart', 'keydown', 'scroll'].forEach(function (ev) { on(window, ev, function () { lastTouch = Date.now(); }, { passive: true, capture: true }); });
    on(document, 'visibilitychange', function () { if (!document.hidden) poll(); });
    on(window, 'hub:char', function (e) { drawMongle(e && e.detail ? e.detail : null); });
    drawMongle();
    timers.push(setInterval(poll, POLL_MS));
    watchSize();
    if (!code) { showError('번호가 없어요. 다시 로그인해 주세요.'); return; }
    firstLoad();
  }
  /** 처음 화면으로 (지금 듣는 과목·가장 최근 달, 맨 위로) — 허브가 「내 성적」 탭을 다시 누를 때 쓸 수 있음 */
  function home() { if (root && view && !$('#gr-app').hidden) { kindSel = ''; subjSel = ''; wkSel = ''; tmSel = ''; tmKey = ''; renderTabs(); } setY(0); }
  /** 서버에서 다시 불러오기 (허브가 탭을 다시 열 때) */
  function refresh() { if (root && code && view) return login(true); }

  window.HubGrades = { mount: mount, unmount: unmount, home: home, refresh: refresh };
})();
