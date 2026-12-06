# Global optimization of the male testosterone landscape reveals a nonconvex frontier of masculinity

[![site-check](https://github.com/ATJF21/testosterone-optimization/actions/workflows/ci.yml/badge.svg)](https://github.com/ATJF21/testosterone-optimization/actions/workflows/ci.yml)

**[Take the assessment](https://atjf21.github.io/testosterone-optimization/)** · **[Paper (PDF)](paper/main.pdf)** · **[Data](data/)** · **[Code](matlab/)**

<p>
  <img src="screenshots/desktop-2-quiz-stops.jpg" alt="Assessment card" width="49%">
  <img src="screenshots/desktop-6-results.jpg" alt="Assessment result" width="49%">
</p>

**Alex Fung** (CEO, corresponding author), **Aryan Bawa** (MTS), **Tyler Long** (CFO), **Adam Svodoba** (COO), **Xavier Laack** (Sustainability), **Jeremy Wang** (CTO), **Pranav Akella** (DEI), **Ben Goltz** (Research Operations), **Mr. Abbott** (Senior Advisor), **Nate Abbott** (Equestrian Affairs)
Dartmouth College, Hanover, NH, USA

## Key findings

- **The optimum.** Multistart SQP (GlobalSearch, MultiStart) and particle swarm optimization return the same best value, *T*(*x*\*) = **989.3 ngE**, 1.81 times the synthetic population median (545.8 ngE). No member of the 10,000-man population reaches it. The phenotype is *Homo testosteronicus optimus*.
- **The median man is not average.** A man at the population median on every axis (axis 31 at 90) scores 584.8 ngE, above **78.0%** of the population. Wide marginals and penalty cliffs (tweaker, terminally online, gooner) pull many synthetic men down.
- **The wife constraint costs less than the uncertainty.** Raising axis 31 from 90 to 100 costs 0.60 ngE (0.06% of *T*(*x*\*)). The 90% prior interval of the optimum is 153 ngE wide.
- **It is a corner solution.** 18 of 35 axes are optimal at a bound of their range.
- **Axis 33 is unresolved.** Every solver returns a different value, and across 2,000 prior draws it splits 50.7% / 49.3% between the two ends. The model takes no position.

## Abstract

Testosterone in men responds to competition, partnership and fatherhood, voice and the outcome of national elections, but these determinants have only been studied one at a time. Here we formulate total testosterone as an objective over 35 anatomical, behavioural, financial, intellectual and sociopolitical axes, with 11 pairwise interactions and 113 prior-distributed parameters, and search it globally under the hard constraint that the subject treats his wife well. The landscape is nonconvex. Multistart sequential quadratic programming and particle swarm optimization, two distinct search principles, return the same best value, *T*(*x*\*) = 989.3 ngE, 1.81 times the median of a 10,000-man synthetic population and attained by none of its members. We designate this phenotype ***Homo testosteronicus optimus***. A man at the population median on every axis scores above 77.99% of the population. Treating one's wife well at 100 rather than 90 costs 0.60 ngE, which is smaller than the uncertainty in the optimum itself. A convex surrogate misses the optimum by 85.8 ngE. One axis does not converge under any solver or prior draw and is reported as unresolved.

| Method | *T* at returned solution (ngE) | Wall-clock (s) | Model evaluations |
|---|---:|---:|---:|
| GlobalSearch (SQP) | 989.3 | 14.5 | 6,234,782 |
| MultiStart (SQP) | 989.3 | 8.7 | 4,614,745 |
| particleswarm | 989.3 | 0.61 | 92,700 |
| ga | 988.5 | 2.4 | 171,315 |
| surrogateopt (1,500 evaluations) | 939.0 | 233.3 | 1,500 |
| Convex surrogate (quadprog) | 903.4 | 0.05 | – |

No method certifies global optimality. *x*\* is the best value found by every method that converged.

## Figures

**Fig. 1a–d | Response curves**, grouped as body, vibe, lifestyle and drip, and mind, online and status. Each panel title gives the weight *w<sub>i</sub>*.
![Fig. 1a](figures/fig1a_body.png)
![Fig. 1b](figures/fig1b_vibe.png)
![Fig. 1c](figures/fig1c_lifestyle.png)
![Fig. 1d](figures/fig1d_mind.png)

**Fig. 2 | The landscape is nonconvex.** The chain × nonchalance ridge, and the frugality slice with the local SQP endpoint.
![Fig. 2](figures/fig2_nonconvexity.png)

**Fig. 3 | Two search principles agree.** Convergence, and the objective at each method's returned solution with its wall-clock time.
![Fig. 3](figures/fig3_solver_comparison.png)

**Fig. 4 | *Homo testosteronicus optimus*** against the population median.
<img src="figures/fig4_optimum_profile.png" alt="Fig. 4" width="420">

**Fig. 5 | The median man is not average.** The all-median man and the optimum, marked on the population distribution.
<img src="figures/fig5_population.png" alt="Fig. 5" width="520">

**Fig. 6 | Axis 33 does not converge.**
<img src="figures/fig6_axis33.png" alt="Fig. 6" width="520">

Extended Data: [all 35 curves](figures/ed1_response_curves.png) · [interaction strengths](figures/ed2_interactions.png) · [optimum under uncertainty](figures/ed3_optimum_distribution.png) · [Sobol sensitivity](figures/ed4_sobol_sensitivity.png) · [priors](figures/ed5_prior_distributions.png)

## Model

$$T(x) = T_0 + \sum_{i=1}^{35} w_i f_i(x_i) + \sum_{(i,j)} \gamma_{ij}\, g_{ij}(x_i, x_j)$$

There are 35 axes in real units, each with a parameterized response shape (skewed bells, sigmoids, a step, cliffs and a U), plus 11 signed interactions. All 113 parameters have priors. Axis 31 (treats wife well) is bounded below at 90 and is never traded for testosterone. Axis 33 is accepted as input. Its weight has prior mean zero, and the model does not converge on it.

The model is defined once, in [`matlab/tt_model.m`](matlab/tt_model.m), and mirrored line for line in [`docs/js/model.js`](docs/js/model.js). The website reads `docs/model.json`, which MATLAB writes from the same parameter struct as the paper. Parameter hash: `907308681087`. CI checks that the two implementations agree on three test profiles to 10⁻⁹ relative error.

The assessment's 27 questions map to real-unit inputs (Methods table "Assessment instrument"; [`data/quiz_mapping.csv`](data/quiz_mapping.csv)). Axes that are not asked take the population median, and axis 31 takes 90. Archetypes are matched on each archetype's defining axes only. On 1,000 synthetic profiles no archetype exceeds 22.3% and every one appears ([`data/archetype_distribution.csv`](data/archetype_distribution.csv)).

## Reproduce

All outputs are committed. You need MATLAB only to regenerate them.

| Task | Command | Needs |
|---|---|---|
| Regenerate everything | `make all` (or `matlab -batch "run('matlab/run_all.m')"`) | MATLAB R2024b+, Global Optimization, Optimization, and Statistics and Machine Learning Toolboxes; `latexmk` |
| Compile the paper only | `make paper` | `latexmk` (uses the committed `paper/generated/*.tex`) |
| Check the site against MATLAB | `make test` | Node.js (no packages) |
| View the site locally | `npx serve docs`, or any static file server pointed at `docs/` | – |

The site loads `model.json` with `fetch`, so opening `docs/index.html` directly from disk (`file://`) will not work. Serve the folder over HTTP instead.

`run_all.m` uses seed `20260521` and takes about 10 minutes on a 10-core laptop. It writes the data, figures, `docs/model.json` and `paper/generated/*.tex`. It then calls `tt_publish.m`, which copies the figures into `docs/figures/` and writes **both** `paper/main.pdf` and `docs/paper.pdf`.

### Data files

| File | Size | Contents |
|---|---:|---|
| `population.csv` | 6.3 MB | 10,000 synthetic men (39 inputs + *T*) |
| `parameter_draws.csv` | 3.9 MB | 2,000 prior draws of 113 parameters |
| `optimum_distribution.csv` | 0.7 MB | Re-solved optimum per draw |
| `solver_convergence.csv` | 83 kB | Best-so-far traces for each solver |
| `copula_correlation.csv` | 18 kB | Population copula correlation matrix |
| `quiz_mapping.csv` | 8 kB | Assessment answer → input value |
| `priors.csv` | 8 kB | Prior for every parameter |
| `sensitivity_sobol.csv` | 5 kB | First-order and total Sobol indices |
| `solver_optima.csv`, `axes.csv`, `interactions.csv`, `near_optimal_ranges.csv`, `archetype_distribution.csv`, `solver_results.csv`, `test_profiles.csv` | < 3 kB each | Supporting tables |

`data/results.mat` (about 5 MB) is generated but not committed.

## Repository layout

```
matlab/      model, priors, population, solvers, surrogate, Monte Carlo, Sobol, archetypes, quiz, figures, exports
data/        CSV outputs
figures/     PDF + PNG figures
paper/       LaTeX source, generated tables and macros, compiled PDF
docs/        GitHub Pages site (index.html, model.json, js/, css/, data/slang.json, og.png)
tests/       check_site.js (Node, no dependencies)
screenshots/ site screenshots at 1280 px and 375 px
```

## Cite

See [`CITATION.cff`](CITATION.cff), or:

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

Ref. 11 in the paper (Jiang *et al.*, 2003, the day-7 abstinence peak) was **retracted on 10 December 2021**; the retraction note is [doi:10.1631/jzus.2003.r236](https://doi.org/10.1631/jzus.2003.r236). The paper cites it because the model's retention spike was specified from it, and reports how far that spike propagates into the solution.

## License

[MIT](LICENSE)
