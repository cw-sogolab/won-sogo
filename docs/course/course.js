/* 「현채원T 전체 커리큘럼」 화면 (HubCourse) — 2026-11-29, 선생님이 고른 시안 A(표 한 장, 시안 course-sian.html, iCloud 일공/_보관/won-sogo_시안/v2/).
 *   HubCourse.mount(rootEl, { back() })   back: 「수업」 탭으로 돌아가기(허브가 줌)
 *   HubCourse.unmount()
 * 학생 화면 「수업」 탭에서 들어가는 따로 된 쪽(허브 주소 #course). 서버를 부르지 않는 고정 내용.
 * 내용은 선생님 확인 전 — 모르는 칸은 null → [ ]. 연간 흐름(월별 계획)은 선생님이 주시면 넣음(임의로 넣지 않음).
 * 넓으면 표(반을 옆으로 나란히), 좁으면 반마다 묶은 카드 — 둘 다 그려 두고 CSS 컨테이너 쿼리로 하나만 보임. CSS 는 course.css (전부 .crs 아래). */
(function () {
  'use strict';
  var D = {
    stages: [
      { k: 'k1', name: '개념반', sub: '개념 쌓기', lang: [['ko', '한국어'], ['ja', '일본어']],
        books: [['WON BASE', '과목별 5권 · 강마다 필기 · 일문일답 · 확인 문제', ['base-pol', 'base-eco', 'base-soc', 'base-his', 'base-geo']]],
        hw: '주간 일문일답',
        test: '소테스트 · 월말테스트 (한국어)' },
      { k: 'k2', name: '단풀반', sub: '심화 개념 및 문제 풀이', lang: [['ko', '한국어'], ['ja', '일본어']],
        books: [['WON UNIT', '과목별 5권 · OX · 기본 · 심화', ['unit-pol', 'unit-eco', 'unit-soc', 'unit-his', 'unit-geo']]],
        hw: 'EJU 기출문제',
        test: '월말테스트 (일본어)' },
      { k: 'k3', name: '실전반', sub: '실전 대비', lang: [['ja', '일본어']],
        books: [['WON STEP', '전과목 한 권 · STEP 1-3 · Final', ['step']], ['I WON', '모의고사 10회', ['iwon']], ['WON PICK', '단원별 문제은행', ['pick-pol', 'pick-eco', 'pick-soc', 'pick-geo', 'pick-his']]],
        hw: '수업 때 공지',
        test: '모의고사 · EJU 기출 — 환산점수 · 등수' }
    ],
    special: [
      { n: '지도', book: ['WON PAGE', '세계지리 · 日本 자료집', ['page-geo', 'page-jp']], lang: [['ko', '한국어'], ['ja', '일본어']] },
      { n: '연표', book: ['WON PAGE', '세계연표 자료집', ['page-his']], lang: [['ko', '한국어'], ['ja', '일본어']] },
      { n: '계산', book: ['WON WAY', '계산 파트', ['way-calc']], lang: [['ja', '일본어']] },
      { n: '도표', book: ['WON WAY', '도표 파트', ['way-graph']], lang: [['ja', '일본어']] },
      { n: '연도', book: ['WON WAY', '연도나열 파트', ['way-year']], lang: [['ja', '일본어']] }
    ],
    extra: [   // 그 외 추가 자료 — 표지·미리보기 없이 이름만 (2026-12-23 선생님)
      ['WON SHOT', '필수요약집 · 6월·11월 시험판'],
      ['WON WORD', '종합과목 시험지에 나오는 일본어 단어집']
    ]
  };
  var ROWS = [
    ['언어', function (x) { return lang(x.lang); }],
    ['교재', function (x) { return '<div class="crs-stack">' + x.books.map(bk).join('') + '</div>'; }],
    ['과제', function (x) { return x.hw ? esc(x.hw) : BL; }],
    ['시험', function (x) { return x.test ? esc(x.test) : BL; }]
  ];
  var BL = '<span class="crs-blank" title="아직 정해지지 않았어요">[ ]</span>';
  var root = null, onClick = null;
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lang(list) { return '<div class="crs-langs">' + list.map(function (l) { return '<span class="crs-lang ' + l[0] + '">' + esc(l[1]) + '</span>'; }).join('') + '</div>'; }
  var BASE = (document.currentScript && document.currentScript.src || 'course/course.js').replace(/course\.js.*$/, '') + 'covers/', PREVIEW = BASE.replace(/covers\/$/, 'preview/'), PV = '?v=20261223n';   // 미리보기 그림을 다시 뽑으면 PV 를 올림 (preview/{id}-N.jpg, 낮은 해상도 — 저장소가 공개라 전체 PDF 는 올리지 않음)
  function pages(id) { return /^(pick-|iwon)/.test(id) ? 0 : /^base-/.test(id) ? 5 : 3; }   // WON BASE 는 일문일답·확인문제 쪽까지, I WON·PICK 은 표지만
  function covers(b) {   // 교재 앞표지 작은 그림 (누르면 크게). 표지가 아직 없는 책은 그림 없음
    return b[2] ? '<span class="crs-cv">' + b[2].map(function (id) { return '<button type="button" data-cover="' + id + '" aria-label="' + esc(b[0]) + (pages(id) ? ' 표지·미리보기' : ' 표지') + '"><img src="' + BASE + id + '.jpg' + PV + '" alt="" loading="lazy"></button>'; }).join('') + '<small>' + (pages(b[2][0]) ? '누르면 미리보기' : '누르면 크게') + '</small></span>' : '';
  }
  function viewer(id) {   // 표지 + 안쪽 3쪽을 옆으로 넘겨 봄
    var imgs = [BASE + id + '-lg.jpg' + PV];
    var N = pages(id); for (var i = 1; i <= N; i++) imgs.push(PREVIEW + id + '-' + i + '.jpg' + PV);
    return '<button type="button" class="crs-x" data-close aria-label="닫기">✕</button>' + (N ? '<button type="button" class="crs-nav prev" data-step="-1" aria-label="이전 쪽">‹</button><button type="button" class="crs-nav next" data-step="1" aria-label="다음 쪽">›</button>' : '') + '<div class="crs-strip">' +
      imgs.map(function (u, n) { return '<figure><img src="' + u + '" alt="' + (n ? '미리보기 ' + n + '쪽' : '교재 표지') + '"><figcaption>' + (n ? '미리보기 ' + n + ' / ' + N : (N ? '표지 — 화살표나 밀기로 넘겨 보세요' : '표지')) + '</figcaption></figure>'; }).join('') + '</div>';
  }
  /* 화면 전체를 덮어야 해서 body 에 붙임 — .crs(컨테이너 쿼리) 안에 두면 긴 페이지 기준이 돼 그림이 잘림 */
  var box = null;
  function closeViewer() { if (!box) return; document.removeEventListener('keydown', onKey); box.remove(); box = null; }
  function onKey(e) { if (e.key === 'Escape') closeViewer(); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); }
  var at = 0, last = 3;
  function step(d) { if (!box) return; var s = box.querySelector('.crs-strip'); at = Math.max(0, Math.min(last, at + d)); s.scrollTo({ left: at * (s.clientWidth + 16), behavior: 'smooth' }); ends(); }
  function ends() { if (!last) return; box.querySelector('.prev').disabled = at <= 0; box.querySelector('.next').disabled = at >= last; }
  function openViewer(id) {
    closeViewer(); at = 0; last = pages(id);
    box = document.createElement('div'); box.className = 'crs-big'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '교재 미리보기'); box.innerHTML = viewer(id);
    document.body.appendChild(box); ends();
    box.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) return closeViewer();
      var n = e.target.closest('[data-step]'); if (n) step(+n.getAttribute('data-step'));
    });
    var st = box.querySelector('.crs-strip');
    st.addEventListener('scroll', function () { var i = Math.round(st.scrollLeft / (st.clientWidth + 16)); if (Math.abs(st.scrollLeft - i * (st.clientWidth + 16)) < 4) { at = i; ends(); } });   // 손으로 밀었을 때
    document.addEventListener('keydown', onKey);
  }
  function bk(b) { return '<div class="crs-bk"><b><i aria-hidden="true">W</i>' + esc(b[0]) + '</b><span>' + esc(b[1]) + '</span>' + covers(b) + '</div>'; }

  function table() {
    var s = D.stages, h = '<div class="crs-mx" role="table" aria-label="반별 언어 · 교재 · 과제 · 시험"><div class="crs-c0" role="columnheader"></div>' + s.map(function (x, i) {
      return '<div class="crs-h ' + x.k + '" role="columnheader"><b>' + (i + 1) + '. ' + esc(x.name) + '</b><span>' + esc(x.sub) + '</span></div>';
    }).join('');
    ROWS.forEach(function (r) {
      h += '<div class="crs-rl" role="rowheader">' + r[0] + '</div>' + s.map(function (x) { return '<div class="crs-td" role="cell">' + r[1](x) + '</div>'; }).join('');
    });
    return h + '</div>';
  }
  function cards() {   // 좁은 화면: 반마다 묶음
    return '<div class="crs-cards">' + D.stages.map(function (x, i) {
      return '<section class="crs-card ' + x.k + '"><div class="crs-h ' + x.k + '"><b>' + (i + 1) + '. ' + esc(x.name) + '</b><span>' + esc(x.sub) + '</span></div><dl>' +
        ROWS.map(function (r) { return '<div><dt>' + r[0] + '</dt><dd>' + r[1](x) + '</dd></div>'; }).join('') + '</dl></section>';
    }).join('') + '</div>';
  }
  function special() {
    return '<div class="crs-sp-t"><h2>특강</h2><span>단계와 따로 열리는 5개 특강</span></div><div class="crs-sp">' + D.special.map(function (x) {
      return '<div><h3>' + esc(x.n) + '<em>特講</em></h3>' + lang(x.lang) + bk(x.book) + '</div>';
    }).join('') + '</div>';
  }
  function extra() {
    return '<div class="crs-sp-t"><h2>그 외 자료</h2></div><div class="crs-sp crs-ex">' + D.extra.map(function (b) { return '<div>' + bk(b) + '</div>'; }).join('') + '</div>';
  }
  /* 교재 구매 문의 (2026-11-30 선생님): 현채원T 카카오톡 오픈프로필 — 퇴근 미션 「수업 문의하기」와 같은 주소 */
  var KAKAO = 'https://open.kakao.com/o/sFh5or9h';
  function buy() {
    return '<a class="crs-buy" href="' + KAKAO + '" target="_blank" rel="noopener"><span class="crs-buy-ic" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 4C7 4 3 7.1 3 11c0 2.5 1.7 4.7 4.2 6l-1 3.6c-.1.4.3.7.6.5l4.2-2.8c.3 0 .7.1 1 .1 5 0 9-3.1 9-7s-4-7.4-9-7.4z" fill="currentColor"/></svg></span>' +
      '<span class="crs-buy-t"><b>교재 구매는 현채원T 카카오톡으로 문의해 주세요</b><span>WON 시리즈 교재 · 가격 · 받는 방법</span></span><span class="crs-buy-go">카카오톡 문의 ›</span></a>';
  }
  var BACKBAR = true;   // 원외생 「커리큘럼」 탭처럼 돌아갈 곳이 없으면 숨김(mount 의 back 이 없을 때)
  function html() {
    return (BACKBAR ? '<div class="crs-bar"><button type="button" class="crs-back" data-back aria-label="수업으로 돌아가기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span>수업</span></div>' : '') +
      '<article class="crs-sheet"><header class="crs-top"><div><small>WON SOGO · 종합과목</small><h1>현채원T 전체 커리큘럼</h1></div>' +
      '<div class="crs-subj"><span>정치</span><span>경제</span><span>현대사회</span><span>역사</span><span>지리</span></div></header>' +
      table() + cards() + special() + extra() + buy() +
      '</article>';
  }
  function mount(rootEl, o) {
    BACKBAR = !!(o && o.back);
    if (root) unmount();
    root = rootEl; o = o || {};
    root.classList.add('crs');
    root.innerHTML = html();
    onClick = function (e) {
      var c = e.target.closest && e.target.closest('[data-cover]');
      if (c) { openViewer(c.getAttribute('data-cover')); return; }
      var b = e.target.closest && e.target.closest('[data-back]'); if (b && o.back) o.back(); };
    root.addEventListener('click', onClick);
    try { root.scrollTop = 0; window.scrollTo(0, 0); } catch (e) { /* */ }
  }
  function unmount() {
    closeViewer();
    if (!root) return;
    root.removeEventListener('click', onClick); root.innerHTML = ''; root.classList.remove('crs'); root = null; onClick = null;
  }
  window.HubCourse = { mount: mount, unmount: unmount };
})();
