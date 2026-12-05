function tt_figures(root, R)
%TT_FIGURES Generate all main and Extended Data figures (vector PDF + PNG).
outdir = fullfile(root, 'figures');
if ~exist(outdir, 'dir'), mkdir(outdir); end
set(groot, 'defaultAxesFontName', 'Helvetica', 'defaultTextFontName', 'Helvetica', ...
    'defaultAxesFontSize', 6, 'defaultTextFontSize', 6, 'defaultAxesLineWidth', 0.5, ...
    'defaultLineLineWidth', 0.8, 'defaultAxesTickDir', 'out', 'defaultAxesBox', 'off', ...
    'defaultAxesTickLength', [0.02 0.02], 'defaultFigureColor', 'w', ...
    'defaultAxesXColor', [0.15 0.15 0.15], 'defaultAxesYColor', [0.15 0.15 0.15]);
fig1_curves(outdir, R);
fig2_radar(outdir, R);
fig3_solvers(outdir, R);
fig4_population(outdir, R);
ed1_interactions(outdir, R);
ed2_montecarlo(outdir, R);
ed3_sobol(outdir, R);
ed4_priors(outdir, R);
end

% ------------------------------------------------------------------------
function c = pal(name)
switch name
    case 'ink',    c = [0.10 0.16 0.24];
    case 'blue',   c = [0.00 0.45 0.70];
    case 'verm',   c = [0.84 0.37 0.00];
    case 'green',  c = [0.00 0.62 0.45];
    case 'orange', c = [0.90 0.62 0.00];
    case 'purple', c = [0.80 0.47 0.65];
    case 'sky',    c = [0.34 0.71 0.91];
    case 'grey',   c = [0.55 0.55 0.55];
    case 'light',  c = [0.85 0.88 0.92];
end
end

function savefig_(f, outdir, name, w, h)
set(f, 'Units', 'centimeters', 'Position', [2 2 w/10 h/10]);
set(f, 'PaperUnits', 'centimeters', 'PaperSize', [w/10 h/10], 'PaperPosition', [0 0 w/10 h/10]);
exportgraphics(f, fullfile(outdir, [name '.pdf']), 'ContentType', 'vector', 'BackgroundColor', 'white');
exportgraphics(f, fullfile(outdir, [name '.png']), 'Resolution', 300, 'BackgroundColor', 'white');
close(f);
end

function panel_label(ax, s)
title(ax, s, 'FontWeight', 'bold', 'FontSize', 8);
ax.TitleHorizontalAlignment = 'left';
end

% ------------------------------------------------------------------------
function fig1_curves(outdir, R)
A = R.A; Q = R.Q; P = R.P;
ng = 120; nAx = 35;
base = R.xmed;
Xg = repmat(base, nAx*ng, 1);
grid = zeros(nAx, ng);
for k = 1:nAx
    rows = (k-1)*ng + (1:ng);
    g = linspace(A.lo(k), A.hi(k), ng);
    if k == 14, g = linspace(0, 1, ng); end
    grid(k,:) = g;
    Xg(rows, k) = g';
    if k == 23, Xg(rows, 38) = 1; end          % war/history
    if k == 21, Xg(rows, 37) = 70; end         % winning
    if k == 32, Xg(rows, 39) = 1; end          % side won
