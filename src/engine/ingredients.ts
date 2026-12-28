import { CUISINES } from './cuisines';
import { SWIPE_DISHES } from './seed';
import type { Contains, Dish, Feature, TasteProfile } from './types';

/**
 * The ingredients someone can tick as "not for me". A tick is about taste, never about allergies:
 * it can only catch what the menu, or the description of a dish, mentions.
 */
export const KINDS = ['Herbs & spices', 'Vegetables', 'Fish & seafood', 'Meat & eggs', 'Cheese & dairy', 'Fruit', 'Nuts & seeds', 'Sauces & extras'] as const;
export type Kind = (typeof KINDS)[number];

export type Ingredient = {
  /** Saved in the taste profile. Never change one. */
  id: string;
  name: string;
  kind: Kind;
  /**
   * How menus write it, in English, Dutch, German, French, Spanish and Italian. Lower case, no accents.
   * Plurals are understood. A star at the end also matches longer words: "olijv*" finds "olijventapenade".
   */
  words: string[];
  /** Words that only count in the dish's name, because they mean something else in an English description. */
  inName?: string[];
  /** Phrases that contain one of the words but are something else, like olive oil. */
  not?: string[];
  /** Also a yes when the menu reader tagged the dish with this. */
  feature?: Feature;
  contains?: Contains;
};

type Extra = Pick<Ingredient, 'inName' | 'not' | 'feature' | 'contains'>;
const of = (kind: Kind, list: [id: string, name: string, words: string, extra?: Extra][]): Ingredient[] =>
  list.map(([id, name, words, extra]) => ({ id, name, kind, words: words.split(', '), ...extra }));

