"""Python mirror of the MATLAB model and metadata (matlab/tt_*.m).

Used by python/carry_forward.py to carry the R2024b run forward to the
vocabulary reparameterisation of axes 27-28 on machines without MATLAB.
Tables are parsed directly from the MATLAB sources so there is one source
of truth for axes, priors, interactions, copula pairs and archetypes.
"""
import re
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ML = ROOT / 'matlab'


# ------------------------------------------------------------------ parsing
def _cell_block(src, start_pat):
    """Return the lines of the first MATLAB cell literal after start_pat."""
    i = src.index(start_pat)
    j = src.index('{', i) + 1
    depth, k = 1, j
    while depth:
        c = src[k]
        if c == '{':
            depth += 1
        elif c == '}':
            depth -= 1
        elif c == "'":  # skip MATLAB string ('' is an escaped quote)
            k += 1
            while True:
                if src[k] == "'" and src[k + 1] == "'":
                    k += 2
                    continue
                if src[k] == "'":
                    break
                k += 1
        k += 1
    return src[j:k - 1]


_tok = re.compile(r"'((?:[^']|'')*)'|(-?\d+\.?\d*(?:e-?\d+)?)|(true|false)")


def _row_tokens(line):
    line = line.split('%')[0] if not re.search(r"'[^']*%[^']*'", line) else line
    out = []
    for m in _tok.finditer(line):
        if m.group(1) is not None:
            out.append(m.group(1).replace("''", "'"))
        elif m.group(2) is not None:
            v = float(m.group(2))
            out.append(int(v) if v.is_integer() and '.' not in m.group(2) else v)
        else:
            out.append(m.group(3) == 'true')
    return out


def _rows(block):
    rows = []
    for ln in block.splitlines():
        s = ln.strip()
        if not s or s.startswith('%'):
            continue
        rows.append(_row_tokens(s))
    return rows


def load_axes():
    src = (ML / 'tt_axes.m').read_text()
    keys = ['col', 'axis', 'key', 'label', 'unit', 'lo', 'hi', 'step', 'type', 'popA', 'popB']
    A = [dict(zip(keys, r)) for r in _rows(_cell_block(src, 'raw = {'))]
    assert len(A) == 39
    for a in A:
        for k in ('lo', 'hi', 'step', 'popA', 'popB'):
            a[k] = float(a[k])
    return A


def load_priors():
    src = (ML / 'tt_priors.m').read_text()
    Q = []
    for r in _rows(_cell_block(src, 'r = {')):
        name, axis, dist, a, b, role = r[:6]
        source = r[6] if len(r) > 6 else 'expert-elicited'   # unquoted E
        Q.append(dict(name=name, axis=int(axis), dist=dist, a=float(a), b=float(b), role=role, source=source))
    for q in Q:
        q['nominal'] = q['a'] / (q['a'] + q['b']) if q['dist'] == 'Beta' else q['a']
    assert len(Q) == 113, len(Q)
    return Q


def load_interactions():
    src = (ML / 'tt_interactions.m').read_text()
    keys = ['id', 'colA', 'colB', 'gamma', 'sign', 'required', 'name', 'rationale']
    out = []
    for r in _rows(_cell_block(src, 'r = {')):
        d = dict(zip(keys, r))
        d['sign'] = int(d['sign'])
        out.append(d)
    return out


def load_copula_pairs():
    src = (ML / 'tt_copula_corr.m').read_text()
    blk = src[src.index('pairs = ['):src.index('];', src.index('pairs = ['))]
    pairs = []
    for ln in blk.splitlines()[1:]:
        s = ln.split('%')[0].split()
        if len(s) == 3:
            pairs.append((int(s[0]), int(s[1]), float(s[2])))
    return pairs


