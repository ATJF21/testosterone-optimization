function A = tt_axes()
%TT_AXES Metadata for the 39 model inputs (35 axes + 4 auxiliary inputs).
%   Columns 1-35 are the primary axes. Columns 36-39 are auxiliary inputs
%   attached to axes 11 (voice pitch), 21 (win rate), 23 (genre) and
%   32 (election outcome). Population marginals are scaled Beta(popA,popB)
%   on [lo,hi]; binary/categorical inputs are handled in tt_population.
%
%   Fields: col, axis, key, label, unit, lo, hi, step, type, popA, popB

raw = {
% col axis key            label                          unit                               lo     hi     step  type          popA popB
  1   1  'cranial'      'Cranial size'                  'cm (head circumference)'          53     63     0.1   'continuous'  6    7
  2   2  'penis'        'Penis size'                    'cm'                                5     22     0.1   'continuous'  6    7.5
  3   3  'bodyhair'     'Body hair'                     '% coverage'                        0    100     1     'continuous'  2    3
  4   4  'shaving'      'Body-hair shaving'             '0 none, 50 trimmed, 100 full'      0    100     1     'continuous'  1.2  2
  5   5  'skincare'     'Skincare'                      'steps/day'                         0     10     0.1   'continuous'  1.5  6
  6   6  'nonchalance'  'Chalant-nonchalant'            '0 chalant, 100 nonchalant'         0    100     1     'continuous'  2.5  2.5
  7   7  'chad'         'Chud-Chad'                     '0 chud, 100 Chad'                  0    100     1     'continuous'  3    3
  8   8  'soldier'      'Jester-soldier'                '0 jester, 100 soldier'             0    100     1     'continuous'  2.5  2.5
  9   9  'chiller'      'Tweaker-chiller'               '0 tweaker, 100 chiller'            0    100     1     'continuous'  3    2
 10  10  'lowinhib'     'Inhibition'                    '0 high, 100 low'                   0    100     1     'continuous'  2.5  2.5
 11  11  'loudness'     'Loudness'                      '0 quiet, 100 loud'                 0    100     1     'continuous'  2.5  2.5
 12  12  'talk'         'Talkativeness'                 'words/day'                      1000  30000   100   'continuous'  2.5  4
 13  13  'vulnerability' 'Emotional vulnerability'      'disclosures/month'                 0     20     0.5   'continuous'  1.5  6
 14  14  'horses'       'Rides horses'                  'no/yes'                            0      1     1     'binary'      0    0
 15  15  'grilling'     'Grilling'                      'sessions/week'                     0      7     0.5   'continuous'  1.2  4
 16  16  'cooking'      'Cooking'                       'meals/week'                        0     21     1     'continuous'  2    3
 17  17  'speed'        'Driving speed'                 'mph over limit'                  -10     30     1     'continuous'  4    5
 18  18  'frugality'    'Frugality'                     'savings rate, %'                   0     80     1     'continuous'  2    6
 19  19  'chain'        'Chain size'                    'mm'                                0     15     0.5   'continuous'  1    4
 20  20  'jewellery'    'Jewellery beyond a watch'      'pieces'                            0     10     1     'continuous'  0.8  6
 21  21  'chess'        'Toilet chess rating'           'Elo'                             400   2800    10     'continuous'  2    6
 22  22  'papers'       'Reading papers'                'papers/month'                      0     30     1     'continuous'  0.8  6
 23  23  'fiction'      'Reading fiction'               'books/year'                        0    100     1     'continuous'  1    8
 24  24  'podcasts'     'Podcasts'                      'h/day'                             0     10     0.1   'continuous'  1.5  7
 25  25  'trivia'       'General knowledge'             'trivia score, 0-100'               0    100     1     'continuous'  3    3
 26  26  'gpa'          'GPA'                           '0.0-4.0'                           0      4     0.01  'continuous'  8    2.5
 27  27  'slanguse'     'Vernacular usage'              'slang terms/100 words'             0     20     0.5   'continuous'  1.5  6
 28  28  'slangknow'    'Vernacular knowledge'          '0-100'                             0    100     1     'continuous'  3    2.5
 29  29  'online'       'Being online'                  'screen h/day'                      0     16     0.5   'continuous'  3    5
 30  30  'girlfriends'  'Friends who are girls'         'count'                             0     30     1     'continuous'  1.5  6
 31  31  'wife'         'Treats wife well'              '0-100'                             0    100     1     'continuous'  5    1.5
 32  32  'politics'     'Into politics'                 'h/week'                            0     40     1     'continuous'  1    6
 33  33  'stance'       'Pro-life-pro-choice'           '0 pro-life, 100 pro-choice'        0    100     1     'continuous'  1.5  1.5
 34  34  'volcel'       'Incel-volcel'                  '0 incel, 100 volcel'               0    100     1     'continuous'  2.5  2
 35  35  'retention'    'Gooner-semen retention'        '0 gooner, 100 retention'           0    100     1     'continuous'  2    2
 36  11  'pitch'        'Voice pitch'                   'Hz'                               85    180     1     'continuous'  4    5
 37  21  'winrate'      'Toilet chess win rate'         '% (recent)'                        0    100     1     'continuous'  8    8
 38  23  'genre'        'Fiction genre'                 'category'                          1      6     1     'categorical' 0    0
 39  32  'sidewon'      'Side won last election'        'no/yes'                            0      1     1     'exogenous'   0    0
};

A = cell2struct(raw, {'col','axis','key','label','unit','lo','hi','step','type','popA','popB'}, 2);
A = struct2table(A);
end
