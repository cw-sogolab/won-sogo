/* 허브 안 「수업」 탭 (HubCurriculum) — 2026-11-24, 새 디자인(sian-final ⑦ 수업 맵) 2026-11-26.
 *   HubCurriculum.mount(rootEl, { session, today?, onAuthError?, open? }) / HubCurriculum.unmount()
 *   open(what)  허브의 따로 된 화면 열기 — 'course' = 현채원T 전체 커리큘럼(course/). 없으면 그 버튼을 안 그림
 *   session  hub-session.js 의 HubSession (또는 같은 모양: call(action, payload) → Promise<{ok,data,error,needLogin}>)
 *   today    'YYYY-MM-DD' — 「오늘」을 바꿔 보고 싶을 때만 (시험·시연용)
 *   onAuthError(msg)  서버가 다시 로그인하라고 할 때 허브가 로그인 화면으로 돌리게 부름 (선택)
 *   HubCurriculum.refresh()  서버에서 다시 불러오기 (허브가 탭을 다시 열 때)
 *
 * 「수업 맵」(고른 반의 이번 달 회차 — 계산은 mapModel 주석)만 보여 줌. 수업계획서 목록·전체 과정은 학생 화면에서 뺌(2026-11-29 선생님 지시 — 전체 커리큘럼은 따로 된 쪽으로).
 * 색·글꼴은 docs/dev/assets/ds.css 변수만(다크 = <html data-theme="dark">). 캐릭터는 HubMongle(+HubSession.char) → 없으면 HubMascots.
 * 서버 계약: data.classes[{code,name,kind('개념'|'단풀'|'실전'),time,months:[{month:'2026-11',head,rows:[{round,date,content,range,homework}],cal:{start,end,off}}]}]  (최근 달이 먼저)
 * 규칙·계산은 서버 몫, 이 파일은 그리기만 한다. CSS 는 cur.css (전부 .cur 아래). 전역에는 window.HubCurriculum 하나만 둔다.
 *
 * 「전체 과정」 내용의 출처 (선생님 확인용 — 확정되지 않은 것은 [ ] 로 비워 둠):
 *   일공/CLAUDE.md · 1_수업/CLAUDE.md · 01_개념반·02_단풀반·03_실전반 CLAUDE.md · 개념반 _진행.md
 *   5_WON시리즈/CLAUDE.md · 5_WON시리즈/_공통/교재_이름체계.md
 *   메모: silijeon-bc-2027-curriculum · test-language-by-level · won-base-concept-book · book-naming-one-won · won-way-three-parts · question-bank-class-use
 *   ilgong/hub/CLAUDE.md(성적 노트 규칙 18·20·21·29) · 9_운영/학원/강의계획서/26 (수업계획서 머리·회차 칸 이름) */
