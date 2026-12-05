function V = tt_draw_params(Q, n)
%TT_DRAW_PARAMS Draw n parameter sets from the priors in Q (n x nParam).
%   Uses the global RNG stream; callers set the seed.
V = zeros(n, height(Q));
for k = 1:height(Q)
    a = Q.a(k); b = Q.b(k);
    switch Q.dist{k}
        case 'Normal',    V(:,k) = normrnd(a, b, n, 1);
        case 'LogNormal', V(:,k) = lognrnd(log(a), b, n, 1);
        case 'Beta',      V(:,k) = betarnd(a, b, n, 1);
    end
end
end
