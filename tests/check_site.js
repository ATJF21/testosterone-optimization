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
  atob: (s) => Buffer.from(s, 'base64').toString('binary'), Uint8Array };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(read('docs/js/model.js'), sandbox);
vm.runInContext(read('docs/js/codec.js'), sandbox);
const TT = sandbox.TTModel, Codec = sandbox.TTCodec;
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

console.log(failures ? '\n' + failures + ' of ' + checks + ' checks failed' : '\nall ' + checks + ' checks passed');
process.exit(failures ? 1 : 0);
