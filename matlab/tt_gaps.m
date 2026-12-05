function gap = tt_gaps(x, xstar, P, A)
%TT_GAPS Per-axis testosterone gaps for a single profile x (1 x 39).
%   gap(k) = T(x with axis k moved to its optimal value) - T(x).
%   Auxiliary inputs move with their axis; the election outcome (column
%   39) is exogenous and is never moved. Axis 33 is unresolved (NaN).
T0 = tt_model(x, P);
gap = zeros(1,35);
for k = 1:35
    if k == 33, gap(k) = NaN; continue; end
    cols = find(A.axis == k & ~strcmp(A.type, 'exogenous'));
    y = x; y(cols) = xstar(cols);
    gap(k) = tt_model(y, P) - T0;
end
end
