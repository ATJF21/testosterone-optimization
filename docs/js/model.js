// Line-for-line mirror of matlab/tt_model.m, tt_gaps.m, tt_unit.m and
// tt_nearest_archetype.m. Parameters are read from model.json (exported by
// MATLAB), so the website and the paper use identical numbers.
// x is a 39-element array, 0-indexed (x[0] = column 1).
(function (global) {
  'use strict';

  function sb(x, mu, sl, sr) {
    var s = x < mu ? sl : sr;
    var z = (x - mu) / s;
    return Math.exp(-0.5 * z * z);
  }
  function sg(x, x0, k) { return 1 / (1 + Math.exp(-(x - x0) / k)); }

  function evaluate(xin, P) {
    var x = function (j) { return xin[j - 1]; };   // 1-based, as in MATLAB
    var C = new Array(35).fill(0);
    var G = new Array(11).fill(0);

    C[0]  = P.w1 * sb(x(1), P.mu1, P.sL1, P.sR1);
    C[1]  = P.w2 * sg(x(2), P.x02, P.k2);
    C[2]  = P.w3 * x(3) / 100;
    C[3]  = -P.w4 * x(4) / 100;
    C[4]  = P.w5 * sb(x(5), P.mu5, P.sL5, P.sR5);
    C[5]  = P.w6 * sb(x(6), P.mu6, P.sL6, P.sR6);
    C[6]  = P.w7 * x(7) / 100;
    C[7]  = P.w8 * sb(x(8), P.mu8, P.s8, P.s8);
    C[8]  = P.w9 * (0.2 + 0.8 * x(9) / 100 - P.c9 * (1 - sg(x(9), P.xc9, P.k9)));
    C[9]  = P.w10 * (sb(x(10), P.mu10, P.s10, P.s10) - P.p10 * sg(x(10), 92, 2));
    C[10] = -P.w11 * x(11) / 100 + P.wp11 * (180 - x(36)) / 95;
    C[11] = P.w12 * sb(Math.log10(x(12)), Math.log10(P.mu12), P.sL12, P.sR12);
    C[12] = P.w13 * sb(x(13), P.mu13, P.sL13, P.sR13);
    C[13] = P.w14 * sg(x(14), 0.5, 0.02);
    C[14] = P.w15 * x(15) / 7;
    C[15] = P.w16 * x(16) / 21;
    C[16] = P.w17 * sb(x(17), P.mu17, P.s17, P.s17);
    var fr = (x(18) / 80 - P.m18) / (1 - P.m18);
    C[17] = P.w18 * fr * fr;
    C[18] = P.w19 * sb(x(19), P.mu19, P.s19, P.s19);
    C[19] = P.w20 * Math.exp(-Math.max(x(20) - 0.25, 0) / P.l20);
    C[20] = P.w21 * ((x(37) - P.wr21) / 50) * ((x(21) - 400) / 2400);
    C[21] = P.w22 * x(22) / 30;
    var gen = [P.gen1, P.gen2, P.gen3, P.gen4, P.gen5, P.gen6];
    var gi = Math.min(Math.max(Math.round(x(38)), 1), 6);
    C[22] = P.w23 * gen[gi - 1] * sg(x(23), 2, 0.5);
    C[23] = P.w24 * (sb(x(24), P.mu24, P.s24, P.s24) - P.q24 * Math.max(x(24) - 3, 0));
    C[24] = P.w25 * x(25) / 100;
    C[25] = P.w26 * (sb(x(26), P.mu26, P.sL26, P.sR26) - P.f26 * (1 - sg(x(26), 2.5, 0.12)));
    C[26] = P.w27 * sb(x(27), P.mu27, P.sL27, P.sR27);
    C[27] = P.w28 * (1 - Math.exp(-x(28) / P.l28));
    C[28] = -P.w29 * (0.4 * x(29) / 16 + sg(x(29), P.xc29, P.k29));
    C[29] = P.w30 * sb(x(30), P.mu30, P.sL30, P.sR30);
    C[30] = -P.w31 * x(31) / 100;
    C[31] = P.w32 * (x(32) / 40) * (x(39) * P.pos32 - (1 - x(39)) * P.neg32);
    C[32] = P.w33 * (x(33) - 50) / 50;
    C[33] = P.w34 * (1 - Math.exp(-x(34) / P.l34)) / (1 - Math.exp(-100 / P.l34));
    var z35 = (x(35) - P.mu35) / P.s35;
    C[34] = P.w35 * (-1 + 1.6 * (1 - Math.exp(-x(35) / P.l35)) / (1 - Math.exp(-100 / P.l35))
                     + P.a35 * Math.exp(-0.5 * z35 * z35));

    var z7 = (x(5) - 2) / 1.5;
    G[0]  = -P.g1 * (x(3) / 100) * sg(x(4), P.xs1, P.ks1);
    G[1]  =  P.g2 * (x(19) / 10) * ((x(6) - 50) / 50);
    G[2]  = -P.g3 * (x(29) / 16) * (x(27) / 100);
    G[3]  =  P.g4 * (1 - x(11) / 100) * ((180 - x(36)) / 95);
    G[4]  =  P.g5 * (x(15) / 7) * (x(16) / 21);
    var drip = Math.max(x(19) / 5 + x(20) / 3 - P.b6, 0);
    G[5]  = -P.g6 * drip * drip;
    G[6]  =  P.g7 * (x(7) / 100) * Math.exp(-0.5 * z7 * z7);
    G[7]  = -P.g8 * (Math.log10(x(12) / 1000) / Math.log10(30)) * (x(13) / 20);
    G[8]  = -P.g9 * (Math.max(x(17), 0) / 30) * (1 - x(9) / 100);
    G[9]  = -P.g10 * (x(24) / 10) * (x(29) / 16);
    G[10] =  P.g11 * sg(x(14), 0.5, 0.02) * (x(15) / 7);

    var T = P.T0;
    for (var i = 0; i < 35; i++) T += C[i];
    for (var k = 0; k < 11; k++) T += G[k];
    return { T: T, C: C, G: G };
  }

  // Percentile: share of the synthetic population strictly below T (MATLAB: mean(Tpop < T)).
  function percentile(T, sorted) {
    var lo = 0, hi = sorted.length;
    while (lo < hi) { var mid = (lo + hi) >> 1; if (sorted[mid] < T) lo = mid + 1; else hi = mid; }
    return 100 * lo / sorted.length;
  }

  // Per-axis gaps, mirroring matlab/tt_gaps.m.
  function gaps(x, xstar, P, axes) {
    var T0 = evaluate(x, P).T, out = [];
    for (var k = 1; k <= 35; k++) {
      if (k === 33) { out.push(null); continue; }
      var y = x.slice();
      axes.forEach(function (a) {
        if (a.axis === k && a.type !== 'exogenous') y[a.col - 1] = xstar[a.col - 1];
      });
      out.push(evaluate(y, P).T - T0);
    }
    return out;
  }

  // Map a value at column col (1-based) to [0,1]; talkativeness on log10. Mirrors tt_unit.m.
  function unit(col, v, axes) {
    var a = axes[col - 1];
    if (col === 12) return (Math.log10(v) - 3) / Math.log10(30);
    return (v - a.lo) / (a.hi - a.lo);
  }

  // Archetype matching, mirroring matlab/tt_nearest_archetype.m.
  function match(x, archetypes, axes, cfg) {
    var tau = cfg.tau, theta = cfg.theta;
    var d = archetypes.map(function (h) {
      if (!h.def || h.def.length === 0) return theta;
      var s = 0;
      h.def.forEach(function (r) {
        var c = r[0], u = unit(c, x[c - 1], axes) - unit(c, r[1], axes);
        s += u * u;
      });
      return Math.sqrt(s / h.def.length);
    });
    var sc = d.map(function (v) { return Math.exp(-v * v / (2 * tau * tau)); });
    var tot = sc.reduce(function (a, b) { return a + b; }, 0);
    var w = sc.map(function (v) { return v / tot; });
    var k = 0;
    for (var j = 1; j < d.length; j++) if (d[j] < d[k]) k = j;
    return { index: k, d: d, w: w };
  }

  global.TTModel = { evaluate: evaluate, percentile: percentile, gaps: gaps, unit: unit, match: match };
})(typeof window !== 'undefined' ? window : globalThis);
