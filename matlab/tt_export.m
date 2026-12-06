function tt_export(root, R)
%TT_EXPORT Write CSVs (data/), JSON for the website (docs/model.json), and
%   LaTeX macros/tables for the paper (paper/generated/). The website and
%   the paper therefore read identical numbers.
A = R.A; Q = R.Q; P = R.P; I = R.I;
dd = fullfile(root, 'data');
gd = fullfile(root, 'paper', 'generated');
if ~exist(gd, 'dir'), mkdir(gd); end
keys = A.key';

% ---------------------------------------------------------------- CSVs
writetable(A(:, {'col','axis','key','label','unit','lo','hi','type','popA','popB'}), fullfile(dd, 'axes.csv'));
writetable(Q(:, {'name','axis','dist','a','b','nominal','role','source'}), fullfile(dd, 'priors.csv'));
writetable(I, fullfile(dd, 'interactions.csv'));
writetable(array2table(R.V, 'VariableNames', Q.name'), fullfile(dd, 'parameter_draws.csv'));
pop = array2table(R.X, 'VariableNames', keys);
pop.T = R.Tpop;
writetable(pop, fullfile(dd, 'population.csv'));
od = array2table(R.mc.x, 'VariableNames', keys(1:37));
od.genre = R.mc.genre; od.T = R.mc.T; od.start_agreement = R.mc.agree;
writetable(od, fullfile(dd, 'optimum_distribution.csv'));
writetable(R.sobol, fullfile(dd, 'sensitivity_sobol.csv'));
writetable(array2table(R.copula, 'VariableNames', keys, 'RowNames', keys), fullfile(dd, 'copula_correlation.csv'), 'WriteRowNames', true);
S = R.solvers;
sv = table(string({S.name})', [S.T]', [S.seconds]', [S.evals]', [S.exitflag]', ...
    'VariableNames', {'solver','T','seconds','evaluations','exitflag'});
sv = [sv; table("ConvexSurrogate", R.relax.Ttrue, R.relax.seconds, NaN, NaN, 'VariableNames', sv.Properties.VariableNames)];
writetable(sv, fullfile(dd, 'solver_results.csv'));
xs = array2table(reshape([S.x], 37, [])', 'VariableNames', keys(1:37));
xs.solver = string({S.name})';
writetable(xs, fullfile(dd, 'solver_optima.csv'));
tr = [];
for s = 1:numel(S)
    t = S(s).trace;
    tr = [tr; table(repmat(string(S(s).name), size(t,1), 1), t(:,1), t(:,2), t(:,3), ...
        'VariableNames', {'solver','evaluations','bestT','seconds'})]; %#ok<AGROW>
end
writetable(tr, fullfile(dd, 'solver_convergence.csv'));
tp = R.tests;
tt = table(string({tp.name})', [tp.T]', [tp.pct]', string({tp.archetype})', 'VariableNames', {'profile','T','percentile','archetype'});
writetable(tt, fullfile(dd, 'test_profiles.csv'));

% ---------------------------------------------------------------- JSON
md = java.security.MessageDigest.getInstance('SHA-256');
md.update(uint8(jsonencode(P)));
hb = typecast(md.digest(), 'uint8');
phash = lower(reshape(dec2hex(hb(1:6))', 1, []));
J.meta = struct('title', 'Global optimization of the male testosterone landscape', ...
    'units', 'ngE (nanogram-per-decilitre equivalents)', 'seed', R.seed, ...
    'generated', char(datetime('now', 'TimeZone', 'UTC', 'Format', 'yyyy-MM-dd''T''HH:mm:ss''Z''')), ...
    'matlab', version);
ax = struct([]);
for j = 1:height(A)
    ax(j).col = A.col(j); ax(j).axis = A.axis(j); ax(j).key = A.key{j};
    ax(j).label = A.label{j}; ax(j).unit = A.unit{j}; ax(j).lo = A.lo(j); ax(j).hi = A.hi(j);
    ax(j).step = A.step(j); ax(j).type = A.type{j};
    ax(j).median = R.xmed(j);
    ax(j).default = R.xdef(j);
    if j <= 37, ax(j).optimum = R.xstar(j); else, ax(j).optimum = []; end
end
ax(33).optimum = [];   % unresolved
ax(38).optimum = 1;
J.axes = ax;
J.genres = tt_genre_names();
J.params = P;
J.interactions = table2struct(I);
J.optimum = struct('x', {num2cell(R.xstar)}, 'T', R.Tstar, 'genre', 1, 'shadowPriceWife', R.shadowWife);
J.optimum.x{33} = [];
Ts = sort(R.Tpop);
J.population = struct('N', numel(Ts), 'sortedT', Ts', 'median', median(Ts));
H = R.H;
J.archetypes = struct('name', {H.name}, 'description', {H.description}, 'x', cellfun(@(v) num2cell(v), {H.x}, 'UniformOutput', false));
for k = 1:numel(H)
    J.archetypes(k).T = tt_model(H(k).x, P);
    J.archetypes(k).def = num2cell(H(k).def, 2);
    J.archetypes(k).share = R.archDist(k);
end
J.archetypeMatch = struct('tau', 0.15, 'theta', 0.26);
J.quiz = R.quiz;
J.trip = R.trip;
J.nearOptimal = struct('axis', num2cell(1:35)', 'lo', num2cell(R.nearopt(:,1)), 'hi', num2cell(R.nearopt(:,2)));
J.meta.paramHash = phash;
J.meta.cornerAxes = R.cornerAxes;
qmc = prctile(R.mc.T, [5 95]);
J.summary = struct('Tstar', R.Tstar, 'Tmedian', median(R.Tpop), 'ratio', R.Tstar/median(R.Tpop), ...
    'medianManT', R.tests(1).T, 'medianManPct', R.tests(1).pct, 'wifeCost10', 10*R.shadowWife, ...
    'surrogateT', R.relax.Ttrue, 'surrogateGap', R.relax.gap, 'mcLo', qmc(1), 'mcHi', qmc(2), ...
    'nCorner', numel(R.cornerAxes), 'nParams', height(Q), 'nInteractions', height(I));
J.tests = struct('name', {tp.name}, 'x', cellfun(@(v) num2cell(v), {tp.x}, 'UniformOutput', false), ...
    'T', {tp.T}, 'percentile', {tp.pct}, 'archetype', {tp.archetype}, 'archetypeWeights', cellfun(@(w) num2cell(w(:)'), {tp.aw}, 'UniformOutput', false), ...
    'gaps', cellfun(@(g) num2cell(g), {tp.gaps}, 'UniformOutput', false));
txt = jsonencode(J, 'PrettyPrint', true, 'ConvertInfAndNaN', true);
fid = fopen(fullfile(root, 'docs', 'model.json'), 'w'); fwrite(fid, txt); fclose(fid);

% ---------------------------------------------------------------- LaTeX
f = fopen(fullfile(gd, 'results.tex'), 'w');
m = @(name, val) fprintf(f, '\\newcommand{\\%s}{%s}\n', name, val);
V = tt_vocab(); m('NvocabPool', sprintf('%d', numel(V.pool))); m('NvocabItems', sprintf('%d', V.n));
m('NtripSelf', sprintf('%d', numel(R.trip.selfCols))); m('NtripPeer', sprintf('%d', numel(R.trip.peerCols))); m('NtripPlayers', sprintf('%d', numel(R.trip.players))); m('NtripRecord', sprintf('%d', numel(R.trip.recordCols)));
m('Tstar', sprintf('%.1f', R.Tstar));
m('Tmed', sprintf('%.1f', median(R.Tpop)));
m('Tpfive', sprintf('%.1f', prctile(R.Tpop, 5)));
m('Tpninetyfive', sprintf('%.1f', prctile(R.Tpop, 95)));
m('Tpopmax', sprintf('%.1f', max(R.Tpop)));
m('Tratio', sprintf('%.2f', R.Tstar/median(R.Tpop)));
m('Tz', sprintf('%.1f', (R.Tstar - mean(R.Tpop))/std(R.Tpop)));
m('NpopAbove', sprintf('%d', sum(R.Tpop >= R.Tstar)));
m('ShadowWife', sprintf('%.3f', R.shadowWife));
m('ShadowWifeTen', sprintf('%.2f', 10*R.shadowWife));
m('RelaxT', sprintf('%.1f', R.relax.Ttrue));
m('RelaxQ', sprintf('%.1f', R.relax.qmax));
m('RelaxGap', sprintf('%.1f', R.relax.gap));
m('RelaxGapPct', sprintf('%.1f', R.relax.gapPct));
m('RelaxRsq', sprintf('%.3f', R.relax.R2));
m('RelaxRsqC', sprintf('%.3f', R.relax.R2concave));
m('RelaxNpos', sprintf('%d', R.relax.nPosEig));
nm = {'GS','MS','GA','PSO','SO'};
for s = 1:numel(S)
    m(['T' nm{s}], sprintf('%.1f', S(s).T));
    m(['Sec' nm{s}], sprintf('%.1f', S(s).seconds));
    m(['Ev' nm{s}], fmtint(S(s).evals));
    m(['Gap' nm{s}], sprintf('%.1f', R.Tstar - S(s).T));
    m(['Xstance' nm{s}], sprintf('%.1f', S(s).x(33)));
end
q = prctile(R.mc.T, [5 50 95]);
m('MCn', fmtint(numel(R.mc.T)));
m('MCTlo', sprintf('%.1f', q(1))); m('MCTmed', sprintf('%.1f', q(2))); m('MCThi', sprintf('%.1f', q(3)));
m('MCsec', sprintf('%.0f', R.mc.seconds));
m('MCstanceLow', sprintf('%.1f', 100*mean(R.mc.x(:,33) < 5)));
m('MCstanceHigh', sprintf('%.1f', 100*mean(R.mc.x(:,33) > 95)));
m('MCstanceMid', sprintf('%.1f', 100*mean(R.mc.x(:,33) >= 5 & R.mc.x(:,33) <= 95)));
m('MCstanceSD', sprintf('%.1f', std(R.mc.x(:,33))));
m('MCwthreeSD', sprintf('%.1f', std(R.V(1:numel(R.mc.T), strcmp(Q.name, 'w33')))));
m('MChorses', sprintf('%.1f', 100*mean(R.mc.x(:,14) > 0.5)));
m('MCspike', sprintf('%.1f', 100*mean(abs(R.mc.x(:,35) - R.V(1:numel(R.mc.T), strcmp(Q.name,'mu35'))) < 3)));
m('MCwife', sprintf('%.1f', 100*mean(abs(R.mc.x(:,31) - 90) < 1e-3)));
m('MCagree', sprintf('%.1f', 100*mean(R.mc.agree)));
m('MCfrugHigh', sprintf('%.1f', 100*mean(R.mc.x(:,18) > 40)));
m('LocalT', sprintf('%.1f', R.local.T));
m('LocalGap', sprintf('%.1f', R.Tstar - R.local.T));
m('LocalFrug', sprintf('%.0f', R.local.x(18)));
m('MCTmean', sprintf('%.1f', mean(R.mc.T)));
m('Nparams', sprintf('%d', height(Q)));
m('Ninteractions', sprintf('%d', height(I)));
Sb = R.sobol;
[~, o] = sort(Sb.ST, 'descend');
for r = 1:5
    m(['SobolAxis' char('A'+r-1)], sprintf('%s', Sb.label{o(r)}));
    m(['SobolST' char('A'+r-1)], sprintf('%.3f', Sb.ST(o(r))));
    m(['SobolSone' char('A'+r-1)], sprintf('%.3f', Sb.S1(o(r))));
end
m('SobolSumSone', sprintf('%.3f', sum(Sb.S1)));
m('SobolStance', sprintf('%.3f', Sb.ST(33)));
m('SobolN', fmtint(Sb.Properties.UserData.evaluations));
% optimum coordinates
for k = 1:37
    if k == 33, continue; end
    m(['X' alpha(k)], sprintf(fmtfor(A.step(k)), R.xstar(k)));
end
m('Gooner', sprintf('%.1f', P.w35 * -1));
m('Ncorner', sprintf('%d', numel(R.cornerAxes)));
m('WifeCostPct', sprintf('%.2f', 100*10*R.shadowWife/R.Tstar));
m('MCwidth', sprintf('%.0f', diff(prctile(R.mc.T, [5 95]))));
m('Narch', sprintf('%d', numel(R.H)));
m('ArchMax', sprintf('%.1f', 100*max(R.archDist)));
m('ArchMin', sprintf('%.1f', 100*min(R.archDist)));
m('ArchMaxName', R.H(find(R.archDist == max(R.archDist), 1)).name);
m('NearPenisLo', sprintf('%.1f', R.nearopt(2,1))); m('NearPenisHi', sprintf('%.1f', R.nearopt(2,2)));
m('NearFictionLo', sprintf('%.0f', R.nearopt(23,1))); m('NearFictionHi', sprintf('%.0f', R.nearopt(23,2)));
m('NearChainLo', sprintf('%.1f', R.nearopt(19,1))); m('NearChainHi', sprintf('%.1f', R.nearopt(19,2)));
m('ParamHash', phash);
for k = 1:numel(tp)
    m(['TestT' alpha(k)], sprintf('%.1f', tp(k).T));
    m(['TestPct' alpha(k)], sprintf('%.2f', tp(k).pct));
end
fclose(f);

% solver table
f = fopen(fullfile(gd, 'solver_table.tex'), 'w');
fprintf(f, '\\begin{tabular}{lrrrr}\n\\toprule\nMethod & $T(x^*)$ (ngE) & Gap & Evaluations & Time (s)\\\\\n\\midrule\n');
for s = 1:numel(S)
    fprintf(f, '%s & %.1f & %.1f & %s & %.1f\\\\\n', S(s).name, S(s).T, R.Tstar - S(s).T, fmtint(S(s).evals), S(s).seconds);
end
fprintf(f, 'Convex surrogate (QP) & %.1f & %.1f & -- & %.2f\\\\\n', R.relax.Ttrue, R.relax.gap, R.relax.seconds);
fprintf(f, '\\bottomrule\n\\end{tabular}\n');
fclose(f);

% prior table (longtable rows)
f = fopen(fullfile(gd, 'prior_table.tex'), 'w');
for k = 1:height(Q)
    switch Q.dist{k}
        case 'Normal',    d = sprintf('$\\mathcal{N}(%g,\\,%g)$', Q.a(k), Q.b(k));
        case 'LogNormal', d = sprintf('$\\log\\mathcal{N}(\\ln %g,\\,%g)$', Q.a(k), Q.b(k));
        case 'Beta',      d = sprintf('$\\mathrm{Beta}(%g,\\,%g)$', Q.a(k), Q.b(k));
    end
    if Q.axis(k) > 0, axs = sprintf('%d', Q.axis(k)); elseif Q.axis(k) == 0, axs = '--'; else, axs = sprintf('I%d', -Q.axis(k)); end
    src = Q.source{k};
    if strcmp(src, 'expert-elicited'), src = 'EEP';
    else
        src = regexprep(src, ' \(retracted\)', '');
        src = ['\cite{' src '}'];
    end
    fprintf(f, '%s & \\texttt{%s} & %s & %s & %s\\\\\n', axs, Q.name{k}, latexesc(Q.role{k}), d, src);
end
fclose(f);

% test profile table
f = fopen(fullfile(gd, 'test_table.tex'), 'w');
fprintf(f, '\\begin{tabular}{lrrl}\n\\toprule\nProfile & $T$ (ngE) & Percentile & Nearest archetype\\\\\n\\midrule\n');
for k = 1:numel(tp)
    fprintf(f, '%s & %.1f & %.2f & %s\\\\\n', ital(latexesc(tp(k).name)), tp(k).T, tp(k).pct, ital(latexesc(tp(k).archetype)));
end
fprintf(f, '\\bottomrule\n\\end{tabular}\n');
fclose(f);

% optimum table
f = fopen(fullfile(gd, 'optimum_table.tex'), 'w');
for k = 1:35
    if k == 33
        v = 'unresolved';
    elseif k == 14
        v = 'yes';
    else
        v = sprintf(fmtfor(A.step(k)), R.xstar(k));
    end
    lab = A.label{k};
    extra = '';
    if k == 11, extra = sprintf('; pitch %.0f Hz', R.xstar(36)); end
    if k == 21, extra = sprintf('; win rate %.0f\\%%', R.xstar(37)); end
    if k == 23, extra = '; war/history'; end
    fprintf(f, '%d & %s & %s%s & %s & %s\\\\\n', k, latexesc(lab), v, extra, nearopt_str(R, A, k), latexesc(A.unit{k}));
end
fclose(f);

% spec sheet (main text): fifteen of the most distinctive optimal values
f = fopen(fullfile(gd, 'spec_table.tex'), 'w');
spec = {1,'Head circumference','%.1f cm'; 2,'Penis size','%.1f cm'; 6,'Nonchalance','%.0f / 100'; ...
    7,'Chud--Chad','%.0f / 100'; 36,'Voice pitch','%.0f Hz'; 12,'Words per day','%.0f'; ...
    13,'Emotional disclosures','%.0f per month'; 14,'Rides horses','yes'; 15,'Grilling','%.0f per week'; ...
    17,'Driving speed','+%.0f mph'; 18,'Savings rate','%.0f\\%%'; 19,'Chain','%.1f mm, no other jewellery'; ...
    21,'Toilet chess','%.0f Elo, 100\\%% wins'; 26,'GPA','%.2f'; 35,'Gooner--retention','%.0f (day 7)'; ...
    31,'Treats wife well','%.0f (constraint)'};
for i = 1:size(spec,1)
    c = spec{i,1}; fm = spec{i,3};
    if contains(fm, '%'), v = sprintf(fm, R.xstar(c)); else, v = fm; end
    fprintf(f, '%s & %s\\\\\n', spec{i,2}, v);
end
fclose(f);

% assessment instrument (Methods) and data/quiz_mapping.csv
Z = R.quiz;
f = fopen(fullfile(gd, 'quiz_table.tex'), 'w');
rows = {};
for i = 1:numel(Z)
    z = Z(i); c = z.cols(1);
    axn = sprintf('%d', A.axis(c)); if c > 35, axn = sprintf('%db', A.axis(c)); end
    switch z.type
        case {'choice', 'stops', 'stance', 'chess'}
            opts = strjoin(arrayfun(@(o) sprintf('%s $\\to$ %s', latexesc(o.label), num2str(o.value)), z.options, 'UniformOutput', false), '; ');
            for o = z.options, rows(end+1,:) = {z.id, A.axis(c), c, z.prompt, o.label, o.value, A.unit{c}}; end %#ok<AGROW>
            if strcmp(z.type, 'chess')
                opts = [opts '. Win rate (21b): ' strjoin(arrayfun(@(o) sprintf('%s $\\to$ %g\\%%', latexesc(o.label), o.value), z.follow.options, 'UniformOutput', false), '; ')]; %#ok<AGROW>
                for o = z.follow.options, rows(end+1,:) = {[z.id '_winrate'], 21, 37, z.follow.prompt, o.label, o.value, A.unit{37}}; end %#ok<AGROW>
            end
            if strcmp(z.type, 'stance'), opts = [opts '. Never scored.']; end %#ok<AGROW>
        case 'mcq'
            opts = 'Five multiple-choice items; value $= 20\times$ correct';
            for n = 0:5, rows(end+1,:) = {z.id, A.axis(c), c, z.prompt, sprintf('%d correct', n), 20*n, A.unit{c}}; end %#ok<AGROW>
        case 'vocab'
            opts = sprintf('%d words drawn from a pool of %d, four definitions each; value $= \\mathrm{round}(100\\times$ correct$/%d)$', z.items.n, numel(z.items.pool), z.items.n);
            for n = 0:z.items.n, rows(end+1,:) = {z.id, A.axis(c), c, z.prompt, sprintf('%d correct', n), round(100*n/z.items.n), A.unit{c}}; end %#ok<AGROW>
        case 'number'
            opts = sprintf('Entered value, clamped to [0, 4]; %s $\\to$ %.2f', z.options.label, z.options.value);
            rows(end+1,:) = {z.id, A.axis(c), c, z.prompt, 'entered value', NaN, A.unit{c}}; %#ok<AGROW>
            rows(end+1,:) = {z.id, A.axis(c), c, z.prompt, z.options.label, z.options.value, A.unit{c}}; %#ok<AGROW>
        case 'fixed'
            opts = 'Not asked; fixed at 90 (hard constraint)';
            rows(end+1,:) = {z.id, A.axis(c), c, z.prompt, z.options.label, z.options.value, A.unit{c}}; %#ok<AGROW>
    end
    fprintf(f, '%s & %s & %s\\\\\n', axn, latexesc(z.prompt), opts);
end
fclose(f);
qm = cell2table(rows, 'VariableNames', {'question','axis','column','prompt','option','value','unit'});
writetable(qm, fullfile(dd, 'quiz_mapping.csv'));

% Break Trip data-collection protocol (paper table and data/trip_protocol.csv)
TI = R.trip.items;
f = fopen(fullfile(gd, 'trip_table.tex'), 'w');
trows = {};
for role = {'self', 'peer', 'record'}
    sel = TI(strcmp({TI.role}, role{1}));
    [~, o] = sort(arrayfun(@(t) t.axis + (t.col > 35)/2, sel)); sel = sel(o);
    for t = sel
        axn = sprintf('%d', t.axis); if t.col > 35, axn = sprintf('%db', t.axis); end
        if strcmp(t.role, 'record')
            how = 'recorded: gooner round robin, value $= 10\times$ losses';
        elseif strcmp(t.kind, 'quiz')
            how = 'assessment item'; if any(t.col == [25 28]), how = 'tested'; end
        elseif strcmp(t.role, 'peer')
            how = sprintf('slider, %s $\\leftrightarrow$ %s', latexesc(t.left), latexesc(t.right));
        elseif strcmp(t.kind, 'choice')
            how = 'choice';
        else
            how = sprintf('slider, %s--%s', num2str(t.lo), num2str(t.hi));
        end
        fprintf(f, '%s & %s & %s & %s\\\\\n', axn, latexesc(t.label), role{1}, how);
        pr = t.prompts{1}; if isempty(pr), pr = ['(assessment item ' t.quiz ')']; end
        trows(end+1,:) = {t.col, t.axis, t.label, t.role, t.kind, pr, t.unit, t.lo, t.hi}; %#ok<AGROW>
    end
end
fclose(f);
writetable(cell2table(trows, 'VariableNames', {'column','axis','label','role','kind','prompt','unit','lo','hi'}), ...
    fullfile(dd, 'trip_protocol.csv'));

% archetype distribution and near-optimal ranges
writetable(table(string({R.H.name})', 100*R.archDist, 'VariableNames', {'archetype','percent_of_1000'}), ...
    fullfile(dd, 'archetype_distribution.csv'));
writetable(table((1:35)', A.label(1:35), R.xstar(1:35)', R.nearopt(:,1), R.nearopt(:,2), ...
    'VariableNames', {'axis','label','optimum','within_1ngE_lo','within_1ngE_hi'}), fullfile(dd, 'near_optimal_ranges.csv'));

end

function s = fmtint(n)
s = regexprep(sprintf('%d', round(n)), '(\d)(?=(\d{3})+$)', '$1,');
end

function s = fmtfor(step)
if step >= 1, s = '%.0f'; elseif step >= 0.1, s = '%.1f'; else, s = '%.2f'; end
end

function c = alpha(k)
% macro-safe suffix: 1 -> A, 26 -> Z, 27 -> AA ...
L = 'A':'Z';
if k <= 26, c = L(k); else, c = ['A' L(k-26)]; end
end

function s = latexesc(s)
s = regexprep(s, '"([^"]*)"', '``$1''''');
s = strrep(s, '\', '\textbackslash{}');
s = strrep(s, '%', '\%'); s = strrep(s, '&', '\&'); s = strrep(s, '_', '\_');
s = strrep(s, '#', '\#');
end

function s = ital(s)
if startsWith(s, 'Homo testosteronicus optimus'), s = ['\textit{' s '}']; end
end

function s = nearopt_str(R, A, k)
% Near-optimal range (within 1 ngE of T(x*)) for the optimum table.
if k == 33, s = '--'; return; end
if k == 14, s = 'yes only'; return; end
lo = R.nearopt(k,1); hi = R.nearopt(k,2);
fm = fmtfor(A.step(k));
s = sprintf([fm '--' fm], lo, hi);
end
