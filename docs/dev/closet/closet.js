/* 꾸미기 — 시안 sian-final ⑥: 미리 보기 · 색/모자/안경/키링 · 전체·희귀·힙 · 잠긴 아이템은 자물쇠+조건(+진행도).
 *   HubCloset.mount(rootEl, { session, back() })   back: 뒤로 가기(허브가 홈으로 돌려 줌)
 *   가진 아이템을 누르면 바로 입고(HubMongle.pop) 서버에 저장(HubSession.setChar — 빠르게 여러 번 누르면 마지막 것만 한 번).
 *   「상점」(grade shop): 안 산 아이템은 별 값 꼬리표 → 누르면 사기 확인(HubSession.buy) → 사면 바로 입음. 위쪽 별 개수 → 별 랭킹(내 순위 카드 · TOP 3 · 내 주변, HubSession.starRank, 반 구분 없음). 2026-11-29.
 *   위쪽 「사용설명서」 버튼 → 사용법 시트(입히기 · 잠긴 아이템 · 등급 · 얻는 방법 · 별 · 캐릭터 끄기). 2026-11-29.
 *   잠긴 아이템은 입지 않고 조건만 알려 줌(서버도 「아직 얻지 못한 아이템이에요」로 막음). CSS 는 closet.css (.closet 아래). */
