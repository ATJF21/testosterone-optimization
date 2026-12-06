#!/usr/bin/env python3
"""Carry the R2024b run forward to the vocabulary axes without MATLAB.

Commit 0c11d00 replaced the slang axes with vocabulary axes:
  axis 27  Vocabulary usage      0-100 peer-rated, inverted U (mu27 = 25)
  axis 28  Vocabulary knowledge  % correct on a 15-word test (saturating)
and changed their population marginals and copula correlations. Everything
else in the model is unchanged. This script updates every committed output
that depends on axes 27-28, reusing the R2024b run (data/*.csv) wherever the
change does not reach:

  population     columns 27-28 re-drawn from the same copula normals, moved
                 to the new correlations with screen time (29) and the new
                 marginals; every other column is the R2024b sample.
  prior draws    mu27, sL27, sR27 rescaled draw by draw (same normal deviate).
  solvers        returned x transported along axis 27 (same position on the
                 bell); T recomputed; time and evaluation counts unchanged.
  Monte Carlo    each draw's optimum transported and re-polished with SQP.
  optimum        old x* transported and re-polished (SLSQP).
  Sobol, convex surrogate, near-optimal ranges, archetype shares, test
                 profiles: recomputed in full.

The canonical pipeline is still `make all` (MATLAB). Running it replaces
everything this script writes.

  python3 python/carry_forward.py        (numpy, scipy)
"""
import csv
import datetime as dt
import hashlib
import json
import time

import numpy as np
from scipy import stats
from scipy.optimize import minimize

import ttlib as t

ROOT = t.ROOT
DD = ROOT / 'data'
GD = ROOT / 'paper' / 'generated'
SEED = 20260521

A = t.load_axes()
Q = t.load_priors()
P = t.pstruct(Q)
I = t.load_interactions()
KEYS = [a['key'] for a in A]
OLDKEYS = KEYS[:26] + ['slanguse', 'slangknow'] + KEYS[28:]
QN = [q['name'] for q in Q]

# The R2024b specification of the two axes (commit 0c11d00^).
OLD = dict(mu27=1.0, sL27=0.8, sR27=3.0, b_mu27=0.3, popA27=1.5, popB27=6.0, hi27=20.0,
           rho2927=0.45, rho2928=0.40)


# Last commit holding the R2024b outputs (before the vocabulary change).
BASE = 'c09f9f4'


def git_show(path):
    import subprocess
    return subprocess.run(['git', '-C', str(ROOT), 'show', '%s:%s' % (BASE, path)], check=True,
                          capture_output=True, text=True).stdout


def read_csv(name):
    """R2024b output from commit BASE (never the working copy this script rewrites)."""
    rows = list(csv.reader(git_show('data/' + name).splitlines()))
    return rows[0], rows[1:]


def num(v):
    try:
        return float(v)
    except ValueError:
        return np.nan


def transport27(x, mo, slo, sro, mn, sln, srn):
    """Same position on the split-normal bell: (x - mu)/s preserved per side."""
    x = np.asarray(x, float)
    u = np.where(x < mo, (x - mo) / slo, (x - mo) / sro)
    return np.clip(np.where(u < 0, mn + u * sln, mn + u * srn), 0, 100)


def old_copula():
    R = np.eye(39)
    for a, b, r in t.load_copula_pairs():
        if (a, b) == (29, 27):
            r = OLD['rho2927']
        if (a, b) == (29, 28):
            r = OLD['rho2928']
        R[a - 1, b - 1] = R[b - 1, a - 1] = r
    L, V = np.linalg.eigh(R)
    R = V @ np.diag(np.maximum(L, 1e-6)) @ V.T
    s = np.sqrt(np.diag(R))
    return R / np.outer(s, s)


