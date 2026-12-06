#!/usr/bin/env python3
"""Redraw the figures that show axes 27-28 (matplotlib port of tt_figures.m).

Run after carry_forward.py. Writes figures/*.pdf|png for
  fig1a-d (response curves), ed1, fig4 (optimum profile), fig5 (population),
  ed2 (interactions), ed3 (optimum distribution), ed4 (Sobol).
fig2, fig3, fig6 and ed5 do not involve axes 27-28 and keep their R2024b
versions. Sizes, colours and layout follow tt_figures.m.
"""
import csv
import json

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib import font_manager as fm
import numpy as np
from scipy import stats

import ttlib as t

ROOT = t.ROOT
OUT = ROOT / 'figures'
for f in ('/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyreheros-regular.otf',
          '/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyreheros-bold.otf',
          '/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyreheros-italic.otf',
          '/usr/share/texmf/fonts/opentype/public/tex-gyre/texgyreheros-bolditalic.otf'):
    try:
        fm.fontManager.addfont(f)
    except Exception:
        pass
plt.rcParams.update({
    'font.family': ['TeX Gyre Heros', 'Liberation Sans', 'DejaVu Sans'], 'font.size': 6, 'axes.linewidth': 0.5,
    'lines.linewidth': 0.8, 'xtick.direction': 'out', 'ytick.direction': 'out', 'xtick.major.width': 0.5,
    'ytick.major.width': 0.5, 'xtick.major.size': 2, 'ytick.major.size': 2, 'axes.spines.top': False,
    'axes.spines.right': False, 'axes.edgecolor': '#262626', 'xtick.color': '#262626', 'ytick.color': '#262626',
    'mathtext.fontset': 'custom', 'mathtext.rm': 'TeX Gyre Heros', 'mathtext.it': 'TeX Gyre Heros:italic',
    'pdf.fonttype': 42, 'savefig.dpi': 300})
PAL = dict(ink=(0.10, 0.16, 0.24), verm=(0.84, 0.37, 0.00), blue=(0.00, 0.45, 0.70), green=(0.00, 0.62, 0.45),
           orange=(0.90, 0.62, 0.00), purple=(0.80, 0.47, 0.65), grey=(0.55, 0.55, 0.55), band1=(0.86, 0.90, 0.95),
           band2=(0.67, 0.79, 0.90), fill=(0.55, 0.73, 0.87))
MM = 1 / 25.4

A = t.load_axes()
Q = t.load_priors()
P = t.pstruct(Q)
I = t.load_interactions()
J = json.loads((ROOT / 'docs' / 'model.json').read_text())
xstar = np.array([np.nan if (v == [] or v is None) else v for v in J['optimum']['x']], float)
xmed = np.array([a['median'] for a in J['axes']], float)


def load(name):
    return np.genfromtxt(ROOT / 'data' / name, delimiter=',', skip_header=1)


V = load('parameter_draws.csv')
pop = load('population.csv')
Tpop = pop[:, 39]
mc = load('optimum_distribution.csv')
with open(ROOT / 'data' / 'sensitivity_sobol.csv') as f:
    sob = list(csv.DictReader(f))
tests = J['tests']


def save(fig, name):
    fig.savefig(OUT / (name + '.pdf'), facecolor='white')
    fig.savefig(OUT / (name + '.png'), dpi=300, facecolor='white')
    plt.close(fig)


def wlabel(k):
    if k == 11:
        return 'w = %g; pitch %g' % (P['w11'], P['wp11'])
    if k == 33:
        return 'w = 0, unresolved'
    return 'w = %g' % P['w%d' % k]


# ------------------------------------------------------------- curve data
ng = 120
grid = np.zeros((35, ng))
Xg = np.tile(xmed, (35 * ng, 1))
for k in range(1, 36):
    rows = slice((k - 1) * ng, k * ng)
    g = np.linspace(A[k - 1]['lo'], A[k - 1]['hi'], ng)
    grid[k - 1] = g
    Xg[rows, k - 1] = g
    if k == 23:
        Xg[rows, 37] = 1
    if k == 21:
        Xg[rows, 36] = 70
    if k == 32:
        Xg[rows, 38] = 1
Xalt = Xg.copy()
Xalt[20 * ng:21 * ng, 36] = 30
Xalt[31 * ng:32 * ng, 38] = 0
Xalt[22 * ng:23 * ng, 37] = 6
Cd = np.zeros((35, ng, len(V)))
for d in range(len(V)):
    _, C, _ = t.model(Xg, t.pstruct(Q, V[d]), parts=True)
    for k in range(35):
        Cd[k, :, d] = C[k * ng:(k + 1) * ng, k]
_, C0, _ = t.model(Xg, P, parts=True)
_, C1, _ = t.model(Xalt, P, parts=True)


