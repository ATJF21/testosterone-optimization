function [X, R] = tt_population(A, N)
%TT_POPULATION Sample N synthetic men through a Gaussian copula.
%   Continuous marginals are scaled Beta(popA, popB) on [lo, hi]. Riding
%   horses is Bernoulli(0.06), genre is categorical, and the election
%   outcome is Bernoulli(0.5), all driven by the same copula so that
%   dependence is preserved. R is the (39 x 39) copula correlation matrix.
R = tt_copula_corr(height(A));
U = copularnd('Gaussian', R, N);
X = zeros(N, height(A));
for j = 1:height(A)
    switch A.type{j}
        case 'continuous'
            X(:,j) = A.lo(j) + (A.hi(j) - A.lo(j)) * betainv(U(:,j), A.popA(j), A.popB(j));
        case 'binary'      % rides horses
            X(:,j) = double(U(:,j) > 0.94);
        case 'categorical' % fiction genre
            p = tt_genre_probs();
            X(:,j) = discretize(U(:,j), [0 cumsum(p)]);
        case 'exogenous'   % side won
            X(:,j) = double(U(:,j) > 0.5);
    end
end
end