def copula_corr(d=39):
    R = np.eye(d)
    for a, b, r in load_copula_pairs():
        R[a - 1, b - 1] = R[b - 1, a - 1] = r
    L, V = np.linalg.eigh((R + R.T) / 2)
    L = np.maximum(L, 1e-6)
    R = V @ np.diag(L) @ V.T
    s = np.sqrt(np.diag(R))
    R = R / np.outer(s, s)
    R = (R + R.T) / 2
    np.fill_diagonal(R, 1)
    return R


def load_archetype_defs():
    src = (ML / 'tt_archetypes.m').read_text()
    blk = _cell_block(src, 'def = {')
    out = []
    pat = re.compile(r"'((?:[^']|'')*)',\s*\.\.\.\s*'((?:[^']|'')*)',\s*\.\.\.\s*\[([^\]]*)\]", re.S)
    for m in pat.finditer(blk):
        nums = [float(v) for v in re.findall(r'-?\d+\.?\d*', m.group(3))]
        d = [[int(nums[i]), nums[i + 1]] for i in range(0, len(nums), 2)]
        out.append(dict(name=m.group(1).replace("''", "'"), description=m.group(2).replace("''", "'"), def_=d))
    assert len(out) == 18, len(out)
    return out


def load_vocab():
    src = (ML / 'tt_vocab.m').read_text()
    blk = _cell_block(src, 'r = {')
    pool = []
    for ln in blk.splitlines():
        s = ln.strip()
        if not s or s.startswith('%'):
            continue
        t = [m.group(1).replace("''", "'") for m in re.finditer(r"'((?:[^']|'')*)'", s)]
        pool.append(dict(word=t[0], choices=t[1:5]))
    n = int(re.search(r"'n',\s*(\d+)", src).group(1))
    return dict(pool=pool, n=n)


GENRES = ['War/history', 'Literary', 'Science fiction', 'Fantasy', 'Self-help', 'Romantasy']
GENRE_P = [0.15, 0.15, 0.20, 0.20, 0.15, 0.15]


# ------------------------------------------------------------------ model
def pstruct(Q, v=None):
    if v is None:
        v = [q['nominal'] for q in Q]
    return {q['name']: float(x) for q, x in zip(Q, v)}


def _sb(x, mu, sl, sr):
    s = np.where(x < mu, sl, sr)
    return np.exp(-0.5 * ((x - mu) / s) ** 2)


def _sg(x, x0, k):
    return 1.0 / (1.0 + np.exp(-(x - x0) / k))


