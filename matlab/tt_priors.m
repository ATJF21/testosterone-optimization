function Q = tt_priors()
%TT_PRIORS Prior distribution for every curve and interaction parameter.
%   Q is a table with one row per scalar parameter:
%     name   - field name used in the parameter struct P
%     axis   - axis the parameter belongs to (0 = global, -k = interaction k)
%     dist   - 'Normal' (a = mean, b = sd)
%              'LogNormal' (a = median, b = sigma of log)
%              'Beta' (a, b shape parameters; value on [0,1])
%     a, b   - distribution parameters as above
%     nominal- prior median/mean used as the point estimate
%     role   - human-readable description
%     source - literature anchor (reference key) or 'expert-elicited'

E = 'expert-elicited';
r = {
% name      axis dist          a        b      role                                              source
 'T0'        0  'Normal'      200      15     'Baseline total testosterone (ngE)'                E
 'w1'        1  'LogNormal'    40      0.2    'Weight, cranial size'                             E
 'mu1'       1  'Normal'      58.5     0.4    'Peak head circumference (cm)'                     E
 'sL1'       1  'LogNormal'   1.5      0.2    'Left (small-head) width (cm)'                     E
 'sR1'       1  'LogNormal'   3.5      0.2    'Right (large-head) width (cm)'                    E
 'w2'        2  'LogNormal'    60      0.2    'Weight, penis size'                               E
 'x02'       2  'Normal'       13      0.6    'Sigmoid midpoint (cm)'                            E
 'k2'        2  'LogNormal'   1.4      0.2    'Sigmoid scale (cm)'                               E
 'w3'        3  'LogNormal'    15      0.2    'Slope, body hair'                                 E
 'w4'        4  'LogNormal'     5      0.3    'Slope, shaving (direct)'                          E
 'w5'        5  'LogNormal'    15      0.2    'Weight, skincare'                                 E
 'mu5'       5  'Normal'        2      0.3    'Peak skincare steps'                              E
 'sL5'       5  'LogNormal'   1.2      0.2    'Left width (steps)'                               E
 'sR5'       5  'LogNormal'   4.5      0.2    'Right width (steps)'                              E
 'w6'        6  'LogNormal'    35      0.2    'Weight, nonchalance'                              E
 'mu6'       6  'Normal'       80      4      'Peak nonchalance'                                 E
 'sL6'       6  'LogNormal'    30      0.2    'Left width'                                       E
 'sR6'       6  'LogNormal'    40      0.2    'Right width'                                      E
 'w7'        7  'LogNormal'    50      0.2    'Slope, Chad'                                      E
 'w8'        8  'LogNormal'    25      0.2    'Weight, soldier'                                  E
 'mu8'       8  'Normal'       70      4      'Peak jester-soldier'                              E
 's8'        8  'LogNormal'    18      0.2    'Width'                                            E
 'w9'        9  'LogNormal'    30      0.2    'Weight, chiller'                                  E
 'xc9'       9  'Normal'        8      1.5    'Tweaker cliff location'                           E
 'k9'        9  'LogNormal'   1.5      0.2    'Tweaker cliff sharpness'                          E
 'c9'        9  'LogNormal'   1.2      0.2    'Tweaker cliff depth'                              E
 'w10'      10  'LogNormal'    25      0.2    'Weight, low inhibition'                           E
 'mu10'     10  'Normal'       65      4      'Peak low inhibition'                              E
 's10'      10  'LogNormal'    20      0.2    'Width'                                            E
 'p10'      10  'Beta'         10      10     'Full-disinhibition liability'                     E
 'w11'      11  'LogNormal'     8      0.3    'Slope, loudness'                                  E
 'wp11'     11  'LogNormal'    30      0.2    'Weight, low voice pitch'                          'Dabbs1999,Puts2006,Puts2012'
 'w12'      12  'LogNormal'    20      0.2    'Weight, talkativeness'                            E
 'mu12'     12  'LogNormal'  7000      0.15   'Peak words/day'                                   E
 'sL12'     12  'LogNormal'  0.25      0.2    'Left width (log10 words)'                         E
 'sR12'     12  'LogNormal'  0.30      0.2    'Right width (log10 words)'                        E
 'w13'      13  'LogNormal'    15      0.2    'Weight, vulnerability'                            E
 'mu13'     13  'LogNormal'     1      0.3    'Peak disclosures/month'                           E
 'sL13'     13  'LogNormal'   0.8      0.2    'Left width'                                       E
 'sR13'     13  'LogNormal'     4      0.2    'Right width'                                      E
 'w14'      14  'LogNormal'    45      0.2    'Step height, rides horses'                        E
 'w15'      15  'LogNormal'    40      0.2    'Slope, grilling'                                  E
 'w16'      16  'LogNormal'     8      0.3    'Slope, cooking'                                   E
 'w17'      17  'LogNormal'    20      0.2    'Weight, driving speed'                            'Ellingrod1997'
 'mu17'     17  'Normal'        9      1.5    'Peak mph over limit'                              E
 's17'      17  'LogNormal'     8      0.2    'Width (mph)'                                      E
 'w18'      18  'LogNormal'    20      0.2    'Weight, frugality'                                E
 'm18'      18  'Beta'         19      21     'Frugality trough (fraction of range)'             E
 'w19'      19  'LogNormal'    15      0.2    'Weight, chain size'                               E
 'mu19'     19  'Normal'        5      0.7    'Peak chain size (mm)'                             E
 's19'      19  'LogNormal'     3      0.2    'Width (mm)'                                       E
 'w20'      20  'LogNormal'    15      0.2    'Weight, jewellery'                                E
 'l20'      20  'LogNormal'   1.5      0.2    'Jewellery decay length (pieces)'                  E
 'w21'      21  'LogNormal'    20      0.2    'Weight, toilet chess'                             'Mazur1992'
 'wr21'     21  'Normal'       50      3      'Win-rate slope inversion point (%)'               'Mazur1992'
 'w22'      22  'LogNormal'     6      0.3    'Slope, reading papers'                            E
 'w23'      23  'LogNormal'    10      0.2    'Weight, fiction genre'                            E
 'gen1'     23  'Normal'        1      0.15   'Genre modifier: war/history'                      E
 'gen2'     23  'Normal'      0.2      0.15   'Genre modifier: literary'                         E
 'gen3'     23  'Normal'      0.3      0.15   'Genre modifier: science fiction'                  E
 'gen4'     23  'Normal'        0      0.15   'Genre modifier: fantasy'                          E
 'gen5'     23  'Normal'     -0.2      0.15   'Genre modifier: self-help'                        E
 'gen6'     23  'Normal'       -1      0.15   'Genre modifier: romantasy'                        E
 'w24'      24  'LogNormal'    12      0.2    'Weight, podcasts'                                 E
 'mu24'     24  'Normal'        1      0.2    'Peak podcast h/day'                               E
 's24'      24  'LogNormal'   0.9      0.2    'Width (h)'                                        E
 'q24'      24  'LogNormal'  0.15      0.2    'Penalty slope past 3 h/day'                       E
 'w25'      25  'LogNormal'    15      0.2    'Slope, general knowledge'                         E
 'w26'      26  'LogNormal'    15      0.2    'Weight, GPA'                                      E
 'mu26'     26  'Normal'      3.6      0.08   'Peak GPA'                                         E
 'sL26'     26  'LogNormal'   0.7      0.2    'Left width (GPA)'                                 E
 'sR26'     26  'LogNormal'   1.0      0.2    'Right width (GPA)'                                E
 'f26'      26  'Beta'         10      10     'Sub-2.5 falloff depth'                            E
 'w27'      27  'LogNormal'    12      0.2    'Weight, vocabulary usage'                         E
 'mu27'     27  'LogNormal'    25      0.2    'Peak vocabulary usage (0-100)'                     E
 'sL27'     27  'LogNormal'    12      0.2    'Left width'                                       E
 'sR27'     27  'LogNormal'    30      0.2    'Right width'                                      E
 'w28'      28  'LogNormal'    10      0.2    'Weight, vocabulary knowledge'                     E
 'l28'      28  'LogNormal'    25      0.2    'Saturation scale'                                 E
 'w29'      29  'LogNormal'    25      0.2    'Weight, being online'                             E
 'xc29'     29  'Normal'       12      0.5    'Terminally-online cliff (h/day)'                  E
 'k29'      29  'LogNormal'   0.4      0.2    'Cliff sharpness (h)'                              E
 'w30'      30  'LogNormal'    12      0.2    'Weight, friends who are girls'                    E
 'mu30'     30  'Normal'        4      0.7    'Peak count'                                       E
 'sL30'     30  'LogNormal'   2.5      0.2    'Left width'                                       E
 'sR30'     30  'LogNormal'     7      0.2    'Right width'                                      E
 'w31'      31  'LogNormal'     6      0.3    'Partnership testosterone cost'                    'Gray2002,Gettler2011'
 'w32'      32  'LogNormal'    15      0.2    'Weight, politics'                                 'Stanton2009'
 'pos32'    32  'LogNormal'   0.3      0.3    'Relative gain if side won'                        'Stanton2009'
 'neg32'    32  'LogNormal'     1      0.2    'Relative loss if side lost'                       'Stanton2009'
 'pwin'     32  'Beta'         50      50     'Prior probability own side wins'                  E
 'w33'      33  'Normal'        0      40     'Weight, axis 33 (unresolved)'                     E
 'w34'      34  'LogNormal'    35      0.2    'Weight, incel-volcel'                             E
 'l34'      34  'LogNormal'    30      0.2    'Concavity scale'                                  E
 'w35'      35  'LogNormal'    80      0.15   'Weight, gooner-retention'                         E
 'l35'      35  'LogNormal'    30      0.2    'Retention saturation scale'                       E
 'a35'      35  'Beta'          8      12     'Day-7 spike amplitude'                            'Jiang2003 (retracted)'
 'mu35'     35  'Normal'       70      1.5    'Day-7 spike location'                             'Jiang2003 (retracted)'
 's35'      35  'LogNormal'   2.5      0.2    'Day-7 spike width'                                'Jiang2003 (retracted)'
 'g1'       -1  'LogNormal'    15      0.2    'Body hair x shaving (wipe-out)'                   E
 'xs1'      -1  'Normal'       75      3      'Shave level at half wipe-out'                     E
 'ks1'      -1  'LogNormal'     6      0.2    'Wipe-out sharpness'                               E
 'g2'       -2  'LogNormal'    25      0.2    'Chain x nonchalance'                              E
 'g3'       -3  'LogNormal'    40      0.2    'Being online x vocabulary usage'                  E
 'g4'       -4  'LogNormal'    12      0.2    'Quiet x deep voice'                               'Puts2006'
 'g5'       -5  'LogNormal'    15      0.2    'Grilling x cooking'                               E
 'g6'       -6  'LogNormal'    10      0.2    'Chain x jewellery (drip budget)'                  E
 'b6'       -6  'Normal'      1.3      0.1    'Drip budget (chain-equivalents)'                  E
 'g7'       -7  'LogNormal'     6      0.2    'Skincare x Chad'                                  E
 'g8'       -8  'LogNormal'    15      0.2    'Talkativeness x vulnerability'                    E
 'g9'       -9  'LogNormal'    15      0.2    'Driving speed x tweaker'                          E
 'g10'     -10  'LogNormal'    10      0.2    'Podcasts x being online'                          E
 'g11'     -11  'LogNormal'    10      0.2    'Horses x grilling (ranch synergy)'                E
};

Q = cell2table(r, 'VariableNames', {'name','axis','dist','a','b','role','source'});
n = height(Q);
nominal = zeros(n,1);
for k = 1:n
    switch Q.dist{k}
        case 'Normal',    nominal(k) = Q.a(k);
        case 'LogNormal', nominal(k) = Q.a(k);
        case 'Beta',      nominal(k) = Q.a(k)/(Q.a(k)+Q.b(k));
    end
end
Q.nominal = nominal;
end
