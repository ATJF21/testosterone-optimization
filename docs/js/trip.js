// Break Trip Profiles: UI. Logic lives in trip-core.js; the model in model.js.
(function () {
  'use strict';
  var NS = 'ttbt-41027cca0f59';
  var BASE = 'https://textdb.dev/api/data/';
  var qs = new URLSearchParams(location.search);
  var store = qs.get('store') === 'local' ? TTTrip.localStore() : TTTrip.remoteStore(BASE);
  if (qs.get('store') === 'local') NS += '-local';

  var M, AX, P, XDEF, XSTAR, ITEMS, SELF, PEER, ROLE = {}, QZ = {}, PLAYERS;
  var meta = null, recs = { self: {}, peer: {} };
  var me = null;          // { i, slug, key }
  var flow = null;        // active question flow
  var view = 'board';
  var $ = function (id) { return document.getElementById(id); };
  var SVGNS = 'http://www.w3.org/2000/svg';

  // ------------------------------------------------------------ helpers
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function slug(n) { return n.toLowerCase().replace(/[^a-z]+/g, '-'); }
  function first(n) { return n.split(' ')[0]; }
  function face(n) { return 'assets/faces/' + encodeURIComponent(n) + '.png'; }
  function ord(n) { var s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function num(v, d) { return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function tilt(s) { return ((TTTrip.hash(s) % 9) - 4) * 0.9; }

  function fmt(col, v) {
    var a = AX[col - 1];
    if (v === null || v === undefined) return '—';
    if (col === 14 || col === 39) return v >= 0.5 ? 'yes' : 'no';
    if (col === 38) return M.genres[Math.round(v) - 1];
    if (col === 12) return num(Math.round(v / 100) * 100, 0) + ' words/day';
    if (col === 17) return (v >= 0 ? '+' : '') + num(v, 0) + ' mph vs the limit';
    if (col === 36) return num(v, 0) + ' Hz';
    if (col === 26) return num(v, 2) + ' GPA';
    var u = a.unit.replace(/\s*\(.*\)/, ''), d = TTTrip.decimals(a.step);
    if (/^0 |^0-100$|score, 0-100/.test(u)) return num(v, d) + ' / 100';
    if (/%/.test(u)) return num(v, d) + '%';
    if (u === 'count') u = 'friends';
    if (u === 'pieces' && v === 1) u = 'piece';
    return num(v, d) + ' ' + u;
  }

  function show(id) {
    ['loading', 'board', 'pick', 'pass', 'home', 'flow', 'reveal', 'profile'].forEach(function (s) { $(s).hidden = s !== id; });
    view = id; window.scrollTo(0, 0);
  }
  function fail(e) {
    $('err').hidden = false;
    $('err').innerHTML = 'Could not reach the shared store (' + esc(e && e.message || e) + '). <button class="linkbtn" type="button" id="retry">Retry</button>';
    $('retry').onclick = function () { $('err').hidden = true; refresh().then(render); };
  }

  // ------------------------------------------------------------ store keys
  var metaKey = function () { return NS + '-meta'; };
  var selfKey = function (s) { return NS + '-r' + meta.round + '-self-' + s; };
  var peerKey = function (s) { return NS + '-r' + meta.round + '-p' + meta.peerRound + '-peer-' + s; };
  function newMeta(round) {
    return { v: 1, round: round || 1, peerRound: 1, assign: TTTrip.hideAssign(TTTrip.derangement(PLAYERS.length), NS), created: new Date().toISOString() };
  }
  function ensureMeta() {
    return store.get(metaKey()).then(function (m) {
      if (m && m.assign) return m;
      // First device in: draw the derangement, write it, then adopt whatever
      // the store holds (if two devices raced, both end up on the same one).
      return store.put(metaKey(), newMeta(1)).then(function () { return wait(1500); }).then(function () { return store.get(metaKey()); });
    });
  }
  function assignOf(i) { var a = TTTrip.showAssign(meta.assign, NS); return a ? a[i] : null; }

  function refresh() {
    return ensureMeta().then(function (m) {
      if (!meta || m.round !== meta.round || m.peerRound !== meta.peerRound) { recs = { self: {}, peer: {} }; }
      meta = m;
      return Promise.all(PLAYERS.map(function (n) {
        var s = slug(n), cur = recs.self[s];
        if (TTTrip.status(cur, recs.peer[s]) === 'complete') return null;   // complete profiles are final
        return Promise.all([store.get(selfKey(s)), store.get(peerKey(s))]).then(function (v) { recs.self[s] = v[0]; recs.peer[s] = v[1]; });
      }));
    }).then(function () {
      $('sync').textContent = 'Synced ' + new Date().toLocaleTimeString() + (store.kind === 'local' ? ' (local test store)' : '');
      if (me && me.slug !== undefined && !recs.self[me.slug]) { signOut(true); }
      return autoReveal();
    });
  }

  // When both halves are in, the subject's own device decrypts them, scores
  // the profile and publishes only the headline: T, percentile, archetype.
  // The answers themselves never leave the encrypted boxes.
  function autoReveal() {
    if (!me || !me.priv) return Promise.resolve(false);
    var s = recs.self[me.slug], p = recs.peer[me.slug];
    if (TTTrip.status(s, p) !== 'reveal') return Promise.resolve(false);
    return myProfile().then(function (r) {
      s.result = { T: r.T, pct: r.pct, arch: r.arch, peerAt: p.updated, at: new Date().toISOString() };
      if (s.shared) s.shared = sharePayload(r, s.shared.withheld && s.shared.withheld.length);   // keep a public profile current
      return store.put(selfKey(me.slug), s);
    }).then(function () { return true; });
  }
  // The signed-in player's full profile: both halves decrypted on this device.
  function myProfile() {
    var s = recs.self[me.slug], p = recs.peer[me.slug];
    return Promise.all([TTTrip.open(me.key, s.box), TTTrip.openFrom(me.priv, p.box)]).then(function (d) {
      var x = TTTrip.buildX(XDEF, d[0].values, d[1].values, recordsFor(me.i));
      var e = TTModel.evaluate(x, P), m = TTModel.match(x, M.archetypes, AX, M.archetypeMatch);
      return { x: x, self: d[0].values, peer: d[1].values, T: e.T, pct: TTModel.percentile(e.T, M.population.sortedT), arch: M.archetypes[m.index].name };
    });
  }

  // ------------------------------------------------------------ scoring
  // Recorded inputs (axis 35 from the round robin), {col: value} for player i.
  function recordsFor(i) {
    var r = M.trip.records, out = {};
    (Array.isArray(r) ? r : [r]).forEach(function (z) { if (z && z.values) out[z.col] = z.values[i]; });
    return out;
  }
  function chip(c) { var r = ROLE[c]; return '<span class="tp-k ' + r + '">' + (r === 'peer' ? 'P' : r === 'record' ? 'R' : 'S') + '</span>'; }
  // Public headline only. Anything malformed is treated as not complete.
  function profileOf(s) {
    var sr = recs.self[s], pr = recs.peer[s];
    if (TTTrip.status(sr, pr) !== 'complete') return null;
    var r = sr.result, T = Number(r.T), pct = Number(r.pct);
    if (!isFinite(T) || !isFinite(pct) || typeof r.arch !== 'string') return null;
    return { T: T, pct: Math.min(100, Math.max(0, pct)), arch: r.arch };
  }
  function completed() {
    var out = [];
    PLAYERS.forEach(function (n, i) { var r = profileOf(slug(n)); if (r) { r.name = n; r.i = i; out.push(r); } });
    out.sort(function (a, b) { return b.T - a.T; });
    return out;
  }

  // ------------------------------------------------------------ board
  function renderBoard() {
    var done = completed();
    $('meBar').innerHTML = me
      ? '<img src="' + face(PLAYERS[me.i]) + '" alt=""><span>Signed in as <b>' + esc(PLAYERS[me.i]) + '</b></span><button class="btn primary" type="button" id="toHome">Your page</button>'
      : '<button class="btn big primary" type="button" id="toPick">I\'m on this trip</button>';
    if ($('toHome')) $('toHome').onclick = goHome;
    if ($('toPick')) $('toPick').onclick = goPick;

    $('leaderboard').innerHTML = done.map(function (r, k) {
      return '<li><button type="button" class="tp-lbrow" data-p="' + r.i + '"><span class="tp-rank">' + (k + 1) + '</span><img src="' + face(r.name) + '" alt="">' +
        '<span class="tp-lbname"><b>' + esc(r.name) + '</b><small>' + esc(r.arch) + (recs.self[slug(r.name)].shared ? ' · profile public' : '') + '</small></span>' +
        '<span class="tp-lbT"><b>' + r.T.toFixed(1) + '</b><small>ngE · ' + ord(Math.floor(r.pct)) + ' pct</small></span></button></li>';
    }).join('');
    $('lbEmpty').hidden = done.length > 0;
    renderAverage(done);

    var waiting = PLAYERS.map(function (n) {
      var s = slug(n), st = TTTrip.status(recs.self[s], recs.peer[s]);
      if (st === 'complete') return '';
      var selfDone = recs.self[s] && recs.self[s].done, peerDone = recs.peer[s] && recs.peer[s].done;
      var chips = (selfDone ? '<span class="chip ok">Self-report in</span>' : '<span class="chip">Waiting on self-report</span>') +
        (peerDone ? '<span class="chip ok">Peer rating in</span>' : '<span class="chip">Waiting on peer rating</span>');
      if (st === 'reveal') chips = '<span class="chip ok">Both halves in</span><span class="chip warn">Unlocks when ' + esc(first(n)) + ' next opens this page</span>';
      return '<li><img src="' + face(n) + '" alt=""><div><b>' + esc(n) + '</b><div class="chips">' + chips + '</div></div></li>';
    }).join('');
    $('waiting').innerHTML = waiting || '<li class="fine">Nobody. Every profile is complete.</li>';

    $('gallery').innerHTML = done.map(function (r) {
      return '<button type="button" class="polaroid mini" data-p="' + r.i + '" style="--tilt:' + tilt(r.name) + 'deg"><img src="' + face(r.name) + '" alt="">' +
        '<div class="pcap">' + esc(first(r.name)) + ' · ' + r.T.toFixed(0) + '</div><div class="psub">' + esc(r.arch) + '</div></button>';
    }).join('') || '<p class="fine">Completed profiles appear here.</p>';
    Array.prototype.forEach.call(document.querySelectorAll('[data-p]'), function (b) { b.onclick = function () { showProfile(+b.dataset.p); }; });
  }

  // Group average. Two different things, both shown:
  //   mean score   - the average of every complete profile's published T;
  //   average man  - one profile built from the averaged inputs of the public
  //                  profiles (the only inputs anyone can read), then scored.
  // They differ because the landscape is nonlinear. Binary and categorical
  // inputs take the majority; withheld inputs are averaged over those given.
  function renderAverage(done) {
    if (!done.length) { $('avg').hidden = true; return; }
    $('avg').hidden = false;
    var mT = done.reduce(function (a, r) { return a + r.T; }, 0) / done.length;
    $('avgT').textContent = mT.toFixed(1);
    $('avgTsub').textContent = 'Mean of ' + done.length + ' complete profile' + (done.length > 1 ? 's' : '') + ' · ' + ord(Math.floor(TTModel.percentile(mT, M.population.sortedT))) + ' percentile';
    var pubs = [];
    PLAYERS.forEach(function (n, i) { var s = sharedOf(i); if (s) pubs.push(s); });
    if (!pubs.length) {
      $('avgXT').textContent = '—'; $('avgXsub').textContent = 'Appears once someone makes his profile public';
      $('avgBody').hidden = true; $('avgNote').textContent = ''; return;
    }
    var x = XDEF.slice();
    for (var c = 1; c <= 39; c++) {
      var a = AX[c - 1], vals = [];
      pubs.forEach(function (s) { if ((s.withheld || []).indexOf(c) < 0) vals.push(s.x[c - 1]); });
      if (!vals.length) continue;
      if (a.type === 'binary' || a.type === 'exogenous' || a.type === 'categorical') {
        var cnt = {}; vals.forEach(function (v) { cnt[v] = (cnt[v] || 0) + 1; });
        x[c - 1] = +Object.keys(cnt).sort(function (p, q) { return cnt[q] - cnt[p]; })[0];
      } else if (c === 12) {
        x[c - 1] = Math.pow(10, vals.reduce(function (s, v) { return s + Math.log10(v); }, 0) / vals.length);   // talkativeness: geometric mean
      } else {
        x[c - 1] = vals.reduce(function (s, v) { return s + v; }, 0) / vals.length;
      }
    }
    x[30] = Math.max(x[30], 90);
    var e = TTModel.evaluate(x, P), m = TTModel.match(x, M.archetypes, AX, M.archetypeMatch);
    $('avgXT').textContent = e.T.toFixed(1);
    $('avgXsub').innerHTML = esc(ord(Math.floor(TTModel.percentile(e.T, M.population.sortedT))) + ' percentile · ') + 'nearest archetype <b>' + esc(M.archetypes[m.index].name) + '</b>';
    $('avgBody').hidden = false;
    $('avgRadar').innerHTML = radar(x);
    $('avgInputs').innerHTML = ITEMS.slice().sort(function (p, q) { return p.col - q.col; }).map(function (t) {
      var v = x[t.col - 1], a = AX[t.col - 1], d = TTTrip.decimals(a.step);
      if (a.type === 'continuous' && t.col !== 12) v = Number(v.toFixed(Math.max(1, d)));
      return '<li>' + chip(t.col) + '<span>' + esc(t.label) + '</span><b>' + esc(fmt(t.col, v)) + '</b></li>';
    }).join('');
    $('avgNote').textContent = 'The average man is built from the ' + pubs.length + ' public profile' + (pubs.length > 1 ? 's' : '') +
      '; private answers are never read. Yes/no and genre take the majority. He scores differently from the mean score because the landscape is not linear.';
  }

  // ------------------------------------------------------------ sign-in
  function goPick() {
    $('faces').innerHTML = PLAYERS.map(function (n, i) {
      var claimed = recs.self[slug(n)] && recs.self[slug(n)].verifier;
      return '<button type="button" class="tp-face" data-i="' + i + '" style="--tilt:' + tilt(n) + 'deg"><img src="' + face(n) + '" alt=""><span>' + esc(n) + '</span>' +
        (claimed ? '<small>passcode set</small>' : '<small>&nbsp;</small>') + '</button>';
    }).join('');
    Array.prototype.forEach.call($('faces').querySelectorAll('.tp-face'), function (b) { b.onclick = function () { goPass(+b.dataset.i); }; });
    show('pick');
  }
  function goPass(i) {
    var n = PLAYERS[i], s = slug(n), rec = recs.self[s], claimed = rec && rec.verifier;
    $('passFace').src = face(n);
    $('passTitle').textContent = claimed ? 'Welcome back, ' + first(n) + '.' : 'Hi, ' + first(n) + '. Set a passcode.';
    $('passHint').textContent = claimed ? 'Enter your passcode.' : 'At least 6 characters. It encrypts your answers, and the ratings your friend gives you, so that only you can read them. It also lets you sign in on another phone. There is no reset, so pick one you will remember.';
    $('pass1').value = ''; $('pass2').value = ''; $('passMsg').textContent = '';
    $('pass2').hidden = !!claimed;
    $('passForm').onsubmit = function (e) {
      e.preventDefault();
      var p1 = $('pass1').value, p2 = $('pass2').value;
      if (p1.length < 6) { $('passMsg').textContent = 'At least 6 characters.'; return; }
      if (!claimed && p1 !== p2) { $('passMsg').textContent = 'The two do not match.'; return; }
      $('passGo').disabled = true; $('passMsg').textContent = claimed ? 'Checking…' : 'Setting up…';
      signIn(i, p1, !claimed).then(function (ok) { return ok ? autoReveal().then(function () { return ok; }) : ok; }).then(function (ok) {
        $('passGo').disabled = false;
        if (!ok) { $('passMsg').textContent = 'That is not the passcode for ' + first(n) + '.'; return; }
        goHome();
      }).catch(function (err) { $('passGo').disabled = false; $('passMsg').textContent = String(err.message || err); });
    };
    show('pass');
    setTimeout(function () { $('pass1').focus(); }, 30);
  }
  function signIn(i, pass, create) {
    var s = slug(PLAYERS[i]);
    return store.get(selfKey(s)).then(function (rec) {
      if (create && rec && rec.verifier) throw new Error('Someone just set a passcode for this name. Go back and try again.');
      var saltHex = create ? TTTrip.randHex(16) : rec.salt;
      return TTTrip.derive(pass, NS + '|' + s + '|' + saltHex).then(function (d) {
        if (!create && d.verifier !== rec.verifier) return false;
        if (create) rec = { v: 2, name: PLAYERS[i], salt: saltHex, verifier: d.verifier, done: false, box: null, result: null, updated: new Date().toISOString() };
        recs.self[s] = rec;
        return unlock(i, s, rec, d.key).then(function () {
          lsSet(NS + ':me', String(i)); lsSet(NS + ':pass', pass);
          return true;
        });
      });
    });
  }
  // Opens (or, the first time, creates and publishes) the player's key pair.
  function unlock(i, s, rec, key) {
    if (rec.pub && rec.privBox) {
      return TTTrip.openPrivate(key, rec.privBox).then(function (priv) { me = { i: i, slug: s, key: key, priv: priv }; });
    }
    return TTTrip.newKeyPair(key).then(function (kp) {
      rec.pub = kp.pub; rec.privBox = kp.privBox;
      me = { i: i, slug: s, key: key, priv: kp.priv };
      return store.put(selfKey(s), rec);
    });
  }
  function signOut(silent) {
    me = null; lsSet(NS + ':me', null); lsSet(NS + ':pass', null);
    if (!silent) { renderBoard(); show('board'); }
  }
  function resume() {
    var i = lsGet(NS + ':me'), p = lsGet(NS + ':pass');
    if (i === null || !p) return Promise.resolve();
    var s = slug(PLAYERS[+i] || ''), rec = recs.self[s];
    if (!rec || !rec.verifier) { signOut(true); return Promise.resolve(); }
    return TTTrip.derive(p, NS + '|' + s + '|' + rec.salt).then(function (d) {
      if (d.verifier !== rec.verifier) return signOut(true);
      return unlock(+i, s, rec, d.key);
    }).catch(function () { signOut(true); });
  }

  // ------------------------------------------------------------ home
  function selfDraft() {
    var rec = recs.self[me.slug];
    if (!rec || !rec.box) return Promise.resolve({ values: {}, extra: {}, i: 0 });
    return TTTrip.open(me.key, rec.box);
  }
  function goHome() {
    if (!me) return goPick();
    var n = PLAYERS[me.i], s = me.slug, sr = recs.self[s], st = TTTrip.status(sr, recs.peer[s]);
    $('homeFace').src = face(n); $('homeName').textContent = n;
    // step 1
    var s1 = $('step1go');
    $('step1').className = 'tp-step' + (sr && sr.done ? ' done' : ' active');
    if (st === 'complete') { $('step1txt').textContent = 'Submitted. Your answers stay encrypted; the board shows only your score, percentile and archetype.'; s1.hidden = true; }
    else if (sr && sr.done) { $('step1txt').textContent = 'Submitted and encrypted. Only you can read it. You can still change answers.'; s1.hidden = false; s1.textContent = 'Review my answers'; s1.className = 'btn'; }
    else { $('step1txt').textContent = SELF.length + ' questions about you: measurements, habits, a trivia round and a vocabulary test. Only you ever see the answers; the board shows only your score, percentile and archetype.'; s1.hidden = false; s1.textContent = sr && sr.box ? 'Continue' : 'Start'; s1.className = 'btn primary'; }
    s1.onclick = function () { startSelf(); };
    // step 2
    var s2 = $('step2go'), ti = assignOf(me.i), tn = PLAYERS[ti], tp = recs.peer[slug(tn)], tsr = recs.self[slug(tn)];
    var tdone = tp && tp.done, tlocked = TTTrip.status(tsr, tp) === 'complete';
    $('step2').className = 'tp-step' + (!(sr && sr.done) ? ' locked' : tdone ? ' done' : ' active');
    s2.hidden = false; s2.disabled = false; s2.className = 'btn';
    if (!(sr && sr.done)) { $('step2txt').textContent = 'Finish your half first. Then you get one friend to rate.'; s2.textContent = 'Locked'; s2.disabled = true; }
    else if (tlocked) { $('step2txt').textContent = 'You rated ' + first(tn) + '. His profile is complete; the details are his alone.'; s2.hidden = true; }
    else if (tdone) { $('step2txt').textContent = 'You rated ' + first(tn) + '. Filed, encrypted so only he can read it.'; s2.textContent = 'Change my ratings'; s2.onclick = function () { startPeer(ti, false); }; }
    else if (!(tsr && tsr.pub)) { $('step2txt').textContent = 'Your subject has been drawn, but he has not set a passcode yet. Ratings are encrypted to his key, so you can start once he has signed in.'; s2.textContent = 'Waiting on him'; s2.disabled = true; }
    else { $('step2txt').textContent = 'One of the other ten has been assigned to you. You will rate his vibes: ' + PEER.length + ' quick sliders. Only he sees the ratings, and he will not be told it was you.'; s2.textContent = (tp && tp.mine) ? 'Keep rating' : 'Reveal my subject'; s2.className = 'btn primary'; s2.onclick = function () { startPeer(ti, true); }; }
    // step 3
    $('step3').className = 'tp-step' + (st === 'complete' ? ' done' : '');
    $('step3txt').textContent = {
      self: 'Waiting on your half.',
      peer: 'Waiting on your peer rating. Someone has been assigned to you; nobody will say who.',
      reveal: 'Both halves are in. Unlocking…',
      complete: 'Complete. You are on the leaderboard.'
    }[st];
    $('step3go').hidden = st !== 'complete';
    $('step3go').onclick = function () { showProfile(me.i); };
    if (st === 'complete') renderShare($('homeShare')); else $('homeShare').hidden = true;
    $('admin').hidden = me.slug !== 'alex-fung';
    show('home');
  }

  // ------------------------------------------------------------ flows
  function startSelf() {
    selfDraft().then(function (d) {
      flow = { mode: 'self', items: SELF, i: Math.min(d.i || 0, SELF.length - 1), values: d.values || {}, extra: d.extra || {} };
      if (recs.self[me.slug].done) flow.i = 0;
      $('subject').hidden = true;
      show('flow'); renderFlow();
    });
  }
  // The rater's draft is kept in the peer record as a second box sealed
  // under the rater's own key, so he can come back and change it.
  function startPeer(ti, intro) {
    var tn = PLAYERS[ti], pr = recs.peer[slug(tn)] || {};
    (pr.mine ? TTTrip.open(me.key, pr.mine) : Promise.resolve({ values: {} })).catch(function () { return { values: {} }; }).then(function (d) {
      flow = { mode: 'peer', items: PEER, i: 0, values: d.values || {}, extra: {}, ti: ti, intro: intro };
      $('subjFace').src = face(tn); $('subjName').textContent = tn;
      $('subject').hidden = false;
      var pol = $('polaroid');
      pol.classList.remove('enter'); void pol.offsetWidth; pol.classList.add('enter');
      show('flow'); renderFlow();
    });
  }
  // Writes are queued so that a fast tapper never lands an older write last.
  var saveQ = Promise.resolve();
  function save(done) {
    var f = flow;
    var p = saveQ.then(function () { return doSave(f, done); });
    saveQ = p.catch(function () {});
    return p;
  }
  function doSave(flow, done) {
    if (flow.mode === 'self') {
      var rec = recs.self[me.slug];
      return TTTrip.seal(me.key, { values: flow.values, extra: flow.extra, i: flow.i }).then(function (box) {
        rec.box = box; rec.updated = new Date().toISOString();
        if (done) rec.done = true;
        return store.put(selfKey(me.slug), rec);
      });
    }
    var ts = slug(PLAYERS[flow.ti]), prev = recs.peer[ts] || {}, pub = recs.self[ts] && recs.self[ts].pub;
    if (!pub) return Promise.reject(new Error(first(PLAYERS[flow.ti]) + ' has no key yet'));
    var body = { values: flow.values };
    return Promise.all([TTTrip.sealTo(pub, body), TTTrip.seal(me.key, body)]).then(function (b) {
      var pr = { v: 2, box: b[0], mine: b[1], done: !!(done || prev.done), updated: new Date().toISOString() };
      recs.peer[ts] = pr;
      return store.put(peerKey(ts), pr);
    });
  }
  function step(d) {
    var last = flow.i === flow.items.length - 1;
    if (d > 0 && last) return finish();
    flow.i = Math.max(0, flow.i + d);
    save(false).catch(fail);
    renderFlow();
  }
  function finish() {
    var mode = flow.mode, ti = flow.ti;
    save(true).then(function () {
      if (mode === 'self') {
        revealScreen(me.i, 'Your half is in.', 'Encrypted and filed. Next: one of the other ten is waiting to be rated by you.', goHome, false);
      } else {
        var tn = PLAYERS[ti];
        revealScreen(ti, first(tn) + '\'s vibes are on file.', 'His score appears once his own half is in and he next opens this page. He will not be told who rated him.', goHome, true);
      }
    }).catch(fail);
  }
  function revealScreen(i, title, txt, then, filed) {
    var n = PLAYERS[i];
    $('revFace').src = face(n); $('revName').textContent = n;
    $('revTitle').textContent = title; $('revTxt').textContent = txt;
    var pol = $('revPol');
    pol.querySelector('.stamp').textContent = filed ? 'Profile filed' : 'Half submitted';
    pol.classList.remove('slam'); void pol.offsetWidth; pol.classList.add('slam');
    $('revGo').onclick = function () { refresh().then(then).catch(function () { then(); }); };
    show('reveal');
  }

  function renderFlow() {
    var it = flow.items[flow.i], n = flow.items.length, card = $('fCard');
    $('fCount').textContent = (flow.i + 1) + ' / ' + n;
    $('fProg').style.width = (100 * flow.i / n) + '%';
    $('fBack').style.visibility = flow.i === 0 ? 'hidden' : 'visible';
    card.innerHTML = '';
    card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
    if (flow.mode === 'peer') {
      var pol = $('polaroid'), tn = PLAYERS[flow.ti];
      pol.style.setProperty('--tilt', (tilt(tn + flow.i) * 1.4) + 'deg');
      if (flow.i > 0) { pol.classList.remove('enter', 'nudge'); void pol.offsetWidth; pol.classList.add('nudge'); }
    }
    var ax = AX[it.col - 1];
    var meta_ = document.createElement('div'); meta_.className = 'qaxis';
    meta_.textContent = 'Axis ' + ax.axis + ' · ' + ax.label + (flow.mode === 'peer' ? ' · peer-rated' : ' · self-reported');
    card.appendChild(meta_);
    var h = document.createElement('h2'); h.className = 'qprompt';
    if (it.kind === 'quiz') { var qz = QZ[it.quiz]; h.textContent = qz.id === 'wife' || qz.id === 'stance' ? qz.prompt : qz.prompt; }
    else h.textContent = flow.mode === 'peer' ? TTTrip.prompt(it, first(PLAYERS[flow.ti]), slug(PLAYERS[flow.ti])) : it.prompts[0];
    card.appendChild(h);
    var hint = it.kind === 'quiz' ? (it.hint || QZ[it.quiz].hint) : it.hint;
    if (hint) { var p = document.createElement('p'); p.className = 'qhint'; p.textContent = hint; card.appendChild(p); }
    var body = document.createElement('div'); body.className = 'qbody'; card.appendChild(body);
    if (it.kind === 'slider') sliderQ(it, body);
    else if (it.kind === 'choice') choiceQ(it, it.options, body);
    else quizQ(it, body);
  }

  function nextRow(body, label, enabled, extra) {
    var row = document.createElement('div'); row.className = 'row2';
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn primary next';
    b.textContent = label; b.disabled = !enabled; b.onclick = function () { step(1); };
    row.appendChild(b);
    if (extra) row.appendChild(extra);
    body.appendChild(row);
    return b;
  }
  function lastLabel() { return flow.i === flow.items.length - 1 ? (flow.mode === 'self' ? 'Submit my half' : 'File ' + first(PLAYERS[flow.ti]) + '\'s profile') : 'Next'; }

  function sliderQ(it, body) {
    var v0 = flow.values[it.col];
    var v = (v0 === undefined || v0 === null) ? (flow.mode === 'peer' ? TTTrip.toValue(TTTrip.SMAX / 2, it) : it.default) : v0;
    v = TTTrip.snap(v, it);
    var w = document.createElement('div'); w.className = 'tp-slider' + (flow.mode === 'peer' ? ' peer' : '');
    var poles = document.createElement('div'); poles.className = 'tp-poles';
    var L = it.left || fmt(it.col, it.scale === 'rev' ? it.hi : it.lo), R = it.right || fmt(it.col, it.scale === 'rev' ? it.lo : it.hi);
    poles.innerHTML = '<span>' + esc(L) + '</span><span>' + esc(R) + '</span>';
    var r = document.createElement('input'); r.type = 'range'; r.min = 0; r.max = TTTrip.SMAX; r.step = 1;
    r.value = TTTrip.toSlider(v, it); r.setAttribute('aria-label', it.label);
    var read = document.createElement('div'); read.className = 'tp-read';
    var exact = null;
    if (flow.mode === 'self') {
      exact = document.createElement('input'); exact.type = 'number'; exact.className = 'tp-exact'; exact.inputMode = 'decimal';
      exact.min = it.lo; exact.max = it.hi; exact.step = it.step; exact.setAttribute('aria-label', it.label + ', exact value');
    }
    var setV = function (nv, from) {
      v = TTTrip.snap(nv, it); flow.values[it.col] = v;
      if (from !== 'range') r.value = TTTrip.toSlider(v, it);
      if (exact && from !== 'exact') exact.value = v;
      read.textContent = fmt(it.col, v);
      w.style.setProperty('--pos', (r.value / TTTrip.SMAX * 100) + '%');
    };
    r.addEventListener('input', function () { setV(TTTrip.toValue(+r.value, it), 'range'); });
    if (exact) exact.addEventListener('change', function () { var x = parseFloat(exact.value); if (isFinite(x)) setV(x, 'exact'); });
    w.appendChild(poles); w.appendChild(r);
    var rr = document.createElement('div'); rr.className = 'tp-readrow'; rr.appendChild(read); if (exact) rr.appendChild(exact);
    w.appendChild(rr);
    body.appendChild(w);
    setV(v, 'init');
    var skip = null;
    if (it.skip && it.skip.label) {
      skip = document.createElement('button'); skip.type = 'button'; skip.className = 'btn'; skip.textContent = it.skip.label;
      skip.onclick = function () { flow.values[it.col] = it.skip.value; step(1); };
    }
    nextRow(body, lastLabel(), true, skip);
  }

  function choiceQ(it, options, body) {
    var g = document.createElement('div'); g.className = 'opts'; g.setAttribute('role', 'radiogroup');
    var cur = flow.values[it.col];
    var chosen = flow.extra['c' + it.col];
    options.forEach(function (o, k) {
      var b = document.createElement('button'); b.type = 'button';
      var on = chosen !== undefined ? chosen === k : false;
      b.className = 'opt' + (on ? ' on' : ''); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.innerHTML = '<span class="otext"><span class="olabel">' + esc(o.label) + '</span>' + (o.desc ? '<span class="odesc">' + esc(o.desc) + '</span>' : '') + '</span>';
      b.onclick = function () { flow.values[it.col] = o.value; flow.extra['c' + it.col] = k; renderFlow(); setTimeout(function () { step(1); }, 180); };
      g.appendChild(b);
    });
    body.appendChild(g);
    nextRow(body, lastLabel(), chosen !== undefined && cur !== undefined);
  }

  function quizQ(it, body) {
    var q = QZ[it.quiz];
    if (q.type === 'choice' || q.type === 'stops' || q.type === 'stance') return choiceQ(it, q.options, body);
    var st = flow.extra[q.id];
    var items;
    if (q.type === 'vocab') {
      if (!st || !st.items) st = flow.extra[q.id] = { items: TTVocab.draw(q.items), sel: [] };
      items = st.items.map(function (x) { return { q: x.word, word: true, choices: x.choices, answer: x.answer }; });
    } else {
      if (!st) st = flow.extra[q.id] = { sel: [] };
      items = q.items.map(function (x) { return { q: x.q, choices: x.choices, answer: x.answer - 1 }; });
    }
    var btn;
    var update = function () {
      var c = 0, all = true;
      items.forEach(function (x, k) { if (st.sel[k] === undefined || st.sel[k] === null) all = false; else if (st.sel[k] === x.answer) c++; });
      if (all) flow.values[it.col] = q.type === 'vocab' ? Math.round(100 * c / items.length) : 20 * c;
      else delete flow.values[it.col];
      if (btn) btn.disabled = !all;
    };
    items.forEach(function (x, j) {
      var f = document.createElement('div'); f.className = 'mcq';
      var t = document.createElement('div'); t.className = 'mcqq'; t.innerHTML = (j + 1) + '. ' + (x.word ? '<i>' + esc(x.q) + '</i>' : esc(x.q)); f.appendChild(t);
      var g = document.createElement('div'); g.className = 'opts compact';
      x.choices.forEach(function (c, i) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'opt' + (st.sel[j] === i ? ' on' : '');
        b.innerHTML = '<span class="otext"><span class="olabel">' + esc(c) + '</span></span>';
        b.onclick = function () {
          st.sel[j] = i;
          Array.prototype.forEach.call(g.children, function (z, zi) { z.classList.toggle('on', zi === i); });
          update();
        };
        g.appendChild(b);
      });
      f.appendChild(g); body.appendChild(f);
    });
    btn = nextRow(body, lastLabel(), false);
    update();
  }

  // ------------------------------------------------------------ profile
  // Everyone sees the headline. The owner, and only the owner, also gets his
  // inputs (including what his rater entered), the largest gains and the
  // curves, decrypted on his device.
  function showProfile(i) {
    var n = PLAYERS[i], pub = profileOf(slug(n));
    if (!pub) { renderBoard(); show('board'); return; }
    var done = completed(), rank = done.findIndex(function (z) { return z.i === i; }) + 1;
    $('proFace').src = face(n); $('proName').textContent = n;
    $('proPol').style.setProperty('--tilt', tilt(n) + 'deg');
    $('proRank').textContent = 'Rank ' + rank + ' of ' + done.length + ' complete';
    $('proT').textContent = pub.T.toFixed(1);
    $('proPct').textContent = 'Above ' + pub.pct.toFixed(1) + '% of the 10,000-man synthetic population · optimum ' + M.summary.Tstar.toFixed(1) + ' ngE';
    $('proArch').innerHTML = 'Nearest archetype: <b>' + esc(pub.arch) + '</b>';
    var mine = me && me.i === i && me.priv, sh = sharedOf(i);
    $('proPrivate').hidden = true;
    $('proShare').hidden = true;
    $('proNote').hidden = false;
    $('proNote').textContent = mine ? 'Decrypting your answers…' : sh ? first(n) + ' made his profile public.' + (sh.withheld.length ? ' He withheld penis size; it is set to the population median below.' : '') :
      'Score, percentile and archetype are public. ' + first(n) + '\'s answers, his ratings and the breakdown are private to him unless he makes his profile public.';
    show('profile');
    if (!mine) { if (sh) renderPrivate(sh, n, false); return; }
    myProfile().then(function (r) { renderPrivate(r, n, true); renderShare($('proShare'), r); }).catch(function (e) { $('proNote').textContent = 'Could not decrypt your answers (' + (e && e.message || e) + ').'; });
  }

  // ------------------------------------------------------------ public profiles
  // A player may publish his own full profile (the group voted for it). Only
  // his device can: it decrypts both halves and writes them in the clear to
  // his own record as `shared`. He may withhold penis size. Nobody else can
  // publish it for him, because nobody else has the keys.
  function clampTo(c, v) { var a = AX[c - 1]; v = Number(v); return isFinite(v) ? Math.min(a.hi, Math.max(a.lo, v)) : null; }
  function cleanVals(o) { var out = {}; Object.keys(o || {}).forEach(function (c) { var v = clampTo(+c, o[c]); if (+c >= 1 && +c <= 39 && v !== null) out[c] = v; }); return out; }
  function sharedOf(i) {
    var s = slug(PLAYERS[i]), sr = recs.self[s];
    if (!profileOf(s) || !sr.shared || typeof sr.shared !== 'object') return null;
    var self = cleanVals(sr.shared.self), peer = cleanVals(sr.shared.peer);
    var x = TTTrip.buildX(XDEF, self, peer, recordsFor(i));
    var e = TTModel.evaluate(x, P), m = TTModel.match(x, M.archetypes, AX, M.archetypeMatch);
    return { x: x, self: self, peer: peer, withheld: Array.isArray(sr.shared.withheld) ? sr.shared.withheld.filter(function (c) { return c === 2; }) : [],
      T: e.T, pct: TTModel.percentile(e.T, M.population.sortedT), arch: M.archetypes[m.index].name };
  }
  function sharePayload(r, hide) {
    var self = Object.assign({}, r.self);
    if (hide) delete self[2];
    return { self: self, peer: r.peer, withheld: hide ? [2] : [], at: new Date().toISOString() };
  }
  function setShared(on, hide) {
    var s = recs.self[me.slug];
    return (on ? myProfile().then(function (r) { s.shared = sharePayload(r, hide); }) : Promise.resolve(s.shared = null))
      .then(function () { return store.put(selfKey(me.slug), s); });
  }
  // Controls, shown to the owner on his profile and as a banner on his page.
  function renderShare(box, r) {
    var s = recs.self[me.slug], on = !!(s && s.shared), hid = on && s.shared.withheld && s.shared.withheld.length;
    box.hidden = false;
    box.innerHTML = on
      ? '<p><b>Your profile is public.</b> Anyone can see your answers, your rater\'s ratings, the chart and the plan' + (hid ? ', except penis size' : '') + '.</p>' +
        '<div class="row2"><button class="btn" type="button" data-sh="off">Make it private again</button></div>'
      : '<p><b>The group voted to make profiles public.</b> Only you can publish yours: nobody else has the key. Publishing shows your answers, your rater\'s ratings, the chart and the plan to everyone.</p>' +
        '<label class="tp-check"><input type="checkbox" id="' + box.id + 'Hide"> Leave out penis size</label>' +
        '<div class="row2"><button class="btn primary" type="button" data-sh="on">Make my profile public</button></div>';
    Array.prototype.forEach.call(box.querySelectorAll('[data-sh]'), function (b) {
      b.onclick = function () {
        var turnOn = b.dataset.sh === 'on', hide = turnOn && $(box.id + 'Hide') && $(box.id + 'Hide').checked;
        b.disabled = true;
        setShared(turnOn, hide).then(function () { if (view === 'profile') showProfile(me.i); else goHome(); }).catch(fail);
      };
    });
  }
  function renderPrivate(r, n, mine) {
    if (view !== 'profile') return;
    var f = first(n), withheld = r.withheld || [];
    $('proNote').textContent = mine ? (recs.self[me.slug].shared ? 'Your profile is public: everyone can see this section.' : 'Only you can see this section. It is decrypted on this device and never published.') : $('proNote').textContent;
    $('proHRadar').textContent = mine ? 'You against the optimum' : f + ' against the optimum';
    $('proYou').textContent = mine ? 'You' : f;
    $('proHPeer').textContent = (mine ? 'What your rater put in' : 'What ' + f + '\'s rater put in') + ', and the recorded result';
    $('proHSelf').textContent = mine ? 'What you reported' : 'What ' + f + ' reported';
    $('proHCurves').textContent = mine ? 'Where you sit on each curve' : 'Where ' + f + ' sits on each curve';
    var list = function (role, vals) {
      return ITEMS.filter(function (t) { return t.role === role; }).map(function (t) {
        if (withheld.indexOf(t.col) >= 0) return '<li>' + chip(t.col) + '<span>' + esc(t.label) + '</span><b>withheld</b></li>';
        var v = vals && vals[t.col] !== undefined ? vals[t.col] : r.x[t.col - 1];
        return '<li>' + chip(t.col) + '<span>' + esc(t.label) + '</span><b>' + esc(fmt(t.col, Number(v))) + '</b></li>';
      }).join('');
    };
    $('proPeer').innerHTML = list('peer', r.peer) + list('record', null);
    $('proSelf').innerHTML = list('self', r.self);
    $('proPrivate').hidden = false;
    $('proRadar').innerHTML = radar(r.x);
    renderPlan(r);
    // curves
    var wrap = $('proCurves'); wrap.innerHTML = '';
    for (var k = 1; k <= 35; k++) wrap.appendChild(curve(k, r.x));
  }

  // ------------------------------------------------------------ improvement plan
  // Greedy, personalised: for every input you can change, find the value that
  // maximises T with the rest of your profile held fixed (the axes interact,
  // so this is not simply the global optimum), take the single largest gain,
  // apply it, and repeat. Fixed inputs are left out: anatomy (1, 2), voice
  // pitch (36), the axis-31 floor, axis 33 (no optimum) and the election (39).
  var FIXED = { 1: 1, 2: 1, 31: 1, 33: 1, 36: 1, 39: 1 };
  var TIPS = {
    3: ['Let it grow back.', 'Wax, laser, or wait.'],
    4: ['Manscape more thoroughly.', 'Put the trimmer away.'],
    5: ['Add a step: cleanser, moisturiser, SPF.', 'Drop steps. Bar soap is a routine.'],
    6: ['Care visibly less. Reply later.', 'Let people see that you care about something.'],
    7: ['Hold the door. Stand up straight. Take the aisle seat without asking.', 'Dial the Chad down a notch.'],
    8: ['Fewer bits. More discipline.', 'Tell more jokes. Commit to the bit.'],
    9: ['Breathe. Sit down. The flight will leave when it leaves.', 'More urgency. Walk faster.'],
    10: ['Start the dance floor.', 'Think once before you do it.'],
    11: ['Project. Speak from the diaphragm.', 'Use your indoor voice.'],
    12: ['Say more. Send the voice note.', 'Say less. Let the silence sit.'],
    13: ['Tell a friend how you are actually doing.', 'Keep a little more in the vault.'],
    14: ['Book a riding lesson.', 'Sell the horse.'],
    15: ['Grill more often. Weeknights count.', 'Rest the grill.'],
    16: ['Cook more of your own meals.', 'Let someone else cook now and then.'],
    17: ['The model wants you a little faster. The model does not pay your tickets.', 'Ease off the pedal.'],
    18: ['Save a larger share of what you earn.', 'Spend a little more of it.'],
    19: ['Size up the chain.', 'Size down the chain.'],
    20: ['Add a piece.', 'Take a piece off.'],
    21: ['Play more rated games and review your losses.', 'Your rating is past its peak for your win rate. Play stronger opponents.'],
    37: ['Win more: play opponents you can beat.', 'Lose a few. Play up a level.'],
    22: ['Read more papers. The whole paper, not the abstract.', 'Read fewer papers.'],
    23: ['Read more novels.', 'Read fewer novels.'],
    24: ['More podcasts on the commute.', 'Fewer podcasts. Try silence.'],
    25: ['Learn more general knowledge. Pub quizzes count.', 'Know slightly less.'],
    26: ['Raise your GPA.', 'Relax about the GPA.'],
    27: ['Use bigger words, out loud.', 'Use plainer words.'],
    28: ['Learn more words.', 'Stop memorising vocabulary.'],
    29: ['More screen time.', 'Cut screen time. Put the phone in another room.'],
    30: ['Make more friends who are girls.', 'Spend more time with the boys.'],
    32: ['Follow politics more closely.', 'Spend less time on politics.'],
    34: ['Move toward volcel.', 'Move toward incel.'],
    35: ['Lose more games at the next round robin.', 'Win more games at the next round robin.']
  };
  function candidates(c) {
    var a = AX[c - 1];
    if (a.type === 'binary') return [0, 1];
    if (a.type === 'categorical') { var g = []; for (var v = a.lo; v <= a.hi; v++) g.push(v); return g; }
    var out = [], N = 60;
    for (var j = 0; j <= N; j++) {
      var u = j / N, val = c === 12 ? a.lo * Math.pow(a.hi / a.lo, u) : a.lo + u * (a.hi - a.lo);
      out.push(TTTrip.snap(val, a));
    }
    return out;
  }
  function plan(x0) {
    var x = x0.slice(), T = TTModel.evaluate(x, P).T, steps = [], used = {};
    for (var s = 0; s < 5; s++) {
      var best = null;
      for (var c = 3; c <= 38; c++) {
        if (FIXED[c] || used[c]) continue;
        candidates(c).forEach(function (v) {
          if (v === x[c - 1]) return;
          var y = x.slice(); y[c - 1] = v; y[30] = Math.max(y[30], 90);
          var g = TTModel.evaluate(y, P).T - T;
          if (!best || g > best.gain) best = { c: c, from: x[c - 1], to: v, gain: g };
        });
      }
      if (!best || best.gain < 0.5) break;
      x[best.c - 1] = best.to; T += best.gain; used[best.c] = 1;
      best.T = T; steps.push(best);
    }
    return { steps: steps, x: x, T: T };
  }
  function tip(st) {
    var c = st.c, t = TIPS[c];
    if (c === 38) return 'Switch to ' + M.genres[Math.round(st.to) - 1].toLowerCase() + '.';
    if (c === 14) return st.to ? t[0] : t[1];
    return t ? t[st.to > st.from ? 0 : 1] : '';
  }
  function renderPlan(r) {
    var p = plan(r.x), T0 = TTModel.evaluate(r.x, P).T;
    if (!p.steps.length) { $('proBoosts').innerHTML = '<li>Nothing left to gain. You are at the optimum.</li>'; $('proPlanSum').textContent = ''; return; }
    $('proBoosts').innerHTML = p.steps.map(function (st) {
      var c = st.c, who = ROLE[c] === 'peer' ? ' Your rater decides this one, so give him a reason.' : ROLE[c] === 'record' ? ' Recorded from the round robin.' : '';
      return '<li>' + chip(c) + '<div><b>' + esc(tip(st)) + '</b><small>' + esc(AX[c - 1].label) + ': ' + esc(fmt(c, st.from)) + ' → ' + esc(fmt(c, st.to)) + '.' + esc(who) + '</small></div>' +
        '<span class="tp-gain">+' + st.gain.toFixed(1) + ' ngE</span></li>';
    }).join('');
    var pct0 = TTModel.percentile(T0, M.population.sortedT), pct1 = TTModel.percentile(p.T, M.population.sortedT);
    $('proPlanSum').textContent = 'All ' + p.steps.length + ' together: ' + T0.toFixed(1) + ' → ' + p.T.toFixed(1) + ' ngE, ' + ord(Math.floor(pct0)) + ' → ' + ord(Math.floor(pct1)) + ' percentile. Each gain is measured after the ones above it, because the axes interact.';
  }

  // Spider chart, as in the paper's radar figure: each of the 35 axes as a
  // fraction of its range (talkativeness on a log scale). Axis 33 has no
  // optimum; its spoke is dotted and the polygons skip it.
  function unit(c, v) {
    var a = AX[c - 1], u = c === 12 ? Math.log10(v / a.lo) / Math.log10(a.hi / a.lo) : (v - a.lo) / (a.hi - a.lo);
    return Math.min(1, Math.max(0, u));
  }
  function radar(x) {
    var N = 35, R = 150, O = 'http://www.w3.org/2000/svg';
    var ang = function (k) { return -Math.PI / 2 + 2 * Math.PI * k / N; };
    var pt = function (k, u) { var t = ang(k), rr = R * (0.12 + 0.88 * u); return [rr * Math.cos(t), rr * Math.sin(t)]; };
    var poly = function (vals, cls) {
      var p = [];
      for (var k = 0; k < N; k++) if (k !== 32) p.push(pt(k, unit(k + 1, vals[k])).map(function (z) { return z.toFixed(1); }).join(','));
      return '<polygon class="' + cls + '" points="' + p.join(' ') + '"/>';
    };
    var s = '<svg xmlns="' + O + '" viewBox="-330 -330 660 660" role="img" aria-label="Spider chart of your 35 axes against the optimum and the population median">';
    [0.25, 0.5, 0.75, 1].forEach(function (u) { s += '<circle class="ring" r="' + (R * (0.12 + 0.88 * u)).toFixed(1) + '"/>'; });
    for (var k = 0; k < N; k++) {
      var e = pt(k, 1), t = ang(k), deg = t * 180 / Math.PI, flip = Math.cos(t) < 0, lx = (R + 8) * Math.cos(t), ly = (R + 8) * Math.sin(t);
      s += '<line class="spoke' + (k === 32 ? ' dot' : '') + '" x1="0" y1="0" x2="' + e[0].toFixed(1) + '" y2="' + e[1].toFixed(1) + '"/>';
      s += '<text class="lab" x="' + lx.toFixed(1) + '" y="' + ly.toFixed(1) + '" text-anchor="' + (flip ? 'end' : 'start') + '" dominant-baseline="middle" transform="rotate(' +
        (flip ? deg + 180 : deg).toFixed(1) + ' ' + lx.toFixed(1) + ' ' + ly.toFixed(1) + ')">' + esc((k + 1) + '. ' + AX[k].label) + '</text>';
    }
    s += poly(XDEF, 'r-med') + poly(XSTAR, 'r-opt') + poly(x, 'r-you');
    return s + '</svg>';
  }

  function curve(c, x) {
    var ax = AX[c - 1], pts = [], N = 48, lo = ax.lo, hi = ax.hi;
    for (var j = 0; j <= N; j++) {
      var u = j / N, v = c === 12 ? Math.pow(10, Math.log10(lo) + u * Math.log10(hi / lo)) : lo + u * (hi - lo);
      if (c === 14) v = u < 0.5 ? 0 : 1;
      var y = x.slice(); y[c - 1] = v; y[30] = Math.max(y[30], 90);
      pts.push([u, TTModel.evaluate(y, P).T]);
    }
    var ys = pts.map(function (p) { return p[1]; }), ymin = Math.min.apply(null, ys), ymax = Math.max.apply(null, ys);
    if (ymax - ymin < 1e-6) { ymax += 1; ymin -= 1; }
    var W = 150, H = 52, px = function (u) { return 4 + u * (W - 8); }, py = function (t) { return H - 6 - (t - ymin) / (ymax - ymin) * (H - 14); };
    var uOf = function (v) { return c === 12 ? Math.log10(v / lo) / Math.log10(hi / lo) : (v - lo) / (hi - lo); };
    var d = pts.map(function (p, k) { return (k ? 'L' : 'M') + px(p[0]).toFixed(1) + ' ' + py(p[1]).toFixed(1); }).join(' ');
    var Tme = TTModel.evaluate(x, P).T, um = uOf(x[c - 1]);
    var cell = document.createElement('div'); cell.className = 'tp-curve';
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" aria-hidden="true"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="1.6"/>';
    if (c !== 33) { var uo = uOf(XSTAR[c - 1]); svg += '<line class="opt" x1="' + px(uo) + '" x2="' + px(uo) + '" y1="2" y2="' + (H - 2) + '"/>'; }
    svg += '<circle class="me" cx="' + px(um).toFixed(1) + '" cy="' + py(Tme).toFixed(1) + '" r="4"/></svg>';
    var note = c === 31 ? 'Floor 90. Never traded.' : c === 33 ? 'No optimum. 0 ngE.' : '';
    cell.innerHTML = '<div class="tp-ch">' + chip(c) + ax.axis + '. ' + esc(ax.label) + '</div>' + svg +
      '<div class="tp-cv">' + esc(fmt(c, x[c - 1])) + (note ? ' · ' + note : '') + '</div>';
    return cell;
  }

  // ------------------------------------------------------------ admin
  function rerandomize() {
    if (!confirm('Draw a new random rater assignment? Every peer rating so far is discarded.')) return;
    store.get(metaKey()).then(function (m) {
      var nm = newMeta(m.round); nm.peerRound = (m.peerRound || 1) + 1;
      return store.put(metaKey(), nm);
    }).then(function () { meta = null; return refresh(); }).then(goHome).catch(fail);
  }
  function wipe() {
    var t = prompt('This deletes every answer and passcode and starts the trip over. Type WIPE to confirm.');
    if (t !== 'WIPE') return;
    store.get(metaKey()).then(function (m) { return store.put(metaKey(), newMeta((m.round || 1) + 1)); })
      .then(function () { meta = null; signOut(true); return refresh(); }).then(function () { renderBoard(); show('board'); }).catch(fail);
  }

  // ------------------------------------------------------------ wiring
  function render() {
    if (view === 'board' || view === 'loading') { renderBoard(); show('board'); }
    else if (view === 'home') goHome();
  }
  function init(model) {
    M = model; AX = M.axes; P = M.params; ITEMS = M.trip.items; PLAYERS = M.trip.players;
    XDEF = AX.map(function (a) { return a.default; });
    XSTAR = M.archetypes[0].x.slice();
    M.quiz.forEach(function (q) { QZ[q.id] = q; });
    SELF = ITEMS.filter(function (t) { return t.role === 'self'; });
    PEER = ITEMS.filter(function (t) { return t.role === 'peer'; });
    ITEMS.forEach(function (t) { ROLE[t.col] = t.role; });
    ROLE[11] = 'peer';
    Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); var g = b.dataset.go; if (g === 'board') { renderBoard(); show('board'); } else if (g === 'pick') goPick(); });
    });
    $('fBack').onclick = function () { step(-1); };
    $('fExit').onclick = function () { save(false).then(goHome).catch(fail); };
    $('signout').onclick = function () { signOut(false); };
    $('rerand').onclick = rerandomize;
    $('wipe').onclick = wipe;
    refresh().then(resume).then(autoReveal).then(function () { renderBoard(); show('board'); }).catch(function (e) { show('board'); fail(e); });
    setInterval(function () {
      if (document.visibilityState !== 'visible' || ['board', 'home', 'profile'].indexOf(view) < 0) return;
      refresh().then(function () { if (view === 'board') renderBoard(); else if (view === 'home') goHome(); }).catch(function () {});
    }, 20000);
    window.TTTripApp = { state: function () { return { meta: meta, recs: recs, me: me && { i: me.i, slug: me.slug }, view: view }; }, store: store, ns: NS };
  }
  fetch('model.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(init).catch(function (e) {
    $('loading').textContent = 'Could not load model.json (' + e.message + '). Serve the docs/ folder over HTTP.';
  });
})();