def curve_grid(axes_list, nr, nc, name, w, h):
    fig, axs = plt.subplots(nr, nc, figsize=(w * MM, h * MM), squeeze=False)
    axs = axs.ravel()
    for i, ax in enumerate(axs):
        if i >= len(axes_list):
            ax.axis('off')
            continue
        k = axes_list[i]
        g = grid[k - 1]
        q = np.percentile(Cd[k - 1], [5, 25, 75, 95], axis=1)
        x = np.log10(g) if k == 12 else g
        ax.fill_between(x, q[0], q[3], color=PAL['band1'], lw=0)
        ax.fill_between(x, q[1], q[2], color=PAL['band2'], lw=0)
        ax.axhline(0, color=(0.82, 0.82, 0.82), lw=0.3, zorder=0)
        ax.plot(x, C0[(k - 1) * ng:k * ng, k - 1], '-', color=PAL['ink'], lw=0.9)
        if k in (21, 23, 32):
            ax.plot(x, C1[(k - 1) * ng:k * ng, k - 1], '--', color=PAL['verm'], lw=0.9, dashes=(5, 3))
        if k != 33:
            xv = np.log10(xstar[k - 1]) if k == 12 else xstar[k - 1]
            ax.axvline(xv, ls=':', color=PAL['verm'], lw=0.8)
        ax.set_title('%d  %s' % (k, A[k - 1]['label']), fontsize=5.5, fontweight='bold', pad=7)
        ax.text(0.5, 1.02, wlabel(k), transform=ax.transAxes, ha='center', va='bottom', fontsize=4.5)
        ax.set_xlabel(A[k - 1]['unit'], fontsize=4.5, labelpad=1)
        ax.set_xlim(x[0], x[-1])
        ax.tick_params(labelsize=4.5, pad=1)
        if k == 12:
            ax.set_xticks(np.log10([1e3, 3e3, 1e4, 3e4]))
            ax.set_xticklabels(['1k', '3k', '10k', '30k'])
        if k == 14:
            ax.set_xticks([0, 1])
            ax.set_xticklabels(['no', 'yes'])
        lbl = {21: ('win 70%', 'win 30%', (0.03, 0.92), (0.03, 0.12)), 23: ('war/history', 'romantasy', (0.45, 0.85), (0.45, 0.15)),
               32: ('side won', 'side lost', (0.40, 0.90), (0.40, 0.15))}
        if k in lbl:
            a, b, pa, pb = lbl[k]
            ax.text(*pa, a, transform=ax.transAxes, color=PAL['ink'], fontsize=4.5)
            ax.text(*pb, b, transform=ax.transAxes, color=PAL['verm'], fontsize=4.5)
        if k == 33:
            ax.text(0.5, 0.92, 'unresolved', transform=ax.transAxes, ha='center', color=PAL['grey'], fontsize=5, style='italic')
    fig.supylabel('Contribution $w_i\\,f_i(x_i)$ (ngE)', fontsize=6)
    fig.tight_layout(pad=0.4, h_pad=0.6, w_pad=0.5)
    save(fig, name)


curve_grid(list(range(1, 6)), 1, 5, 'fig1a_body', 183, 40)
curve_grid(list(range(6, 14)), 2, 4, 'fig1b_vibe', 183, 64)
curve_grid(list(range(14, 21)), 2, 4, 'fig1c_lifestyle', 183, 64)
curve_grid(list(range(21, 36)), 3, 5, 'fig1d_mind', 183, 96)
curve_grid(list(range(1, 36)), 7, 5, 'ed1_response_curves', 183, 230)


