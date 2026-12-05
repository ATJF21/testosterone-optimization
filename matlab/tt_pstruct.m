function P = tt_pstruct(Q, v)
%TT_PSTRUCT Build parameter struct from prior table Q and value vector v.
%   If v is omitted, nominal values are used.
if nargin < 2, v = Q.nominal; end
P = struct();
for k = 1:height(Q)
    P.(Q.name{k}) = v(k);
end
end
