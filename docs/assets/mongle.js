/* 몽글이 캐릭터 라이브러리 — window.HubMongle (docs/dev/DESIGN.md 2번)
 * 기준 그림: 시안 sian-final.html(iCloud 일공/_보관/won-sogo_시안/v2/) 의 charSVG(B 3D 클레이). 전역은 HubMongle 하나만 만든다.
 *
 *   HubMongle.svg(state, size, opts)    → SVG 문자열
 *       state = {body, hat, glasses, charm, bg, hand}  (없거나 모르는 값이면 기본: lavender·none·none·none·none·none. 옛 4칸 상태도 그대로 받음)
 *               hand(소지품) = 왼손(화면 왼쪽, 키링 반대편)에 든 물건. 'none' 이 아니면 늘 그림.
 *               bg(배경)     = opts.bg===true 일 때만 그림 안에 둥근 네모 판으로 깔림. 넓은 카드에는 backdrop() 을 따로 깐다.
 *       size  = 가로·세로 px(정사각형). 0·없음이면 width:100% (부모 폭을 따름)
 *       opts  = {expr:'base'|'happy'|'wow', anim:bool, shadow:bool(기본 true), label:'읽어 줄 이름', standalone:bool, bg:bool(기본 false)}
 *               anim 을 안 주면 64px 이상(또는 100%)만 움직임. standalone:true 면 공용 defs 까지 SVG 안에 넣음(그림 파일·shadow DOM 용).
 *               bg:true 이고 state.bg 가 있으면 viewBox 전체에 배경 판(둥근 모서리)을 깔고 그 위에 그림자·캐릭터. 이때 숨쉬기 움직임은 판이 아니라 캐릭터(hm-act)만.
 *   HubMongle.backdrop(id, opts)        → 넓은 칸(2:1~16:9)에 까는 배경 SVG 문자열. viewBox 0 0 400 240 · slice · 100%×100%. 'none'·모르는 값이면 ''.
 *               가운데 아래(캐릭터 자리)는 비워 둔 그림. 캐릭터는 부르는 쪽이 위에 겹친다. opts.square:true 면 240×240 판(정사각 칸용).
 *               그림이라 다크 모드에서도 색이 안 바뀜. 어두운 배경(night·tokyo)은 svg 에 data-tone="dark", 나머지는 "light".
 *               어두운 배경 위에 캐릭터를 겹칠 때 감싸는 요소에 class="hm-on-dark" 를 주면 어두운 몸·아이템의 밝은 윤곽이 라이트 모드에서도 켜진다(opts.bg 판은 알아서 켬).
 *   HubMongle.avatar(state, size, opts) → opts.show===false 면 opts.initial 첫 글자 동그라미(토큰 --pt), 아니면 그림자 없는 svg
 *   HubMongle.items                     → [{id, kind, grade, name}] (DESIGN.md 표 순서, 고정)
 *   HubMongle.pop(el[, part])           → el 안 캐릭터 「쏙」+반짝이. part='hat'|'glasses'|'charm'|'hand' 이면 그 부품이 떨어지듯 들어옴. reduced-motion 이면 아무것도 안 함
 *   HubMongle.mount()                   → <style id="hm-style"> + <svg id="hm-defs"> 를 한 번만 넣음(svg()가 알아서 부름)
 *   HubMongle.icon(kind, id, size)      → (덤) 꾸미기 칸용 아이템만 그린 정사각 SVG 문자열 (bg = 배경 축소판, hand = 물건만)
 *
 * 크기별 품질: 96px 이상 = 점토 결·반사광·흐린 그림자(무거운 필터) · 44~95px = 가벼운 안쪽 그림자만 · 43px 이하 = 필터 없음 + 눈·안경·키링 크게.
 * id 충돌: 공용 그라데이션·필터는 「hm-」, 캐릭터마다 필요한 clipPath·mask 는 「hm<번호>-」 접두어.
 * 3D 렌더 PNG 로 바꿀 때: 층 순서(배경 → 몸 → 얼굴 → 안경 → 모자 → 키링 → 소지품)를 hm-l-* 그룹으로 나눠 두었으니 이 파일 안에서만 <image> 층으로 바꾼다.
 */
