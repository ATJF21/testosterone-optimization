function [z, T, lambda] = tt_polish(P, A, z0, fixed)
%TT_POLISH Local fmincon refinement; returns bound multipliers.
[lb, ub] = tt_bounds(A);
fopt = optimoptions('fmincon', 'Algorithm', 'sqp', 'SpecifyObjectiveGradient', true, ...
    'Display', 'off', 'MaxIterations', 3000, 'OptimalityTolerance', 1e-10, 'StepTolerance', 1e-12);
[z, f, ~, ~, lambda] = fmincon(@(z) tt_negT(z, P, fixed, lb, ub), z0, [], [], [], [], lb, ub, [], fopt);
T = -f;
end
