(function () {
  'use strict';

  var GROUPS = [
    ['Body', [1, 2, 3, 4, 5]],
    ['Vibe', [6, 7, 8, 9, 10, 11, 12, 13]],
    ['Lifestyle and drip', [14, 15, 16, 17, 18, 19, 20]],
    ['Mind, online and status', [21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35]]
  ];
  var ADV_GROUPS = [
    ['Body', [1, 2, 3, 4, 5]],
    ['Vibe', [6, 7, 8, 9, 10, 11, 36, 12, 13]],
    ['Lifestyle and drip', [14, 15, 16, 17, 18, 19, 20]],
    ['Intellect', [21, 37, 22, 23, 38, 24, 25, 26, 27, 28]],
    ['Online, social and status', [29, 30, 31, 32, 39, 33, 34, 35]]
  ];

  var M, AX, P, SORTED, XSTAR, XDEF, NEAR, QUIZ, SLANG = [];
  var state = { x: null, answers: {}, qi: 0, friend: null, fromQuiz: false };
  var $ = function (id) { return document.getElementById(id); };
  var SVGNS = 'http://www.w3.org/2000/svg';

  // ------------------------------------------------------------ formatting
  function dec(step) { return step >= 1 ? 0 : step >= 0.1 ? 1 : 2; }
  function num(v, d) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function ordinal(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function shortUnit(col) {
    var u = AX[col - 1].unit;
    if (/^0 /.test(u) || u === '0-100' || u === 'trivia score, 0-100') return '/ 100';
    if (u === '0.0-4.0') return '';
    if (u === 'savings rate, %') return '%';
    return u;
  }
  function fmtVal(col, v) {
    var a = AX[col - 1];
    if (v === null || v === undefined || isNaN(v)) return '—';
    if (col === 14 || col === 39) return v >= 0.5 ? 'yes' : 'no';
    if (col === 38) return M.genres[Math.round(v) - 1];
    if (col === 12) return num(Math.round(v / 100) * 100, 0) + ' words/day';
    if (col === 17) return (v >= 0 ? '+' : '') + num(v, 0) + ' mph';
    var u = shortUnit(col);
    var d = dec(a.step);
    if (col === 13 && v < 1 && v > 0) d = 1;
    return num(v, d) + (u ? (u === '%' ? '%' : ' ' + u) : '');
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ------------------------------------------------------------ profile
  function buildX(answers) {
    var x = XDEF.slice();
    QUIZ.forEach(function (q) {
      var a = answers[q.id];
      if (!a) return;
      var col = Array.isArray(q.cols) ? q.cols[0] : q.cols;
      if (q.type === 'chess') { x[20] = a.value; x[36] = a.win; return; }
      if (q.type === 'mcq') { x[col - 1] = 20 * a.correct; return; }
      x[col - 1] = a.value;
    });
    x[30] = Math.max(x[30], 90);
    return x;
  }

  // ------------------------------------------------------------ quiz
  function startQuiz() {
    state.answers = {}; state.qi = 0; state.friend = null;
    $('landing').hidden = true; $('results').hidden = true; $('advanced').hidden = true; $('mobilebar').hidden = true;
    $('quiz').hidden = false;
    renderCard();
    window.scrollTo(0, $('quiz').offsetTop - 8);
  }

  function opt(label, desc, key, selected, onClick) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'opt' + (selected ? ' on' : '');
    b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', selected ? 'true' : 'false');
    b.innerHTML = (key ? '<span class="okey" aria-hidden="true">' + key + '</span>' : '') +
      '<span class="otext"><span class="olabel">' + esc(label) + '</span>' +
      (desc ? '<span class="odesc">' + esc(desc) + '</span>' : '') + '</span>';
    b.addEventListener('click', onClick);
    return b;
  }

  function group(name) {
    var g = document.createElement('div'); g.className = 'opts'; g.setAttribute('role', 'radiogroup');
    g.setAttribute('aria-label', name); return g;
  }

  function nextBtn(label, enabled, onClick) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn primary next';
    b.textContent = label || 'Continue'; b.disabled = !enabled; b.addEventListener('click', onClick);
    return b;
  }

  function renderCard() {
    var q = QUIZ[state.qi], card = $('card'), n = QUIZ.length;
    $('qcount').textContent = (state.qi + 1) + ' / ' + n;
    $('qprog').style.width = (100 * state.qi / n) + '%';
    $('qprog').parentNode.setAttribute('aria-valuenow', Math.round(100 * state.qi / n));
    $('qback').style.visibility = state.qi === 0 ? 'hidden' : 'visible';
    card.innerHTML = '';
    var col = Array.isArray(q.cols) ? q.cols[0] : q.cols;
    var ax = document.createElement('div'); ax.className = 'qaxis';
    ax.textContent = 'Axis ' + AX[col - 1].axis + ' · ' + AX[col - 1].label;
    var h = document.createElement('h2'); h.className = 'qprompt'; h.textContent = q.prompt; h.tabIndex = -1;
    card.appendChild(ax); card.appendChild(h);
    if (q.hint) { var p = document.createElement('p'); p.className = 'qhint'; p.textContent = q.hint; card.appendChild(p); }
    var a = state.answers[q.id];
    var body = document.createElement('div'); body.className = 'qbody';
    card.appendChild(body);

    if (q.type === 'choice' || q.type === 'stops' || q.type === 'stance') {
      var g = group(q.prompt);
      if (q.type === 'stops') g.classList.add('stops');
      q.options.forEach(function (o, i) {
        g.appendChild(opt(o.label, o.desc, i + 1, a && a.index === i, function () {
          state.answers[q.id] = { index: i, value: o.value };
          renderCard(); setTimeout(next, 160);
        }));
      });
      body.appendChild(g);
      if (q.id === 'pitch') body.appendChild(pitchWidget(q));
    } else if (q.type === 'chess') {
      var g1 = group(q.prompt);
      q.options.forEach(function (o, i) {
        g1.appendChild(opt(o.label, '', i + 1, a && a.index === i, function () {
          var cur = state.answers[q.id] || {};
          cur.index = i; cur.value = o.value;
          if (i === 0) { cur.win = 50; cur.windex = 1; }
          state.answers[q.id] = cur;
          renderCard();
          if (i === 0) setTimeout(next, 160);
        }));
      });
      body.appendChild(g1);
      if (a && a.index > 0) {
        var h3 = document.createElement('h3'); h3.className = 'qsub'; h3.textContent = q.follow.prompt; body.appendChild(h3);
        var g2 = group(q.follow.prompt);
        q.follow.options.forEach(function (o, i) {
          g2.appendChild(opt(o.label, '', null, a.windex === i, function () {
            state.answers[q.id].win = o.value; state.answers[q.id].windex = i;
            renderCard(); setTimeout(next, 160);
          }));
        });
        body.appendChild(g2);
      }
    } else if (q.type === 'mcq') {
      var sel = (a && a.sel) ? a.sel.slice() : new Array(q.items.length).fill(null);
      q.items.forEach(function (it, j) {
        var f = document.createElement('div'); f.className = 'mcq';
        var t = document.createElement('div'); t.className = 'mcqq'; t.textContent = (j + 1) + '. ' + it.q; f.appendChild(t);
        var gg = group(it.q); gg.classList.add('compact');
        it.choices.forEach(function (c, i) {
          gg.appendChild(opt(c, '', null, sel[j] === i, function () {
            sel[j] = i;
            var correct = 0; sel.forEach(function (s, k) { if (s !== null && s + 1 === q.items[k].answer) correct++; });
            state.answers[q.id] = { sel: sel.slice(), correct: correct, done: sel.every(function (s) { return s !== null; }) };
            renderCard();
          }));
        });
        f.appendChild(gg); body.appendChild(f);
      });
      body.appendChild(nextBtn('Continue', a && a.done, next));
    } else if (q.type === 'slang') {
      var ta = document.createElement('textarea'); ta.rows = 4; ta.placeholder = 'e.g. "no cap that place was bussin fr"';
      ta.setAttribute('aria-label', q.prompt); ta.value = (a && a.text) || '';
      var out = document.createElement('p'); out.className = 'qhint result';
      var upd = function () {
        var r = slangRate(ta.value);
        out.textContent = r.words ? (r.hits + ' slang term' + (r.hits === 1 ? '' : 's') + ' in ' + r.words + ' words: ' + r.rate.toFixed(1) + ' per 100 words.') : 'Nothing counted yet.';
        return r;
      };
      ta.addEventListener('input', upd); upd();
      body.appendChild(ta); body.appendChild(out);
      var row = document.createElement('div'); row.className = 'row2';
      row.appendChild(nextBtn('Use this text', true, function () {
        var r = upd();
        if (!r.words) { state.answers[q.id] = { value: XDEF[26], skipped: true }; }
        else state.answers[q.id] = { value: r.rate, text: ta.value };
        next();
      }));
      var sk = document.createElement('button'); sk.type = 'button'; sk.className = 'btn'; sk.textContent = 'Skip (use median)';
      sk.addEventListener('click', function () { state.answers[q.id] = { value: XDEF[26], skipped: true }; next(); });
      row.appendChild(sk); body.appendChild(row);
      setTimeout(function () { ta.focus(); }, 30);
    } else if (q.type === 'number') {
      var wrap = document.createElement('div'); wrap.className = 'row2';
      var inp = document.createElement('input'); inp.type = 'number'; inp.min = 0; inp.max = 4; inp.step = 0.01;
      inp.setAttribute('aria-label', 'GPA'); inp.placeholder = '3.50'; inp.className = 'gpa'; inp.inputMode = 'decimal';
      if (a && !a.skipped) inp.value = a.value;
      var go = nextBtn('Continue', true, function () {
        var v = parseFloat(inp.value);
        if (isNaN(v)) { inp.focus(); return; }
        v = Math.round(Math.min(4, Math.max(0, v)) * 100) / 100;
        state.answers[q.id] = { value: v }; next();
      });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); go.click(); } });
      wrap.appendChild(inp); wrap.appendChild(go);
      var ns = document.createElement('button'); ns.type = 'button'; ns.className = 'btn'; ns.textContent = q.options.label;
      ns.addEventListener('click', function () { state.answers[q.id] = { value: q.options.value, skipped: true }; next(); });
      wrap.appendChild(ns); body.appendChild(wrap);
      setTimeout(function () { inp.focus(); }, 30);
    } else if (q.type === 'fixed') {
      var lk = document.createElement('div'); lk.className = 'locked';
      lk.innerHTML = '<div class="padlock" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28"><rect x="4" y="10" width="16" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></div>' +
        '<div><div class="olabel">' + esc(q.options.label) + '</div><div class="odesc">' + esc(q.options.desc) + '</div></div>';
      body.appendChild(lk);
      body.appendChild(nextBtn('Continue', true, function () { state.answers[q.id] = { value: q.options.value }; next(); }));
    }
    document.querySelector('#quiz .keys').hidden = ['choice', 'stops', 'stance', 'chess'].indexOf(q.type) < 0;
    var act = document.activeElement;
    if (!act || (act.tagName !== 'TEXTAREA' && act.tagName !== 'INPUT')) {
      var ft = card.querySelector('.opt.on') || card.querySelector('.opt') || card.querySelector('.next') || h;
      ft.focus({ preventScroll: true });
    }
  }

  function next() {
    var q = QUIZ[state.qi], a = state.answers[q.id];
    if (q.type === 'fixed' && !a) { state.answers[q.id] = { value: q.options.value }; a = state.answers[q.id]; }
    if (!a) return;
    if (q.type === 'mcq' && !a.done) return;
    if (q.type === 'chess' && a.win === undefined) return;
    if (state.qi < QUIZ.length - 1) { state.qi++; renderCard(); }
    else finishQuiz();
  }
  function back() { if (state.qi > 0) { state.qi--; renderCard(); } }

  function finishQuiz() {
    state.x = buildX(state.answers);
    state.fromQuiz = true;
    $('quiz').hidden = true;
    showResults(true);
  }

  document.addEventListener('keydown', function (e) {
    if ($('quiz').hidden) return;
    var tag = (e.target && e.target.tagName) || '';
    if (tag === 'TEXTAREA' || tag === 'INPUT') return;
    if (/^[1-9]$/.test(e.key)) {
      var g = $('card').querySelector('.opts');
      if (!g) return;
      var b = g.querySelectorAll('.opt')[parseInt(e.key, 10) - 1];
      if (b) { e.preventDefault(); b.click(); }
    } else if (e.key === 'Enter') {
      if (tag === 'BUTTON' && e.target.classList.contains('opt')) return;
      e.preventDefault(); next();
    } else if (e.key === 'Backspace' || e.key === 'ArrowLeft') {
      e.preventDefault(); back();
    }
  });

  // ------------------------------------------------------------ slang
  function slangRate(text) {
    var clean = String(text || '').toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9' ]+/g, ' ');
    var words = clean.split(/\s+/).filter(Boolean);
    if (!words.length) return { words: 0, hits: 0, rate: 0 };
    var joined = ' ' + words.join(' ') + ' ', hits = 0;
    SLANG.filter(function (t) { return t.indexOf(' ') >= 0; }).forEach(function (t) {
      var re = new RegExp(' ' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' ', 'g');
      var m = joined.match(re); if (m) { hits += m.length; joined = joined.replace(re, ' _ '); }
    });
    var single = {}; SLANG.forEach(function (t) { if (t.indexOf(' ') < 0) single[t] = true; });
    joined.split(' ').forEach(function (w) { if (single[w]) hits++; });
    var rate = Math.min(20, Math.round(1000 * hits / words.length) / 10);
    return { words: words.length, hits: hits, rate: rate };
  }

  // ------------------------------------------------------------ pitch
  function pitchWidget(q) {
    var w = document.createElement('div'); w.className = 'pitchw';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = 'Measure it (4 s, microphone)';
    var s = document.createElement('span'); s.className = 'qhint'; s.setAttribute('aria-live', 'polite');
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { b.disabled = true; s.textContent = 'Microphone not available in this browser.'; }
    b.addEventListener('click', function () {
      b.disabled = true; s.textContent = 'Listening. Speak normally, for example by counting to ten.';
      measurePitch(function (hz, err) {
        b.disabled = false;
        if (err || !hz) { s.textContent = err || 'No voice detected. Try again, closer to the microphone.'; return; }
        state.answers[q.id] = { index: -1, value: hz, measured: true };
        s.textContent = 'Measured: ' + hz + ' Hz.';
        setTimeout(next, 700);
      });
    });
    w.appendChild(b); w.appendChild(s);
    return w;
  }
  function measurePitch(done) {
    var stream, ctx;
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }).then(function (st) {
      stream = st;
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      var src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
      an.fftSize = 2048; src.connect(an);
      var buf = new Float32Array(an.fftSize), est = [], t0 = performance.now();
      (function loop() {
        an.getFloatTimeDomainData(buf);
        var f = autocorr(buf, ctx.sampleRate);
        if (f) est.push(f);
        if (performance.now() - t0 < 4000) requestAnimationFrame(loop);
        else {
          stream.getTracks().forEach(function (t) { t.stop(); }); ctx.close();
          if (est.length < 8) { done(null); return; }
          est.sort(function (a, b) { return a - b; });
          done(Math.round(Math.min(180, Math.max(85, est[Math.floor(est.length / 2)]))));
        }
      })();
    }).catch(function () { done(null, 'Microphone permission was not granted. Choose an option above instead.'); });
  }
  function autocorr(buf, sr) {
    var n = buf.length, rms = 0, i;
    for (i = 0; i < n; i++) rms += buf[i] * buf[i];
    rms = Math.sqrt(rms / n);
    if (rms < 0.01) return null;
    var minLag = Math.floor(sr / 300), maxLag = Math.floor(sr / 60), best = -1, bestLag = -1;
    for (var lag = minLag; lag <= maxLag; lag++) {
      var c = 0;
      for (i = 0; i < n - lag; i++) c += buf[i] * buf[i + lag];
      c /= (n - lag);
      if (c > best) { best = c; bestLag = lag; }
    }
    if (bestLag < 0 || best < 0.3 * rms * rms) return null;
    return sr / bestLag;
  }

  // ------------------------------------------------------------ results
  function evaluateProfile(x) {
    var r = TTModel.evaluate(x, P);
    var m = TTModel.match(x, M.archetypes, AX, M.archetypeMatch);
    return { T: r.T, percentile: TTModel.percentile(r.T, SORTED), match: m,
      archetype: M.archetypes[m.index].name, gaps: TTModel.gaps(x, XSTAR, P, AX) };
  }

  function showResults(scroll) {
    var x = state.x, r = evaluateProfile(x);
    $('results').hidden = false;
    $('landing').hidden = true;
    $('rT').textContent = r.T.toFixed(1);
    var pct = r.percentile;
    $('rPct').textContent = ordinal(Math.floor(pct)) + ' percentile · above ' + (pct >= 99.995 ? '99.99' : pct.toFixed(1)) + '% of 10,000 synthetic men';
    $('rBar').style.width = Math.max(0.5, Math.min(100, pct)) + '%';
    $('rOpt').textContent = (100 * r.T / M.optimum.T).toFixed(1) + '% of T(x*) = ' + M.optimum.T.toFixed(1) + ' ngE';
    var order = r.match.w.map(function (w, i) { return [w, i]; }).sort(function (a, b) { return b[0] - a[0]; });
    var top = M.archetypes[r.match.index];
    $('rArch').textContent = top.name;
    $('rArch').classList.toggle('italic', r.match.index === 0);
    $('rArchDesc').textContent = top.description;
    var second = order[0][1] === r.match.index ? order[1] : order[0];
    $('rArch2').innerHTML = 'Match: ' + (100 * r.match.w[r.match.index]).toFixed(0) + '% ' + esc(top.name) +
      ' · ' + (100 * second[0]).toFixed(0) + '% ' + esc(M.archetypes[second[1]].name) +
      '<details class="allarch"><summary>All ' + order.length + ' archetypes</summary><ol>' +
      order.map(function (o) {
        var h = M.archetypes[o[1]];
        return '<li><span class="pc">' + (100 * o[0]).toFixed(1) + '%</span> <b>' + esc(h.name) + '</b><br><span class="gsub">' + esc(h.description) + '</span></li>';
      }).join('') + '</ol></details>';
    $('rNote33').innerHTML = '<b>Axis 33:</b> you answered ' + esc(fmtVal(33, x[32])) +
      ' (0 pro-life, 100 pro-choice). It contributes 0 ngE: the weight is centred on zero and no solver converges on this axis, so there is no optimum to compare against. Reviewer 2 has been notified.';
    drawDotplot(x, state.friend);
    renderGaps(r.gaps, x);
    $('mT').textContent = r.T.toFixed(1); $('mP').textContent = ordinal(Math.floor(pct)) + ' pct';
    var url = location.pathname + '?p=' + TTCodec.encode(x, AX) + (state.friend ? '&vs=' + TTCodec.encode(state.friend, AX) : '');
    history.replaceState(null, '', url);
    if (state.friend) renderCompare(); else $('compareOut').hidden = true;
    if (scroll) window.scrollTo(0, $('results').offsetTop - 8);
  }

  function gapRow(k, x, v, maxv) {
    var a = AX[k - 1], n = NEAR[k - 1], sub1, sub2, val;
    if (k === 33) {
      sub1 = 'You ' + fmtVal(33, x[32]) + ' (0 pro-life, 100 pro-choice). No optimum exists.';
      sub2 = 'Contributes 0 ngE: the weight is centred on zero and no solver converges.';
      val = '0.0';
    } else if (k === 31) {
      sub1 = 'You ' + fmtVal(31, x[30]) + ' → constraint floor 90';
      sub2 = 'Testosterone cost of treating your wife well above the floor. Paid by design; the floor cannot be lowered.';
      val = (v > 0 ? '+' : '') + v.toFixed(1);
    } else {
      var extra = '';
      if (k === 11) extra = '; voice ' + fmtVal(36, x[35]) + ' → ' + fmtVal(36, XSTAR[35]);
      if (k === 21) extra = '; win rate ' + fmtVal(37, x[36]) + ' → ' + fmtVal(37, XSTAR[36]);
      if (k === 23) extra = '; genre ' + fmtVal(38, x[37]) + ' → ' + fmtVal(38, XSTAR[37]);
      sub1 = 'You ' + fmtVal(k, x[k - 1]) + ' → optimum ' + fmtVal(k, XSTAR[k - 1]) + extra;
      sub2 = k === 14 ? 'only "yes" is within 1 ngE of the optimum' :
        'anything from ' + fmtVal(k, n.lo) + ' to ' + fmtVal(k, n.hi) + ' is within 1 ngE';
      val = (v > 0.05 ? '+' : '') + Math.max(0, v).toFixed(1);
    }
    var li = document.createElement('li');
    if (k === 31 || k === 33) li.className = 'special';
    var w = (k === 33 || maxv <= 0) ? 0 : Math.max(0, 100 * v / maxv);
    li.innerHTML = '<div class="gl"><span class="ax">' + k + '</span> ' + esc(a.label) +
      '<span class="gsub">' + esc(sub1) + '</span><span class="gsub">' + esc(sub2) + '</span></div>' +
      '<div class="gb" aria-hidden="true"><span style="width:' + w.toFixed(1) + '%"></span></div>' +
      '<div class="gv">' + val + '<small> ngE</small></div>';
    return li;
  }

  function renderGaps(g, x) {
    var items = [];
    g.forEach(function (v, i) { if (v !== null && v > 0.05) items.push([i + 1, v]); });
    items.sort(function (a, b) { return b[1] - a[1]; });
    var host = $('rGaps'); host.innerHTML = '';
    var maxv = items.length ? items[0][1] : 1;
    if (!items.length) host.innerHTML = '<li class="empty">No recoverable testosterone. You are at the frontier.</li>';
    items.slice(0, 8).forEach(function (it) { host.appendChild(gapRow(it[0], x, it[1], maxv)); });
    var all = $('rAllGaps');
    if (!all) {
      all = document.createElement('details'); all.id = 'rAllGaps'; all.className = 'allgaps';
      host.parentNode.insertBefore(all, host.nextSibling);
    }
    all.innerHTML = '<summary>Show all 35 axes</summary>';
    var ol = document.createElement('ol'); ol.className = 'gaps';
    for (var k = 1; k <= 35; k++) ol.appendChild(gapRow(k, x, k === 33 ? 0 : g[k - 1], maxv));
    all.appendChild(ol);
  }

  function drawDotplot(x, fx) {
    var svg = $('dotplot');
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var W = 420, LW = 170, X0 = 180, PW = 226, RH = 15, GH = 20, y = 6;
    function el(name, attrs, text) {
      var e = document.createElementNS(SVGNS, name);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      if (text !== undefined) e.textContent = text;
      svg.appendChild(e); return e;
    }
    function px(col, v) { return X0 + PW * Math.max(0, Math.min(1, TTModel.unit(col, v, AX))); }
    GROUPS.forEach(function (g) {
      y += GH; el('text', { x: 0, y: y - 5, class: 'dgroup' }, g[0]);
      g[1].forEach(function (k) {
        y += RH; var cy = y - 4;
        el('text', { x: LW, y: y, class: 'dlabel', 'text-anchor': 'end' }, k + ' ' + AX[k - 1].label);
        el('line', { x1: X0, x2: X0 + PW, y1: cy, y2: cy, class: 'dbase' });
        if (k === 33) {   // no optimum exists; show the answer(s) only
          el('line', { x1: X0, x2: X0 + PW, y1: cy, y2: cy, class: 'dbase33' });
          if (fx) { var xf3 = px(33, fx[32]); el('rect', { x: xf3 - 3.5, y: cy - 3.5, width: 7, height: 7, class: 'dfriend' }); }
          el('circle', { cx: px(33, x[32]), cy: cy, r: 4, class: 'duser' });
          return;
        }
        var xo = px(k, XSTAR[k - 1]), xu = px(k, x[k - 1]);
        el('line', { x1: Math.min(xo, xu), x2: Math.max(xo, xu), y1: cy, y2: cy, class: 'dlink' });
        el('rect', { x: xo - 4, y: cy - 4, width: 8, height: 8, class: 'dopt', transform: 'rotate(45 ' + xo + ' ' + cy + ')' });
        if (fx) { var xf = px(k, fx[k - 1]); el('rect', { x: xf - 3.5, y: cy - 3.5, width: 7, height: 7, class: 'dfriend' }); }
        el('circle', { cx: xu, cy: cy, r: 4, class: 'duser' });
      });
    });
    y += 16;
    [['min', 0], ['mid', 0.5], ['max', 1]].forEach(function (t) {
      el('text', { x: X0 + PW * t[1], y: y, class: 'dtick', 'text-anchor': 'middle' }, t[0]);
    });
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + (y + 4));
    $('legFriend').hidden = !fx;
  }

  // ------------------------------------------------------------ compare
  function renderCompare() {
    var me = evaluateProfile(state.x), fr = evaluateProfile(state.friend);
    var wins = 0, losses = 0, ties = 0, rows = [];
    for (var k = 1; k <= 35; k++) {
      if (k === 33 || k === 31) {   // shown, not contested
        rows.push([k, 'not contested', -1, fmtVal(k, state.x[k - 1]) + ' vs ' + fmtVal(k, state.friend[k - 1])]);
        continue;
      }
      var gm = me.gaps[k - 1], gf = fr.gaps[k - 1], who;
      if (Math.abs(gm - gf) < 0.05) { who = 'tie'; ties++; }
      else if (gm < gf) { who = 'you'; wins++; } else { who = 'friend'; losses++; }
      rows.push([k, who, Math.abs(gm - gf), fmtVal(k, state.x[k - 1]) + ' vs ' + fmtVal(k, state.friend[k - 1])]);
    }
    rows.sort(function (a, b) { return b[2] - a[2]; });
    var d = me.T - fr.T;
    var verdict = Math.abs(d) < 0.05 ? 'You and your friend are equidistant from <i>H. t. optimus</i>.' :
      (d > 0 ? 'You are closer to <i>H. t. optimus</i>, by ' + d.toFixed(1) + ' ngE.' : 'Your friend is closer to <i>H. t. optimus</i>, by ' + (-d).toFixed(1) + ' ngE.');
    var out = $('compareOut'); out.hidden = false;
    out.innerHTML = '<p class="verdict">' + verdict + '</p>' +
      '<p class="qhint">Friend: ' + fr.T.toFixed(1) + ' ngE, ' + ordinal(Math.floor(fr.percentile)) + ' percentile, ' + esc(fr.archetype) + '. ' +
      'Axes won: you ' + wins + ', friend ' + losses + ', tied ' + ties + '. Axis 31 (a constraint) and axis 33 (unresolved) are shown but not contested.</p>' +
      '<details><summary>Axis-by-axis winners</summary><ol class="winners">' +
      rows.map(function (r) {
        var cls = r[1] === 'not contested' ? 'w-tie' : 'w-' + r[1];
        return '<li><span class="ax">' + r[0] + '</span> ' + esc(AX[r[0] - 1].label) + ' <b class="' + cls + '">' +
          r[1] + '</b>' + (r[2] > 0 && r[1] !== 'tie' ? ' <small>by ' + r[2].toFixed(1) + ' ngE</small>' : '') +
          '<br><small class="gsub">' + esc(r[3]) + '</small></li>';
      }).join('') + '</ol></details>';
  }

  // ------------------------------------------------------------ share card
  function drawCard() {
    var c = $('cardCanvas'), g = c.getContext('2d'), x = state.x, r = evaluateProfile(x);
    var W = 1080;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, W);
    g.fillStyle = '#1a2330'; g.fillRect(0, 0, W, 14);
    g.fillStyle = '#c2410c'; g.font = '600 30px Inter, Helvetica, Arial, sans-serif';
    g.fillText('TESTOSTERONE LANDSCAPE ASSESSMENT', 70, 100);
    g.fillStyle = '#1a2330'; g.font = (r.match.index === 0 ? 'italic ' : '') + '700 64px "Source Serif 4", Georgia, serif';
    var yy = wrapText(g, r.archetype, 70, 190, 940, 72);
    g.font = '700 150px "Source Serif 4", Georgia, serif';
    g.fillText(r.T.toFixed(1), 70, yy + 210);
    g.font = '500 38px Inter, Helvetica, Arial, sans-serif'; g.fillStyle = '#4a5563';
    g.fillText('ngE · ' + ordinal(Math.floor(r.percentile)) + ' percentile · ' + (100 * r.T / M.optimum.T).toFixed(0) + '% of the optimum', 70, yy + 270);
    var top = yy + 320, h = 940 - top, rows = 34, rh = h / rows, x0 = 70, pw = 940, row = 0;
    for (var k = 1; k <= 35; k++) {
      if (k === 33) continue;
      var cy = top + rh * row + rh / 2;
      g.strokeStyle = '#e5e8ec'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, cy); g.lineTo(x0 + pw, cy); g.stroke();
      var uo = x0 + pw * clamp01(TTModel.unit(k, XSTAR[k - 1], AX)), uu = x0 + pw * clamp01(TTModel.unit(k, x[k - 1], AX));
      g.strokeStyle = '#9aa3ad'; g.lineWidth = 3; g.beginPath(); g.moveTo(uo, cy); g.lineTo(uu, cy); g.stroke();
      g.fillStyle = '#c2410c'; g.beginPath(); g.moveTo(uo, cy - 6); g.lineTo(uo + 6, cy); g.lineTo(uo, cy + 6); g.lineTo(uo - 6, cy); g.closePath(); g.fill();
      g.fillStyle = '#0b5c8c'; g.beginPath(); g.arc(uu, cy, 5.5, 0, 2 * Math.PI); g.fill();
      row++;
    }
    g.font = '500 28px Inter, Helvetica, Arial, sans-serif';
    g.fillStyle = '#0b5c8c'; g.fillText('● you', 70, 985);
    g.fillStyle = '#c2410c'; g.fillText('◆ H. t. optimus', 210, 985);
    g.fillStyle = '#7b8694';
    g.fillText('atjf21.github.io/testosterone-optimization', 70, 1040);
    return c;
  }
  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function wrapText(g, text, x, y, maxW, lh) {
    var words = text.split(' '), line = '';
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t;
    });
    g.fillText(line, x, y);
    return y;
  }
  function shareUrl() { return location.origin + location.pathname + '?p=' + TTCodec.encode(state.x, AX); }

  // ------------------------------------------------------------ advanced
  function buildAdvanced() {
    var host = $('inputs'); host.innerHTML = '';
    ADV_GROUPS.forEach(function (gp) {
      var fs = document.createElement('fieldset');
      var lg = document.createElement('legend'); lg.textContent = gp[0]; fs.appendChild(lg);
      gp[1].forEach(function (col) {
        var a = AX[col - 1], v = state.x[col - 1];
        var row = document.createElement('div'); row.className = 'arow' + (col === 33 ? ' unresolved' : '');
        var nm = a.axis + (col > 35 ? 'b' : '');
        var lab = document.createElement('label'); lab.htmlFor = 'in' + col;
        lab.innerHTML = '<span class="ax">' + nm + '</span> ' + esc(a.label) + '<span class="unit">' + esc(a.unit) + '</span>';
        row.appendChild(lab);
        var ctl = document.createElement('div'); ctl.className = 'ctl';
        if (a.type === 'continuous') {
          var lo = col === 31 ? 90 : a.lo;
          var r = document.createElement('input'); r.type = 'range'; r.min = lo; r.max = a.hi; r.step = a.step; r.id = 'in' + col; r.value = v;
          var n = document.createElement('input'); n.type = 'number'; n.min = lo; n.max = a.hi; n.step = a.step; n.value = (+v).toFixed(dec(a.step));
          n.setAttribute('aria-label', a.label + ' value');
          r.addEventListener('input', function () { state.x[col - 1] = +r.value; n.value = (+r.value).toFixed(dec(a.step)); liveUpdate(); });
          n.addEventListener('change', function () {
            var val = Math.min(a.hi, Math.max(lo, +n.value)); if (isNaN(val)) val = state.x[col - 1];
            state.x[col - 1] = val; r.value = val; n.value = (+val).toFixed(dec(a.step)); liveUpdate();
          });
          ctl.appendChild(r); ctl.appendChild(n);
        } else if (a.type === 'categorical') {
          var s = document.createElement('select'); s.id = 'in' + col;
          M.genres.forEach(function (name, i) { var o = document.createElement('option'); o.value = i + 1; o.textContent = name; s.appendChild(o); });
          s.value = Math.round(v); s.addEventListener('change', function () { state.x[col - 1] = +s.value; liveUpdate(); });
          ctl.appendChild(s);
        } else {
          var t = document.createElement('div'); t.className = 'toggle'; t.setAttribute('role', 'radiogroup'); t.setAttribute('aria-label', a.label);
          ['No', 'Yes'].forEach(function (name, i) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.setAttribute('role', 'radio');
            if (i === 0) b.id = 'in' + col;
            var on = (v >= 0.5 ? 1 : 0) === i; b.classList.toggle('on', on); b.setAttribute('aria-checked', on);
            b.addEventListener('click', function () {
              state.x[col - 1] = i;
              Array.prototype.forEach.call(t.children, function (c, j) { c.classList.toggle('on', j === i); c.setAttribute('aria-checked', j === i); });
              liveUpdate();
            });
            t.appendChild(b);
          });
          ctl.appendChild(t);
        }
        row.appendChild(ctl);
        if (col === 31) { var nt = document.createElement('p'); nt.className = 'note'; nt.textContent = 'Not available for trade. Minimum 90.'; row.appendChild(nt); }
        if (col === 33) { var nt2 = document.createElement('p'); nt2.className = 'note'; nt2.textContent = 'Recorded and shown. Contributes 0 ngE: no solver converges on this axis, so it has no optimum.'; row.appendChild(nt2); }
        fs.appendChild(row);
      });
      host.appendChild(fs);
    });
  }
  function liveUpdate() { showResults(false); }
  function openAdvanced(src) {
    if (src === 'median' || !state.x) state.x = XDEF.slice();
    if (src === 'opt') state.x = XSTAR.slice();
    $('landing').hidden = true; $('quiz').hidden = true; $('advanced').hidden = false;
    buildAdvanced();
    showResults(false);
    $('mobilebar').hidden = false;
    window.scrollTo(0, $('advanced').offsetTop - 8);
  }

  // ------------------------------------------------------------ paper section
  function fillPaper() {
    var S = M.summary;
    $('abstractText').innerHTML = 'Testosterone in men responds to competition, partnership and fatherhood, voice and the outcome of national elections, but these determinants have only been studied one at a time. ' +
      'Here we formulate total testosterone as an objective over 35 anatomical, behavioural, financial, intellectual and sociopolitical axes, with ' + S.nInteractions + ' pairwise interactions and ' + S.nParams + ' prior-distributed parameters, and search it globally under the hard constraint that the subject treats his wife well. ' +
      'The landscape is nonconvex. Multistart sequential quadratic programming and particle swarm optimization, two distinct search principles, return the same best value, <i>T</i>(<i>x</i>*) = ' + S.Tstar.toFixed(1) + ' ngE, ' + S.ratio.toFixed(2) + ' times the median of a 10,000-man synthetic population and attained by none of its members. ' +
      'We designate this phenotype <i>Homo testosteronicus optimus</i>. A man at the population median on every axis scores above ' + S.medianManPct.toFixed(2) + '% of the population. ' +
      'Treating one’s wife well at 100 rather than 90 costs ' + S.wifeCost10.toFixed(2) + ' ngE, which is smaller than the uncertainty in the optimum itself. ' +
      'A convex surrogate misses the optimum by ' + S.surrogateGap.toFixed(1) + ' ngE. One axis does not converge under any solver or prior draw and is reported as unresolved.';
    $('sTstar').textContent = S.Tstar.toFixed(1);
    $('sTmed').textContent = S.Tmedian.toFixed(1);
    $('sMedPct').textContent = ordinal(Math.floor(S.medianManPct));
    $('sCorner').textContent = S.nCorner + ' / 35';
    $('phash').textContent = M.meta.paramHash;
    fetch('https://api.github.com/repos/ATJF21/testosterone-optimization/commits/main', { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        if (!j || !j.sha) return;
        var a = document.createElement('a'); a.href = 'https://github.com/ATJF21/testosterone-optimization/commit/' + j.sha;
        a.textContent = j.sha.slice(0, 7); var c = $('gitsha'); c.textContent = ''; c.appendChild(a);
      }).catch(function () {});
  }

  // ------------------------------------------------------------ init
  function init(model, slang) {
    M = model; AX = M.axes; P = M.params; SORTED = M.population.sortedT; QUIZ = M.quiz;
    XSTAR = M.archetypes[0].x.slice();
    XDEF = AX.map(function (a) { return a.default; });
    NEAR = M.nearOptimal;
    SLANG = (slang && slang.terms) || [];
    fillPaper();
    $('start').addEventListener('click', startQuiz);
    $('qback').addEventListener('click', back);
    $('retake').addEventListener('click', function () { history.replaceState(null, '', location.pathname); startQuiz(); });
    $('toAdvanced').addEventListener('click', function () { openAdvanced('current'); });
    $('openadvanced').addEventListener('click', function (e) { e.preventDefault(); openAdvanced(state.x ? 'current' : 'median'); });
    $('advMedian').addEventListener('click', function () { openAdvanced('median'); });
    $('advOpt').addEventListener('click', function () { openAdvanced('opt'); });
    $('advResults').addEventListener('click', function () { showResults(true); });
    $('copyLink').addEventListener('click', function () {
      var u = shareUrl();
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () {
        $('copyLink').textContent = 'Link copied'; setTimeout(function () { $('copyLink').textContent = 'Copy link'; }, 1600);
      }).catch(function () { window.prompt('Copy this link', u); });
    });
    $('shareCard').addEventListener('click', function () {
      drawCard().toBlob(function (b) {
        var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'testosterone-assessment.png';
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      });
    });
    if (navigator.share) {
      $('shareNative').hidden = false;
      $('shareNative').addEventListener('click', function () {
        var r = evaluateProfile(state.x);
        var text = r.archetype + '. ' + r.T.toFixed(1) + ' ngE, ' + ordinal(Math.floor(r.percentile)) + ' percentile.';
        drawCard().toBlob(function (b) {
          var f = new File([b], 'testosterone-assessment.png', { type: 'image/png' });
          var data = { title: 'Testosterone landscape assessment', text: text, url: shareUrl() };
          if (navigator.canShare && navigator.canShare({ files: [f] })) data.files = [f];
          navigator.share(data).catch(function () {});
        });
      });
    }
    $('compareForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var code = TTCodec.fromLink($('friendLink').value), fx = code && TTCodec.decode(code, AX);
      if (!fx) { $('compareOut').hidden = false; $('compareOut').innerHTML = '<p class="qhint">That does not look like a result link.</p>'; return; }
      fx[30] = Math.max(fx[30], 90);
      state.friend = fx; showResults(false);
    });
    $('copybib').addEventListener('click', function () {
      if (navigator.clipboard) navigator.clipboard.writeText($('bibtex').textContent).then(function () {
        $('copybib').textContent = 'Copied'; setTimeout(function () { $('copybib').textContent = 'Copy'; }, 1500);
      });
    });
    var qs = new URLSearchParams(location.search), p = qs.get('p');
    if (p) {
      var x = TTCodec.decode(p, AX);
      if (x) {
        x[30] = Math.max(x[30], 90);
        state.x = x;
        var vs = qs.get('vs'), fx = vs && TTCodec.decode(vs, AX);
        if (fx) { fx[30] = Math.max(fx[30], 90); state.friend = fx; }
        showResults(false);
      }
    }
    window.TTApp = { model: M, evaluateProfile: evaluateProfile, buildX: buildX, slangRate: slangRate, state: state, drawCard: drawCard };
  }

  Promise.all([
    fetch('model.json').then(function (r) { return r.json(); }),
    fetch('data/slang.json').then(function (r) { return r.json(); }).catch(function () { return null; })
  ]).then(function (v) { init(v[0], v[1]); }).catch(function (e) {
    $('landing').insertAdjacentHTML('beforeend', '<p class="fine">Could not load model.json (' + esc(e.message) + '). If you opened this file directly, serve the docs/ folder over HTTP.</p>');
  });
})();
