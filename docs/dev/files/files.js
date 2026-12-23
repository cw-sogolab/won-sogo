/* 허브 「자료실」 탭 (HubFiles · HubFilesAdmin) — 수업 때 배부하는 PDF (2026-12-23 선생님). 서버: supabase/functions/api-dev/files.js.
 * 학생: docList · docUrl(5분짜리 받기 주소). 강사: docAdminList · docUpload(올리기 주소) → PDF 를 저장소에 직접 PUT → docSave · docDelete */
(function () {
  'use strict';
  if (window.HubFiles) return;
  var MAX = 50 * 1024 * 1024;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sizeText(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }
  function day(at) { var m = /^\d{4}-(\d\d)-(\d\d)/.exec(at || ''); return m ? Number(m[1]) + '/' + Number(m[2]) : ''; }
  function errText(r) { return (r && r.error) || '잠시 뒤에 다시 해 주세요.'; }
  if (!document.querySelector('link[data-dc]')) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'files/files.css?v=20261223p'; l.setAttribute('data-dc', ''); document.head.appendChild(l);
  }
  function row(d, buttons, sub) {
    return '<li class="dc-row" data-id="' + esc(d.id) + '"><span class="dc-pdf" aria-hidden="true">PDF</span><span class="dc-tx"><b>' + esc(d.title) + '</b><small>' +
      esc(d.cat) + ' · ' + day(d.at) + ' · ' + sizeText(d.size) + (sub ? ' · ' + esc(sub) : '') + '</small></span>' + buttons + '</li>';
  }
  /** 받기: 서버에서 주소를 받아 그대로 내려받음(첨부로 오므로 화면은 안 바뀜) */
  function get(call, id, btn) {
    var label = btn.textContent; btn.disabled = true; btn.textContent = '준비 중';
    call('docUrl', { id: id }).then(function (r) {
      btn.disabled = false; btn.textContent = label;
      if (!r.ok) { window.alert(errText(r)); return; }
      var a = document.createElement('a'); a.href = r.data.url; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    });
  }

  /* ── 학생 ── */
  function mount(root, o) {
    var docs = null, cat = '', err = '';
    var call = function (a, p) { return o.session.call(a, p); };
    root.innerHTML = '<div class="dc"><h1>자료실</h1><p class="dc-sub">수업 때 나눠 준 자료를 다시 받을 수 있어요.</p><div data-body></div></div>';
    var body = root.querySelector('[data-body]');
    function draw() {
      if (err) { body.innerHTML = '<div class="dc-empty">' + esc(err) + '<br><button type="button" class="dc-btn ghost" data-act="reload">다시 시도</button></div>'; return; }
      if (!docs) { body.innerHTML = '<div class="dc-empty">불러오는 중…</div>'; return; }
      if (!docs.length) { body.innerHTML = '<div class="dc-empty">아직 올라온 자료가 없어요.</div>'; return; }
      var cats = docs.map(function (d) { return d.cat; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
      var list = docs.filter(function (d) { return !cat || d.cat === cat; });
      body.innerHTML = (cats.length > 1 ? '<div class="dc-chips">' + [''].concat(cats).map(function (c) {
        return '<button type="button" class="dc-chip" data-cat="' + esc(c) + '" aria-pressed="' + (c === cat) + '">' + esc(c || '전체') + '</button>';
      }).join('') + '</div>' : '') + '<ul class="dc-list">' + list.map(function (d) { return row(d, '<button type="button" class="dc-btn" data-act="get">받기</button>'); }).join('') + '</ul>';
    }
    function load() {
      err = ''; draw();
      call('docList', {}).then(function (r) { if (r.ok) docs = r.data; else err = errText(r); draw(); });
    }
    root.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-cat')) { cat = b.getAttribute('data-cat'); draw(); }
      else if (b.getAttribute('data-act') === 'reload') load();
      else if (b.getAttribute('data-act') === 'get') get(call, b.closest('[data-id]').getAttribute('data-id'), b);
    };
    load();
  }

  /* ── 강사 ── */
  function mountAdmin(root, o) {
    var data = null, edit = null, busy = false;
    var call = function (a, p) { return o.session.adminCall(a, p).then(function (r) { if (!r.ok && r.needLogin && o.onAuthError) o.onAuthError(); return r; }); };
    root.innerHTML = '<div class="dc dc-admin"><h1>자료실 관리</h1><p class="dc-sub">수업에서 배부하는 PDF를 올려 두면 원생이 받아 갑니다. 원외생에게는 보이지 않습니다.</p><div data-form></div><div data-list class="dc-empty">불러오는 중…</div></div>';
    var form = root.querySelector('[data-form]'), list = root.querySelector('[data-list]');
    function drawForm() {
      var d = edit || { title: '', cat: '', classes: [] };
      form.innerHTML = '<form class="dc-form">' +
        (edit ? '<p class="dc-lb">「' + esc(edit.title) + '」 고치기</p><label class="dc-lb" for="dc-title">제목</label><input class="dc-in" id="dc-title" maxlength="80" value="' + esc(d.title) + '">'
          : '<label class="dc-lb" for="dc-file">PDF 파일 (여러 개 가능, 한 개 50MB까지)</label><input class="dc-in" id="dc-file" type="file" accept="application/pdf,.pdf" multiple><p class="dc-note">제목은 파일 이름으로 들어갑니다. 올린 뒤 「고치기」에서 바꿀 수 있어요.</p>') +
        '<span class="dc-lb">분류</span><div class="dc-chips">' + data.cats.map(function (c) { return '<label class="dc-check"><input type="radio" name="cat" value="' + esc(c) + '"' + (d.cat === c ? ' checked' : '') + '><span>' + esc(c) + '</span></label>'; }).join('') + '</div>' +
        '<span class="dc-lb">볼 수 있는 반 <em>(아무것도 안 고르면 모든 원생)</em></span><div class="dc-chips">' + data.classes.map(function (c) { return '<label class="dc-check"><input type="checkbox" name="cls" value="' + esc(c.code) + '"' + ((d.classes || []).indexOf(c.code) >= 0 ? ' checked' : '') + '><span>' + esc(c.name) + '</span></label>'; }).join('') + '</div>' +
        '<p class="dc-msg" role="status"></p><div class="dc-foot"><button type="submit" class="dc-btn">' + (edit ? '저장' : '올리기') + '</button>' + (edit ? '<button type="button" class="dc-btn ghost" data-act="cancel">취소</button>' : '') + '</div></form>';
    }
    function drawList() {
      var name = {}; data.classes.forEach(function (c) { name[c.code] = c.name; });
      list.className = data.docs.length ? '' : 'dc-empty';
      list.innerHTML = data.docs.length ? '<ul class="dc-list">' + data.docs.map(function (d) {
        return row(d, '<span class="dc-acts"><button type="button" class="dc-btn ghost" data-act="get">받기</button><button type="button" class="dc-btn ghost" data-act="edit">고치기</button><button type="button" class="dc-btn ghost warn" data-act="del">지우기</button></span>',
          d.classes.length ? d.classes.map(function (c) { return name[c] || c; }).join(', ') : '모든 원생');
      }).join('') + '</ul>' : '아직 올린 자료가 없어요.';
    }
    function load(keepForm) {
      return call('docAdminList', {}).then(function (r) {
        if (!r.ok) { list.className = 'dc-empty'; list.textContent = errText(r); return; }
        data = r.data; if (!keepForm) drawForm(); drawList();
      });
    }
    function send(file, cat, classes, say) {
      return call('docUpload', { name: file.name, size: file.size }).then(function (u) {
        if (!u.ok) return u;
        say('올리는 중');
        return fetch(u.data.url, { method: 'PUT', headers: { 'content-type': 'application/pdf' }, body: file }).then(function (res) {
          if (!res.ok) return { ok: false, error: '파일을 올리지 못했어요 (' + res.status + ').' };
          return call('docSave', { id: u.data.id, title: file.name.replace(/\.pdf$/i, '').normalize('NFC').slice(0, 80), cat: cat, classes: classes });
        }, function () { return { ok: false, error: '인터넷 연결을 확인해 주세요.' }; });
      });
    }
    function submit(f) {
      var msg = f.querySelector('.dc-msg'), cat = (f.querySelector('[name=cat]:checked') || {}).value || '';
      var classes = [].map.call(f.querySelectorAll('[name=cls]:checked'), function (x) { return x.value; });
      var say = function (t, bad) { msg.className = 'dc-msg' + (bad ? ' err' : ''); msg.textContent = t; };
      if (!cat) return say('분류를 골라 주세요.', true);
      var files = edit ? [] : [].slice.call(f.querySelector('#dc-file').files);
      if (!edit && !files.length) return say('PDF 파일을 골라 주세요.', true);
      var big = files.filter(function (x) { return x.size > MAX; })[0];
      if (big) return say(big.name + ' — 50MB가 넘어요.', true);
      var btn = f.querySelector('[type=submit]'); busy = true; btn.disabled = true;
      var done = function (bad) { busy = false; btn.disabled = false; if (bad) say(bad, true); };
      if (edit) {
        return void call('docSave', { id: edit.id, title: f.querySelector('#dc-title').value, cat: cat, classes: classes }).then(function (r) {
          if (!r.ok) return done(errText(r));
          busy = false; edit = null; load();
        });
      }
      var i = 0;
      (function next() {
        if (i >= files.length) { busy = false; load().then(function () { var m = form.querySelector('.dc-msg'); if (m) m.textContent = files.length + '개를 올렸어요.'; }); return; }
        var file = files[i], head = (i + 1) + '/' + files.length + ' ' + file.name;
        say(head + ' — 준비 중');
        send(file, cat, classes, function (t) { say(head + ' — ' + t); }).then(function (r) {
          if (!r.ok) { done(head + ': ' + errText(r) + (i ? ' (앞의 ' + i + '개는 올라갔어요)' : '')); load(true); return; }
          i++; next();
        });
      })();
    }
    root.onsubmit = function (e) { e.preventDefault(); if (!busy && data) submit(e.target); };
    root.onclick = function (e) {
      var b = e.target.closest('button[data-act]'); if (!b || busy) return;
      var act = b.getAttribute('data-act'), li = b.closest('[data-id]');
      if (act === 'cancel') { edit = null; drawForm(); return; }
      var d = li && data.docs.filter(function (x) { return x.id === li.getAttribute('data-id'); })[0];
      if (!d) return;
      if (act === 'get') get(call, d.id, b);
      else if (act === 'edit') { edit = d; drawForm(); form.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else if (act === 'del' && window.confirm('「' + d.title + '」 파일을 지울까요? 되돌릴 수 없어요.')) {
        call('docDelete', { id: d.id }).then(function (r) { if (!r.ok) window.alert(errText(r)); if (edit && edit.id === d.id) edit = null; load(); });
      }
    };
    load();
  }

  window.HubFiles = { mount: mount };
  window.HubFilesAdmin = { mount: mountAdmin };
})();