def model(X, P, parts=False):
    """T for each row of X (N x 39). Mirrors matlab/tt_model.m."""
    X = np.atleast_2d(np.asarray(X, float))
    x = lambda j: X[:, j - 1]
    N = X.shape[0]
    C = np.zeros((N, 35))
    C[:, 0] = P['w1'] * _sb(x(1), P['mu1'], P['sL1'], P['sR1'])
    C[:, 1] = P['w2'] * _sg(x(2), P['x02'], P['k2'])
    C[:, 2] = P['w3'] * x(3) / 100
    C[:, 3] = -P['w4'] * x(4) / 100
    C[:, 4] = P['w5'] * _sb(x(5), P['mu5'], P['sL5'], P['sR5'])
    C[:, 5] = P['w6'] * _sb(x(6), P['mu6'], P['sL6'], P['sR6'])
    C[:, 6] = P['w7'] * x(7) / 100
    C[:, 7] = P['w8'] * _sb(x(8), P['mu8'], P['s8'], P['s8'])
    C[:, 8] = P['w9'] * (0.2 + 0.8 * x(9) / 100 - P['c9'] * (1 - _sg(x(9), P['xc9'], P['k9'])))
    C[:, 9] = P['w10'] * (_sb(x(10), P['mu10'], P['s10'], P['s10']) - P['p10'] * _sg(x(10), 92, 2))
    C[:, 10] = -P['w11'] * x(11) / 100 + P['wp11'] * (180 - x(36)) / 95
    C[:, 11] = P['w12'] * _sb(np.log10(x(12)), np.log10(P['mu12']), P['sL12'], P['sR12'])
    C[:, 12] = P['w13'] * _sb(x(13), P['mu13'], P['sL13'], P['sR13'])
    C[:, 13] = P['w14'] * _sg(x(14), 0.5, 0.02)
    C[:, 14] = P['w15'] * x(15) / 7
    C[:, 15] = P['w16'] * x(16) / 21
    C[:, 16] = P['w17'] * _sb(x(17), P['mu17'], P['s17'], P['s17'])
    C[:, 17] = P['w18'] * ((x(18) / 80 - P['m18']) / (1 - P['m18'])) ** 2
    C[:, 18] = P['w19'] * _sb(x(19), P['mu19'], P['s19'], P['s19'])
    C[:, 19] = P['w20'] * np.exp(-np.maximum(x(20) - 0.25, 0) / P['l20'])
    C[:, 20] = P['w21'] * ((x(37) - P['wr21']) / 50) * ((x(21) - 400) / 2400)
    C[:, 21] = P['w22'] * x(22) / 30
    gen = np.array([P['gen%d' % i] for i in range(1, 7)])
    gi = np.clip(np.round(x(38)), 1, 6).astype(int) - 1
    C[:, 22] = P['w23'] * gen[gi] * _sg(x(23), 2, 0.5)
    C[:, 23] = P['w24'] * (_sb(x(24), P['mu24'], P['s24'], P['s24']) - P['q24'] * np.maximum(x(24) - 3, 0))
    C[:, 24] = P['w25'] * x(25) / 100
    C[:, 25] = P['w26'] * (_sb(x(26), P['mu26'], P['sL26'], P['sR26']) - P['f26'] * (1 - _sg(x(26), 2.5, 0.12)))
    C[:, 26] = P['w27'] * _sb(x(27), P['mu27'], P['sL27'], P['sR27'])
    C[:, 27] = P['w28'] * (1 - np.exp(-x(28) / P['l28']))
    C[:, 28] = -P['w29'] * (0.4 * x(29) / 16 + _sg(x(29), P['xc29'], P['k29']))
    C[:, 29] = P['w30'] * _sb(x(30), P['mu30'], P['sL30'], P['sR30'])
    C[:, 30] = -P['w31'] * x(31) / 100
    C[:, 31] = P['w32'] * (x(32) / 40) * (x(39) * P['pos32'] - (1 - x(39)) * P['neg32'])
    C[:, 32] = P['w33'] * (x(33) - 50) / 50
    C[:, 33] = P['w34'] * (1 - np.exp(-x(34) / P['l34'])) / (1 - np.exp(-100 / P['l34']))
    C[:, 34] = P['w35'] * (-1 + 1.6 * (1 - np.exp(-x(35) / P['l35'])) / (1 - np.exp(-100 / P['l35']))
                           + P['a35'] * np.exp(-0.5 * ((x(35) - P['mu35']) / P['s35']) ** 2))
    G = np.zeros((N, 11))
    G[:, 0] = -P['g1'] * (x(3) / 100) * _sg(x(4), P['xs1'], P['ks1'])
    G[:, 1] = P['g2'] * (x(19) / 10) * ((x(6) - 50) / 50)
    G[:, 2] = -P['g3'] * (x(29) / 16) * (x(27) / 100)
    G[:, 3] = P['g4'] * (1 - x(11) / 100) * ((180 - x(36)) / 95)
    G[:, 4] = P['g5'] * (x(15) / 7) * (x(16) / 21)
    G[:, 5] = -P['g6'] * np.maximum(x(19) / 5 + x(20) / 3 - P['b6'], 0) ** 2
    G[:, 6] = P['g7'] * (x(7) / 100) * np.exp(-0.5 * ((x(5) - 2) / 1.5) ** 2)
    G[:, 7] = -P['g8'] * (np.log10(x(12) / 1000) / np.log10(30)) * (x(13) / 20)
    G[:, 8] = -P['g9'] * (np.maximum(x(17), 0) / 30) * (1 - x(9) / 100)
    G[:, 9] = -P['g10'] * (x(24) / 10) * (x(29) / 16)
    G[:, 10] = P['g11'] * _sg(x(14), 0.5, 0.02) * (x(15) / 7)
    T = P['T0'] + C.sum(1) + G.sum(1)
    return (T, C, G) if parts else T