end
% alternative conditions for two-condition panels
Xalt = Xg;
Xalt(((21-1)*ng + (1:ng)), 37) = 30;           % losing streak
Xalt(((32-1)*ng + (1:ng)), 39) = 0;            % side lost
Xalt(((23-1)*ng + (1:ng)), 38) = 6;            % romantasy
nd = size(R.V,1);
Cd = zeros(nAx, ng, nd);
for d = 1:nd
    Pd = tt_pstruct(Q, R.V(d,:)');
    [~, C] = tt_model(Xg, Pd);
    for k = 1:nAx
        Cd(k,:,d) = C((k-1)*ng + (1:ng), k);
    end
end
[~, C0] = tt_model(Xg, P);
[~, C1] = tt_model(Xalt, P);
f = figure('Visible', 'off');
tl = tiledlayout(f, 7, 5, 'TileSpacing', 'compact', 'Padding', 'compact');
for k = 1:nAx
    ax = nexttile(tl); hold(ax, 'on');
    g = grid(k,:);
    q = prctile(squeeze(Cd(k,:,:))', [5 25 50 75 95]);
    fill(ax, [g fliplr(g)], [q(1,:) fliplr(q(5,:))], pal('light'), 'EdgeColor', 'none');
    fill(ax, [g fliplr(g)], [q(2,:) fliplr(q(4,:))], [0.70 0.77 0.86], 'EdgeColor', 'none');
    y0 = C0((k-1)*ng + (1:ng), k);
    plot(ax, g, y0, '-', 'Color', pal('ink'), 'LineWidth', 0.9);
    if any(k == [21 23 32])
        y1 = C1((k-1)*ng + (1:ng), k);
        plot(ax, g, y1, '--', 'Color', pal('verm'), 'LineWidth', 0.9);
    end
    if k ~= 33 && ~isnan(R.xstar(k))
        xline(ax, R.xstar(k), ':', 'Color', pal('verm'), 'LineWidth', 0.7);
    end
    yline(ax, 0, '-', 'Color', [0.8 0.8 0.8], 'LineWidth', 0.3);
    t = sprintf('%d  %s', k, A.label{k});
    title(ax, t, 'FontWeight', 'normal', 'FontSize', 5.5, 'Interpreter', 'none');
    xlabel(ax, A.unit{k}, 'FontSize', 4.5, 'Interpreter', 'none');
    xlim(ax, [g(1) g(end)]);
    if k == 12, set(ax, 'XScale', 'log'); xlim(ax, [1000 30000]); xticks(ax, [1e3 3e3 1e4 3e4]); xticklabels(ax, {'1k','3k','10k','30k'}); end
    if k == 14, xticks(ax, [0 1]); xticklabels(ax, {'no','yes'}); end
    if k == 21, text(ax, 0.03, 0.95, 'win 70%', 'Units', 'normalized', 'Color', pal('ink'), 'FontSize', 4.5, 'VerticalAlignment', 'top');
                text(ax, 0.03, 0.12, 'win 30%', 'Units', 'normalized', 'Color', pal('verm'), 'FontSize', 4.5); end
    if k == 23, text(ax, 0.55, 0.85, 'war/history', 'Units', 'normalized', 'Color', pal('ink'), 'FontSize', 4.5);
                text(ax, 0.55, 0.15, 'romantasy', 'Units', 'normalized', 'Color', pal('verm'), 'FontSize', 4.5); end
    if k == 32, text(ax, 0.40, 0.90, 'side won', 'Units', 'normalized', 'Color', pal('ink'), 'FontSize', 4.5);
                text(ax, 0.40, 0.15, 'side lost', 'Units', 'normalized', 'Color', pal('verm'), 'FontSize', 4.5); end
    if k == 33, text(ax, 0.5, 0.92, 'unresolved','Units', 'normalized', 'HorizontalAlignment', 'center', 'Color', pal('grey'), 'FontSize', 5, 'FontAngle', 'italic'); end
    set(ax, 'FontSize', 4.5);
end
ylabel(tl, 'Contribution w_i f_i(x_i) (ngE)', 'FontSize', 6);
savefig_(f, outdir, 'fig1_response_curves', 183, 230);
end

% ------------------------------------------------------------------------
function fig2_radar(outdir, R)
A = R.A; nAx = 35;
r_opt = (R.xstar(1:nAx) - A.lo(1:nAx)') ./ (A.hi(1:nAx) - A.lo(1:nAx))';
r_med = (R.xmed(1:nAx) - A.lo(1:nAx)') ./ (A.hi(1:nAx) - A.lo(1:nAx))';
r_opt(12) = (log10(R.xstar(12)) - 3) / log10(30);
r_med(12) = (log10(R.xmed(12)) - 3) / log10(30);
th = pi/2 - 2*pi*(0:nAx-1)/nAx;
f = figure('Visible', 'off');
ax = axes(f, 'Position', [0.14 0.12 0.72 0.72]); hold(ax, 'on'); axis(ax, 'equal', 'off');
for rr = 0.25:0.25:1
    plot(ax, rr*cos(linspace(0,2*pi,200)), rr*sin(linspace(0,2*pi,200)), '-', 'Color', [0.88 0.88 0.88], 'LineWidth', 0.4);
end
for k = 1:nAx
    ls = '-'; if k == 33, ls = ':'; end
    plot(ax, [0 cos(th(k))], [0 sin(th(k))], ls, 'Color', [0.85 0.85 0.85], 'LineWidth', 0.4);
    lab = sprintf('%d %s', k, A.label{k});
    ha = 'left'; if cos(th(k)) < -0.03, ha = 'right'; elseif abs(cos(th(k))) <= 0.03, ha = 'center'; end
    col = [0.2 0.2 0.2]; if k == 33, col = pal('grey'); lab = [lab ' (unresolved)']; end
    text(ax, 1.07*cos(th(k)), 1.07*sin(th(k)), lab, 'HorizontalAlignment', ha, 'FontSize', 5, 'Color', col, 'Interpreter', 'none');
end
ro = r_opt; ro(33) = NaN;
[xo, yo] = close_poly(ro, th);
[xm, ym] = close_poly(r_med, th);
patch(ax, xm, ym, pal('grey'), 'FaceAlpha', 0.15, 'EdgeColor', pal('grey'), 'LineWidth', 0.7);
patch(ax, xo, yo, pal('verm'), 'FaceAlpha', 0.18, 'EdgeColor', pal('verm'), 'LineWidth', 1.0);
plot(ax, ro.*cos(th), ro.*sin(th), 'o', 'MarkerSize', 2.5, 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'none');
l1 = plot(ax, NaN, NaN, '-', 'Color', pal('verm'), 'LineWidth', 1.2);
l2 = plot(ax, NaN, NaN, '-', 'Color', pal('grey'), 'LineWidth', 1.2);
legend(ax, [l1 l2], {'\it{Homo testosteronicus optimus}\rm (x^*)', 'Population median'}, ...
    'Location', 'southoutside', 'Box', 'off', 'FontSize', 6, 'Orientation', 'horizontal');
savefig_(f, outdir, 'fig2_radar_optimum', 140, 140);
end

function [x, y] = close_poly(r, th)
ok = ~isnan(r);   % unresolved spokes are skipped (polygon joins neighbours)
x = r(ok).*cos(th(ok)); y = r(ok).*sin(th(ok));
x(end+1) = x(1); y(end+1) = y(1);
end

% ------------------------------------------------------------------------
function fig3_solvers(outdir, R)
S = R.solvers;
cols = {pal('verm'), pal('blue'), pal('green'), pal('orange'), pal('purple')};
f = figure('Visible', 'off');
tl = tiledlayout(f, 1, 3, 'TileSpacing', 'loose', 'Padding', 'compact');
ax = nexttile(tl); hold(ax, 'on');
hs = gobjects(numel(S),1);
for s = numel(S):-1:1
    tr = S(s).trace;
    hs(s) = stairs(ax, tr(:,1), tr(:,2), '-', 'Color', cols{s}, 'LineWidth', 0.9 + 0.5*(s==1));
end
yline(ax, R.Tstar, ':', 'Color', [0.3 0.3 0.3]);
hr = yline(ax, R.relax.Ttrue, '--', 'Color', pal('ink'), 'LineWidth', 0.6);
set(ax, 'XScale', 'log'); xlabel(ax, 'Model evaluations'); ylabel(ax, 'Best T found (ngE)');
lo = min(cellfun(@(t) t(1,2), {S.trace}));
ylim(ax, [max(lo, R.Tstar - 600) R.Tstar + 40]);
legend(ax, [hs; hr], [{S.name}, {'Convex relaxation'}], 'Location', 'southeast', 'Box', 'off', 'FontSize', 5);
panel_label(ax, 'a');

ax = nexttile(tl); hold(ax, 'on');
vals = [[S.T], R.relax.Ttrue];
names = [{S.name}, {'Relaxation'}];
for s = 1:numel(vals)
    c = pal('ink'); if s <= numel(S), c = cols{s}; end
    barh(ax, s, vals(s), 0.65, 'FaceColor', c, 'EdgeColor', 'none');
    text(ax, vals(s) + 5, s, sprintf('%.1f', vals(s)), 'FontSize', 5, 'VerticalAlignment', 'middle');
end
plot(ax, [R.relax.qmax R.relax.qmax], [numel(vals)-0.4 numel(vals)+0.4], '-', 'Color', pal('grey'), 'LineWidth', 1.2);
text(ax, R.relax.qmax, numel(vals)+0.55, 'surrogate max', 'FontSize', 4.5, 'Color', pal('grey'), 'HorizontalAlignment', 'center');
set(ax, 'YTick', 1:numel(vals), 'YTickLabel', names, 'YDir', 'reverse');
xlim(ax, [min(vals)*0.85, max([vals R.relax.qmax])*1.06]);
xlabel(ax, 'T(x^*) (ngE)');
panel_label(ax, 'b');

ax = nexttile(tl); hold(ax, 'on');
dy = [1.6 -1.6 0 0 0];      % separate coincident GlobalSearch/MultiStart labels
for s = 1:numel(S)
    scatter(ax, S(s).seconds, S(s).T, 28, cols{s}, 'filled', 'MarkerFaceAlpha', 0.85);
    text(ax, S(s).seconds*1.25, S(s).T + dy(s), S(s).name, 'FontSize', 5, 'Color', cols{s});
end
set(ax, 'XScale', 'log'); xlabel(ax, 'Wall-clock time (s)'); ylabel(ax, 'T(x^*) (ngE)');
xl = [min([S.seconds])/2, max([S.seconds])*6]; xlim(ax, xl);
panel_label(ax, 'c');
savefig_(f, outdir, 'fig3_solver_comparison', 183, 62);
end

% ------------------------------------------------------------------------
function fig4_population(outdir, R)
T = R.Tpop;
f = figure('Visible', 'off');
ax = axes(f); hold(ax, 'on');
edges = linspace(floor(prctile(T, 0.2)/10)*10, ceil(max(T)/10)*10, 70);
histogram(ax, T, edges, 'Normalization', 'pdf', 'FaceColor', pal('sky'), 'EdgeColor', 'w', 'LineWidth', 0.2);
[fk, xk] = ksdensity(T); plot(ax, xk, fk, '-', 'Color', pal('ink'));
pr = prctile(T, [50 99 99.9]);
yl = ylim(ax);
for k = 1:3
    xline(ax, pr(k), ':', 'Color', pal('grey'));
end
text(ax, pr(1), yl(2)*1.02, 'median', 'FontSize', 5, 'Color', pal('grey'), 'HorizontalAlignment', 'center', 'VerticalAlignment', 'bottom');
text(ax, pr(2), yl(2)*0.80, ' 99th', 'FontSize', 5, 'Color', pal('grey'), 'VerticalAlignment', 'top');
text(ax, pr(3), yl(2)*0.68, ' 99.9th', 'FontSize', 5, 'Color', pal('grey'), 'VerticalAlignment', 'top');
xline(ax, R.Tstar, '-', 'Color', pal('verm'), 'LineWidth', 1.2);
text(ax, R.Tstar, yl(2)*0.55, sprintf('\\it{H. t. optimus}\\rm\n%.0f ngE ', R.Tstar), ...
    'HorizontalAlignment', 'right', 'FontSize', 5.5, 'Color', pal('verm'));
xlim(ax, [edges(1) R.Tstar + 40]);
xlabel(ax, 'Total testosterone T(x) (ngE)'); ylabel(ax, 'Density');
savefig_(f, outdir, 'fig4_population', 89, 62);
end

% ------------------------------------------------------------------------
function ed1_interactions(outdir, R)
A = R.A; I = R.I; P = R.P;
n = 37;
M = zeros(n);
for k = 1:height(I)
    v = I.sign(k) * P.(I.gamma{k});
    M(I.colA(k), I.colB(k)) = v; M(I.colB(k), I.colA(k)) = v;
end
labs = arrayfun(@(j) sprintf('%s', A.label{j}), 1:n, 'UniformOutput', false);
labs{36} = 'Voice pitch (11)'; labs{37} = 'Chess win rate (21)';
labs(1:35) = arrayfun(@(j) sprintf('%d %s', j, A.label{j}), 1:35, 'UniformOutput', false);
f = figure('Visible', 'off');
ax = axes(f, 'Position', [0.27 0.06 0.62 0.70]);
imagesc(ax, M);
m = max(abs(M(:)));
clim(ax, [-m m]);
cm = diverging_cmap(256);
colormap(ax, cm); axis(ax, 'square');
set(ax, 'XTick', 1:n, 'YTick', 1:n, 'XTickLabel', labs, 'YTickLabel', labs, 'FontSize', 4.2, ...
    'XAxisLocation', 'top', 'TickLength', [0 0], 'TickLabelInterpreter', 'none');
xtickangle(ax, 90);
hold(ax, 'on');
for k = 1:height(I)
    for pr = [I.colA(k) I.colB(k); I.colB(k) I.colA(k)]'
        text(ax, pr(2), pr(1), sprintf('%+.0f', M(pr(1),pr(2))), 'FontSize', 3.6, ...
            'HorizontalAlignment', 'center', 'Color', 'w', 'FontWeight', 'bold');
    end
end
for g = 0.5:1:n+0.5
    plot(ax, [g g], [0.5 n+0.5], '-', 'Color', [0.94 0.94 0.94], 'LineWidth', 0.2);
    plot(ax, [0.5 n+0.5], [g g], '-', 'Color', [0.94 0.94 0.94], 'LineWidth', 0.2);
end
cb = colorbar(ax, 'eastoutside'); cb.Label.String = '\gamma_{ij} (ngE, signed)'; cb.FontSize = 5;
savefig_(f, outdir, 'ed1_interaction_heatmap', 183, 175);
end

function cm = diverging_cmap(n)
b = [0.02 0.30 0.55]; w = [0.97 0.97 0.97]; r = [0.70 0.20 0.05];
h = floor(n/2);
cm = [interp1([0 1], [b; w], linspace(0,1,h)); interp1([0 1], [w; r], linspace(0,1,n-h))];
end

% ------------------------------------------------------------------------
function ed2_montecarlo(outdir, R)
A = R.A; mc = R.mc; nAx = 35;
f = figure('Visible', 'off');
tl = tiledlayout(f, 1, 2, 'TileSpacing', 'loose', 'Padding', 'compact');
tl.Children; %#ok<VUNUS>
ax = nexttile(tl); hold(ax, 'on');
histogram(ax, mc.T, 50, 'Normalization', 'pdf', 'FaceColor', pal('sky'), 'EdgeColor', 'w', 'LineWidth', 0.2);
q = prctile(mc.T, [5 50 95]);
yl = ylim(ax);
fill(ax, [q(1) q(3) q(3) q(1)], [0 0 yl(2) yl(2)], pal('light'), 'FaceAlpha', 0.4, 'EdgeColor', 'none');
xline(ax, q(2), '-', 'Color', pal('ink'));
xline(ax, R.Tstar, '--', 'Color', pal('verm'), 'LineWidth', 1);
uistack(findobj(ax, 'Type', 'histogram'), 'top');
text(ax, R.Tstar, yl(2)*0.95, ' nominal T^*', 'Color', pal('verm'), 'FontSize', 5);
xlabel(ax, 'T(x^*) across prior draws (ngE)'); ylabel(ax, 'Density');
panel_label(ax, 'a');

ax = nexttile(tl); hold(ax, 'on');
U = (mc.x(:,1:nAx) - A.lo(1:nAx)') ./ (A.hi(1:nAx) - A.lo(1:nAx))';
U(:,12) = (log10(mc.x(:,12)) - 3)/log10(30);
xs = (R.xstar(1:nAx) - A.lo(1:nAx)') ./ (A.hi(1:nAx) - A.lo(1:nAx))';
xs(12) = (log10(R.xstar(12)) - 3)/log10(30);
for k = 1:nAx
    y = k;
    if k == 33
        jit = (rand(size(U,1),1) - 0.5)*0.5;
        scatter(ax, U(:,k), y + jit, 1.5, pal('grey'), 'filled', 'MarkerFaceAlpha', 0.3);
        continue
    end
    p = prctile(U(:,k), [5 25 50 75 95]);
    plot(ax, [p(1) p(5)], [y y], '-', 'Color', pal('blue'), 'LineWidth', 0.6);
    plot(ax, [p(2) p(4)], [y y], '-', 'Color', pal('blue'), 'LineWidth', 2.2);
    plot(ax, p(3), y, '|', 'Color', 'w', 'MarkerSize', 3, 'LineWidth', 0.8);
    plot(ax, xs(k), y, 'd', 'MarkerSize', 2.6, 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'none');
end
set(ax, 'YDir', 'reverse', 'YTick', 1:nAx, 'YTickLabel', arrayfun(@(k) sprintf('%d %s', k, A.label{k}), 1:nAx, 'UniformOutput', false), ...
    'FontSize', 4.5, 'TickLabelInterpreter', 'none');
xlim(ax, [-0.02 1.02]); ylim(ax, [0.3 nAx+0.7]);
xlabel(ax, 'Optimal value x^*_i (fraction of axis range)');
panel_label(ax, 'b');
savefig_(f, outdir, 'ed2_optimum_distribution', 183, 120);
end

% ------------------------------------------------------------------------
function ed3_sobol(outdir, R)
S = R.sobol;
[~, o] = sort(S.ST, 'descend');
S = S(o,:);
f = figure('Visible', 'off');
ax = axes(f); hold(ax, 'on');
n = height(S);
y = 1:n;
barh(ax, y - 0.18, S.ST, 0.36, 'FaceColor', pal('ink'), 'EdgeColor', 'none');
barh(ax, y + 0.18, max(S.S1, 0), 0.36, 'FaceColor', pal('sky'), 'EdgeColor', 'none');
for k = 1:n
    plot(ax, [S.ST_lo(k) S.ST_hi(k)], [k k] - 0.18, '-', 'Color', [0.5 0.5 0.5], 'LineWidth', 0.4);
    plot(ax, [S.S1_lo(k) S.S1_hi(k)], [k k] + 0.18, '-', 'Color', [0.5 0.5 0.5], 'LineWidth', 0.4);
end
set(ax, 'YDir', 'reverse', 'YTick', y, 'YTickLabel', arrayfun(@(k) sprintf('%d %s', S.axis(k), S.label{k}), 1:n, 'UniformOutput', false), ...
    'FontSize', 5, 'TickLabelInterpreter', 'none');
ylim(ax, [0.3 n+0.7]);
xlabel(ax, 'Sobol index');
legend(ax, {'Total-order S_{T,i}', 'First-order S_i'}, 'Location', 'southeast', 'Box', 'off');
savefig_(f, outdir, 'ed3_sobol_sensitivity', 120, 150);
end

% ------------------------------------------------------------------------
function ed4_priors(outdir, R)
Q = R.Q; V = R.V;
keys = {'w2','mu1','sR1','mu6','w7','w14','m18','mu26','w31','w33','mu35','a35'};
f = figure('Visible', 'off');
tl = tiledlayout(f, 3, 4, 'TileSpacing', 'compact', 'Padding', 'compact');
for i = 1:numel(keys)
    k = find(strcmp(Q.name, keys{i}));
    ax = nexttile(tl); hold(ax, 'on');
    v = V(:,k);
    histogram(ax, v, 40, 'Normalization', 'pdf', 'FaceColor', pal('sky'), 'EdgeColor', 'w', 'LineWidth', 0.2);
    xx = linspace(prctile(v, 0.1), prctile(v, 99.9), 300);
    plot(ax, xx, tt_prior_pdf(Q, k, xx), '-', 'Color', pal('ink'));
    xline(ax, Q.nominal(k), ':', 'Color', pal('verm'));
    switch Q.dist{k}
        case 'Normal',    d = sprintf('N(%g, %g)', Q.a(k), Q.b(k));
        case 'LogNormal', d = sprintf('LN(ln %g, %g)', Q.a(k), Q.b(k));
        case 'Beta',      d = sprintf('Beta(%g, %g)', Q.a(k), Q.b(k));
    end
    title(ax, sprintf('%s: %s', Q.name{k}, Q.role{k}), 'FontWeight', 'normal', 'FontSize', 5, 'Interpreter', 'none');
    text(ax, 0.97, 0.95, d, 'Units', 'normalized', 'HorizontalAlignment', 'right', 'VerticalAlignment', 'top', 'FontSize', 4.8, 'Color', pal('grey'));
    set(ax, 'FontSize', 5, 'YTick', []);
end
savefig_(f, outdir, 'ed4_prior_distributions', 183, 110);
end