# ------------------------------------------------------------- fig4 profile
def fig4():
    groups = [('Body', range(1, 6)), ('Vibe', range(6, 14)), ('Lifestyle and drip', range(14, 21)),
              ('Mind, online and status', range(21, 36))]
    cols = list(range(1, 36))
    uo = t.unit(np.nan_to_num(xstar[:35], nan=50), cols, A)
    um = t.unit(xmed[:35], cols, A)
    fig = plt.figure(figsize=(89 * MM, 150 * MM))
    ax = fig.add_axes([0.40, 0.09, 0.56, 0.88])
    y, ticks, labs = 0, [], []
    for name, ks in groups:
        y += 1.1
        ax.text(-0.03, y, name, fontweight='bold', fontsize=6, ha='right', va='center', transform=ax.get_yaxis_transform())
        for k in ks:
            y += 1
            ticks.append(y)
            labs.append('%d %s' % (k, A[k - 1]['label']))
            ax.plot([0, 1], [y, y], '-', color=(0.93, 0.93, 0.93), lw=0.3)
            if k == 33:
                ax.text(0.5, y, 'unresolved', color=PAL['grey'], style='italic', fontsize=5.5, ha='center', va='center')
                continue
            ax.plot([um[k - 1], uo[k - 1]], [y, y], '-', color=(0.6, 0.6, 0.6), lw=0.6)
            ax.plot(um[k - 1], y, 'o', ms=3.2, mfc=PAL['grey'], mec='w', mew=0.3)
            ax.plot(uo[k - 1], y, 'o', ms=3.8, mfc=PAL['verm'], mec='w', mew=0.3)
    ax.set_ylim(y + 0.8, 0.5)
    ax.set_yticks(ticks)
    ax.set_yticklabels(labs, fontsize=5.2)
    ax.tick_params(axis='y', length=0)
    ax.set_xlim(-0.02, 1.02)
    ax.set_xticks([0, 0.25, 0.5, 0.75, 1])
    ax.set_xticklabels(['min', '', 'mid', '', 'max'])
    ax.set_xlabel('Position on axis range')
    h1, = ax.plot([], [], 'o', mfc=PAL['verm'], mec='w', ms=4)
    h2, = ax.plot([], [], 'o', mfc=PAL['grey'], mec='w', ms=4)
    fig.legend([h1, h2], ['$\\it{H.\\ t.\\ optimus}$ ($x^*$)', 'Population median'], loc='lower center', ncol=2,
               frameon=False, fontsize=5.5, bbox_to_anchor=(0.6, 0.0))
    save(fig, 'fig4_optimum_profile')


fig4()


# ------------------------------------------------------------- fig5 population
def fig5():
    fig = plt.figure(figsize=(89 * MM, 60 * MM))
    ax = fig.add_axes([0.13, 0.18, 0.83, 0.74])
    lo = np.floor(np.percentile(Tpop, 0.2) / 10) * 10
    edges = np.linspace(lo, np.ceil(Tpop.max() / 10) * 10, 70)
    ax.hist(Tpop, edges, density=True, color=PAL['fill'], ec='w', lw=0.2)
    kd = stats.gaussian_kde(Tpop)
    xk = np.linspace(Tpop.min() - 20, Tpop.max() + 20, 300)
    ax.plot(xk, kd(xk), '-', color=PAL['ink'])
    yl = ax.get_ylim()[1]
    pm = np.median(Tpop)
    ax.axvline(pm, ls=':', color=PAL['grey'])
    ax.text(pm, yl * 1.02, 'median T', fontsize=5, color=PAL['grey'], ha='center', va='bottom')
    tm = tests[0]
    ax.axvline(tm['T'], ls='--', color=PAL['blue'], lw=0.9)
    ax.text(tm['T'] + 6, yl * 0.80, 'all-median man\n%.1f ngE, above %.1f%%' % (tm['T'], tm['percentile']), fontsize=5, color=PAL['blue'])
    Ts = J['optimum']['T']
    ax.axvline(Ts, color=PAL['verm'], lw=1.2)
    ax.text(Ts - 6, yl * 0.55, '$\\it{H.\\ t.\\ optimus}$\n%.1f ngE' % Ts, ha='right', fontsize=5.5, color=PAL['verm'])
    ax.set_xlim(edges[0], Ts + 30)
    ax.set_ylim(0, yl)
    ax.set_xlabel('Total testosterone T(x) (ngE)')
    ax.set_ylabel('Density')
    save(fig, 'fig5_population')


fig5()


# ------------------------------------------------------------- ED2 interactions
def ed2():
    short = {1: 'Cranial size', 2: 'Penis size', 3: 'Body hair', 4: 'Shaving', 5: 'Skincare', 6: 'Nonchalance', 7: 'Chad',
             9: 'Chiller', 11: 'Quietness', 12: 'Talkativeness', 13: 'Vulnerability', 14: 'Horses', 15: 'Grilling', 16: 'Cooking',
             17: 'Driving speed', 19: 'Chain size', 20: 'Jewellery', 24: 'Podcasts', 27: 'Vocabulary usage', 29: 'Being online',
             36: 'Low voice pitch'}
    v = np.array([i['sign'] * P[i['gamma']] for i in I])
    lab = ['%s $\\times$ %s%s' % (short[i['colA']], short[i['colB']], '' if i['required'] else ' †') for i in I]
    o = np.argsort(-np.abs(v), kind='stable')
    fig = plt.figure(figsize=(120 * MM, 70 * MM))
    ax = fig.add_axes([0.36, 0.13, 0.60, 0.84])
    for r, k in enumerate(o, 1):
        c = PAL['verm'] if v[k] > 0 else PAL['blue']
        ax.barh(r, v[k], 0.62, color=c, lw=0)
        ax.text(v[k] + (0.8 if v[k] > 0 else -0.8), r, '%+g' % v[k], fontsize=5, va='center', ha='left' if v[k] > 0 else 'right')
    ax.axvline(0, color=(0.3, 0.3, 0.3), lw=0.5)
    ax.set_yticks(range(1, len(v) + 1))
    ax.set_yticklabels([lab[k] for k in o], fontsize=5.5)
    ax.tick_params(axis='y', length=0)
    ax.set_xlim(-50, 35)
    ax.set_ylim(len(v) + 0.6, 0.4)
    ax.set_xlabel('Signed interaction strength $\\gamma_{ij}$ (ngE)')
    save(fig, 'ed2_interactions')


