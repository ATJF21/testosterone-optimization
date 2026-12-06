function I = tt_interactions()
%TT_INTERACTIONS Metadata for the 11 pairwise interaction terms g_k(x_i,x_j).
%   colA/colB index the 39-column input matrix (see TT_AXES). sign is the
%   sign of the term at nominal parameters. 'required' marks the six terms
%   specified in the study protocol; the remaining five were added after
%   expert elicitation and are justified in 'rationale'.

r = {
 1  3  4 'g1'  -1 true  'Body hair x shaving'        'Trimming preserves most of the body-hair bonus; a full shave removes it.'
 2 19  6 'g2'  +1 true  'Chain x nonchalance'         'A chain pays off only when worn nonchalantly; worn chalantly it is a liability.'
 3 29 27 'g3'  -1 true  'Online x vocabulary usage'   'The two penalties multiply: an elevated vocabulary deployed by the terminally online compounds.'
 4 11 36 'g4'  +1 true  'Quiet x deep voice'          'A quiet speaker with a low fundamental frequency signals restraint and dominance jointly.'
 5 15 16 'g5'  +1 true  'Grilling x cooking'          'Competence across both heat sources earns a breadth bonus.'
 6 19 20 'g6'  -1 true  'Chain x jewellery'           'Shared drip budget: combined adornment beyond the budget is penalised quadratically.'
 7  5  7 'g7'  +1 false 'Skincare x Chad'             'A minimal routine (moisturiser + SPF) is legitimised by high baseline Chad.'
 8 12 13 'g8'  -1 false 'Talkativeness x vulnerability' 'Frequent disclosure delivered at high word counts compounds; the annual disclosure is protected by brevity.'
 9 17  9 'g9'  -1 false 'Driving speed x tweaker'     'Speed is tolerated only in the chiller regime; speed while tweaking is penalised.'
10 24 29 'g10' -1 false 'Podcasts x being online'     'Podcast consumption during screen time is the same exposure counted twice.'
11 14 15 'g11' +1 false 'Horses x grilling'           'Ranch synergy: the equestrian who also grills completes the outdoor-provider phenotype.'
};
I = cell2table(r, 'VariableNames', {'id','colA','colB','gamma','sign','required','name','rationale'});
end