(function () {
  'use strict';
  var root = null, gen = 0, session = null, opts = null, data = null, clsSel = 0, openM = {}, listeners = [], TODAY = '';
  var SUBJ = [
    { n: '정치', c: '#FC5230' }, { n: '경제', c: '#5A6FD6' }, { n: '현대사회', c: '#2E9ED8' }, { n: '역사', c: '#D99A00' }, { n: '지리', c: '#5F9467' }
  ];

  /* ---------- 작은 도우미 ---------- */
  function $(s, r) { return (r || root).querySelector(s); }
  function all(s, r) { return Array.prototype.slice.call((r || root).querySelectorAll(s)); }
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function on(t, ev, fn, o) { t.addEventListener(ev, fn, o); listeners.push([t, ev, fn, o]); }
  function mas(id, size, cls) { return window.HubMascots ? window.HubMascots.svg(id, size, cls || '') : ''; }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(y, m, d) { return y + '-' + p2(m) + '-' + p2(d); }
  function todayIso() {
    if (TODAY) return TODAY;
    var n = new Date(); return isoOf(n.getFullYear(), n.getMonth() + 1, n.getDate());
  }
  function wd(iso) { var p = iso.split('-'); return '일월화수목금토'.charAt(new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay()); }
  function monthLabel(m) { var p = String(m).split('-'); return p.length >= 2 ? p[0] + '년 ' + (+p[1]) + '월' : String(m); }
  /** 'YYYY-MM-DD'(시각 붙어도 됨) · 'M월 D일' · 'M/D' → {iso,m,d}. 연도는 그 달(ym)에서 가져옴. 못 읽으면 null */
  function parseDate(s, ym) {
    s = String(s === null || s === undefined ? '' : s);
    var m = /(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(s), y = ym ? +String(ym).split('-')[0] : new Date().getFullYear();
    if (m) return { iso: isoOf(+m[1], +m[2], +m[3]), m: +m[2], d: +m[3] };
    m = /(\d{1,2})\s*월\s*(\d{1,2})\s*일?/.exec(s) || /(\d{1,2})\s*\/\s*(\d{1,2})/.exec(s);
    if (m) return { iso: isoOf(y, +m[1], +m[2]), m: +m[1], d: +m[2] };
    return null;
  }
  function dateText(pd) { return pd.m + '/' + pd.d; }
  function subjOf(name) {
    name = String(name || '');
    for (var i = 0; i < SUBJ.length; i++) if (name.indexOf(SUBJ[i].n) >= 0) return SUBJ[i];
    if (/현사/.test(name)) return SUBJ[2];
    return null;
  }

  /* ---------- 캐릭터 (몽글이) — 빈 화면·오류·완강 자리와 수업 맵에만 ----------
   * window.HubMongle(assets/mongle.js) + HubSession.char() 가 있으면 내 몽글이, 없으면 HubMascots 대체 그림, 그것도 없으면 빈 자리.
   * 자리는 <span class="cur-ch" data-chs data-che data-chf> 로 그려 두고, hub:char 이벤트가 오면 다시 채움. */
  var charSt = null;
  function charInner(size, expr, fb) {
    var M = window.HubMongle;
    if (M && (M.avatar || M.svg)) {
      try {
        var st = charSt ? charSt.state : null, show = !charSt || charSt.show !== false;
        var nm = session && session.name ? String(session.name) : '';
        if (!show && M.avatar) return M.avatar(st, size, { show: false, initial: nm.charAt(0) || '나', expr: expr || 'base' });
        return M.svg(st, size, { expr: expr || 'base', anim: true, shadow: true });
      } catch (e) { /* 대체 그림으로 */ }
    }
    return fb ? mas(fb, size, 'hm-float') : '';
  }
  function charSlot(size, expr, fb, cls) {
    return '<span class="cur-ch' + (cls ? ' ' + cls : '') + '" aria-hidden="true" data-chs="' + size + '" data-che="' + esc(expr || 'base') + '" data-chf="' + esc(fb || '') + '">' + charInner(size, expr, fb) + '</span>';
  }
  function refreshChars() {
    if (!root) return;
    all('.cur-ch').forEach(function (el) { el.innerHTML = charInner(+el.getAttribute('data-chs'), el.getAttribute('data-che'), el.getAttribute('data-chf')); });
  }
  function loadChar() {
    if (!session || typeof session.char !== 'function') return;
    var s0 = session;
    try {
      Promise.resolve(session.char()).then(function (r) {
        if (!root || session !== s0) return;
        var d = r && r.data ? r.data : r;
        if (d && (d.state || d.show !== undefined)) { charSt = { state: d.state || null, show: d.show }; refreshChars(); }
      }, function () { /* 기본 몽글이 그대로 */ });
    } catch (e) { /* */ }
  }

  /* ---------- 작은 아이콘 (수업 맵) ---------- */
  var IC = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="10" fill="#17966A"/><circle cx="12" cy="11.6" r="10" fill="#3CC995"/><path d="M7.4 11.8l3.2 3.2 6-6.4" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V8.6a4 4 0 0 1 8 0V11" fill="none" stroke="#8C86AB" stroke-width="2.6" stroke-linecap="round"/><rect x="5" y="11" width="14" height="10.2" rx="3.6" fill="#77719A"/><rect x="5" y="10.2" width="14" height="10" rx="3.6" fill="#A9A4C8"/><circle cx="12" cy="14.6" r="1.7" fill="#4E4870"/><rect x="11.2" y="15" width="1.6" height="3" rx=".8" fill="#4E4870"/></svg>',
    miss: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="10" fill="#B8432F"/><circle cx="12" cy="11.6" r="10" fill="#F2735C"/><path d="M8.4 8l7.2 7.2M15.6 8l-7.2 7.2" stroke="#fff" stroke-width="2.8" fill="none" stroke-linecap="round"/></svg>',
    gift: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.6" y="11" width="14.8" height="10.2" rx="3" fill="#D63F78"/><rect x="4.6" y="10.4" width="14.8" height="10" rx="3" fill="#FF6E9F"/><rect x="3.4" y="7.4" width="17.2" height="5.4" rx="2.6" fill="#FF86B0"/><rect x="10.6" y="7.4" width="2.8" height="13.2" fill="#FFC93D"/><ellipse cx="9.1" cy="5.7" rx="3.2" ry="2" fill="#FFC93D" transform="rotate(24 9.1 5.7)"/><ellipse cx="14.9" cy="5.7" rx="3.2" ry="2" fill="#FFC93D" transform="rotate(-24 14.9 5.7)"/><circle cx="12" cy="7" r="1.7" fill="#E5A400"/></svg>'
  };

  /* ---------- 틀 ---------- */
  function topHtml() {
    return '<header class="cur-top"><div class="cur-top-t"><p class="cur-hi" id="cur-hi">안녕하세요</p><h1 class="cur-title">수업</h1><p class="cur-sum" id="cur-sum"></p></div>' +
      '<button type="button" class="cur-link" id="cur-refresh">새로고침</button></header>' +
      '<div id="cur-chipbox"></div>' +
      '<section class="cur-sec cur-mapsec" id="cur-map" aria-label="수업 맵"><div id="cur-mapbody">' + SKELETON_MAP + '</div></section>' +
      (opts && opts.open ? '<button type="button" class="cur-card cur-course" id="cur-course"><span class="cur-course-t"><small>개념반 · 단풀반 · 실전반 · 특강</small><b>현채원T 전체 커리큘럼</b><span>반마다 교재 · 언어 · 과제 · 시험을 한눈에</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>' : '');
  }
  var SKELETON_MAP = '<div class="cur-card cur-skelmap"><i class="a"></i><i class="b"></i><i class="c"></i></div>';
  var SKELETON_PLAN = '<p class="cur-loadmsg" role="status">수업 일정을 불러오는 중…</p>';
  function planShell(inner) {
    return '<div id="cur-planbody">' + inner + '</div>';   // 빈 화면·오류 안내 자리 (학생 화면에는 수업계획서를 보여 주지 않음 — 2026-11-29)
  }
  function stateCard(expr, fb, title, msg, btn) {
    return '<div class="cur-card cur-state">' + charSlot(96, expr, fb) + '<p class="cur-state-t">' + esc(title) + '</p>' + (msg ? '<p class="cur-state-m">' + esc(msg) + '</p>' : '') + (btn ? '<button type="button" class="cur-btn" id="cur-retry">' + esc(btn) + '</button>' : '') + '</div>';
  }

  /* ---------- 서버에서 받기 ---------- */
  function load() {
    var g = ++gen;
    $('#cur-planbody').innerHTML = SKELETON_PLAN;
    $('#cur-mapbody').innerHTML = SKELETON_MAP; $('#cur-map').hidden = false;
    var p;
    try { p = Promise.resolve(session.call('curriculum', {})); } catch (e) { p = Promise.resolve({ ok: false, error: '서버를 부를 수 없어요.' }); }
    return p.then(function (r) {
      if (g !== gen || !root) return;
      if (!r || !r.ok) {
        if (r && r.needLogin && opts.onAuthError) { opts.onAuthError(r.error || '다시 로그인해 주세요.'); return; }
        showError((r && r.error) || '수업 일정을 불러오지 못했어요.'); return;
      }
      data = normalize(r.data); render();
    }, function () { if (g === gen && root) showError('인터넷 연결을 확인하고 다시 시도해 주세요.'); });
  }
  function showError(msg) {
    $('#cur-chipbox').innerHTML = ''; $('#cur-map').hidden = true;
    $('#cur-planbody').innerHTML = stateCard('base', 'm-cloud', '불러오지 못했어요', msg, '다시 불러오기');
    var b = $('#cur-retry'); if (b) b.onclick = load;
    setSummary(null);
  }
  /** 서버 응답 정리: 달 안의 회차·휴강을 날짜순 한 줄 목록(items)으로 */
  function normalize(d) {
    var cls = (d && d.classes) || [];
    return cls.map(function (c) {
      var months = (c.months || []).map(function (m) { return prepMonth(m); });
      return { code: c.code, name: c.name || '', kind: c.kind || '', time: c.time || '', months: months };
    });
  }
  function offList(m) {
    var out = [], off = (m.cal && m.cal.off) || [];
    off.forEach(function (o) {
      var ds = Array.isArray(o) ? o[0] : (o && typeof o === 'object' ? (o.date || o.day) : o);
      var lb = Array.isArray(o) ? o[1] : (o && typeof o === 'object' ? (o.label || o.memo || o.note) : '');
      var pd = parseDate(ds, m.month); if (pd) out.push({ pd: pd, label: lb ? String(lb) : '' });
    });
    return out;
  }
  function prepMonth(m) {
    var items = [], seen = {}, head = m.head || null;
    (m.rows || []).forEach(function (r) {
      var pd = parseDate(r.date, m.month), content = String(r.content || '').trim(), isOff = /휴강/.test(content) && !String(r.range || '').trim();
      if (!pd && !content && !String(r.round || '').trim()) return;
      if (pd) seen[pd.iso] = 1;
      items.push({ type: isOff ? 'off' : 'class', att: String(r.att || ''), sub: r.sub === undefined ? null : String(r.sub), round: String(r.round === null || r.round === undefined ? '' : r.round), pd: pd, rawDate: String(r.date || ''), content: content, range: String(r.range || '').trim(), homework: String(r.homework || '').trim() });
    });
    var cal = m.cal || null;
    offList(m).forEach(function (o) {
      if (seen[o.pd.iso]) { items.forEach(function (it) { if (it.pd && it.pd.iso === o.pd.iso && o.label && !it.content) it.content = o.label; }); return; }
      if (cal && cal.start && cal.end) { var a = parseDate(cal.start, m.month), b = parseDate(cal.end, m.month); if (a && b && (o.pd.iso < a.iso || o.pd.iso > b.iso)) return; }
      items.push({ type: 'off', round: '', pd: o.pd, rawDate: '', content: o.label, range: '', homework: '' });
    });
    items.sort(function (a, b) { var x = a.pd ? a.pd.iso : '', y = b.pd ? b.pd.iso : ''; return x === y ? 0 : (!x ? 1 : (!y ? -1 : (x < y ? -1 : 1))); });
    var n = items.filter(function (i) { return i.type === 'class'; }).length;
    return { month: m.month, head: head, cal: cal, items: items, count: n, full: typeof m.full === 'boolean' ? m.full : undefined, miss: m.miss };
  }
  /** 이 반에서 오늘 이후 첫 수업: {mi,ii,iso} */
  function nextOf(c) {
    var best = null, t = todayIso();
    c.months.forEach(function (m, mi) {
      m.items.forEach(function (it, ii) {
        if (it.type !== 'class' || !it.pd || it.pd.iso < t) return;
        if (!best || it.pd.iso < best.iso) best = { mi: mi, ii: ii, iso: it.pd.iso, item: it };
      });
    });
    return best;
  }

  /* ---------- 수업 맵 ----------
   * 반 하나의 「이번 달」(오늘이 든 달 → 없으면 다음 수업이 있는 달 → 없으면 회차가 있는 가장 최근 달) 회차(휴강 뺌)를 날짜순으로 칸에 놓음.
   * 출석은 서버가 줌(att, 2026-11-30): 'yes' 출석(그날 퇴근 미션 기록) · 'no' 결석(지난 날, 기록 없음) · 'free' 미션을 안 한 날(결석 아님). att 가 없고 날짜 < 오늘이면(옛 서버) 완료.
   * 오늘 이후 첫 회차(오늘 포함, 아직 안 냄) = 진행 중, 나머지 = 잠김. 완강 = 남은 날·결석 없이 출석이 절반 이상 → 별 20개. 끝 칸 = 완강 보상. */
  function mapMonthOf(c) {
    var ym = todayIso().slice(0, 7), i;
    for (i = 0; i < c.months.length; i++) if (c.months[i].month === ym && c.months[i].count) return c.months[i];
    var nx = nextOf(c); if (nx && c.months[nx.mi].count) return c.months[nx.mi];
    for (i = 0; i < c.months.length; i++) if (c.months[i].count) return c.months[i];
    return null;
  }
  function mapModel(c) {
    var m = mapMonthOf(c); if (!m) return null;
    var t = todayIso(), nowSet = false, done = 0, missed = 0, yes = 0, seen = false;
    var nodes = m.items.filter(function (it) { return it.type === 'class'; }).map(function (it, i) {
      var st;
      if (it.att) seen = true;
      if (it.sub !== null) { st = it.sub === 'yes' ? 'done' : it.sub === 'no' ? 'miss sub' : 'past'; done++; }   // 개념반: 초록은 낸 회차만
      else if (it.att === 'no') { st = 'miss'; missed++; }
      else if (it.att || (it.pd && it.pd.iso < t)) { st = 'done'; done++; if (it.att === 'yes') yes++; }
      else if (!nowSet) { st = 'now'; nowSet = true; }
      else st = 'lock';
      var rn = parseInt(it.round, 10);
      return { it: it, st: st, no: isFinite(rn) && rn > 0 ? rn : i + 1 };
    });
    var left = nodes.length - done - missed;
    return { m: m, nodes: nodes, total: nodes.length, done: done, missed: missed, yes: yes, att: seen, left: left, full: typeof m.full === 'boolean' ? m.full : left === 0 && missed === 0 && (!seen || yes * 2 >= nodes.length) };   // 완강은 서버 판정(옛 서버면 화면 계산)
  }
  /** 칸 위치: 3칸씩 아래에서 위로 지그재그(뱀 모양), 맨 끝이 완강 보상. 가로는 340 기준(%로 늘고 줄어듦) */
  var MW = 340, XS = [64, 170, 276], ROWH = 88, PADT = 76, PADB = 44;
  function mapGeom(n) {
    var total = n + 1, rows = Math.ceil(total / 3), H = PADT + (rows - 1) * ROWH + PADB, pts = [];
    for (var i = 0; i < total; i++) {
      var r = Math.floor(i / 3), k = i % 3, col = r % 2 === 0 ? k : 2 - k;
      pts.push({ x: XS[col], y: H - PADB - r * ROWH + (k === 1 ? 8 : 0) });
    }
    return { H: H, pts: pts };
  }
  function roadD(pts) {
    if (!pts.length) return '';
    var d = 'M' + pts[0].x + ' ' + pts[0].y;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i];
      if (a.x === b.x) { var bx = a.x > MW / 2 ? a.x + 48 : a.x - 48; d += 'C' + bx + ' ' + a.y + ' ' + bx + ' ' + b.y + ' ' + b.x + ' ' + b.y; }
      else { var mx = (a.x + b.x) / 2; d += 'C' + mx + ' ' + a.y + ' ' + mx + ' ' + b.y + ' ' + b.x + ' ' + b.y; }
    }
    return d;
  }
  function pctX(x) { return (x / MW * 100).toFixed(2) + '%'; }
  function nodeLabel(nd) {
    var it = nd.it, d = it.pd ? dateText(it.pd) + '(' + wd(it.pd.iso) + ')' : (it.rawDate || '날짜 미정');
    return nd.no + '회 ' + d + (it.content ? ' ' + it.content : '') + ' — ' + (nd.st === 'done' ? (it.att === 'yes' ? '출석' : '완료') : nd.st === 'miss sub' ? '안 낸 것 있음' : nd.st === 'past' ? '수업 지남' : nd.st === 'miss' ? '결석' : nd.st === 'now' ? '이번 회차' : '아직');
  }
  function mapHtml(c) {
    var md = mapModel(c);
    if (!md) return '';
    var g = mapGeom(md.total), pts = g.pts, goal = pts[md.total], all = md.full, over = md.left === 0, con = c.kind === '개념';   // 개념반: 퇴근 미션(출석) 없음 — 숙제·시험을 다 내면 완강
    var nowI = -1; md.nodes.forEach(function (nd, i) { if (nd.st === 'now') nowI = i; });
    var doneTo = over ? md.total - (all ? 0 : 1) : (nowI >= 0 ? nowI : md.done - 1);   // 초록 길은 지금 칸까지
    var dRoad = roadD(pts), dDone = doneTo > 0 ? roadD(pts.slice(0, doneTo + 1)) : '';
    var svg = '<svg class="cur-ln" viewBox="0 0 ' + MW + ' ' + g.H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="' + dRoad + '" transform="translate(0 6)" class="r-edge" vector-effect="non-scaling-stroke"/>' +
      '<path d="' + dRoad + '" class="r-road" vector-effect="non-scaling-stroke"/>' +
      '<path d="' + dRoad + '" class="r-dot" vector-effect="non-scaling-stroke"/>' +
      (dDone ? '<path d="' + dDone + '" class="r-done" pathLength="100" vector-effect="non-scaling-stroke"/>' : '') + '</svg>';
    var nodes = md.nodes.map(function (nd, i) {
      var p = pts[i], bd = nd.st === 'done' ? '<i class="cur-bd">' + IC.check + '</i>' : nd.st === 'miss' || nd.st === 'miss sub' ? '<i class="cur-bd">' + IC.miss + '</i>' : nd.st === 'lock' ? '<i class="cur-bd">' + IC.lock + '</i>' : '';
      return '<li class="cur-nd ' + nd.st + '" style="left:' + pctX(p.x) + ';top:' + p.y + 'px" title="' + esc(nodeLabel(nd)) + '"' + (nd.st === 'now' ? ' aria-current="step"' : '') + '><span class="cur-vh">' + esc(nodeLabel(nd)) + '</span><b aria-hidden="true">' + nd.no + '</b>' + bd + '</li>';
    }).join('');
    nodes += '<li class="cur-nd goal' + (all ? ' got' : '') + '" style="left:' + pctX(goal.x) + ';top:' + goal.y + 'px"><span class="cur-vh">' + (all ? '완강 보상 — 받았어요' : '완강 보상') + '</span><i class="cur-gi">' + IC.gift + '</i><span class="cur-cap">' + (all ? '완강!' : '완강하면 별 20') + '</span></li>';
    // 말풍선 + 내 몽글이
    var extra = '', who;
    if (nowI >= 0) {
      var np = pts[nowI], nit = md.nodes[nowI].it, say = nit.pd ? (nit.pd.iso === todayIso() ? '오늘' : dateText(nit.pd) + '(' + wd(nit.pd.iso) + ')') : '다음';
      extra += '<span class="cur-say" style="left:' + pctX(np.x) + ';top:' + (np.y - 27 - 30) + 'px">' + esc(say) + '</span>';
      // 내 몽글이는 진행 중 칸 바로 옆(판 가운데 쪽)에 섬 — 길이 꺾이는 칸에서도 칸을 가리지 않게
      who = { x: np.x + (np.x < MW / 2 ? 50 : -50), y: np.y + 12 };
    } else if (all) who = { x: goal.x, y: goal.y - 26 };   // 완강: 보상 공 위에 올라섬
    else { var lp = pts[md.total - 1]; who = { x: lp.x + (lp.x < MW / 2 ? 50 : -50), y: lp.y + 12 }; }
    extra += '<div class="cur-me" style="left:' + pctX(who.x) + ';top:' + who.y + 'px">' + charSlot(42, all ? 'happy' : 'base', all ? 'm-party-happy' : 'm-rocket-happy') + '</div>';
    var nowNd = nowI >= 0 ? md.nodes[nowI] : null, info;
    if (nowNd) {
      var it = nowNd.it;
      info = '<div class="cur-nowc"><span class="cur-nowl">' + (it.pd && it.pd.iso === todayIso() ? '오늘 수업' : '다음 수업') + ' · <b class="num">' + nowNd.no + '</b>회' + (it.pd ? ' · <b class="num">' + dateText(it.pd) + '</b>(' + wd(it.pd.iso) + ')' : '') + '</span>' +
        '<p class="cur-nowt">' + (it.content ? esc(it.content) : '<span class="cur-dim">내용 미정</span>') + '</p>' + (it.range ? '<p class="cur-rg"><span>범위</span>' + esc(it.range) + '</p>' : '') + '</div>';
    } else info = '<div class="cur-nowc done"><span class="cur-nowl">' + esc(monthLabel(md.m.month).replace(/^\d+년 /, '')) + ' 수업</span><p class="cur-nowt">' + (all ? (md.att || con ? '이번 달 수업을 다 들었어요. 완강 별 20개!' : '이번 달 수업을 다 들었어요') : '이번 달 수업이 끝났어요') + '</p></div>';
    var miss = con && md.m.miss ? [md.m.miss.hw ? '숙제 ' + md.m.miss.hw + '개' : '', md.m.miss.test ? '테스트 ' + md.m.miss.test + '개' : ''].filter(Boolean).join(' · ') : '';
    if (miss) info += '<p class="cur-miss">안 낸 것: <b>' + miss + '</b></p>';
    if (con) info += '<p class="cur-att">그 달 숙제 · 주차 소테스트 · 월말테스트를 모두 내면 완강이에요(별 20).</p>';
    else if (md.att) info += '<p class="cur-att">출석은 수업 날 퇴근 미션 기록으로 세요. 미션이 없던 날은 결석이 아니에요.' + (md.missed ? ' 결석 <b class="num">' + md.missed + '</b>회' : '') + '</p>';
    var sj = subjOf(c.name);
    return '<div class="cur-card cur-mapc"><div class="cur-maph">' +
      '<div class="cur-pills"><span class="cur-pw">' + (sj ? '<i class="cur-kdot" style="background:' + sj.c + '"></i>' : '') + esc((c.kind && c.kind !== '특강' ? c.kind + '반 · ' : '') + c.name) + '</span>' + (miss && over ? '' : '<span class="cur-pw num">' + md.done + ' / ' + md.total + '</span>') + '</div>' +
      '<p class="cur-mapm">' + esc(monthLabel(md.m.month)) + ' 수업 맵</p>' +
      '<p class="cur-left">' + (all ? '완강했어요' : over ? (con ? (miss ? '수업 <span class="num">' + md.total + '</span>회 종료' : '이번 달 수업이 끝났어요') : '<span class="num">' + md.total + '</span>회 중 <span class="num">' + md.done + '</span>회 출석') : md.missed || con ? '남은 수업 <span class="num">' + md.left + '</span>회' : '완강까지 <span class="num">' + md.left + '</span>회 남음') + '</p>' +
      '<div class="cur-prog" role="progressbar" aria-label="이번 달 들은 회차" aria-valuemin="0" aria-valuemax="' + md.total + '" aria-valuenow="' + md.done + '"><i style="width:' + (md.total ? (md.done / md.total * 100).toFixed(1) : 0) + '%"></i></div>' +
      info + '</div>' +
      '<div class="cur-path" style="height:' + g.H + 'px">' + svg + '<ol class="cur-nds" aria-label="' + esc(monthLabel(md.m.month)) + ' 회차 ' + md.total + '개">' + nodes + '</ol>' + extra + '</div></div>';
  }

  /* ---------- 그리기 ---------- */
  function setSummary(cls) {
    var el = $('#cur-sum'), hi = $('#cur-hi');
    var nm = session && session.name ? String(session.name) : '';
    hi.textContent = nm ? '안녕하세요, ' + nm + '님' : '안녕하세요';
    if (!cls || !cls.length) { el.textContent = ''; el.hidden = true; return; }
    el.hidden = false;
    var nx = null;
    cls.forEach(function (c) { var n = nextOf(c); if (n && (!nx || n.iso < nx.iso)) nx = { n: n, c: c }; });
    if (nx) {
      var d = nx.n.item.pd;
      el.innerHTML = '다음 수업은 <b>' + dateText(d) + '(' + wd(d.iso) + ')</b> · ' + esc(nx.c.name);
    } else { el.textContent = ''; el.hidden = true; }
  }
  /** 처음 고를 반: 다음 수업이 가장 가까운 반 */
  function firstCls(cls) {
    var best = -1, bi = '';
    cls.forEach(function (c, i) { var n = nextOf(c); if (n && (best < 0 || n.iso < bi)) { best = i; bi = n.iso; } });
    return best < 0 ? 0 : best;
  }
  var picked = false;
  function render() {
    var cls = data || [];
    if (!cls.length) { $('#cur-chipbox').innerHTML = ''; $('#cur-map').hidden = true; $('#cur-planbody').innerHTML = stateCard('base', 'm-cactus', '수강 중인 반이 없어요', '반이 정해지면 이곳에 수업 맵이 나타나요.'); setSummary(null); return; }
    if (!cls.some(function (c) { return c.months.length; })) { $('#cur-chipbox').innerHTML = ''; $('#cur-map').hidden = true; $('#cur-planbody').innerHTML = stateCard('base', 'm-cloud-happy', '아직 수업 일정이 없어요', '일정이 정해지면 이곳에서 볼 수 있어요.'); setSummary(cls); return; }
    if (!picked) { clsSel = firstCls(cls); picked = true; }
    if (clsSel >= cls.length) clsSel = 0;
    setSummary(cls);
    $('#cur-chipbox').innerHTML = cls.length > 1 ? '<div class="cur-chips" role="tablist" aria-label="내 반">' + cls.map(function (c, i) {
      var sj = subjOf(c.name);
      return '<button type="button" role="tab" class="cur-chip" data-i="' + i + '" aria-selected="' + (i === clsSel) + '">' + (sj ? '<i class="cur-kdot" style="background:' + sj.c + '"></i>' : '') + esc(c.name) + (c.time ? '<small>' + esc(c.time) + '</small>' : '') + '</button>';
    }).join('') + '</div>' : '';
    all('.cur-chip').forEach(function (b) { b.onclick = function () { clsSel = +b.getAttribute('data-i'); render(); }; });
    var mh = mapHtml(cls[clsSel]);
    $('#cur-map').hidden = !mh; $('#cur-mapbody').innerHTML = mh;
    $('#cur-planbody').innerHTML = '';
  }
  /* ---------- 공개 인터페이스 ---------- */
  function unmount() {
    gen++;
    listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); }); listeners = [];
    if (root) { root.innerHTML = ''; root.classList.remove('cur'); }
    root = null; session = null; opts = null; data = null; clsSel = 0; openM = {}; TODAY = ''; charSt = null; picked = false;
  }
  function mount(rootEl, o) {
    if (!rootEl) throw new Error('HubCurriculum.mount: rootEl 이 없어요');
    if (root) unmount();
    opts = o || {}; session = opts.session;
    if (!session || typeof session.call !== 'function') throw new Error('HubCurriculum.mount: session(HubSession) 이 없어요');
    root = rootEl; gen++; data = null; clsSel = 0; openM = {}; charSt = null; picked = false;
    TODAY = /^\d{4}-\d{2}-\d{2}$/.test(opts.today || '') ? opts.today : '';
    if (window.HubMascots) window.HubMascots.mount();
    try { if (window.HubMongle && window.HubMongle.mount) window.HubMongle.mount(); } catch (e) { /* */ }
    root.classList.add('cur');
    root.innerHTML = topHtml() + planShell(SKELETON_PLAN);
    $('#cur-refresh').onclick = function () { load(); };
    var cb = $('#cur-course'); if (cb) cb.onclick = function () { opts.open('course'); };
    on(window, 'hub:char', function (e) {
      var d = e && e.detail; if (!d) return;
      charSt = { state: d.state || (charSt && charSt.state) || null, show: d.show !== undefined ? d.show : (charSt ? charSt.show : true) }; refreshChars();
    });
    setSummary(null);
    loadChar();
    load();
  }
  function refresh() { if (root) return load(); }
  window.HubCurriculum = { mount: mount, unmount: unmount, refresh: refresh };
})();
