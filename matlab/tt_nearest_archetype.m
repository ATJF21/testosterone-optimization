function [k, d, w] = tt_nearest_archetype(x, H, A)
%TT_NEAREST_ARCHETYPE Archetype matching over each archetype's defining axes.
%   For archetype j with defining set D_j, the distance is the root-mean-
%   square range-normalised difference over D_j only (talkativeness on a
%   log10 scale). Weights are a Gaussian kernel exp(-d^2 / (2 tau^2)),
%   tau = 0.15, normalised to sum to one. An archetype with an empty
%   defining set (The Median Man) is the null archetype: its distance is
%   the constant theta, so it is assigned when no named archetype is
%   closer than theta. Mirrored in docs/js/model.js.
tau = 0.15;
theta = 0.26;   % fixed distance of the null archetype (empty defining set)
n = numel(H);
d = zeros(n,1);
for j = 1:n
    D = H(j).def;
    if isempty(D), d(j) = theta; continue; end
    u = tt_unit(x(D(:,1)), D(:,1)', A);
    v = tt_unit(D(:,2)', D(:,1)', A);
    d(j) = sqrt(mean((u - v).^2));
end
s = exp(-d.^2 / (2*tau^2));
w = s / sum(s);
[~, k] = min(d);
end