def bounds(A):
    lb = np.array([a['lo'] for a in A[:37]])
    ub = np.array([a['hi'] for a in A[:37]])
    lb[30] = 90
    return lb, ub


def negT_grad(z, P, fixed, lb, ub):
    """-T and its central-difference gradient (as matlab/tt_negT.m)."""
    d = 37
    h = 1e-6 * np.maximum(1, ub - lb)
    Z = np.tile(z, (2 * d + 1, 1))
    idx = np.arange(d)
    Z[1 + idx, idx] = np.minimum(z + h, ub)
    Z[1 + d + idx, idx] = np.maximum(z - h, lb)
    X = np.hstack([Z, np.tile(fixed, (2 * d + 1, 1))])
    T = model(X, P)
    step = Z[1 + idx, idx] - Z[1 + d + idx, idx]
    g = -(T[1:d + 1] - T[d + 1:]) / step
    return -T[0], g


def polish(P, A, z0, fixed, maxiter=3000, tol=1e-12):
    from scipy.optimize import minimize
    lb, ub = bounds(A)
    z0 = np.clip(z0, lb, ub)
    r = minimize(lambda z: negT_grad(z, P, fixed, lb, ub), z0, jac=True, method='SLSQP',
                 bounds=list(zip(lb, ub)), options=dict(maxiter=maxiter, ftol=tol))
    z = np.clip(r.x, lb, ub)
    return z, float(model(np.r_[z, fixed][None, :], P)[0])


def unit(v, cols, A):
    v = np.asarray(v, float)
    cols = list(cols)
    lo = np.array([A[c - 1]['lo'] for c in cols])
    hi = np.array([A[c - 1]['hi'] for c in cols])
    u = (v - lo) / (hi - lo)
    for i, c in enumerate(cols):
        if c == 12:
            u[..., i] = (np.log10(v[..., i]) - 3) / np.log10(30)
    return u


def nearest_archetype(x, H, A, tau=0.15, theta=0.26):
    d = np.zeros(len(H))
    for j, h in enumerate(H):
        D = h['def']
        if not D:
            d[j] = theta
            continue
        cols = [c for c, _ in D]
        u = unit(np.array([x[c - 1] for c in cols]), cols, A)
        v = unit(np.array([val for _, val in D]), cols, A)
        d[j] = np.sqrt(np.mean((u - v) ** 2))
    s = np.exp(-d ** 2 / (2 * tau ** 2))
    return int(np.argmin(d)), d, s / s.sum()


def gaps(x, xstar, P, A):
    T0 = model(x[None, :], P)[0]
    g = np.zeros(35)
    for k in range(1, 36):
        if k == 33:
            g[k - 1] = np.nan
            continue
        cols = [a['col'] for a in A if a['axis'] == k and a['type'] != 'exogenous']
        y = x.copy()
        for c in cols:
            y[c - 1] = xstar[c - 1]
        g[k - 1] = model(y[None, :], P)[0] - T0
    return g


def nearopt(P, A, xstar, Tstar, tol):
    N = np.full((35, 2), np.nan)
    for k in range(1, 36):
        if k == 33:
            continue
        g = np.array([0., 1.]) if A[k - 1]['type'] == 'binary' else np.linspace(A[k - 1]['lo'], A[k - 1]['hi'], 4001)
        X = np.tile(xstar, (len(g), 1))
        X[:, k - 1] = g
        T = model(X, P)
        ok = T >= Tstar - tol
        i0 = int(np.argmin(np.abs(g - xstar[k - 1])))
        ok[i0] = True
        a = i0
        while a > 0 and ok[a - 1]:
            a -= 1
        b = i0
        while b < len(g) - 1 and ok[b + 1]:
            b += 1
        N[k - 1] = [g[a], g[b]]
    return N