(function (W) {
  'use strict';
  if (!W || W.HubMongle) return;

  var hasDOM = typeof document !== 'undefined' && !!document.createElement;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var P = 'hm-';
  var seq = 0;

  function fx(n) { return +(+n).toFixed(2); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]; });
  }
  function num(n) { n = +n; return isFinite(n) && n > 0 ? Math.round(n) : 0; }

  /* ════ 0. 아이템 표 (DESIGN.md 와 같은 순서·이름) ════ */
  var ITEMS = [
    ['lavender', 'body', 'basic', '라벤더'], ['peach', 'body', 'basic', '피치'], ['mint', 'body', 'hip', '민트'], ['sky', 'body', 'hip', '스카이'], ['butter', 'body', 'rare', '버터'],
    /* 별 상점(shop, 2026-11-29): 단색 7 + 그라데이션 4 */
    ['coral', 'body', 'shop', '코랄'], ['mocha', 'body', 'shop', '모카'], ['night', 'body', 'shop', '나이트'], ['cream', 'body', 'shop', '크림'], ['cherry', 'body', 'shop', '체리'], ['matcha', 'body', 'shop', '말차'], ['gray', 'body', 'shop', '그레이'],
    ['sunset', 'body', 'shop', '선셋'], ['cotton', 'body', 'shop', '솜사탕'], ['soda', 'body', 'shop', '레몬소다'], ['aurora', 'body', 'shop', '오로라'],
    ['none', 'hat', 'basic', '없음'], ['cap', 'hat', 'basic', '캡'], ['beanie', 'hat', 'hip', '비니'], ['headphone', 'hat', 'hip', '헤드폰'], ['hood', 'hat', 'hip', '후드'], ['bucket', 'hat', 'hip', '버킷햇'], ['crown', 'hat', 'rare', '왕관'], ['beretstar', 'hat', 'rare', '별 베레모'],
    ['beret', 'hat', 'shop', '베레모'], ['ribbon', 'hat', 'shop', '리본'], ['bearear', 'hat', 'shop', '곰 귀'], ['catear', 'hat', 'shop', '고양이 귀'], ['bunnyear', 'hat', 'shop', '토끼 귀'],
    ['none', 'glasses', 'basic', '없음'], ['round', 'glasses', 'basic', '동글 안경'], ['sun', 'glasses', 'hip', '선글라스'], ['square', 'glasses', 'hip', '네모 안경'], ['star', 'glasses', 'rare', '별 안경'],
    ['heart', 'glasses', 'shop', '하트 안경'], ['monocle', 'glasses', 'shop', '모노클'], ['goggle', 'glasses', 'shop', '스키 고글'], ['threed', 'glasses', 'shop', '3D 안경'], ['cateye', 'glasses', 'shop', '캣아이 안경'],
    ['none', 'charm', 'basic', '없음'], ['star', 'charm', 'basic', '별 키링'], ['heart', 'charm', 'hip', '하트'], ['bolt', 'charm', 'hip', '번개'], ['chain', 'charm', 'hip', '체인'], ['fuji', 'charm', 'rare', '후지산'], ['sakura', 'charm', 'rare', '벚꽃'],
    ['clover', 'charm', 'shop', '네잎클로버'], ['onigiri', 'charm', 'shop', '주먹밥'], ['strawberry', 'charm', 'shop', '딸기'], ['taiyaki', 'charm', 'shop', '붕어빵'],
    /* 2026-12-01 별 상점 추가 */ ['dango', 'charm', 'shop', '당고'], ['daruma', 'charm', 'shop', '다루마'], ['donut', 'charm', 'shop', '도넛'], ['paw', 'charm', 'shop', '고양이 발바닥'], ['moon', 'charm', 'shop', '초승달'], ['rainbow', 'charm', 'shop', '무지개'], ['macaron', 'charm', 'shop', '마카롱'], ['mikan', 'charm', 'shop', '귤'],
    /* 배경·소지품 (2026-11-30). id 는 종류 안에서만 고유(bg sakura·night·sky ≠ charm sakura · body night·sky) */
    ['none', 'bg', 'basic', '없음'], ['desk', 'bg', 'hip', '공부방'], ['sakura', 'bg', 'rare', '벚꽃길'],
    ['sky', 'bg', 'shop', '푸른 하늘'], ['night', 'bg', 'shop', '밤하늘'], ['beach', 'bg', 'shop', '바닷가'], ['torii', 'bg', 'shop', '도리이'], ['tokyo', 'bg', 'shop', '도쿄 야경'],
    ['bamboo', 'bg', 'shop', '대나무숲'], ['goldengate', 'bg', 'shop', '금문교'], ['eiffel', 'bg', 'shop', '에펠탑'], ['greenwich', 'bg', 'shop', '그리니치 천문대'], ['liberty', 'bg', 'shop', '자유의 여신상'], ['akamon', 'bg', 'shop', '아카몬'], ['ranch', 'bg', 'shop', '홋카이도 목장'],
    ['none', 'hand', 'basic', '없음'], ['pencil', 'hand', 'basic', '연필'], ['book', 'hand', 'hip', '책'], ['trophy', 'hand', 'rare', '트로피'],
    ['balloon', 'hand', 'shop', '풍선'], ['icecream', 'hand', 'shop', '아이스크림'], ['bubbletea', 'hand', 'shop', '버블티'], ['passport', 'hand', 'shop', '여권'], ['lightstick', 'hand', 'shop', '응원봉'],
    ['umbrella', 'hand', 'shop', '우산'], ['bouquet', 'hand', 'shop', '꽃다발'], ['camera', 'hand', 'shop', '카메라'], ['globe', 'hand', 'shop', '지구본'], ['uchiwa', 'hand', 'shop', '부채'], ['magnifier', 'hand', 'shop', '돋보기'], ['wordcard', 'hand', 'shop', '단어 카드'], ['tumbler', 'hand', 'shop', '텀블러']
  ].map(function (r) { return Object.freeze({ id: r[0], kind: r[1], grade: r[2], name: r[3] }); });
  Object.freeze(ITEMS);

  var VALID = { body: {}, hat: {}, glasses: {}, charm: {}, bg: {}, hand: {} };
  ITEMS.forEach(function (it) { VALID[it.kind][it.id] = it; });
  var DEF = { body: 'lavender', hat: 'none', glasses: 'none', charm: 'none', bg: 'none', hand: 'none' };
  /* 시안에서 쓰던 옛 이름도 받아 줌 */
  var ALIAS = { body: { lav: 'lavender' }, hat: { headphones: 'headphone' }, glasses: { shade: 'sun' }, charm: {}, bg: {}, hand: {} };

  function norm(st) {
    st = st && typeof st === 'object' ? st : {};
    function pick(kind, v) {
      v = v == null ? '' : String(v);
      if (Object.prototype.hasOwnProperty.call(ALIAS[kind], v)) v = ALIAS[kind][v];
      return Object.prototype.hasOwnProperty.call(VALID[kind], v) ? v : DEF[kind];
    }
    return {
      body: pick('body', pick('body', st.body) !== DEF.body || st.color == null ? st.body : st.color),
      hat: pick('hat', st.hat), glasses: pick('glasses', st.glasses), charm: pick('charm', st.charm),
      bg: pick('bg', st.bg), hand: pick('hand', st.hand)
    };
  }

  /* ════ 1. 색 ════ */
  var COL = {
    lavender: { hi: '#F1EDFF', mid: '#BDAEFF', lo: '#8C78F0', sh: '#4B36B8', rim: '#E2F1FF' },
    peach:    { hi: '#FFF0E7', mid: '#FFBFA3', lo: '#FF8E6E', sh: '#C9502A', rim: '#FFF4D9' },
    mint:     { hi: '#E9FEF5', mid: '#A3ECCF', lo: '#5ECFA4', sh: '#178A63', rim: '#E2F4FF' },
    sky:      { hi: '#E9F6FF', mid: '#ABD9FF', lo: '#6FB2F3', sh: '#2A6DBC', rim: '#F1EAFF' },
    butter:   { hi: '#FFFCE6', mid: '#FFE582', lo: '#FFC83C', sh: '#B87A00', rim: '#FFF3E6' },
    /* 별 상점 단색 (2026-11-29). dk = 어두운 몸: 다크 모드 바깥 윤곽 + 눈·입 둘레 밝은 테 */
    coral:    { hi: '#FFEDE8', mid: '#FFA394', lo: '#F5676A', sh: '#AE2E3E', rim: '#FFF1DE' },
    mocha:    { hi: '#F7EBE1', mid: '#CDA88C', lo: '#9C7459', sh: '#5A3A26', rim: '#FFF2E4' },
    night:    { hi: '#B3BCF2', mid: '#5E6BBA', lo: '#2F387C', sh: '#0E1238', rim: '#C2D4FF', dk: 1 },
    cream:    { hi: '#FFFEF9', mid: '#FFF1D9', lo: '#EBCFA0', sh: '#A07A44', rim: '#FFF9EC' },
    cherry:   { hi: '#FFEEF5', mid: '#FFA9CB', lo: '#F0689F', sh: '#AE2862', rim: '#FFF0F7' },
    matcha:   { hi: '#F5FAE6', mid: '#C6DE98', lo: '#8CB257', sh: '#4B6E21', rim: '#FBFFE8' },
    gray:     { hi: '#F6F7FB', mid: '#CBCEDA', lo: '#9599AB', sh: '#4F5466', rim: '#EEF3FF' },
    /* 별 상점 그라데이션: g = 몸 색 띠(v 방향, 위→아래), gd = 팔·발용(조금 진하게, 같은 방향). hi~lo 는 공용 층(AO·결·테)용 */
    sunset:   { hi: '#FFF1E6', mid: '#FFB3C3', lo: '#B49AF0', sh: '#6E3A97', rim: '#FFF0E0', v: [0.3, 0, 0.7, 1],
                g: [[0, '#FFDDBE'], [0.48, '#FFAFC6'], [1, '#B9A2F4']], gd: [[0, '#FFBF98'], [0.5, '#F98DB1'], [1, '#9C82E8']] },
    cotton:   { hi: '#FFF2F8', mid: '#E6C4EA', lo: '#8DC2F6', sh: '#4E5CB4', rim: '#F4FBFF', v: [0.1, 0.05, 0.9, 0.95],
                g: [[0, '#FFC6DF'], [0.5, '#E3CDF3'], [1, '#A6D5FF']], gd: [[0, '#F9A4C8'], [0.5, '#C9AEE8'], [1, '#83BBF4']] },
    soda:     { hi: '#FFFDE6', mid: '#E3F49A', lo: '#8EE3C2', sh: '#2C8A69', rim: '#FFFCE8', v: [0.35, 0, 0.65, 1],
                g: [[0, '#FFF27E'], [0.45, '#E2F59B'], [1, '#97E9C9']], gd: [[0, '#F9DE52'], [0.5, '#C8EA75'], [1, '#68D7AD']] },
    aurora:   { hi: '#F1FFF9', mid: '#B4DCFF', lo: '#B3A0FA', sh: '#4646A8', rim: '#F6E9FF', v: [0.2, 0, 0.8, 1], iri: 1,
                g: [[0, '#B6F5DE'], [0.5, '#AFD9FF'], [1, '#CBB8FF']], gd: [[0, '#84E6C1'], [0.5, '#86BFFB'], [1, '#A792F5']] }
  };

  /* 그림 안 id 표기: 「#@x」 = 공용(hm-x), 「#$x」 = 이 캐릭터만(hm<번호>-x). 마지막에 finish()가 바꿈 */
  function lin(id, a, b) { return '<linearGradient id="@' + id + '" x1=".15" y1="0" x2=".85" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>'; }
  function rad(id, a, b, c) { return '<radialGradient id="@' + id + '" cx=".34" cy=".26" r=".9"><stop offset="0" stop-color="' + a + '"/><stop offset=".42" stop-color="' + b + '"/><stop offset="1" stop-color="' + c + '"/></radialGradient>'; }
  function fade(id, col, op) { return '<radialGradient id="@' + id + '"><stop offset="0" stop-color="' + col + '" stop-opacity="' + op + '"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></radialGradient>'; }
  function stops(id, list, xy) {
    return '<linearGradient id="@' + id + '" ' + (xy || 'x1="0" y1="0" x2="1" y2="1"') + '>' + list.map(function (s) {
      return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>';
    }).join('') + '</linearGradient>';
  }
  /* 점토 재질 필터: 안쪽 그림자(오른쪽 아래) + 안쪽 빛(왼쪽 위) + (선택) 아주 약한 표면 결 */
  function clay(id, shade, so, std, dx, dy, ho, grain) {
    var s = '<filter id="@' + id + '" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">' +
      '<feGaussianBlur in="SourceAlpha" stdDeviation="' + std + '" result="b"/>' +
      '<feOffset in="b" dx="' + (-dx) + '" dy="' + (-dy) + '" result="o1"/>' +
      '<feComposite in="SourceAlpha" in2="o1" operator="out" result="m1"/>' +
      '<feFlood flood-color="' + shade + '" flood-opacity="' + so + '" result="f1"/>' +
      '<feComposite in="f1" in2="m1" operator="in" result="s1"/>' +
      '<feOffset in="b" dx="' + fx(dx * 0.6) + '" dy="' + fx(dy * 0.6) + '" result="o2"/>' +
      '<feComposite in="SourceAlpha" in2="o2" operator="out" result="m2"/>' +
      '<feFlood flood-color="#ffffff" flood-opacity="' + ho + '" result="f2"/>' +
      '<feComposite in="f2" in2="m2" operator="in" result="s2"/>' +
      '<feMerge result="lit"><feMergeNode in="SourceGraphic"/><feMergeNode in="s1"/><feMergeNode in="s2"/></feMerge>';
    if (grain) s +=
      '<feTurbulence type="fractalNoise" baseFrequency="' + grain[0] + '" numOctaves="2" seed="8" result="n"/>' +
      '<feColorMatrix in="n" type="matrix" values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 0 1" result="g"/>' +
      '<feComposite in="lit" in2="g" operator="arithmetic" k1="0" k2="1" k3="' + grain[1] + '" k4="' + fx(-grain[1] / 2) + '" result="lg"/>' +
      '<feComposite in="lg" in2="SourceAlpha" operator="in"/>';
    return s + '</filter>';
  }
  function blur(id, sd, pad) { return '<filter id="@' + id + '" x="-' + pad + '%" y="-' + pad + '%" width="' + (100 + pad * 2) + '%" height="' + (100 + pad * 2) + '%"><feGaussianBlur stdDeviation="' + sd + '"/></filter>'; }

  var SHARED = '';
  function sharedDefs() {
    if (SHARED) return SHARED;
    var s =
      fade('gHi', '#ffffff', 0.95) + fade('gCheek', '#FF6F96', 0.62) +
      /* 바닥 그림자: 다크 모드에서 색·진하기가 바뀌게 CSS 변수 */
      '<radialGradient id="@gGround"><stop offset="0" style="stop-color:var(--hm-gnd,#2B1F6B);stop-opacity:var(--hm-gnd-o,.26)"/><stop offset="1" style="stop-color:var(--hm-gnd,#2B1F6B);stop-opacity:0"/></radialGradient>' +
      lin('gGold', '#FFEE9C', '#FFB81F') + lin('gGoldD', '#FFCB42', '#EE9A00') +
      lin('gBlue', '#8E9CFF', '#4756F2') + lin('gBlueD', '#5463F5', '#2F3BC4') +
      lin('gCoral', '#FFA796', '#F0604F') + lin('gCream', '#FFFFFF', '#E4DEF5') +
      lin('gDark', '#5A4FA3', '#1D1942') + lin('gPink', '#FFB3CC', '#F45C92') +
      lin('gMint', '#9DF3D0', '#2CC08A') + lin('gSkyB', '#A9DCFF', '#3D8BEA') +
      lin('gLeaf', '#A6EFBF', '#3CBF7E') + lin('gSilver', '#FBFAFF', '#AFA9C9') + lin('gFrame', '#8A7CFF', '#3B2FC2') +
      lin('gPhone', '#6E6C88', '#1F1D2C') + lin('gHood', '#7C7A98', '#363450') + lin('gLimeA', '#E6FF8A', '#93C400') +
      lin('gKhaki', '#F7EDCB', '#CBB176') + lin('gKhakiD', '#CDB274', '#9A7C40') +
      /* 희귀: 금속 금(여러 띠) */
      stops('gMetal', [[0, '#FFF8D2'], [0.26, '#FFD84F'], [0.5, '#E9A000'], [0.72, '#FFE98F'], [1, '#C07E00']]) +
      stops('gStarLens', [[0, '#FFB3E1', 0.62], [1, '#B79CFF', 0.5]]) +
      stops('gFujiSky', [[0, '#E4F4FF'], [1, '#9CCBFF']], 'x1="0" y1="0" x2="0" y2="1"') +
      lin('gFujiMt', '#97A4FF', '#4753C4') + lin('gSakura', '#FFF2F7', '#FF93BD') +
      rad('gEye', '#5D5491', '#2A2350', '#120F29') +
      '<linearGradient id="@gLens" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#C9D8FF" stop-opacity=".28"/></linearGradient>' +
      clay('fIn', '#2B1F6B', 0.3, 5, 4, 6, 0.5, [0.9, 0.06]) + clay('fInS', '#2B1F6B', 0.3, 2.4, 2, 3, 0.5, [0.9, 0.05]) +
      clay('fInM', '#2B1F6B', 0.28, 3, 2.5, 4, 0.5) + clay('fInT', '#2B1F6B', 0.28, 1.2, 1, 1.5, 0.55) +
      blur('fBlur', 3, 30) + blur('fSoft', 1.8, 30) + blur('fRim', 4.5, 20) +
      /* 별 상점 아이템 색 (2026-11-29) */
      lin('gBeret', '#FF7E8E', '#B9294A') + lin('gBeretN', '#6273D4', '#1E2768') +
      lin('gGogFr', '#8FE0FF', '#2E8BD6') + lin('gGogStrap', '#6FD0FF', '#2A78C8') + stops('gGogLens', [[0, '#FFE48A', 0.92], [0.45, '#FF9A6E', 0.88], [1, '#B07CFF', 0.9]], 'x1="0" y1="0" x2="1" y2="1"') + lin('gCatEye', '#9A66E0', '#3E1F7A') + lin('gPinkD', '#FF8DB6', '#D23C76') +
      lin('gBear', '#DDAA7E', '#94592F') + lin('gBearD', '#B07A4C', '#6F4122') + lin('gEarIn', '#FFD0DE', '#F589AE') +
      lin('gCat', '#F2F0F7', '#A9A5BC') + lin('gCatD', '#A9A5BC', '#6E6A84') + lin('gBunny', '#FFFFFF', '#E3DDF1') +
      stops('gHeartLens', [[0, '#FFC2DA', 0.62], [1, '#FF6FA6', 0.5]]) + lin('gHeartFr', '#FF8FBA', '#D9306F') +
      lin('gRice', '#FFFFFF', '#E6E0F0') + lin('gNori', '#45534B', '#141E19') + lin('gBerry', '#FF8590', '#D9203F') +
      lin('gClover', '#A9F0A8', '#33A85A') + lin('gTaiyaki', '#FFD98A', '#C97620') +
      /* 별 상점 키링·소지품 (2026-12-01) */
      lin('gRedK', '#FF8A7A', '#D6382A') + lin('gBlueK', '#9FCBFF', '#3D7FEA') + lin('gOrK', '#FFC46B', '#F2830F') + lin('gBrownK', '#C99A72', '#8A5A3A') + lin('gWoodK', '#E3B98A', '#A8743F') + lin('gGrayK', '#6E6A88', '#3E3A58') + lin('gLavK', '#D9C8FF', '#9C82E8') +
      rad('rPinkK', '#FFFFFF', '#FFC2D7', '#F07FA8') + rad('rWhiteK', '#FFFFFF', '#F6F3FF', '#D8D0EC') + rad('rGreenK', '#F4FFE6', '#B8E89A', '#78C26A') + rad('rRedK', '#FFC2B6', '#F2553C', '#B8281C') +
      rad('rOrK', '#FFE8B0', '#FFA43A', '#E06A0C') + rad('rGlobeK', '#D6F0FF', '#6FB8F2', '#2F6FC6') + rad('rDoughK', '#FFE7C2', '#E8B276', '#B97B3E') + rad('rLensK', '#FFFFFF', '#DFF2FF', '#9FD0F2') +
      stops('gIri', [[0, '#FFFFFF', 0], [0.36, '#FFE0F6', 0], [0.47, '#FFE0F6', 0.55], [0.55, '#D6FFF3', 0.45], [0.64, '#D6FFF3', 0], [1, '#FFFFFF', 0]], 'x1="0" y1="0" x2="1" y2=".8"');
    Object.keys(COL).forEach(function (k) {
      var c = COL[k];
      if (c.g) {
        var v = c.v;
        s += stops('gB-' + k, c.g, 'x1="' + v[0] + '" y1="' + v[1] + '" x2="' + v[2] + '" y2="' + v[3] + '"') +
          stops('gF-' + k, c.gd, 'gradientUnits="userSpaceOnUse" x1="' + fx(28 + 164 * v[0]) + '" y1="' + fx(46 + 168 * v[1]) + '" x2="' + fx(28 + 164 * v[2]) + '" y2="' + fx(46 + 168 * v[3]) + '"') +
          /* 그라데이션 위에 얹는 입체 음영(왼쪽 위 빛 → 오른쪽 아래 그늘) */
          '<radialGradient id="@gS-' + k + '" cx=".34" cy=".26" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".72"/><stop offset=".4" stop-color="#fff" stop-opacity="0"/><stop offset=".7" stop-color="' + c.sh + '" stop-opacity="0"/><stop offset="1" stop-color="' + c.sh + '" stop-opacity=".34"/></radialGradient>';
      } else s += rad('gB-' + k, c.hi, c.mid, c.lo) + lin('gF-' + k, c.mid, c.lo);
      s += fade('gAO-' + k, c.sh, 0.5) +
        clay('fB-' + k, c.sh, 0.42, 9, 7, 10, 0.55, [0.85, 0.07]) + clay('fBm-' + k, c.sh, 0.38, 6, 5, 7, 0.5) +
        '<linearGradient id="@gRim-' + k + '" x1="0" y1="0" x2="1" y2="1"><stop offset=".52" stop-color="' + c.rim + '" stop-opacity="0"/><stop offset=".82" stop-color="' + c.rim + '" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity=".95"/></linearGradient>';
    });
    SHARED = s;
    return s;
  }
  /* 소지품용 공용 색 (2026-11-30). 따로 둔 까닭: standalone 그림에 소지품이 없으면 예전과 똑같은 defs 만 넣으려고 */
  var SHARED2 = '';
  function handDefs() {
    if (!SHARED2) SHARED2 = rad('gBalloon', '#FFB4B4', '#F2485C', '#B4183A') + lin('gTea', '#FBE6CC', '#D29A68') + lin('gNavy', '#5263C2', '#1A2260') +
      lin('gCone', '#FFDC96', '#D08A34') + lin('gSoft', '#FFFBFD', '#FFB5CF') + fade('gGlow', '#FFE366', 0.75);
    return SHARED2;
  }
  function finish(s, shared, inst) {
    return s.replace(/(id="|url\(#)@/g, function (m, a) { return a + shared; })
            .replace(/(id="|url\(#)\$/g, function (m, a) { return a + inst; });
  }

  /* ════ 2. 모양 ════ */
  var BODY = 'M110 46C162 46 194 84 192 130C190 174 158 204 110 204C62 204 30 174 28 130C26 84 58 46 110 46Z';
  var FEET = '<ellipse cx="84" cy="204" rx="20" ry="11"/><ellipse cx="136" cy="204" rx="20" ry="11"/>';
  var CAP_DOME = 'M46 82C44 40 78 20 110 20C142 20 176 40 174 82C152 92 68 92 46 82Z';
  var CAP_BRIM = 'M100 82C130 70 168 72 180 86C182 92 176 95 170 95C144 97 122 92 100 82Z';
  var BEANIE = 'M44 86C42 40 78 18 110 18C142 18 178 40 176 86Z';
  var CROWN = 'M62 82L56 38L86 58L110 24L134 58L164 38L158 82Z';
  var PHONE_BAND = 'M34 122C26 60 64 40 110 40C156 40 194 60 186 122';
  var HOOD = 'M24 150C8 96 42 30 104 26Q118 20 132 15Q126 26 134 30C184 42 212 96 196 150Q184 158 170 150L50 150Q36 158 24 150Z';
  var SHADE = 'M50 124Q110 110 170 124L166 142Q158 156 132 152Q116 149 110 140Q104 149 88 152Q62 156 54 142Z';
  var BUCKET = 'M60 80C58 56 66 32 110 30C154 32 162 56 160 80Z';
  var BUCKET_BAND = 'M60.5 61C92 67 128 67 159.5 61L160 76C128 82 92 82 60 76Z';
  var BUCKET_BRIM = 'M18 106C30 84 70 74 110 74C150 74 190 84 202 106C204 114 196 116 188 112C164 100 138 96 110 96C82 96 56 100 32 112C24 116 16 114 18 106Z';
  var SAKURA_PETAL = 'M0 -2.5C-5.2 -5 -7.6 -11 -4.6 -15.2Q-2.2 -16.6 0 -13.6Q2.2 -16.6 4.6 -15.2C7.6 -11 5.2 -5 0 -2.5Z';

  function starPath(cx, cy, R, r) {
    var d = '', i, a, rr;
    for (i = 0; i < 10; i++) { a = -Math.PI / 2 + i * Math.PI / 5; rr = i % 2 ? r : R; d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(1) + ' ' + (cy + rr * Math.sin(a)).toFixed(1); }
    return d + 'Z';
  }
  var STAR_GL = starPath(83, 136, 29, 15.5), STAR_GR = starPath(137, 136, 29, 15.5);
  /* 별 상점 모양 (2026-11-29) */
  function heartPath(cx, cy, s) {
    function p(x, y) { return fx(cx + x * s) + ' ' + fx(cy + y * s); }
    return 'M' + p(0, 0.92) + 'C' + p(-1.2, 0.12) + ' ' + p(-1.02, -0.95) + ' ' + p(-0.52, -0.9) + 'C' + p(-0.22, -0.87) + ' ' + p(0, -0.62) + ' ' + p(0, -0.45) +
      'C' + p(0, -0.62) + ' ' + p(0.22, -0.87) + ' ' + p(0.52, -0.9) + 'C' + p(1.02, -0.95) + ' ' + p(1.2, 0.12) + ' ' + p(0, 0.92) + 'Z';
  }
  var HEART_GL = heartPath(83, 137, 23), HEART_GR = heartPath(137, 137, 23);
  var BERET = 'M34 74C28 50 62 28 112 29C164 30 196 50 188 72C184 85 156 90 110 90C64 90 38 87 34 74Z';
  var BERET_T = ' transform="rotate(-9 110 62)"';
  var BOW_L = 'M110 52C98 38 76 24 62 31C51 37 53 60 65 67C78 74 98 64 110 57Z';
  var BOW_R = 'M110 52C122 38 144 24 158 31C169 37 167 60 155 67C142 74 122 64 110 57Z';
  var BOW_T = ' transform="translate(110 54) rotate(-6) translate(-110 -54)"';
  var HBAND = 'M34 108C34 68 68 50 110 50C152 50 186 68 186 108';
  var CAT_L = 'M44 78L50 27Q52 19 59 23L98 54Z', CAT_R = 'M176 78L170 27Q168 19 161 23L122 54Z';
  var CLOVER_LEAF = 'M0 0C-7 -3 -10.5 -9 -7.4 -12.6C-4.8 -15.4 -1.4 -13.8 0 -11C1.4 -13.8 4.8 -15.4 7.4 -12.6C10.5 -9 7 -3 0 0Z';
  var ONIGIRI = 'M192 181C196.5 181 208 199 208.5 204.5C209 210 204 212 192 212C180 212 175 210 175.5 204.5C176 199 187.5 181 192 181Z';
  var BERRY = 'M192 212C181 207 175.5 196 177 189.5C178.5 184 185.5 182.5 192 184.5C198.5 182.5 205.5 184 207 189.5C208.5 196 203 207 192 212Z';
  var TAIYAKI = 'M175 197C175 189 183 185 192 185C199 185 203 188.5 205.5 192L211.5 186.5Q214.5 184.5 214.5 188.5L213 197L214.5 205.5Q214.5 209.5 211.5 207.5L205.5 202C203 205.5 199 209 192 209C183 209 175 205 175 197Z';

  /* 품질(c.q): hi = 96px 이상, mid = 44~95px, lo = 43px 이하 */
  function fl(c, w) {
    if (c.q === 'lo') return '';
    return ' filter="url(#@' + (c.q === 'hi' ? (w === 'L' ? 'fIn' : 'fInS') : (w === 'L' ? 'fInM' : 'fInT')) + ')"';
  }
  function sw(c, n) { return fx(c.q === 'lo' ? n * 1.35 : n); }
  function hl(cx, cy, rx, ry, rot, op) { return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#@gHi)" opacity="' + op + '" transform="rotate(' + rot + ' ' + cx + ' ' + cy + ')"/>'; }
  function hk(cx, cy, rx, ry, rot, op) { return hl(cx, cy, rx, ry, rot || 0, op == null ? 0.7 : op); }   // 2026-12-01 상점 아이템용 짧은 하이라이트
  function dot(cx, cy, r, op) { return '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="#fff" opacity="' + op + '"/>'; }
  /* 희귀 반짝이(네 갈래 별). 움직일 때만 깜빡임 */
  function glint(c, x, y, s) {
    if (c.q === 'lo') return '';
    var k = s * 0.2;
    return '<path class="hm-tw" d="M' + x + ' ' + fx(y - s) + 'Q' + fx(x + k) + ' ' + fx(y - k) + ' ' + fx(x + s) + ' ' + y + 'Q' + fx(x + k) + ' ' + fx(y + k) + ' ' + x + ' ' + fx(y + s) +
      'Q' + fx(x - k) + ' ' + fx(y + k) + ' ' + fx(x - s) + ' ' + y + 'Q' + fx(x - k) + ' ' + fx(y - k) + ' ' + x + ' ' + fx(y - s) + 'Z" fill="#FFFDF2" stroke="#FFC93D" stroke-width=".7" stroke-linejoin="round"/>';
  }
  /* 다크 모드에서만 보이는 바깥 윤곽(어두운 아이템이 배경에 묻히지 않게) */
  function ol(shape) { return '<g class="hm-ol" fill="none" stroke="none">' + shape + '</g>'; }

  var HAT = {
    cap: function (c) {
      return '<path d="' + CAP_DOME + '" fill="url(#@gBlue)"' + fl(c, 'L') + '/>' +
        '<path d="M110 23Q105 52 107 87M76 32Q66 56 70 86" stroke="#3341D8" stroke-opacity=".32" stroke-width="2" fill="none" stroke-linecap="round"/>' +
        '<path d="' + CAP_BRIM + '" fill="url(#@gBlueD)"' + fl(c, 'L') + '/>' +
        '<path d="M110 81C136 72 162 74 174 85" stroke="#fff" stroke-opacity=".4" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<circle cx="110" cy="21" r="6" fill="url(#@gGold)"' + fl(c, 'S') + '/>' + dot(108, 19, 1.6, 0.9) + hl(80, 46, 18, 9, -28, 0.75) + dot(68, 56, 2.6, 0.8);
    },
    beanie: function (c) {
      return '<circle cx="110" cy="16" r="14" fill="url(#@gCream)"' + fl(c, 'L') + '/>' + dot(104, 10, 2.8, 0.9) +
        '<path d="' + BEANIE + '" fill="url(#@gCoral)"' + fl(c, 'L') + '/>' +
        '<path d="M78 30Q72 56 74 80M96 22Q92 50 93 80M124 22Q128 50 127 80M142 30Q148 56 146 80" stroke="#D9473A" stroke-opacity=".28" stroke-width="2.2" fill="none" stroke-linecap="round"/>' + hl(80, 46, 16, 9, -28, 0.7) +
        '<rect x="40" y="72" width="140" height="26" rx="13" fill="url(#@gCream)"' + fl(c, 'L') + '/>' +
        '<path d="M56 78v14M68 78v14M80 78v14M92 78v14M104 78v14M116 78v14M128 78v14M140 78v14M152 78v14M164 78v14" stroke="#D2CAE9" stroke-width="2.6" stroke-linecap="round" fill="none"/>' + hl(66, 78, 12, 3, 0, 0.7);
    },
    headphone: function (c) {
      return ol('<rect x="10" y="100" width="28" height="52" rx="13"/><rect x="182" y="100" width="28" height="52" rx="13"/>') +
        '<path class="hm-ed" d="' + PHONE_BAND + '" fill="none" stroke="#14131F" stroke-width="13" stroke-linecap="round"/>' +
        '<path d="' + PHONE_BAND + '" fill="none" stroke="url(#@gPhone)" stroke-width="9.5" stroke-linecap="round"/>' +
        '<path d="M44 92C52 62 76 46 104 44" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="2.4" stroke-linecap="round"/>' +
        '<rect x="31" y="106" width="11" height="40" rx="5.5" fill="url(#@gLimeA)"' + fl(c, 'S') + '/><rect x="178" y="106" width="11" height="40" rx="5.5" fill="url(#@gLimeA)"' + fl(c, 'S') + '/>' +
        '<rect x="10" y="100" width="28" height="52" rx="13" fill="url(#@gPhone)"' + fl(c, 'L') + '/><rect x="182" y="100" width="28" height="52" rx="13" fill="url(#@gPhone)"' + fl(c, 'L') + '/>' +
        '<circle cx="24" cy="126" r="5" fill="url(#@gLimeA)"/><circle cx="196" cy="126" r="5" fill="url(#@gLimeA)"/>' + hl(18, 112, 3, 7, 0, 0.5) + hl(190, 112, 3, 7, 0, 0.4);
    },
    hood: function (c) {
      return '<g mask="url(#$mHood)">' + ol('<path d="' + HOOD + '"/>') + '<path d="' + HOOD + '" fill="url(#@gHood)"' + fl(c, 'L') + '/></g>' +
        '<path d="M48.4 146A62 54 0 1 1 171.6 146" fill="none" stroke="#5B5973" stroke-width="10" stroke-linecap="round"/>' +
        '<path d="M48.4 146A62 54 0 1 1 171.6 146" fill="none" stroke="url(#@gHood)" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M126 24Q114 52 110 84" stroke="#23213A" stroke-opacity=".45" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-dasharray="4 4"/>' +
        hl(66, 64, 15, 7, -40, 0.4) +
        '<path d="M54 148Q50 166 53 184M166 148Q170 166 167 184" stroke="#F4F1FF" stroke-width="' + sw(c, 4.4) + '" fill="none" stroke-linecap="round"/>' +
        '<rect x="49.5" y="181" width="7" height="12" rx="3.5" fill="url(#@gLimeA)"/><rect x="163.5" y="181" width="7" height="12" rx="3.5" fill="url(#@gLimeA)"/>';
    },
    /* NEW 버킷햇: 카키 면 + 아래로 처진 넓은 챙 + 박음질 + 라임 태그 */
    bucket: function (c) {
      return '<path d="' + BUCKET + '" fill="url(#@gKhaki)"' + fl(c, 'L') + '/>' +
        '<path d="M70 48C96 41 124 41 150 48" stroke="#9C8250" stroke-opacity=".4" stroke-width="1.8" stroke-dasharray="4 3.5" fill="none" stroke-linecap="round"/>' +
        '<path d="' + BUCKET_BAND + '" fill="url(#@gKhakiD)"' + fl(c, 'S') + '/>' +
        '<rect x="134" y="64" width="14" height="9" rx="2" fill="url(#@gLimeA)" transform="rotate(-5 141 68.5)"/>' +
        hl(84, 44, 16, 7.5, -22, 0.7) +
        '<path d="' + BUCKET_BRIM + '" fill="url(#@gKhaki)"' + fl(c, 'L') + '/>' +
        '<path d="M30 106C58 92 84 88 110 88C136 88 162 92 190 106" stroke="#9C8250" stroke-opacity=".45" stroke-width="1.8" stroke-dasharray="4 3.5" fill="none" stroke-linecap="round"/>' +
        '<path d="M34 96C62 82 90 78 116 78" stroke="#fff" stroke-opacity=".5" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    },
    /* 왕관(희귀): 금속 금 + 반짝이 */
    crown: function (c) {
      return '<path d="' + CROWN + '" fill="url(#@gMetal)" stroke="url(#@gMetal)" stroke-width="6" stroke-linejoin="round"' + fl(c, 'L') + '/>' +
        '<rect x="57" y="70" width="106" height="18" rx="9" fill="url(#@gGoldD)"' + fl(c, 'S') + '/>' +
        '<circle cx="56" cy="38" r="7" fill="url(#@gPink)"' + fl(c, 'S') + '/><circle cx="110" cy="22" r="7.5" fill="url(#@gMint)"' + fl(c, 'S') + '/><circle cx="164" cy="38" r="7" fill="url(#@gSkyB)"' + fl(c, 'S') + '/>' +
        dot(53.5, 35.5, 2, 0.95) + dot(107.5, 19.5, 2.1, 0.95) + dot(161.5, 35.5, 2, 0.95) +
        dot(86, 79, 3.4, 0.85) + dot(110, 79, 3.4, 0.85) + dot(134, 79, 3.4, 0.85) + hl(82, 62, 10, 5, -25, 0.7) + hl(70, 74, 8, 2.4, 0, 0.6) +
        glint(c, 146, 30, 7) + glint(c, 72, 52, 4);
    },
    /* ── 별 상점 (2026-11-29) ── */
    /* 베레모: 살짝 기운 부드러운 펠트 + 꼭지 */
    beret: function (c) {
      return ol('<path d="' + BERET + '"' + BERET_T + '/>') +
        '<g' + BERET_T + '>' +
        '<path d="M112 31Q111 21 118 17" stroke="#A3223F" stroke-width="' + sw(c, 5.5) + '" stroke-linecap="round" fill="none"/>' +
        '<path d="' + BERET + '" fill="url(#@gBeret)"' + fl(c, 'L') + '/>' +
        '<path d="M44 80C70 90 150 91 178 80" stroke="#8E1A36" stroke-opacity=".32" stroke-width="2.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M60 44C80 36 104 34 124 35" stroke="#fff" stroke-opacity=".4" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        hl(78, 50, 22, 8, -12, 0.62) + dot(62, 58, 2.6, 0.75) + '</g>';
    },
    /* 별 베레모(희귀, 2026-11-30): 남색 펠트 + 금 테두리 + 금별 배지 */
    beretstar: function (c) {
      return ol('<path d="' + BERET + '"' + BERET_T + '/>') +
        '<g' + BERET_T + '>' +
        '<path d="M112 31Q111 21 118 17" stroke="#1F2766" stroke-width="' + sw(c, 5.5) + '" stroke-linecap="round" fill="none"/>' +
        '<path d="' + BERET + '" fill="url(#@gBeretN)"' + fl(c, 'L') + '/>' +
        '<path d="M44 80C70 90 150 91 178 80" stroke="url(#@gMetal)" stroke-width="' + sw(c, 3.6) + '" fill="none" stroke-linecap="round"/>' +
        '<path d="M60 44C80 36 104 34 124 35" stroke="#fff" stroke-opacity=".32" stroke-width="2.6" fill="none" stroke-linecap="round"/>' +
        '<path d="' + starPath(150, 57, 13, 6) + '" fill="url(#@gMetal)" stroke="#A86A00" stroke-opacity=".6" stroke-width="1.4" stroke-linejoin="round"' + fl(c, 'S') + '/>' +
        hl(78, 50, 22, 8, -12, 0.45) + dot(146, 52, 2, 0.9) + '</g>' + glint(c, 168, 38, 6);
    },
    /* 리본: 머리 위 큰 나비 리본 */
    ribbon: function (c) {
      return '<g' + BOW_T + '>' +
        '<path d="M105 58L88 86Q95 90 100 84L110 63Z" fill="url(#@gPinkD)"' + fl(c, 'S') + '/><path d="M115 58L132 86Q125 90 120 84L110 63Z" fill="url(#@gPinkD)"' + fl(c, 'S') + '/>' +
        '<path d="' + BOW_L + '" fill="url(#@gPink)"' + fl(c, 'L') + '/><path d="' + BOW_R + '" fill="url(#@gPink)"' + fl(c, 'L') + '/>' +
        '<path d="M104 52C92 44 78 38 68 42M104 57C94 58 82 60 72 58M116 52C128 44 142 38 152 42M116 57C126 58 138 60 148 58" stroke="#C93070" stroke-opacity=".3" stroke-width="2" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="110" cy="55" rx="10.5" ry="11.5" fill="url(#@gPinkD)"' + fl(c, 'S') + '/>' +
        hl(72, 40, 8, 4, -30, 0.75) + hl(144, 38, 6, 3, 30, 0.5) + dot(106, 50, 2.2, 0.85) + '</g>';
    },
    /* 곰 귀 머리띠: 가는 띠 + 둥근 귀(따뜻한 갈색, 안쪽 분홍) */
    bearear: function (c) {
      return ol('<circle cx="55" cy="52" r="21.5"/><circle cx="165" cy="52" r="21.5"/>') +
        '<circle cx="55" cy="52" r="21.5" fill="url(#@gBear)"' + fl(c, 'L') + '/><circle cx="165" cy="52" r="21.5" fill="url(#@gBear)"' + fl(c, 'L') + '/>' +
        '<circle cx="57" cy="54.5" r="11" fill="url(#@gEarIn)"' + fl(c, 'S') + '/><circle cx="163" cy="54.5" r="11" fill="url(#@gEarIn)"' + fl(c, 'S') + '/>' +
        hl(47, 41, 7, 3.6, -35, 0.7) + hl(157, 41, 7, 3.6, -35, 0.5) +
        '<path d="' + HBAND + '" fill="none" stroke="#5E3519" stroke-width="' + sw(c, 9.5) + '" stroke-linecap="round"/>' +
        '<path d="' + HBAND + '" fill="none" stroke="url(#@gBearD)" stroke-width="' + sw(c, 6.5) + '" stroke-linecap="round"/>' +
        '<path d="M48 80C58 62 80 54 104 53" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>';
    },
    /* 고양이 귀 머리띠: 세모 귀(연회색, 안쪽 분홍) */
    catear: function (c) {
      return ol('<path d="' + CAT_L + '" stroke-linejoin="round"/><path d="' + CAT_R + '" stroke-linejoin="round"/>') +
        '<g' + fl(c, 'L') + '><path d="' + CAT_L + '" fill="url(#@gCat)" stroke="url(#@gCat)" stroke-width="6" stroke-linejoin="round"/><path d="' + CAT_R + '" fill="url(#@gCat)" stroke="url(#@gCat)" stroke-width="6" stroke-linejoin="round"/></g>' +
        '<path d="M55 64L57 36L82 56Z" fill="url(#@gEarIn)" stroke="url(#@gEarIn)" stroke-width="3" stroke-linejoin="round"/><path d="M165 64L163 36L138 56Z" fill="url(#@gEarIn)" stroke="url(#@gEarIn)" stroke-width="3" stroke-linejoin="round"/>' +
        hl(53, 40, 3, 7, 10, 0.7) + hl(167, 40, 3, 7, -10, 0.5) +
        '<path d="' + HBAND + '" fill="none" stroke="#5F5B75" stroke-width="' + sw(c, 9.5) + '" stroke-linecap="round"/>' +
        '<path d="' + HBAND + '" fill="none" stroke="url(#@gCatD)" stroke-width="' + sw(c, 6.5) + '" stroke-linecap="round"/>' +
        '<path d="M48 80C58 62 80 54 104 53" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>';
    },
    /* 토끼 귀 머리띠: 길게 선 흰 귀(안쪽 분홍) + 분홍 띠 */
    bunnyear: function (c) {
      var L = ' transform="rotate(-10 88 60)"', R = ' transform="rotate(10 132 60)"';
      return '<g' + fl(c, 'L') + '><ellipse cx="88" cy="32" rx="11.5" ry="31" fill="url(#@gBunny)" stroke="#D6CFEA" stroke-width="1.2"' + L + '/><ellipse cx="132" cy="32" rx="11.5" ry="31" fill="url(#@gBunny)" stroke="#D6CFEA" stroke-width="1.2"' + R + '/></g>' +
        '<ellipse cx="88" cy="34" rx="5.2" ry="22" fill="url(#@gEarIn)"' + L + '/><ellipse cx="132" cy="34" rx="5.2" ry="22" fill="url(#@gEarIn)"' + R + '/>' +
        '<g' + L + '>' + hl(83, 18, 2.4, 9, 0, 0.8) + '</g><g' + R + '>' + hl(127, 18, 2.4, 9, 0, 0.6) + '</g>' +
        '<path d="' + HBAND + '" fill="none" stroke="#C93A74" stroke-width="' + sw(c, 9.5) + '" stroke-linecap="round"/>' +
        '<path d="' + HBAND + '" fill="none" stroke="url(#@gPink)" stroke-width="' + sw(c, 6.5) + '" stroke-linecap="round"/>' +
        '<path d="M48 80C58 62 80 54 104 53" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>';
    }
  };
  var GOG = 'M62 118H158Q170 118 170 130V142Q170 156 156 156H128Q118 156 114 148Q110 142 106 148Q102 156 92 156H64Q50 156 50 142V130Q50 118 62 118Z';
  var CATL = 'M58 124Q56 114 50 110Q66 112 80 117Q100 120 104 132Q104 152 84 153Q62 153 58 136Z', MIRROR = ' transform="translate(220 0) scale(-1 1)"';
  var GLASSES = {
    round: function (c) {
      return '<circle cx="83" cy="136" r="22" fill="url(#@gLens)"/><circle cx="137" cy="136" r="22" fill="url(#@gLens)"/>' +
        '<g fill="none" stroke="url(#@gFrame)" stroke-width="' + sw(c, 5.5) + '" stroke-linecap="round"' + fl(c, 'S') + '><circle cx="83" cy="136" r="23"/><circle cx="137" cy="136" r="23"/><path d="M106 133Q110 129 114 133"/></g>' +
        '<path d="M68 128q3-8 11-11M122 128q3-8 11-11" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".85"/>' + dot(97, 150, 1.8, 0.7) + dot(151, 150, 1.8, 0.7);
    },
    sun: function (c) {
      return ol('<rect x="57" y="120" width="50" height="34" rx="15"/><rect x="113" y="120" width="50" height="34" rx="15"/>') +
        '<g' + fl(c, 'S') + '><rect x="57" y="120" width="50" height="34" rx="15" fill="url(#@gDark)"/><rect x="113" y="120" width="50" height="34" rx="15" fill="url(#@gDark)"/></g>' +
        '<g fill="none" stroke="url(#@gPink)" stroke-width="' + sw(c, 5) + '" stroke-linecap="round"><rect x="57" y="120" width="50" height="34" rx="15"/><rect x="113" y="120" width="50" height="34" rx="15"/><path d="M107 132Q110 129 113 132"/></g>' +
        '<path d="M67 129l9 11M77 128l4 5M123 129l9 11M133 128l4 5" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".55" fill="none"/>';
    },
    /* NEW 네모 안경: 굵은 윗테(브로우라인) + 투명 렌즈 */
    square: function (c) {
      return ol('<rect x="59" y="119" width="46" height="35" rx="9"/><rect x="115" y="119" width="46" height="35" rx="9"/>') +
        '<rect x="59" y="119" width="46" height="35" rx="9" fill="url(#@gLens)"/><rect x="115" y="119" width="46" height="35" rx="9" fill="url(#@gLens)"/>' +
        '<g fill="none" stroke="url(#@gDark)" stroke-width="' + sw(c, 4.2) + '" stroke-linejoin="round"' + fl(c, 'S') + '><rect x="59" y="119" width="46" height="35" rx="9"/><rect x="115" y="119" width="46" height="35" rx="9"/><path d="M105 129Q110 125 115 129"/></g>' +
        '<path d="M62 121Q82 117 102 121M118 121Q138 117 158 121" stroke="url(#@gDark)" stroke-width="' + sw(c, 8) + '" stroke-linecap="round" fill="none"/>' +
        '<path d="M66 119.6Q76 118 86 118.6M122 119.6Q132 118 142 118.6" stroke="#fff" stroke-opacity=".45" stroke-width="1.8" stroke-linecap="round" fill="none"/>' +
        '<path d="M67 140l9 -10M123 140l9 -10" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7" fill="none"/>';
    },
    /* NEW 별 안경(희귀): 금속 금 별 테 + 분홍 렌즈 + 반짝이 */
    star: function (c) {
      return '<path d="' + STAR_GL + '" transform="rotate(-8 83 136)" fill="url(#@gStarLens)"/><path d="' + STAR_GR + '" transform="rotate(8 137 136)" fill="url(#@gStarLens)"/>' +
        /* 진한 금 테두리를 아래에 깔아 노란 몸(버터) 위에서도 테가 보이게 */
        '<g fill="none" stroke="#A86A00" stroke-opacity=".75" stroke-width="' + sw(c, 7) + '" stroke-linejoin="round"><path d="' + STAR_GL + '" transform="rotate(-8 83 136)"/><path d="' + STAR_GR + '" transform="rotate(8 137 136)"/></g>' +
        '<g fill="none" stroke="url(#@gMetal)" stroke-width="' + sw(c, 4.6) + '" stroke-linejoin="round"' + fl(c, 'S') + '><path d="' + STAR_GL + '" transform="rotate(-8 83 136)"/><path d="' + STAR_GR + '" transform="rotate(8 137 136)"/></g>' +
        '<path d="M104 131Q110 126 116 131" stroke="url(#@gMetal)" stroke-width="' + sw(c, 4) + '" fill="none" stroke-linecap="round"/>' +
        '<path d="M72 128l6 -6M126 126l6 -6" stroke="#fff" stroke-width="2.8" stroke-linecap="round" opacity=".8" fill="none"/>' +
        dot(79, 109, 1.8, 0.9) + dot(139, 109, 1.8, 0.9) + glint(c, 166, 110, 7) + glint(c, 56, 156, 4);
    },
    /* 하트 안경(별 상점): 분홍 하트 렌즈 + 가는 테 */
    heart: function (c) {
      return '<path d="' + HEART_GL + '" transform="rotate(-6 83 137)" fill="url(#@gHeartLens)"/><path d="' + HEART_GR + '" transform="rotate(6 137 137)" fill="url(#@gHeartLens)"/>' +
        '<g fill="none" stroke="#B5205C" stroke-opacity=".55" stroke-width="' + sw(c, 5) + '" stroke-linejoin="round"><path d="' + HEART_GL + '" transform="rotate(-6 83 137)"/><path d="' + HEART_GR + '" transform="rotate(6 137 137)"/></g>' +
        '<g fill="none" stroke="url(#@gHeartFr)" stroke-width="' + sw(c, 3.2) + '" stroke-linejoin="round"' + fl(c, 'S') + '><path d="' + HEART_GL + '" transform="rotate(-6 83 137)"/><path d="' + HEART_GR + '" transform="rotate(6 137 137)"/></g>' +
        '<path d="M105 129Q110 125 115 129" stroke="url(#@gHeartFr)" stroke-width="' + sw(c, 3.2) + '" fill="none" stroke-linecap="round"/>' +
        '<path d="M66 128q2-7 8-9M120 128q2-7 8-9" stroke="#fff" stroke-width="2.8" stroke-linecap="round" fill="none" opacity=".85"/>' + dot(94, 148, 1.6, 0.7) + dot(148, 148, 1.6, 0.7);
    },
    /* ── 2026-11-30 추가 (별 상점) ── */
    /* 모노클: 오른쪽 눈 금테 한 알 + 늘어진 금줄 */
    monocle: function (c) {
      return '<circle cx="137" cy="136" r="21" fill="url(#@gLens)"/>' +
        '<circle cx="137" cy="136" r="22" fill="none" stroke="#A86A00" stroke-opacity=".7" stroke-width="' + sw(c, 6.5) + '"/>' +
        '<circle cx="137" cy="136" r="22" fill="none" stroke="url(#@gMetal)" stroke-width="' + sw(c, 4.4) + '"' + fl(c, 'S') + '/>' +
        '<path d="M157 146C167 160 169 176 161 192" stroke="url(#@gMetal)" stroke-width="' + sw(c, 2.4) + '" fill="none" stroke-linecap="round" stroke-dasharray="1.2 3.4"/>' +
        '<path d="M124 127q3-7 10-9" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".85"/>' + dot(150, 150, 1.8, 0.7) + glint(c, 158, 114, 5);
    },
    /* 스키 고글: 두 눈을 덮는 넓은 렌즈(노을빛 반사) + 하늘색 테 + 끈 */
    goggle: function (c) {
      return '<path d="M30 132H52M168 132H190" stroke="#2B6FB0" stroke-width="' + sw(c, 9) + '" stroke-linecap="round"/><path d="M30 132H52M168 132H190" stroke="url(#@gGogStrap)" stroke-width="' + sw(c, 6.4) + '" stroke-linecap="round"/>' +
        ol('<path d="' + GOG + '"/>') + '<path d="' + GOG + '" fill="url(#@gGogLens)"/>' +
        '<path d="' + GOG + '" fill="none" stroke="url(#@gGogFr)" stroke-width="' + sw(c, 5.5) + '" stroke-linejoin="round"' + fl(c, 'S') + '/>' +
        '<path d="M66 126L84 148M80 124L94 142M126 126L144 148" stroke="#fff" stroke-width="3.2" stroke-linecap="round" opacity=".55" fill="none"/>' + glint(c, 160, 114, 5);
    },
    /* 3D 안경: 흰 종이 테 + 빨강·파랑 렌즈 */
    threed: function (c) {
      return ol('<rect x="56" y="119" width="50" height="34" rx="5"/><rect x="114" y="119" width="50" height="34" rx="5"/>') +
        '<rect x="56" y="119" width="50" height="34" rx="5" fill="#FF4D5E" fill-opacity=".74"/><rect x="114" y="119" width="50" height="34" rx="5" fill="#33C7F0" fill-opacity=".74"/>' +
        '<g fill="none" stroke="#FDFBF6" stroke-width="' + sw(c, 6) + '" stroke-linejoin="round"' + fl(c, 'S') + '><rect x="56" y="119" width="50" height="34" rx="5"/><rect x="114" y="119" width="50" height="34" rx="5"/><path d="M106 130H114"/></g>' +
        '<g fill="none" stroke="#C9C2B4" stroke-width="1.1"><rect x="52.5" y="115.5" width="57" height="41" rx="7"/><rect x="110.5" y="115.5" width="57" height="41" rx="7"/></g>' +
        '<path d="M64 128l8 10M122 128l8 10" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6" fill="none"/>';
    },
    /* 캣아이 안경: 바깥 위로 치켜 올라간 보라 테 + 끝 반짝이 */
    cateye: function (c) {
      return '<path d="' + CATL + '" fill="url(#@gLens)"/><path d="' + CATL + '"' + MIRROR + ' fill="url(#@gLens)"/>' +
        '<g fill="none" stroke="#2A1250" stroke-opacity=".45" stroke-width="' + sw(c, 7) + '" stroke-linejoin="round"><path d="' + CATL + '"/><path d="' + CATL + '"' + MIRROR + '/></g>' +
        '<g fill="none" stroke="url(#@gCatEye)" stroke-width="' + sw(c, 4.8) + '" stroke-linejoin="round"' + fl(c, 'S') + '><path d="' + CATL + '"/><path d="' + CATL + '"' + MIRROR + '/><path d="M104 131Q110 126 116 131"/></g>' +
        '<path d="M66 128q3-7 10-9M122 128q3-7 10-9" stroke="#fff" stroke-width="2.8" stroke-linecap="round" fill="none" opacity=".85"/>' + dot(52, 111, 2.4, 0.95) + dot(168, 111, 2.4, 0.95);
    }
  };
  var CHARM = {
    star: function (c) { return '<path d="' + starPath(192, 194, 14.5, 7) + '" fill="url(#@gGold)" stroke="url(#@gGold)" stroke-width="3.5" stroke-linejoin="round"' + fl(c, 'S') + '/>' + dot(187.5, 189.5, 2.2, 0.95); },
    heart: function (c) { return '<path d="M192 206C174 195 176 180 185 180C189.5 180 192 184 192 186.5C192 184 194.5 180 199 180C208 180 210 195 192 206Z" fill="url(#@gPink)"' + fl(c, 'S') + '/>' + dot(184.5, 185.5, 2.2, 0.95); },
    bolt: function (c) { return '<path d="M196 178L183 195L191 195L187 208L201 190L193 190Z" fill="url(#@gMint)" stroke="url(#@gMint)" stroke-width="3.5" stroke-linejoin="round"' + fl(c, 'S') + '/>' + dot(191.5, 185, 1.7, 0.95); },
    chain: function (c) {
      return '<g fill="none" stroke="#7F799E" stroke-width="3.8"><ellipse cx="191.5" cy="187" rx="3" ry="4.4"/><ellipse cx="191.5" cy="194.5" rx="1.3" ry="4.4"/><ellipse cx="191.5" cy="202" rx="3" ry="4.4"/></g>' +
        '<g fill="none" stroke="url(#@gSilver)" stroke-width="2.4"><ellipse cx="191.5" cy="187" rx="3" ry="4.4"/><ellipse cx="191.5" cy="194.5" rx="1.3" ry="4.4"/><ellipse cx="191.5" cy="202" rx="3" ry="4.4"/></g>' +
        '<rect x="183" y="205" width="17" height="22" rx="5" fill="url(#@gSilver)"' + fl(c, 'S') + '/>' +
        '<circle cx="191.5" cy="209.5" r="1.8" fill="#8C86AB"/><path d="M187 216h9M187 220.5h6" stroke="#8C86AB" stroke-width="1.6" stroke-linecap="round"/>' + dot(186.5, 208.5, 1.6, 0.9);
    },
    /* NEW 후지산(희귀): 금테 둥근 배지 안에 눈 덮인 후지산 + 빨간 해 */
    fuji: function (c) {
      return '<circle cx="192" cy="198" r="15" fill="url(#@gFujiSky)"/>' +
        '<circle cx="199.5" cy="190.5" r="3" fill="#FF6F7E"/>' +
        '<path d="M204.5 206.5A15 15 0 0 1 179.5 206.5Z" fill="#8EDDB4"/>' +
        '<path d="M179.5 206.5L188.2 192.8Q192 187.6 195.8 192.8L204.5 206.5Q192 209.6 179.5 206.5Z" fill="url(#@gFujiMt)"/>' +
        '<path d="M186.4 195.6L188.2 192.8Q192 187.6 195.8 192.8L197.6 195.6L195 194.2L193.2 196.4L191 194.4L188.8 196.6Z" fill="#fff"/>' +
        hl(186.5, 201, 1.8, 4.5, 28, 0.35) +
        '<circle cx="192" cy="198" r="15" fill="none" stroke="url(#@gMetal)" stroke-width="' + sw(c, 3.6) + '"' + fl(c, 'S') + '/>' +
        dot(184, 189.5, 1.9, 0.95) + glint(c, 208, 184, 5);
    },
    /* NEW 벚꽃(희귀): 꽃잎 5장 + 금 꽃술 + 반짝이 */
    sakura: function (c) {
      var s = '<g' + fl(c, 'S') + '>', i;
      for (i = 0; i < 5; i++) s += '<path d="' + SAKURA_PETAL + '" transform="translate(192 197) rotate(' + (i * 72) + ')" fill="url(#@gSakura)" stroke="#F07AA6" stroke-opacity=".55" stroke-width=".9"/>';
      s += '</g><circle cx="192" cy="197" r="4.2" fill="url(#@gMetal)"/>';
      for (i = 0; i < 5; i++) {
        var a = (36 + i * 72 - 90) * Math.PI / 180;
        s += '<circle cx="' + fx(192 + Math.cos(a) * 7) + '" cy="' + fx(197 + Math.sin(a) * 7) + '" r="1.1" fill="#E0457F"/>';
      }
      return s + dot(186, 187, 2, 0.9) + dot(190.6, 195.6, 1.2, 0.9) + glint(c, 208, 184, 5);
    },
    /* ── 별 상점 (2026-11-29) ── */
    /* 네잎클로버: 하트 잎 4장 + 줄기 */
    clover: function (c) {
      var s = '<path d="M193 200Q197 210 205 213" stroke="#2E9A50" stroke-width="' + sw(c, 3) + '" stroke-linecap="round" fill="none"/><g' + fl(c, 'S') + '>', i;
      for (i = 0; i < 4; i++) s += '<path d="' + CLOVER_LEAF + '" transform="translate(192 197.5) rotate(' + (i * 90 + 8) + ')" fill="url(#@gClover)" stroke="#2A9150" stroke-opacity=".5" stroke-width=".9"/>';
      s += '</g>';
      for (i = 0; i < 4; i++) s += '<path d="M0 -2.5L0 -9.5" transform="translate(192 197.5) rotate(' + (i * 90 + 8) + ')" stroke="#fff" stroke-opacity=".55" stroke-width="1.1" stroke-linecap="round"/>';
      return s + '<circle cx="192" cy="197.5" r="1.6" fill="#2A9150"/>' + dot(187, 186, 1.9, 0.9) + dot(181.5, 195, 1.3, 0.75);
    },
    /* 주먹밥: 흰 세모 밥 + 김 띠 */
    onigiri: function (c) {
      return ol('<path d="' + ONIGIRI + '"/>') +
        '<path d="' + ONIGIRI + '" fill="url(#@gRice)" stroke="#D5CEE6" stroke-width=".9"' + fl(c, 'S') + '/>' +
        '<path d="M185.5 199.5H198.5V212H185.5Z" fill="url(#@gNori)"/>' +
        '<path d="M187 201.5H197" stroke="#7E9488" stroke-opacity=".6" stroke-width="1" stroke-linecap="round"/>' +
        '<ellipse cx="196" cy="191.5" rx="1.4" ry=".9" fill="#DCD5EA"/><ellipse cx="183.5" cy="203" rx="1.3" ry=".8" fill="#DCD5EA"/><ellipse cx="202" cy="204" rx="1.3" ry=".8" fill="#DCD5EA"/>' +
        hl(186.5, 192, 2.2, 5, 30, 0.8) + dot(190, 185.5, 1.6, 0.95);
    },
    /* 딸기: 빨간 몸 + 씨 + 초록 꼭지 */
    strawberry: function (c) {
      var seeds = [[186, 191], [192, 190], [198, 191], [183.5, 197.5], [189, 196.5], [195, 196.5], [200.5, 197.5], [186.5, 203], [192, 202.5], [197.5, 203], [192, 208]], s = '', i;
      for (i = 0; i < seeds.length; i++) s += '<ellipse cx="' + seeds[i][0] + '" cy="' + seeds[i][1] + '" rx=".85" ry="1.25" fill="#FFE7A3"/>';
      return '<path d="' + BERRY + '" fill="url(#@gBerry)"' + fl(c, 'S') + '/>' + s +
        '<path d="M192 187L186 189.5L180.5 186.5L185.5 184.5L184 180.5L189.5 182.5L192 178.5L194.5 182.5L200 180.5L198.5 184.5L203.5 186.5L198 189.5Z" fill="url(#@gClover)" stroke="url(#@gClover)" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M192 182Q192 179 194 177.5" stroke="#2E9A50" stroke-width="2" stroke-linecap="round" fill="none"/>' +
        hl(183, 194, 2, 4.6, 20, 0.7) + dot(181.5, 191.5, 1.4, 0.9);
    },
    /* 붕어빵: 금빛 갈색 물고기 모양 과자 */
    taiyaki: function (c) {
      return ol('<path d="' + TAIYAKI + '"/>') +
        '<path d="' + TAIYAKI + '" fill="url(#@gTaiyaki)" stroke="#A85E17" stroke-opacity=".55" stroke-width="1"' + fl(c, 'S') + '/>' +
        '<path d="M188 186Q194 181 199 186.5" fill="url(#@gTaiyaki)" stroke="#A85E17" stroke-opacity=".5" stroke-width=".9"/>' +
        '<path d="M186 190.5Q182.5 197 186 203.5" stroke="#A85E17" stroke-opacity=".6" stroke-width="1.3" fill="none" stroke-linecap="round"/>' +
        '<path d="M191 192.5q2.5 2 0 4M196 191.5q2.5 2 0 4M201 194q2 1.8 0 3.6M193.5 198.5q2.5 2 0 4M198.5 198.5q2.5 2 0 4" stroke="#A85E17" stroke-opacity=".45" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
        '<path d="M208.5 193l2.5 4l-2.5 4" stroke="#A85E17" stroke-opacity=".45" stroke-width="1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<circle cx="180.5" cy="194.5" r="1.9" fill="#4A2A10"/>' + dot(180, 194, 0.6, 0.9) +
        hl(184, 189.5, 5, 1.8, -12, 0.7) + dot(178.5, 199.5, 1.2, 0.6);
    },
    /* 당고: 분홍·흰·초록 경단 셋 (2026-12-01 별 상점) */
    dango: function (c) {
      return '<path d="M192 183V214" stroke="url(#@gWoodK)" stroke-width="2.6" stroke-linecap="round"/>' +
        '<circle cx="192" cy="190" r="7" fill="url(#@rPinkK)"/><circle cx="192" cy="200.5" r="7" fill="url(#@rWhiteK)"/><circle cx="192" cy="211" r="7" fill="url(#@rGreenK)"/>' +
        hk(189.5, 187.5, 2.2, 1.4, -30) + hk(189.5, 198, 2.2, 1.4, -30) + hk(189.5, 208.5, 2.2, 1.4, -30);
    },
    /* 다루마: 빨간 오뚝이 · 소원 (2026-12-01 별 상점) */
    daruma: function (c) {
      return '<ellipse cx="192" cy="200" rx="13" ry="14.5" fill="url(#@rRedK)"/>' +
        '<ellipse cx="192" cy="196" rx="8.2" ry="7.4" fill="#FFF4E6"/>' +
        '<circle cx="189" cy="195.5" r="2" fill="#2A2238"/><circle cx="195" cy="195.5" r="2" fill="#FFF4E6" stroke="#2A2238" stroke-width="1"/>' +
        '<path d="M187 191.6q2 -1.2 4 0M193 191.6q2 -1.2 4 0" stroke="#2A2238" stroke-width="1.2" fill="none" stroke-linecap="round"/>' +
        '<path d="M189.5 200q2.5 1.6 5 0" stroke="#C93D2C" stroke-width="1" fill="none" stroke-linecap="round"/>' +
        '<path d="M185 208q7 4 14 0" stroke="#FFD36A" stroke-width="2" fill="none" stroke-linecap="round"/>' + hk(185, 190, 3, 1.6, -40, .55);
    },
    /* 도넛: 분홍 글레이즈 · 스프링클 (2026-12-01 별 상점) */
    donut: function (c) {
      return '<circle cx="192" cy="199" r="14" fill="url(#@rDoughK)"/>' +
        '<path d="M178.6 197C179 186 205 186 205.4 197C206 202 202 200 200 204C197 208 194 202 192 206C189 202 186 208 183 204C181 200 178 202 178.6 197Z" fill="url(#@gPink)"/>' +
        '<circle cx="192" cy="199" r="4.6" fill="#F6F1FF" stroke="#B97B3E" stroke-width="1"/>' +
        '<path d="M184 193l2 -1.5M197 191l2 1M200 197l1.5 2M186 200l-1 2M194 193.5l1.6 .6" stroke="#FFF" stroke-width="1.5" stroke-linecap="round"/>' +
        '<path d="M189 191.5l1.5 -1M182.6 197l.4 -2M199.5 193.5l-1.4 .8" stroke="#7FD4FF" stroke-width="1.5" stroke-linecap="round"/>' + hk(186, 191, 3, 1.4, -30, .6);
    },
    /* 고양이 발바닥: 말랑 분홍 젤리 (2026-12-01 별 상점) */
    paw: function (c) {
      return '<ellipse cx="192" cy="204" rx="9.5" ry="8" fill="url(#@rPinkK)"/>' +
        '<ellipse cx="182.5" cy="194" rx="4" ry="4.8" fill="url(#@rPinkK)" transform="rotate(-20 182.5 194)"/><ellipse cx="188.5" cy="188.5" rx="4" ry="5" fill="url(#@rPinkK)"/>' +
        '<ellipse cx="195.5" cy="188.5" rx="4" ry="5" fill="url(#@rPinkK)"/><ellipse cx="201.5" cy="194" rx="4" ry="4.8" fill="url(#@rPinkK)" transform="rotate(20 201.5 194)"/>' +
        hk(188, 201, 3, 1.6, -20) + hk(187.5, 186.8, 1.4, 1, 0, .8) + hk(194.5, 186.8, 1.4, 1, 0, .8);
    },
    /* 초승달: 금빛 달 + 작은 별 (2026-12-01 별 상점) */
    moon: function (c) {
      return '<path d="M198 186A14 14 0 1 0 198 212A11 11 0 1 1 198 186Z" fill="url(#@gGold)" stroke="url(#@gGold)" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M202 194l1.3 2.7 2.9.4-2.1 2 .5 2.9-2.6-1.4-2.6 1.4.5-2.9-2.1-2 2.9-.4z" fill="#FFF6C4"/>' + hk(185.5, 193, 1.8, 4, 25, .75);
    },
    /* 무지개: 구름 둘에 걸린 무지개 (2026-12-01 별 상점) */
    rainbow: function (c) {
      return '<path d="M178 206A14 14 0 0 1 206 206" stroke="#FF7E6E" stroke-width="4" fill="none"/><path d="M182 206A10 10 0 0 1 202 206" stroke="#FFD36A" stroke-width="4" fill="none"/>' +
        '<path d="M186 206A6 6 0 0 1 198 206" stroke="#6FD4A8" stroke-width="4" fill="none"/>' +
        '<g fill="url(#@rWhiteK)"><circle cx="177" cy="207" r="5"/><circle cx="182" cy="208.5" r="4"/><circle cx="207" cy="207" r="5"/><circle cx="202" cy="208.5" r="4"/></g>' + hk(176, 205, 1.6, 1, 0, .9);
    },
    /* 마카롱: 라벤더 크림 (2026-12-01 별 상점) */
    macaron: function (c) {
      return '<ellipse cx="192" cy="193" rx="13" ry="6.5" fill="url(#@gLavK)"/><rect x="180" y="196" width="24" height="5" rx="2.5" fill="#FFF8F0"/>' +
        '<ellipse cx="192" cy="205" rx="13" ry="6.5" fill="url(#@gLavK)"/><path d="M180 197.5q2 2 4 0t4 0 4 0 4 0 4 0 4 0" stroke="#B9A3EE" stroke-width="1" fill="none"/>' + hk(186, 191, 4, 1.6, -8, .6);
    },
    /* 귤: 잎 달린 주황 귤 (2026-12-01 별 상점) */
    mikan: function (c) {
      return '<circle cx="192" cy="200" r="12.5" fill="url(#@rOrK)"/><path d="M192 188q-1 -4 -4 -5" stroke="#6B4A2E" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
        '<path d="M192 188C196 182 203 182 206 185C202 189 196 190 192 188Z" fill="url(#@gMint)"/><circle cx="192" cy="188.5" r="1.6" fill="#5E8A3A"/>' +
        '<g fill="#E06A0C" opacity=".35"><circle cx="198" cy="203" r=".8"/><circle cx="186" cy="205" r=".8"/><circle cx="195" cy="208" r=".8"/></g>' + hk(186.5, 194, 3, 1.8, -30, .6);
    }
  };
  var RING = '<circle cx="182" cy="164" r="7" fill="none" stroke="#9E98BC" stroke-width="4.4"/><circle cx="182" cy="164" r="7" fill="none" stroke="url(#@gSilver)" stroke-width="3.2"/>' +
    '<path d="M178.5 158.6a6 6 0 0 1 6 -0.6" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/>' +
    '<path d="M185 170Q191 172 191.5 183" stroke="#AFA9C9" stroke-width="3.4" stroke-linecap="round" fill="none"/>';
  /* 모자·안경이 몸에 떨어뜨리는 그림자 (몸 윤곽으로 잘라 냄) */
  /* 종류별로 나눔: 같은 id 가 다른 종류에 있어도(안경 heart · 키링 heart) 섞이지 않게 */
  var CAST = {
    hat: {
      cap: '<path d="' + CAP_DOME + '"/><path d="' + CAP_BRIM + '"/>',
      beanie: '<rect x="40" y="72" width="140" height="26" rx="13"/>',
      crown: '<rect x="57" y="70" width="106" height="18" rx="9"/>',
      headphone: '<rect x="10" y="100" width="28" height="52" rx="13"/><rect x="182" y="100" width="28" height="52" rx="13"/>',
      bucket: '<path d="' + BUCKET_BRIM + '"/>',
      beret: '<path d="' + BERET + '"' + BERET_T + '/>', beretstar: '<path d="' + BERET + '"' + BERET_T + '/>',
      ribbon: '<ellipse cx="110" cy="58" rx="12" ry="10"/>',
      bearear: '<path d="' + HBAND + '" fill="none" stroke-width="7"/>',
      catear: '<path d="' + HBAND + '" fill="none" stroke-width="7"/>',
      bunnyear: '<path d="' + HBAND + '" fill="none" stroke-width="7"/>'
    },
    glasses: {
      round: '<circle cx="83" cy="136" r="23" fill="none" stroke-width="6"/><circle cx="137" cy="136" r="23" fill="none" stroke-width="6"/>',
      sun: '<rect x="57" y="120" width="50" height="34" rx="15"/><rect x="113" y="120" width="50" height="34" rx="15"/>',
      square: '<rect x="59" y="119" width="46" height="35" rx="9" fill="none" stroke-width="6"/><rect x="115" y="119" width="46" height="35" rx="9" fill="none" stroke-width="6"/>',
      star: '<path d="' + STAR_GL + '" transform="rotate(-8 83 136)" fill="none" stroke-width="6"/><path d="' + STAR_GR + '" transform="rotate(8 137 136)" fill="none" stroke-width="6"/>',
      heart: '<path d="' + HEART_GL + '" transform="rotate(-6 83 137)" fill="none" stroke-width="5"/><path d="' + HEART_GR + '" transform="rotate(6 137 137)" fill="none" stroke-width="5"/>',
      monocle: '<circle cx="137" cy="136" r="22" fill="none" stroke-width="6"/>',
      goggle: '<path d="' + GOG + '"/>',
      threed: '<rect x="56" y="119" width="50" height="34" rx="5"/><rect x="114" y="119" width="50" height="34" rx="5"/>',
      cateye: '<path d="' + CATL + '" fill="none" stroke-width="5"/><path d="' + CATL + '"' + MIRROR + ' fill="none" stroke-width="5"/>'
    }
  };
  function cast(c, kind, k) {
    var t = CAST[kind];
    if (!t || !Object.prototype.hasOwnProperty.call(t, k) || c.q === 'lo') return '';
    return '<g clip-path="url(#$cpBody)"><g transform="translate(1 7)"' + (c.q === 'hi' ? ' filter="url(#@fBlur)" opacity=".26"' : ' opacity=".14"') + ' fill="#2B1F6B" stroke="#2B1F6B" stroke-width="0">' + t[k] + '</g></g>';
  }

  /* ════ 2-b. 소지품(hand) — 2026-11-30 ════
   * 그림 좌표: 손이 쥐는 자리가 (0,0), 물건은 위(-y)로 뻗음. handLayer()가 표정별 손 위치로 옮기고, 그 위에 팔을 한 번 더 그려 「쥔」 모양을 만든다. */
  var HAND = {
    /* 연필: 노란 몸 + 나무 깎은 끝 + 은색 물림쇠 + 분홍 지우개 */
    pencil: function (c) {
      return '<path d="M-6 -29L0 -49L6 -29Z" fill="url(#@gKhaki)" stroke="url(#@gKhaki)" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M-2 -43.5L0 -49.5L2 -43.5Z" fill="#3A3350" stroke="#3A3350" stroke-width="2" stroke-linejoin="round"/>' +
        '<rect x="-7.5" y="-30" width="15" height="47" rx="2.2" fill="url(#@gGold)"' + fl(c, 'S') + '/>' +
        '<path d="M-2.6 -28V16M2.8 -28V16" stroke="#D98F00" stroke-opacity=".4" stroke-width="1.2" fill="none"/>' +
        '<path d="M-7.5 20V24Q-7.5 32.5 0 32.5Q7.5 32.5 7.5 24V20Z" fill="url(#@gPink)"' + fl(c, 'S') + '/>' +
        '<rect x="-8" y="15" width="16" height="8" rx="1.6" fill="url(#@gSilver)" stroke="#8C86AB" stroke-width=".7"/>' +
        '<path d="M-8 17.8H8M-8 20.4H8" stroke="#8C86AB" stroke-opacity=".7" stroke-width=".8"/>' +
        hl(-4.6, -8, 1.5, 15, 0, 0.75);
    },
    /* 책: 덮은 파란 양장본 + 금박 이름판(글자 없음) + 책갈피 끈 */
    book: function (c) {
      return ol('<rect x="-17" y="-25" width="35" height="48.5" rx="3.5"/>') +
        '<path d="M3 20V32L6.5 29L10 32V20Z" fill="url(#@gCoral)"/>' +
        '<rect x="-13.5" y="-22" width="31.5" height="45.5" rx="2.5" fill="url(#@gCream)" stroke="#CFC6E6" stroke-width=".8"/>' +
        '<path d="M15.6 -18V20M13 21.2H-10" stroke="#BDB4DA" stroke-opacity=".8" stroke-width=".8" fill="none"/>' +
        '<rect x="-17" y="-25" width="31.5" height="45.5" rx="3.5" fill="url(#@gBlue)"' + fl(c, 'S') + '/>' +
        '<path d="M-17 -21.5Q-17 -25 -13.5 -25H-10V20.5H-13.5Q-17 20.5 -17 17Z" fill="url(#@gBlueD)"/>' +
        '<path d="M-10 -25V20.5" stroke="#232CA0" stroke-opacity=".45" stroke-width="1"/>' +
        '<rect x="-5.5" y="-18" width="16" height="11" rx="2.5" fill="url(#@gGold)"/>' +
        '<path d="M-5.5 9H10.5M-5.5 13.5H4" stroke="#FFE38A" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>' +
        hl(2, -22, 8, 1.5, 0, 0.5) + dot(-13.5, -20.5, 1.3, 0.8);
    },
    /* 트로피(희귀): 금속 금 컵 + 손잡이 + 나무 받침 + 반짝이 */
    trophy: function (c) {
      return '<rect x="-12" y="2" width="24" height="9.5" rx="3" fill="url(#@gBearD)"' + fl(c, 'S') + '/>' +
        '<rect x="-5.5" y="4.6" width="11" height="4" rx="1.6" fill="url(#@gGold)"/>' +
        '<path d="M-3.6 -15H3.6L5.6 3H-5.6Z" fill="url(#@gGoldD)"/><ellipse cx="0" cy="-8.5" rx="6.2" ry="3" fill="url(#@gMetal)"/>' +
        '<g fill="none" stroke-linecap="round"><path d="M-14 -39C-25.5 -39 -25 -22.5 -10.5 -21.5M14 -39C25.5 -39 25 -22.5 10.5 -21.5" stroke="#A86A00" stroke-opacity=".7" stroke-width="' + sw(c, 6.2) + '"/>' +
        '<path d="M-14 -39C-25.5 -39 -25 -22.5 -10.5 -21.5M14 -39C25.5 -39 25 -22.5 10.5 -21.5" stroke="url(#@gMetal)" stroke-width="' + sw(c, 4) + '"/></g>' +
        '<path d="M-15.5 -45H15.5C15.5 -25 9.5 -14.5 0 -14.5C-9.5 -14.5 -15.5 -25 -15.5 -45Z" fill="url(#@gMetal)"' + fl(c, 'S') + '/>' +
        '<ellipse cx="0" cy="-45" rx="15.5" ry="3.6" fill="#FFF3B8" stroke="#D99400" stroke-width=".8"/><ellipse cx="0" cy="-44.6" rx="12" ry="2.1" fill="#C98600" opacity=".65"/>' +
        '<path d="' + starPath(0.5, -31, 6.4, 3) + '" fill="#FFF8D2" opacity=".9"/>' +
        hl(-9, -33, 2.2, 8, 8, 0.75) + dot(-10.5, -40, 1.3, 0.95) +
        glint(c, 18, -52, 6.5) + glint(c, -21, -11, 3.6);
    },
    /* 풍선: 빨간 풍선이 끈에 달려 손 위로 뜸. pose 마다 끈 길이·기울기가 다름(머리 옆, viewBox 안) */
    balloon: function (c, pose, lim) {
      var q = BALLOON[pose] || BALLOON.base, x = q[0], y = -(lim ? Math.min(q[1], lim) : q[1]);
      return '<path d="M0 0Q' + fx(x * 0.2 + 5) + ' ' + fx(y * 0.45) + ' ' + x + ' ' + fx(y + 23) + '" stroke="#8F89B0" stroke-width="' + sw(c, 1.7) + '" stroke-linecap="round" fill="none"/>' +
        '<path d="M' + fx(x - 3.6) + ' ' + fx(y + 24.5) + 'L' + x + ' ' + fx(y + 18.5) + 'L' + fx(x + 3.6) + ' ' + fx(y + 24.5) + 'Z" fill="#C21E3E" stroke="#C21E3E" stroke-width="1.4" stroke-linejoin="round"/>' +
        '<ellipse cx="' + x + '" cy="' + y + '" rx="17" ry="20.5" fill="url(#@gBalloon)"' + fl(c, 'S') + '/>' +
        '<path d="M' + fx(x + 8) + ' ' + fx(y + 12) + 'Q' + fx(x + 13) + ' ' + fx(y + 5) + ' ' + fx(x + 13) + ' ' + fx(y - 3) + '" stroke="#fff" stroke-opacity=".3" stroke-width="2" stroke-linecap="round" fill="none"/>' +
        hl(x - 6.5, y - 8.5, 3.6, 7, 28, 0.9) + dot(x - 10, y + 2, 1.4, 0.8);
    },
    /* 아이스크림: 와플 콘 + 3단 소프트크림(딸기우유 빛) */
    icecream: function (c) {
      return '<path d="M-11.5 -7L0 26L11.5 -7Z" fill="url(#@gCone)" stroke="#A8641A" stroke-opacity=".55" stroke-width="1" stroke-linejoin="round"' + fl(c, 'S') + '/>' +
        '<path d="M-7 -3L3 15.5M-1 -5L7 4.5M7 -3L-3 15.5M1 -5L-7 4.5" stroke="#A8641A" stroke-opacity=".4" stroke-width="1" stroke-linecap="round" fill="none"/>' +
        '<g fill="url(#@gSoft)" stroke="#E98BB0" stroke-opacity=".6" stroke-width=".9"' + fl(c, 'S') + '>' +
        '<path d="M-4.6 -38C-4.2 -46 2 -50 5.4 -47.6C2.4 -45.6 4.6 -41 4.6 -38Z" stroke-linejoin="round"/>' +
        '<ellipse cx="0" cy="-35" rx="8" ry="6.2"/><ellipse cx="0.4" cy="-25.5" rx="11.5" ry="7.4"/><ellipse cx="0" cy="-14.5" rx="15" ry="8.6"/></g>' +
        '<path d="M-12 -12.5Q0 -6.5 12.5 -13M-8.5 -23.5Q0 -18.5 9.5 -24M-5.5 -33Q0 -29.8 6 -33.4" stroke="#E57AA6" stroke-opacity=".4" stroke-width="1.3" stroke-linecap="round" fill="none"/>' +
        '<rect x="-13" y="-10" width="26" height="6.4" rx="3.2" fill="url(#@gCone)" stroke="#A8641A" stroke-opacity=".5" stroke-width=".9"/>' +
        hl(-6.5, -18.5, 4.4, 2, -18, 0.95) + hl(-4.5, -29, 3, 1.5, -18, 0.9) + dot(-0.5, -44, 1.2, 0.9);
    },
    /* 버블티: 밀크티 컵 + 뚜껑 + 굵은 빨대 + 타피오카 펄 */
    bubbletea: function (c) {
      var pearls = [[-6.2, 15.2], [-0.4, 16.6], [5.6, 15.2], [-3.4, 10.4], [2.6, 10.8], [7.4, 9.6], [-8, 9.4]], s = '', i;
      for (i = 0; i < pearls.length; i++) s += '<circle cx="' + pearls[i][0] + '" cy="' + pearls[i][1] + '" r="2.7" fill="#3B2418"/><circle cx="' + fx(pearls[i][0] - 0.8) + '" cy="' + fx(pearls[i][1] - 0.9) + '" r=".8" fill="#fff" opacity=".7"/>';
      return '<path d="M3.5 -24L9.5 -51" stroke="#B5205C" stroke-width="' + sw(c, 5.6) + '" stroke-linecap="round" fill="none"/>' +
        '<path d="M3.5 -24L9.5 -51" stroke="url(#@gPink)" stroke-width="' + sw(c, 3.8) + '" stroke-linecap="round" fill="none"/>' +
        '<path d="M-13.5 -24H13.5L10.6 18Q10.2 22.5 6.5 22.5H-6.5Q-10.2 22.5 -10.6 18Z" fill="url(#@gTea)" stroke="#A8744A" stroke-opacity=".55" stroke-width="1"' + fl(c, 'S') + '/>' +
        '<path d="M-13.5 -24H13.5L12.8 -14.5Q0 -10.5 -12.8 -14.5Z" fill="#FFF8EC" opacity=".8"/>' + s +
        '<rect x="-15.5" y="-28.5" width="31" height="6.8" rx="3.2" fill="url(#@gCream)" stroke="#BDB4DA" stroke-width=".9"/>' +
        hl(-8, -3, 1.7, 12, 3, 0.65) + dot(-11, -25.4, 1.1, 0.9);
    },
    /* 여권: 남색 작은 수첩 + 금색 지구본 표시(실제 문장·글자 없음) */
    passport: function (c) {
      return ol('<rect x="-15.5" y="-22" width="31" height="43" rx="3.5"/>') +
        '<rect x="-13" y="-20" width="28.5" height="41" rx="2.5" fill="url(#@gCream)" stroke="#CFC6E6" stroke-width=".8"/>' +
        '<rect x="-15.5" y="-22" width="28.5" height="41" rx="3.5" fill="url(#@gNavy)"' + fl(c, 'S') + '/>' +
        '<path d="M-12 -21.5V18.5" stroke="#0B1242" stroke-opacity=".4" stroke-width="1.4"/>' +
        '<g fill="none" stroke="url(#@gGold)" stroke-width="' + sw(c, 1.6) + '" stroke-linecap="round"><circle cx="-0.8" cy="-6" r="7.8"/><ellipse cx="-0.8" cy="-6" rx="3.3" ry="7.8"/>' +
        '<path d="M-8.6 -6H7M-7.2 -10.2Q-0.8 -8.2 5.6 -10.2M-7.2 -1.8Q-0.8 -3.8 5.6 -1.8"/></g>' +
        '<rect x="-6.6" y="8" width="11.6" height="2.8" rx="1.4" fill="url(#@gGold)" opacity=".9"/>' +
        hl(-6, -18.6, 6, 1.4, 0, 0.45) + dot(-12.6, -18.4, 1.1, 0.7);
    },
    /* 응원봉: 손잡이 + 빛나는 둥근 머리 안의 별 */
    lightstick: function (c) {
      return '<circle cx="0" cy="-28" r="25" fill="url(#@gGlow)"/>' +
        '<rect x="-5.2" y="-10" width="10.4" height="38" rx="5.2" fill="url(#@gCream)" stroke="#BDB4DA" stroke-width=".9"' + fl(c, 'S') + '/>' +
        '<rect x="-5.2" y="2" width="10.4" height="5.4" fill="url(#@gPink)"/><circle cx="0" cy="14" r="1.8" fill="#B9B3D6"/>' +
        '<rect x="-8.4" y="-14" width="16.8" height="6.6" rx="3.3" fill="url(#@gPinkD)"/>' +
        '<circle cx="0" cy="-28" r="16.5" fill="#FFFBE2" fill-opacity=".62" stroke="#FFFFFF" stroke-opacity=".9" stroke-width="1.5"/>' +
        '<path d="' + starPath(0, -27.4, 10.6, 5) + '" fill="url(#@gGold)" stroke="url(#@gGold)" stroke-width="2.6" stroke-linejoin="round"' + fl(c, 'S') + '/>' +
        '<path d="M-11.4 -33.6A13 13 0 0 1 -3.6 -40.8" stroke="#fff" stroke-width="2.2" stroke-linecap="round" fill="none" opacity=".95"/>' +
        dot(9.5, -20, 1.4, 0.8) + dot(-2.6, -30.6, 1.5, 0.9);
    },
    /* 우산: 하늘색 물방울 우산 (2026-12-01 별 상점) */
    umbrella: function (c) {
      return '<path d="M0 -40V20Q0 27 -6 27Q-11 27 -11 22" stroke="url(#@gGrayK)" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M-30 -36C-30 -54 -16 -64 0 -64C16 -64 30 -54 30 -36Q22 -41 15 -36Q8 -41 0 -36Q-8 -41 -15 -36Q-22 -41 -30 -36Z" fill="url(#@gBlueK)"/>' +
        '<path d="M0 -64C-7 -58 -14 -46 -15 -36M0 -64C7 -58 14 -46 15 -36" stroke="#fff" stroke-width="1" opacity=".5" fill="none"/>' +
        '<g fill="#fff" opacity=".85"><circle cx="-20" cy="-46" r="2"/><circle cx="-6" cy="-54" r="1.6"/><circle cx="9" cy="-48" r="2"/><circle cx="20" cy="-42" r="1.4"/></g>' +
        '<circle cx="0" cy="-65" r="2.4" fill="url(#@gGrayK)"/>' + hk(-17, -54, 6, 2.4, -30, .55);
    },
    /* 꽃다발: 분홍·노랑 꽃 + 리본 (2026-12-01 별 상점) */
    bouquet: function (c) {
      function flw(x, y, c) { return '<g transform="translate(' + x + ' ' + y + ')" fill="' + c + '"><circle cy="-5" r="4.4"/><circle cx="4.8" cy="-1.5" r="4.4"/><circle cx="3" cy="4" r="4.4"/><circle cx="-3" cy="4" r="4.4"/><circle cx="-4.8" cy="-1.5" r="4.4"/><circle r="3" fill="#FFC93D"/></g>'; }
      return '<path d="M-14 -20L0 18L14 -20Z" fill="url(#@gMint)"/>' +
        '<ellipse cx="-14" cy="-26" rx="5" ry="9" fill="#6FC283" transform="rotate(-35 -14 -26)"/><ellipse cx="15" cy="-28" rx="5" ry="9" fill="#6FC283" transform="rotate(35 15 -28)"/>' +
        flw(-8, -32, 'url(#@rPinkK)') + flw(8, -34, '#FFFFFF') + flw(0, -46, 'url(#@rPinkK)') + flw(-12, -48, '#FFE38A') + flw(12, -48, '#FFB3CC') +
        '<path d="M-9 -8L0 18L9 -8Z" fill="url(#@gCream)"/><path d="M-6 0q6 4 12 0l-2 6q-4 -2 -8 0z" fill="url(#@gPink)"/>' +
        '<path d="M0 3l-7 9M0 3l7 9" stroke="#F45C92" stroke-width="2" stroke-linecap="round"/>' + hk(-5, -12, 2, 6, 20, .45);
    },
    /* 카메라: 민트 필름 카메라 (2026-12-01 별 상점) */
    camera: function (c) {
      return '<rect x="-24" y="-30" width="48" height="32" rx="7" fill="url(#@gMint)"/><rect x="-24" y="-20" width="48" height="13" fill="#2A8F6A" opacity=".25"/>' +
        '<rect x="-16" y="-36" width="12" height="7" rx="2" fill="url(#@gGrayK)"/><rect x="12" y="-34" width="8" height="5" rx="1.5" fill="#FFE38A"/>' +
        '<circle cx="2" cy="-14" r="11.5" fill="url(#@gGrayK)"/><circle cx="2" cy="-14" r="7.5" fill="url(#@rLensK)"/><circle cx="2" cy="-14" r="3.6" fill="#3E3A58"/>' +
        hk(-1, -17.5, 2.2, 1.4, -30, .9) + hk(-14, -26, 7, 1.6, 0, .5) + '<rect x="-4" y="0" width="8" height="18" rx="3" fill="url(#@gGrayK)"/>';
    },
    /* 지구본: 받침 달린 지구본 (2026-12-01 별 상점) */
    globe: function (c) {
      return '<path d="M-14 16H14L10 22H-10Z" fill="url(#@gWoodK)"/><rect x="-2" y="6" width="4" height="11" fill="url(#@gGold)"/>' +
        '<path d="M-22 -26A24 24 0 0 0 4 4" stroke="url(#@gGold)" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<circle cx="-2" cy="-20" r="19" fill="url(#@rGlobeK)"/>' +
        '<path d="M-14 -30C-9 -34 -3 -30 -6 -24C-9 -20 -15 -22 -14 -30ZM2 -34C8 -36 14 -30 12 -24C10 -20 4 -24 6 -18C8 -12 2 -6 -2 -10C-4 -14 0 -18 -2 -22C-4 -28 -2 -32 2 -34ZM-16 -14C-12 -16 -8 -12 -10 -8C-12 -4 -16 -8 -16 -14Z" fill="#8EDB86"/>' +
        hk(-10, -30, 5, 3, -30, .7);
    },
    /* 부채: 여름 축제 둥근 부채 (2026-12-01 별 상점) */
    uchiwa: function (c) {
      return '<rect x="-2.5" y="-14" width="5" height="34" rx="2.5" fill="url(#@gWoodK)"/>' +
        '<circle cx="0" cy="-34" r="21" fill="url(#@gCream)" stroke="#E7C39A" stroke-width="1.5"/>' +
        '<path d="M-21 -34H21M0 -55V-13M-15 -49L15 -19M15 -49L-15 -19" stroke="#E7C39A" stroke-width=".8" opacity=".7"/>' +
        '<circle cx="-6" cy="-38" r="7" fill="url(#@rRedK)" opacity=".9"/><path d="M4 -28q6 -6 12 0q-6 6 -12 0z" fill="#6FB8F2"/><path d="M-12 -24q4 -4 8 0q-4 4 -8 0z" fill="#6FB8F2" opacity=".8"/>' +
        hk(-12, -46, 6, 2.4, -40, .6);
    },
    /* 돋보기: 금테 돋보기 (2026-12-01 별 상점) */
    magnifier: function (c) {
      return '<rect x="-3.5" y="-12" width="7" height="34" rx="3.5" fill="url(#@gBrownK)" transform="rotate(-18)"/>' +
        '<circle cx="6" cy="-32" r="17" fill="url(#@rLensK)" opacity=".85"/><circle cx="6" cy="-32" r="17" fill="none" stroke="url(#@gGold)" stroke-width="4.5"/>' +
        hk(0, -38, 5, 2.4, -40, .9) + '<path d="M14 -24a10 10 0 0 0 4 -10" stroke="#fff" stroke-width="1.6" opacity=".6" fill="none" stroke-linecap="round"/>';
    },
    /* 단어 카드: 고리에 꿴 암기 카드 (2026-12-01 별 상점) */
    wordcard: function (c) {
      return '<rect x="-15" y="-34" width="30" height="20" rx="3" fill="#FFE38A" transform="rotate(14 0 -24)"/><rect x="-15" y="-36" width="30" height="20" rx="3" fill="#B9E6FF" transform="rotate(7 0 -26)"/>' +
        '<rect x="-15" y="-38" width="30" height="20" rx="3" fill="url(#@gCream)" stroke="#D8D0EC" stroke-width=".8"/>' +
        '<path d="M-6 -29h14M-6 -24h9" stroke="#8E87B8" stroke-width="1.8" stroke-linecap="round"/>' +
        '<circle cx="-10" cy="-34" r="4.2" fill="none" stroke="url(#@gSilver)" stroke-width="2"/>' +
        '<rect x="-3" y="-17" width="6" height="34" rx="3" fill="url(#@gPink)"/>' + hk(-8, -36, 5, 1.2, 0, .6);
    },
    /* 텀블러: 라벤더 텀블러 · 빨대 (2026-12-01 별 상점) */
    tumbler: function (c) {
      return '<path d="M8 -46L12 -64" stroke="#FF9DB8" stroke-width="3" stroke-linecap="round"/>' +
        '<rect x="-14" y="-48" width="28" height="8" rx="3" fill="url(#@gCream)"/>' +
        '<path d="M-13 -40H13L10 20Q10 24 6 24H-6Q-10 24 -10 20Z" fill="url(#@gLavK)"/>' +
        '<path d="M-12 -18H12L11.2 -6H-11.2Z" fill="#FFF8F0" opacity=".85"/><path d="M-5 -12a3 3 0 0 1 6 0a3 3 0 0 1 6 0q0 4 -6 7q-6 -3 -6 -7z" fill="#FF9DB8" transform="translate(-1 -1) scale(.7)"/>' +
        hk(-7, -24, 2, 12, 0, .45);
    }
  };
  /* [기본 기울기°, 배율, 아이콘 기울기°, 손 위치 보정 x] */
  var HANDP = { pencil: [-24, 1.25, -32, 0], book: [-10, 1.3, 0, -4], trophy: [-4, 1.12, 0, 0], balloon: [0, 1.25, 0, 0], icecream: [-12, 1.3, 0, -1], bubbletea: [-8, 1.3, 0, -2], passport: [-10, 1.35, 0, -3], lightstick: [-18, 1.25, 0, 3],
    umbrella: [-14, 1.05, 0, 0], bouquet: [-10, 1.2, 0, -2], camera: [-6, 1.15, 0, -2], globe: [-6, 1.1, 0, 0], uchiwa: [-14, 1.15, 0, 0], magnifier: [-12, 1.15, 0, 0], wordcard: [-10, 1.2, 0, -2], tumbler: [-8, 1.2, 0, -2] };
  /* 표정별 손 위치 [x, y, 기울기°] — figure()의 왼팔 타원과 맞춤 */
  var HANDA = { base: [28, 160, 0], happy: [19, 98, 8], wow: [16, 124, 4] };
  /* 풍선 [옆으로 비낌, 끈+풍선 높이] — 머리 옆에 뜨도록 표정마다 다름 */
  var BALLOON = { base: [-8, 80], happy: [2, 53], wow: [4, 72], icon: [-4, 58] };
  /* 물건 윤곽의 왼쪽·위쪽 꼭짓점(손 기준 좌표). viewBox 밖으로 나가지 않게 손 위치를 밀 때 씀 */
  var HEXT = {
    pencil: [[-8, -30], [0, -50], [-8, 32]], book: [[-17, -25], [-17, 21], [10, 32]], trophy: [[-25.5, -40], [-25.5, -22], [-25, -11], [-16, -46], [-12, 12]],
    icecream: [[-15, -14.5], [-11.5, -25], [-13, -8], [0, 26], [-5, -48]], bubbletea: [[-15.5, -28.5], [-15.5, -22], [-10.6, 22], [9.5, -53]],
    passport: [[-15.5, -22], [-15.5, 19]], lightstick: [[-16.5, -28], [-12, -40], [-12, -16], [-5.2, 28]],
    umbrella: [[-30, -36], [-16, -62], [-11, 25]], bouquet: [[-18, -48], [-19, -26], [-14, -20]], camera: [[-24, -30], [-24, 2], [-16, -36]], globe: [[-21, -26], [-14, 16], [-16, -34]], uchiwa: [[-21, -34], [-15, -49]], magnifier: [[-11, -32], [-6, -46], [-8, 20]], wordcard: [[-17, -38], [-15, -18]], tumbler: [[-14, -48], [-13, -40], [-10, 24]]
  };
  function handLayer(st, c, expr, F) {
    var id = st.hand, p = HANDP[id], base = expr !== 'happy' && expr !== 'wow', pose = base ? 'base' : expr, a = HANDA[pose];
    var rot = base ? p[0] : id === 'balloon' ? 0 : fx(a[2] + p[0] * 0.25), sc = fx(p[1] * (c.q === 'lo' ? 1.16 : c.q === 'mid' ? 1.06 : 1));
    var ax = a[0] + (base ? p[3] : 0), ay = a[1], lim = fx((ay - 7) / sc - 20.5), e = HEXT[id], i, q;
    if (id === 'balloon') { q = BALLOON[pose]; i = -Math.min(q[1], lim); e = [[q[0] - 17, i], [q[0] - 12, i - 15], [q[0] - 12, i + 15]]; }
    /* 왼쪽 끝이 viewBox(그림자 없는 판 기준 x=-2) 밖이면 그만큼 몸 쪽으로 */
    var r = rot * Math.PI / 180, minX = 1e9;
    for (i = 0; i < e.length; i++) minX = Math.min(minX, ax + sc * (e[i][0] * Math.cos(r) - e[i][1] * Math.sin(r)));
    if (minX < -1.5) ax = fx(ax - 1.5 - minX);
    /* 물건 위에 팔을 다시 그림: 기본은 앞팔 그대로, 든 팔(happy·wow)은 몸 뒤에 있으므로 몸 밖 부분만 */
    var arm = base ? '<g' + F + '><ellipse cx="37" cy="154" rx="11.5" ry="14.5" transform="rotate(18 37 154)"/></g>' + hl(31, 145, 4, 2.4, -30, 0.7) :
      '<g clip-path="url(#$cpOut)"><ellipse ' + (expr === 'happy' ? 'cx="22" cy="108" rx="12" ry="19" transform="rotate(-40 22 108)"' : 'cx="18" cy="128" rx="12" ry="18" transform="rotate(-62 18 128)"') + F + '/></g>';
    return '<g class="hm-l-hand"><g transform="translate(' + ax + ' ' + ay + ') rotate(' + rot + ') scale(' + sc + ')"><g class="hm-p-hand">' + HAND[id](c, pose, lim) + '</g></g>' + arm + '</g>';
  }

  /* ════ 2-c. 배경(bg) — 2026-11-30 ════
   * 그림 좌표: 가로 w(넓은 판 400 · 정사각 판 240) × 세로 240. 땅은 y≈176 아래, 가운데 아래(캐릭터 자리)는 비움.
   * 옆 장식은 왼쪽 가장자리(x=0)·오른쪽 가장자리(x=0 이 오른쪽 끝, 음수로 그림) 기준 그룹 → 정사각 판에서는 k 배로 줄여 모서리에 붙임.
   * 그라데이션은 그림마다 「$」(캐릭터별 id)로 넣어 공용 defs 없이도 혼자 그려진다. */
  function sstop(s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>'; }
  function lg(id, list, xy) { return '<linearGradient id="$' + id + '" ' + (xy || 'x1="0" y1="0" x2="0" y2="1"') + '>' + list.map(sstop).join('') + '</linearGradient>'; }
  function rg(id, list, at) { return '<radialGradient id="$' + id + '" ' + (at || 'cx=".35" cy=".28" r=".8"') + '>' + list.map(sstop).join('') + '</radialGradient>'; }
  function fd(id, col, op) { return rg(id, [[0, col, op], [1, col, 0]], 'cx=".5" cy=".5" r=".5"'); }
  function U(id) { return 'url(#$' + id + ')'; }
  function R(x, y, w, h, rx, fill, ex) { return '<rect x="' + fx(x) + '" y="' + fx(y) + '" width="' + fx(w) + '" height="' + fx(h) + '"' + (rx ? ' rx="' + rx + '"' : '') + ' fill="' + fill + '"' + (ex || '') + '/>'; }
  function C(x, y, r, fill, ex) { return '<circle cx="' + fx(x) + '" cy="' + fx(y) + '" r="' + r + '" fill="' + fill + '"' + (ex || '') + '/>'; }
  function E(x, y, rx, ry, fill, ex) { return '<ellipse cx="' + fx(x) + '" cy="' + fx(y) + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (ex || '') + '/>'; }
  function Pa(d, fill, ex) { return '<path d="' + d + '" fill="' + fill + '"' + (ex || '') + '/>'; }
  function LN(d, col, wd, op) { return '<path d="' + d + '" fill="none" stroke="' + col + '" stroke-width="' + wd + '" stroke-linecap="round" stroke-linejoin="round"' + (op != null ? ' stroke-opacity="' + op + '"' : '') + '/>'; }
  function sL(k, oy, s) { return '<g transform="translate(0 ' + oy + ') scale(' + k + ') translate(0 ' + (-oy) + ')">' + s + '</g>'; }
  function sR(w, k, oy, s) { return '<g transform="translate(' + w + ' ' + oy + ') scale(' + k + ') translate(0 ' + (-oy) + ')">' + s + '</g>'; }
  function spark(x, y, s, fill, stroke) {
    var k = s * 0.2;
    return '<path d="M' + x + ' ' + fx(y - s) + 'Q' + fx(x + k) + ' ' + fx(y - k) + ' ' + fx(x + s) + ' ' + y + 'Q' + fx(x + k) + ' ' + fx(y + k) + ' ' + x + ' ' + fx(y + s) +
      'Q' + fx(x - k) + ' ' + fx(y + k) + ' ' + fx(x - s) + ' ' + y + 'Q' + fx(x - k) + ' ' + fx(y - k) + ' ' + x + ' ' + fx(y - s) + 'Z" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width=".8" stroke-linejoin="round"' : '') + '/>';
  }
  /* 점토 구름: 동그라미 덩이 + 아래 그늘. $cl = 구름 좌표 기준 방사 그라데이션 */
  var CLOUD_G = '<radialGradient id="$cl" gradientUnits="userSpaceOnUse" cx="-14" cy="-18" r="66"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#F4F9FF"/><stop offset="1" stop-color="#C6DBF6"/></radialGradient>';
  function cloud(x, y, s) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + E(2, 21.5, 40, 4.5, '#6E9BD3', ' opacity=".2"') +
      '<g fill="url(#$cl)"><circle cx="-26" cy="4" r="15"/><circle cx="-7" cy="-8" r="20"/><circle cx="15" cy="-3" r="17"/><circle cx="32" cy="7" r="12"/><rect x="-41" y="3" width="85" height="17" rx="8.5"/></g>' +
      E(-13, -17, 9, 4, '#fff', ' opacity=".85" transform="rotate(-20 -13 -17)"') + '</g>';
  }
  function flower(x, y, col) {
    return '<g transform="translate(' + x + ' ' + y + ')" fill="' + (col || '#FFFFFF') + '"><circle cx="0" cy="-3" r="2.3"/><circle cx="2.9" cy="-0.9" r="2.3"/><circle cx="1.8" cy="2.4" r="2.3"/><circle cx="-1.8" cy="2.4" r="2.3"/><circle cx="-2.9" cy="-0.9" r="2.3"/><circle r="1.7" fill="#FFC93D"/></g>';
  }
  function puffs(list, fill) {
    var s = '', i;
    for (i = 0; i < list.length; i++) s += C(list[i][0], list[i][1], list[i][2], fill);
    return s;
  }
  /* 초승달: 큰 원(R)에서 (dx,dy)만큼 비낀 작은 원(r)을 파냄 */
  function crescent(cx, cy, R0, r, dx, dy) {
    var d = Math.sqrt(dx * dx + dy * dy), a = (R0 * R0 - r * r + d * d) / (2 * d), h = Math.sqrt(R0 * R0 - a * a);
    var px = cx + a * dx / d, py = cy + a * dy / d, nx = -dy / d * h, ny = dx / d * h;
    return 'M' + fx(px + nx) + ' ' + fx(py + ny) + 'A' + R0 + ' ' + R0 + ' 0 1 1 ' + fx(px - nx) + ' ' + fx(py - ny) + 'A' + r + ' ' + r + ' 0 ' + (a > d ? 1 : 0) + ' 0 ' + fx(px + nx) + ' ' + fx(py + ny) + 'Z';
  }
  /* 도리이: 기둥 2 + 가로대 2(카사기·누키). x1·x2 = 기둥 가운데, top = 지붕대 끝 높이, gnd = 땅, t = 기둥 굵기 */
  function torii(x1, x2, top, gnd, t) {
    var sp = x2 - x1, ex = Math.min(sp * 0.27, 26), xa = x1 - ex, xb = x2 + ex, xm = (x1 + x2) / 2, bh = t * 0.95;
    var ny = top + bh * 2.2 + (gnd - top) * 0.1, nh = t * 0.8, s = '', i, x;
    for (i = 0; i < 2; i++) {
      x = i ? x2 : x1;
      s += Pa('M' + fx(x - t / 2 - 2) + ' ' + gnd + 'L' + fx(x - t / 2 + 0.5) + ' ' + fx(top + bh) + 'H' + fx(x + t / 2 - 0.5) + 'L' + fx(x + t / 2 + 2) + ' ' + gnd + 'Z', U('tp')) +
        R(x - t / 2 - 3.5, gnd - t * 0.5, t + 7, t * 0.62, 3, '#4A3B4E') +
        LN('M' + fx(x - t / 2 + 3) + ' ' + fx(ny + nh + 5) + 'V' + fx(gnd - t * 0.9), '#fff', fx(t * 0.17), 0.38);
    }
    s += R(xm - t * 0.38, top + bh * 1.7, t * 0.76, ny - top - bh * 1.7 + 1, 0, U('tb')) +
      R(x1 - ex * 0.55, ny, sp + ex * 1.1, nh, fx(nh * 0.22), U('tb')) + LN('M' + fx(x1 - ex * 0.4) + ' ' + fx(ny + 2.2) + 'H' + fx(x2 + ex * 0.4), '#fff', 1.6, 0.35) +
      Pa('M' + fx(xa + 5) + ' ' + fx(top + bh * 0.9) + 'Q' + xm + ' ' + fx(top + bh * 1.55) + ' ' + fx(xb - 5) + ' ' + fx(top + bh * 0.9) + 'L' + fx(xb - 7) + ' ' + fx(top + bh * 1.95) + 'Q' + xm + ' ' + fx(top + bh * 2.5) + ' ' + fx(xa + 7) + ' ' + fx(top + bh * 1.95) + 'Z', U('tb')) +
      Pa('M' + fx(xa - 2) + ' ' + top + 'Q' + xm + ' ' + fx(top + bh * 0.75) + ' ' + fx(xb + 2) + ' ' + top + 'L' + fx(xb) + ' ' + fx(top + bh) + 'Q' + xm + ' ' + fx(top + bh * 1.7) + ' ' + fx(xa) + ' ' + fx(top + bh) + 'Z', '#40304A') +
      LN('M' + fx(xa + 6) + ' ' + fx(top + 3.4) + 'Q' + xm + ' ' + fx(top + bh * 0.75 + 3) + ' ' + fx(xm + sp * 0.2) + ' ' + fx(top + bh * 0.62 + 3), '#fff', 1.8, 0.3);
    return s;
  }
  /* 창문 불 켜진 건물 */
  function bld(x, top, bw, base, fill, seed) {
    var s = '<rect x="' + x + '" y="' + top + '" width="' + bw + '" height="' + (base - top + 4) + '" rx="2.5" fill="' + fill + '"/>', cols = Math.floor((bw - 5) / 6), rows = Math.floor((base - top - 8) / 8), r, q, on;
    for (r = 0; r < rows; r++) for (q = 0; q < cols; q++) {
      on = (q * 7 + r * 13 + seed * 5) % 5;
      if (on < 2) s += '<rect x="' + fx(x + (bw - cols * 6 + 3) / 2 + q * 6) + '" y="' + (top + 6 + r * 8) + '" width="3" height="4.2" rx=".6" fill="' + (on ? '#FFE28A' : '#FFBE78') + '" opacity=".92"/>';
    }
    return s;
  }
  var PETAL = 'M0 -5C3.2 -4 4 1.5 0 5C-4 1.5 -3.2 -4 0 -5Z';
  var TOWER = 'M-1.6 -150H1.6L3 -128L6 -96H8.5V-88H7L13 -52H16.5V-42H15C17 -22 26 -8 35 0H23C18 -11 10 -19 0 -19C-10 -19 -18 -11 -23 0H-35C-26 -8 -17 -22 -15 -42H-16.5V-52H-13L-7 -88H-8.5V-96H-6L-3 -128Z';
  var DARKBG = { night: 1, tokyo: 1 };
  /* 길: 가운데 아래 캐릭터 발밑에서 앞으로 넓어지는 흙·돌길 (y0 = 길 시작 높이) */
  function path0(M, y0) { return 'M' + (M - 18) + ' ' + y0 + 'H' + (M + 18) + 'C' + (M + 34) + ' ' + (y0 + 20) + ' ' + (M + 76) + ' 226 ' + (M + 118) + ' 240H' + (M - 118) + 'C' + (M - 76) + ' 226 ' + (M - 34) + ' ' + (y0 + 20) + ' ' + (M - 18) + ' ' + y0 + 'Z'; }

  /* ── 깊이감 도우미 (2026-12-01 배경 13개를 에펠탑 수준으로 다시 그림) ──
   * 원근 겹: 먼 것(흐림 d1·옅고 푸르게) → 중간(d2) → 가까운 것(선명·진하게) · 상징물 결 · 나무 명암 · 앞쪽 풀/꽃. 가운데 아래(캐릭터 자리)는 비움 */
  var DEPTH_F = '<filter id="$d1" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation="1.5"/></filter>' +
    '<filter id="$d2" x="-10%" y="-60%" width="120%" height="220%"><feGaussianBlur stdDeviation=".6"/></filter>';
  function blurG(n, s, op) { return '<g filter="' + U('d' + n) + '"' + (op != null ? ' opacity="' + op + '"' : '') + '>' + s + '</g>'; }
  /* 먼 산·언덕 띠 (y = 밑선, amp = 높이, seed = 모양) */
  function ridge(w, y, amp, seed, fill, ex) {
    var n = 6, d = 'M-6 ' + fx(y + 80) + 'V' + fx(y), i, h;
    for (i = 0; i < n; i++) {
      h = y - amp * (0.35 + 0.65 * Math.abs(Math.sin((i + 1) * 1.9 + seed * 2.7)));
      d += 'Q' + fx(w * (i + 0.5) / n) + ' ' + fx(2 * h - y) + ' ' + fx(w * (i + 1) / n + (i === n - 1 ? 6 : 0)) + ' ' + fx(y);
    }
    return Pa(d + 'V' + fx(y + 80) + 'Z', fill, ex);
  }
  /* 먼 도시 실루엣 (블록 높이는 seed 로) */
  function skyline(w, y, hmax, seed, fill, ex) {
    var d = 'M-4 ' + fx(y + 30) + 'V' + fx(y), x = -4, i = 0, bw, h;
    while (x < w + 4) {
      bw = 7 + ((i * 7 + seed * 3) % 5) * 3; h = hmax * (0.3 + 0.7 * (((i * 13 + seed * 5) % 9) / 8));
      d += 'V' + fx(y - h) + 'H' + fx(x + bw); x += bw; i++;
    }
    return Pa(d + 'V' + fx(y + 30) + 'Z', fill, ex);
  }
  /* 명암 있는 둥근 나무 (에펠탑의 가로수와 같은 모양) — 그라데이션 q1·q2 는 TREE_G 로 */
  function tree2(x, y, g, sc, fol) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">' + E(0, 2, 22, 4, '#2F4B3A', ' opacity=".22"') + R(-2.5, -14, 5, 16, 2, '#7A5A45') + LN('M-1 -12V0', '#fff', 1, 0.25) +
      '<g fill="' + U(g) + '"><circle cx="-10" cy="-22" r="13"/><circle cx="8" cy="-24" r="14"/><circle cx="0" cy="-36" r="13"/></g>' +
      Pa('M-20 -18Q-4 -10 18 -18Q8 -8 -4 -9Q-14 -10 -20 -18Z', '#1F4A33', ' opacity=".16"') + E(-4, -38, 5, 3, '#fff', ' opacity=".45"') + (fol || '') + '</g>';
  }
  function treeG(a, b) {   // a = 밝은 쪽 나무, b = 어두운 쪽 나무 [가운데, 가장자리]
    return rg('q1', [[0, a[0]], [0.55, a[1]], [1, a[2]]]) + rg('q2', [[0, b[0]], [0.6, b[1]], [1, b[2]]]);
  }
  /* 앞쪽 풀 포기 (양쪽 가장자리만) */
  function tufts(w, y, col, hi) {
    var X = [0.03, 0.1, 0.17, 0.83, 0.9, 0.97], s = '', i, x, t;
    for (i = 0; i < X.length; i++) {
      x = fx(w * X[i]); t = 1 + (i % 3) * 0.25;
      s += LN('M' + x + ' ' + y + 'q-2 -' + fx(8 * t) + ' -6 -' + fx(11 * t) + 'M' + x + ' ' + y + 'q1 -' + fx(9 * t) + ' 2 -' + fx(13 * t) + 'M' + x + ' ' + y + 'q3 -' + fx(6 * t) + ' 8 -' + fx(9 * t), col, 1.6, 0.85);
      if (hi) s += LN('M' + x + ' ' + (y - 2) + 'q1 -' + fx(6 * t) + ' 2 -' + fx(9 * t), hi, 0.8, 0.7);
    }
    return s;
  }
  /* 길 위 작은 돌 (가장자리 쪽) */
  function pebbles(M, ys, col) {
    var s = '', i, P = [[-34, 0, 4], [30, 6, 3.2], [-52, 16, 3.6], [48, 22, 4.2], [-70, 32, 3], [64, 38, 3.4]];
    for (i = 0; i < P.length; i++) s += E(M + P[i][0], ys + P[i][1], P[i][2], P[i][2] * 0.55, col, ' opacity=".55"') + E(M + P[i][0] - 0.8, ys + P[i][1] - 0.8, P[i][2] * 0.45, P[i][2] * 0.22, '#fff', ' opacity=".5"');
    return s;
  }
  /* 돛단배 */
  function boat(x, y, s, sail) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + Pa('M-10 0H10L7 4H-7Z', '#5E6B86') + Pa('M0 -1V-20L9 -2Z', sail || '#FFFFFF') + Pa('M-1 -2V-16L-8 -2Z', sail || '#FFFFFF', ' opacity=".85"') + LN('M-12 6h24', '#fff', 1, 0.5) + '</g>';
  }
  /* 사이프러스·삼나무처럼 뾰족한 나무 */
  function cedar(x, y, s, fill) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + R(-2, -6, 4, 8, 1.5, '#5B4636') + Pa('M0 -58C6 -40 12 -20 12 -8C12 -3 6 -2 0 -2C-6 -2 -12 -3 -12 -8C-12 -20 -6 -40 0 -58Z', fill) +
      LN('M-3 -46C-6 -34 -8 -22 -8 -10', '#fff', 1.4, 0.25) + '</g>';
  }

  /* 각 함수는 [defs, 그림] 을 돌려줌 */
  var SCENE = {
    /* 공부방: 따뜻한 벽 + 햇살 드는 창 + 책 선반 + 책상 스탠드 */
    desk: function (w) {
      var M = w / 2, k = w < 300 ? 0.72 : 1;
      var win = Pa('M34 44L122 44L' + 250 + ' 240H96Z', '#FFFFFF', ' opacity=".13"') +
        R(22, 24, 108, 108, 13, '#FFF7EA', ' stroke="#E7C39A" stroke-width="1.5"') + R(32, 34, 88, 88, 6, U('pn')) +
        '<g transform="translate(92 64) scale(.42)">' + '<g fill="#FFFFFF" opacity=".9"><circle cx="-26" cy="4" r="15"/><circle cx="-7" cy="-8" r="20"/><circle cx="15" cy="-3" r="17"/><rect x="-41" y="3" width="75" height="17" rx="8.5"/></g></g>' +
        '<g filter="' + U('d1') + '">' + Pa('M32 98Q50 80 66 90T100 84T120 90V110H32Z', '#B5C8EE') + '</g>' +
        '<g filter="' + U('d2') + '">' + Pa('M84 100V92L90 87L96 92V100Z', '#F4E6D8') + Pa('M83 92.5L90 86L97 92.5', 'none', ' stroke="#E07A5F" stroke-width="2"') + C(48, 96, 6, '#7FC48A') + R(47.3, 98, 1.4, 5, 0.5, '#8A6A50') + '</g>' +
        Pa('M32 104Q60 92 82 100T120 96V118Q120 122 116 122H36Q32 122 32 118Z', '#A9DFA0', ' opacity=".9"') +
        R(73.5, 34, 5, 88, 0, '#FFF7EA') + R(32, 75.5, 88, 5, 0, '#FFF7EA') +
        LN('M36 40V70M36 82V112', '#fff', 2.2, 0.55) +
        E(77, 141, 60, 4, '#C98F5E', ' opacity=".25"') + R(15, 128, 122, 10, 5, '#FFFCF4', ' stroke="#E7C39A" stroke-width="1.2"') +
        /* 창턱 화분 */
        '<g fill="' + U('lf') + '"><ellipse cx="108" cy="110" rx="5" ry="10" transform="rotate(-24 108 110)"/><ellipse cx="118" cy="110" rx="5" ry="10" transform="rotate(24 118 110)"/><ellipse cx="113" cy="106" rx="5" ry="11"/></g>' +
        Pa('M104 116H122L119.5 128.5H106.5Z', U('pt'), ' stroke="#D9573F" stroke-opacity=".4" stroke-width=".8"');
      var books = [[-121, 49, 12, U('k1')], [-108, 43, 11, U('k2')], [-96, 53, 10, U('k3')], [-85, 46, 12, U('k4')]], sh = '', i;
      for (i = 0; i < books.length; i++) sh += R(books[i][0], books[i][1], books[i][2], 84 - books[i][1], 2.2, books[i][3]) + R(books[i][0] + 2.2, books[i][1] + 5, books[i][2] - 4.4, 2.2, 1, '#fff', ' opacity=".55"');
      sh += '<g transform="rotate(15 -66 84)">' + R(-71, 50, 10.5, 34, 2.2, U('k5')) + R(-68.8, 55, 6.1, 2.2, 1, '#fff', ' opacity=".55"') + '</g>' +
        C(-40, 71.5, 12, '#FFFCF4', ' stroke="#F0A08C" stroke-width="3"') + LN('M-40 71.5V64.5M-40 71.5L-35 74', '#6E6C88', 1.8) +
        E(-76, 97, 54, 3.5, '#B5733F', ' opacity=".22"') + R(-130, 84, 108, 8.5, 4.2, U('wd')) + LN('M-124 86.4H-30', '#fff', 1.4, 0.4) +
        R(-118, 92, 5, 9, 2, '#9A6238') + R(-39, 92, 5, 9, 2, '#9A6238');
      var lamp = E(-58, 204, 62, 5, '#8A5A30', ' opacity=".2"') + R(-104, 160, 9, 42, 3, '#A86C3E') + R(-122, 152, 140, 11, 5.5, U('wd')) + LN('M-116 155H-6', '#fff', 1.5, 0.4) +
        Pa('M-66 108L-40 152H-108Z', '#FFF2A8', ' opacity=".38"') +
        R(-32, 143.5, 30, 8.5, 2.2, U('k2')) + R(-29, 136, 26, 7.5, 2.2, U('k1')) + R(-27, 138.2, 5, 3, 1, '#fff', ' opacity=".5"') +
        E(-74, 151, 15, 4.2, '#5B5973') + LN('M-74 149L-86 122L-70 106', '#5B5973', 5.4) + LN('M-74 149L-86 122L-70 106', '#8E8CA8', 2.6) +
        C(-86, 122, 3.6, '#5B5973') + E(-65, 110, 8, 5, '#FFF6C4', ' transform="rotate(-28 -65 110)"') +
        '<g transform="translate(-68 104) rotate(-28)">' + Pa('M-6.5 -9H6.5L15 9H-15Z', U('ls'), ' stroke="#1F9A70" stroke-opacity=".35" stroke-width=".8" stroke-linejoin="round"') + LN('M-5 -5.5L-9.5 5', '#fff', 2, 0.6) + '</g>';
      return [
        lg('a', [[0, '#FFE9CE'], [1, '#F9D2A8']]) + lg('f', [[0, '#E3AE7C'], [1, '#C58A55']]) + lg('pn', [[0, '#A9DCFF'], [1, '#E6F6FF']]) + lg('wd', [[0, '#D9A06C'], [1, '#A66B3D']]) +
        lg('ls', [[0, '#9DF3D0'], [1, '#2CC08A']]) + lg('lf', [[0, '#A6EFBF'], [1, '#3CBF7E']]) + lg('pt', [[0, '#FFA796'], [1, '#F0604F']]) +
        lg('k1', [[0, '#8E9CFF'], [1, '#4756F2']]) + lg('k2', [[0, '#FFA796'], [1, '#F0604F']]) + lg('k3', [[0, '#FFEE9C'], [1, '#FFB81F']]) + lg('k4', [[0, '#9DF3D0'], [1, '#2CC08A']]) + lg('k5', [[0, '#D9C8FF'], [1, '#9C82E8']]) +
        fd('h', '#FFF9EC', 0.6) + DEPTH_F +
        '<pattern id="$wp" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M7 0V14" stroke="#E9B98A" stroke-width="1" opacity=".35"/><circle cx="0" cy="7" r="1" fill="#F2C9A0" opacity=".6"/><circle cx="14" cy="7" r="1" fill="#F2C9A0" opacity=".6"/></pattern>',
        R(0, 0, w, 240, 0, U('a')) + R(0, 0, w, 173, 0, U('wp')) + C(20, 0, 150, U('h')) + E(M, 140, 140, 90, U('h'), ' opacity=".7"') +
        R(0, 150, w, 23, 0, '#F2C79C', ' opacity=".55"') + LN('M0 150H' + w, '#FFF6E6', 2, 0.8) +
        R(0, 180, w, 60, 0, U('f')) + LN('M0 202H' + w + 'M0 224H' + w, '#A9703F', 1.2, 0.22) +
        LN('M' + fx(w * 0.18) + ' 181V202M' + fx(w * 0.52) + ' 181V202M' + fx(w * 0.84) + ' 181V202M' + fx(w * 0.34) + ' 202V224M' + fx(w * 0.7) + ' 202V224M' + fx(w * 0.08) + ' 224V240M' + fx(w * 0.6) + ' 224V240', '#A9703F', 1, 0.25) +
        LN('M' + fx(w * 0.22) + ' 190q20 -2 40 1M' + fx(w * 0.62) + ' 212q24 2 44 -1M' + fx(w * 0.12) + ' 232q18 -2 36 0', '#FFE3C2', 1, 0.4) +
        R(0, 173, w, 8, 0, '#FFF6E6') + LN('M0 181H' + w, '#B77B49', 1.2, 0.3) +
        E(M, 216, fx(Math.min(132, w * 0.44)), 19, '#FFF3E0', ' opacity=".8"') + '<ellipse cx="' + M + '" cy="216" rx="' + fx(Math.min(118, w * 0.4)) + '" ry="14.5" fill="none" stroke="#F2B99A" stroke-width="2" stroke-dasharray="5 6" opacity=".7"/>' +
        sL(k, 0, win) + sR(w, k, 0, sh) + sR(w, k, 204, lamp)
      ];
    },
    /* 벚꽃길(희귀): 연분홍 하늘 + 양옆 벚나무 + 흩날리는 꽃잎 + 부드러운 길 + 반짝이 */
    sakura: function (w) {
      var M = w / 2, k = w < 300 ? 0.74 : 1, i, far = '', pet = '';
      var fx0 = [0.08, 0.27, 0.5, 0.73, 0.92], fr = [30, 24, 16, 24, 30];
      for (i = 0; i < 5; i++) far += E(w * fx0[i], 172 - fr[i] * 0.2, fr[i] * 1.5, fr[i], U('bf'));
      var treeL = E(34, 204, 46, 6, '#F7A8C6', ' opacity=".4"') + LN('M34 200C37 166 30 136 46 106', U('tr'), 14) + LN('M44 112C58 94 78 86 102 84', U('tr'), 7.5) + LN('M39 132C28 114 18 102 4 98', U('tr'), 6.5) + LN('M30 196C33 170 28 146 38 122', '#fff', 2.4, 0.25) +
        puffs([[-4, 118, 26], [128, 84, 22], [104, 104, 15], [20, 46, 30]], U('b2')) +
        puffs([[10, 86, 30], [46, 62, 36], [92, 60, 30], [70, 30, 28], [112, 36, 22], [66, 94, 20]], U('b1')) +
        C(36, 46, 3.2, '#fff', ' opacity=".85"') + C(84, 44, 2.6, '#fff', ' opacity=".85"') + C(8, 74, 2.4, '#fff', ' opacity=".8"') + C(60, 20, 2.2, '#fff', ' opacity=".8"') + C(108, 54, 2, '#fff', ' opacity=".8"');
      var treeR = E(-34, 204, 46, 6, '#F7A8C6', ' opacity=".4"') + LN('M-36 200C-39 168 -30 138 -48 108', U('tr'), 14) + LN('M-46 114C-60 96 -82 90 -104 90', U('tr'), 7.5) + LN('M-40 134C-28 116 -18 104 -4 102', U('tr'), 6.5) + LN('M-40 196C-42 172 -36 148 -46 124', '#fff', 2.4, 0.2) +
        puffs([[6, 120, 26], [-130, 92, 20], [-106, 110, 15], [-22, 44, 30]], U('b2')) +
        puffs([[-12, 88, 30], [-50, 64, 36], [-96, 66, 28], [-72, 32, 28], [-114, 44, 20], [-66, 98, 20]], U('b1')) +
        C(-60, 48, 3.2, '#fff', ' opacity=".85"') + C(-104, 52, 2.4, '#fff', ' opacity=".85"') + C(-22, 72, 2.4, '#fff', ' opacity=".8"') + C(-80, 20, 2.2, '#fff', ' opacity=".8"');
      /* 꽃잎 [x 비율, y, 기울기, 크기, 흰색?] — 가운데 아래는 비움 */
      var P0 = [[0.36, 34, 20, 1.1, 0], [0.47, 18, -30, 0.9, 1], [0.58, 44, 60, 1, 0], [0.66, 22, 10, 0.8, 1], [0.3, 78, -50, 1, 1], [0.7, 82, 40, 1.1, 0], [0.42, 62, 75, 0.8, 0], [0.54, 74, -15, 0.7, 1],
        [0.24, 132, 30, 1, 0], [0.77, 128, -40, 0.9, 0], [0.3, 160, 80, 0.8, 1], [0.72, 162, 15, 0.8, 1], [0.16, 214, 25, 1, 0], [0.26, 228, -35, 0.9, 1], [0.84, 216, 50, 1, 0], [0.74, 230, -20, 0.9, 1], [0.08, 232, 70, 0.8, 0], [0.93, 232, -60, 0.8, 0]];
      for (i = 0; i < P0.length; i++) pet += '<path d="' + PETAL + '" transform="translate(' + fx(w * P0[i][0]) + ' ' + P0[i][1] + ') rotate(' + P0[i][2] + ') scale(' + P0[i][3] + ')" fill="' + (P0[i][4] ? '#FFFFFF' : '#FF9DC0') + '" opacity="' + (P0[i][4] ? 0.9 : 0.85) + '"/>';
      return [
        lg('a', [[0, '#FFD3E4'], [0.55, '#FFE6EE'], [1, '#FFF3E2']]) + rg('b1', [[0, '#FFFFFF'], [0.5, '#FFD0E0'], [1, '#F596BA']]) + rg('b2', [[0, '#FFF1F6'], [0.6, '#FFC2D7'], [1, '#EE8DB2']]) +
        rg('bf', [[0, '#FFF6F9'], [1, '#FFCADB']]) + lg('tr', [[0, '#B27B60'], [1, '#6B4334']], 'x1="0" y1="0" x2="1" y2="0"') + lg('g', [[0, '#DFF3CA'], [1, '#B9E2AA']]) + lg('p', [[0, '#FFF8EE'], [1, '#FCE2D4']]) +
        fd('h', '#ffffff', 0.7) + '<filter id="$bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>' + DEPTH_F + lg('m1', [[0, '#D9C6EE'], [1, '#F0DDEE']]),
        R(0, 0, w, 240, 0, U('a')) + C(30, 6, 140, U('h')) + blurG(1, ridge(w, 160, 30, 2, U('m1')), 0.85) + '<g filter="' + U('bl') + '" opacity=".85">' + far + '</g>' +
        blurG(2, sL(k, 176, LN('M108 176V160M128 176V164', '#B98A76', 2.4) + puffs([[108, 154, 11], [128, 158, 9], [118, 150, 8]], U('b2'))) + sR(w, k, 176, LN('M-110 176V160M-130 176V165', '#B98A76', 2.4) + puffs([[-110, 154, 10], [-130, 159, 8], [-120, 150, 7]], U('b2')))) +
        Pa('M0 180Q' + M + ' 168 ' + w + ' 180V240H0Z', U('g')) +
        Pa('M' + (M - 20) + ' 174H' + (M + 20) + 'C' + (M + 36) + ' 198 ' + (M + 78) + ' 224 ' + (M + 122) + ' 240H' + (M - 122) + 'C' + (M - 78) + ' 224 ' + (M - 36) + ' 198 ' + (M - 20) + ' 174Z', U('p')) +
        pebbles(M, 196, '#E8C9B8') + E(M, 150, 130, 86, U('h'), ' opacity=".6"') +
        sL(k, 204, treeL + LN('M26 180c3 -6 1 -12 4 -18M38 150c-2 -6 2 -10 1 -16M30 196c2 -4 0 -8 3 -12', '#4E3024', 1.3, 0.45)) +
        sR(w, k, 204, treeR + LN('M-28 182c-3 -6 -1 -12 -4 -18M-42 152c2 -6 -2 -10 -1 -16M-32 196c-2 -4 0 -8 -3 -12', '#4E3024', 1.3, 0.45)) + tufts(w, 238, '#7FBF78', '#DDF5C8') + pet +
        spark(fx(w * 0.33), 52, 7, '#FFFFFF', '#FFB3CD') + spark(fx(w * 0.71), 40, 5.5, '#FFFFFF', '#FFB3CD') + spark(fx(w * 0.2), 152, 4, '#FFFFFF', '#FFB3CD') + spark(fx(w * 0.81), 146, 4.5, '#FFFDF2', '#FFC93D') + spark(fx(w * 0.52), 30, 3.4, '#FFFDF2', '#FFC93D')
      ];
    },
    /* 푸른 하늘: 파란 하늘 + 점토 구름 + 초록 언덕 */
    sky: function (w) {
      var M = w / 2, k = w < 300 ? 0.72 : 1;
      return [
        lg('a', [[0, '#58A6F4'], [0.55, '#9BD0FF'], [1, '#D6EFFF']]) + CLOUD_G + lg('b', [[0, '#C2EDB0'], [1, '#97DC9C']]) + lg('c', [[0, '#96E291'], [1, '#4CB66F']]) + fd('h', '#ffffff', 0.55) +
        lg('m1', [[0, '#A9C2EE'], [1, '#CFE0F6']]) + lg('m2', [[0, '#A6D7B4'], [1, '#BFE3C2']]) + treeG(['#D2F3B0', '#86CF7A', '#4A9A5E'], ['#B2E39E', '#62B46C', '#357A4C']) + DEPTH_F,
        R(0, 0, w, 240, 0, U('a')) + C(26, 6, 130, U('h')) + E(M, 150, 140, 90, U('h'), ' opacity=".55"') +
        sL(k, 0, cloud(68, 64, 1) + cloud(150, 28, 0.5)) + sR(w, k, 0, cloud(-86, 84, 1.12) + cloud(-44, 30, 0.55)) +
        blurG(1, ridge(w, 166, 34, 1, U('m1'))) +
        blurG(2, ridge(w, 174, 18, 4, U('m2')) + sL(k, 172, puffs([[30, 166, 7], [44, 168, 5], [120, 168, 6]], '#7DBF84')) + sR(w, k, 172, puffs([[-40, 166, 6], [-110, 168, 7], [-124, 170, 5]], '#7DBF84'))) +
        Pa('M0 182Q' + fx(w * 0.22) + ' 152 ' + fx(w * 0.5) + ' 176T' + w + ' 160V240H0Z', U('b')) +
        sL(k, 178, tree2(30, 174, 'q2', 0.5) + tree2(48, 170, 'q1', 0.42)) + sR(w, k, 168, tree2(-50, 166, 'q1', 0.46) + tree2(-24, 168, 'q2', 0.56)) +
        Pa('M0 202Q' + M + ' 166 ' + w + ' 202V240H0Z', U('c')) + LN('M' + fx(w * 0.14) + ' 192.5Q' + M + ' 169 ' + fx(w * 0.86) + ' 192.5', '#fff', 3, 0.4) +
        tufts(w, 238, '#3E9A5A', '#B8EFA6') +
        sL(k, 216, flower(24, 211) + flower(60, 221, '#FFF3A6') + flower(94, 207)) + sR(w, k, 216, flower(-28, 213, '#FFF3A6') + flower(-66, 222) + flower(-98, 207))
      ];
    },
    /* 밤하늘: 짙은 남색 + 별 + 초승달 + 어두운 언덕 */
    night: function (w) {
      var M = w / 2, k = w < 300 ? 0.72 : 1, st = '', i;
      var S = [[0.05, 26, 1.7], [0.13, 70, 1.1], [0.21, 38, 1.4], [0.3, 16, 1], [0.39, 48, 0.9], [0.5, 24, 1.3], [0.58, 58, 0.8], [0.66, 18, 1.1], [0.09, 118, 1], [0.19, 100, 0.8], [0.95, 118, 1.1], [0.45, 76, 0.7], [0.33, 92, 0.8], [0.72, 92, 0.9], [0.86, 136, 0.8], [0.03, 150, 0.9], [0.62, 108, 0.7], [0.26, 62, 0.7]];
      for (i = 0; i < S.length; i++) st += C(w * S[i][0], S[i][1], S[i][2], '#FFF8DC', ' opacity="' + (i % 3 ? 0.92 : 0.6) + '"');
      function pine(x, y, s) {
        return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + R(-2.5, -6, 5, 9, 2, '#14173F') +
          '<g fill="' + U('pi') + '" stroke="' + U('pi') + '" stroke-width="3" stroke-linejoin="round"><path d="M0 -46L10 -29H-10Z"/><path d="M0 -36L13 -17H-13Z"/><path d="M0 -25L16 -5H-16Z"/></g>' + LN('M-2 -42L-8 -31M-3 -31L-10 -19M-4 -20L-12 -8', '#8F96F0', 1.6, 0.45) + '</g>';
      }
      return [
        lg('a', [[0, '#12174A'], [0.5, '#2A2F7A'], [1, '#5D55B2']]) + rg('m', [[0, '#FFFDEB'], [1, '#FFD977']], 'cx=".3" cy=".3" r=".9"') + fd('mg', '#FFF0B0', 0.42) + fd('h', '#A9A6F7', 0.5) +
        lg('b', [[0, '#444AA2'], [1, '#2E3280']]) + lg('c', [[0, '#353B92'], [1, '#191C54']]) + lg('pi', [[0, '#3C43A0'], [1, '#191D58']]) + DEPTH_F +
        lg('mw', [[0, '#C9C2FF', 0], [0.5, '#E6E0FF', 0.2], [1, '#C9C2FF', 0]], 'x1="0" y1="0" x2="1" y2="1"') + lg('m1', [[0, '#5A5CB8'], [1, '#4A4C9E']]) + lg('m2', [[0, '#4C51A8'], [1, '#383D8E']]) +
        '<filter id="$mb" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="5"/></filter>',
        R(0, 0, w, 240, 0, U('a')) + E(M, 156, 150, 92, U('h')) +
        Pa('M' + fx(w * -0.1) + ' 150C' + fx(w * 0.25) + ' 80 ' + fx(w * 0.55) + ' 50 ' + fx(w * 1.1) + ' -10L' + fx(w * 1.1) + ' 30C' + fx(w * 0.6) + ' 80 ' + fx(w * 0.3) + ' 110 ' + fx(w * -0.1) + ' 190Z', U('mw'), ' filter="' + U('mb') + '"') + st +
        blurG(1, ridge(w, 168, 36, 3, U('m1')), 0.9) + blurG(2, ridge(w, 176, 20, 6, U('m2'))) +
        sL(k, 170, C(96, 168, 1.3, '#FFD98A') + C(102, 170, 1.1, '#FFE6A8') + C(110, 167, 1.2, '#FFD98A')) + sR(w, k, 170, C(-118, 169, 1.2, '#FFD98A') + C(-108, 171, 1, '#FFE6A8')) +
        spark(fx(w * 0.17), 44, 5, '#FFFBE6') + spark(fx(w * 0.44), 34, 3.6, '#FFFBE6') + spark(fx(w * 0.9), 150, 3.4, '#FFFBE6') +
        sR(w, k, 0, C(-74, 58, 50, U('mg')) + Pa(crescent(-74, 58, 25, 21, 9, -7), U('m')) + C(-88, 66, 2.2, '#fff', ' opacity=".5"')) +
        Pa('M0 180Q' + fx(w * 0.25) + ' 152 ' + fx(w * 0.5) + ' 174T' + w + ' 160V240H0Z', U('b')) +
        Pa('M0 202Q' + M + ' 168 ' + w + ' 202V240H0Z', U('c')) + LN('M' + fx(w * 0.14) + ' 193Q' + M + ' 171 ' + fx(w * 0.86) + ' 193', '#8F96F0', 2.6, 0.5) +
        sL(k, 204, pine(26, 206, 1) + pine(56, 198, 0.74) + pine(84, 192, 0.5)) + sR(w, k, 204, pine(-24, 208, 0.9) + pine(-52, 199, 0.66) + pine(-78, 193, 0.46)) +
        tufts(w, 238, '#2A2F78', '#6E76D8') + C(fx(w * 0.22), 206, 1.6, '#FFF3A0') + C(fx(w * 0.22), 206, 4, '#FFF3A0', ' opacity=".25"') + C(fx(w * 0.8), 214, 1.4, '#FFF3A0') + C(fx(w * 0.8), 214, 3.6, '#FFF3A0', ' opacity=".25"') + C(fx(w * 0.7), 196, 1.2, '#FFF3A0', ' opacity=".8"')
      ];
    },
    /* 바닷가: 하늘 + 수평선 + 모래 + 파라솔·비치볼 */
    beach: function (w) {
      var M = w / 2, k = w < 300 ? 0.72 : 1;
      var shore = 'M0 168Q' + fx(w * 0.28) + ' 158 ' + fx(w * 0.55) + ' 167T' + w + ' 163';
      var para = E(-46, 214, 52, 6.5, '#B98244', ' opacity=".3"') + LN('M-62 208L-76 106', '#B9B3D6', 5.6) + LN('M-62 208L-76 106', '#FFFDF6', 3.4) +
        '<g transform="translate(-77 106) rotate(-9)">' +
        Pa('M-60 0C-60 -34 -32 -52 0 -52C32 -52 60 -34 60 0Q45 -7 30 0Q15 -7 0 0Q-15 -7 -30 0Q-45 -7 -60 0Z', U('pr')) +
        Pa('M0 -52C-13 -44 -27 -24 -30 0Q-15 -7 0 0Q15 -7 30 0C27 -24 13 -44 0 -52Z', U('pc')) +
        LN('M0 -52C-13 -44 -27 -24 -30 0M0 -52C13 -44 27 -24 30 0M0 -52V0', '#C9463C', 1, 0.3) +
        E(-26, -32, 15, 6, '#fff', ' opacity=".45" transform="rotate(-32 -26 -32)"') + C(0, -53, 4.4, '#FFCB42') + '</g>';
      var ball = E(42, 219, 17, 4, '#B98244', ' opacity=".35"') + C(40, 204, 15, U('bw')) +
        Pa('M40 189Q24 204 40 219Q33 204 40 189Z', '#FF7E6E') + Pa('M40 189Q56 204 40 219Q49 204 40 189Z', '#58B4EE') + Pa('M27.5 196Q40 190 52.5 196Q40 193 27.5 196Z', '#FFCB42') +
        C(40, 204, 15, 'none', ' stroke="#D9CFE8" stroke-width=".8"') + E(34, 197, 4.4, 2.6, '#fff', ' opacity=".9" transform="rotate(-30 34 197)"') +
        '<path d="' + starPath(88, 213, 8.5, 4.4) + '" fill="#FF9A7A" stroke="#FF9A7A" stroke-width="3.4" stroke-linejoin="round"/>' + C(86.5, 211, 1.2, '#fff', ' opacity=".8"');
      return [
        lg('a', [[0, '#72C5FF'], [1, '#DCF4FF']], 'x1="0" y1="0" x2="0" y2=".55"') + CLOUD_G + lg('s', [[0, '#3EA6E0'], [0.7, '#6DD2E6'], [1, '#B4F0E6']]) + lg('d', [[0, '#FFF0CA'], [1, '#F1C987']]) +
        lg('pr', [[0, '#FF9A8A'], [1, '#EE5A4E']]) + lg('pc', [[0, '#FFFEF6'], [1, '#F3E3C2']]) + rg('bw', [[0, '#FFFFFF'], [1, '#E6E0F0']]) + fd('h', '#ffffff', 0.6) + fd('sg', '#FFF6C0', 0.8) + DEPTH_F +
        lg('is', [[0, '#9FC3D8'], [1, '#B9D6E4']]) + lg('is2', [[0, '#7FBF9A'], [1, '#9ACFB0']]),
        R(0, 0, w, 240, 0, U('a')) + sL(k, 0, C(52, 46, 54, U('sg')) + C(52, 46, 19, '#FFF6C4')) + sR(w, k, 0, cloud(-70, 44, 0.62)) + sL(k, 0, cloud(150, 84, 0.42)) +
        blurG(1, sR(w, k, 123, Pa('M-170 123C-150 104 -128 98 -104 108C-92 100 -80 102 -66 123Z', U('is')))) +
        blurG(2, sL(k, 124, Pa('M-6 124V106C10 98 26 100 40 112C52 108 62 114 70 124Z', U('is2')) + puffs([[6, 104, 6], [18, 100, 7], [30, 104, 5]], '#6DAF88'))) +
        R(0, 122, w, 54, 0, U('s')) + LN('M0 123H' + w, '#fff', 1.6, 0.6) +
        boat(fx(w * 0.36), 130, 0.6) + boat(fx(w * 0.6), 128, 0.42, '#FFE3D6') +
        R(0, 150, w, 26, 0, '#2E8FCB', ' opacity=".12"') + LN('M' + fx(w * 0.05) + ' 156q8 -3 16 0t16 0M' + fx(w * 0.44) + ' 152q8 -3 16 0t16 0M' + fx(w * 0.76) + ' 157q8 -3 16 0t16 0', '#fff', 1.2, 0.55) +
        LN('M' + fx(w * 0.08) + ' 136h14M' + fx(w * 0.2) + ' 146h10M' + fx(w * 0.82) + ' 134h14M' + fx(w * 0.7) + ' 145h10M' + fx(w * 0.92) + ' 148h8M' + fx(w * 0.33) + ' 132h8', '#fff', 1.6, 0.55) +
        Pa(shore + 'V240H0Z', U('d')) + LN(shore, '#fff', 5, 0.9) + LN('M0 174Q' + fx(w * 0.28) + ' 164 ' + fx(w * 0.55) + ' 173T' + w + ' 169', '#fff', 2, 0.45) +
        E(M, 160, 130, 80, U('h'), ' opacity=".5"') +
        (function () { var s = '', i; for (i = 0; i < 26; i++) s += C(fx(w * ((i * 37) % 100) / 100), 182 + (i * 23) % 56, 0.7 + (i % 3) * 0.3, i % 2 ? '#D9A963' : '#FFFFFF', ' opacity=".45"'); return s; })() +
        sL(k, 232, Pa('M18 232c2 -7 10 -7 12 0z', '#FFC7B8') + LN('M21 231.5l3 -5.5M24 231.5V226M27 231.5l-3 -5.5', '#E89A88', 0.7)) + sR(w, k, 232, E(-20, 230, 5, 3.4, '#FFF2D8', ' stroke="#E2C08A" stroke-width=".8"')) +
        sL(k, 214, ball) + sR(w, k, 214, para)
      ];
    },
    /* 도리이: 주홍 신사 문(기둥 2·가로대 2) + 초록 나무 + 돌길 */
    torii: function (w) {
      var M = w / 2, sq = w < 300, k = sq ? 0.72 : 1;
      var pl = sq ? 74 : 56, pr = sq ? 166 : 118, bw = sq ? 102 : 108;
      var tl = puffs([[6, 124, 46], [104, 140, 28]], U('f2')) + puffs([[52, 106, 36], [-8, 166, 36], [84, 160, 24]], U('f1')),
        trr = puffs([[-8, 118, 48], [-112, 142, 26]], U('f2')) + puffs([[-62, 110, 34], [4, 166, 36], [-36, 158, 30], [-90, 162, 22]], U('f1'));
      return [
        lg('a', [[0, '#B5E0FF'], [1, '#F1FAE8']]) + rg('f1', [[0, '#DBF7C2'], [0.55, '#93D88C'], [1, '#4FAE6C']]) + rg('f2', [[0, '#B5E6AA'], [0.6, '#6FC283'], [1, '#3F9A62']]) + lg('g', [[0, '#BDE8A8'], [1, '#89D088']]) +
        lg('p', [[0, '#F7F3EA'], [1, '#DDD5C9']]) + lg('tp', [[0, '#FF8C6E'], [0.5, '#F2553C'], [1, '#C23324']], 'x1="0" y1="0" x2="1" y2="0"') + lg('tb', [[0, '#FF8468'], [1, '#D63E2C']]) + fd('h', '#ffffff', 0.6) + DEPTH_F + lg('m1', [[0, '#A9BCE6'], [1, '#C9DCEE']]) + lg('cd', [[0, '#7CB98A'], [1, '#3F7F5A']], 'x1="0" y1="0" x2="1" y2="0"') +
        rg('ln', [[0, '#FFF2B8'], [1, '#FFC94D', 0]], 'cx=".5" cy=".5" r=".5"'),
        R(0, 0, w, 240, 0, U('a')) + C(26, 6, 130, U('h')) + blurG(1, ridge(w, 150, 44, 5, U('m1')) + Pa('M' + fx(w * 0.5) + ' 118l12 10 -6 -1 -6 6 -6 -6 -6 1z', '#F4F8FF', ' opacity=".8"'), 0.9) +
        Pa('M0 170Q' + fx(w * 0.3) + ' 138 ' + fx(w * 0.55) + ' 160T' + w + ' 150V200H0Z', '#CFECC4') +
        blurG(2, (function () { var s = '', i; for (i = 0; i < 9; i++) s += cedar(fx(w * (0.06 + i * 0.11)), 168 - (i % 3) * 4, 0.55 + (i % 2) * 0.12, U('cd')); return s; })(), 0.7) +
        sL(k, 190, tl) + sR(w, k, 190, trr) +
        Pa('M0 180Q' + M + ' 170 ' + w + ' 180V240H0Z', U('g')) +
        Pa('M' + pl + ' 190H' + pr + 'C' + fx(pr + (M + bw - pr) * 0.4) + ' 202 ' + (M + bw - 22) + ' 222 ' + (M + bw) + ' 240H' + (M - bw) + 'C' + (M - bw + 8) + ' 222 ' + (pl - 6) + ' 206 ' + pl + ' 190Z', U('p')) +
        LN('M' + fx(pl + (M - bw - pl) * 0.4 + 12) + ' 208H' + fx(pr + (M + bw - pr) * 0.45 - 12) + 'M' + fx(pl + (M - bw - pl) * 0.75 + 10) + ' 224H' + fx(pr + (M + bw - pr) * 0.8 - 10), '#BDB3A6', 1.2, 0.5) +
        E(M, 150, 130, 84, U('h'), ' opacity=".55"') +
        pebbles(M, 200, '#C9BFB2') +
        (sq ? torii(27, 213, 13, 198, 15) : torii(46, 128, 62, 192, 12.5)) +
        (function (lan) { return sq ? '' : lan(fx(w * 0.8), 214, 1) + lan(fx(w * 0.68), 196, 0.7); })(function (x, y, s) {   // 돌 등롱
          return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')">' + E(0, 2, 12, 2.6, '#5B6B5A', ' opacity=".25"') + R(-7, -4, 14, 5, 1.5, '#B9B1A6') + R(-3, -18, 6, 14, 1, '#CFC7BB') + R(-8, -22, 16, 4, 1.5, '#B9B1A6') +
            R(-6, -32, 12, 10, 1.5, '#D9D2C6') + R(-3, -29, 6, 5, 1, '#FFD36A') + C(0, -26.5, 9, U('ln')) + Pa('M-11 -32L0 -40L11 -32Z', '#A8A096') + C(0, -41, 1.8, '#A8A096') + R(-6, -32, 3, 10, 1, '#fff', ' opacity=".3"') + '</g>';
        }) +
        tufts(w, 238, '#3F9A62', '#C9F0B4') +
        sL(k, 240, puffs([[4, 236, 22]], U('f2')) + puffs([[30, 242, 16]], U('f1'))) + sR(w, k, 240, puffs([[-2, 234, 24]], U('f2')) + puffs([[-32, 242, 16]], U('f1')))
      ];
    },
    /* 도쿄 야경: 해 질 녘→밤 하늘 + 빨강·흰색 격자 탑 + 불 켜진 건물 (상표·글자 없는 일반 스카이라인) */
    tokyo: function (w) {
      var M = w / 2, sq = w < 300, k = sq ? 0.74 : 1, n = Math.round(w / 21), far = 'M0 192', pat = [0.9, 0.5, 1, 0.65, 0.8, 0.45, 0.7], i, x0, hh, st = '';
      for (i = 0; i < n; i++) { x0 = i * w / n; hh = 9 + 44 * Math.pow(Math.abs(x0 + w / n / 2 - M) / M, 1.25) * pat[i % 7] + 7 * pat[(i * 3) % 7]; far += 'V' + fx(188 - hh) + 'H' + fx(x0 + w / n); }
      var S = [[0.08, 20, 1.2], [0.2, 40, 0.9], [0.33, 16, 1.1], [0.46, 34, 0.8], [0.57, 14, 1], [0.15, 76, 0.8], [0.4, 62, 0.7], [0.95, 30, 0.9], [0.63, 52, 0.7]];
      for (i = 0; i < S.length; i++) st += C(w * S[i][0], S[i][1], S[i][2], '#FFF4E0', ' opacity=".8"');
      var left = bld(-4, 112, 36, 188, U('n1'), 1) + bld(56, 126, 26, 188, U('n1'), 3) + bld(30, 138, 30, 188, U('n2'), 2) + bld(80, 154, 28, 188, U('n2'), 4) + bld(106, 166, 22, 188, U('n1'), 5) +
        LN('M14 112V98', '#3A3680', 2.4) + C(14, 97, 1.6, '#FF7A6A');
      var tw = E(0, -74, 62, 100, U('tg')) + Pa(TOWER, U('tr')) +
        '<g clip-path="' + U('tc') + '">' + R(-40, -150, 80, 11, 0, '#FFF0E2') + R(-40, -124, 80, 14, 0, '#FFF0E2') + R(-40, -74, 80, 12, 0, '#FFF0E2') + R(-40, -30, 80, 11, 0, '#FFF0E2') +
        R(-40, -150, 80, 150, 0, U('lat')) +
        LN('M-13 -52L7 -88M13 -52L-7 -88M-6 -96L3 -128M6 -96L-3 -128M-15 -42L4 -19M15 -42L-4 -19M-34 0L-17 -30M34 0L17 -30M-10 -70H10M-18 -30H18', '#9E1F2C', 1.2, 0.45) +
        R(-40, -150, 34, 150, 0, '#fff', ' opacity=".14"') + '</g>' +
        R(-9, -96.5, 18, 8.5, 2, '#FFF6EC') + R(-17.5, -52.5, 35, 10.5, 2.6, '#FFF6EC') +
        R(-13, -49.6, 4, 4.6, 0.8, '#FFD66B') + R(-6.5, -49.6, 4, 4.6, 0.8, '#FFD66B') + R(0, -49.6, 4, 4.6, 0.8, '#FFD66B') + R(6.5, -49.6, 4, 4.6, 0.8, '#FFD66B') + R(-5.5, -94.4, 11, 4, 0.8, '#FFD66B') +
        C(0, -151, 2, '#FF6A5A') + C(0, -151, 5, '#FF6A5A', ' opacity=".35"');
      var right = bld(-34, 124, 38, 188, U('n1'), 2) + bld(-134, 150, 28, 188, U('n2'), 1) + bld(-156, 162, 24, 188, U('n1'), 4), front = bld(-58, 160, 26, 188, U('n2'), 3);
      return [
        lg('a', [[0, '#1C1F5E'], [0.42, '#4A3C94'], [0.78, '#B4609E'], [1, '#F89C8C']], 'x1="0" y1="0" x2="0" y2=".8"') + lg('n1', [[0, '#3F3A88'], [1, '#232052']]) + lg('n2', [[0, '#4B4598'], [1, '#2A2760']]) +
        lg('g', [[0, '#3B3678'], [1, '#1D1B49']]) + lg('tr', [[0, '#FF8A66'], [1, '#E0402F']]) + fd('tg', '#FF9C6C', 0.42) + fd('h', '#FFC6A6', 0.55) + fd('h2', '#C7A6F2', 0.4) + DEPTH_F +
        '<pattern id="$lat" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V5M0 0H5" stroke="#7A1420" stroke-width=".7" opacity=".5"/></pattern>' +
        '<clipPath id="$tc"><path d="' + TOWER + '"/></clipPath>',
        R(0, 0, w, 240, 0, U('a')) + E(M, 186, fx(w * 0.62), 62, U('h')) + st + spark(fx(w * 0.27), 30, 3.6, '#FFF4E0') +
        blurG(1, ridge(w, 176, 30, 2, '#8A6AB8'), 0.55) + blurG(1, skyline(w, 186, 26, 3, '#7C62B4'), 0.7) +
        Pa(far + 'V192Z', '#5E4CA2', ' opacity=".85"') +
        (function () { var s = '', i; for (i = 0; i < 22; i++) s += R(fx(w * ((i * 41) % 97) / 97), 170 + (i * 7) % 16, 1.6, 2, 0.4, i % 3 ? '#FFD98A' : '#FFF3D0', ' opacity=".7"'); return s; })() +
        sL(k, 188, left) + sR(w, k, 188, right) + '<g transform="translate(' + (sq ? w - 31 : w - 80) + ' 189)">' + tw + '</g>' + sR(w, k, 188, front) +
        R(0, 188, w, 52, 0, U('g')) + LN('M0 188.6H' + w, '#9A8BE0', 1.4, 0.55) +
        LN('M' + fx(w * 0.04) + ' 200h26M' + fx(w * 0.14) + ' 212h16M' + fx(w * 0.06) + ' 226h20M' + fx(w * 0.8) + ' 200h30M' + fx(w * 0.88) + ' 214h18M' + fx(w * 0.76) + ' 228h22', '#FFC98A', 1.6, 0.3) +
        '<g filter="' + U('d2') + '" opacity=".45">' + R((sq ? w - 34 : w - 83), 192, 6, 30, 3, '#FF8A66') + R((sq ? w - 33 : w - 82), 192, 4, 18, 2, '#FFF0E2') + '</g>' +
        LN('M0 236Q' + fx(w * 0.2) + ' 226 ' + fx(w * 0.36) + ' 230M' + w + ' 234Q' + fx(w * 0.8) + ' 226 ' + fx(w * 0.64) + ' 230', '#FF8A8A', 1.4, 0.45) + LN('M0 239Q' + fx(w * 0.2) + ' 229 ' + fx(w * 0.36) + ' 233M' + w + ' 237Q' + fx(w * 0.8) + ' 229 ' + fx(w * 0.64) + ' 233', '#FFF3C4', 1.2, 0.45) +
        E(M, 168, 128, 80, U('h2'))
      ];
    },
    /* ── 2026-11-30 추가 배경(별 상점): 가운데 아래(캐릭터 자리)는 비우고 상징물은 옆으로 ── */
    /* 대나무숲: 연둣빛 하늘 + 양옆 굵은 대나무(마디·잎) + 뒤쪽 흐린 대나무 + 햇살 + 돌길 */
    bamboo: function (w) {
      var M = w / 2, k = w < 300 ? 0.74 : 1, i, far = '', n = Math.round(w / 26);
      function stalk(x, wd, col) {
        var o = R(x - wd / 2, -4, wd, 248, fx(wd / 2), col) + R(x - wd / 2 + wd * 0.2, -4, wd * 0.16, 248, 1, '#fff', ' opacity=".2"'), y;
        for (y = 18 + (Math.abs(x) * 7) % 22; y < 236; y += 34) o += R(x - wd / 2 - 1.2, y, wd + 2.4, 3.4, 1.7, '#2F7D45', ' opacity=".5"') + R(x - wd / 2 - 1.2, y - 1.6, wd + 2.4, 1.6, 0.8, '#fff', ' opacity=".35"');
        return o;
      }
      function leaves(x, y, sc, f) {
        return '<g transform="translate(' + x + ' ' + y + ') scale(' + fx(sc * f) + ' ' + sc + ')" fill="' + U('lf') + '">' +
          '<ellipse cx="16" cy="-3" rx="17" ry="3.6" transform="rotate(-16 16 -3)"/><ellipse cx="17" cy="6" rx="15" ry="3.2" transform="rotate(14 17 6)"/><ellipse cx="11" cy="-12" rx="13" ry="3" transform="rotate(-44 11 -12)"/><ellipse cx="6" cy="10" rx="11" ry="2.8" transform="rotate(40 6 10)"/></g>';
      }
      for (i = 0; i < n; i++) far += R(fx(w * (i + 0.5) / n - 3), -4, 6 + (i % 3) * 1.5, 248, 3, i % 2 ? '#B9E6A8' : '#A3DB97');
      var L = stalk(12, 16, U('st')) + stalk(46, 12, U('s2')) + stalk(80, 9, U('st')) + leaves(46, 62, 1.1, 1) + leaves(80, 30, 0.9, 1) + leaves(12, 104, 1, 1) + leaves(80, 132, 0.8, 1) + leaves(46, 150, 0.9, -1),
        Rt = stalk(-12, 16, U('st')) + stalk(-48, 12, U('s2')) + stalk(-84, 9, U('st')) + leaves(-48, 56, 1.1, -1) + leaves(-84, 96, 0.9, -1) + leaves(-12, 128, 1, -1) + leaves(-48, 158, 0.8, 1);
      return [
        lg('a', [[0, '#E2F5C4'], [0.6, '#F3FBE2'], [1, '#FFFBEA']]) + lg('st', [[0, '#7FD08A'], [0.5, '#4DB36A'], [1, '#2E8A4E']], 'x1="0" y1="0" x2="1" y2="0"') +
        lg('s2', [[0, '#9ADF9E'], [1, '#4CAF68']], 'x1="0" y1="0" x2="1" y2="0"') + lg('lf', [[0, '#8FDB86'], [1, '#3E9E5A']]) + lg('g', [[0, '#C9E9A6'], [1, '#9CD487']]) + lg('p', [[0, '#F4EFE2'], [1, '#D9D0BE']]) +
        fd('h', '#FFFDE8', 0.8) + '<filter id="$bl" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>' + DEPTH_F,
        R(0, 0, w, 240, 0, U('a')) + '<g filter="' + U('bl') + '" opacity=".75">' + far + '</g>' +
        blurG(2, (function () { var s = '', i, x; for (i = 0; i < 6; i++) { x = i < 3 ? 100 + i * 22 : -100 - (i - 3) * 22; s += (i < 3 ? sL : function (kk, oy, t) { return sR(w, kk, oy, t); })(k, 0, R(x - 3.5, -4, 7, 200, 3.5, '#86CC8C') + R(x - 4.2, 40 + i * 13, 8.4, 2.4, 1.2, '#5FAE6C', ' opacity=".6"') + R(x - 4.2, 96 + i * 9, 8.4, 2.4, 1.2, '#5FAE6C', ' opacity=".6"')); } return s; })(), 0.75) +
        Pa('M' + fx(M - 30) + ' 0L' + fx(M - 90) + ' 240H' + fx(M - 40) + 'Z', '#FFFDE0', ' opacity=".35"') + Pa('M' + fx(M + 20) + ' 0L' + fx(M + 70) + ' 240H' + fx(M + 120) + 'Z', '#FFFDE0', ' opacity=".25"') +
        C(M, 40, 120, U('h')) + Pa('M0 184Q' + M + ' 174 ' + w + ' 184V240H0Z', U('g')) + Pa(path0(M, 178), U('p')) +
        E(M - 40, 214, 7, 3, '#BDB4A2', ' opacity=".6"') + E(M + 46, 226, 8, 3.4, '#BDB4A2', ' opacity=".6"') +
        E(M - 6, 192, 9, 3, '#E2DACA') + E(M + 8, 204, 11, 3.6, '#E2DACA') + E(M - 10, 220, 13, 4.2, '#E2DACA') + LN('M' + (M - 14) + ' 191h14M' + (M - 2) + ' 203h18M' + (M - 21) + ' 219h22', '#fff', 1, 0.5) +
        sL(k, 0, L) + sR(w, k, 0, Rt) + tufts(w, 240, '#3E9E5A', '#C9F0A6') +
        (function () { var s = '', i; for (i = 0; i < 9; i++) s += C(fx(w * (0.32 + (i * 0.37) % 0.36)), 40 + (i * 29) % 120, 0.9 + (i % 3) * 0.4, '#FFFDE0', ' opacity=".7"'); return s; })()
      ];
    },
    /* 금문교: 해 질 녘 하늘 + 바다 + 붉은 현수교(탑 둘·주케이블·현수선) + 낮은 안개 + 언덕 */
    goldengate: function (w) {
      var M = w / 2, sq = w < 300, k = sq ? 0.74 : 1, i, hs = '', t, x, y;
      var tR = sq ? w - 46 : w - 78, tL = sq ? 30 : 66, top = sq ? 46 : 40, tLt = sq ? 92 : 84, dk = 140;
      function tower(xc, tp, wd) {
        var b = dk + 12, h = b - tp;
        return R(xc - wd, tp, wd * 0.62, h, 2, U('br')) + R(xc + wd * 0.38, tp, wd * 0.62, h, 2, U('br')) +
          R(xc - wd, tp + h * 0.08, wd * 2, wd * 0.5, 1.5, U('br')) + R(xc - wd, tp + h * 0.36, wd * 2, wd * 0.5, 1.5, U('br')) + R(xc - wd, tp + h * 0.62, wd * 2, wd * 0.45, 1.5, U('br')) +
          R(xc - wd + 1.4, tp + 2, wd * 0.18, h - 4, 1, '#fff', ' opacity=".28"') + R(xc - wd - 1.5, tp - 3, wd * 0.62 + 3, 4, 1.5, '#A8301F') + R(xc + wd * 0.38 - 1.5, tp - 3, wd * 0.62 + 3, 4, 1.5, '#A8301F') +
          LN('M' + fx(xc - wd * 0.7) + ' ' + (tp + 4) + 'V' + (b - 2) + 'M' + fx(xc + wd * 0.7) + ' ' + (tp + 4) + 'V' + (b - 2), '#8E2A1C', 0.9, 0.5);   // 기둥 홈 결
      }
      var cy = dk - 6, P1 = [(tL + tR) / 2, 2 * cy - (tLt + top) / 2];
      for (i = 1; i < 16; i++) { t = i / 16; x = (1 - t) * (1 - t) * tL + 2 * (1 - t) * t * P1[0] + t * t * tR; y = (1 - t) * (1 - t) * tLt + 2 * (1 - t) * t * P1[1] + t * t * top; hs += 'M' + fx(x) + ' ' + fx(y) + 'V' + dk; }
      var cab = 'M' + tL + ' ' + tLt + 'Q' + fx(P1[0]) + ' ' + fx(P1[1]) + ' ' + tR + ' ' + top,
        side = 'M' + tR + ' ' + top + 'Q' + fx(tR + (w - tR) * 0.5) + ' ' + (dk - 30) + ' ' + (w + 6) + ' ' + (dk - 4) + 'M' + tL + ' ' + tLt + 'Q' + fx(tL * 0.5) + ' ' + (dk - 18) + ' -6 ' + (dk - 2);
      return [
        lg('a', [[0, '#7FB8F2'], [0.5, '#FFC9A8'], [1, '#FFE6C9']]) + lg('s', [[0, '#5AA2D6'], [1, '#9AD2EE']]) + lg('br', [[0, '#F0613D'], [1, '#B83322']], 'x1="0" y1="0" x2="1" y2="0"') +
        lg('g', [[0, '#B9DE9C'], [1, '#86C77D']]) + lg('p', [[0, '#F7EFE0'], [1, '#E2D3BC']]) + CLOUD_G + fd('h', '#FFF3DC', 0.8) + fd('sg', '#FFE3A8', 0.9) + '<filter id="$fg" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="2.4"/></filter>' + DEPTH_F,
        R(0, 0, w, 240, 0, U('a')) + sL(k, 0, C(40, 118, 60, U('sg')) + C(40, 118, 16, '#FFF2C8')) + E(M, 130, 160, 70, U('h'), ' opacity=".6"') +
        sL(k, 0, cloud(150, 50, 0.5)) + sR(w, k, 0, cloud(-150, 30, 0.4)) +
        blurG(1, ridge(w, 148, 30, 7, '#B7B4CF'), 0.85) + blurG(1, sR(w, k, 148, skyline(150, 148, 18, 2, '#A9A8C8', ' transform="translate(-150 0)"')), 0.8) +
        Pa('M0 146Q' + fx(w * 0.18) + ' 124 ' + fx(w * 0.36) + ' 142T' + fx(w * 0.74) + ' 136T' + w + ' 144V152H0Z', '#9BB0C6', ' opacity=".75"') +
        R(0, 148, w, 44, 0, U('s')) + LN('M' + fx(w * 0.1) + ' 166h16M' + fx(w * 0.3) + ' 176h12M' + fx(w * 0.7) + ' 170h18M' + fx(w * 0.88) + ' 180h12', '#fff', 1.6, 0.5) +
        R(0, 148, w, 10, 0, '#FFE3C2', ' opacity=".35"') + boat(fx(w * 0.46), 162, 0.5) + boat(fx(w * 0.58), 156, 0.34, '#FFE3D6') +
        tower(tL, tLt, sq ? 5 : 6) + tower(tR, top, sq ? 7 : 9) +
        LN(hs, '#E2553A', 0.9, 0.8) + LN(cab, '#C9422C', sq ? 2.2 : 2.8) + LN(side, '#C9422C', sq ? 2 : 2.6) +
        R(-4, dk, w + 8, 6, 0, '#D64A31') + R(-4, dk + 6, w + 8, 4, 0, '#8E2A1C') + LN('M-4 ' + (dk + 1.4) + 'H' + (w + 4), '#fff', 1.2, 0.4) +
        '<g opacity=".85" filter="' + U('fg') + '">' + sL(k, 0, cloud(30, dk + 14, 0.7) + cloud(110, dk + 20, 0.5)) + sR(w, k, 0, cloud(-30, dk + 18, 0.6)) + '</g>' +
        Pa('M0 192Q' + M + ' 172 ' + w + ' 192V240H0Z', U('g')) + Pa(path0(M, 184), U('p')) + pebbles(M, 200, '#CDBB9E') +
        tufts(w, 238, '#4E9A5E', '#D6F2B8') +
        sL(k, 224, flower(22, 220) + flower(48, 230, '#FFF3A6')) + sR(w, k, 224, flower(-24, 222, '#FFF3A6') + flower(-50, 230))
      ];
    },
    /* 에펠탑(시안 A): 아침 하늘 + 먼 도시 두 겹(멀수록 흐리고 푸르게) + 오른쪽 철탑(격자·층·뒤 빛) + 왼쪽 가로수(명암) + 잔디·길 */
    eiffel: function (w) {
      var M = w / 2, sq = w < 300, k = sq ? 0.74 : 1;
      var EF = 'M-38 0C-28 -26 -18 -56 -10 -96L-6 -146L-2.2 -176H2.2L6 -146L10 -96C18 -56 28 -26 38 0H25C18 -15 9 -23 0 -23C-9 -23 -18 -15 -25 0Z';
      var tw = E(0, -80, 52, 96, '#FFF4E6', ' opacity=".3" filter="' + U('gw') + '"') + Pa(EF, U('tw')) +
        '<g clip-path="' + U('tc') + '">' + R(-40, -180, 80, 180, 0, U('lat')) + R(-40, -180, 24, 180, 0, '#fff', ' opacity=".18"') + '</g>' +
        R(-22, -66, 44, 6, 2, '#5A3A2C') + R(-22, -66, 44, 2, 1, '#E7C7A8', ' opacity=".6"') + R(-13, -106, 26, 5, 2, '#5A3A2C') + R(-7, -150, 14, 4, 1.5, '#5A3A2C') +
        LN('M0 -176V-192', '#5A3A2C', 1.8) + C(0, -193, 1.8, '#FF7A6A');
      function tree(x, y, g, sc) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">' + E(0, 2, 22, 4, '#2F6B43', ' opacity=".25"') + R(-2.5, -14, 5, 16, 2, '#7A5A45') + '<g fill="' + U(g) + '"><circle cx="-10" cy="-22" r="13"/><circle cx="8" cy="-24" r="14"/><circle cx="0" cy="-36" r="13"/></g>' + E(-4, -38, 5, 3, '#fff', ' opacity=".45"') + '</g>'; }
      var far = 'M0 170V150H18V142H30V150H44V136H52V128H56V136H64V150H80V146H96V138C96 128 110 128 110 138V146H124V152H150V144H164V152H200V148H230V140H244V150H270V146H300V156H400V170Z';
      var mid = 'M0 180V162L10 156H40L46 162V180ZM44 180V158L52 152H86L92 158V180ZM90 180V166L96 160H124L130 166V180Z', win = '', i;
      [[14, 166], [24, 166], [34, 166], [56, 162], [66, 162], [76, 162], [100, 170], [112, 170]].forEach(function (p) { win += R(p[0], p[1], 4, 6, 1, '#E9ECFA', ' opacity=".85"'); });
      return [
        lg('a', [[0, '#7DB8F7'], [0.45, '#BFD9FA'], [0.78, '#FFE0E6'], [1, '#FFF1DE']]) + lg('tw', [[0, '#C99A7A'], [0.45, '#9C6E55'], [1, '#6A4636']], 'x1="0" y1="0" x2="1" y2="0"') +
        '<pattern id="$lat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6M0 0H6" stroke="#3E271C" stroke-width=".8" opacity=".55"/></pattern>' +
        lg('far', [[0, '#D8DFF5'], [1, '#E9E6F4']]) + lg('mid', [[0, '#B7C0E6'], [1, '#CFCBE6']]) +
        rg('t1', [[0, '#C8F0A6'], [0.55, '#7CC777'], [1, '#3F8F5A']]) + rg('t2', [[0, '#A7DE95'], [0.6, '#5FAE69'], [1, '#2F7448']]) + lg('g', [[0, '#BFE5A0'], [1, '#86C67B']]) + lg('p', [[0, '#F8EEDD'], [1, '#E5D2B4']]) + CLOUD_G +
        '<filter id="$gw" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="14"/></filter><filter id="$fb"><feGaussianBlur stdDeviation=".8"/></filter>' +
        '<clipPath id="$tc"><path d="' + EF + '"/></clipPath>',
        R(0, 0, w, 240, 0, U('a')) + sL(k, 0, C(96, 70, 17, '#FFF7DE') + cloud(70, 40, 0.8)) + sR(w, k, 0, cloud(-150, 30, 0.55) + cloud(-45, 62, 0.45)) +
        '<g filter="' + U('fb') + '">' + sL(k, 170, Pa(far, U('far'))) + '</g>' + sL(k, 180, Pa(mid, U('mid')) + win) +
        '<g transform="translate(' + (sq ? w - 46 : w - 82) + ' 196) scale(' + (sq ? 0.86 : 1) + ')">' + tw + '</g>' +
        Pa('M0 186Q' + fx(w * 0.3) + ' 172 ' + M + ' 180T' + w + ' 176V240H0Z', U('g')) + Pa(path0(M, 180), U('p')) +
        LN('M' + (M - 14) + ' 190H' + (M + 14) + 'M' + (M - 24) + ' 206H' + (M + 24) + 'M' + (M - 36) + ' 224H' + (M + 36), '#D9C4A2', 1.2, 0.7) +
        sL(k, 200, tree(26, 196, 't2', 1.15) + tree(62, 190, 't1', 0.95) + tree(94, 186, 't1', 0.75) + tree(122, 183, 't2', 0.55)) + sR(w, k, 200, tree(-12, 200, 't2', 1.2)) +
        sL(k, 226, flower(20, 222, '#FF9DB8') + flower(42, 230, '#FFF3A6') + flower(64, 218)) + sR(w, k, 226, flower(-52, 224, '#FF9DB8') + flower(-30, 232) + flower(-16, 218, '#FFF3A6'))
      ];
    },
    /* 그리니치 천문대: 맑은 하늘 + 오른쪽 언덕 위 붉은 벽돌 천문대(돔·시보 공) + 바닥에 금빛 본초 자오선 */
    greenwich: function (w) {
      var M = w / 2, sq = w < 300, k = sq ? 0.74 : 1;
      var bricks = ''; for (var by = -42; by < -6; by += 6) bricks += LN('M-46 ' + by + 'H46', '#7E3326', 0.6, 0.35);
      var obs = R(-46, -46, 92, 46, 3, U('bk')) + bricks + R(-46, -50, 92, 6, 2, '#F4EEE2') + R(-46, -4, 92, 4, 0, '#D9CDB8') +
        R(-36, -38, 12, 20, 6, '#3E4D6E') + R(-6, -38, 12, 20, 6, '#3E4D6E') + R(24, -38, 12, 20, 6, '#3E4D6E') + R(-36, -38, 12, 6, 3, '#fff', ' opacity=".25"') +
        R(-22, -76, 44, 28, 3, U('bk')) + R(-22, -80, 44, 5, 2, '#F4EEE2') + R(-8, -70, 16, 18, 8, '#3E4D6E') +
        Pa('M-18 -80A18 18 0 0 1 18 -80Z', U('dm')) + LN('M-12 -84A14 14 0 0 1 4 -95', '#fff', 1.6, 0.5) + R(-1.2, -102, 2.4, 6, 1, '#7C8AA8') +
        LN('M34 -50V-92', '#6B6F86', 2) + C(34, -96, 6, U('ball')) + C(32, -98, 1.8, '#fff', ' opacity=".7"');
      var trees = puffs([[8, 150, 22], [40, 160, 16], [70, 168, 12]], U('t2')) + puffs([[22, 142, 15], [54, 154, 11]], U('t1'));
      return [
        lg('a', [[0, '#8EC8FF'], [1, '#E8F6FF']]) + CLOUD_G + lg('bk', [[0, '#D9735A'], [1, '#A9473A']]) + lg('dm', [[0, '#DDE8EF'], [1, '#8FA6B8']]) + rg('ball', [[0, '#FF9A8A'], [1, '#D43A2C']]) +
        rg('t1', [[0, '#C9F0A8'], [1, '#62B866']]) + rg('t2', [[0, '#A9E39A'], [1, '#4A9E5E']]) + lg('hl', [[0, '#A8DE8E'], [1, '#6FBF6E']]) + lg('g', [[0, '#C1E8A0'], [1, '#8DCB80']]) + lg('p', [[0, '#F6F0E3'], [1, '#E0D5C2']]) + fd('h', '#ffffff', 0.6) + DEPTH_F +
        treeG(['#D2F3B0', '#86CF7A', '#4A9A5E'], ['#B2E39E', '#62B46C', '#357A4C']),
        R(0, 0, w, 240, 0, U('a')) + C(26, 6, 120, U('h')) + sL(k, 0, cloud(60, 50, 0.7)) + sR(w, k, 0, cloud(-40, 30, 0.45)) +
        blurG(1, skyline(w, 168, 30, 5, '#B9C6DE') + sL(k, 168, R(70, 122, 5, 46, 1, '#B9C6DE') + Pa('M68 122L72.5 112L77 122Z', '#B9C6DE') + E(118, 150, 12, 14, '#B9C6DE')), 0.9) +
        R(0, 166, w, 10, 0, '#8FBEDD', ' opacity=".7"') + LN('M' + fx(w * 0.1) + ' 170h14M' + fx(w * 0.32) + ' 172h10', '#fff', 1.2, 0.6) +
        Pa('M' + fx(w * 0.45) + ' 200C' + fx(w * 0.62) + ' 150 ' + fx(w * 0.78) + ' 128 ' + (w + 4) + ' 124V200Z', U('hl')) +
        '<g transform="translate(' + (sq ? w - 50 : w - 92) + ' ' + (sq ? 146 : 150) + ') scale(' + (sq ? 0.72 : 1) + ')">' + obs + '</g>' + sL(k, 186, trees) +
        Pa('M0 188Q' + M + ' 176 ' + w + ' 190V240H0Z', U('g')) + Pa(path0(M, 182), U('p')) +
        LN('M' + fx(M + 6) + ' 182L' + fx(M - 26) + ' 240', '#E9B23C', 3.2) + LN('M' + fx(M + 6) + ' 182L' + fx(M - 26) + ' 240', '#FFF3C4', 1.2, 0.8) +
        sL(k, 200, tree2(20, 204, 'q2', 0.9) + tree2(46, 196, 'q1', 0.66)) + sR(w, k, 210, tree2(-16, 214, 'q2', 0.8)) + tufts(w, 238, '#4A9E5E', '#D2F2B6') +
        E(M, 150, 130, 84, U('h'), ' opacity=".5"')
      ];
    },
    /* 자유의 여신상: 항구 하늘 + 바다 + 오른쪽 섬 위 받침대·청록 여신상(횃불) + 왼쪽 먼 빌딩 + 갈매기 */
    liberty: function (w) {
      var M = w / 2, sq = w < 300, k = sq ? 0.74 : 1, i, sky = '';
      var hs = [[0, 22], [10, 34], [18, 26], [28, 46], [38, 30], [48, 40], [58, 24], [68, 32], [78, 20]];
      for (i = 0; i < hs.length; i++) sky += R(4 + hs[i][0], 150 - hs[i][1], 9, hs[i][1], 1, '#AFC3D9');
      var st = Pa('M-30 0L-24 -34H24L30 0Z', U('pd')) + R(-26, -40, 52, 7, 2, '#E7DCC6') + R(-20, -66, 40, 27, 2, U('pd')) + R(-24, -70, 48, 5, 2, '#E7DCC6') +
        Pa('M-14 -70L-11 -112C-11 -120 -6 -124 0 -124C6 -124 11 -120 11 -112L14 -70Z', U('cu')) + LN('M-6 -74L-4 -110M2 -74L3 -108', '#3E8A76', 1.2, 0.5) +
        Pa('M-12 -98L-20 -104L-17 -82Z', U('cu')) + R(-24, -106, 9, 13, 1.5, '#5FA894') +
        LN('M9 -114L16 -150', U('cu'), 6.5) + R(12.5, -156, 8, 6, 1.5, '#4E9883') + C(16.5, -162, 8, U('fg')) + Pa('M16.5 -172C11 -164 13 -158 16.5 -157C20 -158 22 -164 16.5 -172Z', U('fl')) +
        C(0, -128, 7.5, U('cu')) + Pa('M-9 -132L-14 -142L-6 -135L-4 -146L0 -136L4 -146L6 -135L14 -142L9 -132Z', '#5FA894') + C(-2.5, -130, 1.6, '#fff', ' opacity=".5"');
      function gull(x, y, g) { return LN('M' + fx(x - 6 * g) + ' ' + y + 'Q' + fx(x - 3 * g) + ' ' + fx(y - 4 * g) + ' ' + x + ' ' + y + 'Q' + fx(x + 3 * g) + ' ' + fx(y - 4 * g) + ' ' + fx(x + 6 * g) + ' ' + y, '#5E6B86', 1.6); }
      return [
        lg('a', [[0, '#7DBEF5'], [1, '#E6F4FF']]) + CLOUD_G + lg('s', [[0, '#4A97D0'], [1, '#88CBEB']]) + lg('pd', [[0, '#F1E7D2'], [1, '#C9B898']]) + lg('cu', [[0, '#9FE0CC'], [1, '#4E9C86']], 'x1="0" y1="0" x2="1" y2="0"') +
        lg('fl', [[0, '#FFF3A0'], [1, '#FFB12E']]) + fd('fg', '#FFD66B', 0.7) + lg('g', [[0, '#BFE5A3'], [1, '#8BCB82']]) + lg('p', [[0, '#F6F0E3'], [1, '#E0D5C2']]) + fd('h', '#ffffff', 0.6) + DEPTH_F,
        R(0, 0, w, 240, 0, U('a')) + C(30, 6, 130, U('h')) + sR(w, k, 0, cloud(-140, 40, 0.5)) + sL(k, 0, cloud(80, 46, 0.6)) +
        blurG(1, skyline(w, 150, 22, 4, '#CBD8EA'), 0.9) + blurG(2, sL(k, 150, sky + (function () { var s = '', i; for (i = 0; i < 14; i++) s += R(6 + (i % 7) * 11 + 2, 150 - 10 - Math.floor(i / 7) * 8, 2, 2.4, 0.4, '#EEF4FB', ' opacity=".9"'); return s; })())) +
        R(0, 148, w, 44, 0, U('s')) + LN('M' + fx(w * 0.12) + ' 164h16M' + fx(w * 0.36) + ' 176h12M' + fx(w * 0.62) + ' 168h14M' + fx(w * 0.86) + ' 182h12', '#fff', 1.6, 0.5) +
        R(0, 148, w, 6, 0, '#E6F4FF', ' opacity=".45"') + boat(fx(w * 0.42), 160, 0.45) +
        '<g transform="translate(' + fx(w * 0.22) + ' 170) scale(.8)">' + Pa('M-16 0H18L14 5H-12Z', '#F4F1EA') + R(-10, -6, 18, 6, 1.5, '#FFB347') + R(-6, -10, 9, 4, 1, '#F4F1EA') + LN('M-18 8h36', '#fff', 1, 0.5) + '</g>' +
        '<g transform="translate(' + (sq ? w - 46 : w - 84) + ' 176) scale(' + (sq ? 0.74 : 0.92) + ')">' + E(0, 2, 44, 8, '#7FB27A') + st + '</g>' +
        gull(fx(w * 0.3), 60, 1) + gull(fx(w * 0.38), 74, 0.7) + gull(fx(w * 0.6), 52, 0.8) +
        Pa('M0 194Q' + M + ' 182 ' + w + ' 194V240H0Z', U('g')) + Pa(path0(M, 188), U('p')) + pebbles(M, 202, '#CDBB9E') + tufts(w, 238, '#4E9A5E', '#D6F2B8') +
        sL(k, 222, flower(20, 220) + flower(44, 230, '#FFF3A6')) + sR(w, k, 222, flower(-22, 222, '#FF9DB8') + flower(-46, 230)) + E(M, 150, 130, 84, U('h'), ' opacity=".45"')
      ];
    },
    /* 아카몬(도쿄대 붉은 문): 가을 하늘 + 왼쪽 주홍 문(검은 기와지붕) + 노란 은행나무 + 돌바닥 + 은행잎 */
    akamon: function (w) {
      var M = w / 2, sq = w < 300, k = sq ? 0.74 : 1, i, lv = '';
      var gate = R(-62, -8, 124, 8, 2, '#BFB6A8') +
        R(-58, -70, 34, 62, 2, U('rd')) + R(24, -70, 34, 62, 2, U('rd')) + R(-24, -70, 48, 62, 0, '#3A2B30') + R(-20, -64, 40, 56, 2, U('dr')) + LN('M0 -64V-8', '#6E2A20', 1.4, 0.6) +
        R(-58, -76, 116, 8, 1.5, '#E25A3A') + R(-60, -70, 4, 62, 1, '#A8321F') + R(56, -70, 4, 62, 1, '#A8321F') +
        R(-54, -60, 26, 3, 1, '#F2C14E', ' opacity=".8"') + R(28, -60, 26, 3, 1, '#F2C14E', ' opacity=".8"') +
        Pa('M-74 -76Q-60 -80 -52 -96H52Q60 -80 74 -76Q60 -72 0 -72Q-60 -72 -74 -76Z', U('rf')) +
        Pa('M-44 -96Q0 -104 44 -96L36 -106Q0 -112 -36 -106Z', U('rf')) + R(-38, -110, 76, 4, 2, '#2A2730') +
        LN('M-66 -77Q0 -73 66 -77', '#fff', 1.2, 0.3) + LN('M-40 -99Q0 -105 40 -99', '#fff', 1, 0.25) +
        LN('M-48 -94L-60 -79M-36 -95L-44 -78M-24 -96L-29 -77M-12 -96L-14 -77M0 -96V-77M12 -96L14 -77M24 -96L29 -77M36 -95L44 -78M48 -94L60 -79', '#0E0C14', 0.8, 0.45);   // 기와 골
      function gk(x, y, g) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + g + ')">' + LN('M0 0V-40', '#8A6A50', 6) + puffs([[0, -58, 26], [-20, -44, 18], [20, -46, 18], [0, -84, 18]], U('gk')) + puffs([[-6, -64, 14], [10, -78, 10]], U('g2')) + '</g>'; }
      var P = [[0.3, 200, 20], [0.42, 222, -30], [0.6, 208, 50], [0.7, 228, -10], [0.2, 230, 70], [0.82, 214, 30], [0.5, 236, -50]];
      for (i = 0; i < P.length; i++) lv += '<path d="M0 0C-4 -2 -6 -6 -5 -9L0 -4L5 -9C6 -6 4 -2 0 0Z" transform="translate(' + fx(w * P[i][0]) + ' ' + P[i][1] + ') rotate(' + P[i][2] + ') scale(1.2)" fill="#F5C33B" opacity=".9"/>';
      return [
        lg('a', [[0, '#A9D6FF'], [1, '#FFF4DE']]) + CLOUD_G + lg('rd', [[0, '#F56E48'], [1, '#C93D27']], 'x1="0" y1="0" x2="1" y2="0"') + lg('dr', [[0, '#D9563A'], [1, '#A8321F']]) + lg('rf', [[0, '#4A4652'], [1, '#22202A']]) +
        rg('gk', [[0, '#FFF1A6'], [0.6, '#FFD54A'], [1, '#E8A51C']]) + rg('g2', [[0, '#FFF8CC'], [1, '#FFD96A']]) + lg('g', [[0, '#E6DCCB'], [1, '#C9BCA6']]) + lg('p', [[0, '#F4EEE3'], [1, '#DCD2C1']]) + fd('h', '#ffffff', 0.6) + DEPTH_F,
        R(0, 0, w, 240, 0, U('a')) + C(30, 6, 130, U('h')) + sR(w, k, 0, cloud(-70, 46, 0.6)) + sL(k, 0, cloud(150, 36, 0.4)) +
        blurG(1, (function () {   // 먼 학교 건물(벽돌·창문) + 시계탑
          var s = R(fx(w * 0.36), 140, fx(w * 0.42), 50, 2, '#D9B9A6') + R(fx(w * 0.52), 112, 26, 78, 2, '#D2AE9A') + Pa('M' + fx(w * 0.52 - 3) + ' 112L' + fx(w * 0.52 + 13) + ' 100L' + fx(w * 0.52 + 29) + ' 112Z', '#B9988A') + C(fx(w * 0.52 + 13), 124, 5, '#F4EEE3'), i;
          for (i = 0; i < 12; i++) s += R(fx(w * 0.38 + (i % 6) * w * 0.065), 150 + Math.floor(i / 6) * 16, 6, 8, 1, '#EEF2F8', ' opacity=".8"');
          return s;
        })(), 0.8) +
        blurG(2, sR(w, k, 190, puffs([[-140, 168, 14], [-124, 162, 12], [-160, 172, 10]], '#F5D25A')) + sL(k, 190, puffs([[150, 170, 12], [166, 166, 9]], '#F5D25A')), 0.85) +
        sR(w, k, 190, gk(-36, 190, 1) + gk(-90, 196, 0.72)) +
        '<g transform="translate(' + (sq ? 54 : 84) + ' 190) scale(' + (sq ? 0.7 : 1) + ')">' + gate + '</g>' + sL(k, 190, gk(4, 196, 0.6)) +
        R(0, 188, w, 52, 0, U('g')) + LN('M0 206H' + w + 'M0 224H' + w, '#B5A892', 1, 0.4) +
        LN('M' + fx(w * 0.1) + ' 188V206M' + fx(w * 0.3) + ' 206V224M' + fx(w * 0.72) + ' 188V206M' + fx(w * 0.9) + ' 206V224M' + fx(w * 0.18) + ' 224V240M' + fx(w * 0.82) + ' 224V240', '#B5A892', 1, 0.35) +
        Pa(path0(M, 188), U('p')) + pebbles(M, 202, '#C9BCA6') +
        sL(k, 236, E(18, 236, 22, 5, '#F5C33B', ' opacity=".7"') + E(14, 233, 12, 3, '#FFE08A', ' opacity=".8"')) + sR(w, k, 236, E(-20, 236, 26, 5, '#F5C33B', ' opacity=".7"') + E(-24, 233, 14, 3, '#FFE08A', ' opacity=".8"')) +
        lv + E(M, 150, 130, 84, U('h'), ' opacity=".45"')
      ];
    },
    /* 홋카이도 목장: 파란 하늘 + 눈 덮인 먼 산 + 초록 목초지 + 오른쪽 붉은 헛간·사일로 + 흰 울타리 + 젖소 */
    ranch: function (w) {
      var M = w / 2, sq = w < 300, k = sq ? 0.74 : 1;
      var barn = Pa('M-34 0V-40L-22 -60H22L34 -40V0Z', U('rb')) + Pa('M-38 -38L-24 -62H24L38 -38L34 -40L22 -58H-22L-34 -40Z', '#F4F1EA') +
        R(-14, -34, 28, 34, 1, '#7A2418') + LN('M-14 -34L14 0M14 -34L-14 0', '#F4F1EA', 2.2) + R(-14, -34, 28, 34, 1, 'none', ' stroke="#F4F1EA" stroke-width="2.2"') +
        R(-6, -52, 12, 8, 1, '#F4F1EA') + R(-30, -30, 9, 9, 1, '#F4F1EA') + R(21, -30, 9, 9, 1, '#F4F1EA') +
        LN('M-26 -38V-2M-20 -38V-2M20 -38V-2M26 -38V-2', '#7A2418', 0.7, 0.45) +
        R(38, -70, 18, 70, 9, U('si')) + Pa('M38 -61A9 9 0 0 1 56 -61Z', '#8C94A8') + LN('M40 -50H54M40 -36H54M40 -22H54', '#7F879A', 1, 0.5);
      function fence(x0, x1, y) { var o = LN('M' + x0 + ' ' + (y - 10) + 'H' + x1 + 'M' + x0 + ' ' + (y - 4) + 'H' + x1, '#FFFFFF', 2.4), x; for (x = x0; x <= x1; x += 16) o += R(x - 1.6, y - 14, 3.2, 15, 1, '#FFFFFF') + R(x - 1.6, y - 14, 3.2, 3, 1, '#C9C3B8'); return o; }
      function cow(x, y, g) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + g + ')">' + E(0, 0, 9, 5.2, '#FFFFFF', ' stroke="#3A3A44" stroke-width=".8"') + E(-3, -1, 3, 2.2, '#2E2E38') + E(4, 1.5, 2.4, 1.8, '#2E2E38') + E(9.6, -2.6, 3.4, 2.6, '#FFFFFF', ' stroke="#3A3A44" stroke-width=".8"') + R(-6, 3.5, 1.6, 4, 0.6, '#3A3A44') + R(4.5, 3.5, 1.6, 4, 0.6, '#3A3A44') + '</g>'; }
      function snow(cx, cy, s) { return Pa('M' + fx(cx - s) + ' ' + fx(cy + s * 0.7) + 'L' + cx + ' ' + cy + 'L' + fx(cx + s) + ' ' + fx(cy + s * 0.7) + 'L' + fx(cx + s * 0.4) + ' ' + fx(cy + s * 0.5) + 'L' + fx(cx - s * 0.2) + ' ' + fx(cy + s * 0.9) + 'Z', '#FFFFFF'); }
      return [
        lg('a', [[0, '#5AA9F2'], [0.6, '#A8D8FF'], [1, '#E2F4FF']]) + CLOUD_G + lg('mt', [[0, '#9AA6D6'], [1, '#7884BE']]) + lg('f1', [[0, '#BDE89C'], [1, '#8CD078']]) + lg('f2', [[0, '#A6E08A'], [1, '#5DB866']]) +
        lg('rb', [[0, '#E2553F'], [1, '#A8301F']], 'x1="0" y1="0" x2="1" y2="0"') + lg('si', [[0, '#D7DCE8'], [1, '#9AA3B8']], 'x1="0" y1="0" x2="1" y2="0"') + lg('p', [[0, '#F3ECDB'], [1, '#DCCFB6']]) + fd('h', '#ffffff', 0.6) + DEPTH_F + lg('pp', [[0, '#7CC07A'], [1, '#3F8A55']], 'x1="0" y1="0" x2="1" y2="0"') +
        rg('hb', [[0, '#FFF1C0'], [0.7, '#F2D27A'], [1, '#D9AE52']], 'cx=".4" cy=".4" r=".7"'),
        R(0, 0, w, 240, 0, U('a')) + C(26, 6, 130, U('h')) + sL(k, 0, cloud(70, 44, 0.8)) + sR(w, k, 0, cloud(-120, 30, 0.5)) +
        blurG(1, ridge(w, 128, 40, 8, '#C3CBEA') + Pa('M' + fx(w * 0.62) + ' 92l8 6 -4 0 -4 4 -4 -4 -4 0z', '#FFFFFF', ' opacity=".7"'), 0.9) +
        Pa('M0 140L' + fx(w * 0.14) + ' 96L' + fx(w * 0.26) + ' 118L' + fx(w * 0.42) + ' 82L' + fx(w * 0.6) + ' 124L' + fx(w * 0.78) + ' 100L' + w + ' 132V150H0Z', U('mt')) +
        snow(fx(w * 0.14), 96, 10) + snow(fx(w * 0.42), 82, 14) + snow(fx(w * 0.78), 100, 10) +
        Pa('M0 150Q' + fx(w * 0.3) + ' 128 ' + fx(w * 0.6) + ' 146T' + w + ' 140V200H0Z', U('f1')) +
        blurG(2, (function () { var s = '', i; for (i = 0; i < 7; i++) s += cedar(fx(w * (0.04 + i * 0.045)), 150 - (i % 2) * 2, 0.42 + (i % 3) * 0.05, U('pp')); return s; })()) +
        LN('M' + fx(w * 0.08) + ' 166Q' + fx(w * 0.3) + ' 158 ' + fx(w * 0.6) + ' 170M' + fx(w * 0.02) + ' 180Q' + fx(w * 0.3) + ' 172 ' + fx(w * 0.7) + ' 184', '#9CD486', 2, 0.6) +
        cow(fx(w * 0.3), 150, 0.9) + cow(fx(w * 0.38), 156, 0.75) +
        sL(k, 172, '<g transform="translate(100 170)">' + E(0, 3, 11, 2.6, '#5A8A4A', ' opacity=".3"') + C(0, -5, 8, U('hb')) + LN('M-5 -5a5 5 0 0 1 10 0M-2.5 -5a2.5 2.5 0 0 1 5 0', '#C89A45', 0.8, 0.7) + '</g>') +
        '<g transform="translate(' + (sq ? w - 50 : w - 84) + ' 170) scale(' + (sq ? 0.72 : 1) + ')">' + barn + '</g>' +
        Pa('M0 184Q' + M + ' 172 ' + w + ' 186V240H0Z', U('f2')) +
        sL(k, 190, fence(6, 104, 190)) + sR(w, k, 190, fence(-104, -6, 192)) + Pa(path0(M, 182), U('p')) + pebbles(M, 198, '#CDBB9E') + tufts(w, 238, '#3F9A55', '#D2F2B6') +
        sL(k, 216, flower(24, 214) + flower(56, 224, '#FFF3A6')) + sR(w, k, 216, flower(-26, 216, '#FFF3A6') + flower(-60, 226)) +
        E(M, 150, 130, 84, U('h'), ' opacity=".45"')
      ];
    }
  };
  /* 그림 안 배경 판 바닥 그림자: 공용 gGround 는 사이트 다크 모드를 따라가므로 배경마다 고정색으로 따로 */
  function groundShadowBg(c, id) {
    var col = DARKBG[id] ? '#05061C' : '#3A2A5E', o = DARKBG[id] ? 0.5 : 0.26;
    return '<g class="hm-sh"><ellipse cx="110" cy="217" rx="88" ry="15" fill="url(#$gG)"/>' +
      '<ellipse cx="110" cy="215" rx="54" ry="6" fill="' + col + '" opacity="' + fx(o + 0.06) + '"' + (c.q === 'hi' ? ' filter="url(#@fSoft)"' : '') + '/></g>';
  }
  function bgDefs(id, vb) {
    var col = DARKBG[id] ? '#05061C' : '#3A2A5E', o = DARKBG[id] ? 0.5 : 0.26;
    return '<radialGradient id="$gG"><stop offset="0" stop-color="' + col + '" stop-opacity="' + o + '"/><stop offset="1" stop-color="' + col + '" stop-opacity="0"/></radialGradient>' +
      '<clipPath id="$cpBg"><rect x="' + vb[0] + '" y="' + vb[1] + '" width="' + vb[2] + '" height="' + vb[3] + '" rx="' + fx(vb[2] * 0.15) + '"/></clipPath>';
  }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  /* 시안 A 「깊이감 일러스트」(2026-12-01 선생님 선택): 모든 배경 위에 햇살(낮) · 지평선 안개 · 비네트 · 종이 결을 얹음.
   * lite = 꾸미기 칸 아이콘처럼 작을 때 — 결(필터)은 빼서 가볍게 */
  function scene(id, w, lite) {
    var sc = SCENE[id](w), dk = !!DARKBG[id], M = w / 2, sx = fx(w * 0.2);
    var defs = sc[0] +
      '<radialGradient id="$aSun" cx="' + fx(sx / w) + '" cy=".22" r=".6"><stop offset="0" stop-color="#FFFBEA" stop-opacity=".55"/><stop offset=".4" stop-color="#FFF1D2" stop-opacity=".18"/><stop offset="1" stop-color="#FFF1D2" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="$aHz" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + (dk ? '#B9A6F0' : '#FFFFFF') + '" stop-opacity="0"/><stop offset=".5" stop-color="' + (dk ? '#B9A6F0' : '#FFFFFF') + '" stop-opacity="' + (dk ? 0.16 : 0.34) + '"/><stop offset="1" stop-color="' + (dk ? '#B9A6F0' : '#FFFFFF') + '" stop-opacity="0"/></linearGradient>' +
      '<radialGradient id="$aVg" cx=".5" cy=".55" r=".78"><stop offset=".58" stop-color="' + (dk ? '#05061C' : '#2B1F4A') + '" stop-opacity="0"/><stop offset="1" stop-color="' + (dk ? '#05061C' : '#2B1F4A') + '" stop-opacity="' + (dk ? 0.34 : 0.2) + '"/></radialGradient>' +
      '<filter id="$aBl" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur stdDeviation="6"/></filter>' +
      (lite ? '' : '<filter id="$aGr" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ' + (dk ? 0.09 : 0.07) + ' 0"/></filter>');
    var rays = dk ? '' : R(0, 0, w, 240, 0, U('aSun')) +
      '<g opacity=".22" fill="#FFFBEA" filter="' + U('aBl') + '">' + Pa('M' + sx + ' -10L' + fx(sx - 90) + ' 240H' + fx(sx - 40) + 'Z', '#FFFBEA') + Pa('M' + sx + ' -10L' + fx(sx + 30) + ' 240H' + fx(sx + 80) + 'Z', '#FFFBEA') + Pa('M' + sx + ' -10L' + fx(sx + 150) + ' 240H' + fx(sx + 185) + 'Z', '#FFFBEA') + '</g>';
    var haze = E(M, 172, fx(w * 0.62), 20, U('aHz'), ' filter="' + U('aBl') + '"');
    return [defs, sc[1] + haze + rays + R(0, 0, w, 240, 0, U('aVg')) + (lite ? '' : R(0, 0, w, 240, 0, '#000', ' filter="' + U('aGr') + '"'))];
  }
  function backdrop(id, opts) {
    opts = opts && typeof opts === 'object' ? opts : {};
    id = id == null ? '' : String(id);
    if (id === 'none' || !has(VALID.bg, id) || !has(SCENE, id)) return '';
    var w = opts.square ? 240 : 400, sc = scene(id, w), I = 'hm' + (++seq) + '-';
    return finish('<svg xmlns="' + SVGNS + '" class="hm-bd" data-bg="' + id + '" data-tone="' + (DARKBG[id] ? 'dark' : 'light') + '" viewBox="0 0 ' + w + ' 240" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" style="display:block" aria-hidden="true" focusable="false">' +
      '<defs>' + sc[0] + '</defs>' + sc[1] + '</svg>', P, I);
  }

  /* 눈: 진한 구슬 + 아래쪽 반사 + 하이라이트 2개(작을 때는 1개 크게) */
  function eyeBall(c, cx, cy, rx, ry) {
    var s = '';
    if (c.q === 'hi') s += '<ellipse cx="' + cx + '" cy="' + fx(cy + 2) + '" rx="' + fx(rx + 1.2) + '" ry="' + fx(ry + 1.2) + '" fill="#2B1F6B" opacity=".2" filter="url(#@fSoft)"/>';
    s += '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" fill="url(#@gEye)"/>';
    if (c.q === 'lo') return s + '<ellipse cx="' + fx(cx - rx * 0.28) + '" cy="' + fx(cy - ry * 0.32) + '" rx="' + fx(rx * 0.46) + '" ry="' + fx(ry * 0.4) + '" fill="#fff"/>';
    return s + '<ellipse cx="' + cx + '" cy="' + fx(cy + ry * 0.44) + '" rx="' + fx(rx * 0.56) + '" ry="' + fx(ry * 0.27) + '" fill="#9A8DF0" opacity=".5"/>' +
      '<ellipse cx="' + fx(cx - rx * 0.3) + '" cy="' + fx(cy - ry * 0.36) + '" rx="' + fx(rx * 0.42) + '" ry="' + fx(ry * 0.37) + '" fill="#fff" transform="rotate(-18 ' + fx(cx - rx * 0.3) + ' ' + fx(cy - ry * 0.36) + ')"/>' +
      '<circle cx="' + fx(cx + rx * 0.36) + '" cy="' + fx(cy + ry * 0.34) + '" r="' + fx(rx * 0.19) + '" fill="#fff" opacity=".95"/>';
  }

  /* ════ 3. 몽글이 한 마리 (몸 → 얼굴 → 안경 → 모자 → 키링 → 소지품) ════ */
  function figure(st, c, expr) {
    var k = st.body, col = COL[k], lo = c.q === 'lo';
    var F = ' fill="url(#@gF-' + k + ')"' + fl(c, 'S');
    var armsBack = '', armsFront = '';
    if (expr === 'happy') armsBack = '<ellipse cx="22" cy="108" rx="12" ry="19" transform="rotate(-40 22 108)"' + F + '/><ellipse cx="198" cy="108" rx="12" ry="19" transform="rotate(40 198 108)"' + F + '/>';
    else if (expr === 'wow') armsBack = '<ellipse cx="18" cy="128" rx="12" ry="18" transform="rotate(-62 18 128)"' + F + '/><ellipse cx="202" cy="128" rx="12" ry="18" transform="rotate(62 202 128)"' + F + '/>';
    else {
      var A = '<ellipse cx="37" cy="154" rx="11.5" ry="14.5" transform="rotate(18 37 154)"/><ellipse cx="183" cy="154" rx="11.5" ry="14.5" transform="rotate(-18 183 154)"/>';
      armsFront = (lo ? '' : '<g clip-path="url(#$cpBody)"><g transform="translate(3 6)" fill="' + col.sh + '" opacity=".34"' + (c.q === 'hi' ? ' filter="url(#@fSoft)"' : '') + '>' + A + '</g></g>') +
        '<g' + F + '>' + A + '</g>' + hl(31, 145, 4, 2.4, -30, 0.7) + hl(179, 145, 4, 2.4, -30, 0.55);
    }
    var sprout = st.hat !== 'none' ? '' :
      '<path d="M110 52Q108 41 112 33" stroke="#3FBF83" stroke-width="' + sw(c, 4.5) + '" stroke-linecap="round" fill="none"/>' +
      '<path d="M112 34C100 33 91 26 90 15C103 15 112 23 112 34Z" fill="url(#@gLeaf)"' + fl(c, 'S') + '/>' +
      '<path d="M112 34C113 22 123 14 137 15C137 28 126 35 112 34Z" fill="url(#@gLeaf)"' + fl(c, 'S') + '/>' +
      hl(97, 21, 4, 2, 40, 0.7) + hl(127, 20, 4, 2, -40, 0.6);
    var er = lo ? [14, 16.5] : [12.5, 15], ew = lo ? [15, 18.5] : [13.5, 17];
    var eyes;
    if (expr === 'happy') eyes = '<path d="M70 140Q83 121 96 140M124 140Q137 121 150 140" stroke="#2A2350" stroke-width="' + sw(c, 6.5) + '" stroke-linecap="round" fill="none"/>';
    else if (expr === 'wow') eyes = '<g class="hm-eyes">' + eyeBall(c, 83, 136, ew[0], ew[1]) + eyeBall(c, 137, 136, ew[0], ew[1]) + '</g>' +
      '<path d="M70 108Q81 100 93 105M127 105Q139 100 150 108" stroke="#2A2350" stroke-width="' + sw(c, 4) + '" stroke-linecap="round" fill="none" opacity=".85"/>';
    else eyes = '<g class="hm-eyes">' + eyeBall(c, 83, 136, er[0], er[1]) + eyeBall(c, 137, 136, er[0], er[1]) + '</g>';
    var mouth;
    if (expr === 'happy') mouth = '<path d="M96 154Q110 149 124 154Q123 174 110 174Q97 174 96 154Z" fill="#3A2458"/><ellipse cx="110" cy="168" rx="7" ry="4" fill="#FF7E9D"/><path d="M101 155Q110 152.5 119 155" stroke="#fff" stroke-opacity=".35" stroke-width="1.6" fill="none" stroke-linecap="round"/>';
    else if (expr === 'wow') mouth = '<ellipse cx="110" cy="164" rx="8" ry="10" fill="#3A2458"/><ellipse cx="110" cy="169" rx="5" ry="3.5" fill="#FF7E9D"/>';
    else mouth = '<path d="M101 157Q110 166 119 157" stroke="#2A2350" stroke-width="' + sw(c, 4.5) + '" stroke-linecap="round" fill="none"/>';

    /* 어두운 몸(나이트): 눈·입 뒤에 밝은 테를 깔아 얼굴이 묻히지 않게 */
    var halo = '';
    if (col.dk) {
      var HC = ' fill="none" stroke="#DCE2FF" stroke-opacity=".55" stroke-linecap="round"';
      if (expr === 'happy') halo = '<path d="M70 140Q83 121 96 140M124 140Q137 121 150 140"' + HC + ' stroke-width="' + sw(c, 10) + '"/>' +
        '<path d="M96 154Q110 149 124 154Q123 174 110 174Q97 174 96 154Z"' + HC + ' stroke-width="3.5"/>';
      else {
        var hr = expr === 'wow' ? ew : er;
        halo = '<ellipse cx="83" cy="136" rx="' + fx(hr[0] + 2.4) + '" ry="' + fx(hr[1] + 2.4) + '" fill="#DCE2FF" opacity=".45"/><ellipse cx="137" cy="136" rx="' + fx(hr[0] + 2.4) + '" ry="' + fx(hr[1] + 2.4) + '" fill="#DCE2FF" opacity=".45"/>' +
          (expr === 'wow' ? '<ellipse cx="110" cy="164" rx="10" ry="12" fill="#DCE2FF" opacity=".45"/>' : '<path d="M101 157Q110 166 119 157"' + HC + ' stroke-width="' + sw(c, 8) + '"/>');
      }
    }
    var bodyF = c.q === 'hi' ? ' filter="url(#@fB-' + k + ')"' : c.q === 'mid' ? ' filter="url(#@fBm-' + k + ')"' : '';
    var rim = c.q === 'hi' ? '<path d="' + BODY + '" fill="none" stroke="url(#@gRim-' + k + ')" stroke-width="16" filter="url(#@fRim)" opacity=".9"/>' : '';
    var feetShade = lo ? '' : '<g clip-path="url(#$cpFeet)"><ellipse cx="110" cy="196" rx="72" ry="9" fill="' + col.sh + '" opacity=".5"' + (c.q === 'hi' ? ' filter="url(#@fSoft)"' : '') + '/></g>';
    var rare = k === 'butter' || col.iri ? glint(c, 160, 70, 7) + glint(c, 50, 118, 4) : '';
    /* 별 상점 몸: 그라데이션 위 입체 음영 · 오로라 무지갯빛 띠 · 어두운 몸의 다크 모드 윤곽 */
    var over = col.g ? '<path d="' + BODY + '" fill="url(#@gS-' + k + ')"/>' : '';
    var iri = col.iri && !lo ? '<rect x="20" y="40" width="180" height="176" fill="url(#@gIri)"/>' : '';
    var dkOl = col.dk ? ol('<path d="' + BODY + '"/>' + FEET) : '';

    /* 작을 때 비율 보정: 안경 살짝 크게, 키링 크게·몸 쪽으로 */
    var gT = lo ? ' transform="translate(110 136) scale(1.06) translate(-110 -136)"' : '';
    var cT = lo ? 'translate(2 3) translate(182 164) scale(1.4) translate(-182 -164)' : c.q === 'mid' ? 'translate(4 5) translate(182 164) scale(1.15) translate(-182 -164)' : 'translate(5 6)';
    var g = st.glasses !== 'none' ? GLASSES[st.glasses](c) : '';
    var h = st.hat !== 'none' ? HAT[st.hat](c) : '';
    var ch = st.charm !== 'none' ? RING + CHARM[st.charm](c) : '';
    /* 소지품이 없으면 층 자체를 안 넣음(예전 그림과 글자 하나 안 달라지게) */
    var hd = st.hand !== 'none' ? handLayer(st, c, expr, F) : '';

    return '<g class="hm-fig">' +
      '<g class="hm-l-body">' + dkOl + armsBack +
        '<g' + F + '>' + FEET + '</g>' + feetShade +
        hl(78, 202, 5, 2.4, 0, 0.6) + hl(130, 202, 5, 2.4, 0, 0.5) + sprout +
        '<path d="' + BODY + '" fill="url(#@gB-' + k + ')"' + bodyF + '/>' + over +
        '<g clip-path="url(#$cpBody)">' + iri + '<ellipse cx="110" cy="216" rx="90" ry="36" fill="url(#@gAO-' + k + ')"/>' + rim + '</g>' +
        hl(80, 86, 25, 13, -30, 0.88) + dot(67, 86, 4.6, 0.92) + dot(78, 73, 2.3, 0.8) + rare +
      '</g>' +
      '<g class="hm-l-face">' +
        '<ellipse cx="58" cy="160" rx="13" ry="8" fill="url(#@gCheek)"/><ellipse cx="162" cy="160" rx="13" ry="8" fill="url(#@gCheek)"/>' +
        armsFront + halo + eyes + mouth +
      '</g>' +
      '<g class="hm-l-glasses hm-p-glasses"' + gT + '>' + cast(c, 'glasses', st.glasses) + g + '</g>' +
      '<g class="hm-l-hat hm-p-hat">' + cast(c, 'hat', st.hat) + h + '</g>' +
      '<g class="hm-l-charm" transform="' + cT + '"><g class="hm-p-charm">' + ch + '</g></g>' + hd +
      '</g>';
  }
  function instDefs(hood, armOut) {
    return '<clipPath id="$cpBody"><path d="' + BODY + '"/></clipPath><clipPath id="$cpFeet">' + FEET + '</clipPath>' +
      (hood ? '<mask id="$mHood" maskUnits="userSpaceOnUse" x="0" y="0" width="220" height="240"><rect width="220" height="240" fill="#fff"/><ellipse cx="110" cy="140" rx="62" ry="54" fill="#000"/></mask>' : '') +
      /* 든 팔(happy·wow)을 물건 위에 다시 그릴 때 쓰는 「몸 바깥」 자르기 */
      (armOut ? '<clipPath id="$cpOut"><path clip-rule="evenodd" d="M-80 -80H300V320H-80Z' + BODY + '"/></clipPath>' : '');
  }
  function groundShadow(c) {
    return '<g class="hm-sh"><ellipse cx="110" cy="217" rx="88" ry="15" fill="url(#@gGround)"/>' +
      '<ellipse cx="110" cy="215" rx="54" ry="6" style="fill:var(--hm-gnd,#2B1F6B);opacity:var(--hm-ct,.3)"' + (c.q === 'hi' ? ' filter="url(#@fSoft)"' : '') + '/></g>';
  }
  function tier(px) { return !px || px >= 96 ? 'hi' : px >= 44 ? 'mid' : 'lo'; }

  /* ════ 4. 공개 함수 ════ */
  function svg(state, size, opts) {
    opts = opts && typeof opts === 'object' ? opts : {};
    var st = norm(state), px = num(size), id = ++seq, I = 'hm' + id + '-';
    var c = { q: tier(px) };
    var expr = opts.expr === 'happy' || opts.expr === 'wow' ? opts.expr : 'base';
    var shadow = opts.shadow !== false;
    var anim = opts.anim == null ? (!px || px >= 64) : !!opts.anim;
    var vb = shadow ? [-7, 2, 234, 234] : [-2, 2, 224, 224];
    var held = st.hand !== 'none', bgOn = opts.bg === true && st.bg !== 'none', sc = bgOn ? scene(st.bg, 240, px > 0 && px < 120) : null;
    var ox = fx((110 - vb[0]) / vb[2] * 100), oy = fx((214 - vb[1]) / vb[3] * 100);
    var style = (px ? '' : 'width:100%;height:auto;') + 'transform-origin:' + ox + '% ' + oy + '%' +
      (anim ? ';--hm-d:' + fx(-((id * 0.83) % 3.2)) + 's;--hm-d2:' + fx(-((id * 1.37) % 5.2)) + 's' : '');
    if (hasDOM && !opts.standalone) mount();
    var s = '<svg xmlns="' + SVGNS + '" class="hm hm-' + c.q + (anim ? ' hm-a' : '') + (bgOn ? ' hm-wbg' + (DARKBG[st.bg] ? ' hm-wbg-dk' : '') : '') + '" viewBox="' + vb.join(' ') + '"' +
      (px ? ' width="' + px + '" height="' + px + '"' : '') + ' style="' + style + '" role="img" aria-label="' + esc(opts.label || '몽글이') + '" focusable="false">' +
      '<defs>' + instDefs(st.hat === 'hood', held && expr !== 'base') + (bgOn ? bgDefs(st.bg, vb) + sc[0] : '') + (opts.standalone ? sharedDefs() + (held ? handDefs() : '') : '') + '</defs>' +
      /* 배경 판: viewBox 전체(둥근 모서리로 자름). 240 기준 그림을 viewBox 크기로 맞춤 */
      (bgOn ? '<g class="hm-l-bg" clip-path="url(#$cpBg)"><g transform="translate(' + vb[0] + ' ' + vb[1] + ') scale(' + (+(vb[2] / 240 + 0.0005).toFixed(4)) + ')">' + sc[1] + '</g></g>' +
          '<g class="hm-act">' + (shadow ? groundShadowBg(c, st.bg) : '') + figure(st, c, expr) + '</g>'
        : (shadow ? groundShadow(c) : '') + figure(st, c, expr)) + '</svg>';
    return finish(s, opts.standalone ? I : P, I);
  }

  function avatar(state, size, opts) {
    opts = opts && typeof opts === 'object' ? opts : {};
    var px = num(size) || 40;
    if (opts.show === false) {
      var t = opts.initial == null ? '' : String(opts.initial).trim();
      var ch = t ? Array.from(t)[0] : '?';
      if (hasDOM) mount();
      return '<span class="hm-ini" role="img" aria-label="' + esc(ch + ' (캐릭터 끔)') + '" style="width:' + px + 'px;height:' + px + 'px;font-size:' + fx(px * 0.44) + 'px">' + esc(ch) + '</span>';
    }
    return svg(state, px, { expr: opts.expr, anim: opts.anim === true, shadow: opts.shadow === true, label: opts.label, bg: opts.bg === true });
  }

  /* 꾸미기 칸용 아이템 그림 (정사각) */
  var BOX = {
    hat: { cap: [40, 12, 148, 88], beanie: [34, 0, 152, 104], crown: [44, 12, 132, 82], headphone: [4, 30, 212, 128], hood: [16, 10, 188, 186], bucket: [14, 24, 192, 96],
      beret: [26, 10, 172, 88], beretstar: [26, 10, 172, 88], ribbon: [50, 20, 120, 72], bearear: [28, 30, 164, 84], catear: [28, 16, 164, 96], bunnyear: [28, 0, 164, 112] },
    glasses: { round: [54, 108, 112, 58], sun: [52, 114, 116, 46], square: [52, 112, 116, 48], star: [48, 100, 124, 72], heart: [54, 112, 112, 50],
      monocle: [110, 108, 62, 88], goggle: [28, 112, 164, 48], threed: [50, 113, 120, 46], cateye: [46, 106, 128, 52] },
    charm: { star: [164, 152, 52, 62], heart: [164, 152, 52, 62], bolt: [164, 152, 52, 62], chain: [166, 152, 44, 80], fuji: [164, 152, 52, 66], sakura: [164, 152, 52, 66],
      clover: [164, 152, 52, 66], onigiri: [164, 152, 52, 66], strawberry: [164, 152, 52, 66], taiyaki: [164, 152, 54, 64],
      dango: [164, 152, 52, 66], daruma: [164, 152, 52, 66], donut: [164, 152, 52, 66], paw: [164, 152, 52, 66], moon: [164, 152, 52, 66], rainbow: [164, 152, 52, 66], macaron: [164, 152, 52, 66], mikan: [164, 152, 52, 66] },
    /* 소지품: 손 기준 좌표(HAND), 아이콘 기울기(HANDP[2])를 준 뒤의 상자 */
    hand: { pencil: [-36, -48, 62, 82], book: [-19, -27, 39, 61], trophy: [-26, -60, 52, 73], balloon: [-23, -81, 38, 83], icecream: [-17, -51, 34, 79], bubbletea: [-17, -55, 34, 79],
      passport: [-17, -24, 35, 47], lightstick: [-20, -48, 40, 78],
      umbrella: [-32, -68, 64, 97], bouquet: [-20, -54, 40, 74], camera: [-26, -38, 52, 58], globe: [-23, -41, 40, 64], uchiwa: [-23, -57, 46, 79], magnifier: [-14, -52, 42, 76], wordcard: [-18, -41, 36, 59], tumbler: [-15, -65, 30, 90] }
  };
  function icon(kind, id, size) {
    kind = kind === 'color' ? 'body' : String(kind);
    id = id == null ? '' : String(id);
    if (VALID[kind] && ALIAS[kind] && Object.prototype.hasOwnProperty.call(ALIAS[kind], id)) id = ALIAS[kind][id];
    var px = num(size), I = 'hm' + (++seq) + '-', c ={ q: tier(px) }, art = '', vb, xdefs = '';
    var ok = VALID[kind] && Object.prototype.hasOwnProperty.call(VALID[kind], id);
    if (ok && kind === 'body') {
      var bc = COL[id];
      art = '<ellipse cx="110" cy="212" rx="70" ry="10" fill="url(#@gGround)"/>' + (bc.dk ? ol('<path d="' + BODY + '"/>') : '') + '<path d="' + BODY + '" fill="url(#@gB-' + id + ')"' + (c.q === 'hi' ? ' filter="url(#@fB-' + id + ')"' : c.q === 'mid' ? ' filter="url(#@fBm-' + id + ')"' : '') + '/>' +
        (bc.g ? '<path d="' + BODY + '" fill="url(#@gS-' + id + ')"/>' : '') +
        '<g clip-path="url(#$cpBody)">' + (bc.iri && c.q !== 'lo' ? '<rect x="20" y="40" width="180" height="176" fill="url(#@gIri)"/>' : '') + '<ellipse cx="110" cy="216" rx="90" ry="36" fill="url(#@gAO-' + id + ')"/>' + (c.q === 'hi' ? '<path d="' + BODY + '" fill="none" stroke="url(#@gRim-' + id + ')" stroke-width="16" filter="url(#@fRim)" opacity=".9"/>' : '') + '</g>' +
        hl(80, 86, 25, 13, -30, 0.9) + dot(67, 86, 4.6, 0.9) + (id === 'butter' || bc.iri ? glint(c, 160, 70, 8) : '');
      vb = [20, 38, 180, 180];
    } else if (ok && id !== 'none' && kind === 'bg') {
      /* 배경: 정사각 판을 둥근 네모로 잘라 낸 축소판 */
      var sc = scene(id, 240, true);
      xdefs = sc[0] + '<clipPath id="$cpBg"><rect x="8" y="8" width="224" height="224" rx="46"/></clipPath>';
      art = '<g clip-path="url(#$cpBg)">' + sc[1] + '</g><rect x="8" y="8" width="224" height="224" rx="46" fill="none" stroke="#2B1F6B" stroke-opacity=".14" stroke-width="2.5"/>';
      vb = [0, 0, 240, 240];
    } else if (ok && id !== 'none') {
      var b = BOX[kind][id];
      art = kind === 'hat' ? HAT[id](c) : kind === 'glasses' ? GLASSES[id](c) : kind === 'hand' ? '<g transform="rotate(' + HANDP[id][2] + ')">' + HAND[id](c, 'icon') + '</g>' : RING + CHARM[id](c);
      var side = Math.max(b[2], b[3]) * 1.06;
      vb = [fx(b[0] + b[2] / 2 - side / 2), fx(b[1] + b[3] / 2 - side / 2), fx(side), fx(side)];
    } else {
      art = '<circle cx="30" cy="30" r="15" fill="none" stroke="url(#@gSilver)" stroke-width="5"/><path d="M20 40L40 20" stroke="#B5B0CC" stroke-width="5" stroke-linecap="round"/>';
      vb = [0, 0, 60, 60];
    }
    if (hasDOM) mount();
    var name = ok ? VALID[kind][id].name : '';
    return finish('<svg xmlns="' + SVGNS + '" class="hm hm-icon hm-' + c.q + '" viewBox="' + vb.join(' ') + '"' + (px ? ' width="' + px + '" height="' + px + '"' : ' style="width:100%;height:auto"') +
      ' role="img" aria-label="' + esc(name || '없음') + '" focusable="false"><defs>' + instDefs(kind === 'hat' && id === 'hood') + xdefs + '</defs>' + art + '</svg>', P, I);
  }

  var CSS =
    'svg.hm{display:block;overflow:visible;flex:none}' +
    ':root{--hm-gnd:#2B1F6B;--hm-gnd-o:.26;--hm-ct:.3}' +
    'html[data-theme="dark"]{--hm-gnd:#000;--hm-gnd-o:.5;--hm-ct:.5}' +
    'html[data-theme="dark"] svg.hm .hm-ol{stroke:rgba(214,208,255,.42);stroke-width:4px}' +
    'html[data-theme="dark"] svg.hm .hm-ed{stroke:#9A96C4}' +
    'svg.hm.hm-a{animation:hm-squish 3.2s ease-in-out var(--hm-d,0s) infinite}' +
    'svg.hm .hm-eyes,svg.hm .hm-tw{transform-box:fill-box;transform-origin:center}' +
    'svg.hm.hm-a .hm-eyes{animation:hm-blink 5.2s linear var(--hm-d2,0s) infinite}' +
    'svg.hm.hm-a .hm-tw{animation:hm-tw 4.2s ease-in-out var(--hm-d,0s) infinite}' +
    'svg.hm .hm-fig{transform-box:view-box;transform-origin:110px 214px}' +
    'svg.hm .hm-fig.hm-pop{animation:hm-pop .46s cubic-bezier(.3,1.45,.5,1)}' +
    'svg.hm .hm-p-hat.hm-in{transform-box:fill-box;transform-origin:50% 100%;animation:hm-drop .62s cubic-bezier(.3,1.45,.5,1) both}' +
    'svg.hm .hm-p-glasses.hm-in{transform-box:fill-box;transform-origin:center;animation:hm-zoom .5s cubic-bezier(.3,1.45,.5,1) both}' +
    'svg.hm .hm-p-charm.hm-in{transform-box:fill-box;transform-origin:20% 0;animation:hm-swing .9s ease-out both}' +
    'svg.hm .hm-p-hand.hm-in{transform-box:fill-box;transform-origin:50% 100%;animation:hm-drop .62s cubic-bezier(.3,1.45,.5,1) both}' +
    /* 배경 판이 있을 때: 판은 가만히, 캐릭터(hm-act)만 숨쉬기. 어두운 배경에서는 어두운 몸·아이템 윤곽을 늘 켬 */
    'svg.hm.hm-wbg.hm-a{animation:none}' +
    'svg.hm.hm-wbg .hm-act{transform-box:view-box;transform-origin:110px 214px}' +
    'svg.hm.hm-wbg.hm-a .hm-act{animation:hm-squish 3.2s ease-in-out var(--hm-d,0s) infinite}' +
    'svg.hm.hm-wbg-dk .hm-ol,.hm-on-dark svg.hm .hm-ol{stroke:rgba(214,208,255,.42);stroke-width:4px}' +
    'svg.hm.hm-wbg-dk .hm-ed,.hm-on-dark svg.hm .hm-ed{stroke:#9A96C4}' +
    '@keyframes hm-squish{0%,100%{transform:scale(1,1)}28%{transform:scale(.975,1.03)}62%{transform:scale(1.035,.962)}}' +
    '@keyframes hm-blink{0%,91%,97%,100%{transform:scaleY(1)}94%{transform:scaleY(.1)}}' +
    '@keyframes hm-tw{0%,70%,100%{transform:scale(1) rotate(0);opacity:1}80%{transform:scale(.25) rotate(-20deg);opacity:.4}90%{transform:scale(1.3) rotate(15deg);opacity:1}}' +
    '@keyframes hm-pop{0%{transform:scale(.9,1.08)}55%{transform:scale(1.06,.95)}100%{transform:scale(1,1)}}' +
    '@keyframes hm-drop{0%{transform:translateY(-58px) scale(.86,1.14);opacity:0}40%{transform:translateY(5px) scale(1.12,.86);opacity:1}68%{transform:translateY(-4px) scale(.96,1.04)}100%{transform:none}}' +
    '@keyframes hm-zoom{0%{transform:scale(1.45);opacity:0}55%{transform:scale(.94);opacity:1}100%{transform:none}}' +
    '@keyframes hm-swing{0%{transform:rotate(-55deg) scale(.4);opacity:0}35%{transform:rotate(24deg) scale(1.05);opacity:1}60%{transform:rotate(-12deg)}80%{transform:rotate(5deg)}100%{transform:none}}' +
    '@keyframes hm-spk{0%{transform:translate(0,0) scale(0) rotate(0deg);opacity:1}45%{transform:translate(var(--dx),var(--dy)) scale(1) rotate(50deg);opacity:1}100%{transform:translate(calc(var(--dx) * 1.35),calc(var(--dy) * 1.35)) scale(.2) rotate(110deg);opacity:0}}' +
    '.hm-spk-layer{position:fixed;pointer-events:none;z-index:2147483000;overflow:visible}' +
    '.hm-spk{position:absolute;width:var(--s);height:var(--s);margin:calc(var(--s) / -2) 0 0 calc(var(--s) / -2);animation:hm-spk .85s ease-out var(--d) both}' +
    '.hm-spk svg{display:block;width:100%;height:100%}' +
    '.hm-ini{display:inline-grid;place-items:center;flex:none;box-sizing:border-box;border-radius:50%;vertical-align:middle;' +
      'font-family:var(--f,-apple-system,sans-serif);font-weight:800;line-height:1;letter-spacing:-.04em;color:#fff;' +
      'background:radial-gradient(circle at 34% 26%,rgba(255,255,255,.42) 0,rgba(255,255,255,0) 58%),var(--pt,#5B5BFF);' +
      'box-shadow:inset 0 -.12em .2em rgba(20,10,120,.28),inset 0 .08em .12em rgba(255,255,255,.35)}' +
    '@media (prefers-reduced-motion:reduce){svg.hm,svg.hm *,.hm-spk{animation:none!important}}';

  var obs = null, waiting = false;
  function mount() {
    if (!hasDOM) return;
    if (!document.getElementById('hm-style')) {
      var st = document.createElement('style');
      st.id = 'hm-style';
      st.textContent = CSS;
      (document.head || document.documentElement).appendChild(st);
    }
    if (document.getElementById('hm-defs')) return;
    if (!document.body) {
      if (!waiting) { waiting = true; document.addEventListener('DOMContentLoaded', mount); }
      return;
    }
    var d = document.createElementNS(SVGNS, 'svg');
    d.setAttribute('id', 'hm-defs');
    d.setAttribute('aria-hidden', 'true');
    d.setAttribute('focusable', 'false');
    d.setAttribute('width', '0');
    d.setAttribute('height', '0');
    d.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none');
    d.innerHTML = finish('<defs>' + sharedDefs() + handDefs() + '</defs>', P, P);
    document.body.insertBefore(d, document.body.firstChild);
    /* 누가 body 를 통째로 다시 그려 defs 가 사라지면 다시 넣음 */
    if (!obs && W.MutationObserver) {
      obs = new W.MutationObserver(function () { if (!document.getElementById('hm-defs')) mount(); });
      obs.observe(document.body, { childList: true });
    }
  }

  function reduced() { return !!(W.matchMedia && W.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  function restart(node, cls) {
    if (!node) return;
    node.classList.remove(cls);
    void node.getBoundingClientRect();
    node.classList.add(cls);
    node.addEventListener('animationend', function f(e) { if (e.target === node) { node.classList.remove(cls); node.removeEventListener('animationend', f); } });
  }
  function pop(el, part) {
    if (!hasDOM || !el || !el.querySelector || reduced()) return;
    mount();
    var s = el.matches && el.matches('svg.hm') ? el : el.querySelector('svg.hm:not(.hm-icon)');
    if (!s) return;
    restart(s.querySelector('.hm-fig'), 'hm-pop');
    if (part === 'hat' || part === 'glasses' || part === 'charm' || part === 'hand') restart(s.querySelector('.hm-p-' + part), 'hm-in');
    /* 반짝이: 화면에 고정된 겹 층에 그려서 모듈 레이아웃·overflow 를 건드리지 않음 */
    var r = s.getBoundingClientRect();
    if (!r.width) return;
    var layer = document.createElement('div');
    layer.className = 'hm-spk-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'left:' + fx(r.left) + 'px;top:' + fx(r.top) + 'px;width:' + fx(r.width) + 'px;height:' + fx(r.height) + 'px';
    var w = r.width, cx = w / 2, cy = r.height * 0.5, i, a, d, html = '';
    for (i = 0; i < 8; i++) {
      a = (i / 8) * Math.PI * 2 + 0.3;
      d = w * (0.36 + (i % 3) * 0.08);
      html += '<i class="hm-spk" style="left:' + fx(cx + Math.cos(a) * w * 0.15) + 'px;top:' + fx(cy + Math.sin(a) * w * 0.12) + 'px;--s:' + fx(Math.max(7, w * (0.07 + (i % 3) * 0.03))) + 'px;--dx:' + fx(Math.cos(a) * d * 0.6) + 'px;--dy:' + fx(Math.sin(a) * d * 0.5) + 'px;--d:' + (i % 4) * 0.04 + 's">' +
        '<svg viewBox="0 0 24 24"><path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z" fill="' + (i % 2 ? 'url(#hm-gGold)' : '#fff') + '"' + (i % 2 ? '' : ' stroke="#FFC93D" stroke-width="1"') + '/></svg></i>';
    }
    layer.innerHTML = html;
    document.body.appendChild(layer);
    setTimeout(function () { if (layer.parentNode) layer.parentNode.removeChild(layer); }, 1150);
  }

  W.HubMongle = Object.freeze({
    svg: svg, avatar: avatar, items: ITEMS, pop: pop, mount: mount, icon: icon, backdrop: backdrop, version: '2026-11-30'
  });
})(typeof window !== 'undefined' ? window : this);
