/* 공지 팝업 (HubNotice · HubNoticeAdmin) — 2026-12-23 선생님. 서버: supabase/functions/api-dev/notice.js.
 * 학생: 들어오면 noticeList(본 것 제외) → 한 장씩. 「닫기」는 다음에 들어오면 다시, 「이번 주 안 보기」는 이 기기에서 일요일까지 안 뜸. 모양은 files/files.css 의 .dc 를 같이 씀 */
(function () {
  'use strict';
  if (window.HubNotice) return;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function errText(r) { return (r && r.error) || '잠시 뒤에 다시 해 주세요.'; }
  function css(href) { if (document.querySelector('link[href^="' + href + '"]')) return; var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href + '?v=20261223y'; document.head.appendChild(l); }
  css('files/files.css'); css('notice/notice.css');
  function seenKey(S) { return (S.env === 'prod' ? 'hub.' : 'hub-dev.') + 'notice.' + (S.code || ''); }
  /* 「이번 주 안 보기」 = 그 주 일요일까지 (월요일에 다시). 저장 = { 공지 id: 'YYYY-MM-DD' } */
  function ymd(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function hidden(S) {
    var o = {}, out = {}, today = ymd(new Date());
    try { o = JSON.parse(localStorage.getItem(seenKey(S)) || '{}') || {}; } catch (e) { /* 못 읽으면 다시 뜰 뿐 */ }
    Object.keys(o).forEach(function (id) { if (String(o[id]) >= today) out[id] = o[id]; });
    return out;
  }
  function hideWeek(S, id) {
    var o = hidden(S), d = new Date(); d.setDate(d.getDate() + (7 - d.getDay()) % 7);
    o[id] = ymd(d);
    try { localStorage.setItem(seenKey(S), JSON.stringify(o)); } catch (e) { /* 저장 못 하면 다시 뜰 뿐 */ }
  }

  /* 「1. 이름: 설명」 줄은 번호 카드, 「- 」 줄은 점 목록, 나머지는 문단 */
  function rich(body) {
    var out = '', items = [];
    var flush = function () { if (items.length) { out += '<ol class="nt-list">' + items.join('') + '</ol>'; items = []; } };
    String(body || '').split('\n').forEach(function (line) {
      var t = line.trim(), m = /^(?:(\d{1,2})[.)]|[-•·])\s*(.+)$/.exec(t);
      if (!m) { flush(); if (t) out += '<p>' + esc(t) + '</p>'; return; }
      var k = /^([^:：]{1,20})[:：]\s*(.+)$/.exec(m[2]);
      items.push('<li><i>' + (m[1] || '') + '</i><span>' + (k ? '<b>' + esc(k[1]) + '</b>' + esc(k[2]) : esc(m[2])) + '</span></li>');
    });
    flush();
    return out;
  }
  var BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.4a6.2 6.2 0 0 1 6.2 6.2v3.6l1.6 2.9a1 1 0 0 1-.9 1.5H5.1a1 1 0 0 1-.9-1.5l1.6-2.9V9.6A6.2 6.2 0 0 1 12 3.4Z" fill="currentColor"/><circle cx="12" cy="19.8" r="2" fill="currentColor"/></svg>';
  /* 강사가 눌러 채우는 기본 문구 (선생님 2026-12-23) */
  var TEMPLATE = { title: '새로워진 sogolab', body: ['이번에 이런 것들이 생겼습니다.',
    '1. 질문하기: 퇴근 미션에서 틀린 문제를 바로 질문할 수 있습니다. 답변이 오면 홈에서 알려 드립니다.',
    '2. 오답 다시 풀기: 홈에서 내가 틀린 문제를 다시 풀 수 있습니다.',
    '3. 일본어 모드: 퇴근 미션 문제를 일본어로도 풀 수 있습니다.',
    '4. 숙제: EJU 기출 숙제도 홈에 보입니다.',
    '5. 자료실: 수업 시간에 배부되는 PDF와 종합과목 학습 자료를 올리는 곳입니다. 수강하는 반의 자료를 내려받을 수 있습니다.'].join('\n') };

  function popup(n, done) {
    var ov = document.createElement('div');
    ov.className = 'nt-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', n.title);
    ov.innerHTML = '<div class="nt-card"><div class="nt-head"><span class="nt-bell">' + BELL + '</span><small>공지</small><h2>' + esc(n.title) + '</h2></div><div class="nt-body">' +
      (n.img ? '<img alt="" src="data:image/jpeg;base64,' + esc(n.img) + '">' : '') + rich(n.body) + '</div><div class="nt-foot"><button type="button" class="nt-week" data-week>이번 주 안 보기</button><button type="button" class="dc-btn">닫기</button></div></div>';
    document.body.appendChild(ov);
    var b = ov.querySelector('.nt-foot .dc-btn'); b.focus();
    ov.querySelector('.nt-foot').onclick = function (e) { var x = e.target.closest('button'); if (!x) return; ov.remove(); done(x.hasAttribute('data-week')); };
  }
  function show(o) {
    var S = o.session;
    S.call('noticeList', { seen: Object.keys(hidden(S)) }).then(function (r) {
      if (!r || !r.ok) return;
      var list = r.data.slice();
      (function next() { var n = list.shift(); if (n && (!o.alive || o.alive())) popup(n, function (week) { if (week) hideWeek(S, n.id); next(); }); })();
    });
  }

  /* 사진: 긴 변 900px JPEG 로 줄여 보냄 */
  function shrink(file) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
        var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        var q = 0.8, out = c.toDataURL('image/jpeg', q).split(',')[1];
        while (out.length > 380000 && q > 0.35) { q -= 0.15; out = c.toDataURL('image/jpeg', q).split(',')[1]; }
        res(out);
      };
      im.onerror = function () { URL.revokeObjectURL(url); rej(new Error('img')); };
      im.src = url;
    });
  }

  function mountAdmin(root, o) {
    var data = null, edit = null, busy = false;
    var call = function (a, p) { return o.session.adminCall(a, p).then(function (r) { if (!r.ok && r.needLogin && o.onAuthError) o.onAuthError(); return r; }); };
    root.innerHTML = '<div class="dc dc-admin"><h1>공지 팝업</h1><p class="dc-sub">올리면 원생이 들어올 때마다 뜹니다(「이번 주 안 보기」를 누르면 일요일까지 안 뜸). 개발판에서 올린 공지도 본판에 팝업이 올라가면 학생에게 보입니다.</p><div data-form></div><div data-list class="dc-empty">불러오는 중…</div></div>';
    var form = root.querySelector('[data-form]'), list = root.querySelector('[data-list]');
    function drawForm() {
      var n = edit || { title: '', body: '', classes: [], until: '' };
      form.innerHTML = '<form class="dc-form">' + (edit ? '<p class="dc-lb">공지 고치기</p>' : '<button type="button" class="dc-btn ghost" data-act="tpl">「새 기능 안내」 문구 채우기</button>') +
        '<label class="dc-lb" for="nt-title">제목</label><input class="dc-in" id="nt-title" maxlength="60" value="' + esc(n.title) + '">' +
        '<label class="dc-lb" for="nt-body">내용</label><textarea class="dc-in" id="nt-body" rows="8" maxlength="2000">' + esc(n.body) + '</textarea>' +
        '<label class="dc-lb" for="nt-img">사진 <em>(선택)</em></label><input class="dc-in" id="nt-img" type="file" accept="image/*">' +
        (edit && edit.img ? '<label class="dc-note"><input type="checkbox" id="nt-noimg"> 지금 사진 빼기</label>' : '') +
        '<span class="dc-lb">보는 반 <em>(안 고르면 모든 원생)</em></span><div class="dc-chips">' + data.classes.map(function (c) { return '<label class="dc-check"><input type="checkbox" name="cls" value="' + esc(c.code) + '"' + (n.classes.indexOf(c.code) >= 0 ? ' checked' : '') + '><span>' + esc(c.name) + '</span></label>'; }).join('') + '</div>' +
        '<label class="dc-lb" for="nt-until">끝나는 날 <em>(비우면 계속)</em></label><input class="dc-in" id="nt-until" type="date" value="' + esc(n.until) + '">' +
        '<p class="dc-msg" role="status"></p><div class="dc-foot"><button type="submit" class="dc-btn">' + (edit ? '저장' : '올리기') + '</button><button type="button" class="dc-btn ghost" data-act="preview">미리 보기</button>' + (edit ? '<button type="button" class="dc-btn ghost" data-act="cancel">취소</button>' : '') + '</div></form>';
    }
    function drawList() {
      var name = {}; data.classes.forEach(function (c) { name[c.code] = c.name; });
      list.className = data.notices.length ? '' : 'dc-empty';
      list.innerHTML = data.notices.length ? '<ul class="dc-list">' + data.notices.map(function (n) {
        var over = n.until && n.until < data.today, state = !n.on ? '내림' : over ? '기간 끝' : '게시 중';
        return '<li class="dc-row" data-id="' + esc(n.id) + '"><span class="dc-tx"><b>' + esc(n.title) + '</b><small>' + state + ' · ' + (n.classes.length ? esc(n.classes.map(function (c) { return name[c] || c; }).join(', ')) : '모든 원생') + (n.until ? ' · ' + esc(n.until) + '까지' : '') + '</small></span><span class="dc-acts"><button type="button" class="dc-btn ghost" data-act="switch">' + (n.on ? '내리기' : '다시 올리기') + '</button><button type="button" class="dc-btn ghost" data-act="edit">고치기</button><button type="button" class="dc-btn ghost warn" data-act="del">지우기</button></span></li>';
      }).join('') + '</ul>' : '아직 올린 공지가 없어요.';
    }
    function load(keepForm) {
      return call('noticeAdminList', {}).then(function (r) {
        if (!r.ok) { list.className = 'dc-empty'; list.textContent = errText(r); return; }
        data = r.data; if (!keepForm) drawForm(); drawList();
      });
    }
    function picked(f) { var file = f.querySelector('#nt-img').files[0]; return file ? shrink(file) : Promise.resolve(''); }
    root.onsubmit = function (e) {
      e.preventDefault(); if (busy || !data) return;
      var f = e.target, msg = f.querySelector('.dc-msg'), btn = f.querySelector('[type=submit]');
      var say = function (t, bad) { msg.className = 'dc-msg' + (bad ? ' err' : ''); msg.textContent = t; };
      busy = true; btn.disabled = true; say('올리는 중');
      picked(f).then(function (img) {
        var no = f.querySelector('#nt-noimg');
        return call('noticeSave', { id: edit ? edit.id : '', title: f.querySelector('#nt-title').value, body: f.querySelector('#nt-body').value, until: f.querySelector('#nt-until').value,
          classes: [].map.call(f.querySelectorAll('[name=cls]:checked'), function (x) { return x.value; }), img: img, keepImg: !img && !!(edit && edit.img && !(no && no.checked)) });
      }, function () { return { ok: false, error: '사진을 읽지 못했어요.' }; }).then(function (r) {
        busy = false; btn.disabled = false;
        if (!r.ok) return say(errText(r), true);
        edit = null; load().then(function () { form.querySelector('.dc-msg').textContent = '올렸어요.'; });
      });
    };
    root.onclick = function (e) {
      var b = e.target.closest('button[data-act]'); if (!b || busy || !data) return;
      var act = b.getAttribute('data-act'), li = b.closest('[data-id]');
      if (act === 'cancel') { edit = null; drawForm(); return; }
      if (act === 'tpl') { var tf = b.closest('form'); tf.querySelector('#nt-title').value = TEMPLATE.title; tf.querySelector('#nt-body').value = TEMPLATE.body; return; }
      if (act === 'preview') {
        var f = b.closest('form');
        picked(f).then(function (img) { popup({ title: f.querySelector('#nt-title').value || '제목', body: f.querySelector('#nt-body').value, img: img }, function () {}); });
        return;
      }
      var n = li && data.notices.filter(function (x) { return x.id === li.getAttribute('data-id'); })[0];
      if (!n) return;
      var after = function (r) { if (!r.ok) window.alert(errText(r)); load(true); };
      if (act === 'edit') { edit = n; drawForm(); form.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else if (act === 'switch') call('noticeSwitch', { id: n.id, on: !n.on }).then(after);
      else if (act === 'del' && window.confirm('「' + n.title + '」 공지를 지울까요? 되돌릴 수 없어요.')) { if (edit && edit.id === n.id) { edit = null; drawForm(); } call('noticeDelete', { id: n.id }).then(after); }
    };
    load();
  }

  window.HubNotice = { show: show };
  window.HubNoticeAdmin = { mount: mountAdmin };
})();
