#!/usr/bin/env node
// Cross-checks the website model against MATLAB outputs. No dependencies.
//   node tests/check_site.js
// 1. Evaluates the test profiles in data/test_profiles.csv with docs/js/model.js
//    and docs/model.json: T to 1e-9 relative, percentile and archetype exact.
// 2. Checks every assessment mapping value lies inside its axis bounds
//    (docs/model.json quiz and data/quiz_mapping.csv), and axis 31 >= 90 in
//    every default and archetype.
// 3. Round-trips every assessment value through the share-link codec.
// 4. Vocabulary pool: 15 distinct words per draw, answer index exact.
// 5. Break Trip: every input on exactly one side, derangements valid and
//    near uniform, axis-31 floor, slider mapping in bounds.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const sandbox = { globalThis: {}, Math, btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  atob: (s) => Buffer.from(s, 'base64').toString('binary'), Uint8Array };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(read('docs/js/model.js'), sandbox);
vm.runInContext(read('docs/js/codec.js'), sandbox);
vm.runInContext(read('docs/js/vocab.js'), sandbox);
vm.runInContext(read('docs/js/trip-core.js'), sandbox);
const TT = sandbox.TTModel, Codec = sandbox.TTCodec, Vocab = sandbox.TTVocab, Trip = sandbox.TTTrip;
const M = JSON.parse(read('docs/model.json'));
const AX = M.axes;

let failures = 0, checks = 0;
function ok(cond, msg) { checks++; if (!cond) { failures++; console.error('FAIL ' + msg); } }

