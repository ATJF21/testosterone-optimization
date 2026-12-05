function M = tt_montecarlo(Q, V, A, xstar0, nRandStarts, seed)
%TT_MONTECARLO Re-solve the optimum for each prior draw.
%   For each parameter draw, fmincon (SQP) is run from the nominal optimum
%   and nRandStarts uniform random starts; the best local solution is kept.
%   The genre is set to the draw's highest-scoring genre (enumeration) and
%   politics is evaluated in expectation over the draw's pwin.
[lb, ub] = tt_bounds(A);
n = size(V,1);
rng(seed, 'twister');
starts = reshape(lb, 1, 1, 37) + rand(n, nRandStarts, 37) .* reshape(ub - lb, 1, 1, 37);
fopt = optimoptions('fmincon', 'Algorithm', 'sqp', 'SpecifyObjectiveGradient', true, ...
    'Display', 'off', 'MaxIterations', 1000, 'OptimalityTolerance', 1e-7);
M.x = zeros(n, 37); M.T = zeros(n,1); M.genre = zeros(n,1); M.agree = zeros(n,1);
t = tic;
for d = 1:n
    P = tt_pstruct(Q, V(d,:)');
    [~, g] = max([P.gen1 P.gen2 P.gen3 P.gen4 P.gen5 P.gen6]);
    fixed = [g, P.pwin];
    obj = @(z) tt_negT(z, P, fixed, lb, ub);
    best = Inf; bz = xstar0; vals = zeros(1+nRandStarts,1);
    for s = 0:nRandStarts
        if s == 0, z0 = xstar0; else, z0 = squeeze(starts(d,s,:))'; end
        [z, f] = fmincon(obj, z0, [], [], [], [], lb, ub, [], fopt);
        vals(s+1) = f;
        if f < best, best = f; bz = z; end
    end
    M.x(d,:) = bz; M.T(d) = -best; M.genre(d) = g;
    M.agree(d) = mean(abs(vals - best) < 1e-3*abs(best));
    if mod(d, 250) == 0
        fprintf('  MC %4d/%d  (%.0f s)\n', d, n, toc(t));
    end
end
M.seconds = toc(t);
end
