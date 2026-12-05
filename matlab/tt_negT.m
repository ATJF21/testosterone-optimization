function [f, g] = tt_negT(z, P, fixed, lb, ub, logger)
%TT_NEGT Objective for minimisers: -T over the 37 decision variables.
%   z      - 1x37 (or Nx37 for vectorised solvers) decision vector
%   fixed  - [genre, sideExpectation] appended as columns 38-39
%   Gradient (optional) is a central finite difference evaluated in a
%   single vectorised model call (2*37 + 1 rows).
if size(z,2) ~= 37, z = reshape(z, 1, []); end
n = size(z,1);
X = [z, repmat(fixed, n, 1)];
if nargout < 2
    T = tt_model(X, P);
    f = -T;
    if nargin >= 6 && ~isempty(logger), logger.log(T); end
    return
end
d = 37;
h = 1e-6 * max(1, ub - lb);
Z = repmat(z, 2*d+1, 1);
for j = 1:d
    Z(1+j, j)   = min(z(j) + h(j), ub(j));
    Z(1+d+j, j) = max(z(j) - h(j), lb(j));
end
T = tt_model([Z, repmat(fixed, 2*d+1, 1)], P);
f = -T(1);
step = Z(2:d+1, :) - Z(d+2:end, :);
step = diag(step);
g = -(T(2:d+1) - T(d+2:end)) ./ step;
g = g(:);
if nargin >= 6 && ~isempty(logger), logger.log(T); end
end
