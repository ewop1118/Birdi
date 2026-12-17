/* Sovereign · data/names.js
   Seven invented cultures, each with its own sounds for places, people and dynasties, and its own
   building palette (roof and wall colours used by the 3D models). */

export const CULTURES = {
  anglic: {
    name: "Anglic", pre: ["Ash", "Wex", "Brad", "Wind", "Ely", "Harl", "Thorn", "Mar", "Gild", "Ox", "Ald", "Stan", "Whit", "Red", "Brom", "Fen", "Holm", "Kes", "Bar", "Lang"],
    suf: ["ford", "bury", "ham", "ton", "wick", "by", "stead", "mere", "well", "worth", "field", "cester", "dale", "bridge", "holt"],
    male: ["Edmund", "Aldric", "Godwin", "Harold", "Osric", "Wulfric", "Edgar", "Alfred", "Leofric", "Cedric", "Oswin", "Edwin", "Hugh", "Robert", "William", "Geoffrey"],
    female: ["Aelfgifu", "Edith", "Hilda", "Mildred", "Godiva", "Aethelflaed", "Matilda", "Rowena", "Elfleda", "Cwen", "Emma", "Isabel"],
    dyn: ["Godwinson", "of Ashford", "Wessex", "Plantard", "Ravensworth", "de Lacy", "Mortimer", "Neville", "Beaumont", "Stafford"],
    realm: ["Kingdom of", "Realm of"], roof: [0x6b4a3a, 0x7a5236, 0x5a4636], wall: [0xd8cdb4, 0xcfc2a1, 0xbfb08f],
  },
  norse: {
    name: "Norse", pre: ["Thrand", "Sigr", "Kol", "Ulf", "Rav", "Hald", "Grim", "Skar", "Tor", "Bjorn", "Hrafn", "Ask", "Frey", "Vik", "Orm", "Stav", "Jarn", "Ising", "Hel", "Dag"],
    suf: ["heim", "vik", "fjord", "stad", "borg", "nes", "holm", "dal", "by", "gard", "vag", "sund"],
    male: ["Ragnar", "Ivar", "Sigurd", "Harald", "Bjorn", "Olaf", "Eirik", "Thorvald", "Hakon", "Gunnar", "Ulf", "Knut", "Sven", "Halfdan"],
    female: ["Astrid", "Sigrid", "Ingrid", "Gunnhild", "Thyra", "Ragnhild", "Freydis", "Helga", "Solveig", "Ylva"],
    dyn: ["Ynglinga", "Fairhair", "Ironside", "Bloodaxe", "Ragnarsson", "Skjoldung", "Hardrada", "Forkbeard"],
    realm: ["Jarldom of", "Kingdom of"], roof: [0x4a3a2a, 0x3f4a3a, 0x5a4030], wall: [0x8a6a4a, 0x7a5c40, 0x947456],
  },
  frankish: {
    name: "Frankish", pre: ["Beau", "Mont", "Chal", "Ver", "Roch", "Aix", "Lor", "Pont", "Bel", "Cler", "Mar", "Val", "Ange", "Tour", "Sau", "Nor", "Rou", "Bour", "Char", "Lis"],
    suf: ["mont", "ville", "court", "fort", "lieu", "bonne", "sac", "lon", "roche", "bourg", "mer", "val", "champ", "gny"],
    male: ["Louis", "Philippe", "Charles", "Thibault", "Raoul", "Baudouin", "Guy", "Amaury", "Enguerrand", "Gaucher", "Henri", "Renaud", "Eudes", "Pepin"],
    female: ["Blanche", "Adele", "Eleanor", "Ermengarde", "Marguerite", "Jeanne", "Clemence", "Alix", "Isabeau", "Berthe", "Sibylle"],
    dyn: ["Capet", "de Valois", "de Montfort", "de Coucy", "d'Anjou", "de Blois", "de Lusignan", "de Brienne", "de Clermont"],
    realm: ["Kingdom of", "Duchy of"], roof: [0x3f4656, 0x4a4f5e, 0x7a4632], wall: [0xe2d8c0, 0xd6cbb0, 0xcfc4ad],
  },
  iberian: {
    name: "Iberian", pre: ["Val", "Sal", "Cor", "Al", "Tor", "Bur", "Zam", "Seg", "Ler", "Ov", "Gra", "Pal", "Leo", "Cas", "Mur", "Ta", "Ja", "Bad", "Cue", "Hu"],
    suf: ["ada", "encia", "oza", "illa", "edo", "ona", "ejo", "ana", "ares", "ena", "eca", "ia", "orra", "osa"],
    male: ["Alfonso", "Sancho", "Fernando", "Rodrigo", "Ramiro", "Garcia", "Diego", "Pedro", "Bermudo", "Ordono", "Enrique", "Jaime"],
    female: ["Urraca", "Berenguela", "Sancha", "Elvira", "Teresa", "Leonor", "Constanza", "Mencia", "Juana", "Ines"],
    dyn: ["Jimenez", "de Lara", "de Haro", "Trastamara", "de Castro", "Barcelona", "Perez", "Nunez", "de Aragon"],
    realm: ["Kingdom of", "Crown of"], roof: [0xa4532f, 0xb0603a, 0x9a4a2a], wall: [0xeadfc6, 0xe3cfa8, 0xd9c29a],
  },
  slavic: {
    name: "Slavic", pre: ["Vlad", "Nov", "Pskov", "Bel", "Kras", "Rad", "Mir", "Vel", "Sver", "Zlat", "Brest", "Gor", "Lub", "Pere", "Dub", "Ost", "Smol", "Tver", "Yar", "Kol"],
    suf: ["grad", "gorod", "ov", "ets", "ensk", "insk", "ograd", "ava", "itsa", "omir", "ovets", "any"],
    male: ["Vladimir", "Yaroslav", "Mstislav", "Svyatoslav", "Boleslav", "Casimir", "Vaclav", "Igor", "Oleg", "Rostislav", "Mieszko", "Dobromir"],
    female: ["Olga", "Lyudmila", "Dobrava", "Zbyslava", "Rogneda", "Anastasia", "Predslava", "Milena", "Vesna", "Zorya"],
    dyn: ["Rurikid", "Piast", "Premyslid", "Olgovichi", "Monomakh", "Svyatoslavich", "Igorevich", "Mstislavich"],
    realm: ["Principality of", "Tsardom of"], roof: [0x3c5a44, 0x2f4f6a, 0x5a3a3a], wall: [0xcbb89a, 0xbba684, 0xd0c4aa],
  },
  italic: {
    name: "Italic", pre: ["Fior", "Ven", "Pis", "Lucc", "Sien", "Mant", "Ferr", "Ver", "Brac", "Cap", "Sal", "Amal", "Rav", "Tarr", "Mod", "Parm", "Coll", "Ost", "Bell", "Monte"],
    suf: ["enza", "ona", "ino", "esca", "ano", "ella", "etta", "ara", "ezia", "occo", "ano", "ica", "aglia", "ento"],
    male: ["Lorenzo", "Cosimo", "Giovanni", "Matteo", "Enrico", "Guido", "Ruggero", "Tancredi", "Federico", "Ludovico", "Bonifacio", "Corrado"],
    female: ["Beatrice", "Matilde", "Costanza", "Bianca", "Caterina", "Isotta", "Lucrezia", "Giovanna", "Adelasia", "Chiara"],
    dyn: ["d'Este", "Visconti", "della Scala", "Malatesta", "Gonzaga", "Orsini", "Colonna", "Altavilla", "Doria"],
    realm: ["Republic of", "Kingdom of"], roof: [0xb4643c, 0xa85a36, 0xc06d42], wall: [0xefe2c4, 0xe8d3a8, 0xf0e0b8],
  },
  gaelic: {
    name: "Gaelic", pre: ["Kil", "Dun", "Bally", "Ard", "Glen", "Inver", "Lis", "Carrick", "Tir", "Strath", "Kin", "Ach", "Bal", "Dal", "Ros", "Clon", "Drum", "Tull", "Aber", "Lough"],
    suf: ["more", "keld", "dara", "cairn", "ross", "lin", "garry", "ary", "nagh", "beg", "derry", "lea", "ochy", "allen"],
    male: ["Brian", "Niall", "Conall", "Domnall", "Aed", "Fergus", "Cormac", "Malcolm", "Donnchad", "Eochaid", "Kenneth", "Ruaidri"],
    female: ["Gormlaith", "Mor", "Derbforgaill", "Aoife", "Brigid", "Finola", "Sadb", "Eithne", "Muirenn", "Orlaith"],
    dyn: ["Ua Briain", "Mac Lochlainn", "Dunkeld", "Mac Murchada", "Ua Conchobair", "Mac Alpin", "Ua Neill"],
    realm: ["High Kingdom of", "Kingdom of"], roof: [0x5a5a4a, 0x4a4a3e, 0x6a5a3a], wall: [0xa8a090, 0xb0a894, 0x9e9686],
  },
};
export const CULTURE_IDS = Object.keys(CULTURES);

