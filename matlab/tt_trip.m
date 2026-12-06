function T = tt_trip(xdef)
%TT_TRIP Data-collection protocol for Break Trip Profiles.
%   Each subject's 39 inputs are split into a SELF-REPORTED half (things only
%   the subject knows, measurable facts, and tested knowledge) and a
%   PEER-RATED half (dispositions that observers judge better than the
%   subject), plus a RECORDED input taken from an observed result (axis 35,
%   the gooner round robin). Every column 1-39 is assigned exactly once. Raters are
%   assigned by a uniformly random derangement of the players, so each
%   player rates exactly one other player and is rated by exactly one.
%
%   Item kinds:
%     'slider' - continuous slider on [lo, hi] in real units (scale 'lin',
%                'log', or 'rev' = left pole at hi). Optional skip option.
%     'choice' - discrete options, each with a real-unit value.
%     'quiz'   - reuse the assessment question with the given id (trivia,
%                vocabulary test, axis 31, axis 33, axes 34-35).
%   Peer prompts carry several wordings with {name} = the subject's first
%   name; the website picks one per (subject, item) so screens vary.
%
%   Exported to docs/model.json (field 'trip') and summarised in the
%   paper's Data Collection section.

A = tt_axes();
it = {};
sk = @(label) struct('label', label, 'value', []);   % value filled below

