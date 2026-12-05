function R = tt_compute(root, SEED)
%TT_COMPUTE All numerical stages of the study. Saves data/results.mat.
A = tt_axes(); Q = tt_priors(); P = tt_pstruct(Q); I = tt_interactions();
R.A = A; R.Q = Q; R.P = P; R.I = I; R.seed = SEED;

fprintf('[1/6] Synthetic population (N = 10,000, Gaussian copula)\n');
rng(SEED, 'twister');
[X, Rc] = tt_population(A, 10000);
R.X = X; R.copula = Rc;
R.Tpop = tt_model(X, P);
xmed = median(X);
cont = strcmp(A.type, 'continuous')';
xmed(cont) = round(xmed(cont) ./ A.step(cont)') .* A.step(cont)';   % on the website's input grid
xmed(14) = 0; xmed(38) = mode(X(:,38)); xmed(39) = 1;
R.xmed = xmed;

fprintf('[2/6] Prior draws (n = 2,000)\n');
rng(SEED + 1, 'twister');
R.V = tt_draw_params(Q, 2000);

fprintf('[3/6] Global optimisation at nominal parameters\n');
R.solvers = tt_solve_nominal(P, A, xmed, SEED + 10);
[~, ib] = max([R.solvers.T]);
fprintf('      best solver: %s\n', R.solvers(ib).name);
gsx = R.solvers(1).x;                                  % GlobalSearch is the reference solution
[zs, Ts, lam] = tt_polish(P, A, gsx, [1, P.pwin]);
R.xstar37 = zs; R.Tstar = Ts; R.lambda = lam;
R.shadowWife = lam.lower(31);                          % ngE per point of axis 31
xs = [zs, 1, 1]; xs(33) = NaN;                         % axis 33 unresolved
R.xstar = xs;
[lb, ub] = tt_bounds(A);
R.lb = lb; R.ub = ub;
% single local solve from the population median (illustrates nonconvexity)
fo = optimoptions('fmincon', 'Algorithm', 'sqp', 'SpecifyObjectiveGradient', true, 'Display', 'off');
[zl, fl] = fmincon(@(z) tt_negT(z, P, [1, P.pwin], lb, ub), min(max(xmed(1:37), lb), ub), ...
    [], [], [], [], lb, ub, [], fo);
R.local = struct('x', zl, 'T', -fl);
fprintf('      single local solve from median: T = %.1f (frugality %.0f%%)\n', -fl, zl(18));

fprintf('[4/6] Convex relaxation baseline\n');
R.relax = tt_relaxation(P, A, X(:,1:37), Ts);
fprintf('      relaxation: T(x_relax) = %.1f, gap = %.1f ngE (%.1f%%)\n', R.relax.Ttrue, R.relax.gap, R.relax.gapPct);

fprintf('[5/6] Sobol sensitivity\n');
R.sobol = tt_sobol(A, P, 2^14, 500, SEED + 3);

fprintf('[6/6] Monte Carlo re-optimisation over prior draws\n');
nMC = 2000;
s = getenv('TT_MC_N');                 % development override only
if ~isempty(s), nMC = str2double(s); end
R.mc = tt_montecarlo(Q, R.V(1:nMC,:), A, zs, 4, SEED + 2);

% archetypes, test profiles
xsd = xs; xsd(33) = 50;          % display value only; axis 33 carries zero nominal weight
R.H = tt_archetypes(xmed, xsd);
tp(1).name = 'Population median'; tp(1).x = xmed;
tp(2).name = 'Homo testosteronicus optimus'; tp(2).x = xsd;
xo = R.H(4).x; xo(38) = 6; xo(39) = 0;
tp(3).name = 'Terminally Online (romantasy; side lost)'; tp(3).x = xo;
for k = 1:numel(tp)
    tp(k).T = tt_model(tp(k).x, P);
    tp(k).pct = 100*mean(R.Tpop < tp(k).T);
    tp(k).gaps = tt_gaps(tp(k).x, xsd, P, A);
    tp(k).archetype = R.H(tt_nearest_archetype(tp(k).x, R.H, A)).name;
end
R.tests = tp;
save(fullfile(root, 'data', 'results.mat'), 'R');
end
