function tt_publish(root)
%TT_PUBLISH Copy figures into the website and compile the paper.
%   Figures (PNG) are copied to docs/figures. If latexmk is on the PATH,
%   the paper is compiled and the PDF copied to docs/paper.pdf.
src = fullfile(root, 'figures'); dst = fullfile(root, 'docs', 'figures');
if ~exist(dst, 'dir'), mkdir(dst); end
copyfile(fullfile(src, '*.png'), dst);
[s, ~] = system('command -v latexmk');
if s ~= 0
    setenv('PATH', [getenv('PATH') ':/Library/TeX/texbin:/usr/local/bin:/opt/homebrew/bin']);
    [s, ~] = system('command -v latexmk');
end
if s == 0
    pd = fullfile(root, 'paper');
    [st, out] = system(sprintf('cd "%s" && latexmk -pdf -interaction=nonstopmode -halt-on-error main.tex', pd));
    if st ~= 0, disp(out); error('LaTeX compilation failed.'); end
    copyfile(fullfile(pd, 'main.pdf'), fullfile(root, 'docs', 'paper.pdf'));
    fprintf('Paper compiled: paper/main.pdf\n');
else
    fprintf('latexmk not found; skipping paper compilation.\n');
end
end