export const INGREDIENTS: Ingredient[] = [
  ...of('Herbs & spices', [
    ['coriander', 'Coriander', 'coriander, cilantro, koriander*, coriandre, coriandolo, culantro'],
    ['dill', 'Dill', 'dill, dille*, aneth, eneldo, aneto'],
    ['mint', 'Mint', 'mint, munt*, minze, menthe, menta, hierbabuena'],
    ['basil', 'Basil', 'basil, basilicum*, basilikum*, basilic, albahaca, basilico, pesto'],
    ['parsley', 'Parsley', 'parsley, peterselie*, petersilie*, persil, perejil, prezzemolo'],
    ['tarragon', 'Tarragon', 'tarragon, dragon, estragon, dragoncello'],
    ['rosemary', 'Rosemary', 'rosemary, rozemarijn*, rosmarin*, romarin, romero, rosmarino'],
    ['sage', 'Sage', 'sage, salie, salbei*, sauge, salvia'],
    ['cumin', 'Cumin', 'cumin, komijn*, kreuzkummel*, comino, cumino'],
    ['aniseed', 'Aniseed & liquorice', 'aniseed, anise, anijs*, anis, liquorice, licorice, drop, lakritz*, reglisse, regaliz, liquirizia'],
    ['cinnamon', 'Cinnamon', 'cinnamon, kaneel*, zimt*, cannelle, canela, cannella'],
    ['saffron', 'Saffron', 'saffron, saffraan*, safran*, azafran, zafferano'],
    ['ginger', 'Ginger', 'ginger, gember*, ingwer*, gingembre, jengibre, zenzero'],
    ['chilli', 'Chilli', 'chilli, chili, chile, peperoncino, jalapeno, sambal*, guindilla, piment, harissa, nduja'],
    ['curry', 'Curry', 'curry, kerrie*, currie, vindaloo, massaman, masala', { not: ['marsala'] }],
  ]),
  ...of('Vegetables', [
    ['olives', 'Olives', 'olive, olijf, olijv*, oliven*, aceituna, oliva, tapenade', { not: ['olive oil', 'olive oils', 'olijfolie', 'olijf olie', 'olivenol', 'huile d olive', 'huile d olives', 'aceite de oliva', 'olio d oliva', 'olio di oliva'] }],
    ['mushrooms', 'Mushrooms', 'mushroom, champignon*, paddenstoel*, paddestoel*, pilz*, pfifferling*, steinpilz*, cepe, girolle, chanterelle, cantharel*, porcini, funghi, fungo, seta, champinon, champinones, shiitake, portobello, eekhoorntjesbrood, morel, morille'],
    ['onion', 'Onion', 'onion, ui, uitje, uiensoep, uienringen, zwiebel*, oignon, cebolla, cipolla, cipolle, sjalot*, shallot, echalote, schalotte', { not: ['spring onion', 'spring onions'] }],
    ['spring-onion', 'Spring onion', 'spring onion, scallion, lente ui, lenteui*, bosui*, fruhlingszwiebel*, cebolleta, cipollotto'],
    ['garlic', 'Garlic', 'garlic, knoflook*, knoblauch*, ail, ajo, aglio, aioli, alioli'],
    ['aubergine', 'Aubergine', 'aubergine, eggplant, berenjena, melanzana, melanzane, baba ganoush, parmigiana'],
    ['beetroot', 'Beetroot', 'beetroot, beet, biet, bietje, bietensalade, bietencarpaccio, rote bete, betterave, remolacha, barbabietola'],
    ['celery', 'Celery & celeriac', 'celery, celeriac, selderij*, bleekselderij*, knolselderij*, sellerie*, celeri, apio, sedano'],
    ['courgette', 'Courgette', 'courgette, zucchini, zucchine, calabacin'],
    ['peppers', 'Peppers', 'bell pepper, bell peppers, peppers, sweet pepper, red pepper, puntpaprika, poivron, pimiento, peperone, peperoni ripieni, peperonata', { inName: ['paprika'], not: ['chilli peppers', 'chili peppers', 'hot peppers', 'smoked paprika', 'gerookte paprika', 'red pepper flakes'] }],
    ['sprouts', 'Brussels sprouts', 'brussels sprout, brussel sprout, sprouts, spruit, spruitjes, rosenkohl, chou de bruxelles, choux de bruxelles, coles de bruselas', { not: ['bean sprouts'] }],
    ['cabbage', 'Cabbage', 'cabbage, kool, spitskool, wittekool, rodekool, zuurkool*, sauerkraut, rotkohl, weisskohl, chou, choucroute, col, repollo, cavolo, coleslaw, kimchi', { not: ['chou fleur', 'choux de bruxelles', 'chou de bruxelles', 'cavolo nero'] }],
    ['cauliflower', 'Cauliflower', 'cauliflower, bloemkool*, blumenkohl*, chou fleur, choufleur, coliflor, cavolfiore'],
    ['broccoli', 'Broccoli', 'broccoli*, brocoli, bimi, broccolini'],
    ['kale', 'Kale', 'kale, boerenkool*, grunkohl*, cavolo nero'],
    ['tomato', 'Tomato', 'tomato, tomaat, tomaten*, tomaatjes, tomate, tomaatsaus, pomodoro, pomodori, pomodorini'],
    ['spinach', 'Spinach', 'spinach, spinazie*, spinat*, epinard, espinaca, spinaci, florentine'],
    ['artichoke', 'Artichoke', 'artichoke, artisjok*, artischocke, artichaut, alcachofa, carciofo, carciofi'],
    ['asparagus', 'Asparagus', 'asparagus, asperge*, spargel*, esparrago, asparago, asparagi'],
    ['fennel', 'Fennel', 'fennel, venkel*, fenchel*, fenouil, hinojo, finocchio'],
    ['leek', 'Leek', 'leek, prei*, lauch*, poireau, puerro, porro, porri'],
    ['peas', 'Peas', 'pea, doperwt*, doperwten, erwt, erwten*, erbse*, petits pois, guisante, piselli', { not: ['chick pea', 'chick peas'] }],
    ['beans', 'Beans', 'bean, bonen, boontjes, bohnen*, haricot, judias, alubias, fagioli, fagiolini, frijoles, edamame', { not: ['vanilla bean', 'coffee bean', 'coffee beans'] }],
    ['chickpeas', 'Chickpeas', 'chickpea, chick pea, kikkererwt*, kichererbse*, pois chiche, garbanzo, ceci, hummus, hoummous, falafel'],
    ['lentils', 'Lentils', 'lentil, linzen*, linsen*, lentille, lenteja, lenticchie, dal, dahl'],
    ['pumpkin', 'Pumpkin', 'pumpkin, squash, butternut, pompoen*, kurbis*, potiron, potimarron, courge, calabaza, zucca'],
    ['sweet-potato', 'Sweet potato', 'sweet potato, zoete aardappel, susskartoffel*, patate douce, batata, boniato, patata dolce'],
    ['corn', 'Corn', 'corn, sweetcorn, mais*, maiz, elote, polenta, popcorn', { not: ['corn fed'] }],
    ['avocado', 'Avocado', 'avocado*, avocat, aguacate, guacamole'],
    ['cucumber', 'Cucumber', 'cucumber, komkommer*, gurke, gurken*, concombre, pepino, cetriolo, tzatziki'],
    ['pickles', 'Pickles', 'pickle, gherkin, augurk*, cornichon, essiggurke, cetriolini'],
    ['radish', 'Radish', 'radish, radijs*, radieschen, rettich, radis, rabano, ravanello, ravanelli, daikon'],
    ['seaweed', 'Seaweed', 'seaweed, zeewier*, nori, wakame, algen, algue, alga'],
  ]),
  ...of('Fish & seafood', [
    ['anchovies', 'Anchovies', 'anchov*, ansjovis*, sardelle, anchois, anchoa, boquerones, boqueron, acciug*, alici'],
    ['oysters', 'Oysters', 'oyster, oester*, auster, austern*, huitre, ostra, ostrica, ostriche', { not: ['oyster sauce', 'oyster mushroom', 'oyster mushrooms', 'oesterzwam', 'oesterzwammen'] }],
    ['mussels', 'Mussels', 'mussel, mossel*, muschel, muscheln*, moule, mejillon, mejillones, cozza, cozze'],
    ['clams', 'Clams', 'clam, vongole, venusmuschel*, palourde, almeja'],
    ['squid', 'Squid', 'squid, calamari, calamares, calamaro, calamar, inktvis*, pijlinktvis*, tintenfisch*, encornet, chipiron, chipirones, cuttlefish, sepia'],
    ['octopus', 'Octopus', 'octopus*, poulpe, pulpo, polpo, oktopus*'],
    ['prawns', 'Prawns', 'prawn, shrimp, scampi, garnaal, garnalen*, gamba, garnele*, crevette, langoustine, gambero, gamberi, gamberetti'],
    ['crab', 'Crab', 'crab, krab*, krabbe*, crabe, cangrejo, granchio'],
    ['lobster', 'Lobster', 'lobster, kreeft*, hummer, homard, bogavante, langosta, astice'],
    ['tuna', 'Tuna', 'tuna, tonijn*, thunfisch*, thon, atun, tonno, tonnato'],
    ['salmon', 'Salmon', 'salmon, zalm*, lachs*, saumon, salmone'],
    ['mackerel', 'Mackerel', 'mackerel, makreel*, makrele*, maquereau, caballa, sgombro'],
    ['herring', 'Herring', 'herring, haring*, hering*, hareng, arenque, aringa'],
    ['sardines', 'Sardines', 'sardine, sardientjes, sardina, sarde'],
    ['cod', 'Cod', 'cod, kabeljauw*, bakkeljauw, kabeljau*, cabillaud, bacalao, baccala, merluzzo'],
    ['eel', 'Eel', 'eel, paling*, unagi, aal, anguille, anguila, anguilla'],
    ['fish-eggs', 'Fish eggs', 'fish eggs, fish egg, roe, caviar, kaviaar, kaviar, viskuit, ikura, tobiko, huevas, bottarga'],
  ]),
  ...of('Meat & eggs', [
    ['liver', 'Liver & pâté', 'liver, lever, leverworst, kippenlever*, leber*, foie, higado, fegato, fegatini, pate'],
    ['kidney', 'Kidneys & offal', 'kidney, offal, tripe, sweetbread, niertjes, nieren, zwezerik*, orgaanvlees, bries, kalbsbries, rognon, ris de veau, tripes, callos, rinones, mollejas, trippa', { not: ['kidney bean', 'kidney beans'] }],
    ['black-pudding', 'Black pudding', 'black pudding, bloedworst*, blutwurst*, boudin noir, morcilla, sanguinaccio'],
    ['lamb', 'Lamb', 'lamb, lam, lamsrack, lamsvlees, lamsbout, lamskotelet, lamm*, agneau, cordero, agnello', { feature: 'lamb' }],
    ['duck', 'Duck', 'duck, eend, eenden*, ente, entenbrust, canard, magret, pato, anatra'],
    ['rabbit', 'Rabbit', 'rabbit, konijn*, kaninchen*, lapin, conejo, coniglio'],
    ['veal', 'Veal', 'veal, kalf, kalfs*, kalb, kalbs*, veau, vitello'],
    ['venison', 'Game', 'venison, game, wild boar, hert, hertenbiefstuk, hertenrug, ree, reerug, hirsch*, chevreuil, sanglier, ciervo, jabali, cinghiale, cervo, pheasant, fazant'],
    ['bacon', 'Bacon', 'bacon, spek, spekjes, speck, lardon, pancetta, guanciale'],
    ['ham', 'Ham', 'ham, schinken*, jambon, jamon, prosciutto'],
    ['sausage', 'Sausage', 'sausage, worst, worstje, rookworst, wurst*, bratwurst, saucisse, salchicha, salsiccia, chorizo, salami, merguez'],
    ['eggs', 'Eggs', 'egg, ei, eieren, eitje, eier, oeuf, huevo, uovo, uova, omelette, omelet, frittata, shakshuka', { feature: 'egg', not: ['egg noodle', 'egg noodles', 'fish eggs', 'fish egg'] }],
  ]),
  ...of('Cheese & dairy', [
    ['cheese', 'All cheese', 'cheese, kaas*, kase*, fromage, queso, formaggio, formaggi', { feature: 'cheese' }],
    ['blue-cheese', 'Blue cheese', 'blue cheese, blauwe kaas, blauwaderkaas, blauschimmelkase, roquefort, gorgonzola, stilton, bleu, cabrales, blauschimmel*', { not: ['cordon bleu'] }],
    ['goats-cheese', 'Goat’s cheese', 'goat s cheese, goat cheese, goats cheese, geitenkaas*, ziegenkase*, chevre, queso de cabra, caprino'],
    ['parmesan', 'Parmesan', 'parmesan, parmezaan*, parmigiano, parmesano, pecorino, grana padano'],
    ['feta', 'Feta', 'feta*'],
    ['mozzarella', 'Mozzarella & burrata', 'mozzarella*, burrata*, stracciatella, mozarella'],
    ['cream', 'Cream', 'cream, slagroom*, sahne*, creme fraiche, panna, chantilly', { inName: ['room', 'roomsaus', 'nata'], not: ['ice cream', 'cream cheese', 'panna cotta'] }],
    ['yoghurt', 'Yoghurt', 'yoghurt*, yogurt, yaourt, yogur, joghurt*, raita, labneh, tzatziki'],
    ['butter', 'Butter', 'butter, boter, kruidenboter, beurre, mantequilla, burro', { not: ['peanut butter', 'almond butter', 'butter chicken', 'butter lettuce'] }],
  ]),
  ...of('Fruit', [
    ['raisins', 'Raisins', 'raisin, sultana, rozijn*, rosine, raisins secs, pasas, uvetta'],
    ['pineapple', 'Pineapple', 'pineapple, ananas*, pina, hawaii, al pastor'],
    ['coconut', 'Coconut', 'coconut, kokos*, noix de coco, coco'],
    ['banana', 'Banana', 'banana, banaan, bananen*, banane, platano, bakabana'],
    ['fig', 'Figs', 'fig, vijg*, feige, figue, higo, fico, fichi'],
    ['dates', 'Dates', 'dates, dadel*, datteln*, datte, datiles, datteri'],
    ['apple', 'Apple', 'apple, appel*, apfel*, pomme, manzana, mela', { not: ['pomme de terre', 'pommes de terre', 'pommes frites', 'pommes'] }],
    ['pear', 'Pear', 'pear, peer, peren*, stoofpeer, stoofpeertjes, birne, poire, pera'],
    ['mango', 'Mango', 'mango*, mangue'],
    ['orange', 'Orange', 'orange, sinaasappel*, naranja, arancia'],
    ['grapefruit', 'Grapefruit', 'grapefruit*, pamplemousse, pomelo, pompelmo'],
    ['pomegranate', 'Pomegranate', 'pomegranate, granaatappel*, granatapfel*, grenade, granada, melograno, melagrana'],
    ['watermelon', 'Melon', 'melon, watermelon, meloen*, watermeloen*, melone, wassermelone, pasteque, sandia, anguria'],
    ['cherries', 'Cherries', 'cherry, cherries, kers, kersen*, kirsche*, cerise, cereza, ciliegia, ciliegie', { not: ['cherry tomato', 'cherry tomatoes', 'cherry tomaat', 'cherry tomaten', 'cherrytomaat', 'cherrytomaatjes'] }],
  ]),
  ...of('Nuts & seeds', [
    ['nuts', 'All nuts', 'nut, noten*, nootjes, nusse*, noix, nueces, noci', { contains: 'nuts', not: ['noix de coco', 'noix de saint jacques', 'nut free'] }],
    ['peanuts', 'Peanuts', 'peanut, pinda*, erdnuss*, cacahuete, cacahuate, arachide, arachidi, satay, sate'],
    ['walnuts', 'Walnuts', 'walnut, walnoot, walnoten*, walnuss*, cerneaux de noix, nuez, nueces, noci'],
    ['almonds', 'Almonds', 'almond, amandel*, mandeln, amande, almendra, mandorla, mandorle'],
    ['pistachio', 'Pistachio', 'pistachio, pistache*, pistazie*, pistacho, pistacchio, pistacchi'],
    ['hazelnuts', 'Hazelnuts', 'hazelnut, hazelnoot, hazelnoten*, haselnuss*, noisette, avellana, nocciola, nocciole, praline'],
    ['pine-nuts', 'Pine nuts', 'pine nut, pijnboompit*, pinienkern*, pignon, pinones, pinoli'],
    ['sesame', 'Sesame', 'sesame, sesam*, sesamo, tahini, tahin, tahina, gomashio', { contains: 'sesame' }],
  ]),
  ...of('Sauces & extras', [
    ['mayonnaise', 'Mayonnaise', 'mayonnaise*, mayo, mayonesa, maionese, aioli, alioli, remoulade*, tartare sauce, tartar sauce'],
    ['mustard', 'Mustard', 'mustard, mosterd*, senf*, moutarde, mostaza, senape'],
    ['ketchup', 'Ketchup', 'ketchup*'],
    ['truffle', 'Truffle', 'truffle, truffel*, truffe, trufa, tartufo', { not: ['chocolate truffle', 'chocolate truffles'] }],
    ['capers', 'Capers', 'caper, kapper, kappertjes*, kapern*, capre, alcaparra, capperi'],
    ['horseradish', 'Horseradish & wasabi', 'horseradish, wasabi*, mierikswortel*, meerrettich*, raifort, rabano picante, rafano, cren'],
    ['vinegar', 'Vinegar', 'vinegar, azijn*, essig*, vinaigre, vinagre, aceto, vinaigrette, balsamic, balsamico'],
    ['soy-sauce', 'Soy sauce', 'soy sauce, sojasaus, ketjap, sojasauce, sauce soja, salsa de soja, salsa di soia, teriyaki, ponzu'],
    ['fish-sauce', 'Fish sauce', 'fish sauce, vissaus, nam pla, nuoc mam, fischsauce'],
    ['miso', 'Miso', 'miso*'],
    ['honey', 'Honey', 'honey, honing*, honig*, miel, miele'],
    ['tofu', 'Tofu & tempeh', 'tofu, tahoe, tahu, tempeh, tempe'],
    ['chocolate', 'Chocolate', 'chocolate, chocolade*, schokolade*, schoko, chocolat, cioccolato, brownie'],
    ['coffee', 'Coffee', 'coffee, koffie*, kaffee*, cafe con, caffe, espresso, tiramisu, affogato'],
  ]),
];

