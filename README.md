# Global optimization of the male testosterone landscape reveals a nonconvex frontier of masculinity

**Alex Fung** (CEO, corresponding author), **Aryan Bawa** (MTS), **Tyler Long** (CFO), **Adam Svodoba** (COO), **Xavier Laack** (Sustainability), **Jeremy Wang** (CTO), **Pranav Akella** (DEI), **Ben Goltz**, **Mr. Abbott**, **Nate Abbott**
Dartmouth College, Hanover, NH, USA

**[Interactive site](https://atjf21.github.io/testosterone-optimization/)** · **[Paper (PDF)](paper/main.pdf)** · **[Data](data/)** · **[Code](matlab/)**

## Abstract

Testosterone in men responds to competition, partnership and fatherhood, voice and the outcome of national elections, yet these determinants have only ever been studied one at a time. No study has maximized testosterone jointly over the full space of male phenotypes. Here we formulate total testosterone as an objective over 35 anatomical, behavioural, financial, intellectual and sociopolitical axes, with 11 pairwise interaction terms and 113 prior-distributed parameters, and solve it to global optimality subject to the hard constraint that the subject treats his wife well. The landscape is nonconvex. Three independent global methods converge on a single optimum, *T*(*x*\*) = 989.3 ngE, which is 1.81 times the median of a 10,000-man synthetic population and is attained by none of its members. We designate this phenotype ***Homo testosteronicus optimus***. A convex relaxation of the same landscape misses the optimum by 85.8 ngE. The optimum lies on the partnership constraint, where testosterone is surrendered at a shadow price of 0.060 ngE per point, by design. One axis does not converge under any solver or any prior draw and is reported as unresolved.

## Key results

| Quantity | Value |
|---|---|
| Global optimum *T*(*x*\*) | 989.3 ngE |
| Synthetic population median (N = 10,000) | 545.8 ngE |
| Optimum across 2,000 prior draws (90% interval) | 967.4 – 1120.5 ngE |
| Convex-relaxation gap | 85.8 ngE (8.7%) |
| Shadow price of axis 31 (treats wife well ≥ 90) | 0.060 ngE per point |
| Axis 33 | Unresolved |

| Method | T(x*) (ngE) | Wall-clock (s) | Model evaluations |
|---|---:|---:|---:|
| GlobalSearch | 989.3 | 12.46 | 6234782 |
| MultiStart | 989.3 | 8.47 | 4614745 |
| ga | 988.5 | 1.81 | 171315 |
| particleswarm | 989.3 | 0.48 | 92700 |
| surrogateopt | 939.0 | 227.77 | 1500 |
| Convex relaxation (quadprog) | 903.4 | 0.05 | – |

## Figures

**Fig. 1 | Per-axis response curves** with 50% and 90% prior bands.
![Fig. 1](figures/fig1_response_curves.png)

**Fig. 2 | *Homo testosteronicus optimus*.** Global optimum against the population median.
![Fig. 2](figures/fig2_radar_optimum.png)

**Fig. 3 | Solver comparison.** GlobalSearch, MultiStart, ga, particleswarm and surrogateopt, with the convex-relaxation baseline.
![Fig. 3](figures/fig3_solver_comparison.png)

**Fig. 4 | Population distribution** of *T*(*x*) with the optimum marked.
![Fig. 4](figures/fig4_population.png)

**Extended Data Fig. 1 | Interaction strengths γ<sub>ij</sub>.**
![ED Fig. 1](figures/ed1_interaction_heatmap.png)

**Extended Data Fig. 2 | The optimum under parameter uncertainty** (2,000 prior draws, each re-solved).
![ED Fig. 2](figures/ed2_optimum_distribution.png)

**Extended Data Fig. 3 | Sobol sensitivity indices.**
![ED Fig. 3](figures/ed3_sobol_sensitivity.png)

**Extended Data Fig. 4 | Prior distributions of key parameters.**
![ED Fig. 4](figures/ed4_prior_distributions.png)

## Model

$$T(x) = T_0 + \sum_{i=1}^{35} w_i f_i(x_i) + \sum_{(i,j)} \gamma_{ij}\, g_{ij}(x_i, x_j)$$

35 axes in real units (head circumference in cm, words per day, mph over the limit, savings rate, Elo, screen hours, and so on), each with a parameterized response shape: skewed bells, sigmoids, steps, cliffs and a U. There are 11 interaction terms. Every parameter has a Normal, log-normal or Beta prior (`data/priors.csv`). The landscape is nonconvex. Axis 31 (treats wife well) is bounded below at 90 and is never traded for testosterone. Axis 33 is accepted as input. Its weight has prior mean zero, and the model does not converge on it.

The model is defined once, in [`matlab/tt_model.m`](matlab/tt_model.m), and mirrored line for line in [`docs/js/model.js`](docs/js/model.js). The website reads parameters from `docs/model.json`, which MATLAB exports, so the site and the paper use identical numbers.

## Reproduce

Requirements: MATLAB R2024b or later, with the **Global Optimization Toolbox**, **Optimization Toolbox** and **Statistics and Machine Learning Toolbox**. To compile the paper you also need a TeX distribution with `latexmk`.

```bash
matlab -batch "run('matlab/run_all.m')"
```

`run_all.m` uses fixed seed `20260521` and regenerates:

- `data/*.csv`: parameter draws, synthetic population, optimum distribution, solver results and convergence traces, Sobol indices, copula correlation matrix, test profiles
- `figures/*.pdf`, `figures/*.png`: all eight figures, vector and raster
- `docs/model.json`: the website's model
- `paper/generated/*.tex`: every number and table in the paper
- `paper/main.pdf`, compiled when `latexmk` is available

Runtime is about 10 minutes on a 10-core Apple-silicon laptop. Most of it is surrogateopt (about 4 min) and the 2,000-draw Monte Carlo re-optimization (about 3 min).

## Repository layout

```
matlab/    model, priors, population, solvers, relaxation, Monte Carlo, Sobol, figures, exports
data/      CSV outputs
figures/   PDF + PNG figures
paper/     LaTeX source, generated tables, compiled PDF
docs/      GitHub Pages site (index.html, model.json, js/, css/)
```

## Cite

```bibtex
@article{fung2026testosterone,
  title   = {Global optimization of the male testosterone landscape
             reveals a nonconvex frontier of masculinity},
  author  = {Fung, Alex and Bawa, Aryan and Long, Tyler and Svodoba, Adam
             and Laack, Xavier and Wang, Jeremy and Akella, Pranav
             and Goltz, Ben and {Mr. Abbott} and Abbott, Nate},
  year    = {2026},
  note    = {Manuscript. Dartmouth College},
  url     = {https://github.com/ATJF21/testosterone-optimization}
}
```

## Note on references

Ref. 11 in the paper (Jiang *et al.*, 2003, the day-7 abstinence peak) was **retracted** in December 2021. It is cited because the model's retention spike was specified from it. The paper reports how far the spike propagates into the solution.
