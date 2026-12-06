function R = tt_copula_corr(d)
%TT_COPULA_CORR Specified correlation structure of the synthetic population.
%   Pairs are listed as [colA colB rho]. The assembled matrix is projected
%   to the nearest positive-definite correlation matrix by eigenvalue
%   clipping and rescaling.
pairs = [
   29 27  0.20   % online ~ vocabulary usage
   29 28  0.15   % online ~ vocabulary knowledge
   19 20  0.55   % chain ~ jewellery
   15 16  0.30   % grilling ~ cooking
    3  4  0.25   % body hair ~ shaving
    7  6  0.30   % Chad ~ nonchalance
    9 29 -0.25   % chiller ~ online
   11 12  0.50   % loudness ~ talkativeness
   34 35  0.30   % volcel ~ retention
   29 35 -0.35   % online ~ retention
   26 22  0.30   % GPA ~ papers
   25 22  0.30   % trivia ~ papers
   25 21  0.25   % trivia ~ chess
   24 29  0.35   % podcasts ~ online
    2  7  0.20   % penis ~ Chad
   13 12  0.25   % vulnerability ~ talkativeness
   10 11  0.30   % low inhibition ~ loudness
   17  9 -0.20   % speed ~ chiller
   14 15  0.25   % horses ~ grilling
    5  7  0.15   % skincare ~ Chad
   30 13  0.20   % girl friends ~ vulnerability
   36 11 -0.15   % pitch ~ loudness
   32 29  0.25   % politics ~ online
   23 22  0.20   % fiction ~ papers
];
R = eye(d);
for k = 1:size(pairs,1)
    R(pairs(k,1), pairs(k,2)) = pairs(k,3);
    R(pairs(k,2), pairs(k,1)) = pairs(k,3);
end
[V, L] = eig((R + R')/2);
L = max(diag(L), 1e-6);
R = V*diag(L)*V';
s = sqrt(diag(R));
R = R ./ (s*s');
R = (R + R')/2;
R(1:d+1:end) = 1;
end
