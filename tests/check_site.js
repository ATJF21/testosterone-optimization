#!/usr/bin/env node
// Cross-checks the website model against MATLAB outputs. No dependencies.
//   node tests/check_site.js
// 1. Evaluates the test profiles in data/test_profiles.csv with docs/js/model.js
//    and docs/model.json: T to 1e-9 relative, percentile and archetype exact.
// 2. Checks every assessment mapping value lies inside its axis bounds
//    (docs/model.json quiz and data/quiz_mapping.csv), and axis 31 >= 90 in
//    every default and archetype.
// 3. Round-trips every assessment value through the share-link codec.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const sandbox = { globalThis: {}, Math, btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  atob: (s) => Buffer.from(s, 'base64').toString('binary'), Uint8Array, TextEncoder, TextDecoder, crypto: globalThis.crypto };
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

// 4. Break Trip Profiles: protocol, assignment, vocabulary test
const TR = M.trip;
const cols = TR.items.map((t) => t.col).sort((a, b) => a - b);
ok(cols.length === 39 && cols.every((c, i) => c === i + 1), 'trip items must cover columns 1-39 exactly once');
TR.items.forEach((t) => {
  ok(t.role === 'self' || t.role === 'peer' || t.role === 'record', 'trip item ' + t.col + ' role');
  if (t.role === 'peer') {
    ok(t.kind === 'slider' && t.left && t.right, 'peer item ' + t.col + ' needs a slider with two poles');
    ok(t.prompts.length >= 2 && t.prompts.every((p) => p.indexOf('{name}') >= 0), 'peer item ' + t.col + ' needs varied prompts with {name}');
  }
  if (t.kind === 'quiz') ok(M.quiz.some((q) => q.id === t.quiz), 'trip item ' + t.col + ' refers to missing quiz ' + t.quiz);
  if (t.kind === 'slider') ok(inBounds(t.col, t.default), 'trip item ' + t.col + ' default out of bounds');
});
ok(TR.items.find((t) => t.col === 27).role === 'peer', 'vocabulary usage must be peer-rated');
ok(TR.items.find((t) => t.col === 28).quiz === 'vocabknow', 'vocabulary knowledge must be the test');
ok(TR.players.length === 11, 'expected 11 players');
TR.players.forEach((n) => ok(fs.existsSync(path.join(root, 'docs/assets/faces', n + '.png')), 'missing face photo for ' + n));
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const firstCount = new Array(11).fill(0);
for (let k = 0; k < 3000; k++) {
  const d = Trip.derangement(11, rnd);
  ok(Trip.isDerangement(d), 'derangement draw ' + k + ' invalid');
  const back = Trip.showAssign(Trip.hideAssign(d, 'ns-test'), 'ns-test');
  ok(back.every((v, i) => v === d[i]), 'assignment encoding round-trip');
  firstCount[d[0]]++;
}
ok(firstCount[0] === 0 && firstCount.slice(1).every((c) => c > 220 && c < 380), 'player 1 rater target not uniform: ' + firstCount.join(','));
ok(!Trip.isDerangement([0, 2, 1]) && !Trip.isDerangement([1, 1, 0]), 'isDerangement rejects fixed points and repeats');
const VQ = M.quiz.find((q) => q.id === 'vocabknow');
ok(VQ && VQ.type === 'vocab' && VQ.items.n === 15 && VQ.items.pool.length >= 30, 'vocabulary test: 15 words from a larger pool');
VQ.items.pool.forEach((w) => ok(w.choices.length === 4 && new Set(w.choices).size === 4, 'vocab word ' + w.word + ' needs 4 distinct definitions'));
for (let k = 0; k < 200; k++) {
  const it = Vocab.draw(VQ.items, rnd);
  ok(new Set(it.map((x) => x.word)).size === 15, 'vocab draw must have 15 distinct words');
  it.forEach((x) => { const w = VQ.items.pool.find((p) => p.word === x.word); ok(x.choices[x.answer] === w.choices[0], 'vocab answer key ' + x.word); });
  ok(Vocab.score(it, it.map((x) => x.answer)).value === 100 && Vocab.score(it, []).value === 0, 'vocab scoring');
}
const xs = TT.evaluate(Trip.buildX(M.axes.map((a) => a.default), {}, { 31: 10 }), M.params);
ok(isFinite(xs.T), 'buildX produces a scorable profile');
ok(Trip.buildX(M.axes.map((a) => a.default), { 31: 10 }, {})[30] === 90, 'buildX floors axis 31 at 90');
console.log('ok  Break Trip protocol: ' + TR.selfCols.length + ' self, ' + TR.peerCols.length + ' peer; derangements, vocabulary draws');