export function placeName(rng, culture, used) {
  const c = CULTURES[culture];
  for (let i = 0; i < 40; i++) {
    let n = rng.pick(c.pre) + rng.pick(c.suf);
    n = n[0].toUpperCase() + n.slice(1).toLowerCase();
    if (!used.has(n)) { used.add(n); return n; }
  }
  const n = rng.pick(c.pre) + rng.pick(c.suf) + " " + rng.int(2, 9);
  used.add(n);
  return n;
}

export const personName = (rng, culture, female) => rng.pick(female ? CULTURES[culture].female : CULTURES[culture].male);
export const dynastyName = (rng, culture) => rng.pick(CULTURES[culture].dyn);

/* Heraldry: tinctures and charges for procedurally designed coats of arms. */
export const TINCTURES = {
  gules: "#a3192b", azure: "#1f3f8f", vert: "#1f6b34", sable: "#1d1b1f", purpure: "#5e2a76",
  or: "#d8a826", argent: "#e8e6df", tenne: "#b8621d", sanguine: "#6e1a1a", celeste: "#4f8ccf",
};
export const METALS = ["or", "argent"];
export const COLOURS = ["gules", "azure", "vert", "sable", "purpure", "tenne", "sanguine", "celeste"];
export const DIVISIONS = ["plain", "perPale", "perFess", "perBend", "quarterly", "chevron", "pale", "fess", "bend", "saltire", "cross", "chief", "bordure", "gyronny"];
export const CHARGES = ["none", "lion", "eagle", "tower", "crown", "star", "cross", "fleur", "sword", "moon", "tree", "ship", "boar", "stag", "key", "rose"];
