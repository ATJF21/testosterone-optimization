function tt_figures(root, R)
%TT_FIGURES Generate all main and Extended Data figures (vector PDF + PNG)
%   and the social preview image docs/og.png.
%
%   Main:  fig1a_body, fig1b_vibe, fig1c_lifestyle, fig1d_mind,
%          fig2_nonconvexity, fig3_solver_comparison, fig4_optimum_profile,
%          fig5_population, fig6_axis33
%   ED:    ed1_response_curves, ed2_interactions, ed3_optimum_distribution,
%          ed4_sobol_sensitivity, ed5_prior_distributions
outdir = fullfile(root, 'figures');
if ~exist(outdir, 'dir'), mkdir(outdir); end
set(groot, 'defaultAxesFontName', 'Helvetica', 'defaultTextFontName', 'Helvetica', ...
    'defaultAxesFontSize', 6, 'defaultTextFontSize', 6, 'defaultAxesLineWidth', 0.5, ...
    'defaultLineLineWidth', 0.8, 'defaultAxesTickDir', 'out', 'defaultAxesBox', 'off', ...
    'defaultAxesTickLength', [0.02 0.02], 'defaultFigureColor', 'w', ...
    'defaultAxesXColor', [0.15 0.15 0.15], 'defaultAxesYColor', [0.15 0.15 0.15]);
CV = curve_data(R);
curve_grid(outdir, R, CV, 1:5,   1, 5, 'fig1a_body',      183, 40);
curve_grid(outdir, R, CV, 6:13,  2, 4, 'fig1b_vibe',      183, 64);
curve_grid(outdir, R, CV, 14:20, 2, 4, 'fig1c_lifestyle', 183, 64);
curve_grid(outdir, R, CV, 21:35, 3, 5, 'fig1d_mind',      183, 96);
curve_grid(outdir, R, CV, 1:35,  7, 5, 'ed1_response_curves', 183, 230);
fig2_nonconvexity(outdir, R);
fig3_profile(outdir, R);
fig_radar(outdir, R);
fig4_solvers(outdir, R);
fig5_population(outdir, R);
fig6_axis33(outdir, R);
ed2_interactions(outdir, R);
ed3_montecarlo(outdir, R);
ed4_sobol(outdir, R);
ed5_priors(outdir, R);
og_image(fullfile(root, 'docs', 'og.png'), R);
end

% ------------------------------------------------------------------ style
function c = pal(name)
switch name
    case 'ink',   c = [0.10 0.16 0.24];
    case 'verm',  c = [0.84 0.37 0.00];
    case 'blue',  c = [0.00 0.45 0.70];
    case 'green', c = [0.00 0.62 0.45];
    case 'orange',c = [0.90 0.62 0.00];
    case 'purple',c = [0.80 0.47 0.65];
    case 'grey',  c = [0.55 0.55 0.55];
    case 'band1', c = [0.86 0.90 0.95];   % 90% band (tint of blue)
    case 'band2', c = [0.67 0.79 0.90];   % 50% band (tint of blue)
    case 'fill',  c = [0.55 0.73 0.87];   % histogram fill (tint of blue)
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

function s = wlabel(R, k)
P = R.P;
switch k
    case 11, s = sprintf('w = %g; pitch %g', P.w11, P.wp11);
    case 33, s = 'w = 0, unresolved';
    otherwise, s = sprintf('w = %g', P.(sprintf('w%d', k)));
end
end

% ------------------------------------------------------------ curve data
function CV = curve_data(R)
A = R.A; Q = R.Q; P = R.P;
ng = 120; nAx = 35;
Xg = repmat(R.xmed, nAx*ng, 1);
grid = zeros(nAx, ng);
for k = 1:nAx
    rows = (k-1)*ng + (1:ng);
    g = linspace(A.lo(k), A.hi(k), ng);
    grid(k,:) = g;
    Xg(rows, k) = g';
    if k == 23, Xg(rows, 38) = 1; end
    if k == 21, Xg(rows, 37) = 70; end
    if k == 32, Xg(rows, 39) = 1; end