(function () {
  'use strict';
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ic(n) { return window.HubIcons ? HubIcons.ic(n) : ''; }
  var KINDS = [['body', '색'], ['hat', '모자'], ['glasses', '안경'], ['charm', '키링'], ['bg', '배경'], ['hand', '소지품']];
  var GRADE = { rare: '희귀', hip: '힙', shop: '상점' };
  var BODYVAR = { lavender: '--lav', peach: '--peach', mint: '--mint', sky: '--sky', butter: '--butter' };

  var root = null, O = {}, gen = 0, CH = null, tab = 'hat', gf = '', st = null, saved = null, tSave = 0, tToast = 0, tMood = 0, expr = 'base', pending = false;

  function names() { var m = {}; (window.HubSession && HubSession.items ? HubSession.items() : []).forEach(function (x) { m[x.kind + ':' + x.id] = x; }); return m; }
  function art(kind, id) {
    if (window.HubMongle && HubMongle.icon) return HubMongle.icon(kind, id, 50);   // 50 = 칸 크기 — 0(최고 품질)이면 칸마다 결·흐림 필터가 붙어 무거움 (2026-12-01)
    if (window.HubMongle && HubMongle.svg && kind === 'body') return HubMongle.svg({ body: id }, 0, { anim: false, shadow: false });
    return '<span class="cl-noart" aria-hidden="true"></span>';
  }
  function preview() {
    var show = CH.show !== false;
    if (!window.HubMongle || !HubMongle.svg) return '<span class="hub-mg-empty" style="width:162px;height:162px"></span>';
    return HubMongle.svg(st, 0, { expr: expr, anim: true, label: show ? '내 몽글이' : '내 몽글이 (다른 화면에서는 꺼 둠)' });
  }
  function drawPv() {
    var pv = root.querySelector('.cl-pv'); if (!pv) return;
    pv.style.setProperty('--pvc', 'var(' + (BODYVAR[st.body] || '--lav') + ')');
    pv.querySelector('.ch').innerHTML = preview();
    var bd = pv.querySelector('.bd'), scene = backdrop(st.bg);
    if (bd) bd.innerHTML = scene;
    pv.classList.toggle('has-bg', !!scene);
    pv.classList.toggle('hm-on-dark', scene.indexOf('data-tone="dark"') >= 0);   // 어두운 배경 위에서 어두운 몸·아이템 윤곽 켜기
  }
  /* 배경 아이템은 미리 보기 카드 전체에 깜 (캐릭터 그림 안에는 안 넣음) */
  function backdrop(id) { return id && id !== 'none' && window.HubMongle && HubMongle.backdrop ? HubMongle.backdrop(id) : ''; }
  function itemsFor(kind) {
    var N = names(), list = (CH.items || []).filter(function (it) { return it.kind === kind; });
    if (!list.length) list = (window.HubSession ? HubSession.items() : []).filter(function (x) { return x.kind === kind; }).map(function (x) { return { id: x.id, kind: x.kind, grade: x.grade, owned: x.grade === 'basic', cond: '' }; });
    return list.map(function (it) { var n = N[it.kind + ':' + it.id] || {}; return Object.assign({}, it, { name: n.name || it.name || it.id, grade: it.grade || n.grade || 'basic' }); });
  }
  function drawGrid() {
    var list = itemsFor(tab).filter(function (x) { return !gf || x.grade === gf; });
    var g = root.querySelector('.cl-grid');
    g.innerHTML = list.length ? list.map(function (x) {
      var shop = x.grade === 'shop', buy = shop && !x.owned, lock = !x.owned && !shop, on = st[tab] === x.id, gr = GRADE[x.grade] ? x.grade : '', p = x.progress;
      if (buy) {
        return '<button type="button" class="it shop buy" data-k="' + esc(x.id) + '" aria-label="' + esc(x.name) + ' — 별 ' + x.price + '개로 사기">' +
          '<i class="gt pr"><i class="ic">' + ic('coin') + '</i>' + x.price + '</i><span class="art">' + art(tab, x.id) + '</span><span class="nm">' + esc(x.name) + '</span><em>별 ' + x.price + '개</em></button>';
      }
      var cond = lock ? (x.cond ? esc(x.cond) : '아직 잠겨 있어요') + (p && p.goal ? ' <span class="num">' + p.now + '/' + p.goal + '</span>' : '') : '';
      return '<button type="button" class="it' + (on ? ' on' : '') + (lock ? ' lock' : '') + (gr ? ' ' + gr : '') + '" data-k="' + esc(x.id) + '" aria-pressed="' + on + '"' +
        ' aria-label="' + esc(x.name) + (gr ? ' (' + GRADE[gr] + ')' : '') + (lock ? ' — 잠김: ' + esc(x.cond || '') : on ? ' — 입는 중' : '') + '">' +
        (gr ? '<i class="gt">' + GRADE[gr] + '</i>' : '') +
        (lock ? '<i class="ic lk">' + ic('lock') + '</i>' : (on ? '<i class="ic ck">' + ic('check') + '</i>' : '')) +
        '<span class="art">' + art(tab, x.id) + '</span><span class="nm">' + esc(x.name) + '</span>' +
        (lock ? '<em>' + cond + '</em>' + (p && p.goal ? '<span class="pg"><i style="width:' + Math.min(100, Math.round(p.now / p.goal * 100)) + '%"></i></span>' : '') : '') + '</button>';
    }).join('') : '<p class="empty">이 칸에는 ' + (GRADE[gf] || '') + ' 아이템이 아직 없어요</p>';
  }
  function drawCtl() {
    root.querySelectorAll('.cl-seg button').forEach(function (b) { var on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    root.querySelectorAll('.cl-gfil button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.g === gf)); });
  }
  function toast(msg) {
    var t = root.querySelector('.cl-toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show'); clearTimeout(tToast); tToast = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function save() {
    clearTimeout(tSave); pending = true;
    tSave = setTimeout(function () {
      pending = false;
      var want = Object.assign({}, st), g = gen;
      O.session.setChar(want).then(function (r) {
        if (g !== gen) return;
        if (r && r.ok) { saved = Object.assign({}, (r.data && r.data.state) || want); return; }
        toast((r && r.error) || '저장하지 못했어요. 다시 눌러 주세요.');
        st = Object.assign({}, saved); drawPv(); drawGrid();
      });
    }, 500);
  }
  function wear(btn) {
    var k = btn.dataset.k, x = itemsFor(tab).filter(function (i) { return i.id === k; })[0]; if (!x) return;
    if (!x.owned && x.grade === 'shop') { openBuy(x); return; }
    if (!x.owned) {
      btn.classList.remove('nope'); void btn.offsetWidth; btn.classList.add('nope');
      toast('아직 얻지 못한 아이템이에요' + (x.cond ? ' · ' + x.cond : ''));
      return;
    }
    if (st[tab] === k) return;
    st[tab] = k; expr = 'happy'; drawPv(); drawGrid();
    var nb = root.querySelector('.cl-grid .it[data-k="' + k + '"]'); if (nb) nb.classList.add('boing');
    if (window.HubMongle && HubMongle.pop) HubMongle.pop(root.querySelector('.cl-pv .ch'), k === 'none' || tab === 'body' ? '' : tab);
    clearTimeout(tMood); tMood = setTimeout(function () { if (!root) return; expr = 'base'; drawPv(); }, 1300);
    save();
  }
  /* ── 사용설명서 (꾸미기 위쪽 「사용설명서」 버튼) — 힙·희귀 목록은 서버가 준 조건(cond) 그대로 ── */
  /* 「얻는 방법 한눈에」 — 분류(색·모자·안경…)마다 카드 하나 (2026-11-30 선생님: 별 안내 카드처럼 묶어서 · 아이템 작은 그림). 힙·희귀만(상점 것은 별로 삼) */
  function guideKinds() {
    var GN = { hip: '\uD799', rare: '\uD76C\uADC0' };   // 힙 · 희귀
    return KINDS.map(function (k) {
      var list = itemsFor(k[0]).filter(function (x) { return x.grade === 'hip' || x.grade === 'rare'; });
      if (!list.length) return '';
      var got = list.filter(function (x) { return x.owned; }).length;
      return '<div class="gd-kind"><h4>' + k[1] + '<span class="num">' + got + ' / ' + list.length + '</span></h4><ul>' + list.map(function (x) {
        var th = window.HubMongle && HubMongle.icon ? HubMongle.icon(x.kind, x.id, 32) : '';
        return '<li><span class="gd-th" aria-hidden="true">' + th + '</span><div class="tx"><b>' + esc(x.name) + '<i class="gd-chip ' + x.grade + '">' + GN[x.grade] + '</i></b><span>' + (x.cond ? esc(x.cond) : '—') + '</span></div>' +
          (x.owned ? '<i class="gd-got">얻음</i>' : '') + '</li>';
      }).join('') + '</ul></div>';
    }).join('');
  }
  function guideHtml() {
    var star = !CH.local && typeof CH.star === 'number';
    return '<div class="cl-gd" role="dialog" aria-modal="true" aria-labelledby="cl-gd-t"><div class="gd-scrim" data-gd-close></div>' +
      '<div class="gd-sheet"><div class="gd-h"><h2 id="cl-gd-t">꾸미기 사용설명서</h2><button type="button" class="gd-x" data-gd-close aria-label="닫기">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></div>' +
      '<div class="gd-body">' +
        '<section><h3><span class="gd-n">1</span>입히기</h3><p>위에서 <b>색 · 모자 · 안경 · 키링 · 배경 · 소지품</b> 칸을 고르고, 가진 아이템을 누르면 바로 입어요. 고른 것은 자동으로 저장돼요.</p></section>' +
        '<section><h3><span class="gd-n">2</span>잠긴 아이템</h3><p>자물쇠가 있는 아이템은 아직 얻지 못한 거예요. 아래에 얻는 조건이 적혀 있고, 막대는 지금까지 채운 만큼이에요.</p></section>' +
        '<section><h3><span class="gd-n">3</span>아이템 등급</h3><div class="gd-grades">' +
          '<div><i class="gd-chip basic">기본</i><p>처음부터 가지고 있어요.</p></div>' +
          '<div><i class="gd-chip hip">힙</i><p><b>성실하게</b> — 출석 · 숙제 기한 · 퇴근 미션을 꾸준히 하면 열려요.</p></div>' +
          '<div><i class="gd-chip rare">희귀</i><p><b>성적으로</b> — 아래를 한 번 이룰 때마다 희귀 아이템이 하나씩 열려요.<br>· 개념·단풀반: <b>월말테스트에서 반 3등 안</b><br>· 실전반: <b>EJU 기출 회차에서 1등</b><br>(4명 이상 응시한 시험만 인정해요)</p></div>' +
          '<div><i class="gd-chip shop">상점</i><p><b>별로 사기</b> — 모은 별로 사요. 그라데이션 색은 상점에서만 살 수 있어요.</p></div></div></section>' +
        '<section><h3><span class="gd-n">4</span>얻는 방법 한눈에</h3><div class="gd-kinds">' + guideKinds() + '</div></section>' +
        (star ? '<section><h3><span class="gd-n">5</span>별</h3>' +
          '<p class="gd-sub">이렇게 모아요</p><ul class="gd-earn">' + [[10, '조건을 채워<br><b>힙·희귀 아이템</b> 얻기'], ['1~', '<b>퇴근 미션·혼자 연습</b><br>첫 시도 10문제마다'], [20, '한 달 수업<br><b>완강</b>']].map(function (w) {
            return '<li><span class="pl"><i class="ic">' + ic('coin') + '</i><b class="num">+' + w[0] + '</b></span><span>' + w[1] + '</span></li>';
          }).join('') + '</ul>' +
          '<p class="gd-note">퇴근 미션·혼자 연습 = 첫 시도에 맞힌 문제 10개마다 1개 (15개면 1개, 20개면 2개, 30개면 3개) · 같은 날 같은 범위는 처음 한 번만 · 혼자 연습 별은 하루 5개까지</p>' +
          '<p class="gd-note">완강 = 단풀·실전반은 그 달 퇴근 미션을 한 날에 모두 낸 것 · 개념반은 그 달 숙제·주차 소테스트·월말테스트를 모두 낸 것</p>' +
          '<p class="gd-sub">이렇게 써요</p><div class="gd-use">' +
            '<div><h4>별 상점</h4><ul><li>「상점」 칸의 아이템을 별로 사요</li><li>색 · 그라데이션 색 · 동물 귀 · 리본 · 키링 · 배경 · 소지품</li><li>사면 바로 입혀지고, 별은 <b>돌려받지 않아요</b></li></ul></div>' +
            '<div><h4>별 랭킹</h4><ul><li>위쪽 <b>별 개수</b>를 누르면 열려요</li><li>전체 학생의 <b>이번 달</b> 별 순서</li><li>상점에서 써도 랭킹 별은 <b>줄지 않아요</b></li></ul></div>' +
          '</div></section>' : '') +
        '<section><h3><span class="gd-n">' + (star ? 6 : 5) + '</span>캐릭터 끄기</h3><p>설정의 「캐릭터 보기」를 끄면 랭킹 같은 다른 화면에서는 이름 첫 글자로 보여요. 꾸미기에서는 그대로 보이고, 모은 아이템도 남아요.</p></section>' +
      '</div></div></div>';
  }
  var lastFocus = null;
  function openSheet(html) {
    closeGuide();
    lastFocus = document.activeElement;
    root.insertAdjacentHTML('beforeend', html);
    var x = root.querySelector('.cl-gd .gd-x'); if (x) x.focus();
    document.addEventListener('keydown', onKey);
  }
  function openGuide() { openSheet(guideHtml()); }
  function sheet(title, body, cls) {
    return '<div class="cl-gd' + (cls ? ' ' + cls : '') + '" role="dialog" aria-modal="true" aria-labelledby="cl-gd-t"><div class="gd-scrim" data-gd-close></div>' +
      '<div class="gd-sheet"><div class="gd-h"><h2 id="cl-gd-t">' + title + '</h2><button type="button" class="gd-x" data-gd-close aria-label="닫기">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></div><div class="gd-body">' + body + '</div></div></div>';
  }
  /* ── 별 상점: 사기 확인 ── */
  var buying = null;
  function openBuy(x) {
    var left = typeof CH.star === 'number' ? CH.star : 0, ok = left >= x.price;
    buying = x;
    var mine = Object.assign({}, st); mine[x.kind] = x.id;
    var pv = window.HubMongle && HubMongle.svg ? HubMongle.svg(mine, 0, { expr: 'happy', anim: x.kind !== 'bg', bg: x.kind === 'bg' }) : art(x.kind, x.id);
    var coin = '<i class="ic">' + ic('coin') + '</i>', need = x.price - left, pct = Math.max(0, Math.min(100, Math.round(left / x.price * 100)));
    var money = ok
      ? '<div class="by-row"><span>값</span><b>' + coin + x.price + '</b></div><div class="by-row"><span>남은 별</span><b>' + coin + left + ' → ' + (left - x.price) + '</b></div>' +
        '<button type="button" class="by-go" data-buy>별 ' + x.price + '개로 사고 입기</button>'
      // 모자랄 때 (2026-11-30): 모은 만큼 막대 + 더 필요한 수 + 모으는 방법별 몇 번이면 되는지
      : '<div class="by-need"><div class="by-need-top"><span class="by-more"><b class="num">' + need + '</b>개 더 모으면 돼요</span><span class="by-cnt">' + coin + '<b class="num">' + left + '</b><em class="num">/ ' + x.price + '</em></span></div>' +
          '<div class="by-bar" role="progressbar" aria-valuemin="0" aria-valuemax="' + x.price + '" aria-valuenow="' + left + '" aria-label="모은 별"><i style="width:' + pct + '%"></i></div></div>' +
        '<p class="by-how-t">한 가지 방법으로만 모은다면</p><ul class="by-how">' + [['quiz', 2, '퇴근 미션 20문제를 첫 시도에 맞히기', '번'], ['item', 10, '힙·희귀 아이템 조건 달성', '개'], ['full', 20, '한 달 완강', '번']].map(function (w) {
          return '<li class="' + w[0] + '"><span class="pl">' + coin + '<b class="num">+' + w[1] + '</b></span><span class="tx">' + w[2] + '</span><span class="n"><b class="num">' + Math.ceil(need / w[1]) + '</b>' + w[3] + '</span></li>';
        }).join('') + '</ul><button type="button" class="by-go sub" data-gd-close>확인</button>';
    openSheet(sheet('별 상점', '<div class="by"><div class="by-pv">' + pv + '</div><p class="by-nm">' + esc(x.name) + '</p>' + money + '</div>', 'buy'));
  }
  function doBuy(btn) {
    var x = buying; if (!x || !O.session.buy) return;
    btn.disabled = true; btn.textContent = '사는 중…';
    var g = gen;
    O.session.buy(x.kind, x.id).then(function (r) {
      if (g !== gen || !root) return;
      if (!r || !r.ok) { btn.disabled = false; btn.textContent = '다시 사기'; toast((r && r.error) || '사지 못했어요. 다시 눌러 주세요.'); return; }
      CH = r.data; buying = null; closeGuide();
      tab = x.kind; st[x.kind] = x.id; expr = 'happy'; render();
      if (window.HubMongle && HubMongle.pop) HubMongle.pop(root.querySelector('.cl-pv .ch'), x.kind === 'body' ? '' : x.kind);
      clearTimeout(tMood); tMood = setTimeout(function () { if (!root) return; expr = 'base'; drawPv(); }, 1300);
      save(); toast(x.name + ' — 샀어요!');
    });
  }
  /* ── 별: 남은 별 · 이번 달 · 반 랭킹 ── */
  var rankSel = 0;
  function starBody(rk) {   // 시안 E (2026-11-30 선생님 선택): 내 순위 큰 카드 → TOP 3 → 내 주변
    var coin = '<i class="ic">' + ic('coin') + '</i>', num = function (v) { return (v || 0).toLocaleString('ko-KR'); };
    var wallet = '<p class="sr-wallet">남은 별 <b class="num">' + num(CH.star) + '</b><i></i>지금까지 모은 별 <b class="num">' + num(CH.starTotal || CH.star) + '</b></p>';
    if (!rk) return wallet + '<p class="sr-msg">랭킹을 불러오는 중…</p>';
    if (!rk.ok) return wallet + '<p class="sr-msg">' + esc(rk.error || '불러오지 못했어요.') + '</p>';
    var L = rk.data.lists || []; if (!L.length || !L[0].rows.length) return wallet + '<p class="sr-msg">아직 랭킹이 없어요.</p>';
    var rows = L[0].rows, mine = rows.filter(function (r) { return r.me; })[0], best = rows[0].star;
    var av = function (r, size, crown) {
      if (!window.HubMongle || !HubMongle.avatar) return '';
      var st2 = r.char && crown ? Object.assign({}, r.char, { hat: 'crown' }) : r.char;
      return HubMongle.avatar(st2, size, { show: !!r.char, initial: r.ini, expr: crown ? 'happy' : 'base' });
    };
    var line = function (r) {
      return '<li class="' + (r.me ? 'me' : '') + (r.rank <= 3 && r.star > 0 ? ' top' + r.rank : '') + '"><span class="sr-rk num">' + r.rank + '</span><span class="sr-av">' + av(r, 32) + '</span>' +
        '<span class="sr-nm">' + esc(r.name) + (r.me ? ' <em>나</em>' : '') + '</span><span class="sr-st">' + coin + '<span class="num">' + r.star + '</span></span></li>';
    };
    var h = '';
    if (mine) {
      var first = mine.rank === 1 && mine.star > 0, gap = best - mine.star, pct = best > 0 ? Math.round(mine.star / best * 100) : 0;
      var say = first ? (rows.filter(function (r) { return r.rank === 1; }).length > 1 ? '지금 공동 1위예요!' : '지금 1위예요!') : best > 0 && gap > 0 ? '1위까지 별 ' + gap + '개 남았어요' : '첫 별을 모아 보세요';
      h += '<div class="sr-hero"><span class="av">' + av(mine, 92, first) + '</span><div class="tx"><small>이번 달 내 순위</small><b class="rank"><span class="num">' + mine.rank + '</span>위<span class="st">' + coin + '<span class="num">' + mine.star + '</span></span></b><p>' + say + '</p>' +
        '<div class="track" role="progressbar" aria-label="1위 대비 내 별" aria-valuemin="0" aria-valuemax="' + best + '" aria-valuenow="' + mine.star + '"><i style="width:' + pct + '%"></i></div></div></div>';
    }
    h += wallet;
    h += '<div class="sr-head"><h3>TOP 3</h3>' + (rk.data.total ? '<span>전체 ' + rk.data.total + '명</span>' : '') + '</div><div class="sr-top3">' + rows.slice(0, 3).map(function (r) {
      return '<div class="' + (r.me ? 'me' : '') + '"><em class="num r' + r.rank + '">' + r.rank + '위</em><span class="av">' + av(r, 46, r.rank === 1 && r.star > 0) + '</span><b>' + esc(r.name) + '</b><span class="sr-st">' + coin + '<span class="num">' + r.star + '</span></span></div>';
    }).join('') + '</div>';
    var around = L[0].around;
    if (!around) { var at = rows.indexOf(mine); around = at < 0 ? rows.slice(3, 9) : rows.slice(Math.max(0, at - 2), at + 4); }
    if (around.length) h += '<div class="sr-head"><h3>내 주변</h3></div><ol class="sr-list">' + around.map(line).join('') + '</ol>';
    return h + '<p class="sr-note">반 구분 없이 전체 학생을 이번 달 1일부터 모은 별로 줄 세워요. 상점에서 써도 줄지 않아요.</p>';
  }
  var lastRank = null, lastRankAt = 0;
  function openStar() {
    var fresh = lastRank && lastRank.ok && Date.now() - lastRankAt < 60000;   // 1분 안에 다시 열면 받은 것을 그대로(서버가 전체 학생을 다시 계산하지 않게)
    starView = 'rank'; lastLog = null;
    openSheet(sheet('별', starTabs() + starBody(fresh ? lastRank : null), 'star'));
    if (fresh) return;
    var g = gen;
    if (!O.session.starRank) { lastRank = { ok: false, error: '아직 준비 중이에요.' }; drawStar(); return; }
    O.session.starRank().then(function (r) { if (g !== gen || !root) return; lastRank = r; lastRankAt = Date.now(); drawStar(); });
  }
  function drawStar() { var b = root && root.querySelector('.cl-gd.star .gd-body'); if (b) b.innerHTML = starTabs() + (starView === 'log' ? logBody(lastLog) : starBody(lastRank)); }
  /* 내 별 내역 (2026-12-01 선생님): 별 창 위의 「랭킹 | 내 별 내역」 */
  var starView = 'rank', lastLog = null;
  function starTabs() {
    return '<div class="sr-tabs" role="tablist"><button type="button" role="tab" data-sv="rank" aria-selected="' + (starView === 'rank') + '">랭킹</button><button type="button" role="tab" data-sv="log" aria-selected="' + (starView === 'log') + '">내 별 내역</button></div>';
  }
  function logBody(r) {
    var coin = '<i class="ic">' + ic('coin') + '</i>', num = function (v) { return (v || 0).toLocaleString('ko-KR'); };
    if (!r) return '<p class="sr-msg">내역을 불러오는 중…</p>';
    if (!r.ok) return '<p class="sr-msg">' + esc(r.error || '불러오지 못했어요.') + '</p>';
    var d = r.data, head = '<p class="sr-wallet">남은 별 <b class="num">' + num(d.left) + '</b><i></i>모은 별 <b class="num">' + num(d.total) + '</b><i></i>쓴 별 <b class="num">' + num(d.spent) + '</b></p>';
    if (!d.rows.length) return head + '<p class="sr-msg">아직 모은 별이 없어요.</p>';
    return head + '<ol class="sl-list">' + d.rows.map(function (x) {
      var day = /^\d{4}-(\d{2})-(\d{2})/.exec(x.d || '');
      return '<li><span class="d num">' + (day ? (+day[1]) + '/' + (+day[2]) : '') + '</span><span class="w"><b>' + esc(x.t) + '</b><small>' + esc(x.s) + '</small></span><span class="n num' + (x.n < 0 ? ' use' : '') + '">' + coin + (x.n > 0 ? '+' : '') + x.n + '</span></li>';
    }).join('') + '</ol>';
  }
  function openLog() {
    starView = 'log'; drawStar(); if (lastLog && lastLog.ok) return;
    var g = gen;
    if (!O.session.starLog) { lastLog = { ok: false, error: '아직 준비 중이에요.' }; drawStar(); return; }
    O.session.starLog().then(function (r) { if (g !== gen || !root) return; lastLog = r; drawStar(); });
  }
  function closeGuide() {
    var g = root && root.querySelector('.cl-gd'); if (!g) return;
    g.remove(); document.removeEventListener('keydown', onKey);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function onKey(e) { if (e.key === 'Escape') closeGuide(); }
  function onClick(e) {
    if (e.target.closest && e.target.closest('[data-gd-close]')) { closeGuide(); return; }
    var t = e.target.closest && e.target.closest('button'); if (!t || !root.contains(t)) return;
    if (t.dataset.guide !== undefined) { openGuide(); return; }
    if (t.dataset.buy !== undefined) { doBuy(t); return; }
    if (t.dataset.rk !== undefined) { rankSel = +t.dataset.rk; drawStar(); return; }
    if (t.dataset.star !== undefined) { openStar(); return; }
    if (t.dataset.sv !== undefined) { if (t.dataset.sv === 'log') openLog(); else { starView = 'rank'; drawStar(); } return; }
    if (t.closest('.cl-gd')) return;
    if (t.dataset.back !== undefined) { if (O.back) O.back(); return; }
    if (t.dataset.tab) { tab = t.dataset.tab; drawCtl(); drawGrid(); return; }
    if (t.dataset.g !== undefined) { gf = t.dataset.g; drawCtl(); drawGrid(); return; }
    if (t.classList.contains('it')) wear(t);
  }
  function onChar(e) { if (!CH || !e.detail) return; CH.show = e.detail.show; if (typeof e.detail.star === 'number') CH.star = e.detail.star; if (root && !root.querySelector('.cl-gd')) render(); }
  function render() {
    var show = CH.show !== false;
    root.innerHTML = '<div class="cl-in">' +
      '<div class="cl-bar"><button class="gearb ink" type="button" data-back aria-label="뒤로">' + ic('back') + '</button><h1 class="ttl">꾸미기</h1>' +
        '<button type="button" class="cl-help" data-guide aria-haspopup="dialog"><span aria-hidden="true">?</span>사용설명서</button>' +
        (!CH.local && typeof CH.star === 'number' ? '<button type="button" class="coin cl-coin" data-star aria-label="남은 별 ' + CH.star + '개 · 별 랭킹 보기"><i class="ic">' + ic('coin') + '</i><span class="num">' + CH.star + '</span></button>' : '<span style="width:36px"></span>') + '</div>' +
      '<div class="cl-cols"><div class="cl-left"><div class="cl-pv card"><div class="bd" aria-hidden="true"></div><span class="hint' + (show ? '' : ' off') + '">' + (show ? '미리 보기' : '캐릭터 끔 · 여기서만 보여요') + '</span><div class="ped"></div><div class="ch"></div></div>' +
        (CH.local ? '<p class="cl-note">지금은 기본 아이템만 입을 수 있어요. 고른 것은 이 기기에 기억해요.</p>' : '') + '</div>' +
      '<div class="cl-right"><div class="cl-seg">' + KINDS.map(function (k) { return '<button type="button" data-tab="' + k[0] + '">' + k[1] + '</button>'; }).join('') + '</div>' +
        '<div class="cl-gfil"><button type="button" data-g="">전체</button><button type="button" class="g-rare" data-g="rare"><i></i>희귀</button><button type="button" class="g-hip" data-g="hip"><i></i>힙</button><button type="button" class="g-shop" data-g="shop"><i></i>상점</button></div>' +
        '<div class="cl-grid"></div></div></div>' +
      '<div class="cl-toast" role="status" aria-live="polite"></div></div>';
    drawPv(); drawCtl(); drawGrid();
  }
  function mount(rootEl, o) {
    unmount(); root = rootEl; O = o || {}; gen++; var g = gen;
    root.classList.add('closet', 'hub-ui');
    root.innerHTML = '<div class="cl-load"><span class="cl-spin" aria-hidden="true"></span>불러오는 중</div>';
    root.addEventListener('click', onClick); window.addEventListener('hub:char', onChar);
    O.session.char().then(function (r) {
      if (g !== gen) return;
      CH = r.data; st = Object.assign({ body: 'lavender', hat: 'none', glasses: 'none', charm: 'none', bg: 'none', hand: 'none' }, CH.state || {}); saved = Object.assign({}, st);
      render();
    });
  }
  function unmount() {
    gen++; clearTimeout(tSave); clearTimeout(tToast); clearTimeout(tMood);
    if (pending && st && O.session) { pending = false; O.session.setChar(Object.assign({}, st)); }   // 나가기 직전에 고른 것도 저장
    if (root) { root.removeEventListener('click', onClick); root.innerHTML = ''; root.classList.remove('closet', 'hub-ui'); }
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hub:char', onChar); root = null;
  }
  window.HubCloset = { mount: mount, unmount: unmount };
})();
