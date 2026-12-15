/* VCRT QA Practice Lab - front end.
   The page is public, but the questions are only delivered by /api/questions to signed-in learners. */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
  var S = { user: null, cats: [], Q: [], byId: {}, catName: {}, progress: {}, history: [], tab: 'start', session: null, summary: null,
            browse: { cat: 'all', level: 'all', status: 'all', page: 0, cur: null }, confirmReset: false, pendingHash: null };

  /* ---------- small helpers ---------- */
  function el(tag, attrs, kids) {
    var n = document.createElement(tag); attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k]; if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
      else if (k.indexOf('on') === 0) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v);
    });
    (kids || []).forEach(function (c) { if (c == null) return; n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function inline(parent, text) { String(text).split('`').forEach(function (p, i) { if (!p) return; parent.appendChild(i % 2 ? el('code', { text: p }) : document.createTextNode(p)); }); return parent; }
  function rich(parent, text) { String(text).split('\n').forEach(function (l) { if (!l.trim()) return; parent.appendChild(inline(el('p'), l)); }); return parent; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fmtTime(s) { var m = Math.floor(s / 60), r = s % 60; return m + ':' + (r < 10 ? '0' : '') + r; }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function stat(id) { return S.progress[id] || ''; }
  function count(filterFn) { var n = 0; for (var i = 0; i < S.Q.length; i++) if (filterFn(S.Q[i])) n++; return n; }
  function toast(msg) { var t = document.getElementById('toast'); if (!t) { t = el('div', { id: 'toast', class: 'toast', role: 'status' }); document.body.appendChild(t); } t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 3500); }

  async function api(path, opt) {
    opt = opt || {}; var init = { method: opt.method || 'GET', credentials: 'same-origin', headers: {} };
    if (opt.body !== undefined) { init.method = opt.method || 'POST'; init.headers['content-type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
    try { var r = await fetch(path, init), data = {}; try { data = await r.json(); } catch (e) {} return { status: r.status, ok: r.ok, data: data }; }
    catch (e) { return { status: 0, ok: false, data: { error: 'Network error' } }; }
  }
  function saveStatus(qid, status) {
    if (status) S.progress[qid] = status; else delete S.progress[qid];
    api('/api/progress', { body: { qid: qid, status: status } }).then(function (r) { if (!r.ok) toast('Could not save your progress. Check your connection.'); });
  }

  /* ---------- start-up ---------- */
  async function init() {
    S.pendingHash = (location.hash || '').match(/^#\/([\w-]+)(?:\/([\w-]+))?$/);
    clear(app).appendChild(el('p', { class: 'loading', text: 'Loading the lab...' }));
    var me = await api('/api/me');
    if (me.ok) { S.user = me.data.user; return loadLab(); }
    if (me.status === 401) return renderGate();
    return renderUnavailable(me);
  }
  function renderUnavailable(r) {
    clear(app).appendChild(el('div', { class: 'gate' }, [
      el('h2', { text: 'The practice lab is not available right now' }),
      el('p', { text: r.status === 500 && r.data && r.data.code === 'not_configured' ? 'The site owner still needs to finish the server set-up. Details: ' + (r.data.error || 'settings are missing.') : 'We could not reach the sign-in service. Please check your connection and try again.' }),
      el('p', { class: 'hint', text: 'Testing on your own computer? Start the site with START-TEST-SERVER.bat. A plain file server cannot run the sign-in service.' }),
      el('button', { class: 'btn', type: 'button', onclick: init }, ['Try again'])]));
  }

  /* ---------- registration / sign-in ---------- */
  function renderGate(step, email, info) {
    step = step || 'email'; var box = el('div', { class: 'gate' }); clear(app).appendChild(box);
    var err = el('p', { class: 'msg bad', role: 'alert', hidden: true });
    function showErr(t) { err.textContent = t; err.hidden = false; }
    if (step === 'email') {
      box.appendChild(el('h2', { text: 'Sign in to start practising' }));
      box.appendChild(el('p', { class: 'lead', text: 'Register with your email address to use the QA Practice Lab. New here? Just enter your email: we create your account automatically. Your progress and results are saved to your account.' }));
      var name = el('input', { id: 'g-name', type: 'text', autocomplete: 'name', maxlength: '60', placeholder: 'Your name (optional)' });
      var mail = el('input', { id: 'g-email', type: 'email', autocomplete: 'email', required: true, placeholder: 'you@example.com', value: email || '' });
      var mk = el('input', { id: 'g-mk', type: 'checkbox' });
      var go = el('button', { class: 'btn', type: 'submit' }, ['Email me a sign-in code']);
      var form = el('form', { class: 'gform', novalidate: true, onsubmit: async function (e) {
        e.preventDefault(); err.hidden = true;
        if (!mail.value.trim()) { showErr('Please enter your email address.'); mail.focus(); return; }
        go.disabled = true; go.textContent = 'Please wait...';
        var r = await api('/api/auth/request', { body: { email: mail.value.trim(), name: name.value.trim(), marketing: mk.checked } });
        go.disabled = false; go.textContent = 'Email me a sign-in code';
        if (!r.ok) { showErr((r.data && r.data.error) || 'Something went wrong. Please try again.'); return; }
        if (r.data.instant) { S.user = r.data.user; return loadLab(); }
        renderGate('code', mail.value.trim().toLowerCase(), r.data);
      } }, [
        el('label', { for: 'g-name' }, ['Name', name]), el('label', { for: 'g-email' }, ['Email address', mail]),
        el('label', { class: 'check', for: 'g-mk' }, [mk, el('span', { text: 'Send me occasional updates about VCRT courses (optional)' })]),
        err, go,
        el('p', { class: 'hint' }, ['By continuing you agree that we store your email, name and practice results to run your account. ', el('a', { href: '/privacy/', text: 'Privacy notice' }), '.'])]);
      box.appendChild(form); mail.focus();
    } else {
      box.appendChild(el('h2', { text: 'Check your email' }));
      box.appendChild(el('p', { class: 'lead' }, ['We sent a 6-digit code to ', el('strong', { text: email }), '. It works for ' + ((info && info.minutes) || 10) + ' minutes. Check your spam folder if you do not see it.']));
      if (info && info.devCode) box.appendChild(el('p', { class: 'devbox' }, ['Local test mode: your code is ', el('strong', { text: info.devCode })]));
      var code = el('input', { id: 'g-code', type: 'text', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '6', pattern: '[0-9]*', placeholder: '123456', 'aria-label': '6-digit code' });
      var vb = el('button', { class: 'btn', type: 'submit' }, ['Verify and continue']);
      var again = el('button', { class: 'linkbtn', type: 'button' }, ['Send a new code']);
      var wait = 30; again.disabled = true;
      var tick = setInterval(function () { wait--; if (!document.body.contains(again)) { clearInterval(tick); return; } if (wait <= 0) { again.disabled = false; again.textContent = 'Send a new code'; clearInterval(tick); } else again.textContent = 'Send a new code (' + wait + 's)'; }, 1000);
      again.textContent = 'Send a new code (30s)';
      again.addEventListener('click', async function () { again.disabled = true; var r = await api('/api/auth/request', { body: { email: email } }); if (!r.ok) { showErr(r.data.error || 'Could not send a new code.'); again.disabled = false; } else renderGate('code', email, r.data); });
      var form2 = el('form', { class: 'gform', novalidate: true, onsubmit: async function (e) {
        e.preventDefault(); err.hidden = true;
        if (code.value.replace(/\D/g, '').length !== 6) { showErr('Enter the 6-digit code from your email.'); code.focus(); return; }
        vb.disabled = true; vb.textContent = 'Checking...';
        var r = await api('/api/auth/verify', { body: { email: email, code: code.value } });
        vb.disabled = false; vb.textContent = 'Verify and continue';
        if (!r.ok) { showErr((r.data && r.data.error) || 'Something went wrong. Please try again.'); code.select(); return; }
        S.user = r.data.user; loadLab();
      } }, [el('label', { for: 'g-code' }, ['Sign-in code', code]), err, vb,
            el('p', { class: 'hint' }, [again, ' · ', el('button', { class: 'linkbtn', type: 'button', onclick: function () { renderGate('email', email); } }, ['Use a different email'])])]);
      box.appendChild(form2); code.focus();
    }
  }
  async function signOut() { await api('/api/auth/logout', { body: {} }); S.user = null; S.Q = []; S.session = null; S.summary = null; renderGate(); }

  /* ---------- load questions + progress ---------- */
  async function loadLab() {
    clear(app).appendChild(el('p', { class: 'loading', text: 'Loading your questions...' }));
    var res = await Promise.all([api('/api/questions'), api('/api/progress')]);
    if (res[0].status === 401) { S.user = null; return renderGate(); }
    if (!res[0].ok || !res[1].ok) return renderUnavailable(res[0].ok ? res[1] : res[0]);
    S.cats = res[0].data.categories; S.Q = res[0].data.questions; S.byId = {}; S.catName = {};
    S.cats.forEach(function (c) { S.catName[c.id] = c.name; }); S.Q.forEach(function (q) { S.byId[q.id] = q; });
    S.progress = res[1].data.status || {}; S.history = res[1].data.history || [];
    var h = S.pendingHash; S.pendingHash = null;
    if (h && S.catName[h[1]]) { S.tab = 'browse'; S.browse.cat = h[1]; S.browse.cur = h[2] && S.byId[h[2]] ? h[2] : null; }
    renderLab();
  }

  /* ---------- lab shell with tabs ---------- */
  function renderLab() {
    clear(app);
    var who = S.user.name || S.user.email;
    app.appendChild(el('div', { class: 'userbar' }, [el('span', {}, ['Signed in as ', el('strong', { text: who })]), el('button', { class: 'linkbtn', type: 'button', onclick: signOut }, ['Sign out'])]));
    var tabs = [['start', 'Practice session'], ['browse', 'Browse questions'], ['results', 'My results']];
    app.appendChild(el('div', { class: 'tabs', role: 'group', 'aria-label': 'Lab sections' }, tabs.map(function (t) {
      return el('button', { class: 'tab', type: 'button', 'aria-pressed': String(S.tab === t[0]), onclick: function () { if (S.session && !S.summary && S.tab === 'start' && !confirm('Leave this session? Your answers so far will be discarded.')) return; if (t[0] !== 'start') { S.session = null; } S.tab = t[0]; S.summary = null; renderLab(); } }, [t[1]]);
    })));
    var body = el('div', { class: 'panel tabbody', id: 'tabbody' }); app.appendChild(body);
    if (S.tab === 'start') { if (S.summary) renderSummary(body); else if (S.session) renderSession(body); else renderSetup(body); }
    else if (S.tab === 'browse') renderBrowse(body); else renderResults(body);
  }

  /* ---------- reusable question widget ---------- */
  function questionWidget(q, opts) {
    var wrap = el('div', { class: 'qwrap' });
    var stag = el('span', { class: 'tag st', text: opts.hideStatus ? '' : statusText(q.id) }); if (opts.hideStatus) stag.hidden = true;
    wrap.appendChild(el('div', { class: 'meta' }, [el('span', { class: 'tag', text: S.catName[q.cat] }), el('span', { class: 'tag lvl-' + q.level, text: q.level }), stag, opts.position ? el('span', { class: 'tag', text: opts.position }) : null]));
    wrap.appendChild(el('h2', { class: 'qtitle', tabindex: '-1', id: 'qtitle', text: q.title }));
    wrap.appendChild(rich(el('div', { class: 'prompt' }), q.prompt));
    function done(status, extra) {
      saveStatus(q.id, status); stag.textContent = statusText(q.id); if (opts.onResult) opts.onResult(q, status, extra || {});
    }
    if (q.type === 'mcq') mcq(q, wrap, done, opts); else openQ(q, wrap, done, opts);
    return wrap;
  }
  function statusText(id) { var s = stat(id); return s === 'u' ? 'Understood' : s === 'r' ? 'Need to revisit' : 'Not attempted'; }

  function mcq(q, wrap, done, opts) {
    var order = shuffle(q.options.map(function (_, i) { return i; })), answered = null, fs = el('fieldset'), fb = el('div', { role: 'status' }), actions = el('div', { class: 'actions' });
    function paint() {
      clear(fs).appendChild(el('legend', { text: 'Choose one answer' })); clear(fb); clear(actions);
      var inputs = [];
      order.forEach(function (oi, pos) {
        var input = el('input', { type: 'radio', name: 'o-' + q.id, value: String(oi), id: 'o' + pos }); if (answered) { input.disabled = true; if (answered.pick === oi) input.checked = true; }
        inputs.push(input); var txt = el('span'); inline(txt, q.options[oi]); var lab = el('label', { class: 'opt', for: 'o' + pos }, [input, txt]);
        if (answered) { if (oi === q.answer) { lab.classList.add('good'); txt.appendChild(el('span', { class: 'note', text: 'Correct answer' })); } else if (answered.pick === oi) { lab.classList.add('bad'); txt.appendChild(el('span', { class: 'note', text: 'Your answer' })); } }
        fs.appendChild(lab);
      });
      if (!answered) {
        actions.appendChild(el('button', { class: 'btn', type: 'button', onclick: function () {
          var pick = null; inputs.forEach(function (i) { if (i.checked) pick = Number(i.value); });
          if (pick === null) { clear(fb).appendChild(el('p', { class: 'msg info', text: 'Choose an option first, then check your answer.' })); return; }
          answered = { pick: pick }; var ok = pick === q.answer; done(ok ? 'u' : 'r', { mcq: true, correct: ok }); paint();
        } }, ['Check answer']));
      } else {
        var ok = answered.pick === q.answer;
        fb.appendChild(el('p', { class: 'msg ' + (ok ? 'ok' : 'bad'), text: ok ? 'Correct. Well done!' : 'Not quite. The correct answer is highlighted above.' }));
        var ex = el('div', { class: 'expl' }); inline(ex.appendChild(el('p')), q.explanation);
        fb.appendChild(el('div', { class: 'reveal' }, [el('h3', { text: 'Explanation' }), ex]));
        if (opts.allowRetry) actions.appendChild(el('button', { class: 'btn ghost', type: 'button', onclick: function () { answered = null; order = shuffle(order); paint(); } }, ['Try again']));
      }
    }
    wrap.appendChild(fs); wrap.appendChild(actions); wrap.appendChild(fb); paint();
  }

  function openQ(q, wrap, done, opts) {
    var code = q.type === 'code', ta = el('textarea', { id: 'ta', class: code ? '' : 'plain', 'aria-label': 'Your attempt', placeholder: code ? 'Write your answer here. A rough attempt is fine.' : 'Write your answer in your own words. A rough attempt is fine.' });
    wrap.appendChild(el('div', { class: 'answerbox' }, [el('label', { class: 'big', for: 'ta', text: 'Your attempt' }), ta]));
    var actions = el('div', { class: 'actions' }), fb = el('div', { role: 'status' }), rv = el('div'); wrap.appendChild(actions); wrap.appendChild(fb); wrap.appendChild(rv);
    var forced = false, shown = false, rated = false;
    function reveal() {
      shown = true; ta.readOnly = true; clear(actions); clear(fb);
      if (opts.allowRetry) actions.appendChild(el('button', { class: 'btn ghost', type: 'button', onclick: function () { shown = false; rated = false; forced = false; ta.readOnly = false; clear(rv); paintBtn(); } }, ['Try again']));
      clear(rv); var r = el('div', { class: 'reveal' }); rv.appendChild(r);
      r.appendChild(el('h3', { text: 'Expected answer' }));
      if (q.expectedCode) r.appendChild(codeBlock(q.expectedCode, q.lang));
      if (q.expectedList) { var ul = el('ul', { class: 'list' }); q.expectedList.forEach(function (t) { ul.appendChild(inline(el('li'), t)); }); r.appendChild(ul); }
      r.appendChild(el('h3', { text: 'Compare your attempt' })); r.appendChild(el('p', { text: 'Tick what your own answer covered. It does not need to match word for word.' }));
      var ch = el('div', { class: 'checks' }); (q.keyPoints || []).forEach(function (k, i) { ch.appendChild(el('label', {}, [el('input', { type: 'checkbox', id: 'k' + i }), inline(el('span'), k)])); }); r.appendChild(ch);
      r.appendChild(el('h3', { text: 'Explanation' })); var ex = el('div', { class: 'expl' }); inline(ex.appendChild(el('p')), q.explanation); r.appendChild(ex);
      r.appendChild(el('h3', { text: 'How did it go?' }));
      var msg = el('p', { class: 'msg ok', role: 'status', hidden: true });
      r.appendChild(el('div', { class: 'actions' }, [
        el('button', { class: 'btn go', type: 'button', onclick: function () { rated = true; done('u', { open: true }); msg.textContent = 'Marked as understood.'; msg.hidden = false; } }, ['I understood this']),
        el('button', { class: 'btn warn', type: 'button', onclick: function () { rated = true; done('r', { open: true }); msg.textContent = 'Marked to revisit.'; msg.hidden = false; } }, ['I need to revisit this'])]));
      r.appendChild(msg);
    }
    function paintBtn() {
      clear(actions); clear(fb);
      var b = el('button', { class: 'btn', type: 'button', onclick: function () {
        if (!ta.value.trim() && !forced) { forced = true; b.textContent = 'Show expected answer anyway'; clear(fb).appendChild(el('p', { class: 'msg info', text: 'Try writing something first. Even a rough attempt helps you learn. Or choose "Show expected answer anyway".' })); return; }
        reveal(); var t = rv.querySelector('h3'); if (t) t.scrollIntoView({ block: 'nearest' });
      } }, ['Show expected answer']); actions.appendChild(b);
    }
    paintBtn();
  }
  function codeBlock(text, lang) {
    var w = el('div', { class: 'codewrap' }); if (lang) w.appendChild(el('div', { class: 'lang', text: lang }));
    var btn = el('button', { class: 'copy', type: 'button', 'aria-label': 'Copy the expected answer', onclick: function () {
      function ok() { btn.textContent = 'Copied'; setTimeout(function () { btn.textContent = 'Copy'; }, 1500); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, function () {});
      else { var t = el('textarea'); t.value = text; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) {} document.body.removeChild(t); }
    } }, ['Copy']);
    w.appendChild(btn); w.appendChild(el('pre', { class: 'code' }, [el('code', { text: text, class: 'plain-code' })])); return w;
  }

  /* ---------- practice session: setup ---------- */
  function renderSetup(body) {
    var catSel = el('select', { id: 's-cat' }, [el('option', { value: 'all', text: 'All categories (' + S.Q.length + ')' })].concat(S.cats.map(function (c) { return el('option', { value: c.id, text: c.name + ' (' + count(function (q) { return q.cat === c.id; }) + ')' }); })));
    var lvlSel = el('select', { id: 's-lvl' }, [el('option', { value: 'all', text: 'All levels' })].concat(LEVELS.map(function (l) { return el('option', { text: l }); })));
    var numSel = el('select', { id: 's-num' }, [5, 10, 15, 20].map(function (n) { return el('option', { value: String(n), text: n + ' questions', selected: n === 10 }); }));
    var focusSel = el('select', { id: 's-focus' }, [['mix', 'Smart mix: revisit and new questions first'], ['new', 'Only questions I have not attempted'], ['r', 'Only questions I need to revisit'], ['any', 'Any question']].map(function (o) { return el('option', { value: o[0], text: o[1] }); }));
    var info = el('p', { class: 'hint', id: 's-info' }), err = el('p', { class: 'msg bad', role: 'alert', hidden: true });
    function pool() {
      var c = catSel.value, l = lvlSel.value, f = focusSel.value;
      return S.Q.filter(function (q) { if (c !== 'all' && q.cat !== c) return false; if (l !== 'all' && q.level !== l) return false; var s = stat(q.id); if (f === 'new') return !s; if (f === 'r') return s === 'r'; return true; });
    }
    function upd() { var n = pool().length; info.textContent = n + ' matching question' + (n === 1 ? '' : 's') + ' available.'; }
    [catSel, lvlSel, focusSel].forEach(function (s) { s.addEventListener('change', upd); });
    if (S.browse.cat !== 'all' && S.catName[S.browse.cat]) catSel.value = S.browse.cat;
    body.appendChild(el('h2', { class: 'qtitle', text: 'Start a practice session' }));
    body.appendChild(el('p', { class: 'lead', text: 'Choose what to practise. When you finish the last question you get a summary with your score, your weak areas and what to revisit.' }));
    body.appendChild(el('form', { class: 'setup', novalidate: true, onsubmit: function (e) {
      e.preventDefault(); var p = pool(); if (!p.length) { err.textContent = 'No questions match these choices. Try "Any question" or another category.'; err.hidden = false; return; }
      var n = Math.min(Number(numSel.value), p.length), f = focusSel.value;
      var scored = p.map(function (q) { var s = stat(q.id), w = f === 'mix' ? (s === 'r' ? 3 : s === 'u' ? 1 : 2) : 1; return { q: q, k: w + Math.random() * 0.9 }; }).sort(function (a, b) { return b.k - a.k; }).slice(0, n).map(function (x) { return x.q.id; });
      startSession(shuffle(scored), catSel.value, lvlSel.value);
    } }, [
      el('div', { class: 'row' }, [el('label', { for: 's-cat' }, ['Category', catSel]), el('label', { for: 's-lvl' }, ['Level', lvlSel])]),
      el('div', { class: 'row' }, [el('label', { for: 's-num' }, ['Number of questions', numSel]), el('label', { for: 's-focus' }, ['Focus', focusSel])]),
      info, err, el('div', { class: 'actions' }, [el('button', { class: 'btn', type: 'submit' }, ['Start session'])])]));
    upd();
  }
  function startSession(ids, cat, level) {
    S.session = { ids: ids, i: 0, res: {}, mcq: {}, t0: Date.now(), cat: cat, level: level, answered: false }; S.summary = null; S.tab = 'start'; renderLab();
  }

  /* ---------- practice session: running ---------- */
  function renderSession(body) {
    var se = S.session, q = S.byId[se.ids[se.i]], last = se.i === se.ids.length - 1;
    body.appendChild(el('div', { class: 'sesshead' }, [el('strong', { text: 'Practice session' }), el('span', { text: 'Question ' + (se.i + 1) + ' of ' + se.ids.length }),
      el('button', { class: 'linkbtn', type: 'button', onclick: function () { if (confirm('End the session now and see your summary?')) finishSession(); } }, ['End session now'])]));
    body.appendChild(el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(se.ids.length), 'aria-valuenow': String(se.i), 'aria-label': 'Session progress' }, [el('i', { style: 'width:' + Math.round(se.i / se.ids.length * 100) + '%' })]));
    var footer = el('div', { class: 'pager' });
    var qw = questionWidget(q, { hideStatus: true, allowRetry: false, onResult: function (qq, status, extra) {
      if (se.res[qq.id]) return; // only the first attempt counts for the score
      se.res[qq.id] = status; if (extra.mcq) se.mcq[qq.id] = extra.correct; se.answered = true; paintFooter();
    } });
    body.appendChild(qw); body.appendChild(footer);
    function paintFooter() {
      clear(footer); var done = !!se.res[q.id];
      footer.appendChild(el('button', { class: 'btn ghost', type: 'button', onclick: next }, [done ? (last ? 'Finish and see summary' : 'Next question \u2192') : (last ? 'Skip and finish' : 'Skip this question')]));
      if (done) footer.lastChild.className = 'btn' + (last ? ' go' : '');
    }
    function next() { if (last) { finishSession(); return; } se.i++; se.answered = false; renderLab(); var t = document.getElementById('qtitle'); if (t) t.focus({ preventScroll: true }); window.scrollTo({ top: document.getElementById('lab').offsetTop - 10 }); }
    paintFooter();
  }
  async function finishSession() {
    var se = S.session, ids = se.ids, u = 0, r = 0, s = 0, mc = 0, mt = 0, detail = [];
    ids.forEach(function (id) { var x = se.res[id] || 's'; if (x === 'u') u++; else if (x === 'r') r++; else s++; detail.push({ id: id, r: x }); if (id in se.mcq) { mt++; if (se.mcq[id]) mc++; } });
    var seconds = Math.min(86400, Math.round((Date.now() - se.t0) / 1000));
    S.summary = { ids: ids, res: se.res, u: u, r: r, s: s, mc: mc, mt: mt, seconds: seconds, cat: se.cat, level: se.level, saved: null };
    S.session = null; renderLab();
    var out = await api('/api/sessions', { body: { category: se.cat, level: se.level, total: ids.length, understood: u, revisit: r, skipped: s, correctMcq: mc, mcqTotal: mt, seconds: seconds, detail: detail } });
    S.summary.saved = out.ok; if (out.ok) S.history.unshift({ created_at: Date.now(), category: se.cat, level: se.level, total: ids.length, understood: u, revisit: r, skipped: s, correct_mcq: mc, mcq_total: mt, seconds: seconds });
    var note = document.getElementById('savednote'); if (note) note.textContent = out.ok ? 'Saved to your results.' : 'Could not save this summary to your account.';
  }

  /* ---------- end-of-practice summary ---------- */
  function renderSummary(body) {
    var m = S.summary, total = m.ids.length, p = pct(m.u, total);
    var msg = p >= 80 ? 'Excellent. You understood most of these questions.' : p >= 50 ? 'Good progress. Review the questions below, then try them again.' : 'A good start. Read the explanations again and practise these topics once more.';
    body.appendChild(el('h2', { class: 'qtitle', text: 'Session summary' }));
    body.appendChild(el('div', { class: 'score' }, [
      el('div', { class: 'ring', style: '--p:' + p, role: 'img', 'aria-label': p + ' percent understood' }, [el('span', { text: p + '%' })]),
      el('div', {}, [el('p', { class: 'big', text: m.u + ' of ' + total + ' understood' }), el('p', { class: 'lead', text: msg }),
        el('p', { class: 'hint', id: 'savednote', text: m.saved === null ? 'Saving to your results...' : m.saved ? 'Saved to your results.' : 'Could not save this summary to your account.' })])]));
    body.appendChild(el('div', { class: 'stats' }, [stat3(m.u, 'Understood', 'ok'), stat3(m.r, 'To revisit', 'warn'), stat3(m.s, 'Skipped', 'mute'), stat3(m.mt ? m.mc + '/' + m.mt : '-', 'Multiple choice correct', 'info'), stat3(fmtTime(m.seconds), 'Time taken', 'info')]));
    // breakdown by level (and by category when the session mixed categories)
    function group(keyFn, labelFn, keys) {
      var g = {}; m.ids.forEach(function (id) { var k = keyFn(S.byId[id]); g[k] = g[k] || { n: 0, u: 0 }; g[k].n++; if (m.res[id] === 'u') g[k].u++; });
      var rows = keys.filter(function (k) { return g[k]; }).map(function (k) { return hbar(labelFn(k), g[k].u, g[k].n); }); return rows;
    }
    var lv = group(function (q) { return q.level; }, function (k) { return k; }, LEVELS);
    if (lv.length > 1) { body.appendChild(el('h3', { class: 'sub', text: 'By level' })); lv.forEach(function (r) { body.appendChild(r); }); }
    var cg = group(function (q) { return q.cat; }, function (k) { return S.catName[k]; }, S.cats.map(function (c) { return c.id; }));
    if (cg.length > 1) { body.appendChild(el('h3', { class: 'sub', text: 'By category' })); cg.forEach(function (r) { body.appendChild(r); }); }
    var weak = m.ids.filter(function (id) { return m.res[id] !== 'u'; });
    if (weak.length) {
      body.appendChild(el('h3', { class: 'sub', text: 'Questions to revisit (' + weak.length + ')' }));
      var ul = el('ul', { class: 'weak' }); weak.forEach(function (id) { var q = S.byId[id]; ul.appendChild(el('li', {}, [el('button', { class: 'linkbtn', type: 'button', onclick: function () { S.summary = null; S.tab = 'browse'; S.browse.cat = q.cat; S.browse.cur = q.id; renderLab(); } }, [q.title]), el('span', { class: 'tag ' + (m.res[id] === 'r' ? 'warnt' : ''), text: m.res[id] === 'r' ? 'To revisit' : 'Skipped' }), el('span', { class: 'mute', text: ' ' + S.catName[q.cat] })])); });
      body.appendChild(ul);
    } else body.appendChild(el('p', { class: 'msg ok', text: 'You understood every question in this session.' }));
    body.appendChild(el('h3', { class: 'sub', text: 'All questions in this session' }));
    var all = el('ol', { class: 'allq' }); m.ids.forEach(function (id) { var x = m.res[id] || 's'; all.appendChild(el('li', {}, [el('span', { class: 'dot d-' + x, 'aria-hidden': 'true' }), ' ' + S.byId[id].title + ' ', el('span', { class: 'mute', text: x === 'u' ? '(understood)' : x === 'r' ? '(to revisit)' : '(skipped)' })])); }); body.appendChild(all);
    var acts = el('div', { class: 'actions' });
    if (weak.length) acts.appendChild(el('button', { class: 'btn warn', type: 'button', onclick: function () { S.summary = null; startSession(shuffle(weak), m.cat, m.level); } }, ['Practise the ' + weak.length + ' to revisit']));
    acts.appendChild(el('button', { class: 'btn', type: 'button', onclick: function () { S.summary = null; renderLab(); } }, ['Start a new session']));
    acts.appendChild(el('button', { class: 'btn ghost', type: 'button', onclick: function () { S.summary = null; S.tab = 'results'; renderLab(); } }, ['See my results']));
    body.appendChild(acts);
  }
  function stat3(v, label, kind) { return el('div', { class: 'stat s-' + kind }, [el('b', { text: String(v) }), el('span', { text: label })]); }
  function hbar(label, a, b) { return el('div', { class: 'hbar' }, [el('span', { class: 'hl', text: label }), el('div', { class: 'bar' }, [el('i', { style: 'width:' + pct(a, b) + '%' })]), el('span', { class: 'hv', text: a + '/' + b })]); }

  /* ---------- browse ---------- */
  function browseList() {
    var b = S.browse; return S.Q.filter(function (q) {
      if (b.cat !== 'all' && q.cat !== b.cat) return false; if (b.level !== 'all' && q.level !== b.level) return false;
      var s = stat(q.id); if (b.status === 'new') return !s; if (b.status === 'r' || b.status === 'u') return s === b.status; return true; });
  }
  function renderBrowse(body) {
    var b = S.browse, list = browseList();
    if (b.cur && !S.byId[b.cur]) b.cur = null;
    if (b.cur && list.indexOf(S.byId[b.cur]) < 0) { b.cat = S.byId[b.cur].cat; b.level = 'all'; b.status = 'all'; list = browseList(); }
    if (!b.cur || list.indexOf(S.byId[b.cur]) < 0) b.cur = list.length ? list[0].id : null;
    var idx = b.cur ? list.indexOf(S.byId[b.cur]) : -1, PS = 50;
    b.page = Math.floor(Math.max(0, idx) / PS);
    var cats = el('div', { class: 'cats', role: 'group', 'aria-label': 'Category' }, [catBtn('all', 'All categories', count(function (q) { return stat(q.id) === 'u'; }) + ' of ' + S.Q.length + ' understood')].concat(S.cats.map(function (c) {
      return catBtn(c.id, c.name, c.blurb + ' \u00b7 ' + count(function (q) { return q.cat === c.id && stat(q.id) === 'u'; }) + '/' + count(function (q) { return q.cat === c.id; })); })));
    function catBtn(id, name, sub) { return el('button', { class: 'cat', type: 'button', 'aria-pressed': String(b.cat === id), onclick: function () { b.cat = id; b.cur = null; renderLab(); } }, [el('b', { text: name }), el('span', { text: sub })]); }
    var lvl = el('select', { id: 'f-level', onchange: function (e) { b.level = e.target.value; b.cur = null; renderLab(); } }, [el('option', { value: 'all', text: 'All levels' })].concat(LEVELS.map(function (l) { return el('option', { value: l, text: l, selected: b.level === l }); })));
    var st = el('select', { id: 'f-status', onchange: function (e) { b.status = e.target.value; b.cur = null; renderLab(); } }, [['all', 'All questions'], ['new', 'Not attempted'], ['r', 'Need to revisit'], ['u', 'Understood']].map(function (o) { return el('option', { value: o[0], text: o[1], selected: b.status === o[0] }); }));
    body.appendChild(el('div', { class: 'controls' }, [cats, el('div', { class: 'row' }, [el('label', { for: 'f-level' }, ['Level', lvl]), el('label', { for: 'f-status' }, ['Status', st]),
      el('button', { class: 'btn ghost', type: 'button', onclick: function () { var pool = list.filter(function (q) { return stat(q.id) !== 'u' && q.id !== b.cur; }); if (!pool.length) pool = list.filter(function (q) { return q.id !== b.cur; }); if (pool.length) { b.cur = pool[Math.floor(Math.random() * pool.length)].id; renderLab(); } } }, ['Random question'])])]));
    if (!list.length) { body.appendChild(el('div', { class: 'empty' }, [el('p', { text: 'No questions match these filters.' }), el('button', { class: 'btn ghost', type: 'button', onclick: function () { b.level = 'all'; b.status = 'all'; renderLab(); } }, ['Clear filters'])])); return; }
    var from = b.page * PS, to = Math.min(list.length, from + PS), nav = el('div', { class: 'qnav', role: 'group', 'aria-label': 'Questions' });
    if (list.length > PS) nav.appendChild(el('span', { class: 'pgnote', text: 'Questions ' + (from + 1) + '\u2013' + to + ' of ' + list.length }));
    for (var i = from; i < to; i++) (function (i) { var q = list[i], s = stat(q.id); nav.appendChild(el('button', { class: 'qn' + (s ? ' s-' + s : ''), type: 'button', title: q.title, 'aria-label': 'Question ' + (i + 1) + ': ' + q.title + (s === 'u' ? ' (understood)' : s === 'r' ? ' (to revisit)' : ''), 'aria-current': String(q.id === b.cur), onclick: function () { b.cur = q.id; renderLab(); focusTitle(); } }, [String(i + 1)])); })(i);
    body.appendChild(nav);
    var q = S.byId[b.cur];
    try { history.replaceState(null, '', '#/' + q.cat + '/' + q.id); } catch (e) {}
    var qb = el('div', { class: 'qbody' }); body.appendChild(qb);
    qb.appendChild(questionWidget(q, { allowRetry: true, position: 'Question ' + (idx + 1) + ' of ' + list.length, onResult: function () { updateNavDots(); } }));
    var pager = el('div', { class: 'pager' }, [
      el('button', { class: 'btn ghost', type: 'button', disabled: idx <= 0, onclick: function () { b.cur = list[idx - 1].id; renderLab(); focusTitle(); } }, ['\u2190 Previous']),
      el('button', { class: 'btn ghost', type: 'button', disabled: idx >= list.length - 1, onclick: function () { b.cur = list[idx + 1].id; renderLab(); focusTitle(); } }, ['Next \u2192'])]);
    qb.appendChild(pager);
    function updateNavDots() { var btns = nav.querySelectorAll('.qn'); btns.forEach(function (bt, k) { var s = stat(list[from + k].id); bt.className = 'qn' + (s ? ' s-' + s : ''); }); }
  }
  function focusTitle() { var t = document.getElementById('qtitle'); if (t) t.focus({ preventScroll: true }); }

  /* ---------- my results ---------- */
  function renderResults(body) {
    var total = S.Q.length, u = count(function (q) { return stat(q.id) === 'u'; }), r = count(function (q) { return stat(q.id) === 'r'; });
    body.appendChild(el('h2', { class: 'qtitle', text: 'My results' }));
    body.appendChild(el('div', { class: 'stats' }, [stat3(u + '/' + total, 'Understood', 'ok'), stat3(r, 'To revisit', 'warn'), stat3(total - u - r, 'Not attempted', 'mute'), stat3(S.history.length, 'Sessions (recent)', 'info')]));
    body.appendChild(el('h3', { class: 'sub', text: 'Progress by category' }));
    S.cats.forEach(function (c) { body.appendChild(hbar(c.name, count(function (q) { return q.cat === c.id && stat(q.id) === 'u'; }), count(function (q) { return q.cat === c.id; }))); });
    body.appendChild(el('h3', { class: 'sub', text: 'Recent practice sessions' }));
    if (!S.history.length) body.appendChild(el('p', { class: 'mute', text: 'No sessions yet. Start a practice session to see your summaries here.' }));
    else { var tb = el('tbody'); S.history.slice(0, 15).forEach(function (h) { var scope = (h.category === 'all' ? 'All categories' : (S.catName[h.category] || h.category)) + (h.level === 'all' ? '' : ' \u00b7 ' + h.level); tb.appendChild(el('tr', {}, [el('td', { text: new Date(h.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) }), el('td', { text: scope }), el('td', { text: h.understood + '/' + h.total + ' (' + pct(h.understood, h.total) + '%)' }), el('td', { text: fmtTime(h.seconds) })])); });
      body.appendChild(el('div', { class: 'tablewrap' }, [el('table', {}, [el('thead', {}, [el('tr', {}, ['Date', 'Practised', 'Understood', 'Time'].map(function (t) { return el('th', { text: t, scope: 'col' }); }))]), tb])])); }
    var rw = el('p', { class: 'hint' });
    function paintReset() { clear(rw); if (!S.confirmReset) rw.appendChild(el('button', { class: 'linkbtn', type: 'button', onclick: function () { S.confirmReset = true; paintReset(); } }, ['Reset my question progress'])); else { rw.appendChild(document.createTextNode('Clear all understood / revisit marks? ')); rw.appendChild(el('button', { class: 'linkbtn', type: 'button', onclick: async function () { var x = await api('/api/progress', { body: { reset: true } }); S.confirmReset = false; if (x.ok) { S.progress = {}; renderLab(); } else toast('Could not reset right now.'); } }, ['Yes, reset'])); rw.appendChild(document.createTextNode(' \u00b7 ')); rw.appendChild(el('button', { class: 'linkbtn', type: 'button', onclick: function () { S.confirmReset = false; paintReset(); } }, ['Cancel'])); } }
    paintReset(); body.appendChild(rw);
  }

  window.addEventListener('hashchange', function () {
    var m = (location.hash || '').match(/^#\/([\w-]+)(?:\/([\w-]+))?$/);
    if (!m || !S.user || !S.Q.length || !S.catName[m[1]] || (S.session && !S.summary)) return;
    S.tab = 'browse'; S.summary = null; S.browse.cat = m[1]; S.browse.level = 'all'; S.browse.status = 'all'; S.browse.cur = m[2] && S.byId[m[2]] ? m[2] : null; renderLab();
  });
  init();
})();