def main():
    t0 = time.time()
    R = {}
    lb, ub = t.bounds(A)
    fixed = np.array([1, P['pwin']])

    # ---------------------------------------------------------- population
    h, rows = read_csv('population.csv')
    X = np.array([[num(v) for v in r[:39]] for r in rows])
    a29 = A[28]
    U29 = stats.beta.cdf((X[:, 28] - a29['lo']) / (a29['hi'] - a29['lo']), a29['popA'], a29['popB'])
    Z29 = stats.norm.ppf(np.clip(U29, 1e-12, 1 - 1e-12))
    Ro, Rn = old_copula(), t.copula_corr()
    U27o = stats.beta.cdf(X[:, 26] / OLD['hi27'], OLD['popA27'], OLD['popB27'])
    U28o = stats.beta.cdf(X[:, 27] / 100, A[27]['popA'], A[27]['popB'])
    for col, U in ((27, U27o), (28, U28o)):
        Zo = stats.norm.ppf(np.clip(U, 1e-12, 1 - 1e-12))
        ro, rn = Ro[col - 1, 28], Rn[col - 1, 28]
        e = (Zo - ro * Z29) / np.sqrt(1 - ro ** 2)
        Zn = rn * Z29 + np.sqrt(1 - rn ** 2) * e
        a = A[col - 1]
        X[:, col - 1] = a['lo'] + (a['hi'] - a['lo']) * stats.beta.ppf(stats.norm.cdf(Zn), a['popA'], a['popB'])
    Tpop = t.model(X, P)
    xmed = np.median(X, 0)
    for j, a in enumerate(A):
        if a['type'] == 'continuous':
            xmed[j] = np.round(xmed[j] / a['step']) * a['step']
    xmed[13] = 0
    xmed[37] = stats.mode(X[:, 37], keepdims=False).mode
    xmed[38] = 1
    xdef = xmed.copy()
    xdef[30] = 90
    print('population: median T %.1f (R2024b 545.8)' % np.median(Tpop))

    # ---------------------------------------------------------- prior draws
    h, rows = read_csv('parameter_draws.csv')
    V = np.array([[float(v) for v in r] for r in rows])
    iM, iL, iR = QN.index('mu27'), QN.index('sL27'), QN.index('sR27')
    Vold27 = V[:, [iM, iL, iR]].copy()
    q = {k: Q[QN.index(k)] for k in ('mu27', 'sL27', 'sR27')}
    V[:, iM] = np.exp(np.log(q['mu27']['a']) + q['mu27']['b'] * np.log(Vold27[:, 0] / OLD['mu27']) / OLD['b_mu27'])
    V[:, iL] = Vold27[:, 1] * q['sL27']['a'] / OLD['sL27']
    V[:, iR] = Vold27[:, 2] * q['sR27']['a'] / OLD['sR27']

    # ---------------------------------------------------------- optimum
    h, rows = read_csv('solver_optima.csv')
    SX = np.array([[num(v) for v in r[:37]] for r in rows])
    snames = [r[37] for r in rows]
    SX[:, 26] = transport27(SX[:, 26], OLD['mu27'], OLD['sL27'], OLD['sR27'], P['mu27'], P['sL27'], P['sR27'])
    h, rows = read_csv('solver_results.csv')
    sres = {r[0]: r for r in rows}
    solvers = []
    for k, n in enumerate(snames):
        Tk = t.model(np.r_[SX[k], fixed][None, :], P)[0]
        r = sres[n]
        solvers.append(dict(name=n, x=SX[k], T=Tk, seconds=float(r[2]), evals=int(float(r[3])), exitflag=r[4]))
        print('  %-14s T = %.4f (R2024b %s)' % (n, Tk, r[1]))
    zs, Ts = t.polish(P, A, SX[0], fixed)
    zs[13] = SX[0][13]
    Ts = t.model(np.r_[zs, fixed][None, :], P)[0]
    _, g = t.negT_grad(zs, P, fixed, lb, ub)
    shadow = g[30]                                     # d(-T)/dx31 at the bound
    xs = np.r_[zs, 1, 1]
    xs[32] = np.nan
    print('optimum: T* = %.4f, x27 = %.2f, x28 = %.1f' % (Ts, zs[26], zs[27]))
    z0 = np.clip(xmed[:37], lb, ub)
    zl, Tl = t.polish(P, A, z0, fixed, maxiter=2000, tol=1e-10)
    print('local solve from median: T = %.1f (frugality %.0f%%)' % (Tl, zl[17]))

    # ---------------------------------------------------------- relaxation
    Z = np.clip(X[:, :37], lb, ub)
    Tz = t.model(np.hstack([Z, np.tile(fixed, (len(Z), 1))]), P)
    mu, sd = Z.mean(0), Z.std(0, ddof=1)
    sd[sd == 0] = 1
    U = (Z - mu) / sd
    d = U.shape[1]
    Ii, Jj = np.triu_indices(d)
    order = np.lexsort((Ii, Jj))            # MATLAB find(triu) is column-major
    Ii, Jj = Ii[order], Jj[order]
    F = np.hstack([np.ones((len(U), 1)), U, U[:, Ii] * U[:, Jj]])
    beta = np.linalg.lstsq(F, Tz, rcond=None)[0]
    R2 = 1 - np.sum((Tz - F @ beta) ** 2) / np.sum((Tz - Tz.mean()) ** 2)
    M = np.zeros((d, d))
    for k, (i, j) in enumerate(zip(Ii, Jj)):
        qk = beta[d + 1 + k]
        if i == j:
            M[i, i] = qk
        else:
            M[i, j] = M[j, i] = qk / 2
    L, Vv = np.linalg.eigh((M + M.T) / 2)
    npos = int(np.sum(L > 0))
    Mc = Vv @ np.diag(np.minimum(L, -1e-6)) @ Vv.T
    Mc = (Mc + Mc.T) / 2
    Fq = np.sum((U @ Mc) * U, 1)
    G = np.hstack([np.ones((len(U), 1)), U])
    b2 = np.linalg.lstsq(G, Tz - Fq, rcond=None)[0]
    R2c = 1 - np.sum((Tz - (G @ b2 + Fq)) ** 2) / np.sum((Tz - Tz.mean()) ** 2)
    c0, bb = b2[0], b2[1:]
    lbu, ubu = (lb - mu) / sd, (ub - mu) / sd
    tq = time.time()
    qp = minimize(lambda u: (-(bb @ u + u @ Mc @ u), -(bb + 2 * Mc @ u)), (lbu + ubu) / 2, jac=True,
                  method='L-BFGS-B', bounds=list(zip(lbu, ubu)), options=dict(maxiter=5000, ftol=1e-15, gtol=1e-10))
    qsec = time.time() - tq
    zr = qp.x * sd + mu
    relax = dict(x=zr, qmax=c0 - qp.fun, Ttrue=t.model(np.r_[zr, fixed][None, :], P)[0], R2=R2, R2c=R2c, npos=npos, seconds=qsec)
    relax['gap'] = Ts - relax['Ttrue']
    relax['gapPct'] = 100 * relax['gap'] / Ts
    print('relaxation: T = %.1f, gap %.1f' % (relax['Ttrue'], relax['gap']))

    # ---------------------------------------------------------- Sobol
    rng = np.random.default_rng(SEED + 3)
    Ns = 2 ** 14

    def indep(n):
        Uu = rng.random((n, 39))
        Xx = np.zeros((n, 39))
        for j, a in enumerate(A):
            if a['type'] == 'continuous':
                Xx[:, j] = a['lo'] + (a['hi'] - a['lo']) * stats.beta.ppf(Uu[:, j], a['popA'], a['popB'])
            elif a['type'] == 'binary':
                Xx[:, j] = Uu[:, j] > 0.94
            elif a['type'] == 'categorical':
                Xx[:, j] = np.digitize(Uu[:, j], np.cumsum(t.GENRE_P)[:-1]) + 1
            else:
                Xx[:, j] = Uu[:, j] > 0.5
        return Xx
    XA, XB = indep(Ns), indep(Ns)
    fA, fB = t.model(XA, P), t.model(XB, P)
    bi = rng.integers(0, Ns, (Ns, 500))
    sob = []
    for k in range(1, 36):
        cols = [a['col'] - 1 for a in A if a['axis'] == k]
        XAB = XA.copy()
        XAB[:, cols] = XB[:, cols]
        fAB = t.model(XAB, P)

        def s1(ix):   # Saltelli (2010) first-order estimator
            f0 = np.mean(np.r_[fA[ix], fB[ix]])   # centred to cut the estimator's variance
            return np.mean((fB[ix] - f0) * (fAB[ix] - fA[ix])) / np.var(np.r_[fA[ix], fB[ix]], ddof=1)

        def st(ix):
            return 0.5 * np.mean((fA[ix] - fAB[ix]) ** 2) / np.var(np.r_[fA[ix], fB[ix]], ddof=1)
        all_ = np.arange(Ns)
        b1 = np.array([s1(bi[:, b]) for b in range(500)])
        b2_ = np.array([st(bi[:, b]) for b in range(500)])
        sob.append(dict(axis=k, label=A[k - 1]['label'], S1=s1(all_), S1_lo=np.percentile(b1, 2.5), S1_hi=np.percentile(b1, 97.5),
                        ST=st(all_), ST_lo=np.percentile(b2_, 2.5), ST_hi=np.percentile(b2_, 97.5)))
    sobN = Ns * 37
    print('sobol: top %s' % max(sob, key=lambda s: s['ST'])['label'])

    # ---------------------------------------------------------- Monte Carlo
    h, rows = read_csv('optimum_distribution.csv')
    MX = np.array([[num(v) for v in r[:37]] for r in rows])
    mgen = np.array([int(float(r[37])) for r in rows])
    mT_old = np.array([float(r[38]) for r in rows])
    magree = np.array([float(r[39]) for r in rows])
    n = len(MX)
    MXn = MX.copy()
    mT = np.zeros(n)
    for dd in range(n):
        Pd = t.pstruct(Q, V[dd])
        fx = np.array([mgen[dd], Pd['pwin']])
        z = MX[dd].copy()
        z[26] = transport27(z[26], Vold27[dd, 0], Vold27[dd, 1], Vold27[dd, 2], Pd['mu27'], Pd['sL27'], Pd['sR27'])
        Tz0 = t.model(np.r_[z, fx][None, :], Pd)[0]
        zp, Tp = t.polish(Pd, A, z, fx, maxiter=1000, tol=1e-10)
        if Tp > Tz0:
            z, Tz0 = zp, Tp
        MXn[dd], mT[dd] = z, Tz0
    print('MC: max |dT| vs R2024b = %.2e ngE' % np.max(np.abs(mT - mT_old)))

    # ---------------------------------------------------------- archetypes, tests
    xsd = xs.copy()
    xsd[32] = 50
    H = []
    for k, a in enumerate(t.load_archetype_defs()):
        x = xdef.copy()
        for c, v in a['def_']:
            x[c - 1] = v
        if k == 0:
            x = xsd.copy()
        x[30] = max(x[30], 90)
        H.append(dict(name=a['name'], description=a['description'], def_=a['def_'], def__=a['def_'], x=x))
    for h_ in H:
        h_['def'] = h_['def_']
    near = t.nearopt(P, A, xsd, Ts, 1.0)
    tol = 1e-4 * (ub - lb)
    atb = (np.abs(zs - lb) <= tol) | (np.abs(zs - ub) <= tol)
    corner = [k + 1 for k in range(35) if atb[k] and k != 32]
    rng = np.random.default_rng(SEED + 4)
    idx = rng.permutation(len(X))[:1000]
    ka = np.array([t.nearest_archetype(X[i], H, A)[0] for i in idx])
    archDist = np.bincount(ka, minlength=len(H)) / 1000
    tests = []
    xo = H[3]['x'].copy()
    xo[37] = 6
    xo[38] = 0
    for name, x in (('Population median (axis 31 at 90)', xdef), ('Homo testosteronicus optimus', xsd),
                    ('Terminally Online (romantasy; side lost)', xo)):
        T_ = t.model(x[None, :], P)[0]
        k1, _, aw = t.nearest_archetype(x, H, A)
        tests.append(dict(name=name, x=x, T=T_, pct=100 * np.mean(Tpop < T_), gaps=t.gaps(x, xsd, P, A),
                          archetype=H[k1]['name'], aw=aw))
    print('tests: ' + '; '.join('%s %.1f (%.2f%%)' % (z['name'][:12], z['T'], z['pct']) for z in tests))

    R.update(X=X, Tpop=Tpop, xmed=xmed, xdef=xdef, V=V, solvers=solvers, zs=zs, Tstar=Ts, shadow=shadow, xstar=xs,
             xsd=xsd, local=dict(x=zl, T=Tl), relax=relax, sobol=sob, sobolN=sobN, mc=dict(x=MXn, T=mT, genre=mgen, agree=magree),
             H=H, near=near, corner=corner, archDist=archDist, tests=tests)
    np.savez_compressed(ROOT / 'python' / 'carry_forward_state.npz', X=X, Tpop=Tpop, xmed=xmed, xs=xs, V=V,
                        mcx=MXn, mcT=mT, zl=zl)
    export(R)
    print('done in %.0f s' % (time.time() - t0))