function parseCSV(text) {
  const rows = [];
  text.trim().split(/\r?\n/).forEach((line) => {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
      else if (c === '"') q = true; else if (c === ',') { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur); rows.push(out);
  });
  const head = rows.shift();
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// 1. test profiles
const profiles = parseCSV(read('data/test_profiles.csv'));
ok(profiles.length === 3, 'expected 3 test profiles, found ' + profiles.length);
const xstar = M.archetypes[0].x;
profiles.forEach((p) => {
  const t = M.tests.find((z) => z.name === p.profile);
  ok(!!t, 'profile "' + p.profile + '" missing from model.json');
  if (!t) return;
  const T = TT.evaluate(t.x, M.params).T;
  const Texp = parseFloat(p.T);
  ok(Math.abs(T - Texp) / Math.abs(Texp) < 1e-9, p.profile + ': T ' + T + ' vs ' + Texp);
  const pct = TT.percentile(T, M.population.sortedT);
  ok(Math.abs(pct - parseFloat(p.percentile)) < 1e-9, p.profile + ': percentile ' + pct + ' vs ' + p.percentile);
  const m = TT.match(t.x, M.archetypes, AX, M.archetypeMatch);
  ok(M.archetypes[m.index].name === p.archetype, p.profile + ': archetype ' + M.archetypes[m.index].name + ' vs ' + p.archetype);
  const g = TT.gaps(t.x, xstar, M.params, AX);
  g.forEach((v, i) => { if (v !== null && t.gaps[i] !== null) ok(Math.abs(v - t.gaps[i]) < 1e-9, p.profile + ': gap ' + (i + 1)); });
  console.log('ok  ' + p.profile + ': T = ' + T.toFixed(4) + ', percentile ' + pct.toFixed(2) + ', ' + M.archetypes[m.index].name);
});

// 2. assessment mapping bounds and the axis-31 floor
const inBounds = (col, v) => v >= AX[col - 1].lo - 1e-12 && v <= AX[col - 1].hi + 1e-12;
const values = [];
M.quiz.forEach((q) => {
  const cols = Array.isArray(q.cols) ? q.cols : [q.cols];
  const opts = Array.isArray(q.options) ? q.options : (q.options && typeof q.options === 'object' && 'value' in q.options ? [q.options] : []);
  opts.forEach((o) => { values.push([cols[0], o.value]); ok(inBounds(cols[0], o.value), q.id + ': ' + o.label + ' = ' + o.value + ' outside axis bounds'); });
  if (q.follow && q.follow.options) q.follow.options.forEach((o) => { values.push([cols[1], o.value]); ok(inBounds(cols[1], o.value), q.id + ' follow-up: ' + o.value); });
  if (q.type === 'mcq') for (let n = 0; n <= 5; n++) { values.push([cols[0], 20 * n]); ok(inBounds(cols[0], 20 * n), q.id + ': ' + 20 * n); }
  if (q.type === 'vocab') for (let n = 0; n <= q.items.n; n++) { const v = Math.round(100 * n / q.items.n); values.push([cols[0], v]); ok(inBounds(cols[0], v), q.id + ': ' + v); }
});
parseCSV(read('data/quiz_mapping.csv')).forEach((r) => {
  if (r.value === '' || r.value === 'NaN') return;
  ok(inBounds(parseInt(r.column, 10), parseFloat(r.value)), 'quiz_mapping.csv ' + r.question + ' ' + r.option + ' = ' + r.value);
});
ok(AX[30].default >= 90, 'default axis 31 below 90');
M.quiz.filter((q) => q.cols === 31).forEach((q) => (Array.isArray(q.options) ? q.options : [q.options])
  .forEach((o) => ok(o.value >= 90, 'axis 31 option "' + o.label + '" maps below 90')));
M.archetypes.forEach((h) => ok(h.x[30] >= 90, 'archetype ' + h.name + ' has axis 31 below 90'));
M.tests.forEach((t) => ok(t.x[30] >= 90, 'test profile ' + t.name + ' has axis 31 below 90'));
console.log('ok  ' + values.length + ' assessment values inside axis bounds; axis 31 >= 90 everywhere');

// 3. share-link codec is exact for assessment values
values.forEach(([col, v]) => {
  const x = AX.map((a) => a.default); x[col - 1] = v;
  const y = Codec.decode(Codec.encode(x, AX), AX);
  ok(Math.abs(y[col - 1] - v) < 1e-9, 'codec round-trip column ' + col + ' value ' + v);
});
console.log('ok  share-link codec exact for all assessment values');

// 4. vocabulary test pool
const vq = M.quiz.find((q) => q.type === 'vocab');
ok(!!vq, 'vocabulary test missing from the assessment');
if (vq) {
  const V = vq.items;
  ok(V.n === 15, 'vocabulary test should draw 15 words, found ' + V.n);
  ok(V.pool.length >= 3 * V.n, 'vocabulary pool too small: ' + V.pool.length);
  const words = {};
  V.pool.forEach((w) => {
    ok(!words[w.word], 'duplicate vocabulary word ' + w.word); words[w.word] = true;
    ok(w.choices.length === 4 && new Set(w.choices).size === 4, w.word + ': needs 4 distinct definitions');
  });
  let s = 7; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let r = 0; r < 50; r++) {
    const d = Vocab.draw(V, rnd);
    ok(d.length === V.n && new Set(d.map((x) => x.word)).size === V.n, 'vocabulary draw not 15 distinct words');
    d.forEach((x) => ok(x.choices[x.answer] === V.pool.find((w) => w.word === x.word).choices[0], x.word + ': answer index wrong'));
    ok(Vocab.score(d, d.map((x) => x.answer)).value === 100, 'all-correct vocabulary score is not 100');
  }
  console.log('ok  vocabulary pool of ' + V.pool.length + ', 15 drawn, answers and scores exact');
}

