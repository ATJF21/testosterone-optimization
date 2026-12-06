function u = tt_unit(v, cols, A)
%TT_UNIT Map values v at columns cols to [0,1] of each axis range.
%   Talkativeness (column 12) uses a log10 scale. Mirrored in model.js.
lo = A.lo(cols)'; hi = A.hi(cols)';
u = (v - lo) ./ (hi - lo);
k = cols == 12;
u(:,k) = (log10(v(:,k)) - 3) / log10(30);
end