end
Xalt = Xg;
Xalt((21-1)*ng + (1:ng), 37) = 30;
Xalt((32-1)*ng + (1:ng), 39) = 0;
Xalt((23-1)*ng + (1:ng), 38) = 6;
nd = size(R.V,1);
Cd = zeros(nAx, ng, nd);
for d = 1:nd
    Pd = tt_pstruct(Q, R.V(d,:)');
    [~, C] = tt_model(Xg, Pd);
    for k = 1:nAx, Cd(k,:,d) = C((k-1)*ng + (1:ng), k); end
end
[~, C0] = tt_model(Xg, P);
[~, C1] = tt_model(Xalt, P);
CV = struct('ng', ng, 'grid', grid, 'Cd', Cd, 'C0', C0, 'C1', C1);
end

function curve_grid(outdir, R, CV, axesList, nr, nc, name, w, h)
A = R.A; ng = CV.ng;
f = figure('Visible', 'off');
tl = tiledlayout(f, nr, nc, 'TileSpacing', 'compact', 'Padding', 'compact');
for k = axesList
    ax = nexttile(tl); hold(ax, 'on');
    g = CV.grid(k,:);
    q = prctile(squeeze(CV.Cd(k,:,:))', [5 25 75 95]);
    fill(ax, [g fliplr(g)], [q(1,:) fliplr(q(4,:))], pal('band1'), 'EdgeColor', 'none');
    fill(ax, [g fliplr(g)], [q(2,:) fliplr(q(3,:))], pal('band2'), 'EdgeColor', 'none');
    plot(ax, g, CV.C0((k-1)*ng + (1:ng), k), '-', 'Color', pal('ink'), 'LineWidth', 0.9);
    if any(k == [21 23 32])
        plot(ax, g, CV.C1((k-1)*ng + (1:ng), k), '--', 'Color', pal('verm'), 'LineWidth', 0.9);
    end
    if k ~= 33, xline(ax, R.xstar(k), ':', 'Color', pal('verm'), 'LineWidth', 0.8); end
    yline(ax, 0, '-', 'Color', [0.82 0.82 0.82], 'LineWidth', 0.3);
    title(ax, {sprintf('%d  %s', k, A.label{k}), sprintf('\\rm\\fontsize{4.5}%s', wlabel(R, k))}, ...
        'FontWeight', 'bold', 'FontSize', 5.5, 'Interpreter', 'tex');
    xlabel(ax, A.unit{k}, 'FontSize', 4.5, 'Interpreter', 'none');
    xlim(ax, [g(1) g(end)]);
    if k == 12, set(ax, 'XScale', 'log'); xlim(ax, [1000 30000]); xticks(ax, [1e3 3e3 1e4 3e4]); xticklabels(ax, {'1k','3k','10k','30k'}); end
    if k == 14, xticks(ax, [0 1]); xticklabels(ax, {'no','yes'}); end
    if k == 21, lbl2(ax, 'win 70%', 'win 30%', [0.03 0.92], [0.03 0.12]); end
    if k == 23, lbl2(ax, 'war/history', 'romantasy', [0.45 0.85], [0.45 0.15]); end
    if k == 32, lbl2(ax, 'side won', 'side lost', [0.40 0.90], [0.40 0.15]); end
    if k == 33, text(ax, 0.5, 0.92, 'unresolved', 'Units', 'normalized', 'HorizontalAlignment', 'center', ...
            'Color', pal('grey'), 'FontSize', 5, 'FontAngle', 'italic'); end
    set(ax, 'FontSize', 4.5);
end
ylabel(tl, 'Contribution w_i f_i(x_i) (ngE)', 'FontSize', 6);
savefig_(f, outdir, name, w, h);
end

function lbl2(ax, a, b, pa, pb)
text(ax, pa(1), pa(2), a, 'Units', 'normalized', 'Color', pal('ink'), 'FontSize', 4.5);
text(ax, pb(1), pb(2), b, 'Units', 'normalized', 'Color', pal('verm'), 'FontSize', 4.5);
end

% ------------------------------------------------------- nonconvexity
function fig2_nonconvexity(outdir, R)
P = R.P; xs = R.xstar; xs(33) = 50;
f = figure('Visible', 'off');
tl = tiledlayout(f, 1, 2, 'TileSpacing', 'loose', 'Padding', 'compact');
% (a) chain x nonchalance
ax = nexttile(tl); hold(ax, 'on');
c = linspace(0, 15, 151); n = linspace(0, 100, 151);
[Cg, Ng] = meshgrid(c, n);
X = repmat(xs, numel(Cg), 1);
X(:,19) = Cg(:); X(:,6) = Ng(:);
T = reshape(tt_model(X, P), size(Cg));
contourf(ax, Cg, Ng, T, 18, 'LineColor', 'none');
contour(ax, Cg, Ng, T, 9, 'LineColor', [1 1 1]*0.97, 'LineWidth', 0.3);
colormap(ax, seq_cmap(256));
cb = colorbar(ax); cb.Label.String = 'T (ngE)'; cb.FontSize = 5;
plot(ax, xs(19), xs(6), 'p', 'MarkerSize', 7, 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'w', 'LineWidth', 0.4);
text(ax, xs(19) + 0.6, xs(6) - 5, 'x^*', 'Color', 'w', 'FontSize', 6, 'FontWeight', 'bold');
[~, im] = max(T, [], 1);
plot(ax, c, smoothdata(n(im), 'gaussian', 31), '--', 'Color', 'w', 'LineWidth', 0.7);
text(ax, 12.4, n(im(end)) - 9, 'ridge', 'Color', 'w', 'FontSize', 5, 'HorizontalAlignment', 'center');
xlabel(ax, 'Chain size (mm)'); ylabel(ax, 'Nonchalance (0 chalant, 100 nonchalant)');
panel_label(ax, 'a');
% (b) frugality slice
ax = nexttile(tl); hold(ax, 'on');
g = linspace(0, 80, 401);
X = repmat(xs, numel(g), 1); X(:,18) = g';
T = tt_model(X, P);
plot(ax, g, T, '-', 'Color', pal('ink'), 'LineWidth', 1);
xl = R.local.x(18);
Xl = xs; Xl(18) = xl; Tl = tt_model(Xl, P);
plot(ax, xl, Tl, 'o', 'MarkerSize', 5, 'MarkerFaceColor', pal('blue'), 'MarkerEdgeColor', 'w');
plot(ax, xs(18), R.Tstar, 'p', 'MarkerSize', 8, 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'w');
text(ax, xl + 2, Tl + 0.6, {'local SQP endpoint', 'from population median'}, 'FontSize', 5, 'Color', pal('blue'));
text(ax, xs(18) - 2, R.Tstar + 0.6, 'global optimum', 'FontSize', 5, 'Color', pal('verm'), 'HorizontalAlignment', 'right');
xlabel(ax, 'Frugality (savings rate, %)'); ylabel(ax, 'T (ngE), other axes at x^*');
yl = ylim(ax); ylim(ax, [yl(1) R.Tstar + 3]);
panel_label(ax, 'b');
savefig_(f, outdir, 'fig2_nonconvexity', 183, 62);
end

function cm = seq_cmap(n)
a = [0.96 0.97 0.99]; b = pal('band2'); c = pal('blue'); d = pal('ink');
t = linspace(0, 1, n)';
cm = interp1([0 0.35 0.7 1], [a; b; c; d], t);
end

% ------------------------------------------------------ optimum profile
function fig3_profile(outdir, R)
A = R.A;
groups = {'Body', 1:5; 'Vibe', 6:13; 'Lifestyle and drip', 14:20; 'Mind, online and status', 21:35};
cols = 1:35;
uo = tt_unit(R.xstar(cols), cols, A);
um = tt_unit(R.xmed(cols), cols, A);
f = figure('Visible', 'off');
ax = axes(f, 'Position', [0.40 0.06 0.56 0.90]); hold(ax, 'on');
y = 0; ticks = []; labs = {};
for gi = 1:size(groups,1)
    y = y + 1.1;
    text(ax, -0.03, y, groups{gi,1}, 'FontWeight', 'bold', 'FontSize', 6, 'HorizontalAlignment', 'right', 'Units', 'data');
    for k = groups{gi,2}
        y = y + 1;
        ticks(end+1) = y; labs{end+1} = sprintf('%d %s', k, A.label{k}); %#ok<AGROW>
        plot(ax, [0 1], [y y], '-', 'Color', [0.93 0.93 0.93], 'LineWidth', 0.3);
        if k == 33
            text(ax, 0.5, y, 'unresolved', 'Color', pal('grey'), 'FontAngle', 'italic', 'FontSize', 5.5, 'HorizontalAlignment', 'center');
            continue
        end
        plot(ax, [um(k) uo(k)], [y y], '-', 'Color', [0.6 0.6 0.6], 'LineWidth', 0.6);
        plot(ax, um(k), y, 'o', 'MarkerSize', 3.2, 'MarkerFaceColor', pal('grey'), 'MarkerEdgeColor', 'w', 'LineWidth', 0.3);
        plot(ax, uo(k), y, 'o', 'MarkerSize', 3.8, 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'w', 'LineWidth', 0.3);
    end
end
set(ax, 'YDir', 'reverse', 'YTick', ticks, 'YTickLabel', labs, 'TickLabelInterpreter', 'none', 'FontSize', 5.2, 'TickLength', [0 0]);
xlim(ax, [-0.02 1.02]); ylim(ax, [0.5 y + 0.8]);
xticks(ax, 0:0.25:1); xticklabels(ax, {'min', '', 'mid', '', 'max'});
xlabel(ax, 'Position on axis range');
h1 = plot(ax, NaN, NaN, 'o', 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'w', 'MarkerSize', 4);
h2 = plot(ax, NaN, NaN, 'o', 'MarkerFaceColor', pal('grey'), 'MarkerEdgeColor', 'w', 'MarkerSize', 4);
legend(ax, [h1 h2], {'\itH. t. optimus\rm (x^*)', 'Population median'}, 'Location', 'southoutside', ...
    'Orientation', 'horizontal', 'Box', 'off', 'FontSize', 5.5);
savefig_(f, outdir, 'fig4_optimum_profile', 89, 150);
end

% ------------------------------------------------------------- solvers
function fig4_solvers(outdir, R)
S = R.solvers;
cols = {pal('verm'), pal('blue'), pal('green'), pal('orange'), pal('purple')};
f = figure('Visible', 'off');
tl = tiledlayout(f, 1, 2, 'TileSpacing', 'loose', 'Padding', 'compact');
ax = nexttile(tl); hold(ax, 'on');
hs = gobjects(numel(S),1);
for s = numel(S):-1:1
    tr = S(s).trace;
    hs(s) = stairs(ax, tr(:,1), tr(:,2), '-', 'Color', cols{s}, 'LineWidth', 0.9 + 0.5*(s==1));
end
yline(ax, R.Tstar, ':', 'Color', [0.3 0.3 0.3]);
hr = yline(ax, R.relax.Ttrue, '--', 'Color', pal('ink'), 'LineWidth', 0.6);
set(ax, 'XScale', 'log'); xlim(ax, [1 1e7]);
xticks(ax, 10.^(0:7));
xlabel(ax, 'Model evaluations'); ylabel(ax, 'Best T found (ngE)');
lo = min(cellfun(@(t) t(1,2), {S.trace}));
ylim(ax, [max(lo, R.Tstar - 600) R.Tstar + 30]);
lg = legend(ax, [hs; hr], [{S.name}, {'Convex surrogate'}], 'Box', 'off', 'FontSize', 5);
lg.Layout.Tile = 'east';
panel_label(ax, 'a');
ax = nexttile(tl); hold(ax, 'on');
vals = [[S.T], R.relax.Ttrue];
names = [{S.name}, {'Convex surrogate'}];
secs = [[S.seconds], R.relax.seconds];
for s = 1:numel(vals)
    c = pal('ink'); if s <= numel(S), c = cols{s}; end
    plot(ax, [min(vals) - 25, vals(s)], [s s], '-', 'Color', [0.9 0.9 0.9], 'LineWidth', 0.4);
    plot(ax, vals(s), s, 'o', 'MarkerSize', 5, 'MarkerFaceColor', c, 'MarkerEdgeColor', 'w');
    text(ax, vals(s) + 3, s - 0.28, sprintf('%.1f', vals(s)), 'FontSize', 5, 'FontWeight', 'bold');
    text(ax, vals(s) + 3, s + 0.22, sprintf('%s s', fmt_sec(secs(s))), 'FontSize', 4.6, 'Color', pal('grey'));
end
plot(ax, R.relax.qmax, numel(vals), '|', 'MarkerSize', 7, 'Color', pal('grey'), 'LineWidth', 1);
text(ax, R.relax.qmax, numel(vals) + 0.55, 'surrogate''s own max', 'FontSize', 4.5, 'Color', pal('grey'), 'HorizontalAlignment', 'center');
xline(ax, R.Tstar, ':', 'Color', [0.3 0.3 0.3]);
set(ax, 'YTick', 1:numel(vals), 'YTickLabel', names, 'YDir', 'reverse', 'TickLength', [0 0]);
xlim(ax, [min(vals) - 25, R.Tstar + 35]); ylim(ax, [0.4 numel(vals) + 0.9]);
xlabel(ax, 'T at returned solution (ngE); wall-clock time in grey');
panel_label(ax, 'b');
savefig_(f, outdir, 'fig3_solver_comparison', 183, 64);
end

function s = fmt_sec(x)
if x < 1, s = sprintf('%.2f', x); elseif x < 100, s = sprintf('%.1f', x); else, s = sprintf('%.0f', x); end
end

% ---------------------------------------------------------- population
function fig5_population(outdir, R)
T = R.Tpop;
f = figure('Visible', 'off');
ax = axes(f); hold(ax, 'on');
edges = linspace(floor(prctile(T, 0.2)/10)*10, ceil(max(T)/10)*10, 70);
histogram(ax, T, edges, 'Normalization', 'pdf', 'FaceColor', pal('fill'), 'EdgeColor', 'w', 'LineWidth', 0.2, 'FaceAlpha', 1);
[fk, xk] = ksdensity(T); plot(ax, xk, fk, '-', 'Color', pal('ink'));
yl = ylim(ax);
pm = median(T);
xline(ax, pm, ':', 'Color', pal('grey'));
text(ax, pm, yl(2)*1.02, 'median T', 'FontSize', 5, 'Color', pal('grey'), 'HorizontalAlignment', 'center', 'VerticalAlignment', 'bottom');
tm = R.tests(1);
xline(ax, tm.T, '--', 'Color', pal('blue'), 'LineWidth', 0.9);
text(ax, tm.T + 6, yl(2)*0.80, {'all-median man', sprintf('%.1f ngE, above %.1f%%', tm.T, tm.pct)}, 'FontSize', 5, 'Color', pal('blue'));
xline(ax, R.Tstar, '-', 'Color', pal('verm'), 'LineWidth', 1.2);
text(ax, R.Tstar - 6, yl(2)*0.55, {'\itH. t. optimus', sprintf('\\rm%.1f ngE', R.Tstar)}, ...
    'HorizontalAlignment', 'right', 'FontSize', 5.5, 'Color', pal('verm'));
xlim(ax, [edges(1) R.Tstar + 30]);
xlabel(ax, 'Total testosterone T(x) (ngE)'); ylabel(ax, 'Density');
savefig_(f, outdir, 'fig5_population', 89, 60);
end

% -------------------------------------------------------------- axis 33
function fig6_axis33(outdir, R)
S = R.solvers;
cols = {pal('verm'), pal('blue'), pal('green'), pal('orange'), pal('purple')};
f = figure('Visible', 'off');
ax = axes(f, 'Position', [0.27 0.30 0.68 0.62]); hold(ax, 'on');
for s = 1:numel(S)
    plot(ax, [0 100], [s s], '-', 'Color', [0.92 0.92 0.92], 'LineWidth', 0.4);
    plot(ax, S(s).x(33), s, 'o', 'MarkerSize', 5, 'MarkerFaceColor', cols{s}, 'MarkerEdgeColor', 'w');
    text(ax, S(s).x(33), s - 0.42, sprintf('%.1f', S(s).x(33)), 'FontSize', 4.8, 'HorizontalAlignment', 'center');
end
set(ax, 'YTick', 1:numel(S), 'YTickLabel', {S.name}, 'YDir', 'reverse', 'TickLength', [0 0]);
xlim(ax, [0 100]); ylim(ax, [0.3 numel(S) + 0.5]);
xticks(ax, [0 50 100]); xticklabels(ax, {'0 (pro-life)', '50', '100 (pro-choice)'});
xlabel(ax, 'Axis 33 value returned at nominal parameters');
savefig_(f, outdir, 'fig6_axis33', 89, 42);
end

% ----------------------------------------------------- ED: interactions
function ed2_interactions(outdir, R)
I = R.I; P = R.P;
short = containers.Map('KeyType', 'double', 'ValueType', 'char');
names = {1,'Cranial size';2,'Penis size';3,'Body hair';4,'Shaving';5,'Skincare';6,'Nonchalance'; ...
    7,'Chad';9,'Chiller';11,'Quietness';12,'Talkativeness';13,'Vulnerability';14,'Horses';15,'Grilling'; ...
    16,'Cooking';17,'Driving speed';19,'Chain size';20,'Jewellery';24,'Podcasts';27,'Vocabulary usage';29,'Being online';36,'Low voice pitch'};
for i = 1:size(names,1), short(names{i,1}) = names{i,2}; end
v = zeros(height(I),1); lab = cell(height(I),1);
for k = 1:height(I)
    v(k) = I.sign(k) * P.(I.gamma{k});
    lab{k} = sprintf('%s \\times %s', short(I.colA(k)), short(I.colB(k)));
end
[~, o] = sort(abs(v), 'descend');
v = v(o); lab = lab(o); req = I.required(o);
f = figure('Visible', 'off');
ax = axes(f, 'Position', [0.36 0.12 0.58 0.84]); hold(ax, 'on');
for k = 1:numel(v)
    c = pal('blue'); if v(k) > 0, c = pal('verm'); end
    barh(ax, k, v(k), 0.62, 'FaceColor', c, 'EdgeColor', 'none');
    ha = 'left'; dx = 0.8; if v(k) < 0, ha = 'right'; dx = -0.8; end
    text(ax, v(k) + dx, k, sprintf('%+g', v(k)), 'FontSize', 5, 'HorizontalAlignment', ha);
end
xline(ax, 0, '-', 'Color', [0.3 0.3 0.3], 'LineWidth', 0.5);
lab(~req) = cellfun(@(s) [s ' ' char(8224)], lab(~req), 'UniformOutput', false);
set(ax, 'YTick', 1:numel(v), 'YTickLabel', lab, 'YDir', 'reverse', 'TickLength', [0 0], 'FontSize', 5.5);
xlim(ax, [-50 35]); ylim(ax, [0.4 numel(v) + 0.6]);
xlabel(ax, 'Signed interaction strength \gamma_{ij} (ngE)');
savefig_(f, outdir, 'ed2_interactions', 120, 70);
end

% --------------------------------------------------- ED: Monte Carlo
function ed3_montecarlo(outdir, R)
A = R.A; mc = R.mc; nAx = 35;
f = figure('Visible', 'off');
tl = tiledlayout(f, 1, 2, 'TileSpacing', 'loose', 'Padding', 'compact');
ax = nexttile(tl); hold(ax, 'on');
q = prctile(mc.T, [5 50 95]);
histogram(ax, mc.T, 50, 'Normalization', 'pdf', 'FaceColor', pal('fill'), 'EdgeColor', 'w', 'LineWidth', 0.2, 'FaceAlpha', 1);
yl = ylim(ax);
patch(ax, [q(1) q(3) q(3) q(1)], [0 0 yl(2) yl(2)], pal('band1'), 'FaceAlpha', 0.5, 'EdgeColor', 'none');
uistack(findobj(ax, 'Type', 'histogram'), 'top');
xline(ax, q(2), '-', 'Color', pal('ink'));
xline(ax, R.Tstar, '--', 'Color', pal('verm'), 'LineWidth', 1);
text(ax, R.Tstar, yl(2)*0.95, ' nominal T^*', 'Color', pal('verm'), 'FontSize', 5);
xlabel(ax, 'T(x^*) across prior draws (ngE)'); ylabel(ax, 'Density');
panel_label(ax, 'a');
ax = nexttile(tl); hold(ax, 'on');
U = tt_unit(mc.x(:,1:nAx), 1:nAx, A);
xs = tt_unit(R.xstar(1:nAx), 1:nAx, A);
rng(1);
for k = 1:nAx
    if k == 33 || k == 18
        jit = (rand(size(U,1),1) - 0.5)*0.5;
        c = pal('grey'); if k == 18, c = pal('blue'); end
        scatter(ax, U(:,k), k + jit, 1.5, c, 'filled', 'MarkerFaceAlpha', 0.3);
        if k == 18, plot(ax, xs(k), k, 'd', 'MarkerSize', 2.6, 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'none'); end
        continue
    end
    p = prctile(U(:,k), [5 25 50 75 95]);
    plot(ax, [p(1) p(5)], [k k], '-', 'Color', pal('blue'), 'LineWidth', 0.6);
    plot(ax, [p(2) p(4)], [k k], '-', 'Color', pal('blue'), 'LineWidth', 2.2);
    plot(ax, xs(k), k, 'd', 'MarkerSize', 2.6, 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'none');
end
set(ax, 'YDir', 'reverse', 'YTick', 1:nAx, 'YTickLabel', arrayfun(@(k) sprintf('%d %s', k, A.label{k}), 1:nAx, 'UniformOutput', false), ...
    'FontSize', 4.5, 'TickLabelInterpreter', 'none');
xlim(ax, [-0.02 1.02]); ylim(ax, [0.3 nAx + 0.7]);
xlabel(ax, 'Optimal value x^*_i (fraction of axis range)');
panel_label(ax, 'b');
savefig_(f, outdir, 'ed3_optimum_distribution', 183, 105);
end

% -------------------------------------------------------- ED: Sobol
function ed4_sobol(outdir, R)
S = R.sobol;
[~, o] = sort(S.ST, 'descend');
S = S(o,:);
n = height(S);
f = figure('Visible', 'off');
ax = axes(f, 'Position', [0.07 0.36 0.91 0.58]); hold(ax, 'on');
for k = 1:n
    c = pal('ink'); if k > 10, c = [0.72 0.74 0.78]; end
    bar(ax, k, S.ST(k), 0.7, 'FaceColor', c, 'EdgeColor', 'none');
    plot(ax, [k k], [S.ST_lo(k) S.ST_hi(k)], '-', 'Color', [0.45 0.45 0.45], 'LineWidth', 0.4);
end
h1 = plot(ax, 1:n, max(S.S1, 0), 'o', 'MarkerSize', 2.6, 'MarkerFaceColor', pal('verm'), 'MarkerEdgeColor', 'none');
h0 = bar(ax, NaN, NaN, 'FaceColor', pal('ink'), 'EdgeColor', 'none');
set(ax, 'XTick', 1:n, 'XTickLabel', arrayfun(@(k) sprintf('%s (%d)', S.label{k}, S.axis(k)), 1:n, 'UniformOutput', false), ...
    'FontSize', 5, 'TickLabelInterpreter', 'none', 'TickLength', [0 0]);
xtickangle(ax, 60);
xlim(ax, [0.3 n + 0.7]);
ylabel(ax, 'Sobol index');
legend(ax, [h0 h1], {'Total-order S_{T,i} (top 10 dark)', 'First-order S_i'}, 'Location', 'northeast', 'Box', 'off');
savefig_(f, outdir, 'ed4_sobol_sensitivity', 183, 80);
end

% ------------------------------------------------------- ED: priors
function ed5_priors(outdir, R)
Q = R.Q; V = R.V;
keys = {'w2','mu1','sR1','mu6','w7','w14','m18','mu26','w31','w33','mu35','a35'};
f = figure('Visible', 'off');
tl = tiledlayout(f, 3, 4, 'TileSpacing', 'compact', 'Padding', 'compact');
for i = 1:numel(keys)
    k = find(strcmp(Q.name, keys{i}));
    ax = nexttile(tl); hold(ax, 'on');
    v = V(:,k);
    histogram(ax, v, 40, 'Normalization', 'pdf', 'FaceColor', pal('fill'), 'EdgeColor', 'w', 'LineWidth', 0.2, 'FaceAlpha', 1);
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
savefig_(f, outdir, 'ed5_prior_distributions', 183, 100);
end

% ------------------------------------------------------------ og image
function og_image(path, R)
f = figure('Visible', 'off', 'Units', 'inches', 'Position', [1 1 12 6.3], 'Color', 'w');
set(f, 'PaperUnits', 'inches', 'PaperSize', [12 6.3], 'PaperPosition', [0 0 12 6.3]);
annotation(f, 'textbox', [0.05 0.70 0.90 0.25], 'String', ...
    {'Global optimization of the male testosterone landscape', 'reveals a nonconvex frontier of masculinity'}, ...
    'EdgeColor', 'none', 'FontName', 'Georgia', 'FontSize', 26, 'FontWeight', 'bold', 'Color', pal('ink'));
annotation(f, 'textbox', [0.05 0.60 0.90 0.08], 'String', ...
    sprintf('T(x*) = %.1f ngE   ·   10,000 synthetic men   ·   35 axes   ·   take the assessment', R.Tstar), ...
    'EdgeColor', 'none', 'FontName', 'Helvetica', 'FontSize', 15, 'Color', pal('grey'));
ax = axes(f, 'Position', [0.06 0.12 0.88 0.42]); hold(ax, 'on');
T = R.Tpop;
edges = linspace(prctile(T, 0.5), R.Tstar + 20, 80);
histogram(ax, T, edges, 'FaceColor', pal('fill'), 'EdgeColor', 'w', 'FaceAlpha', 1);
xline(ax, R.Tstar, '-', 'Color', pal('verm'), 'LineWidth', 3);
text(ax, R.Tstar - 8, max(ylim(ax))*0.7, 'Homo testosteronicus optimus', 'FontSize', 15, 'FontAngle', 'italic', ...
    'Color', pal('verm'), 'HorizontalAlignment', 'right');
set(ax, 'YColor', 'none', 'FontSize', 12, 'Box', 'off');
xlabel(ax, 'Total testosterone (ngE)', 'FontSize', 13);
print(f, path, '-dpng', '-r100');
close(f);
end

% ------------------------------------------------------------------------
function fig_radar(outdir, R)
%FIG_RADAR Spider diagram: Homo testosteronicus optimus against the
%   population median on all 35 axes, each as a fraction of its range
%   (talkativeness on a log scale, as in TT_UNIT). Axis 33 is unresolved:
%   its spoke is dotted and the optimum polygon skips it.
A = R.A; nAx = 35; cols = 1:nAx;
r_opt = tt_unit(R.xstar(cols), cols, A);
r_med = tt_unit(R.xmed(cols), cols, A);
th = pi/2 - 2*pi*(0:nAx-1)/nAx;
f = figure('Visible', 'off');
ax = axes(f, 'Position', [0.02 0.08 0.96 0.9]); hold(ax, 'on'); axis(ax, 'equal', 'off');
xlim(ax, [-1.62 1.62]); ylim(ax, [-1.62 1.62]);
for rr = 0.25:0.25:1
    plot(ax, rr*cos(linspace(0,2*pi,200)), rr*sin(linspace(0,2*pi,200)), '-', 'Color', [0.88 0.88 0.88], 'LineWidth', 0.4);
end
for k = 1:nAx
    ls = '-'; if k == 33, ls = ':'; end
    plot(ax, [0 cos(th(k))], [0 sin(th(k))], ls, 'Color', [0.85 0.85 0.85], 'LineWidth', 0.4);
    lab = sprintf('%d %s', k, A.label{k});
    % labels run along the spoke, flipped on the left half so they read left to right
    deg = rad2deg(th(k)); ha = 'left';
    if cos(th(k)) < -1e-9, deg = deg + 180; ha = 'right'; end
    col = pal('ink'); if k == 33, col = pal('grey'); lab = [lab ' (unresolved)']; end
    text(ax, 1.04*cos(th(k)), 1.04*sin(th(k)), lab, 'HorizontalAlignment', ha, 'VerticalAlignment', 'middle', ...
        'Rotation', deg, 'FontSize', 6, 'Color', col, 'Interpreter', 'none');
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
    'Location', 'southoutside', 'Box', 'off', 'FontSize', 6.5, 'Orientation', 'horizontal');
savefig_(f, outdir, 'fig4b_radar', 150, 150);
end

function [x, y] = close_poly(r, th)
ok = ~isnan(r);   % unresolved spokes are skipped (polygon joins neighbours)
x = r(ok).*cos(th(ok)); y = r(ok).*sin(th(ok));
x(end+1) = x(1); y(end+1) = y(1);
end