# ====================================================================== export
def fmt(v):
    if isinstance(v, (float, np.floating)):
        if np.isnan(v):
            return 'NaN'
        return repr(float(v)) if not float(v).is_integer() else str(int(v))
    return str(v)


def write_csv(name, header, rows):
    with open(DD / name, 'w', newline='') as f:
        w = csv.writer(f, lineterminator='\n')
        w.writerow(header)
        for r in rows:
            w.writerow([fmt(v) for v in r])


def jnum(v):
    if v is None:
        return None
    v = float(v)
    if np.isnan(v):
        return None
    return int(v) if v.is_integer() and abs(v) < 1e15 else v


def fmtint(n):
    return '{:,}'.format(int(round(n)))


def fmtfor(step):
    return '%.0f' if step >= 1 else '%.1f' if step >= 0.1 else '%.2f'


def alpha(k):
    L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    return L[k - 1] if k <= 26 else 'A' + L[k - 27]


def latexesc(s):
    import re
    s = re.sub(r'"([^"]*)"', r"``\1''", s)
    s = s.replace('\\', r'\textbackslash{}')
    for a, b in (('%', r'\%'), ('&', r'\&'), ('_', r'\_'), ('#', r'\#')):
        s = s.replace(a, b)
    return s


def trip_items(xdef):
    """Mirror of matlab/tt_trip.m (kept in step by tests/check_site.js)."""
    import re
    src = (t.ML / 'tt_trip.m').read_text()
    items = []

    def strs(s):
        return [m.replace("''", "'") for m in re.findall(r"'((?:[^']|'')*)'", s)]
    def cellarg(rest):
        i = rest.index("{'")
        j = rest.index("'}", i)
        return rest[i + 1:j + 1], rest[j + 2:]
    for ln in src.splitlines():
        s = ln.strip()
        if not s.startswith('it{end+1} = '):
            continue
        call = s[len('it{end+1} = '):].rstrip(';')
        kind, rest = call[0], call[call.index('(') + 1:-1]
        col = int(rest.split(',')[0])
        if kind == 'S':
            pr, after = cellarg(rest)
            ss = strs(after)
            hint, left, right, scale = ss[0], ss[1], ss[2], ss[3]
            skip = None
            m = re.search(r"sk\('((?:[^']|'')*)'\)", after)
            if m:
                skip = dict(label=m.group(1), value=None)
                hint, left, right, scale = ss[0], ss[1], ss[2], ss[3]
            items.append(dict(col=col, role='self', kind='slider', prompts=strs(pr), hint=hint, left=left, right=right,
                              scale=scale, skip=skip, quiz='', options=None))
        elif kind == 'C':
            pr, after = cellarg(rest)
            hint = strs(after)[0]
            if 'g(:)' in after:
                opts = [dict(label=g, value=i + 1) for i, g in enumerate(t.GENRES)]
            else:
                body = after[after.index('{') + 1:after.rindex('}')]
                opts = [dict(label=m.group(1), value=int(m.group(2))) for m in re.finditer(r"'([^']*)',\s*(\d+)", body)]
            items.append(dict(col=col, role='self', kind='choice', prompts=strs(pr), hint=hint, left='', right='',
                              scale='lin', skip=None, quiz='', options=opts))
        elif kind == 'Q':     # Qz
            ss = strs(rest)
            items.append(dict(col=col, role='self', kind='quiz', prompts=[''], hint=ss[1], left='', right='',
                              scale='lin', skip=None, quiz=ss[0], options=None))
        elif kind == 'P':
            pr, after = cellarg(rest)
            ss = strs(after)
            items.append(dict(col=col, role='peer', kind='slider', prompts=strs(pr), hint='', left=ss[0], right=ss[1],
                              scale=ss[2], skip=None, quiz='', options=None))
    for it in items:
        a = A[it['col'] - 1]
        it.update(axis=a['axis'], label=a['label'], unit=a['unit'], lo=jnum(a['lo']), hi=jnum(a['hi']), step=jnum(a['step']),
                  default=jnum(xdef[it['col'] - 1]))
        if it['skip']:
            it['skip']['value'] = jnum(xdef[it['col'] - 1])
    cols = sorted(i['col'] for i in items)
    assert cols == list(range(1, 40)), cols
    players = re.findall(r"'([A-Z][a-z]+ [A-Z][a-z]+)'", src[src.index('T.players'):])
    assert len(players) == 11, players
    return dict(items=items, selfCols=sorted(i['col'] for i in items if i['role'] == 'self'),
                peerCols=sorted(i['col'] for i in items if i['role'] == 'peer'), players=players)


