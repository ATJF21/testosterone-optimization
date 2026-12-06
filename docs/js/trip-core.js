// Break Trip Profiles: pure logic (no DOM). Tested by tests/check_site.js.
//   - rater assignment as a uniformly random derangement
//   - slider <-> real-unit mapping, snapped to each axis step
//   - building the 39-input profile from the self and peer halves
//   - passcode-derived encryption of the self half; peer half encrypted
//     to the subject's public key (WebCrypto)
//   - the shared store (textdb.dev; one writer per record)
(function (global) {
  'use strict';

  // ---------------------------------------------------------- assignment
  // Uniform over derangements: shuffle, reject any fixed point (expected
  // e ~ 2.7 tries). r[i] = index of the player that player i rates.
  function derangement(n, rnd) {
    rnd = rnd || Math.random;
    for (;;) {
      var p = []; for (var i = 0; i < n; i++) p.push(i);
      for (var j = n - 1; j > 0; j--) { var k = Math.floor(rnd() * (j + 1)); var t = p[j]; p[j] = p[k]; p[k] = t; }
      if (p.every(function (v, i) { return v !== i; })) return p;
    }
  }
  function isDerangement(p) {
    var seen = {};
    return p.every(function (v, i) { if (v === i || seen[v] || v < 0 || v >= p.length) return false; seen[v] = true; return true; });
  }
  // The assignment is stored lightly obfuscated so that a glance at the raw
  // store does not show who rates whom. It is not encryption.
  function xorKey(ns, n) { var h = 2166136261, out = []; for (var i = 0; i < n; i++) { for (var c = 0; c < ns.length; c++) { h ^= ns.charCodeAt(c) + i; h = Math.imul(h, 16777619) >>> 0; } out.push(h & 255); } return out; }
  function hideAssign(p, ns) { var k = xorKey(ns, p.length); return p.map(function (v, i) { return (v + 17 * (i + 1)) ^ k[i]; }).join('.'); }
  function showAssign(s, ns) {
    if (!s) return null;
    var a = String(s).split('.').map(Number), k = xorKey(ns, a.length);
    return a.map(function (v, i) { return (v ^ k[i]) - 17 * (i + 1); });
  }

  // ---------------------------------------------------------- sliders
  var SMAX = 1000;
  function decimals(step) { return step >= 1 ? 0 : step >= 0.1 ? 1 : 2; }
  function snap(v, it) {
    var s = Math.round((v - it.lo) / it.step) * it.step + it.lo;
    s = Math.min(it.hi, Math.max(it.lo, s));
    return Number(s.toFixed(decimals(it.step)));
  }
  function toValue(s, it) {
    var u = s / SMAX, v;
    if (it.scale === 'log') v = Math.pow(10, Math.log10(it.lo) + u * (Math.log10(it.hi) - Math.log10(it.lo)));
    else if (it.scale === 'rev') v = it.hi - u * (it.hi - it.lo);
    else v = it.lo + u * (it.hi - it.lo);
    return snap(v, it);
  }
  function toSlider(v, it) {
    var u;
    if (it.scale === 'log') u = (Math.log10(v) - Math.log10(it.lo)) / (Math.log10(it.hi) - Math.log10(it.lo));
    else if (it.scale === 'rev') u = (it.hi - v) / (it.hi - it.lo);
    else u = (v - it.lo) / (it.hi - it.lo);
    return Math.round(Math.min(1, Math.max(0, u)) * SMAX);
  }

  // ---------------------------------------------------------- wording
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h; }
  function prompt(it, first, salt) {
    var v = it.prompts, p = v[hash(String(salt) + '|' + it.col) % v.length];
    return p.replace(/\{name\}/g, first);
  }

  // ---------------------------------------------------------- profile
  // xdef: 39 defaults; selfVals/peerVals/recVals: {col: value}, applied in that
  // order (recorded inputs win). Axis 31 floored at 90.
  function buildX(xdef, selfVals, peerVals, recVals) {
    var x = xdef.slice();
    [selfVals || {}, peerVals || {}, recVals || {}].forEach(function (o) {
      Object.keys(o).forEach(function (c) { var v = Number(o[c]); if (isFinite(v)) x[Number(c) - 1] = v; });
    });
    x[30] = Math.max(x[30], 90);
    return x;
  }
  // Complete once the subject's own device has scored both halves and
  // published the result for exactly this version of the peer half.
  function status(self, peer) {
    if (!self || !self.done) return 'self';
    if (!peer || !peer.done) return 'peer';
    if (!self.result || self.result.peerAt !== peer.updated) return 'reveal';
    return 'complete';
  }

  // ---------------------------------------------------------- crypto
  var subtle = (global.crypto && global.crypto.subtle) || null;
  var te = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  var td = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }
  function unhex(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(2 * i, 2), 16); return a; }
  function b64(buf) { var s = '', a = new Uint8Array(buf); for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]); return btoa(s); }
  function unb64(s) { var b = atob(s), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function randHex(n) { var a = new Uint8Array(n); global.crypto.getRandomValues(a); return hex(a); }
  // PBKDF2-SHA256, 200k iterations -> 512 bits: AES-GCM key + verifier.
  function derive(pass, salt) {
    return subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveBits']).then(function (k) {
      return subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(salt), iterations: 200000 }, k, 512);
    }).then(function (bits) {
      var b = new Uint8Array(bits);
      return subtle.importKey('raw', b.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']).then(function (key) {
        return { key: key, verifier: hex(b.slice(32)) };
      });
    });
  }
  function seal(key, obj) {
    var iv = new Uint8Array(12); global.crypto.getRandomValues(iv);
    return subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, te.encode(JSON.stringify(obj))).then(function (ct) {
      return { iv: hex(iv), ct: b64(ct) };
    });
  }
  function open(key, box) {
    return subtle.decrypt({ name: 'AES-GCM', iv: unhex(box.iv) }, key, unb64(box.ct)).then(function (pt) { return JSON.parse(td.decode(pt)); });
  }
  // Each player also has an RSA-OAEP key pair. The public half is published
  // with the self record; the private half is sealed under the passcode key.
  // Raters encrypt the peer half to the subject's public key, so only the
  // subject can read what was entered for him.
  var RSA = { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };
  function newKeyPair(key) {
    return subtle.generateKey(RSA, true, ['encrypt', 'decrypt']).then(function (kp) {
      return Promise.all([subtle.exportKey('spki', kp.publicKey), subtle.exportKey('pkcs8', kp.privateKey)]).then(function (e) {
        return seal(key, { pkcs8: b64(e[1]) }).then(function (privBox) { return { pub: b64(e[0]), privBox: privBox, priv: kp.privateKey }; });
      });
    });
  }
  function openPrivate(key, privBox) {
    return open(key, privBox).then(function (d) { return subtle.importKey('pkcs8', unb64(d.pkcs8), RSA, false, ['decrypt']); });
  }
  function sealTo(pub, obj) {
    return Promise.all([
      subtle.importKey('spki', unb64(pub), RSA, false, ['encrypt']),
      subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
    ]).then(function (k) {
      return Promise.all([seal(k[1], obj), subtle.exportKey('raw', k[1]).then(function (raw) { return subtle.encrypt({ name: 'RSA-OAEP' }, k[0], raw); })]);
    }).then(function (r) { return { k: b64(r[1]), iv: r[0].iv, ct: r[0].ct }; });
  }
  function openFrom(priv, box) {
    return subtle.decrypt({ name: 'RSA-OAEP' }, priv, unb64(box.k)).then(function (raw) {
      return subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
    }).then(function (k) { return open(k, box); });
  }

  // ---------------------------------------------------------- store
  // Remote: textdb.dev, one key per record. Each record has exactly one
  // writer (a player's own self half; the single assigned rater's peer half;
  // the organiser's meta), so concurrent devices never overwrite each other.
  // Local (?store=local): browser storage, for testing on one machine.
  function remoteStore(base) {
    return {
      kind: 'remote',
      get: function (key) {
        return fetch(base + encodeURIComponent(key), { cache: 'no-store' }).then(function (r) {
          if (r.status === 404) return '';
          if (!r.ok) throw new Error('store read failed (' + r.status + ')');
          return r.text();
        }).then(function (t) { t = (t || '').trim(); if (!t) return null; try { return JSON.parse(t); } catch (e) { return null; } });
      },
      put: function (key, obj) {
        return fetch(base + encodeURIComponent(key), { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(obj) })
          .then(function (r) { if (!r.ok) throw new Error('store write failed (' + r.status + ')'); return obj; });
      }
    };
  }
  function localStore() {
    var mem = {};
    var ls = null; try { ls = global.localStorage; ls.getItem('x'); } catch (e) { ls = null; }
    return {
      kind: 'local',
      get: function (key) { var t = ls ? ls.getItem('ttbt-local:' + key) : mem[key]; return Promise.resolve(t ? JSON.parse(t) : null); },
      put: function (key, obj) { var t = JSON.stringify(obj); if (ls) ls.setItem('ttbt-local:' + key, t); else mem[key] = t; return Promise.resolve(obj); }
    };
  }

  global.TTTrip = {
    derangement: derangement, isDerangement: isDerangement, hideAssign: hideAssign, showAssign: showAssign,
    SMAX: SMAX, snap: snap, toValue: toValue, toSlider: toSlider, decimals: decimals,
    prompt: prompt, hash: hash, buildX: buildX, status: status,
    derive: derive, seal: seal, open: open, randHex: randHex,
    newKeyPair: newKeyPair, openPrivate: openPrivate, sealTo: sealTo, openFrom: openFrom,
    remoteStore: remoteStore, localStore: localStore
  };
})(typeof window !== 'undefined' ? window : globalThis);