ed2()


# ------------------------------------------------------------- ED3 Monte Carlo
def ed3():
    fig, (a1, a2) = plt.subplots(1, 2, figsize=(183 * MM, 105 * MM), gridspec_kw=dict(width_ratios=[1, 1.15]))
    T = mc[:, 38]
    q = np.percentile(T, [5, 50, 95])
    a1.axvspan(q[0], q[2], color=PAL['band1'], alpha=0.5, lw=0)
    a1.hist(T, 50, density=True, color=PAL['fill'], ec='w', lw=0.2)
    yl = a1.get_ylim()[1]
    a1.axvline(q[1], color=PAL['ink'])
    Ts = J['optimum']['T']
    a1.axvline(Ts, ls='--', color=PAL['verm'], lw=1)
    a1.text(Ts, yl * 0.95, ' nominal $T^*$', color=PAL['verm'], fontsize=5)
    a1.set_xlabel('$T(x^*)$ across prior draws (ngE)')
    a1.set_ylabel('Density')
    a1.set_title('a', loc='left', fontweight='bold', fontsize=8)
    U = t.unit(mc[:, :35], range(1, 36), A)
    xs = t.unit(np.nan_to_num(xstar[:35], nan=50), range(1, 36), A)
    rng = np.random.default_rng(1)
    for k in range(1, 36):
        u = U[:, k - 1]
        if k in (33, 18):
            jit = (rng.random(len(u)) - 0.5) * 0.5
            c = PAL['blue'] if k == 18 else PAL['grey']
            a2.scatter(u, k + jit, s=0.4, color=c, alpha=0.3, lw=0)
            if k == 18:
                a2.plot(xs[k - 1], k, 'D', ms=2.2, mfc=PAL['verm'], mec='none')
            continue
        p = np.percentile(u, [5, 25, 50, 75, 95])
        a2.plot([p[0], p[4]], [k, k], '-', color=PAL['blue'], lw=0.6)
        a2.plot([p[1], p[3]], [k, k], '-', color=PAL['blue'], lw=2.2, solid_capstyle='butt')
        a2.plot(xs[k - 1], k, 'D', ms=2.2, mfc=PAL['verm'], mec='none')
    a2.set_yticks(range(1, 36))
    a2.set_yticklabels(['%d %s' % (k, A[k - 1]['label']) for k in range(1, 36)], fontsize=4.5)
    a2.tick_params(axis='y', length=0)
    a2.set_xlim(-0.02, 1.02)
    a2.set_ylim(35.7, 0.3)
    a2.set_xlabel('Optimal value $x^*_i$ (fraction of axis range)')
    a2.set_title('b', loc='left', fontweight='bold', fontsize=8)
    fig.tight_layout(pad=0.5, w_pad=2)
    save(fig, 'ed3_optimum_distribution')


ed3()


# ------------------------------------------------------------- ED4 Sobol
def ed4():
    S = sorted(sob, key=lambda s: -float(s['ST']))
    n = len(S)
    fig = plt.figure(figsize=(183 * MM, 80 * MM))
    ax = fig.add_axes([0.07, 0.36, 0.91, 0.58])
    for k, s in enumerate(S, 1):
        c = PAL['ink'] if k <= 10 else (0.72, 0.74, 0.78)
        ax.bar(k, float(s['ST']), 0.7, color=c, lw=0)
        ax.plot([k, k], [float(s['ST_lo']), float(s['ST_hi'])], '-', color=(0.45, 0.45, 0.45), lw=0.4)
    h1, = ax.plot(range(1, n + 1), [max(float(s['S1']), 0) for s in S], 'o', ms=2.6, mfc=PAL['verm'], mec='none')
    h0 = plt.Rectangle((0, 0), 1, 1, color=PAL['ink'])
    ax.set_xticks(range(1, n + 1))
    ax.set_xticklabels(['%s (%s)' % (s['label'], s['axis']) for s in S], fontsize=5, rotation=60, ha='right', rotation_mode='anchor')
    ax.tick_params(axis='x', length=0)
    ax.set_xlim(0.3, n + 0.7)
    ax.set_ylim(0, None)
    ax.set_ylabel('Sobol index')
    ax.legend([h0, h1], ['Total-order $S_{T,i}$ (top 10 dark)', 'First-order $S_i$'], loc='upper right', frameon=False)
    save(fig, 'ed4_sobol_sensitivity')


ed4()
print('figures written')