def quiz_items(xdef):
    """Quiz from the previous model.json with the two vocabulary items replaced (tt_quiz.m)."""
    Mold = json.loads(git_show('docs/model.json'))
    out = []
    for z in Mold['quiz']:
        if z['id'] in ('slanguse', 'vocabuse'):
            z = dict(id='vocabuse', type='stops', cols=27, prompt='How fancy are the words you actually use day to day?',
                     hint='Usage, not knowledge. In Break Trip mode a friend answers this one for you.', options=[
                         dict(label='Plain', desc='Says "thing" for most nouns.', value=0),
                         dict(label='Everyday', desc='Owns a thesaurus. Has not opened it.', value=25),
                         dict(label='Articulate', desc='Has said "nuance" unironically this month.', value=50),
                         dict(label='Elevated', desc='Describes lunch as "adequate, if derivative".', value=75),
                         dict(label='Sesquipedalian', desc='Cannot order coffee in under four syllables.', value=100)],
                     follow=[], items=[])
        elif z['id'] in ('slangknow', 'vocabknow'):
            z = dict(id='vocabknow', type='vocab', cols=28, prompt='Define the following.',
                     hint='Fifteen words drawn at random from a larger pool. Score = percent correct.', options=[],
                     follow=[], items=t.load_vocab())
        elif z['id'] == 'gpa':
            z = dict(z)
            z['options'] = dict(z['options'], value=jnum(xdef[25]))
        elif z['id'] == 'penis':
            z = dict(z)
            z['options'] = [dict(o, value=jnum(xdef[1])) if o['label'] == 'Prefer not to say' else o for o in z['options']]
        out.append(z)
    return out