// 5. Break Trip slider mapping, skip values, status logic, wording, pairwise uniformity
TR.items.forEach((t) => {
  if (t.kind !== 'slider') return;
  const a = AX[t.col - 1];
  for (let s = 0; s <= Trip.SMAX; s += 50) {
    const v = Trip.toValue(s, t);
    ok(v >= a.lo - 1e-9 && v <= a.hi + 1e-9, 'trip col ' + t.col + ': slider value out of bounds');
    ok(Math.abs(Trip.toValue(Trip.toSlider(v, t), t) - v) <= t.step + 1e-9, 'trip col ' + t.col + ': slider round trip');
  }
  if (t.skip && t.skip.label) ok(inBounds(t.col, t.skip.value), 'trip col ' + t.col + ': skip value out of bounds');
});
ok(Trip.status(null, null) === 'self' && Trip.status({ done: true }, null) === 'peer' && Trip.status({ done: true }, { done: true }) === 'reveal' &&
   Trip.status({ done: true, result: { T: 1, peerAt: "t1" } }, { done: true, updated: "t1" }) === 'complete' &&
   Trip.status({ done: true, result: { T: 1, peerAt: "t0" } }, { done: true, updated: "t1" }) === 'reveal', 'trip: status logic (a result counts only for the peer half it was scored on)');
ok(Trip.prompt(TR.items.find((t) => t.col === 6), 'Adam', 'adam-svoboda').indexOf('Adam') >= 0, 'trip: first name not substituted');
ok(Math.abs(TT.evaluate(Trip.buildX(AX.map((a) => a.default), {}, {}), M.params).T - parseFloat(profiles[0].T)) < 1e-9, 'trip: an empty profile must equal the median test profile');
let seed2 = 11; const rnd2 = () => { seed2 = (seed2 * 48271) % 2147483647; return seed2 / 2147483647; };
const hits = Array.from({ length: 11 }, () => new Array(11).fill(0));
for (let r = 0; r < 3000; r++) Trip.derangement(11, rnd2).forEach((v, i) => hits[i][v]++);
hits.forEach((row, i) => row.forEach((n, j) => ok(i === j ? n === 0 : n > 225 && n < 375, 'trip: assignment ' + i + '->' + j + ' drawn ' + n + ' of 3000')));
// Recorded input: axis 35 from the gooner round robin, value = 10 x losses
const RC = Array.isArray(TR.records) ? TR.records : [TR.records];
ok(TR.items.find((t) => t.col === 35).role === 'record', 'axis 35 must be recorded, not asked');
RC.forEach((r) => {
  ok(r.values.length === TR.players.length && r.wins.length === TR.players.length, 'record ' + r.col + ': one value per player');
  r.values.forEach((v, i) => {
    ok(r.wins[i] + r.losses[i] === 10 && v === 10 * r.losses[i] && inBounds(r.col, v), 'record ' + r.col + ' ' + TR.players[i] + ': value ' + v);
    ok(Trip.buildX(AX.map((a) => a.default), { [r.col]: 55 }, {}, { [r.col]: v })[r.col - 1] === v, 'recorded value must override any self answer');
  });
});
ok(RC[0].values[TR.players.indexOf('Alex Fung')] === 0 && RC[0].values[TR.players.indexOf('Ben Goltz')] === 100, 'round robin: 10-0 maps to 0, 0-10 to 100');
console.log('ok  Break Trip sliders in bounds, status logic, every rater-subject pair near uniform');



// 6. Break Trip privacy: the peer half is readable only with the subject's
//    private key, which only his passcode unlocks; the rater's own copy only
//    with the rater's passcode. Needs WebCrypto (Node 19+); skipped otherwise.
async function privacy() {
  if (!(globalThis.crypto && globalThis.crypto.subtle)) { console.log('skip Break Trip encryption (no WebCrypto here)'); return; }
  const subj = await Trip.derive('subject-pass', 'ns|subj|00'), rater = await Trip.derive('rater-pass', 'ns|rater|00');
  const other = await Trip.derive('other-pass', 'ns|other|00'), wrong = await Trip.derive('wrong-pass', 'ns|subj|00');
  const kp = await Trip.newKeyPair(subj.key), kq = await Trip.newKeyPair(other.key);
  const body = { values: { 6: 37, 12: 4200 } };
  const box = await Trip.sealTo(kp.pub, body), mine = await Trip.seal(rater.key, body);
  const raw = JSON.stringify({ box, mine, pub: kp.pub, privBox: kp.privBox });
  ok(raw.indexOf('4200') < 0 && raw.indexOf('values') < 0, 'privacy: stored records must hold no plaintext');
  const priv = await Trip.openPrivate(subj.key, kp.privBox);
  ok(JSON.stringify(await Trip.openFrom(priv, box)) === JSON.stringify(body), 'privacy: subject decrypts his peer half');
  ok(JSON.stringify(await Trip.open(rater.key, mine)) === JSON.stringify(body), 'privacy: rater reopens his own draft');
  const refused = (p) => p.then(() => false, () => true);
  ok(await refused(Trip.openPrivate(wrong.key, kp.privBox)), 'privacy: wrong passcode must not unlock the private key');
  ok(await refused(Trip.openFrom(kq.priv, box)), 'privacy: another player\'s key must not open the peer half');
  ok(await refused(Trip.open(subj.key, mine)), 'privacy: subject must not open the rater\'s draft');
  console.log('ok  Break Trip encryption: peer half for the subject only, no plaintext in the store');
}
privacy().catch((e) => { failures++; console.error('FAIL privacy: ' + (e && e.message || e)); }).then(() => {
  console.log(failures ? '\n' + failures + ' of ' + checks + ' checks failed' : '\nall ' + checks + ' checks passed');
  process.exit(failures ? 1 : 0);
});