// 5. Break Trip protocol and logic
const TR = M.trip, cols = TR.items.map((t) => t.col).sort((a, b) => a - b);
ok(JSON.stringify(cols) === JSON.stringify(Array.from({ length: 39 }, (_, i) => i + 1)), 'trip: every column 1-39 must be assigned exactly once');
ok(TR.players.length === 11, 'trip: expected 11 players');
TR.items.forEach((t) => {
  const a = AX[t.col - 1];
  ok(t.role === 'self' || t.role === 'peer', 'trip col ' + t.col + ': role');
  if (t.role === 'peer') {
    ok(t.kind === 'slider' && t.prompts.length >= 2, 'trip col ' + t.col + ': peer items are sliders with several wordings');
    t.prompts.forEach((p) => ok(p.indexOf('{name}') >= 0, 'trip col ' + t.col + ': peer wording without {name}: ' + p));
    ok(!!t.left && !!t.right, 'trip col ' + t.col + ': peer slider needs two poles');
  }
  if (t.kind === 'slider') {
    ok(t.default >= a.lo && t.default <= a.hi, 'trip col ' + t.col + ': default out of bounds');
    for (let s = 0; s <= Trip.SMAX; s += 50) {
      const v = Trip.toValue(s, t);
      ok(v >= a.lo - 1e-9 && v <= a.hi + 1e-9, 'trip col ' + t.col + ': slider value out of bounds');
      ok(Math.abs(Trip.toValue(Trip.toSlider(v, t), t) - v) <= t.step + 1e-9, 'trip col ' + t.col + ': slider round trip');
    }
    if (t.skip && t.skip.label) ok(t.skip.value >= a.lo && t.skip.value <= a.hi, 'trip col ' + t.col + ': skip value');
  }
  if (t.kind === 'choice') (Array.isArray(t.options) ? t.options : [t.options]).forEach((o) => ok(inBounds(t.col, o.value), 'trip col ' + t.col + ': option out of bounds'));
  if (t.kind === 'quiz') ok(M.quiz.some((q) => q.id === t.quiz), 'trip col ' + t.col + ': unknown assessment item ' + t.quiz);
});
const peerAxes = TR.items.filter((t) => t.role === 'peer').map((t) => t.col);
[6, 7, 8, 9, 10, 11, 12, 13, 17, 27, 36].forEach((c) => ok(peerAxes.indexOf(c) >= 0, 'trip: column ' + c + ' should be peer-rated'));
let seed = 11; const rnd2 = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
const hits = Array.from({ length: 11 }, () => new Array(11).fill(0));
for (let r = 0; r < 3000; r++) {
  const p = Trip.derangement(11, rnd2);
  ok(Trip.isDerangement(p), 'trip: not a derangement ' + p);
  const ns = 'ttbt-test' + r;
  ok(JSON.stringify(Trip.showAssign(Trip.hideAssign(p, ns), ns)) === JSON.stringify(p), 'trip: assignment encoding round trip');
  p.forEach((v, i) => hits[i][v]++);
}
hits.forEach((row, i) => row.forEach((n, j) => { if (i === j) ok(n === 0, 'trip: self-rating drawn'); else ok(n > 3000 / 10 * 0.75 && n < 3000 / 10 * 1.25, 'trip: assignment ' + i + '->' + j + ' drawn ' + n + ' times of 3000'); }));
const xdef = AX.map((a) => a.default);
ok(Trip.buildX(xdef, { 31: 50 }, {})[30] === 90, 'trip: axis 31 must be floored at 90');
ok(Math.abs(TT.evaluate(Trip.buildX(xdef, {}, {}), M.params).T - parseFloat(profiles[0].T)) < 1e-9, 'trip: empty profile should equal the median test profile');
ok(Trip.status(null, null) === 'self' && Trip.status({ done: true }, null) === 'peer' && Trip.status({ done: true }, { done: true }) === 'reveal' &&
   Trip.status({ done: true, revealed: { values: {} } }, { done: true }) === 'complete', 'trip: status logic');
ok(Trip.prompt(TR.items.find((t) => t.col === 6), 'Adam', 'adam-svoboda').indexOf('Adam') >= 0, 'trip: first name not substituted');
console.log('ok  trip: 39 inputs split ' + TR.selfCols.length + ' self / ' + TR.peerCols.length + ' peer; 3,000 derangements valid and near uniform');

console.log(failures ? '\n' + failures + ' of ' + checks + ' checks failed' : '\nall ' + checks + ' checks passed');
process.exit(failures ? 1 : 0);
