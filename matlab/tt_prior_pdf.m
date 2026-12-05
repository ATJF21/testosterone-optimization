function y = tt_prior_pdf(Q, k, x)
%TT_PRIOR_PDF Prior density of parameter k of table Q evaluated at x.
a = Q.a(k); b = Q.b(k);
switch Q.dist{k}
    case 'Normal',    y = normpdf(x, a, b);
    case 'LogNormal', y = lognpdf(x, log(a), b);
    case 'Beta',      y = betapdf(x, a, b);
end
end
