function V = tt_vocab()
%TT_VOCAB Item pool for the vocabulary-knowledge test (axis 28).
%   Each respondent answers N = 15 items drawn without replacement from the
%   pool, with the four definitions shuffled. Axis 28 = round(100 x correct
%   / 15), percent correct. The correct definition is always choice 1 in
%   this file; the website shuffles the display order.
%
%   Fields: word, choices (1 = correct, 2-4 = distractors)

r = {
 'defenestration'   {'The act of throwing someone out of a window', 'The removal of a building''s facade', 'The stripping of a fortress''s defences', 'The formal dismissal of a jury'}
 'pusillanimous'    {'Lacking courage; timid', 'Excessively fussy about small details', 'Prone to sulking', 'Overly fond of luxury'}
 'callipygian'      {'Having well-shaped buttocks', 'Having beautiful handwriting', 'Having an unusually long neck', 'Having a melodious voice'}
 'sesquipedalian'   {'Given to using long words', 'Walking with a limp', 'Measuring one and a half feet', 'Occurring every eighteen months'}
 'apophenia'        {'Seeing meaningful patterns in unrelated things', 'Fear of being forgotten', 'Inability to recognise faces', 'Loss of the sense of smell'}
 'petrichor'        {'The smell of rain on dry ground', 'Sediment at the bottom of a wine bottle', 'Fossilised pine resin', 'A rock formation shaped by wind'}
 'lugubrious'       {'Mournful; dismal', 'Excessively oily', 'Slow-moving and lazy', 'Loud and boisterous'}
 'obsequious'       {'Excessively eager to please or obey', 'Deliberately vague', 'Relating to funeral rites', 'Stubbornly disobedient'}
 'perspicacious'    {'Having keen insight', 'Sweating heavily', 'Easily seen through', 'Persistent to the point of annoyance'}
 'tergiversation'   {'Evasion; repeatedly changing one''s position', 'Turning one''s back in contempt', 'A three-part argument', 'The polishing of a surface'}
 'borborygmus'      {'A rumbling noise in the intestines', 'A swelling on the neck', 'A small coastal fish', 'A fit of uncontrollable laughter'}
 'crapulent'        {'Unwell from too much eating or drinking', 'Of very poor quality', 'Easily frightened', 'Covered in scabs'}
 'pulchritudinous'  {'Beautiful', 'Foul-smelling', 'Full of pulp', 'Slowly decaying'}
 'limerence'        {'The state of being infatuated with someone', 'The glow of a lime kiln', 'A five-line comic poem', 'A period of formal mourning'}
 'quidnunc'         {'An inquisitive gossip', 'A person who never repays debts', 'A legal deadline', 'A coin of small value'}
 'ultracrepidarian' {'Giving opinions beyond one''s expertise', 'Living beyond one''s means', 'Extremely conservative', 'Beyond the far side of a mountain'}
 'zugzwang'         {'A chess position in which any move makes things worse', 'A forced military march', 'A sudden change in the weather', 'A winning sacrifice of the queen'}
 'sprezzatura'      {'Studied carelessness; effortless grace', 'A sudden burst of anger', 'A lightly sparkling wine', 'An improvised song'}
 'abecedarian'      {'A beginner; one learning the alphabet', 'A person who abstains from alcohol', 'One who keeps bees', 'A follower of a medieval monk'}
 'velleity'         {'A wish too weak to lead to action', 'The speed of a fluid', 'A fleeting itch', 'Excessive wealth'}
 'snollygoster'     {'A shrewd, unprincipled person', 'A ghost said to haunt marshes', 'A heavy sleeper', 'A kind of pastry'}
 'kakistocracy'     {'Government by the least qualified', 'Government by the wealthy', 'Government by the elderly', 'Government by priests'}
 'philtrum'         {'The groove between the nose and upper lip', 'A love potion', 'The web of skin between fingers', 'A bone in the inner ear'}
 'susurrus'         {'A whispering or rustling sound', 'A sugary residue', 'A warm southern wind', 'A hiss of contempt'}
 'gallimaufry'      {'A confused jumble', 'A gallows', 'A medieval cargo ship', 'A boastful person'}
 'bloviate'         {'To talk at length in an inflated, empty way', 'To swell with gas', 'To blow glass', 'To sulk silently'}
 'hebetude'         {'Mental dullness; lethargy', 'Youthfulness', 'A weekly market', 'A Hebrew grammar'}
 'logorrhea'        {'Excessive talkativeness', 'Inability to find words', 'Fear of words', 'A love of puzzles'}
 'mumpsimus'        {'One who clings stubbornly to an error', 'A mild fever', 'A silent prayer', 'A sweet bun'}
 'otiose'           {'Serving no practical purpose', 'Relating to the ear', 'Extremely hungry', 'Full of holes'}
 'cacoethes'        {'An irresistible urge to do something unwise', 'A harsh, jarring sound', 'A bitter aftertaste', 'A spreading skin rash'}
 'pandiculation'    {'Stretching and yawning', 'The act of begging', 'A method of bread-making', 'Panic in a crowd'}
 'lethologica'      {'Inability to recall the right word', 'Fear of death', 'The study of sleep', 'A love of forgetting'}
 'nudiustertian'    {'Relating to the day before yesterday', 'Relating to nudism', 'Of the third generation', 'Occurring at dawn'}
 'gongoozler'       {'A person who idly watches canal boats', 'A large ceremonial gong', 'A glutton', 'A ship''s cook'}
 'absquatulate'     {'To leave abruptly', 'To occupy land illegally', 'To sit in silence', 'To dig a ditch'}
 'widdershins'      {'Anticlockwise; in the wrong direction', 'In a wavering manner', 'At night', 'On tiptoe'}
 'rhadamanthine'    {'Rigorously strict and just', 'Shining like a diamond', 'Flowering in early spring', 'Reddish in colour'}
 'eleemosynary'     {'Charitable', 'Relating to elm trees', 'Of the chemical elements', 'Mournful'}
 'hypnopompic'      {'Relating to the state just before waking', 'Relating to falling asleep', 'Showy and pompous', 'Induced by hypnosis'}
 'inveigle'         {'To persuade by deception or flattery', 'To complain bitterly', 'To investigate thoroughly', 'To argue against'}
 'epeolatry'        {'The worship of words', 'Fear of horses', 'Worship of the sea', 'A love of epic poetry'}
 'jentacular'       {'Relating to breakfast', 'Relating to the jaw', 'Gentle in manner', 'Relating to the kneecap'}
 'mellifluous'      {'Sweet and smooth to hear', 'Producing honey', 'Easily melted', 'Mildly intoxicated'}
 'vilipend'         {'To belittle or disparage', 'To hang loosely', 'To embezzle', 'To sell at a loss'}
};
V = struct('pool', {struct('word', r(:,1), 'choices', r(:,2))}, 'n', 15);
end
