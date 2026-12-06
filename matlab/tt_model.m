function [T, C, G] = tt_model(X, P)
%TT_MODEL Total testosterone landscape T(x).
%   [T, C, G] = TT_MODEL(X, P) evaluates the model for each row of X
%   (N x 39, columns as in TT_AXES) under parameter struct P.
%
%   T = P.T0 + sum_i C(:,i) + sum_k G(:,k)
%     C (N x 35): main-effect contributions w_i f_i(x_i) per axis. Axes with
%                 auxiliary inputs include them (11: pitch, 21: win rate,
%                 23: genre, 32: election outcome).
%     G (N x 11): pairwise interaction terms gamma_k g_k(x_i, x_j).
%
%   Units are nanogram-per-decilitre equivalents (ngE).
%   This function is mirrored line-for-line in docs/js/model.js.

N = size(X,1);
x = @(j) X(:,j);
C = zeros(N,35);

C(:,1)  = P.w1  .* sb(x(1), P.mu1, P.sL1, P.sR1);
C(:,2)  = P.w2  .* sg(x(2), P.x02, P.k2);
C(:,3)  = P.w3  .* x(3)/100;
C(:,4)  = -P.w4 .* x(4)/100;
C(:,5)  = P.w5  .* sb(x(5), P.mu5, P.sL5, P.sR5);
C(:,6)  = P.w6  .* sb(x(6), P.mu6, P.sL6, P.sR6);
C(:,7)  = P.w7  .* x(7)/100;
C(:,8)  = P.w8  .* sb(x(8), P.mu8, P.s8, P.s8);
C(:,9)  = P.w9  .* (0.2 + 0.8*x(9)/100 - P.c9 .* (1 - sg(x(9), P.xc9, P.k9)));
C(:,10) = P.w10 .* (sb(x(10), P.mu10, P.s10, P.s10) - P.p10 .* sg(x(10), 92, 2));
C(:,11) = -P.w11 .* x(11)/100 + P.wp11 .* (180 - x(36))/95;
C(:,12) = P.w12 .* sb(log10(x(12)), log10(P.mu12), P.sL12, P.sR12);
C(:,13) = P.w13 .* sb(x(13), P.mu13, P.sL13, P.sR13);
C(:,14) = P.w14 .* sg(x(14), 0.5, 0.02);
C(:,15) = P.w15 .* x(15)/7;
C(:,16) = P.w16 .* x(16)/21;
C(:,17) = P.w17 .* sb(x(17), P.mu17, P.s17, P.s17);
C(:,18) = P.w18 .* ((x(18)/80 - P.m18)/(1 - P.m18)).^2;
C(:,19) = P.w19 .* sb(x(19), P.mu19, P.s19, P.s19);
C(:,20) = P.w20 .* exp(-max(x(20) - 0.25, 0)/P.l20);
C(:,21) = P.w21 .* ((x(37) - P.wr21)/50) .* ((x(21) - 400)/2400);
C(:,22) = P.w22 .* x(22)/30;
gen = [P.gen1 P.gen2 P.gen3 P.gen4 P.gen5 P.gen6];
gi  = min(max(round(x(38)),1),6);
gv  = gen(gi);
C(:,23) = P.w23 .* gv(:) .* sg(x(23), 2, 0.5);
C(:,24) = P.w24 .* (sb(x(24), P.mu24, P.s24, P.s24) - P.q24 .* max(x(24) - 3, 0));
C(:,25) = P.w25 .* x(25)/100;
C(:,26) = P.w26 .* (sb(x(26), P.mu26, P.sL26, P.sR26) - P.f26 .* (1 - sg(x(26), 2.5, 0.12)));
C(:,27) = P.w27 .* sb(x(27), P.mu27, P.sL27, P.sR27);
C(:,28) = P.w28 .* (1 - exp(-x(28)/P.l28));
C(:,29) = -P.w29 .* (0.4*x(29)/16 + sg(x(29), P.xc29, P.k29));
C(:,30) = P.w30 .* sb(x(30), P.mu30, P.sL30, P.sR30);
C(:,31) = -P.w31 .* x(31)/100;
C(:,32) = P.w32 .* (x(32)/40) .* (x(39) .* P.pos32 - (1 - x(39)) .* P.neg32);
C(:,33) = P.w33 .* (x(33) - 50)/50;
C(:,34) = P.w34 .* (1 - exp(-x(34)/P.l34)) / (1 - exp(-100/P.l34));
C(:,35) = P.w35 .* (-1 + 1.6*(1 - exp(-x(35)/P.l35)) / (1 - exp(-100/P.l35)) ...
                    + P.a35 .* exp(-0.5*((x(35) - P.mu35)/P.s35).^2));

G = zeros(N,11);
G(:,1)  = -P.g1  .* (x(3)/100) .* sg(x(4), P.xs1, P.ks1);          % body hair x shaving
G(:,2)  =  P.g2  .* (x(19)/10) .* ((x(6) - 50)/50);                % chain x nonchalance
G(:,3)  = -P.g3  .* (x(29)/16) .* (x(27)/100);                     % online x vocabulary usage
G(:,4)  =  P.g4  .* (1 - x(11)/100) .* ((180 - x(36))/95);         % quiet x deep voice
G(:,5)  =  P.g5  .* (x(15)/7) .* (x(16)/21);                       % grilling x cooking
G(:,6)  = -P.g6  .* max(x(19)/5 + x(20)/3 - P.b6, 0).^2;           % drip budget
G(:,7)  =  P.g7  .* (x(7)/100) .* exp(-0.5*((x(5) - 2)/1.5).^2);   % skincare x Chad
G(:,8)  = -P.g8  .* (log10(x(12)/1000)/log10(30)) .* (x(13)/20);   % talk x vulnerability
G(:,9)  = -P.g9  .* (max(x(17), 0)/30) .* (1 - x(9)/100);          % speed x tweaker
G(:,10) = -P.g10 .* (x(24)/10) .* (x(29)/16);                      % podcasts x online
G(:,11) =  P.g11 .* sg(x(14), 0.5, 0.02) .* (x(15)/7);             % horses x grilling

T = P.T0 + sum(C,2) + sum(G,2);
end

function y = sb(x, mu, sl, sr)
% Split-normal (skewed) bell, peak 1 at mu, widths sl (x<mu) and sr (x>=mu).
s = sr .* ones(size(x));
lft = x < mu;
s(lft) = sl;
y = exp(-0.5*((x - mu)./s).^2);
end

function y = sg(x, x0, k)
% Logistic sigmoid.
y = 1 ./ (1 + exp(-(x - x0)./k));
end
