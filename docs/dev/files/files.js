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
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'files/files.css?v=20270101a'; l.setAttribute('data-dc', ''); document.head.appendChild(l);
  }
  function monthName(m) { return m ? m.slice(0, 4) + '년 ' + Number(m.slice(5)) + '월' : '상시 자료'; }
  /* 받은 PDF 에 이름·번호를 찍고(연한 대각선 + 아래 한 줄), 비밀번호가 있으면 그 비밀번호로 잠금. 라이브러리는 받을 때만 불러옴 */
  var LIB = { src: 'https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.11.1/dist/pdf-lib.min.js', sri: 'sha384-BcRbGROz3cx4LSKcOw2L5YxAxiJPWIEmXRMrYbXu87aSiU5uMQ4qB9v8FEjrBhhq' }, libP = null;
  function lib() {
    if (window.PDFLib) return Promise.resolve(window.PDFLib);
    return libP || (libP = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = LIB.src; s.integrity = LIB.sri; s.crossOrigin = 'anonymous';
      s.onload = function () { res(window.PDFLib); }; s.onerror = function () { libP = null; s.remove(); rej(new Error('lib')); }; document.head.appendChild(s);
    }));
  }
  /* 글자를 그림(PNG)으로 — 한글 이름은 PDF 기본 글꼴에 없음. 높이 1 일 때의 너비 = ratio */
  function textImage(text) {
    var c = document.createElement('canvas'), x = c.getContext('2d'), font = '800 96px "Pretendard Variable",Pretendard,"Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    x.font = font; c.width = Math.ceil(x.measureText(text).width) + 16; c.height = 128;
    x = c.getContext('2d'); x.font = font; x.fillStyle = '#595966'; x.textBaseline = 'middle'; x.fillText(text, 8, 66);
    return { url: c.toDataURL('image/png'), ratio: c.width / c.height };
  }
  function stampPdf(bytes, text, pw) {
    return lib().then(function (L) {
      return L.PDFDocument.load(bytes).then(function (doc) {
        var img = textImage(text);
        return doc.embedPng(img.url).then(function (png) {
          doc.getPages().forEach(function (page) {
            var box = page.getCropBox(), w = box.width, h = box.height, turn = ((page.getRotation().angle % 360) + 360) % 360;
            var vw = turn % 180 ? h : w, vh = turn % 180 ? w : h;   // 화면에 보이는 가로·세로
            // (u,v) = 보이는 화면의 왼쪽 아래 기준 → PDF 좌표
            var at = function (u, v) { return turn === 90 ? [box.x + w - v, box.y + u] : turn === 180 ? [box.x + w - u, box.y + h - v] : turn === 270 ? [box.x + v, box.y + h - u] : [box.x + u, box.y + v]; };
            var put = function (u, v, high, deg, opacity) {
              var p = at(u, v);
              page.drawImage(png, { x: p[0], y: p[1], width: high * img.ratio, height: high, rotate: L.degrees(deg + turn), opacity: opacity });
            };
            var long = Math.min(vw, vh) * 0.62, high = long / img.ratio, c = Math.cos(Math.PI / 4);
            [0.3, 0.7].forEach(function (f) { put(vw / 2 - (long - high) * c / 2, vh * f - (long + high) * c / 2, high, 45, 0.13); });
            put(12, 6, 13, 0, 0.65);
          });
          if (pw) doc.encrypt({ userPassword: pw, ownerPassword: Math.random().toString(36).slice(2) + Date.now(), permissions: { printing: 'highResolution', modifying: false, copying: false } });
          return doc.save();
        });
      });
    });
  }
  function save(blob, name) {
    var a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  }

  function catsOf(d) { return d.cats || (d.cat ? [d.cat] : []); }
  function md(s) { return Number(s.slice(5, 7)) + '/' + Number(s.slice(8, 10)); }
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
  var SUBJS = ['정치', '경제', '현대사회', '지리', '역사', '공통'];
  function groupsOf(d) { return d.groups && d.groups.length ? d.groups : ['공통']; }
  function rank(g) { var i = ['개념반', '단풀반', '실전반'].indexOf(g); return i >= 0 ? i : g === '공통' ? 9 : 5; }
  function mount(root, o) {
    var docs = null, tab = '', err = '', pws = {}, asking = '';
    var call = function (a, p) { return o.session.call(a, p); };
    root.innerHTML = '<div class="dc"><h1>자료실</h1><p class="dc-sub">수강한 달의 자료를 받을 수 있어요. 비밀번호는 수업에서 알려 드려요. 받은 파일에는 내 이름과 번호가 찍혀요.</p><div data-body></div></div>';
    var body = root.querySelector('[data-body]');
    function draw() {
      if (err) { body.innerHTML = '<div class="dc-empty">' + esc(err) + '<br><button type="button" class="dc-btn ghost" data-act="reload">다시 시도</button></div>'; return; }
      if (!docs) { body.innerHTML = '<div class="dc-empty">불러오는 중…</div>'; return; }
      if (!docs.length) { body.innerHTML = '<div class="dc-empty">아직 올라온 자료가 없어요.</div>'; return; }
      /* 내 반(개념·단풀·실전) → 달·과목 (2027-01-01 선생님: 과목 칩 대신) */
      var tabs = docs.reduce(function (a, d) { return a.concat(groupsOf(d)); }, []).filter(function (c, i, a) { return a.indexOf(c) === i; }).sort(function (a, b) { return rank(a) - rank(b); });
      if (tabs.indexOf(tab) < 0) tab = tabs[0];
      var list = docs.filter(function (d) { return groupsOf(d).indexOf(tab) >= 0; });
      var seg = tabs.length > 1 || tab !== '공통' ? '<div class="dc-seg" role="tablist" aria-label="내 반">' + tabs.map(function (t) {
        return '<button type="button" role="tab" data-tab="' + esc(t) + '" aria-selected="' + (t === tab) + '">' + esc(t) + '</button>';
      }).join('') + '</div>' : '';
      body.innerHTML = seg + list.map(function (d) { return d.month; }).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort().reverse().map(function (m) {
        var inM = list.filter(function (d) { return d.month === m; });
        return SUBJS.filter(function (c) { return inM.some(function (d) { return catsOf(d)[0] === c; }); }).concat(inM.map(function (d) { return catsOf(d)[0]; }).filter(function (c, i, a) { return SUBJS.indexOf(c) < 0 && a.indexOf(c) === i; })).map(function (c) {
          var g = inM.filter(function (d) { return catsOf(d)[0] === c; }).sort(function (a, b) { return a.title.localeCompare(b.title, 'ko', { numeric: true }); });
          return '<h2 class="dc-month">' + esc(c) + ' <small>' + esc(monthName(m)) + '</small></h2><ul class="dc-list">' + g.map(function (d) {
            var form = asking === d.id ? '<form class="dc-pw" data-pw><input class="dc-in" type="password" autocomplete="off" maxlength="20" aria-label="비밀번호" placeholder="' + esc(monthName(d.month)) + ' 비밀번호"><button type="submit" class="dc-btn">확인</button><p class="dc-msg err" role="alert"></p></form>' : '';
            return row(d, '<button type="button" class="dc-btn" data-act="get">' + (d.lock ? '🔒 ' : '') + '받기</button>' + form, d.until ? md(d.until) + '까지' : '');
          }).join('') + '</ul>';
        }).join('');
      }).join('');
      var input = body.querySelector('[data-pw] input'); if (input) input.focus();
    }
    function take(d, li) {
      var btn = li.querySelector('[data-act=get]'), label = btn.textContent, pw = d.lock ? pws[d.month] : '';
      var back = function () { btn.disabled = false; btn.textContent = label; };
      var no = function (t) { back(); window.alert(t); };
      btn.disabled = true; btn.textContent = '만드는 중';
      call('docUrl', { id: d.id, pw: pw }).then(function (r) {
        if (!r.ok) {
          if (!r.badPw) return no(errText(r));
          delete pws[d.month]; asking = d.id; draw();
          var m = body.querySelector('[data-pw] .dc-msg'); if (m) m.textContent = errText(r);
          return;
        }
        fetch(r.data.url).then(function (res) { if (!res.ok) throw new Error('net'); return res.arrayBuffer(); })
          .then(function (buf) { return stampPdf(buf, r.data.stamp, pw); })
          .then(function (out) { save(new Blob([out], { type: 'application/pdf' }), r.data.name); back(); })
          .catch(function () { no('파일을 만들지 못했어요. 잠시 뒤에 다시 해 주세요.'); });
      });
    }
    function load() {
      err = ''; draw();
      call('docList', {}).then(function (r) { if (r.ok) docs = r.data; else err = errText(r); draw(); });
    }
    root.onsubmit = function (e) {
      e.preventDefault();
      var li = e.target.closest('[data-id]'), d = li && docs.filter(function (x) { return x.id === li.getAttribute('data-id'); })[0], v = e.target.querySelector('input').value.trim();
      if (!d || !v) return;
      pws[d.month] = v; asking = ''; draw();
      take(d, body.querySelector('[data-id="' + d.id + '"]'));
    };
    root.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || b.type === 'submit') return;
      if (b.hasAttribute('data-tab')) { tab = b.getAttribute('data-tab'); asking = ''; draw(); }
      else if (b.getAttribute('data-act') === 'reload') load();
      else if (b.getAttribute('data-act') === 'get') {
        var li = b.closest('[data-id]'), d = docs.filter(function (x) { return x.id === li.getAttribute('data-id'); })[0];
        if (d.lock && !pws[d.month]) { asking = d.id; draw(); } else take(d, li);
      }
    };
    load();
  }

  /* ── 강사 ── */
  function mountAdmin(root, o) {
    var data = null, edit = null, busy = false, month = '', tab = '', shown = '';
    var call = function (a, p) { return o.session.adminCall(a, p).then(function (r) { if (!r.ok && r.needLogin && o.onAuthError) o.onAuthError(); return r; }); };
    root.innerHTML = '<div class="dc dc-admin"><h1>자료실 관리</h1><p class="dc-sub">수업에서 배부하는 PDF를 올려 두면 원생이 받아 갑니다. 원외생에게는 보이지 않습니다.</p><div data-months></div><div data-form></div><div data-list class="dc-empty">불러오는 중…</div></div>';
    var form = root.querySelector('[data-form]'), list = root.querySelector('[data-list]'), months = root.querySelector('[data-months]');
    function monthList() {
      var y = Number(data.month.slice(0, 4)), m = Number(data.month.slice(5)), out = [];
      for (var i = -1; i <= 3; i++) { var d = new Date(y, m - 1 + i, 1); out.push(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2)); }
      data.docs.forEach(function (x) { if (x.month && out.indexOf(x.month) < 0) out.push(x.month); });
      return out.sort();
    }
    function drawMonths() {
      var key = month || 'all';
      months.innerHTML = '<form class="dc-form" data-month><label class="dc-lb" for="dc-month">달</label><select class="dc-in" id="dc-month">' +
        monthList().map(function (m) { return '<option value="' + m + '"' + (m === month ? ' selected' : '') + '>' + monthName(m) + (m === data.month ? ' (이번 달)' : '') + '</option>'; }).join('') +
        '<option value=""' + (month ? '' : ' selected') + '>상시 자료 (달 없음)</option></select>' +
        '<label class="dc-lb" for="dc-pass">이 ' + (month ? '달' : '묶음') + ' 비밀번호 <em>(영문·숫자 4~20자' + (month ? '' : ', 비워 두면 잠그지 않음') + ')</em></label>' +
        '<div class="dc-line"><input class="dc-in" id="dc-pass" autocomplete="off" maxlength="20" value="' + esc(data.passwords[key] || '') + '"><button type="submit" class="dc-btn">저장</button></div>' +
        (month ? '<p class="dc-note">이 달 수강생 ' + (data.counts[month] ? data.counts[month] + '명 기록됨' : '기록 없음') + '</p><button type="button" class="dc-btn ghost" data-act="enroll">지금 명단을 이 달 수강생으로 저장</button>' : '') +
        '<p class="dc-msg" role="status"></p></form>';
    }
    function drawForm() {
      var d = edit || { title: '', cats: [], classes: [] };
      form.innerHTML = '<form class="dc-form">' +
        (edit ? '<p class="dc-lb">「' + esc(edit.title) + '」 고치기</p><label class="dc-lb" for="dc-title">제목</label><input class="dc-in" id="dc-title" maxlength="80" value="' + esc(d.title) + '">'
          : '<p class="dc-lb">' + esc(monthName(month)) + '에 올리기</p><label class="dc-lb" for="dc-file">PDF 파일 (여러 개 가능, 한 개 50MB까지)</label><input class="dc-in" id="dc-file" type="file" accept="application/pdf,.pdf" multiple><p class="dc-note">제목은 파일 이름으로 들어갑니다. 올린 뒤 「고치기」에서 바꿀 수 있어요.</p>') +
        '<span class="dc-lb">분류 <em>(여러 개 고를 수 있습니다)</em></span><div class="dc-chips">' + data.cats.map(function (c) { return '<label class="dc-check"><input type="checkbox" name="cat" value="' + esc(c) + '"' + (catsOf(d).indexOf(c) >= 0 ? ' checked' : '') + '><span>' + esc(c) + '</span></label>'; }).join('') + '</div>' +
        '<span class="dc-lb">볼 수 있는 반 <em>(아무것도 안 고르면 모든 원생)</em></span><div class="dc-chips">' + data.classes.map(function (c) { return '<label class="dc-check"><input type="checkbox" name="cls" value="' + esc(c.code) + '"' + ((d.classes || []).indexOf(c.code) >= 0 ? ' checked' : '') + '><span>' + esc(clsName(c, month)) + '</span></label>'; }).join('') + '</div>' +
        '<label class="dc-lb" for="dc-until">받을 수 있는 기한 <em>(비우면 계속)</em></label><input class="dc-in" id="dc-until" type="date" value="' + esc(d.until || '') + '">' +
        '<p class="dc-msg" role="status"></p><div class="dc-foot"><button type="submit" class="dc-btn">' + (edit ? '저장' : '올리기') + '</button>' + (edit ? '<button type="button" class="dc-btn ghost" data-act="cancel">취소</button>' : '') + '</div></form>';
    }
    /* 목록: ① 반 종류(·상시 자료) ② 달 ③ 과목별 묶음 (2027-01-01 선생님: 한 줄로 늘어서 보기 어려움). 반 종류는 반 이름으로 가름 */
    var KINDS = [['개념', '개념반'], ['단풀', '단풀반'], ['실전', '실전반'], ['특강', '특강'], ['상시', '상시 자료']];
    function kindOf(code) { var c = data.classes.filter(function (x) { return x.code === code; })[0], n = c ? c.name : ''; return /개념/.test(n) ? '개념' : /단풀/.test(n) ? '단풀' : /실전/.test(n) ? '실전' : '특강'; }
    /** 반 이름 = 「단풀 경제」 (2027-01-02 선생님: 요일·시간 말고). 과목은 달마다 바뀌어 그 달 것으로(상시 자료는 이번 달).
     *  과목이 아직 없거나 두 반이 같은 과목이라 이름이 겹치면 구별되게 요일만 붙임 */
    function baseName(c, m) {
      if (c.kind !== '개념' && c.kind !== '단풀') return c.name;
      var s = (c.subj || {})[m || data.month]; return s ? c.kind + ' ' + s : c.kind + '반';
    }
    function clsName(c, m) {
      var n = baseName(c, m), twin = data.classes.some(function (x) { return x.code !== c.code && baseName(x, m) === n; });
      var d = /^[월화수목금토일]+/.exec(c.time || ''); return twin && d ? n + ' (' + d[0] + ')' : n;
    }
    /** 고치는 중에 달을 바꾸면 적던 것은 두고 반 이름만 그 달 것으로 */
    function nameForm() {
      [].forEach.call(form.querySelectorAll('[name=cls]'), function (x) {
        var c = data.classes.filter(function (k) { return k.code === x.value; })[0]; if (c) x.nextElementSibling.textContent = clsName(c, month);
      });
    }
    function inKind(d, k) { return k === '상시' ? !d.month : !!d.month && (!d.classes.length || d.classes.some(function (c) { return kindOf(c) === k; })); }
    function drawList() {
      var byCode = {}; data.classes.forEach(function (c) { byCode[c.code] = c; });
      list.className = data.docs.length ? '' : 'dc-empty';
      if (!data.docs.length) { list.textContent = '아직 올린 자료가 없어요.'; return; }
      var kinds = KINDS.filter(function (k) { return k[0] !== '특강' || data.docs.some(function (d) { return d.classes.some(function (c) { return kindOf(c) === '특강'; }); }); });
      if (!kinds.some(function (k) { return k[0] === tab; })) tab = (kinds.filter(function (k) { return data.docs.some(function (d) { return inKind(d, k[0]); }); })[0] || kinds[0])[0];
      var mine = data.docs.filter(function (d) { return inKind(d, tab); });
      var ms = mine.map(function (d) { return d.month || ''; }).filter(function (m, i, a) { return a.indexOf(m) === i; }).sort().reverse();
      var cur = ms.indexOf(shown) >= 0 ? shown : ms.indexOf(data.month) >= 0 ? data.month : ms[0];
      var here = mine.filter(function (d) { return (d.month || '') === cur; });
      var cats = data.cats.filter(function (c) { return here.some(function (d) { return catsOf(d)[0] === c; }); });
      list.innerHTML = '<div class="dc-seg" role="tablist" aria-label="반 종류">' + kinds.map(function (k) {
        return '<button type="button" role="tab" data-tab="' + k[0] + '" aria-selected="' + (k[0] === tab) + '">' + k[1] + '</button>';
      }).join('') + '</div>' + (tab !== '상시' && ms.length ? '<div class="dc-chips" aria-label="달">' + ms.map(function (m) {
        return '<button type="button" class="dc-chip" data-mon="' + m + '" aria-pressed="' + (m === cur) + '">' + monthName(m) + '</button>';
      }).join('') + '</div>' : '') + (here.length ? cats.map(function (cat) {
        var g = here.filter(function (d) { return catsOf(d)[0] === cat; }).sort(function (a, b) { return a.title.localeCompare(b.title, 'ko', { numeric: true }); });
        return '<h2 class="dc-month">' + esc(cat) + ' <small>' + g.length + '</small></h2><ul class="dc-list">' + g.map(function (d) {
          return row(d, '<span class="dc-acts"><button type="button" class="dc-btn ghost" data-act="get">받기</button><button type="button" class="dc-btn ghost" data-act="edit">고치기</button><button type="button" class="dc-btn ghost warn" data-act="del">지우기</button></span>',
            (d.got || 0) + '명 받음 · ' + (d.classes.length ? d.classes.map(function (c) { return byCode[c] ? clsName(byCode[c], d.month) : c; }).join(', ') : '모든 반') + (d.until ? ' · ' + (d.until < data.today ? '기한 지남(' + md(d.until) + ')' : md(d.until) + '까지') : ''));
        }).join('') + '</ul>';
      }).join('') : '<div class="dc-empty">올린 자료가 없어요.</div>');
    }
    /** 올리거나 고친 자료가 보이는 탭·달로 */
    function showSaved(classes) {
      shown = month;
      if (!month) tab = '상시';
      else if (classes.length) { if (!classes.some(function (c) { return kindOf(c) === tab; })) tab = kindOf(classes[0]); }
      else if (tab === '상시') tab = '';
    }
    function load(keepForm) {
      return call('docAdminList', {}).then(function (r) {
        if (!r.ok) { list.className = 'dc-empty'; list.textContent = errText(r); return; }
        if (!data) month = r.data.month;
        data = r.data; drawMonths(); if (!keepForm) drawForm(); drawList();
      });
    }
    function send(file, cats, classes, until, say) {
      return call('docUpload', { name: file.name, size: file.size }).then(function (u) {
        if (!u.ok) return u;
        say('올리는 중');
        return fetch(u.data.url, { method: 'PUT', headers: { 'content-type': 'application/pdf' }, body: file }).then(function (res) {
          if (!res.ok) return { ok: false, error: '파일을 올리지 못했어요 (' + res.status + ').' };
          return call('docSave', { id: u.data.id, title: file.name.replace(/\.pdf$/i, '').normalize('NFC').slice(0, 80), cats: cats, classes: classes, month: month, until: until });
        }, function () { return { ok: false, error: '인터넷 연결을 확인해 주세요.' }; });
      });
    }
    function submit(f) {
      var msg = f.querySelector('.dc-msg'), cats = Array.prototype.map.call(f.querySelectorAll('[name=cat]:checked'), function (x) { return x.value; });
      var classes = [].map.call(f.querySelectorAll('[name=cls]:checked'), function (x) { return x.value; }), until = f.querySelector('#dc-until').value;
      var say = function (t, bad) { msg.className = 'dc-msg' + (bad ? ' err' : ''); msg.textContent = t; };
      if (!cats.length) return say('분류를 골라 주세요.', true);
      var files = edit ? [] : [].slice.call(f.querySelector('#dc-file').files);
      if (!edit && !files.length) return say('PDF 파일을 골라 주세요.', true);
      var big = files.filter(function (x) { return x.size > MAX; })[0];
      if (big) return say(big.name + ' — 50MB가 넘어요.', true);
      var btn = f.querySelector('[type=submit]'); busy = true; btn.disabled = true;
      var done = function (bad) { busy = false; btn.disabled = false; if (bad) say(bad, true); };
      if (edit) {
        return void call('docSave', { id: edit.id, title: f.querySelector('#dc-title').value, cats: cats, classes: classes, month: month, until: until }).then(function (r) {
          if (!r.ok) return done(errText(r));
          busy = false; edit = null; showSaved(classes); load();
        });
      }
      var i = 0;
      (function next() {
        if (i >= files.length) { busy = false; showSaved(classes); load().then(function () { var m = form.querySelector('.dc-msg'); if (m) m.textContent = files.length + '개를 올렸어요.'; }); return; }
        var file = files[i], head = (i + 1) + '/' + files.length + ' ' + file.name;
        say(head + ' — 준비 중');
        send(file, cats, classes, until, function (t) { say(head + ' — ' + t); }).then(function (r) {
          if (!r.ok) { done(head + ': ' + errText(r) + (i ? ' (앞의 ' + i + '개는 올라갔어요)' : '')); load(true); return; }
          i++; next();
        });
      })();
    }
    root.onsubmit = function (e) {
      e.preventDefault(); if (busy || !data) return;
      if (!e.target.hasAttribute('data-month')) return submit(e.target);
      var msg = e.target.querySelector('.dc-msg');
      call('docPassword', { month: month || 'all', pw: e.target.querySelector('#dc-pass').value }).then(function (r) {
        if (!r.ok) { msg.className = 'dc-msg err'; msg.textContent = errText(r); return; }
        load(true).then(function () { months.querySelector('.dc-msg').textContent = '저장했어요.'; });
      });
    };
    root.onchange = function (e) { if (e.target.id === 'dc-month') { month = e.target.value; drawMonths(); if (!edit) drawForm(); else nameForm(); } };
    root.onclick = function (e) {
      var t = e.target.closest('button[data-tab],button[data-mon]');
      if (t) { if (t.hasAttribute('data-tab')) { tab = t.getAttribute('data-tab'); shown = ''; } else shown = t.getAttribute('data-mon'); drawList(); return; }
      var b = e.target.closest('button[data-act]'); if (!b || busy) return;
      var act = b.getAttribute('data-act'), li = b.closest('[data-id]');
      if (act === 'cancel') { edit = null; drawForm(); return; }
      if (act === 'enroll') {
        if (!window.confirm(monthName(month) + ' 수강생을 지금 명단으로 바꿔 저장할까요?')) return;
        call('docEnroll', { month: month }).then(function (r) { if (!r.ok) return window.alert(errText(r)); load(true); });
        return;
      }
      var d = li && data.docs.filter(function (x) { return x.id === li.getAttribute('data-id'); })[0];
      if (!d) return;
      if (act === 'get') get(call, d.id, b);
      else if (act === 'edit') { edit = d; month = d.month || ''; drawMonths(); drawForm(); form.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
      else if (act === 'del' && window.confirm('「' + d.title + '」 파일을 지울까요? 되돌릴 수 없어요.')) {
        call('docDelete', { id: d.id }).then(function (r) { if (!r.ok) window.alert(errText(r)); if (edit && edit.id === d.id) edit = null; load(); });
      }
    };
    load();
  }

  window.HubFiles = { mount: mount, stamp: stampPdf };
  window.HubFilesAdmin = { mount: mountAdmin };
})();