def export(R):
    X, Tpop, V = R['X'], R['Tpop'], R['V']
    S, mc, tp, sob, H = R['solvers'], R['mc'], R['tests'], R['sobol'], R['H']
    xs, Ts = R['xstar'], R['Tstar']

    # ------------------------------------------------------------ CSVs
    write_csv('axes.csv', ['col', 'axis', 'key', 'label', 'unit', 'lo', 'hi', 'type', 'popA', 'popB'],
              [[a['col'], a['axis'], a['key'], a['label'], a['unit'], a['lo'], a['hi'], a['type'], a['popA'], a['popB']] for a in A])
    write_csv('priors.csv', ['name', 'axis', 'dist', 'a', 'b', 'nominal', 'role', 'source'],
              [[q['name'], q['axis'], q['dist'], q['a'], q['b'], q['nominal'], q['role'], q['source']] for q in Q])
    write_csv('interactions.csv', ['id', 'colA', 'colB', 'gamma', 'sign', 'required', 'name', 'rationale'],
              [[i['id'], i['colA'], i['colB'], i['gamma'], i['sign'], int(i['required']), i['name'], i['rationale']] for i in I])
    write_csv('parameter_draws.csv', QN, V.tolist())
    write_csv('population.csv', KEYS + ['T'], np.hstack([X, Tpop[:, None]]).tolist())
    write_csv('optimum_distribution.csv', KEYS[:37] + ['genre', 'T', 'start_agreement'],
              [list(mc['x'][i]) + [mc['genre'][i], mc['T'][i], mc['agree'][i]] for i in range(len(mc['T']))])
    write_csv('sensitivity_sobol.csv', ['axis', 'label', 'S1', 'S1_lo', 'S1_hi', 'ST', 'ST_lo', 'ST_hi'],
              [[s[k] for k in ('axis', 'label', 'S1', 'S1_lo', 'S1_hi', 'ST', 'ST_lo', 'ST_hi')] for s in sob])
    Rc = t.copula_corr()
    write_csv('copula_correlation.csv', ['Row'] + KEYS, [[KEYS[i]] + list(Rc[i]) for i in range(39)])
    write_csv('solver_results.csv', ['solver', 'T', 'seconds', 'evaluations', 'exitflag'],
              [[s['name'], s['T'], s['seconds'], s['evals'], s['exitflag']] for s in S] +
              [['ConvexSurrogate', R['relax']['Ttrue'], R['relax']['seconds'], np.nan, np.nan]])
    write_csv('solver_optima.csv', KEYS[:37] + ['solver'], [list(s['x']) + [s['name']] for s in S])
    write_csv('test_profiles.csv', ['profile', 'T', 'percentile', 'archetype'],
              [[z['name'], z['T'], z['pct'], z['archetype']] for z in tp])
    write_csv('archetype_distribution.csv', ['archetype', 'percent_of_1000'], [[h['name'], 100 * s] for h, s in zip(H, R['archDist'])])
    write_csv('near_optimal_ranges.csv', ['axis', 'label', 'optimum', 'within_1ngE_lo', 'within_1ngE_hi'],
              [[k, A[k - 1]['label'], xs[k - 1], R['near'][k - 1, 0], R['near'][k - 1, 1]] for k in range(1, 36)])

    # ------------------------------------------------------------ JSON
    phash = hashlib.sha256(json.dumps(P, separators=(',', ':')).encode()).hexdigest()[:12]
    Mold = json.loads(git_show('docs/model.json'))
    J = {}
    J['meta'] = dict(title='Global optimization of the male testosterone landscape', units='ngE (nanogram-per-decilitre equivalents)',
                     seed=SEED, generated=dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
                     matlab=Mold['meta'].get('matlab', '') + '; axes 27-28 carried forward by python/carry_forward.py')
    ax = []
    for j, a in enumerate(A):
        o = dict(col=a['col'], axis=a['axis'], key=a['key'], label=a['label'], unit=a['unit'], lo=jnum(a['lo']), hi=jnum(a['hi']),
                 step=jnum(a['step']), type=a['type'], median=jnum(R['xmed'][j]), default=jnum(R['xdef'][j]),
                 optimum=jnum(xs[j]) if j < 37 else [])
        ax.append(o)
    ax[32]['optimum'] = []
    ax[37]['optimum'] = 1
    J['axes'] = ax
    J['genres'] = t.GENRES
    J['params'] = {k: jnum(v) for k, v in P.items()}
    J['interactions'] = [dict(i) for i in I]
    xo = [jnum(v) for v in xs]
    xo[32] = []
    J['optimum'] = dict(x=xo, T=Ts, genre=1, shadowPriceWife=R['shadow'])
    Tsrt = np.sort(Tpop)
    J['population'] = dict(N=len(Tsrt), sortedT=Tsrt.tolist(), median=float(np.median(Tsrt)))
    J['archetypes'] = [dict(name=h['name'], description=h['description'], x=[jnum(v) for v in h['x']],
                            T=float(t.model(h['x'][None, :], P)[0]), **{'def': [[c, jnum(v)] for c, v in h['def']]},
                            share=float(s)) for h, s in zip(H, R['archDist'])]
    J['archetypeMatch'] = dict(tau=0.15, theta=0.26)
    J['quiz'] = quiz_items(R['xdef'])
    J['trip'] = trip_items(R['xdef'])
    J['nearOptimal'] = [dict(axis=k, lo=jnum(R['near'][k - 1, 0]), hi=jnum(R['near'][k - 1, 1])) for k in range(1, 36)]
    J['meta']['paramHash'] = phash
    J['meta']['cornerAxes'] = R['corner']
    qmc = np.percentile(mc['T'], [5, 95])
    J['summary'] = dict(Tstar=Ts, Tmedian=float(np.median(Tpop)), ratio=Ts / np.median(Tpop), medianManT=tp[0]['T'],
                        medianManPct=tp[0]['pct'], wifeCost10=10 * R['shadow'], surrogateT=R['relax']['Ttrue'],
                        surrogateGap=R['relax']['gap'], mcLo=qmc[0], mcHi=qmc[1], nCorner=len(R['corner']),
                        nParams=len(Q), nInteractions=len(I))
    J['tests'] = [dict(name=z['name'], x=[jnum(v) for v in z['x']], T=z['T'], percentile=z['pct'], archetype=z['archetype'],
                       archetypeWeights=z['aw'].tolist(), gaps=[jnum(v) for v in z['gaps']]) for z in tp]

    def clean(o):
        if isinstance(o, dict):
            return {k: clean(v) for k, v in o.items()}
        if isinstance(o, (list, tuple)):
            return [clean(v) for v in o]
        if isinstance(o, (np.floating, float)):
            return jnum(o)
        if isinstance(o, np.integer):
            return int(o)
        if isinstance(o, np.bool_):
            return bool(o)
        return o
    (ROOT / 'docs' / 'model.json').write_text(json.dumps(clean(J), indent=2, ensure_ascii=False))

    # ------------------------------------------------------------ LaTeX
    lines = []
    m = lambda name, val: lines.append('\\newcommand{\\%s}{%s}' % (name, val))
    Vv = t.load_vocab()
    m('NvocabPool', '%d' % len(Vv['pool']))
    m('NvocabItems', '%d' % Vv['n'])
    m('NtripSelf', '%d' % len(J['trip']['selfCols']))
    m('NtripPeer', '%d' % len(J['trip']['peerCols']))
    m('NtripPlayers', '%d' % len(J['trip']['players']))
    m('Tstar', '%.1f' % Ts)
    m('Tmed', '%.1f' % np.median(Tpop))
    m('Tpfive', '%.1f' % np.percentile(Tpop, 5))
    m('Tpninetyfive', '%.1f' % np.percentile(Tpop, 95))
    m('Tpopmax', '%.1f' % Tpop.max())
    m('Tratio', '%.2f' % (Ts / np.median(Tpop)))
    m('Tz', '%.1f' % ((Ts - Tpop.mean()) / Tpop.std(ddof=1)))
    m('NpopAbove', '%d' % np.sum(Tpop >= Ts))
    m('ShadowWife', '%.3f' % R['shadow'])
    m('ShadowWifeTen', '%.2f' % (10 * R['shadow']))
    rx = R['relax']
    m('RelaxT', '%.1f' % rx['Ttrue'])
    m('RelaxQ', '%.1f' % rx['qmax'])
    m('RelaxGap', '%.1f' % rx['gap'])
    m('RelaxGapPct', '%.1f' % rx['gapPct'])
    m('RelaxRsq', '%.3f' % rx['R2'])
    m('RelaxRsqC', '%.3f' % rx['R2c'])
    m('RelaxNpos', '%d' % rx['npos'])
    for nm, s in zip(['GS', 'MS', 'GA', 'PSO', 'SO'], S):
        m('T' + nm, '%.1f' % s['T'])
        m('Sec' + nm, '%.1f' % s['seconds'])
        m('Ev' + nm, fmtint(s['evals']))
        m('Gap' + nm, '%.1f' % (Ts - s['T']))
        m('Xstance' + nm, '%.1f' % s['x'][32])
    q3 = np.percentile(mc['T'], [5, 50, 95])
    nmc = len(mc['T'])
    m('MCn', fmtint(nmc))
    m('MCTlo', '%.1f' % q3[0]); m('MCTmed', '%.1f' % q3[1]); m('MCThi', '%.1f' % q3[2])
    old = {}
    for ln in git_show('paper/generated/results.tex').splitlines():
        if ln.startswith('\\newcommand'):
            k = ln[len('\\newcommand{\\'):ln.index('}')]
            old[k] = ln[ln.index('}{') + 2:-1]
    m('MCsec', old['MCsec'])
    x33 = mc['x'][:, 32]
    m('MCstanceLow', '%.1f' % (100 * np.mean(x33 < 5)))
    m('MCstanceHigh', '%.1f' % (100 * np.mean(x33 > 95)))
    m('MCstanceMid', '%.1f' % (100 * np.mean((x33 >= 5) & (x33 <= 95))))
    m('MCstanceSD', '%.1f' % np.std(x33, ddof=1))
    m('MCwthreeSD', '%.1f' % np.std(V[:nmc, QN.index('w33')], ddof=1))
    m('MChorses', '%.1f' % (100 * np.mean(mc['x'][:, 13] > 0.5)))
    m('MCspike', '%.1f' % (100 * np.mean(np.abs(mc['x'][:, 34] - V[:nmc, QN.index('mu35')]) < 3)))
    m('MCwife', '%.1f' % (100 * np.mean(np.abs(mc['x'][:, 30] - 90) < 1e-3)))
    m('MCagree', '%.1f' % (100 * np.mean(mc['agree'])))
    m('MCfrugHigh', '%.1f' % (100 * np.mean(mc['x'][:, 17] > 40)))
    m('LocalT', '%.1f' % R['local']['T'])
    m('LocalGap', '%.1f' % (Ts - R['local']['T']))
    m('LocalFrug', '%.0f' % R['local']['x'][17])
    m('MCTmean', '%.1f' % np.mean(mc['T']))
    m('Nparams', '%d' % len(Q))
    m('Ninteractions', '%d' % len(I))
    so = sorted(sob, key=lambda s: -s['ST'])
    for r in range(5):
        c = 'ABCDE'[r]
        m('SobolAxis' + c, so[r]['label'])
        m('SobolST' + c, '%.3f' % so[r]['ST'])
        m('SobolSone' + c, '%.3f' % so[r]['S1'])
    m('SobolSumSone', '%.3f' % sum(s['S1'] for s in sob))
    m('SobolStance', '%.3f' % sob[32]['ST'])
    m('SobolN', fmtint(R['sobolN']))
    for k in range(1, 38):
        if k == 33:
            continue
        m('X' + alpha(k), fmtfor(A[k - 1]['step']) % xs[k - 1])
    m('Gooner', '%.1f' % (-P['w35']))
    m('Ncorner', '%d' % len(R['corner']))
    m('WifeCostPct', '%.2f' % (100 * 10 * R['shadow'] / Ts))
    m('MCwidth', '%.0f' % np.diff(np.percentile(mc['T'], [5, 95]))[0])
    m('Narch', '%d' % len(H))
    m('ArchMax', '%.1f' % (100 * R['archDist'].max()))
    m('ArchMin', '%.1f' % (100 * R['archDist'].min()))
    m('ArchMaxName', H[int(np.argmax(R['archDist']))]['name'])
    nr = R['near']
    m('NearPenisLo', '%.1f' % nr[1, 0]); m('NearPenisHi', '%.1f' % nr[1, 1])
    m('NearFictionLo', '%.0f' % nr[22, 0]); m('NearFictionHi', '%.0f' % nr[22, 1])
    m('NearChainLo', '%.1f' % nr[18, 0]); m('NearChainHi', '%.1f' % nr[18, 1])
    m('NearVocabLo', '%.0f' % nr[26, 0]); m('NearVocabHi', '%.0f' % nr[26, 1])
    m('ParamHash', phash)
    for k, z in enumerate(tp, 1):
        m('TestT' + alpha(k), '%.1f' % z['T'])
        m('TestPct' + alpha(k), '%.2f' % z['pct'])
    (GD / 'results.tex').write_text('\n'.join(lines) + '\n')

    with open(GD / 'solver_table.tex', 'w') as f:
        f.write('\\begin{tabular}{lrrrr}\n\\toprule\nMethod & $T(x^*)$ (ngE) & Gap & Evaluations & Time (s)\\\\\n\\midrule\n')
        for s in S:
            f.write('%s & %.1f & %.1f & %s & %.1f\\\\\n' % (s['name'], s['T'], Ts - s['T'], fmtint(s['evals']), s['seconds']))
        f.write('Convex surrogate (QP) & %.1f & %.1f & -- & %.2f\\\\\n' % (rx['Ttrue'], rx['gap'], rx['seconds']))
        f.write('\\bottomrule\n\\end{tabular}\n')

    def g(v):
        return ('%g' % v)
    with open(GD / 'prior_table.tex', 'w') as f:
        for q in Q:
            d = {'Normal': '$\\mathcal{N}(%s,\\,%s)$', 'LogNormal': '$\\log\\mathcal{N}(\\ln %s,\\,%s)$',
                 'Beta': '$\\mathrm{Beta}(%s,\\,%s)$'}[q['dist']] % (g(q['a']), g(q['b']))
            axs = '%d' % q['axis'] if q['axis'] > 0 else '--' if q['axis'] == 0 else 'I%d' % -q['axis']
            src = q['source']
            src = 'EEP' if src == 'expert-elicited' else '\\cite{%s}' % src.replace(' (retracted)', '')
            f.write('%s & \\texttt{%s} & %s & %s & %s\\\\\n' % (axs, q['name'], latexesc(q['role']), d, src))

    def ital(s):
        return '\\textit{%s}' % s if s.startswith('Homo testosteronicus optimus') else s
    with open(GD / 'test_table.tex', 'w') as f:
        f.write('\\begin{tabular}{lrrl}\n\\toprule\nProfile & $T$ (ngE) & Percentile & Nearest archetype\\\\\n\\midrule\n')
        for z in tp:
            f.write('%s & %.1f & %.2f & %s\\\\\n' % (ital(latexesc(z['name'])), z['T'], z['pct'], ital(latexesc(z['archetype']))))
        f.write('\\bottomrule\n\\end{tabular}\n')

    with open(GD / 'optimum_table.tex', 'w') as f:
        for k in range(1, 36):
            a = A[k - 1]
            v = 'unresolved' if k == 33 else 'yes' if k == 14 else fmtfor(a['step']) % xs[k - 1]
            extra = '; pitch %.0f Hz' % xs[35] if k == 11 else '; win rate %.0f\\%%' % xs[36] if k == 21 else '; war/history' if k == 23 else ''
            if k == 33:
                ns = '--'
            elif k == 14:
                ns = 'yes only'
            else:
                fm = fmtfor(a['step'])
                ns = (fm + '--' + fm) % (nr[k - 1, 0], nr[k - 1, 1])
            f.write('%d & %s & %s%s & %s & %s\\\\\n' % (k, latexesc(a['label']), v, extra, ns, latexesc(a['unit'])))

    spec = [(1, 'Head circumference', '%.1f cm'), (2, 'Penis size', '%.1f cm'), (6, 'Nonchalance', '%.0f / 100'),
            (7, 'Chud--Chad', '%.0f / 100'), (36, 'Voice pitch', '%.0f Hz'), (12, 'Words per day', '%.0f'),
            (13, 'Emotional disclosures', '%.0f per month'), (14, 'Rides horses', 'yes'), (15, 'Grilling', '%.0f per week'),
            (17, 'Driving speed', '+%.0f mph'), (18, 'Savings rate', '%.0f\\%%'), (19, 'Chain', '%.1f mm, no other jewellery'),
            (21, 'Toilet chess', '%.0f Elo, 100\\%% wins'), (26, 'GPA', '%.2f'), (35, 'Gooner--retention', '%.0f (day 7)'),
            (31, 'Treats wife well', '%.0f (constraint)')]
    with open(GD / 'spec_table.tex', 'w') as f:
        for c, lab, fm in spec:
            f.write('%s & %s\\\\\n' % (lab, fm % xs[c - 1] if '%' in fm.replace('\\%', '') else fm.replace('\\%%', '\\%')))

    # quiz table + mapping
    rows = []
    with open(GD / 'quiz_table.tex', 'w') as f:
        for z in J['quiz']:
            c = z['cols'][0] if isinstance(z['cols'], list) else z['cols']
            a = A[c - 1]
            axn = '%d' % a['axis'] + ('b' if c > 35 else '')
            ty = z['type']
            if ty in ('choice', 'stops', 'stance', 'chess'):
                opts = '; '.join('%s $\\to$ %s' % (latexesc(o['label']), g(o['value'])) for o in z['options'])
                for o in z['options']:
                    rows.append([z['id'], a['axis'], c, z['prompt'], o['label'], o['value'], a['unit']])
                if ty == 'chess':
                    opts += '. Win rate (21b): ' + '; '.join('%s $\\to$ %g\\%%' % (latexesc(o['label']), o['value']) for o in z['follow']['options'])
                    for o in z['follow']['options']:
                        rows.append([z['id'] + '_winrate', 21, 37, z['follow']['prompt'], o['label'], o['value'], A[36]['unit']])
                if ty == 'stance':
                    opts += '. Never scored.'
            elif ty == 'mcq':
                opts = 'Five multiple-choice items; value $= 20\\times$ correct'
                for n in range(6):
                    rows.append([z['id'], a['axis'], c, z['prompt'], '%d correct' % n, 20 * n, a['unit']])
            elif ty == 'vocab':
                it = z['items']
                opts = '%d words drawn from a pool of %d, four definitions each; value $= \\mathrm{round}(100\\times$ correct$/%d)$' % (it['n'], len(it['pool']), it['n'])
                for n in range(it['n'] + 1):
                    rows.append([z['id'], a['axis'], c, z['prompt'], '%d correct' % n, int(np.floor(100 * n / it['n'] + 0.5)), a['unit']])
            elif ty == 'number':
                opts = 'Entered value, clamped to [0, 4]; %s $\\to$ %.2f' % (z['options']['label'], z['options']['value'])
                rows.append([z['id'], a['axis'], c, z['prompt'], 'entered value', np.nan, a['unit']])
                rows.append([z['id'], a['axis'], c, z['prompt'], z['options']['label'], z['options']['value'], a['unit']])
            f.write('%s & %s & %s\\\\\n' % (axn, latexesc(z['prompt']), opts))
    write_csv('quiz_mapping.csv', ['question', 'axis', 'column', 'prompt', 'option', 'value', 'unit'], rows)

    TI = J['trip']['items']
    trows = []
    with open(GD / 'trip_table.tex', 'w') as f:
        for role in ('self', 'peer'):
            sel = sorted([x for x in TI if x['role'] == role], key=lambda x: x['axis'] + (x['col'] > 35) / 2)
            for x in sel:
                axn = '%d' % x['axis'] + ('b' if x['col'] > 35 else '')
                if x['kind'] == 'quiz':
                    how = 'tested' if x['col'] in (25, 28) else 'assessment item'
                elif x['role'] == 'peer':
                    how = 'slider, %s $\\leftrightarrow$ %s' % (latexesc(x['left']), latexesc(x['right']))
                elif x['kind'] == 'choice':
                    how = 'choice'
                else:
                    how = 'slider, %s--%s' % (g(x['lo']), g(x['hi']))
                f.write('%s & %s & %s & %s\\\\\n' % (axn, latexesc(x['label']), role, how))
                pr = x['prompts'][0] or '(assessment item %s)' % x['quiz']
                trows.append([x['col'], x['axis'], x['label'], x['role'], x['kind'], pr, x['unit'], x['lo'], x['hi']])
    write_csv('trip_protocol.csv', ['column', 'axis', 'label', 'role', 'kind', 'prompt', 'unit', 'lo', 'hi'], trows)


if __name__ == '__main__':
    main()
