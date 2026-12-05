function Rx = tt_relaxation(P, A, Z, xstarT)
%TT_RELAXATION Convex (concave-quadratic) relaxation baseline.
%   Fits q(u) = c + b'u + u'Mu to T over the decision vectors Z of the
%   synthetic population (u = standardised z), projects M onto the
%   negative-semidefinite cone (so q is concave), and maximises q over the
%   feasible box as a convex QP with quadprog. Reports the surrogate's
%   predicted maximum, the true T at the relaxed solution, and the gap to
%   the global optimum.
[lb, ub] = tt_bounds(A);
fixed = [1, P.pwin];
Z = min(max(Z, lb), ub);
T = tt_model([Z, repmat(fixed, size(Z,1), 1)], P);
mu = mean(Z); sd = std(Z); sd(sd == 0) = 1;
U = (Z - mu) ./ sd;
d = size(U,2);
[I, J] = find(triu(ones(d)));
F = [ones(size(U,1),1), U, U(:,I).*U(:,J)];
beta = lsqminnorm(F, T);   % horses is binary in the population, so its square is collinear
R2 = 1 - sum((T - F*beta).^2)/sum((T - mean(T)).^2);
c = beta(1); b = beta(2:d+1);
M = zeros(d);
q = beta(d+2:end);
for k = 1:numel(I)
    if I(k) == J(k), M(I(k),I(k)) = q(k);
    else, M(I(k),J(k)) = q(k)/2; M(J(k),I(k)) = q(k)/2; end
end
[V, L] = eig((M+M')/2);
nPos = sum(diag(L) > 0);
L = min(diag(L), -1e-6);
Mc = V*diag(L)*V';
Mc = (Mc + Mc')/2;
% refit c and b with the concave curvature held fixed
Fq = sum((U*Mc).*U, 2);
beta2 = [ones(size(U,1),1), U] \ (T - Fq);
c = beta2(1); b = beta2(2:end);
R2c = 1 - sum((T - ([ones(size(U,1),1), U]*beta2 + Fq)).^2)/sum((T - mean(T)).^2);
lbu = (lb - mu)./sd; ubu = (ub - mu)./sd;
o = optimoptions('quadprog', 'Display', 'off');
t = tic;
[u, fq] = quadprog(-2*Mc, -b, [], [], [], [], lbu', ubu', [], o);
secs = toc(t);
z = u'.*sd + mu;
Rx.x = z;
Rx.qmax = c - fq;
Rx.Ttrue = tt_model([z, fixed], P);
Rx.gap = xstarT - Rx.Ttrue;
Rx.gapPct = 100*Rx.gap/xstarT;
Rx.R2 = R2; Rx.R2concave = R2c; Rx.nPosEig = nPos; Rx.seconds = secs;
end
