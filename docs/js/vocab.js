// Vocabulary-knowledge test (axis 28). The pool comes from matlab/tt_vocab.m
// via model.json; choice 1 is the correct definition. Each respondent gets
// n words drawn without replacement, with the four definitions shuffled.
// Score = round(100 x correct / n), percent correct.
(function (global) {
  'use strict';
  function shuffle(a, rnd) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function draw(V, rnd) {
    rnd = rnd || Math.random;
    var idx = shuffle(V.pool.map(function (_, i) { return i; }), rnd).slice(0, V.n);
    return idx.map(function (i) {
      var w = V.pool[i], order = shuffle([0, 1, 2, 3], rnd);
      return { word: w.word, choices: order.map(function (k) { return w.choices[k]; }), answer: order.indexOf(0) };
    });
  }
  function score(items, sel) {
    var c = 0; items.forEach(function (it, k) { if (sel[k] === it.answer) c++; });
    return { correct: c, value: Math.round(100 * c / items.length) };
  }
  global.TTVocab = { draw: draw, score: score, shuffle: shuffle };
})(typeof window !== 'undefined' ? window : globalThis);
