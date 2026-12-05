function [k, d] = tt_nearest_archetype(x, H, A)
%TT_NEAREST_ARCHETYPE Nearest archetype by range-normalised distance over
%   columns 1-37, excluding axis 33.
cols = setdiff(1:37, 33);
rngw = (A.hi(cols) - A.lo(cols))';
d = zeros(numel(H),1);
for j = 1:numel(H)
    d(j) = sqrt(sum(((x(cols) - H(j).x(cols)) ./ rngw).^2));
end
[~, k] = min(d);
end
