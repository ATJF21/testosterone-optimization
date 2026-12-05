(function () {
  'use strict';

  var GROUPS = [
    ['Anatomy', [1, 2, 3, 4]],
    ['Temperament', [6, 7, 8, 9, 10]],
    ['Voice and speech', [11, 36, 12, 13, 27, 28]],
    ['Domestic and outdoor', [14, 15, 16, 5, 31]],
    ['Finance and adornment', [17, 18, 19, 20]],
    ['Intellect', [21, 37, 22, 23, 38, 24, 25, 26]],
    ['Digital and social', [29, 30, 32, 39, 33]],
    ['Abstinence and status', [34, 35]]
  ];

  var M, state, sortedT, xstar;
  var $ = function (id) { return document.getElementById(id); };

  function fmt(v, step) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    if (step >= 1) return Math.round(v).toLocaleString('en-US');
    if (step >= 0.1) return v.toFixed(1);
    return v.toFixed(2);
  }
  function ordinal(n) {
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function snap(v, a) {
    if (a.type !== 'continuous') return v;
    var s = a.step;
    return Math.min(a.hi, Math.max(a.lo, Math.round(v / s) * s));
  }

  function buildInputs() {
    var host = $('inputs');
    GROUPS.forEach(function (g) {
      var fs = document.createElement('fieldset');
      var lg = document.createElement('legend'); lg.textContent = g[0]; fs.appendChild(lg);
      g[1].forEach(function (col) {
        var a = M.axes[col - 1];
        var row = document.createElement('div'); row.className = 'row';
        if (col === 33) row.classList.add('unresolved');
        var lab = document.createElement('label');
        var num = a.axis + (col > 35 ? 'b' : '');
        lab.innerHTML = '<span class="ax">' + num + '</span> ' + a.label +
          '<span class="unit">' + a.unit + '</span>';
        lab.htmlFor = 'in' + col;
        row.appendChild(lab);
        var ctl = document.createElement('div'); ctl.className = 'ctl';
        if (a.type === 'continuous') {
          var r = document.createElement('input');
          r.type = 'range'; r.min = a.lo; r.max = a.hi; r.step = a.step; r.id = 'in' + col;
          r.value = state[col - 1];
          var n = document.createElement('input');
          n.type = 'number'; n.min = a.lo; n.max = a.hi; n.step = a.step; n.value = fmtNum(state[col - 1], a.step);
          n.setAttribute('aria-label', a.label + ' value');
          r.addEventListener('input', function () { state[col - 1] = +r.value; n.value = fmtNum(+r.value, a.step); update(); });
          n.addEventListener('change', function () {
            var v = snap(+n.value, a); if (isNaN(v)) v = state[col - 1];
            state[col - 1] = v; r.value = v; n.value = fmtNum(v, a.step); update();
          });
          ctl.appendChild(r); ctl.appendChild(n);
        } else if (a.type === 'categorical') {
          var s = document.createElement('select'); s.id = 'in' + col;
          M.genres.forEach(function (name, i) {
            var o = document.createElement('option'); o.value = i + 1; o.textContent = name; s.appendChild(o);
          });
          s.value = state[col - 1];
          s.addEventListener('change', function () { state[col - 1] = +s.value; update(); });
          ctl.appendChild(s);
        } else {
          var t = document.createElement('div'); t.className = 'toggle'; t.setAttribute('role', 'radiogroup');
          t.setAttribute('aria-label', a.label);
          ['No', 'Yes'].forEach(function (name, i) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = name;
            b.setAttribute('role', 'radio');
            if (i === 0) b.id = 'in' + col;
            b.addEventListener('click', function () { state[col - 1] = i; syncToggle(t, i); update(); });
            t.appendChild(b);
          });
          syncToggle(t, state[col - 1]);
          ctl.appendChild(t);
        }
        row.appendChild(ctl);
        if (col === 33) {
          var note = document.createElement('p'); note.className = 'note';
          note.textContent = 'Input accepted. Not scored: the weight posterior is centred on zero and no solver converges on this axis.';
          row.appendChild(note);
        }
        fs.appendChild(row);
      });
      host.appendChild(fs);
    });
  }
  function fmtNum(v, step) {
    var d = step >= 1 ? 0 : step >= 0.1 ? 1 : 2;
    return (+v).toFixed(d);
  }
  function syncToggle(t, v) {
    Array.prototype.forEach.call(t.children, function (b, i) {
      b.classList.toggle('on', i === (v >= 0.5 ? 1 : 0));
      b.setAttribute('aria-checked', i === (v >= 0.5 ? 1 : 0) ? 'true' : 'false');
    });
  }

  function norm(col, v) {
    var a = M.axes[col - 1];
    if (col === 12) return (Math.log10(v) - 3) / Math.log10(30);
    return (v - a.lo) / (a.hi - a.lo);
  }

  function drawRadar(x) {
    var svg = $('radar'), W = 360, c = W / 2, R = 128, n = 35, ns = 'http://www.w3.org/2000/svg';
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    function el(name, attrs) {
      var e = document.createElementNS(ns, name);
      for (var k in attrs) e.setAttribute(k, attrs[k]);
      svg.appendChild(e); return e;
    }
    var th = function (i) { return -Math.PI / 2 + 2 * Math.PI * i / n; };
    [0.25, 0.5, 0.75, 1].forEach(function (r) { el('circle', { cx: c, cy: c, r: r * R, class: 'ring' }); });
    for (var i = 0; i < n; i++) {
      var t = th(i);
      el('line', { x1: c, y1: c, x2: c + R * Math.cos(t), y2: c + R * Math.sin(t), class: i === 32 ? 'spoke dashed' : 'spoke' });
      var lx = c + (R + 12) * Math.cos(t), ly = c + (R + 12) * Math.sin(t);
      var tx = el('text', { x: lx, y: ly + 3, class: 'spokelabel', 'text-anchor': Math.cos(t) > 0.15 ? 'start' : Math.cos(t) < -0.15 ? 'end' : 'middle' });
      tx.textContent = String(i + 1);
    }
    function poly(vals, cls) {
      var pts = [];
      for (var i = 0; i < n; i++) {
        if (vals[i] === null) continue;
        var r = Math.max(0, Math.min(1, vals[i])) * R, t = th(i);
        pts.push((c + r * Math.cos(t)).toFixed(1) + ',' + (c + r * Math.sin(t)).toFixed(1));
      }
      el('polygon', { points: pts.join(' '), class: cls });
    }
    var opt = [], usr = [];
    for (var k = 1; k <= 35; k++) {
      opt.push(k === 33 ? null : norm(k, xstar[k - 1]));
      usr.push(k === 33 ? null : norm(k, x[k - 1]));
    }
    poly(opt, 'poly-opt');
    poly(usr, 'poly-user');
  }

  function update() {
    var x = state.slice();
    var res = TTModel.evaluate(x, M.params);
    var pct = TTModel.percentile(res.T, sortedT);
    $('tscore').textContent = res.T.toFixed(1);
    $('pct').textContent = pct >= 99.995 ? '>99.99' : pct.toFixed(2);
    $('pctword').textContent = ordinal(Math.floor(pct)) + ' percentile';
    $('ofopt').textContent = (100 * res.T / M.optimum.T).toFixed(1) + '% of T(x*)';
    $('pctbar').style.width = Math.max(0.5, Math.min(100, pct)) + '%';
    $('mT').textContent = res.T.toFixed(1);
    $('mP').textContent = ordinal(Math.floor(pct)) + ' pct';
    var hi = TTModel.nearest(x, M.archetypes, M.axes);
    $('arch').textContent = M.archetypes[hi].name;
    $('archdesc').textContent = M.archetypes[hi].description;
    $('arch').classList.toggle('italic', hi === 0);
    var wifeWarn = x[30] < 90;
    $('wifewarn').hidden = !wifeWarn;
    drawRadar(x);
    var g = TTModel.gaps(x, xstar, M.params, M.axes);
    var items = [];
    g.forEach(function (v, i) { if (v !== null && v > 0.05) items.push([i + 1, v]); });
    items.sort(function (a, b) { return b[1] - a[1]; });
    var host = $('gaps'); host.innerHTML = '';
    if (!items.length) { host.innerHTML = '<li class="empty">No recoverable testosterone. You are at the frontier.</li>'; }
    var maxv = items.length ? items[0][1] : 1;
    items.slice(0, 10).forEach(function (it) {
      var k = it[0], a = M.axes[k - 1];
      var li = document.createElement('li');
      var opt = fmt(xstar[k - 1], a.step);
      if (k === 14) opt = 'yes';
      if (k === 23) opt = opt + ' (war/history)';
      if (k === 11) opt = opt + '; ' + Math.round(xstar[35]) + ' Hz';
      if (k === 21) opt = opt + '; ' + Math.round(xstar[36]) + '% wins';
      li.innerHTML = '<div class="gl"><span class="ax">' + k + '</span> ' + a.label +
        '<span class="opt">optimum ' + opt + '</span></div>' +
        '<div class="gb"><span style="width:' + (100 * it[1] / maxv).toFixed(1) + '%"></span></div>' +
        '<div class="gv">+' + it[1].toFixed(1) + '</div>';
      host.appendChild(li);
    });
  }

  function reset(which) {
    var src = which === 'opt' ? M.archetypes[0].x : M.axes.map(function (a) { return a.median; });
    state = src.map(function (v, i) {
      var a = M.axes[i];
      if (v === null || v === undefined) v = a.median;
      return (a.type === 'continuous' && which !== 'opt') ? snap(v, a) : v;
    });
    $('inputs').innerHTML = '';
    buildInputs();
    update();
  }

  function init(model) {
    M = model;
    sortedT = M.population.sortedT;
    xstar = M.archetypes[0].x;
    $('nstat').textContent = M.population.N.toLocaleString('en-US');
    $('tstar').textContent = M.optimum.T.toFixed(1);
    $('tmed').textContent = M.population.median.toFixed(1);
    reset('median');
    $('resetmed').addEventListener('click', function () { reset('median'); });
    $('resetopt').addEventListener('click', function () { reset('opt'); });
    $('copybib').addEventListener('click', function () {
      var txt = $('bibtex').textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () {
        $('copybib').textContent = 'Copied'; setTimeout(function () { $('copybib').textContent = 'Copy'; }, 1500);
      });
    });
    window.TTApp = { model: M, evaluateProfile: function (x) {
      var r = TTModel.evaluate(x, M.params);
      return { T: r.T, percentile: TTModel.percentile(r.T, sortedT),
               archetype: M.archetypes[TTModel.nearest(x, M.archetypes, M.axes)].name,
               gaps: TTModel.gaps(x, xstar, M.params, M.axes) };
    } };
  }

  fetch('model.json').then(function (r) { return r.json(); }).then(init).catch(function (e) {
    $('inputs').textContent = 'Could not load model.json: ' + e;
  });
})();
