%RUN_ALL Regenerate every dataset, figure, table, and JSON export.
%   Run from any directory:  matlab -batch "run('matlab/run_all.m')"
%   Fixed RNG seed: 20260521. Requires Global Optimization, Optimization,
%   and Statistics and Machine Learning Toolboxes. Typical runtime on a
%   10-core Apple-silicon laptop: ~10 min (surrogateopt and the Monte Carlo
%   re-solve dominate).

clear; close all;
here = fileparts(mfilename('fullpath'));
addpath(here);
root = fileparts(here);
SEED = 20260521;

assert(license('test','GADS_Toolbox') && ~isempty(ver('globaloptim')), 'Global Optimization Toolbox required.');
assert(license('test','Optimization_Toolbox') && ~isempty(ver('optim')), 'Optimization Toolbox required.');
assert(license('test','Statistics_Toolbox') && ~isempty(ver('stats')), 'Statistics and Machine Learning Toolbox required.');

R = tt_compute(root, SEED);           % model, population, solvers, MC, Sobol
tt_figures(root, R);                  % figures/*.pdf, figures/*.png
tt_export(root, R);                   % data/*.csv, docs/model.json, paper/generated/*.tex
tt_publish(root);                     % docs/figures, paper/main.pdf, docs/paper.pdf
fprintf('run_all complete.\n');
