function S = tt_solve_nominal(P, A, x0, seed)
%TT_SOLVE_NOMINAL Global optimisation of T(x) at nominal parameters.
%   Primary: GlobalSearch and MultiStart (fmincon/SQP local solver).
%   Comparators: ga, particleswarm, surrogateopt.
%   Axis 31 (treats wife well) is bounded below at 90 as a hard constraint.
%   Returns a struct array with fields name, x, T, seconds, evals, trace,
%   exitflag.
[lb, ub] = tt_bounds(A);
fixed = [1, P.pwin];        % genre enumerated (war/history); politics in expectation
x0 = min(max(x0(1:37), lb), ub);
fopt = optimoptions('fmincon', 'Algorithm', 'sqp', 'SpecifyObjectiveGradient', true, ...
    'Display', 'off', 'MaxIterations', 2000, 'OptimalityTolerance', 1e-8, 'StepTolerance', 1e-10);

names = {'GlobalSearch','MultiStart','ga','particleswarm','surrogateopt'};
S = struct('name', names, 'x', [], 'T', [], 'seconds', [], 'evals', [], 'trace', [], 'exitflag', []);
for s = 1:numel(names)
    rng(seed + s, 'twister');
    L = EvalLogger();
    obj  = @(z) tt_negT(z, P, fixed, lb, ub, L);
    t = tic;
    switch names{s}
        case 'GlobalSearch'
            prob = createOptimProblem('fmincon', 'objective', obj, 'x0', x0, ...
                'lb', lb, 'ub', ub, 'options', fopt);
            gs = GlobalSearch('Display', 'off', 'NumTrialPoints', 4000, 'NumStageOnePoints', 400);
            [z, f, ef] = run(gs, prob);
        case 'MultiStart'
            prob = createOptimProblem('fmincon', 'objective', obj, 'x0', x0, ...
                'lb', lb, 'ub', ub, 'options', fopt);
            ms = MultiStart('Display', 'off');
            [z, f, ef] = run(ms, prob, 300);
        case 'ga'
            o = optimoptions('ga', 'PopulationSize', 300, 'MaxGenerations', 600, ...
                'UseVectorized', true, 'Display', 'off', 'FunctionTolerance', 1e-9, ...
                'MaxStallGenerations', 100);
            [z, f, ef] = ga(@(Z) tt_negT(Z, P, fixed, lb, ub, L), 37, [], [], [], [], lb, ub, [], o);
        case 'particleswarm'
            o = optimoptions('particleswarm', 'SwarmSize', 300, 'UseVectorized', true, ...
                'Display', 'off', 'MaxIterations', 2000, 'FunctionTolerance', 1e-9, ...
                'MaxStallIterations', 100);
            [z, f, ef] = particleswarm(@(Z) tt_negT(Z, P, fixed, lb, ub, L), 37, lb, ub, o);
        case 'surrogateopt'
            o = optimoptions('surrogateopt', 'MaxFunctionEvaluations', 1500, ...
                'Display', 'off', 'PlotFcn', []);
            [z, f, ef] = surrogateopt(@(z) tt_negT(z, P, fixed, lb, ub, L), lb, ub, o);
    end
    L.finish();
    S(s).x = z(:)';
    S(s).T = -f;
    S(s).seconds = toc(t);
    S(s).evals = L.n;
    S(s).trace = L.trace;
    S(s).exitflag = ef;
    fprintf('  %-14s T* = %8.2f ngE  (%6.1f s, %9d evals)\n', names{s}, -f, S(s).seconds, L.n);
end
end
