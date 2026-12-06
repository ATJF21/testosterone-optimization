function N = tt_nearopt(P, A, xstar, Tstar, tolT)
%TT_NEAROPT Near-optimal range of each axis.
%   For each resolved axis k, vary its primary input over a fine grid with
%   all other inputs at x*, and report the contiguous interval containing
%   x*_k on which T >= T(x*) - tolT. Axis 33 is unresolved (NaN).
%   Returns a 35 x 2 matrix [lo hi] in real units.
N = nan(35, 2);
for k = 1:35
    if k == 33, continue; end
    if strcmp(A.type{k}, 'binary')
        g = [0 1];
    else
        g = linspace(A.lo(k), A.hi(k), 4001);
    end
    X = repmat(xstar, numel(g), 1);
    X(:,k) = g';
    T = tt_model(X, P);
    ok = T >= Tstar - tolT;
    [~, i0] = min(abs(g - xstar(k)));
    if ~ok(i0), ok(i0) = true; end
    a = i0; while a > 1 && ok(a-1), a = a - 1; end
    b = i0; while b < numel(g) && ok(b+1), b = b + 1; end
    N(k,:) = [g(a) g(b)];
end
end
