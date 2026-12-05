function H = tt_archetypes(xmed, xstar)
%TT_ARCHETYPES Named reference phenotypes (1 x 39 profiles).
%   Each archetype is the population-median profile with clinically
%   defining overrides, except Homo testosteronicus optimus, which is the
%   global optimum x*.
def = {
 'Homo testosteronicus optimus', 'The global optimum. Every resolved axis at its constrained maximum; wife treated well at exactly the threshold.', []
 'The Median Man',               'Population median on every axis. Unremarkable, and statistically guaranteed to exist.', []
 'The Nonchalant Chain-Wearer',  'Large chain carried by high nonchalance. Interaction term positive. Jewellery approaching budget.', [6 92; 19 10; 20 1; 11 30; 7 70]
 'The Terminally Online',        'Screen time past the cliff. Slang usage and podcast exposure compound multiplicatively.', [29 15; 27 12; 28 95; 24 5; 9 25; 35 15; 32 20]
 'The Buffett Frugalist',        'Savings rate on the far arm of the frugality U. No drip. Drives at the limit.', [18 78; 19 0; 20 0; 17 0; 22 12; 25 75]
 'The Strong-and-Silent Griller','Low word count, low disclosure, low voice. Grills most days of the week.', [15 6.5; 12 2500; 13 0.5; 11 12; 36 92; 16 8]
 'The Equestrian',               'Rides horses. Ranch synergy with grilling is engaged.', [14 1; 15 4; 7 75; 9 80]
 'The Tryhard',                  'Perfect 4.0, high paper intake, chalant. The tryhard penalty is small but measurable.', [26 4; 22 25; 25 90; 6 15; 9 35; 10 20]
 'The Podcast Host',             'Long-form speech at volume. Disclosure rate elevated. Past the 3-hour podcast threshold.', [24 6; 12 26000; 11 85; 13 9; 29 10]
 'The Jester',                   'Lands many jokes, none of them as a soldier. Loud.', [8 8; 11 80; 12 18000; 10 85]
};
H = struct('name', def(:,1), 'description', def(:,2), 'x', []);
for k = 1:size(def,1)
    switch k
        case 1, x = xstar;
        otherwise
            x = xmed;
            o = def{k,3};
            for r = 1:size(o,1), x(o(r,1)) = o(r,2); end
    end
    H(k).x = x;
end
end
