function [lb, ub] = tt_bounds(A)
%TT_BOUNDS Box bounds on the 37 decision variables. Axis 31 >= 90 (hard).
lb = A.lo(1:37)'; ub = A.hi(1:37)';
lb(31) = 90;
end
