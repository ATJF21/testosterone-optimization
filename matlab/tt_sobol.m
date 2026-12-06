function S = tt_sobol(A, P, N, nBoot, seed)
%TT_SOBOL Variance-based global sensitivity (Sobol indices) by axis group.
%   Inputs are sampled independently from the population marginals
%   (identity copula), as required for the Sobol-Hoeffding decomposition.
%   First-order and total indices use the Saltelli (2010) radial design
%   with the Saltelli (2010) first-order and Jansen total-order estimators;
%   95% intervals by bootstrap.
rng(seed, 'twister');
XA = tt_population_indep(A, N);
XB = tt_population_indep(A, N);
fA = tt_model(XA, P); fB = tt_model(XB, P);
V = var([fA; fB]);
nAx = 35;
S1 = zeros(nAx,1); ST = zeros(nAx,1);
S1ci = zeros(nAx,2); STci = zeros(nAx,2);
bi = randi(N, N, nBoot);
for k = 1:nAx
    cols = find(A.axis == k);
    XAB = XA; XAB(:,cols) = XB(:,cols);
    fAB = tt_model(XAB, P);
    s1 = @(ix) mean((fB(ix) - mean([fA(ix); fB(ix)])).*(fAB(ix) - fA(ix))) / var([fA(ix); fB(ix)]);   % Saltelli (2010), centred
    st = @(ix) 0.5*mean((fA(ix) - fAB(ix)).^2) / var([fA(ix); fB(ix)]);
    S1(k) = s1(1:N); ST(k) = st(1:N);
    b1 = zeros(nBoot,1); b2 = zeros(nBoot,1);
    for b = 1:nBoot
        b1(b) = s1(bi(:,b)); b2(b) = st(bi(:,b));
    end
    S1ci(k,:) = prctile(b1, [2.5 97.5]); STci(k,:) = prctile(b2, [2.5 97.5]);
end
S = table((1:nAx)', A.label(1:nAx), S1, S1ci(:,1), S1ci(:,2), ST, STci(:,1), STci(:,2), ...
    'VariableNames', {'axis','label','S1','S1_lo','S1_hi','ST','ST_lo','ST_hi'});
S.Properties.UserData = struct('variance', V, 'N', N, 'evaluations', N*(nAx+2));
end

function X = tt_population_indep(A, N)
U = rand(N, height(A));
X = zeros(N, height(A));
for j = 1:height(A)
    switch A.type{j}
        case 'continuous'
            X(:,j) = A.lo(j) + (A.hi(j)-A.lo(j)) * betainv(U(:,j), A.popA(j), A.popB(j));
        case 'binary',      X(:,j) = double(U(:,j) > 0.94);
        case 'categorical', X(:,j) = discretize(U(:,j), [0 cumsum(tt_genre_probs())]);
        case 'exogenous',   X(:,j) = double(U(:,j) > 0.5);
    end
end
end