% ---------------------------------------------------------------- self
it{end+1} = S(1,  'slider', {'What is your head circumference, in cm?'}, 'No tape measure? Go by a size you know. Fitted cap (New Era): 7 = 56 cm, 7 1/8 = 57, 7 1/4 = 58, 7 3/8 = 59, 7 1/2 = 60, 7 5/8 = 61, 7 3/4 = 62. Hat or helmet S = 55, M = 57, L = 59, XL = 61. Bike and ski helmets give a range on the sticker inside; take the middle. Most men are 56 to 59.', '', '', 'lin', []);
it{end+1} = S(2,  'slider', {'Penis length, in cm?'}, 'Self-report. Not verified. Not shown to anyone until your profile is complete.', '', '', 'lin', sk('Prefer not to say'));
it{end+1} = S(3,  'slider', {'How much of your body has hair on it, in percent?'}, '0 = dolphin, 100 = full sasquatch.', 'Dolphin', 'Sasquatch', 'lin', []);
it{end+1} = S(4,  'slider', {'How much of that do you shave?'}, '0 = none, 50 = trimmed, 100 = full manscape.', 'None', 'Full manscape', 'lin', []);
it{end+1} = S(5,  'slider', {'How many skincare steps do you do a day?'}, 'Bar soap on the face counts as zero.', '', '', 'lin', []);
it{end+1} = C(14, {'Do you ride horses?'}, '', {'No', 0; 'Yes', 1});
it{end+1} = S(15, 'slider', {'How many times a week do you grill?'}, 'Sessions per week, 0 to 7.', '', '', 'lin', []);
it{end+1} = S(16, 'slider', {'How many meals a week do you actually cook?'}, 'Out of 21. Microwaving does not count.', '', '', 'lin', []);
it{end+1} = S(18, 'slider', {'What share of your income do you save, in percent?'}, 'Savings rate, 0 to 80%.', '', '', 'lin', []);
it{end+1} = S(19, 'slider', {'How big is your chain, in mm?'}, 'Link width. 0 if you do not wear one.', '', '', 'lin', []);
it{end+1} = S(20, 'slider', {'How many pieces of jewellery do you wear on a normal day, not counting a watch?'}, 'Rings, bracelets, earrings, extra chains.', '', '', 'lin', []);
it{end+1} = S(21, 'slider', {'What is your chess rating (Elo)?'}, 'Chess.com or Lichess rapid. 400 if you do not play.', '', '', 'lin', []);
it{end+1} = S(37, 'slider', {'What share of your recent chess games did you win, in percent?'}, 'Last 20 games or so. 50 if you do not play.', '', '', 'lin', []);
it{end+1} = S(22, 'slider', {'How many research papers do you read a month?'}, 'Actually read, not skimmed the abstract.', '', '', 'lin', []);
it{end+1} = S(23, 'slider', {'How many novels do you read a year?'}, 'Books per year, 0 to 100.', '', '', 'lin', []);
g = tt_genre_names();
it{end+1} = C(38, {'What genre do you mostly read?'}, 'If you read no fiction, pick any; it only counts when books per year > 0.', [g(:), num2cell((1:numel(g))')]);
it{end+1} = S(24, 'slider', {'How many hours of podcasts do you listen to a day?'}, 'Hours per day, 0 to 10.', '', '', 'lin', []);
it{end+1} = Qz(25, 'trivia', 'Five general-knowledge questions. Score = 20 per correct answer.');
it{end+1} = S(26, 'slider', {'What is your GPA?'}, 'Most recent cumulative, on a 4.0 scale.', '', '', 'lin', sk('Not in school'));
it{end+1} = Qz(28, 'vocabknow', 'Vocabulary knowledge is tested, not self-rated: 15 words, percent correct.');
it{end+1} = S(29, 'slider', {'What is your screen time today, in hours?'}, 'Check Screen Time or Digital Wellbeing.', '', '', 'lin', []);
it{end+1} = S(30, 'slider', {'How many of your friends are girls?'}, 'Friends you would text first, not followers.', '', '', 'lin', []);
it{end+1} = Qz(31, 'wife', 'Hard constraint: this axis never goes below 90.');
it{end+1} = S(32, 'slider', {'How many hours a week do you spend on politics?'}, 'News, threads, arguments. Hours per week.', '', '', 'lin', []);
it{end+1} = C(39, {'Did your side win the last election?'}, '', {'No', 0; 'Yes', 1});
it{end+1} = Qz(33, 'stance', 'Recorded and shown on your results. Contributes 0 ngE: the model does not converge on this axis.');
it{end+1} = Qz(34, 'volcel', '');

% ---------------------------------------------------------------- recorded
% Axis 35 is taken from an observed result rather than asked: the final
% standings of the cohort's gooner round robin (10 games each). Value =
% 10 x losses, so 10-0 maps to 0 (gooner) and 0-10 to 100 (strict retention).
it{end+1} = base(35, 'record', 'record', {''}, 'Recorded from the gooner round robin final standings: value = 10 x losses.', 'Gooner', 'Strict retention', 'lin', [], '', []);

% ---------------------------------------------------------------- peer
it{end+1} = P(6,  {'Is {name} chalant or nonchalant?', 'How much does {name} visibly care about things?', 'Left on read: does {name} even notice?'}, 'Fully chalant', 'Fully nonchalant', 'lin');
it{end+1} = P(7,  {'Is {name} more chud or more Chad?', 'Chud to Chad: where does {name} sit?', 'Who gets the door, {name} or the other guy?'}, 'Chud', 'Chad', 'lin');
it{end+1} = P(8,  {'Is {name} more of a jester or a soldier?', '{name} at a party: court jester or foot soldier?', 'Every sentence a bit, or not one joke since basic training? Where is {name}?'}, 'Jester', 'Soldier', 'lin');
it{end+1} = P(9,  {'Where does {name} land: tweaker or chiller?', 'Flight delayed three hours. Is {name} vibrating or asleep?', 'How calm is {name}, really?'}, 'Tweaker', 'Chiller', 'lin');
it{end+1} = P(10, {'How inhibited is {name}?', 'Would {name} start the dance floor?', 'Does {name} rehearse ordering food, or get asked to leave libraries?'}, 'Highly inhibited', 'No inhibition', 'lin');
it{end+1} = P(11, {'How loud is {name} in a room?', 'Can you hear {name} from the next room?', 'Volume check: how loud is {name}?'}, 'Whisper', 'Foghorn', 'lin');
it{end+1} = P(36, {'How deep is {name}''s voice?', '{name}''s voice: Kermit or Barry White?', 'Close your eyes and picture {name} talking. How low does it go?'}, 'Kermit', 'Barry White', 'rev');
it{end+1} = P(12, {'How much does {name} talk?', 'Does {name} ever stop talking?', 'In the group chat, is {name} a one-word texter or a podcast?'}, 'One word a day', 'Never stops', 'log');
it{end+1} = P(13, {'How often does {name} open up about feelings?', 'Has {name} ever said "love you, man" and meant it?', 'Is {name} a vault or an open book?'}, 'Vault', 'Open book', 'lin');
it{end+1} = P(17, {'How fast does {name} drive?', 'Would you let {name} drive your car?', '{name} behind the wheel: grandma or Formula 1?'}, 'Grandma', 'Formula 1', 'lin');
it{end+1} = P(27, {'How fancy are the words {name} actually uses day to day?', 'Does {name} talk like a dictionary?', 'When {name} describes lunch, is it "good" or "adequate, if derivative"?'}, 'Plain', 'Sesquipedalian', 'lin');

items = [it{:}];
for k = 1:numel(items)
    c = items(k).col;
    items(k).axis = A.axis(c);
    items(k).label = A.label{c};
    items(k).unit = A.unit{c};
    items(k).lo = A.lo(c); items(k).hi = A.hi(c); items(k).step = A.step(c);
    items(k).default = xdef(c);
    if ~isempty(items(k).skip), items(k).skip.value = xdef(c); end
end

% every input column assigned exactly once
cols = sort([items.col]);
assert(isequal(cols, 1:39), 'tt_trip: every column 1-39 must be assigned exactly once');

T = struct();
T.items = items;
T.selfCols = sort([items(strcmp({items.role}, 'self')).col]);
T.peerCols = sort([items(strcmp({items.role}, 'peer')).col]);
T.recordCols = sort([items(strcmp({items.role}, 'record')).col]);
T.players = {'Alex Fung', 'Tyler Long', 'Adam Svoboda', 'Ahmad Herzallah', 'Aryan Bawa', ...
    'Ben Goltz', 'Jeremy Wang', 'Luca Buccilli', 'Nate Abbott', 'Pranav Akella', 'Xavier Laack'};
% Gooner round robin, final standings (wins, losses), in player order.
wl = [10 0; 4 6; 8 2; 5 5; 5 5; 0 10; 8 2; 2 8; 4 6; 8 2; 1 9];
assert(all(sum(wl, 2) == 10), 'tt_trip: every player plays 10 games');
T.records = struct('col', 35, 'source', 'Gooner round robin, final standings', 'rule', 'value = 10 x losses', ...
    'wins', wl(:,1)', 'losses', wl(:,2)', 'values', 10 * wl(:,2)');
end

function s = base(col, role, kind, prompts, hint, left, right, scale, skip, quiz, options)
s = struct('col', col, 'role', role, 'kind', kind, 'prompts', {prompts}, 'hint', hint, ...
    'left', left, 'right', right, 'scale', scale, 'skip', skip, 'quiz', quiz, 'options', options, ...
    'axis', [], 'label', '', 'unit', '', 'lo', [], 'hi', [], 'step', [], 'default', []);
end
function s = S(col, kind, prompts, hint, left, right, scale, skip)
s = base(col, 'self', kind, prompts, hint, left, right, scale, skip, '', []);
end
function s = C(col, prompts, hint, opts)
o = struct('label', opts(:,1), 'value', opts(:,2));
s = base(col, 'self', 'choice', prompts, hint, '', '', 'lin', [], '', o');
end
function s = Qz(col, id, hint)
s = base(col, 'self', 'quiz', {''}, hint, '', '', 'lin', [], id, []);
end
function s = P(col, prompts, left, right, scale)
s = base(col, 'peer', 'slider', prompts, '', left, right, scale, [], '', []);
end