/** The ones people most often leave on the plate, in this order. An editor's pick, not a statistic. */
export const USUAL = ['coriander', 'olives', 'mushrooms', 'blue-cheese', 'anchovies', 'liver', 'onion', 'raisins', 'coconut', 'aubergine'];

const byId = new Map(INGREDIENTS.map((i) => [i.id, i]));
export const ingredient = (id: string) => byId.get(id);

/** Lower case, no accents, single spaces, with a space at both ends so whole words are easy to find. */
const plain = (s: string) =>
  ` ${s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

const WITHOUT = 'without|no|zonder|geen|ohne|sans|sin|senza';
const pattern = (words: string[]) => words.map((w) => (w.endsWith('*') ? `${w.slice(0, -1)}[a-z0-9]*` : `${w}(?:s|es|n|en|e|x)?`)).join('|');

type Matcher = { text: RegExp; name: RegExp; not: RegExp | null };
const matchers = new Map<string, Matcher>();
function matcher(i: Ingredient): Matcher {
  let m = matchers.get(i.id);
  if (!m) {
    const find = (words: string[]) => new RegExp(` (?:${pattern(words)})(?= )`);
    m = { text: find(i.words), name: find([...i.words, ...(i.inName ?? [])]), not: i.not ? new RegExp(` (?:${i.not.join('|')})(?= )`, 'g') : null };
    matchers.set(i.id, m);
  }
  return m;
}

/** Does this text mention the ingredient? "Without olives" is not a mention, unless `any` is set. */
function mentions(i: Ingredient, text: string, where: 'text' | 'name', any = false): boolean {
  const m = matcher(i);
  let t = plain(text);
  if (m.not) t = t.replace(m.not, ' ');
  if (!any) t = t.replace(new RegExp(` (?:${WITHOUT}) (?:${pattern(i.words)})(?= )`, 'g'), ' ');
  return m[where].test(t);
}

/** Does the menu say, or the description mention, that this dish has the ingredient? */
export function hasIngredient(dish: Dish, i: Ingredient): boolean {
  if (i.feature && dish.features.includes(i.feature)) return true;
  if (i.contains && dish.contains.includes(i.contains)) return true;
  return mentions(i, dish.name, 'name') || (!!dish.about && mentions(i, dish.about, 'text'));
}

/** The ticked ingredients found in this dish. */
export function dislikedIn(dish: Dish, profile: TasteProfile): Ingredient[] {
  return (profile.dislikes ?? []).map(ingredient).filter((i): i is Ingredient => !!i && hasIngredient(dish, i));
}

/** Tick or untick an ingredient. */
export function setDislike(profile: TasteProfile, id: string, on: boolean): TasteProfile {
  const rest = (profile.dislikes ?? []).filter((x) => x !== id);
  return { ...profile, dislikes: on ? [...rest, id] : rest };
}

/** Finds ingredients by name in any of the languages above: "koriander" finds coriander. */
export function searchIngredients(query: string, list: Ingredient[] = INGREDIENTS): Ingredient[] {
  const q = plain(query).trim();
  if (!q) return list;
  return list.filter((i) => [plain(i.name).trim(), ...i.words, ...(i.inName ?? [])].some((w) => ` ${w}`.includes(` ${q}`)));
}

/** The ingredients named in someone's own words. */
export const mentioned = (text: string) => (text.trim() ? INGREDIENTS.filter((i) => mentions(i, text, 'name', true)) : []);

/** Ingredients someone named in their own words during the first run, and hasn't ticked yet. */
export const fromNote = (profile: TasteProfile) => mentioned(profile.note).filter((i) => !(profile.dislikes ?? []).includes(i.id));

/**
 * How menus write the dishes from the swipes, where the name alone isn't enough: other languages, one word or two,
 * and things that only look like it. A dish without an entry goes by its key as a whole word.
 */
const DISH_WORDS: Record<string, { words: string; not?: string[] }> = {
  'truffle fries': { words: 'truffle fries, truffle chips, truffelfriet*, truffelfrites, truffel friet, trueffelpommes, truffelpommes, frites a la truffe, patatas trufadas' },
  oyster: { words: 'oyster, oester*, auster, huitre, ostra, ostrica, ostriche', not: ['oyster sauce', 'oyster mushrooms?'] },
  'fried chicken': { words: 'fried chicken, gefrituurde kip, backhendl, backhahnchen, poulet frit, pollo frito, pollo fritto' },
  'lamb shoulder': { words: 'lamb shoulder, shoulder of lamb, lamsschouder*, lammschulter*, epaule d agneau, paletilla de cordero, spalla di agnello, spalla d agnello' },
  tartare: { words: 'tartare, tartar, tartaar*, tatar*, tartara', not: ['tartare? sauce', 'sauce tartare', 'tartaarsaus', 'salsa tartara'] },
  broccoli: { words: 'broccoli, brokkoli*, brocoli' },
  burger: { words: 'burger, hamburger*, cheeseburger, smashburger, hamburguesa' },
  'green curry': { words: 'green curry, green thai curry, thai green curry, groene curry, groene thaise curry, grunes curry, curry vert, curry verde' },
  'sea bass': { words: 'sea bass, seabass, zeebaars*, wolfsbarsch*, loup de mer, branzino, lubina, spigola' },
  ribs: { words: 'ribs, rib, sparerib, spare rib, rippchen, costillas, costine, travers de porc', not: ['rib eye', 'ribeye', 'prime rib', 'rib steak'] },
  'duck confit': { words: 'duck confit, confit duck, confit de canard, canard confit, eendenconfit, gekonfijte eend' },
  confit: { words: 'duck confit, confit duck, confit de canard, canard confit, eendenconfit, gekonfijte eend' },
  moules: { words: 'moules, mussel, mossel*, miesmuschel*, muschel*, mejillon, cozze' },
  dal: { words: 'dal, daal, dhal, dahl' },
};
const dishMatchers = new Map<string, { find: RegExp; not: RegExp | null }>();

/** Is this the dish someone swiped "nope" on? Whole words only: "dal" is not in "pork medallions". */
export function swipedOut(name: string, key: string): boolean {
  let m = dishMatchers.get(key);
  if (!m) {
    const entry = DISH_WORDS[key];
    const words = entry ? entry.words.split(', ') : [plain(key).trim()];
    m = { find: new RegExp(` (?:${pattern(words)})(?= )`), not: entry?.not ? new RegExp(` (?:${entry.not.join('|')})(?= )`, 'g') : null };
    dishMatchers.set(key, m);
  }
  const text = plain(name);
  return m.find.test(m.not ? text.replace(m.not, ' ') : text);
}

const DECK = new Map([...SWIPE_DISHES, ...Object.values(CUISINES).flat()].map((d) => [d.key, d.name]));

/** What the dishes someone swiped "nope" on are called. Those are never picked either. */
export const swipedNo = (profile: TasteProfile) => (profile.avoid ?? []).map((key) => ({ key, name: DECK.get(key) ?? key }));
