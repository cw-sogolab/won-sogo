/* 질문 알림 설정 (HubTg) — 2026-12-23 선생님. 「질문 관리」 머리의 「알림」 버튼. 서버: supabase/functions/api-dev/telegram.js */
(function () {
  'use strict';
  if (window.HubTg) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function css(href) { if (document.querySelector('link[href^="' + href + '"]')) return; var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href + '?v=20261223y'; document.head.appendChild(l); }
  css('files/files.css'); css('notice/notice.css');

  function open(session) {
    var st = null, url = '', msg = '', bad = false, busy = false;
    var ov = document.createElement('div');
    ov.className = 'nt-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '질문 알림');
    document.body.appendChild(ov);
    function btn(act, label, ghost) { return '<button type="button" class="dc-btn' + (ghost ? ' ghost' : '') + '" data-act="' + act + '">' + label + '</button>'; }
    function draw() {
      var body;
      if (!st) body = '<p>' + esc(msg || '불러오는 중…') + '</p>';
      else if (!st.hasToken) body = '<ol class="nt-list">' +
        '<li><i>1</i><span><b>봇 만들기</b>텔레그램에서 @BotFather 를 찾아 /newbot 을 보내고 이름을 정합니다. 끝나면 토큰을 줍니다.</span></li>' +
        '<li><i>2</i><span><b>토큰 넣기</b>Supabase → Edge Functions → Secrets 에 이름 TELEGRAM_BOT_TOKEN 으로 저장합니다. 토큰은 다른 곳에 붙여 넣지 마세요.</span></li>' +
        '<li><i>3</i><span><b>다시 열기</b>이 창을 닫았다가 다시 열면 「연결하기」가 보입니다.</span></li></ol>';
      else if (st.name) body = '<p>' + esc(st.name) + ' 님 텔레그램으로 알려 드립니다. 질문이 올라오면 과목만 담은 알림이 갑니다.</p><div class="dc-foot">' + btn('test', '시험 알림 보내기') + btn('unlink', '연결 끊기', true) + '</div>';
      else body = '<p>「연결하기」를 누르면 텔레그램 링크가 나옵니다. 열어서 「시작」을 누른 뒤 「확인」을 눌러 주세요.</p>' +
        (url ? '<p><a href="' + esc(url) + '" target="_blank" rel="noopener">텔레그램 열기</a></p>' : '') +
        '<div class="dc-foot">' + btn('link', '연결하기', !!url) + (url ? btn('confirm', '확인') : '') + '</div>';
      ov.innerHTML = '<div class="nt-card"><div class="nt-head"><small>텔레그램</small><h2>질문 알림</h2></div><div class="nt-body">' + body +
        (st && msg ? '<p class="dc-msg' + (bad ? ' err' : '') + '" role="status">' + esc(msg) + '</p>' : '') + '</div><div class="nt-foot">' + btn('close', '닫기', true) + '</div></div>';
    }
    function call(a, then) {
      if (busy) return; busy = true;
      session.adminCall(a, {}).then(function (r) {
        busy = false;
        if (!r.ok) { msg = r.error || '잠시 뒤에 다시 해 주세요.'; bad = true; draw(); return; }
        msg = ''; bad = false; then(r.data);
      }, function () { busy = false; msg = '인터넷 연결을 확인해 주세요.'; bad = true; draw(); });
    }
    function status() { call('tgStatus', function (d) { st = d; draw(); }); }
    ov.onclick = function (e) {
      var b = e.target.closest('button[data-act]'); if (!b) return;
      var a = b.getAttribute('data-act');
      if (a === 'close') ov.remove();
      else if (a === 'link') call('tgLink', function (d) { url = d.url; draw(); });
      else if (a === 'confirm') call('tgConfirm', function () { url = ''; status(); });
      else if (a === 'test') call('tgTest', function () { msg = '보냈어요. 텔레그램을 확인해 주세요.'; draw(); });
      else if (a === 'unlink' && window.confirm('텔레그램 알림 연결을 끊을까요?')) call('tgUnlink', status);
    };
    draw(); status();
  }
  window.HubTg = { open: open };
})();
