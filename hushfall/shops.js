// Five shops with their own rooms, stock, prices and people behind the counter.
// Everything wearable is tried on in the shop before any money changes hands.
const lookLists = {
  hair: hairTypes, hairColor: hairColors, wear: headwear, extra: extraTypes, outfit: outfits, cloth: cloths,
  coat: Object.keys(coatColors), shoes: shoeTypes, neck: neckTypes, ears: earTypes, hands: handTypes,
};
const clothNames = { 10: "Deep teal", 11: "Mustard", 12: "Wine", 13: "Lilac", 14: "Blackcurrant", 15: "Ivory" };
function itemName(key, i) {
  if (key === "cloth") return (clothNames[i] || "Plain") + " cloth";
  if (key === "coat") return lookLists.coat[i] + " coat lining";
  const o = lookLists[key][i];
  return typeof o === "string" ? o : o[0];
}
// Things that are carried or kept rather than worn.
const goods = {
  kibble: { name: "Tinned pilchards", price: 5, kind: "pet", text: "The good kind, with the key on the lid. Somebody at home will know the sound.", use: "for the bowl" },
  toy: { name: "Felt mouse", price: 7, kind: "pet", text: "Hand-stitched. One ear is already coming off, which seems to be the point.", use: "for the flat" },
  candle: { name: "Beeswax candle", price: 6, kind: "gift", text: "Burns for nine hours. The box says it is “for remembering.”", use: "someone would like this" },
  stamps: { name: "Book of stamps", price: 8, kind: "gift", text: "Twelve first class. For letters that ought to go by post.", use: "someone would like this" },
  flask: { name: "Steel flask", price: 16, kind: "gift", text: "Keeps coffee hot until morning. Even bad coffee.", use: "someone would like this" },
  record: { name: "“Quay Lights”, trumpet and band", price: 24, kind: "gift", text: "Shellac, one careful owner. A name is pencilled on the sleeve: Marta.", use: "someone would like this" },
  plant: { name: "Potted fern", price: 14, kind: "home", text: "Likes shade and being ignored. You two will get along." },
  lights: { name: "Paper lanterns", price: 19, kind: "home", text: "A string of six. The flat needs something kinder than the big light." },
  print: { name: "Framed harbour print", price: 23, kind: "home", text: "Bracken Quay before the lamps went electric. There are figures on the slipway." },
  player: { name: "Portable record player", price: 48, kind: "home", text: "Red leatherette. Turns a little slow, so everything sounds like late evening." },
  clock: { name: "Mantel clock", price: 34, kind: "home", text: "It stopped at ten to four. Quill swears it has started again twice." },
};
const stockOf = (key, list, price) => list.map((i, n) => ({ key, i, price: Array.isArray(price) ? price[n] : price }));
const shops = {
  late: {
    keeper: "Sefa", open: "Open till the last bus",
    look: { hair: 16, hairColor: 1, skin: 7, outfit: 12, cloth: 10, extra: 1, body: 3, beard: 0, eye: 1, mouth: 3 },
    at: { x: 3.4, z: -2.0 }, bulbs: [[-3.2, 3.6, -1.2], [0.6, 3.6, -0.6], [3.8, 3.1, -1.3]],
    sections: [["Shelves", ["kibble", "toy", "candle", "stamps", "flask"], { x: -2.6, z: 0.15, y: 2.3, pz: -2.2 }], ["For the flat", ["plant", "lights", "print"], { x: 0.5, z: 0.15, y: 2.1, pz: -2.2 }]],
    greet: [
      ["You’re the new face from upstairs on Friday Street. I’m Sefa. I know everyone’s milk."],
      ["Back again. Milk’s fresh, bread’s yesterday’s, gossip’s tonight’s.", "You look like someone who forgot to eat. Aisle one.", "If it’s raining, I sell umbrellas. If it isn’t, I sell hope."],
    ],
    chat: [
      "My uncle opened this place so he’d have somewhere to be at three in the morning. Now it’s my turn to be awake.",
      "Third torch battery I’ve sold today. Everybody’s checking their sheds for something.",
      "Someone buys twelve candles every Friday. Pays in old coins. Never blinks. I give a discount for blinking.",
    ],
    dark: ["You’re pale. Paler. Do you want a biscuit? You used to want a biscuit.", "The light by the fridge buzzes when you come in now. Isn’t that funny?"],
    broke: "Put it on a high shelf in your mind. Come back Friday.", sold: ["Good choice. I’d have said that either way.", "Bag’s free. Tonight only. Don’t tell the bags."],
  },
  thrift: {
    keeper: "Juno", open: "Secondhand, first rate",
    look: { hair: 36, hairColor: 14, skin: 3, outfit: 11, cloth: 13, extra: 10, neck: 6, ears: 2, body: 1, shoes: 4, hands: 3 },
    at: { x: 3.3, z: -1.9 }, bulbs: [[-3.4, 3.4, -1], [0.3, 3.5, 0.3], [3.8, 3.2, -1.2]],
    sections: [
      ["Rails", [...stockOf("outfit", [10, 11, 12, 13], [32, 74, 38, 46]), ...stockOf("cloth", [10, 11, 12, 13], 9)], { x: -3, z: 0.1, y: 2.35, pz: -2.2 }],
      ["Shoes", stockOf("shoes", [1, 2, 7], [26, 34, 45]), { x: 0.3, z: 0.1, y: 1.9, pz: -2.4 }],
      ["Hats", stockOf("wear", [6, 7], [17, 14]), { x: 5.2, z: 0.6, y: 2.2, pz: -1.9 }],
    ],
    greet: [
      ["Come in, come in. Everything here’s been loved once already. That’s the hard part done."],
      ["There you are! I put something aside and then sold it. Sorry. Look anyway.", "Touch everything. That’s how it chooses you.", "If you find a ticket stub in a pocket, you have to tell me where it was to."],
    ],
    chat: [
      "House clearances, mostly. People move, or they don’t come home. I try not to guess which from the coats.",
      "I had a coat in last week with a letter sewn in the lining. Very old hand. I sewed it back. Felt rude not to.",
      "I’m saving for a shop with a window that faces the sun. I’ve heard good things about it.",
    ],
    dark: ["Oh, you’ve gone full nocturne. The cheekbones! What’s your secret? Actually, don’t.", "Cold hands. Here, gloves. No, really, take a look at the gloves."],
    broke: "It’ll wait. It’s waited since 1974.", sold: ["It was waiting for you. I say that a lot, but I meant it that time.", "Wear it somewhere it’d be proud of."],
  },
  hair: {
    keeper: "Mama Ife", open: "Walk-ins till late",
    look: { hair: 38, hairColor: 1, skin: 2, outfit: 14, cloth: 14, extra: 0, neck: 2, ears: 1, body: 5, hands: 3, mouth: 0, nose: 1 },
    at: { x: 3.1, z: -1.5 }, bulbs: [[-3.4, 3.2, -1.6], [0, 3.2, -1.6], [3.7, 3.3, -0.9]],
    sections: [
      ["Styles", stockOf("hair", [34, 35, 36, 37, 38, 39], [48, 62, 55, 40, 36, 30]), { x: -3.1, z: 0.2, y: 2.4, pz: -1.8 }, "chair"],
      ["Color bar", stockOf("hairColor", [12, 13, 14, 15], 22), { x: 0, z: 0.2, y: 2.4, pz: -1.8 }, "chair"],
      ["Wraps", stockOf("wear", [8], 15), { x: 5.1, z: 0.7, y: 2.2, pz: -1.5 }],
    ],
    greet: [
      ["Sit, sit. Who’s been doing your edges, the wind? I’m Ife. Everybody says Mama, even the ones older than me."],
      ["You let it rest since last time? Good. Hair knows when you’re lying.", "Chair’s warm. Talk or don’t talk, both are free.", "I had four heads today and every one of them had a story. You’re the fifth."],
    ],
    chat: [
      "Folasade was in this morning. Three hours, and I now know the business of every soul in that choir.",
      "Hair remembers. Bad sleep, bad love, bad water. Yours says bad sleep.",
      "My grandmother braided maps. Which road, which river, which house to pass by after dark. I still braid that last one in.",
    ],
    dark: ["Your scalp is cold, child. Not chilly. Cold. Sit a while. I’m not going to ask.", "It grows so fast now. And it won’t grey. I’ve only ever seen that once, on a woman who never came by day."],
    broke: "I don’t do discounts, but I do do Fridays.", sold: ["Look at you. Look at you! Go and walk past somebody.", "Wrap it at night. I will know."],
  },
  pawn: {
    keeper: "Mr. Quill", open: "Loans · Unredeemed goods",
    look: { hair: 26, hairColor: 8, skin: 10, outfit: 0, cloth: 3, extra: 9, beard: 3, body: 1, hands: 2, brow: 5, nose: 5, mouth: 2 },
    at: { x: 2.6, z: -2.0 }, bulbs: [[-3.4, 3.1, -1.4], [0.2, 2.9, -1.2], [3.6, 3.0, -1.5]],
    sections: [
      ["Glass case", [...stockOf("neck", [1, 2, 3, 4, 5, 6], [44, 88, 65, 18, 39, 28]), ...stockOf("ears", [1, 2, 3, 4, 5], [24, 36, 21, 16, 27])], { x: -2.4, z: 0.15, y: 1.9, pz: -1.4 }],
      ["Watches", [...stockOf("hands", [1, 2, 3, 4, 5], [29, 95, 26, 33, 12]), ...stockOf("extra", [9, 10, 11], [31, 24, 28])], { x: 0.3, z: 0.15, y: 1.9, pz: -1.4 }],
      ["Shelf", ["record", "player", "clock"], { x: 5.1, z: 0.7, y: 2.2, pz: -2 }],
    ],
    greet: [
      ["Ambrose Quill. I buy regrets and sell them as bargains. Mind the glass."],
      ["Ah. The night worker. Looking, or looking away?", "Everything on the left is honest. Everything on the right is priced accordingly.", "I had that very chain in twice this year. It keeps coming home."],
    ],
    chat: [
      "A gentleman came by asking after old fares. Brass, from the carriages. I said I’d never seen one. I had, of course. I just didn’t care for his shoes. No mud on them.",
      "People think I hear their secrets. I hear what they think their secrets are worth.",
      "There are more wedding rings than last winter. I don’t like it when the trays fill up.",
    ],
    dark: ["You cast a very poor reflection in that case. Old glass. Must be the glass.", "You looked at the clock and it started. I shall be adding five pounds."],
    broke: "I could write you a ticket. I’d rather you slept.", sold: ["Sold, and may it be happier with you.", "No returns. That’s not policy, it’s philosophy."],
  },
  tailor: {
    keeper: "Celestine Vesper", open: "By appointment, or by nerve",
    look: { hair: 37, hairColor: 1, skin: 4, outfit: 15, cloth: 14, neck: 3, ears: 5, body: 1, shoes: 6, eye: 6, mouth: 0, brow: 3, hands: 1 },
    at: { x: 2.8, z: -1.8 }, bulbs: [[-3.6, 3.4, -1.1], [0, 3.8, 0.4], [3.6, 3.4, -1.1]],
    sections: [
      ["Collection", [...stockOf("outfit", [14, 15, 16, 17], [128, 235, 260, 185]), ...stockOf("cloth", [14, 15], 24)], { x: -3, z: 0.1, y: 2.5, pz: -2 }],
      ["Shoes", stockOf("shoes", [3, 4, 5, 6], [92, 108, 84, 122]), { x: 0.1, z: 0.1, y: 1.9, pz: -2.2 }],
      ["Linings", stockOf("coat", [6, 7, 8], 70), { x: 5.2, z: 0.6, y: 2.2, pz: -1.8 }],
    ],
    greet: [
      ["Good evening. Vesper. You may look with your hands if they’re clean. Are they clean?"],
      ["You came back. People do, once they’ve seen themselves properly.", "Shoulders down. There. That’s free.", "I’ve let nothing out this week but opinions."],
    ],
    chat: [
      "My mother dressed a woman named Sabine who never aged out of her measurements. Forty years, one paper pattern.",
      "A good coat is a room you take with you. Think what you’d like to happen in it.",
      "They pay late in this street, and only after dark. I’ve learned to like both.",
    ],
    dark: ["Your measurements have settled. They won’t move again, will they? No. I shan’t write that down.", "Black, I think, from now on. Not for mourning. For the laundry."],
    broke: "One day. I do keep a list of one-days.", sold: ["Yes. That is the person who should have walked in.", "Hang it. Never fold it. If it bleeds, cold water."],
  },
};
for (const s of Object.values(shops)) for (const sec of s.sections) sec[1] = sec[1].map((o) => (typeof o === "string" ? { id: o, price: goods[o].price } : o));

// ------------------------------------------------------------------- Rooms
const shopActors = {}, shopProps = {};
function shopRoom(kind) {
  return (rooms["shop-" + kind] ??= buildShop(kind));
}
function buildShop(kind) {
  const group = new T.Group(), first = positions.length, b = box, bulbs = [], s = shops[kind],
    extra = (shopProps[kind] = new T.Group());
  cameraGrid=group.userData.cameraGrid=new Map();
  extra.visible = false;
  scene.add(extra);
  extraGroups.push(extra);
  const label = (lines, x, y, z, wide, high, paper, ink, size, turn = 0) => {
    const m = sign(group, lines, x, y, z, wide, high, paper, ink, size);
    m.rotation.y = turn;
  };
  function lamp(x, y, z, shade, metal, glow = 0xffac55) {
    bulbs.push(new T.Vector3(x, y, z));
    b(x, (y + 5) / 2, z, 0.04, 5 - y, 0.04, metal);
    b(x, y + 0.23, z, 0.4, 0.09, 0.4, metal);
    b(x, y + 0.11, z, 0.58, 0.18, 0.58, shade);
    b(x, y - 0.04, z, 0.42, 0.2, 0.42, 0xffe9a8);
    const l = new T.Sprite(new T.SpriteMaterial({ map: halo, color: glow, depthWrite: false, transparent: true, blending: T.AdditiveBlending }));
    l.position.set(x, y - 0.17, z);
    l.scale.setScalar(2.9);
    group.add(l);
  }
  // Floor, walls, skirting and the street door every room shares.
  function shell(o) {
    if (o.tiles) {
      for (let i = 0; i < 15; i++) for (let j = 0; j < 12; j++) b(-5.6 + i * 0.8, -0.06, -3.5 + j * 0.8, 0.79, 0.12, 0.79, o.tiles[(i + j) % 2]);
    } else for (let j = 0; j < 28; j++) b(0, -0.061, -3.65 + j * 0.335, 12, 0.12, 0.33, o.planks[j % o.planks.length]);
    b(0, 2.5, -3.87, 12, 5, 0.3, o.wall);
    for (const e of [-1, 1]) {
      b(e * 5.97, 2.5, 0, 0.23, 5, 8, o.side);
      if (o.panel) for (let i = 0; i < 10; i++) b(e * 5.83, 1.05, -3.65 + i * 0.85, 0.12, 2.1, 0.07, o.trim);
      for (const y of [0.1, 2.12, 4.6]) b(e * 5.82, y, 0, 0.1, 0.1, 8, o.trim);
    }
    for (const y of [0.1, 3.9, 4.05]) b(0, y, -3.66, 12, 0.09, 0.14, o.trim);
    // Door to the street, with the lamps of the pavement behind the glass.
    b(5.78, 1.35, 1.9, 0.12, 2.7, 1.5, o.trim);
    b(5.7, 1.6, 1.9, 0.06, 1.7, 1.06, 0x3c5a70);
    b(5.67, 2.0, 1.62, 0.04, 0.34, 0.12, 0xffd27a);
    b(5.66, 1.5, 1.9, 0.05, 0.07, 1.1, o.trim);
    b(5.62, 1.1, 1.36, 0.08, 0.24, 0.06, 0xd0a04e);
    b(4.9, 0.016, 1.9, 1.3, 0.02, 1.4, o.mat);
  }
  function counter(x, z, wide, top, front, trim) {
    b(x, 0.5, z, wide, 1, 0.9, front);
    const n = Math.round(wide / 0.7);
    for (let i = 0; i < n; i++) b(x - wide / 2 + (wide * (i + 0.5)) / n, 0.52, z + 0.47, (wide / n) * 0.8, 0.66, 0.05, dim(front, 0.72));
    b(x, 1.05, z, wide + 0.2, 0.1, 1.06, top);
    b(x, 0.97, z + 0.53, wide + 0.2, 0.05, 0.04, trim);
  }
  function till(x, z) {
    b(x, 1.27, z, 0.52, 0.34, 0.46, 0x5b3a26);
    b(x, 1.53, z - 0.08, 0.46, 0.2, 0.2, 0xb58a45);
    b(x, 1.55, z + 0.03, 0.34, 0.1, 0.02, 0xeae2c8);
    for (let i = 0; i < 6; i++) b(x - 0.15 + (i % 3) * 0.15, 1.36 - Math.floor(i / 3) * 0.09, z + 0.24, 0.08, 0.05, 0.03, 0xe6dcc4);
  }
  // A rail of hung clothes seen from the shop floor.
  function rail(x, z, wide, y, list, metal) {
    b(x, y + 0.42, z, wide, 0.05, 0.05, metal);
    for (const e of [-1, 1]) b(x + (e * wide) / 2, (y + 0.42) / 2, z, 0.06, y + 0.42, 0.06, metal);
    const n = Math.floor(wide / 0.17);
    for (let i = 0; i < n; i++) {
      const c = list[i % list.length], u = x - wide / 2 + 0.12 + i * 0.17, long = 0.72 + 0.36 * ((i * 7) % 3) / 2;
      b(u, y + 0.34, z, 0.02, 0.1, 0.02, metal);
      b(u, y + 0.24 - long / 2, z, 0.12, long, 0.5, c);
      b(u, y + 0.2, z, 0.125, 0.1, 0.56, dim(c, 0.8));
      if (i % 3 === 0) b(u, y + 0.24 - long * 0.8, z + 0.26, 0.125, 0.05, 0.01, mixColor(c, 0xffffff, 0.3));
    }
  }
  const frame = (x, y, z, W, H, edge, inside) => { b(x, y, z, W, H, 0.06, edge); b(x, y, z + 0.04, W - 0.13, H - 0.13, 0.03, inside); };
  if (kind === "late") {
    shell({ tiles: [0xb9ad8e, 0x4d7466], wall: 0x47635a, side: 0x3b524b, trim: 0x23302e, mat: 0x7c3431 });
    // Three bays of shelves, faced up with tins, jars and boxes.
    const colors = [0xb8442f, 0xd9a13b, 0x3f7f69, 0x35588c, 0xe3d2a8, 0x8a3f5c, 0x6d8f3f];
    for (const [x0, wide] of [[-3.7, 3.3], [-0.2, 2.5]]) {
      b(x0, 1.45, -3.45, wide + 0.2, 2.8, 0.1, 0x31211b);
      for (let j = 0; j < 5; j++) {
        const y = 0.32 + j * 0.56;
        b(x0, y, -3.12, wide + 0.16, 0.06, 0.62, 0x6b452e);
        b(x0, y - 0.03, -2.8, wide + 0.16, 0.09, 0.03, 0xe7dfc6);
        const n = Math.floor(wide / 0.19);
        for (let i = 0; i < n; i++) {
          if ((i * 5 + j * 3) % 11 === 0) continue;
          const c = colors[(Math.floor(i / 3) + j * 2) % 7], x = x0 - wide / 2 + 0.1 + i * 0.19, tall = 0.2 + 0.1 * ((Math.floor(i / 3) + j) % 3);
          b(x, y + 0.03 + tall / 2, -3.0, 0.15, tall, 0.2, c);
          b(x, y + 0.03 + tall * 0.55, -2.895, 0.12, tall * 0.36, 0.01, i % 2 ? 0xf0e6cc : mixColor(c, 0xffffff, 0.55));
          if (tall > 0.26) b(x, y + 0.05 + tall, -3.0, 0.09, 0.05, 0.12, 0xb9b3a0);
        }
        for (let i = 0; i < 3; i++) b(x0 - wide / 3 + (i * wide) / 3, y - 0.03, -2.78, 0.16, 0.08, 0.02, 0xf3c33d);
      }
      for (const e of [-1, 1]) b(x0 + e * (wide / 2 + 0.1), 1.45, -3.12, 0.07, 2.8, 0.66, 0x4a3023);
    }
    // A humming fridge on the left wall and fruit by the door.
    b(-5.5, 1.35, -1.6, 0.8, 2.7, 1.9, 0xb9c4c2);
    b(-5.08, 1.45, -1.6, 0.05, 2.2, 1.66, 0x7fc3cf);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) b(-5.03, 0.62 + j * 0.52, -2.28 + i * 0.2, 0.05, 0.3, 0.12, [0xf4f0e4, 0xe2902f, 0x4d9a62, 0xc7403a][(i + j * 3) % 4]);
    b(-5.05, 2.62, -1.6, 0.06, 0.22, 1.7, 0xd64b3c);
    counter(3.9, -0.95, 3.1, 0x9a6a42, 0x3f5f55, 0xd2a454);
    till(3.0, -1.0);
    for (let i = 0; i < 4; i++) {
      b(4.0 + i * 0.3, 1.24, -0.98, 0.2, 0.28, 0.2, [0xe06a5a, 0xf1cf5a, 0x8ccf9d, 0xd99ad0][i]);
      b(4.0 + i * 0.3, 1.41, -0.98, 0.15, 0.06, 0.15, 0xb0453a);
    }
    for (let i = 0; i < 9; i++) b(2.7 + i * 0.29, 2.55 + (i % 2) * 0.32, -3.6, 0.24, 0.27, 0.06, colors[i % 7]);
    b(4.0, 1.9, -3.55, 2.9, 0.06, 0.4, 0x6b452e);
    for (let i = 0; i < 12; i++) b(2.75 + i * 0.22, 2.08, -3.5, 0.13, 0.3, 0.13, [0x5b7a3a, 0x8c5a2a, 0x3b3f4a][i % 3]);
    label(["LATE", "but here"], 4.05, 3.4, -3.58, 1.7, 0.62, "#9b2f2c", "#ffe9bd", 66);
    label(["Lost: grey cat. Answers to Admiral."], 5.83, 2.75, -1.2, 1.0, 0.7, "#e9dfc6", "#2b2320", 24, -PI / 2);
    for (const [x, c] of [[0.7, 0xd8772c], [1.25, 0x8fae3f]]) {
      b(x + 0.9, 0.42, -2.6, 0.5, 0.5, 0.6, 0x7a5536);
      for (let i = 0; i < 9; i++) prop(extra, "ball", x + 0.76 + (i % 3) * 0.14, 0.72, -2.78 + Math.floor(i / 3) * 0.16, 0.15, 0.15, 0.15, c);
    }
    lamp(-3.2, 3.7, -1.2, 0xe8e2cc, 0x39463f);
    lamp(0.6, 3.7, -0.6, 0xe8e2cc, 0x39463f);
    lamp(3.8, 3.4, -1.3, 0xe8e2cc, 0x39463f);
  } else if (kind === "thrift") {
    shell({ planks: [0x7c5a46, 0x6c4c3c, 0x745341], wall: 0x553450, side: 0x46304c, trim: 0x2a1a30, mat: 0xc06a8c, panel: 1 });
    rail(-3.75, -2.6, 3.4, 1.45, [0x4a6d8c, 0xb8562f, 0xd9b65b, 0x5b7a55, 0x8b2f45, 0x6a5a8c, 0xd9cdb4], 0xb8a27a);
    rail(-3.75, -3.35, 3.4, 2.75, [0x2f3f5c, 0x8c6a3a, 0x7a3f5b, 0x3c5f56, 0xb09a7a], 0xb8a27a);
    // Shoes in rows on painted steps.
    for (let j = 0; j < 4; j++) {
      b(0.3, 0.2 + j * 0.36, -2.5 - j * 0.26, 2.7, 0.08, 0.36, 0xd8a6bd);
      b(0.3, 0.1 + j * 0.36, -2.36 - j * 0.26, 2.7, 0.2, 0.05, 0xa9708c);
      for (let i = 0; i < 7; i++) for (const e of [-0.055, 0.055]) {
        const c = [0xe8e2d2, 0xa3262f, 0x26211e, 0x3f6f8c, 0x8a5a34][(i * 2 + j) % 5];
        prop(extra, "boot", -0.85 + i * 0.38 + e, 0.32 + j * 0.36, -2.5 - j * 0.26, 0.1, 0.13, 0.26, c).rotation.y = PI;
        b(-0.85 + i * 0.38 + e, 0.252 + j * 0.36, -2.5 - j * 0.26, 0.1, 0.02, 0.26, 0xf0ebdd);
      }
    }
    label(["ALL SHOES", "HAVE STORIES"], 0.3, 2.35, -3.68, 1.9, 0.62, "#f0c9d8", "#4a1f3a", 40);
    frame(0.3, 3.25, -3.69, 1.5, 0.9, 0xc49a50, 0x2f5f6a);
    b(0.05, 3.2, -3.63, 0.4, 0.5, 0.02, 0xe8b45c);
    b(0.55, 3.1, -3.63, 0.3, 0.36, 0.02, 0xd0607a);
    // Hats on pegs, a fitting curtain and a sagging sofa.
    for (let i = 0; i < 6; i++) {
      const x = 2.5 + (i % 3) * 1.0, y = 2.35 + Math.floor(i / 3) * 0.75;
      b(x, y, -3.6, 0.08, 0.08, 0.24, 0xb8a27a);
      prop(extra, "limb", x, y - 0.02, -3.45, 0.5, 0.04, 0.5, [0x7a5a34, 0x33333c, 0x8c3f4a][i % 3]).rotation.x = 1.15;
      prop(extra, "ball", x, y + 0.04, -3.36, 0.28, 0.26, 0.26, [0x8a6a3f, 0x44444f, 0xa04c58][i % 3]);
    }
    counter(3.7, -0.95, 2.7, 0xd09ab2, 0x5c3a62, 0xe6c06a);
    till(4.4, -1.0);
    for (let i = 0; i < 5; i++) b(2.7 + i * 0.12, 1.14 + 0.02 * (i % 2), -0.8, 0.09, 0.05, 0.3, [0xe8c25a, 0x74b0a4, 0xd9688c][i % 3]);
    for (let i = 0; i < 9; i++) b(-5.68, 1.7, -1.6 + i * 0.2, 0.12 + 0.05 * (i % 2), 3.2, 0.2, i % 2 ? 0xa33a52 : 0x82283f);
    b(-5.65, 3.36, -0.8, 0.12, 0.08, 2.1, 0xe0b558);
    // Fairy lights along the ceiling line, and a mirror ball that still turns.
    for (let i = 0; i < 26; i++) b(-5.6 + i * 0.45, 3.72 - 0.16 * sin((i % 6) / 5 * PI), -3.52, 0.07, 0.09, 0.07, [0xffe9a8, 0xffc0d0, 0xffd9a0][i % 3]);
    const ball = prop(extra, "ball", -1.2, 3.8, -0.6, 0.62, 0.62, 0.62, 0xb9c6d2);
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, v = 1 - (2 * (i + 0.5)) / 26, q = Math.sqrt(1 - v * v);
      prop(extra, "block", -1.2 + cos(a) * q * 0.3, 3.8 + v * 0.3, -0.6 + sin(a) * q * 0.3, 0.09, 0.09, 0.09, i % 3 ? 0xe8f0f6 : 0xffd9a8);
    }
    b(-1.2, 4.5, -0.6, 0.03, 0.8, 0.03, 0x2a1a30);
    lamp(-3.4, 3.4, -0.7, 0xe07a9a, 0xb8a27a, 0xff9a7a);
    lamp(1.1, 3.6, -0.3, 0x74b0a4, 0xb8a27a);
    lamp(3.8, 3.3, -1.2, 0xe8c25a, 0xb8a27a);
  } else if (kind === "hair") {
    shell({ tiles: [0xd9c9b4, 0x2e4f4b], wall: 0x1f5a54, side: 0x1a4a46, trim: 0xb48a3f, mat: 0xb5503c });
    // Two stations: arched mirrors ringed with bulbs, chairs turned to face them.
    for (const x of [-3.1, 0]) {
      frame(x, 2.25, -3.66, 1.6, 2.0, 0xd8ab4f, 0x5f7f8c);
      b(x - 0.3, 2.4, -3.58, 0.14, 1.4, 0.01, 0x86a5b0);
      for (let i = 0; i < 7; i++) for (const e of [-1, 1]) b(x + e * 0.82, 1.4 + i * 0.29, -3.58, 0.1, 0.1, 0.08, 0xfff0c4);
      b(x, 0.98, -3.42, 1.9, 0.1, 0.56, 0x7a4a2c);
      b(x, 0.66, -3.5, 1.8, 0.5, 0.36, 0x5b3420);
      for (let i = 0; i < 7; i++) b(x - 0.78 + i * 0.25, 1.15 + 0.04 * (i % 3), -3.42, 0.1, 0.24 + 0.07 * (i % 3), 0.1, [0xe0b04a, 0x7a3f5b, 0xe9e2cf, 0x3f8a7a][i % 4]);
      const chair = 0x8a2f2c;
      prop(extra, "limb", x, 0.08, -1.75, 0.72, 0.09, 0.72, 0xb9bcc0);
      prop(extra, "limb", x, 0.3, -1.75, 0.14, 0.44, 0.14, 0xd4d7da);
      b(x, 0.56, -1.75, 0.68, 0.16, 0.66, chair);
      b(x, 1.0, -1.42, 0.62, 0.78, 0.14, chair);
      for (const e of [-1, 1]) b(x + e * 0.38, 0.78, -1.75, 0.08, 0.07, 0.6, 0xc9ccd0);
      for (let k = 0; k < 3; k++) b(x, 0.76 + k * 0.22, -1.34, 0.5, 0.03, 0.02, dim(chair, 0.6));
      b(x, 0.2, -2.24, 0.5, 0.05, 0.2, 0xb9bcc0);
    }
    // Styles on the wall, picked out like portraits.
    for (let i = 0; i < 4; i++) {
      const x = 2.0 + i * 0.98;
      frame(x, 2.7, -3.67, 0.78, 1.0, 0xd8ab4f, [0xc97a4a, 0x3a5d7a, 0x8a3f5b, 0xd2b05a][i]);
      const skin = [0x5e3829, 0x3f261d, 0x8f5b40, 0x6e4330][i];
      b(x, 2.42, -3.6, 0.2, 0.2, 0.03, skin);
      prop(extra, "ball", x, 2.68, -3.58, 0.3, 0.38, 0.12, skin);
      prop(extra, "ball", x, 2.84, -3.59, [0.6, 0.36, 0.34, 0.44][i], [0.5, 0.3, 0.22, 0.34][i], 0.12, 0x15100f);
      if (i % 2) for (const e of [-1, 1]) for (let k = 0; k < 4; k++) prop(extra, "ball", x + e * 0.17, 2.72 - k * 0.11, -3.57, 0.09, 0.12, 0.08, k % 2 ? 0x1f1716 : 0x120d0c);
    }
    counter(3.7, -0.75, 2.5, 0xe6d5b8, 0x2b6b62, 0xd8ab4f);
    till(4.5, -0.8);
    for (let i = 0; i < 3; i++) {
      const x = 2.7 + i * 0.42;
      prop(extra, "limb", x, 1.18, -0.75, 0.16, 0.16, 0.16, 0xd9c9b4);
      prop(extra, "skull", x, 1.42, -0.75, 0.24, 0.32, 0.27, 0xd9c9b4);
      prop(extra, "ball", x, 1.52, -0.73, [0.34, 0.3, 0.42][i], [0.24, 0.2, 0.36][i], [0.34, 0.3, 0.38][i], [0x7d1826, 0x1c5444, 0x15100f][i]);
    }
    b(3.6, 1.45, -3.4, 3.7, 0.06, 0.34, 0x7a4a2c);
    for (let i = 0; i < 15; i++) b(1.95 + i * 0.235, 1.62, -3.4, 0.13, 0.28, 0.13, [0xe0b04a, 0xe9e2cf, 0x3f8a7a, 0xb5503c][i % 4]);
    // A hood dryer and a spider plant that has outlived two landlords.
    b(-5.3, 0.55, -1.1, 0.7, 1.1, 0.7, 0x8a2f2c);
    prop(extra, "limb", -5.5, 1.5, -1.3, 0.08, 1.4, 0.08, 0xc9ccd0);
    prop(extra, "ball", -5.25, 2.05, -1.1, 0.72, 0.62, 0.72, 0xe6d5b8);
    prop(extra, "limb", -5.25, 1.86, -1.1, 0.7, 0.1, 0.7, 0xd8ab4f);
    b(-5.4, 3.2, -3.1, 0.4, 0.3, 0.4, 0xb5503c);
    for (let i = 0; i < 14; i++) b(-5.4 + 0.42 * sin(i), 3.2 - 0.12 * (i % 4), -3.1 + 0.42 * cos(i), 0.07, 0.62, 0.07, i % 2 ? 0x6f9a55 : 0x9cbf78, i);
    label(["CROWN & COIL"], -1.55, 3.55, -3.68, 2.6, 0.42, "#0e2a28", "#ffdf9c", 34);
    lamp(-3.1, 3.3, -1.5, 0xe6d5b8, 0xd8ab4f);
    lamp(0, 3.3, -1.5, 0xe6d5b8, 0xd8ab4f);
    lamp(3.7, 3.4, -0.9, 0xb5503c, 0xd8ab4f);
  } else if (kind === "pawn") {
    shell({ planks: [0x4e3a2c, 0x443125, 0x4a3729], wall: 0x3b4430, side: 0x343c2b, trim: 0x20241a, mat: 0x5b4a2e, panel: 1 });
    // Glass cases across the front, brass grille above the keeper's end.
    for (const [x, wide] of [[-2.4, 2.6], [0.4, 2.2]]) {
      b(x, 0.42, -1.25, wide, 0.84, 0.86, 0x3a2519);
      b(x, 0.98, -1.25, wide - 0.06, 0.24, 0.78, 0x6f7f6a);
      b(x, 1.12, -1.25, wide, 0.04, 0.86, 0x9fb39c);
      for (const e of [-1, 1]) b(x + (e * wide) / 2, 0.98, -0.84, 0.06, 0.32, 0.06, 0xc79a42);
      b(x, 0.86, -0.8, wide, 0.05, 0.04, 0xc79a42);
      b(x, 0.96, -0.86, wide - 0.2, 0.16, 0.02, 0x5c1f2a);
      for (let i = 0; i < 11; i++) {
        const u = x - wide / 2 + 0.24 + (i * (wide - 0.48)) / 10;
        b(u, 0.97, -0.835, 0.09, 0.05 + 0.05 * (i % 2), 0.02, i % 3 === 1 ? 0xe4e8ea : 0xf0c04c);
        b(u, 1.155, -1.2 + 0.12 * (i % 3), 0.1, 0.03, 0.1, [0xe7b650, 0xd6dce0, 0xb0323c, 0x3f8f7a][i % 4]);
      }
    }
    counter(3.6, -1.15, 3.2, 0x5b3a24, 0x33241a, 0xc79a42);
    for (let i = 0; i < 15; i++) if (i < 5 || i > 9) b(2.1 + i * 0.215, 1.85, -0.75, 0.035, 1.5, 0.035, 0xc79a42);
    for (const y of [1.14, 2.6]) b(3.6, y, -0.75, 3.2, 0.06, 0.06, 0xc79a42);
    till(4.7, -1.25);
    // Clocks that disagree, a trumpet, two guitars and a wall of drawers.
    for (const [x, y, r] of [[-4.6, 3.0, 0.42], [-3.55, 3.25, 0.3], [-2.7, 2.85, 0.36], [-1.75, 3.2, 0.26], [-0.9, 2.95, 0.34]]) {
      prop(extra, "limb", x, y, -3.6, r * 2, 0.1, r * 2, 0x7a5230).rotation.x = PI / 2;
      prop(extra, "limb", x, y, -3.55, r * 1.7, 0.08, r * 1.7, 0xeadfc2).rotation.x = PI / 2;
      const a = x * 3.3;
      b(x + 0.06 * sin(a), y + 0.06 * cos(a), -3.5, 0.03, r * 0.75, 0.01, 0x1c1814);
      b(x + 0.08, y, -3.5, r * 0.55, 0.03, 0.01, 0x1c1814);
    }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 9; i++) {
      b(-4.75 + i * 0.5, 0.42 + j * 0.42, -3.52, 0.46, 0.38, 0.22, (i + j) % 2 ? 0x5a3c26 : 0x4e3320);
      b(-4.75 + i * 0.5, 0.42 + j * 0.42, -3.39, 0.1, 0.05, 0.03, 0xc79a42);
    }
    for (const [x, c] of [[0.5, 0xa4622f], [1.4, 0x6a2a22]]) {
      prop(extra, "ball", x, 1.75, -3.5, 0.52, 0.56, 0.12, c);
      prop(extra, "ball", x, 2.1, -3.5, 0.4, 0.4, 0.12, c);
      prop(extra, "limb", x, 1.86, -3.43, 0.15, 0.02, 0.15, 0x1b1412).rotation.x = PI / 2;
      prop(extra, "block", x, 2.66, -3.46, 0.07, 0.9, 0.05, 0x3b2318);
      prop(extra, "block", x, 3.17, -3.46, 0.12, 0.2, 0.05, 0x241510);
    }
    for (const [y, list] of [[1.7, [0x33373c, 0x8a5a2f, 0x5b6a6f]], [2.35, [0xa3342e, 0x5a4030, 0xb58a45]], [3.0, [0x3f5a4a, 0x2a2a30, 0x8f7a5a]]]) {
      b(3.9, y, -3.4, 3.3, 0.07, 0.5, 0x5b3a24);
      list.forEach((c, i) => {
        const x = 2.7 + i * 1.1;
        b(x, y + 0.23, -3.4, 0.6, 0.38, 0.36, c);
        b(x - 0.1, y + 0.23, -3.2, 0.2, 0.2, 0.06, i % 2 ? 0xd8c79a : 0x191b1f);
        b(x + 0.18, y + 0.36, -3.2, 0.09, 0.06, 0.05, 0xe0b558);
      });
    }
    prop(extra, "limb", 4.05, 1.27, -1.1, 0.05, 0.6, 0.05, 0xe3ae45).rotation.z = 1.4;
    prop(extra, "limb", 3.72, 1.32, -1.1, 0.26, 0.12, 0.26, 0xe3ae45).rotation.z = 1.4;
    label(["We remember", "what you leave"], 2.1, 3.45, -3.67, 1.2, 0.52, "#1a2015", "#e9c46c", 30);
    lamp(-3.4, 3.2, -1.0, 0x2f6a45, 0xc79a42);
    lamp(0.4, 3.1, -1.0, 0x2f6a45, 0xc79a42);
    lamp(3.6, 3.2, -1.4, 0x2f6a45, 0xc79a42);
  } else {
    shell({ planks: [0x33232a, 0x2c1e25, 0x302128], wall: 0x3a1f38, side: 0x301a30, trim: 0x1a1019, mat: 0x7b1e2e, panel: 1 });
    for (let i = 0; i < 24; i++) b(-5.75 + i * 0.5, 2.9, -3.7, 0.05, 2.0, 0.03, i % 2 ? 0x6b4a66 : 0x9c7440);
    for (let x = -5.7; x < 6; x += 0.62) { b(x, 0.95, -3.66, 0.52, 1.6, 0.08, 0x2a1722); b(x, 0.95, -3.61, 0.36, 1.3, 0.04, 0x3b2130); }
    b(0, 1.86, -3.6, 12, 0.08, 0.16, 0xa87f42);
    // Bolts of cloth in cubbies.
    b(0.1, 2.9, -3.5, 3.0, 1.9, 0.2, 0x21141c);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) {
      const c = [0x571424, 0x20232c, 0x1f5c58, 0x7a5a30, 0x3b2a55, 0x8d8577, 0x17403b][(i * 3 + j * 2) % 7];
      b(-1.12 + i * 0.6, 2.22 + j * 0.45, -3.3, 0.5, 0.34, 0.3, c);
      b(-1.12 + i * 0.6, 2.22 + j * 0.45, -3.14, 0.36, 0.2, 0.02, mixColor(c, 0xffffff, 0.12));
      b(-1.12 + i * 0.6, 2.22 + j * 0.45, -3.13, 0.08, 0.08, 0.02, 0xd8c39a);
    }
    for (const x of [-1.42, 1.62]) b(x, 2.9, -3.3, 0.07, 1.95, 0.4, 0xa87f42);
    // Shoes on plinths, lit like relics.
    for (let i = 0; i < 4; i++) {
      const x = -1.0 + i * 0.72, h = [0.7, 0.95, 0.8, 1.05][i];
      b(x, h / 2, -2.5, 0.52, h, 0.5, 0x241620);
      b(x, h + 0.02, -2.5, 0.56, 0.05, 0.54, 0xa87f42);
      const g = new T.Group(), put = (parent, k, ...a) => prop(parent, k, ...a);
      g.position.set(x, h + 0.53, -2.5);
      g.rotation.y = PI * 0.82;
      for (const e of [-0.075, 0.075]) { const one = new T.Group(); one.position.x = e; g.add(one); buildShoe(one, put, 3 + i, 0); }
      extra.add(g);
    }
    // A gilt three-fold mirror and a dais to stand on.
    for (const [x, W, turn] of [[-5.0, 0.7, 0.5], [-4.4, 0.8, 0]]) {
      b(x, 1.9, -3.45 + turn * 0.3, W, 2.9, 0.08, 0xc2934a, turn);
      b(x + 0.02 * turn, 1.9, -3.39 + turn * 0.3, W - 0.14, 2.7, 0.04, 0x6b8794, turn);
      b(x - 0.1, 2.2, -3.36 + turn * 0.3, 0.1, 1.7, 0.02, 0x8aa6b1, turn);
    }
    prop(extra, "limb", -3.0, 0.07, -2.1, 2.5, 0.14, 1.6, 0x5a1626);
    prop(extra, "limb", -3.0, 0.03, -2.1, 2.7, 0.08, 1.8, 0xa87f42);
    b(0, 0.02, 0.9, 6.4, 0.02, 2.6, 0x4c1524);
    for (const e of [-1, 1]) { b(0, 0.032, 0.9 + e * 1.18, 6.2, 0.01, 0.05, 0xc2934a); b(e * 3.05, 0.032, 0.9, 0.05, 0.01, 2.3, 0xc2934a); }
    counter(3.7, -0.95, 2.7, 0x6b4a32, 0x2a1722, 0xc2934a);
    b(3.3, 1.13, -0.9, 0.9, 0.03, 0.6, 0x1f5c58);
    b(3.3, 1.16, -0.75, 0.6, 0.02, 0.04, 0xf1e4b8);
    b(4.4, 1.2, -0.95, 0.24, 0.2, 0.3, 0x15121a);
    b(4.4, 1.36, -0.95, 0.34, 0.12, 0.14, 0x15121a);
    b(4.27, 1.28, -0.95, 0.06, 0.24, 0.1, 0xc2934a);
    rail(4.2, -3.2, 2.6, 2.0, [0x571424, 0x1c1c24, 0x17403b, 0x8d8577, 0x2b2036, 0x4a121d], 0xc2934a);
    label(["VESPER", "& DAUGHTERS"], 4.2, 3.4, -3.66, 1.8, 0.66, "#120f18", "#e6c78c", 38);
    // Chandelier.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 2 * PI;
      b(0.72 * sin(a), 3.66, 0.4 + 0.72 * cos(a), 0.06, 0.2, 0.06, 0xefe6cf);
      b(0.72 * sin(a), 3.8, 0.4 + 0.72 * cos(a), 0.06, 0.08, 0.06, 0xffe2a0);
      b(0.36 * sin(a), 3.52, 0.4 + 0.36 * cos(a), 0.05, 0.05, 0.76, 0xc2934a, a);
    }
    lamp(-3.6, 3.5, -1.1, 0x5a1626, 0xc2934a);
    lamp(0, 4.0, 0.4, 0x5a1626, 0xc2934a);
    lamp(3.6, 3.5, -1.1, 0x5a1626, 0xc2934a);
  }
  cameraGrid=null;
  return bakeRoom(group, bulbs, first);
}
// Stand-ins for the window: real bodies and real stock, without a face.
function dummy(o, x, z, dir) {
  const a = { x, z, dir, speed: 0, model: person(0, false, { ...defaultLook, hair: 31, skin: 10, ...o }) };
  for (const m of [...a.model.head.children]) {
    if (m.userData.part && ["skull"].includes(m.userData.part)) m.material.color.setHex(0xcdb99a);
    else if (m.userData.part) a.model.head.remove(m);
  }
  for (const [, hand] of a.model.arms) for (const m of hand.children) if (m.userData.part === "ball" || m.userData.part === "limb") m.material.color.setHex(0xcdb99a);
  pose(a, 0);
  return a;
}
const shopLooks = {
  thrift: [[{ outfit: 10, cloth: 4, shoes: 2 }, -1.65, -2.3, PI - 0.4]],
  tailor: [[{ outfit: 15, cloth: 12, shoes: 6 }, -3.7, -2.2, PI - 0.35], [{ outfit: 16, cloth: 2, shoes: 5, wear: 0 }, -2.4, -2.0, PI + 0.25]],
};
function shopCast(kind) {
  if (!shopActors[kind]) {
    const s = shops[kind];
    shopActors[kind] = {
      keeper: { x: s.at.x, z: s.at.z, dir: PI, speed: 0, i: 3, model: person(0, false, { ...defaultLook, ...s.look }) },
      dummies: (shopLooks[kind] || []).map((d) => dummy(...d)),
    };
  }
  return shopActors[kind];
}

// ------------------------------------------------------------------ Visits
function enterShop(kind) {
  story.shop = kind;
  story.found ??= {};
  story.found[kind] = true;
  story.outside = { x: storefronts[kind].door.x, z: storefronts[kind].door.z, dir: storefronts[kind].s > 0 ? PI / 2 : -PI / 2, back: story.room };
  sound.tone(1560, 1240, 0.18, 0.05);
  sound.tone(1980, 1700, 0.22, 0.04, 0.09);
  room("shop");
}
function leaveShop() {
  const o = story.outside || { ...storefronts[story.shop].door, dir: 0, back: "town" };
  story.room = o.back;
  story.position = { x: o.x, z: o.z, dir: o.dir, yaw: o.dir };
  setupRoom(true);
}
function clearShop() {
  for (const g of Object.values(shopProps)) g.visible = false;
  for (const c of Object.values(shopActors)) for (const a of [c.keeper, ...c.dummies]) a.model.root.visible = false;
}
function setupShop(resume) {
  const kind = story.shop, s = shops[kind], cast = shopCast(kind);
  roomMesh("shop").visible = true;
  shopProps[kind].visible = true;
  if (!resume || !story.position) Object.assign(p, { x: 3.9, z: 2.3, dir: -PI / 2, yaw: 0 });
  for (const a of [cast.keeper, ...cast.dummies]) {
    a.model.root.visible = true;
    castOverride.push(a);
  }
  const visits = (story.visits ??= {});
  if (resume) return;
  visits[kind] = (visits[kind] || 0) + 1;
  const line = visits[kind] === 1 ? s.greet[0][0] : story.ch >= 3.5 ? s.dark[visits[kind] % s.dark.length] : s.greet[1][visits[kind] % s.greet[1].length];
  say(s.keeper + ": “" + line + "”", 6);
}
function shopGoals() {
  const kind = story.shop, s = shops[kind];
  const list = s.sections.map((sec) => ({ label: sec[0], action: "Browse", ...sec[2], r: 1.15, act: () => openStock(kind, sec) }));
  list.push({ label: s.keeper.split(" ").at(-1) === "Ife" ? s.keeper : s.keeper.split(" ")[0] === "Mr." ? s.keeper : s.keeper.split(" ")[0], action: "Talk", x: s.at.x, z: 0.3, y: 2.2, pz: s.at.z, r: 1.2, act: () => shopTalk(kind) });
  list.push({ label: "Street", action: "Leave", x: 5.0, z: 1.9, y: 2.5, r: 1.05, act: leaveShop });
  return [list, storefronts[kind].name + " · " + s.open];
}
function shopTalk(kind) {
  const s = shops[kind], told = (story.told ??= {}), n = (told[kind] = (told[kind] || 0) + 1);
  const special = townWords(kind);
  const line = special || (story.ch >= 3.5 && n % 2 ? s.dark[n % s.dark.length] : s.chat[(n - 1) % s.chat.length]);
  panel(s.keeper, line, [["Thanks", () => {}]]);
  persist();
}
// A keeper notices what they sold you. days.js adds what the day has brought.
function townWords(kind) {
  const day = typeof daily === "undefined" ? null : daily.keeperLine(kind) || firstHunger.keeperLine(kind);
  if (day) return day;
  const s = shops[kind], bought = s.sections.flatMap((x) => x[1]).filter((o) => o.key && look[o.key] === o.i && wallet.has(o.key, o.i));
  if (bought.length && !(story.praised ??= []).includes(kind)) {
    story.praised.push(kind);
    return "You’re wearing the " + itemName(bought[0].key, bought[0].i).toLowerCase() + ". Good. Things ought to be worn.";
  }
  return null;
}

// ------------------------------------------------------------- Trying on
let trying = null;
function openStock(kind, section) {
  trying = { kind, section, worn: { ...look }, pick: null };
  const face = section[1].every((o) => ["hair", "hairColor", "wear", "extra", "neck", "ears"].includes(o.key));
  trying.view = face ? "face" : "body";
  creator.turn = 0.35;
  openCreator();
  const s = shops[kind], cast = shopCast(kind);
  $("creator").classList.add("shop");
  shopRoom(kind).visible = true;
  rooms.flat && (rooms.flat.visible = false);
  shopProps[kind].visible = true;
  $("looks").querySelector?.("header span") && ($("looks").querySelector("header span").textContent = storefronts[kind].name);
  creator.zoom = trying.view === "face" ? 1 : 0;
  castOverride = [creator.figure, cast.keeper, ...cast.dummies];
  if (!section[1][0].key) creator.figure.model.root.visible = true;
  drawLooks();
}
function closeStock() {
  Object.assign(look, trying.worn);
  trying = null;
  $("creator").classList.remove("shop");
  $("looks").querySelector?.("header span") && ($("looks").querySelector("header span").textContent = "Who are you?");
}
const viewOf = (key) => (["hair", "hairColor", "wear", "extra", "ears"].includes(key) ? "face" : key === "neck" ? "chest" : key === "shoes" ? "feet" : "body");
function drawStock() {
  const { kind, section, worn } = trying, s = shops[kind];
  $("lookTabs").replaceChildren(...s.sections.map((sec) => {
    const b = document.createElement("button");
    b.textContent = sec[0];
    b.setAttribute("aria-pressed", sec === section);
    b.onclick = () => {
      Object.assign(look, trying.worn);
      trying.section = sec;
      trying.pick = null;
      dressFigure();
      drawLooks();
      $("lookList").scrollTop = 0;
    };
    return b;
  }));
  const list = document.createElement("div");
  list.className = "stock";
  for (const o of section[1]) {
    const b = document.createElement("button"), name = document.createElement("b"), tag = document.createElement("em"),
      mine = o.key ? wallet.has(o.key, o.i) : goods[o.id].kind === "home" && wallet.count(o.id);
    name.textContent = o.key ? itemName(o.key, o.i) : goods[o.id].name;
    tag.textContent = o.key && worn[o.key] === o.i ? "Wearing" : mine ? "Yours" : wallet.money(o.price);
    if (!mine && wallet.cash < o.price) b.classList.add("dear");
    if (mine) b.classList.add("mine");
    if (o.key === "cloth" || o.key === "hairColor" || o.key === "coat") {
      const c = document.createElement("s"), hex = (n) => "#" + n.toString(16).padStart(6, "0");
      c.style.background = o.key === "cloth" ? hex(cloths[o.i]) : o.key === "coat" ? hex(Object.values(coatColors)[o.i])
        : `linear-gradient(${hex(hairColors[o.i][1][1])}, ${hex(hairColors[o.i][1][4])})`;
      b.append(c);
    }
    b.append(name, tag);
    b.setAttribute("aria-pressed", trying.pick === o);
    b.onclick = () => {
      trying.pick = o;
      Object.assign(look, worn);
      creator.bitten = o.key === "coat";
      if (o.key) look[o.key] = o.i;
      // Dyed cloth shows best on something that takes it.
      if (o.key) trying.view = viewOf(o.key);
      if (o.key === "ears" && look.wear < 4 && look.wear) look.wear = 0;
      dressFigure();
      drawLooks();
    };
    list.append(b);
  }
  $("lookList").replaceChildren(list, till());
}
function till() {
  const o = trying.pick, bar = document.createElement("div"), words = document.createElement("p"), b = document.createElement("button"), s = shops[trying.kind];
  bar.className = "till";
  if (!o) {
    words.textContent = trying.said || "Tap something to try it on. I have " + wallet.money(wallet.cash) + ".";
    bar.append(words);
    return bar;
  }
  const mine = o.key && wallet.has(o.key, o.i), on = o.key && trying.worn[o.key] === o.i,
    kept = !o.key && goods[o.id].kind === "home" && wallet.count(o.id), poor = !mine && wallet.cash < o.price;
  words.textContent = kept ? "Already at home." : o.key
    ? on ? "I’m wearing it." : mine ? "Mine already. No charge to change." : poor ? s.keeper + ": “" + s.broke + "”" : itemName(o.key, o.i) + ". I’d have " + wallet.money(wallet.cash - o.price) + " left."
    : goods[o.id].text;
  b.textContent = kept ? "Yours" : on ? "Take off" : mine ? "Wear" : "Buy · " + wallet.money(o.price);
  b.disabled = !!kept || poor;
  b.onclick = () => buy(o);
  bar.append(words, b);
  return bar;
}
function buy(o) {
  const s = shops[trying.kind], worn = trying.worn;
  if (o.key && worn[o.key] === o.i) worn[o.key] = 0;
  else {
    if (!o.key || !wallet.has(o.key, o.i)) {
      if (!wallet.pay(o.price)) return oops();
      if (o.key) wallet.grant(o.key, o.i);
      else wallet.give(o.id);
      story.spent = (story.spent || 0) + o.price;
      trying.said = s.keeper + ": “" + s.sold[story.spent % s.sold.length] + "”";
    } else trying.said = null;
    if (o.key) worn[o.key] = o.i;
  }
  trying.pick = null;
  Object.assign(look, worn);
  saveLook();
  persist();
  dressFigure();
  drawLooks();
}

// ------------------------------------------- What you bring home stays there
const decor = {};
function buildDecor() {
  const make = (id, f) => {
    const g = (decor[id] = new T.Group());
    g.visible = false;
    scene.add(g);
    extraGroups.push(g);
    f((k, x, y, z, wd, h, d, c) => prop(g, k, x, y, z, wd, h, d, c), g);
  };
  make("plant", (q) => {
    q("limb", 5.0, 0.3, 0.2, 0.46, 0.58, 0.46, 0xb5653f);
    q("limb", 5.0, 0.57, 0.2, 0.5, 0.06, 0.5, 0x8c4a2d);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = 0.12 + 0.02 * (i % 5);
      const m = q("ball", 5.0 + sin(a) * r * 1.6, 0.86 + 0.1 * (i % 4), 0.2 + cos(a) * r * 1.6, 0.09, 0.62, 0.2, i % 3 ? 0x4f7f4a : 0x7aa35c);
      m.rotation.set(cos(a) * 0.75, 0, -sin(a) * 0.75);
    }
  });
  make("lights", (q) => {
    for (let i = 0; i < 6; i++) {
      const x = -1.6 + i * 0.78, y = 3.42 - 0.2 * sin((i / 5) * PI);
      q("ball", x, y, -3.2, 0.34, 0.4, 0.34, [0xffd18a, 0xffb27a, 0xffe2ac][i % 3]);
      for (const e of [-1, 1]) q("limb", x, y + e * 0.18, -3.2, 0.14, 0.04, 0.14, 0x7a3f34);
      if (i) q("limb", x - 0.39, y + 0.24, -3.2, 0.014, 0.8, 0.014, 0x2b1d1c).rotation.z = 1.5;
    }
  });
  make("print", (q, g) => {
    q("block", 5.72, 2.35, -0.2, 0.06, 1.16, 1.6, 0xb98a45);
    q("block", 5.68, 2.35, -0.2, 0.04, 0.96, 1.4, 0xd9cba6);
    q("block", 5.655, 2.1, -0.2, 0.02, 0.42, 1.38, 0x3f5f6a);
    for (let i = 0; i < 7; i++) q("block", 5.65, 2.42 + 0.06 * (i % 3), -0.78 + i * 0.19, 0.02, 0.24 + 0.12 * (i % 3), 0.15, 0x4a3b36);
    for (let i = 0; i < 4; i++) q("block", 5.64, 2.23, -0.55 + i * 0.13, 0.02, 0.12, 0.035, 0x17191f);
  });
  make("player", (q, g) => {
    q("block", 4.45, 1.36, -2.9, 0.78, 0.2, 0.62, 0x9c2f31);
    q("block", 4.45, 1.7, -3.22, 0.78, 0.5, 0.07, 0x86262a);
    g.userData.disc = q("limb", 4.4, 1.48, -2.88, 0.5, 0.025, 0.5, 0x15141a);
    q("limb", 4.4, 1.495, -2.88, 0.16, 0.02, 0.16, 0xe0b558);
    q("block", 4.68, 1.52, -2.86, 0.03, 0.03, 0.34, 0xd4d7da).rotation.y = 0.35;
  });
  make("clock", (q) => {
    q("block", 5.0, 1.42, -2.9, 0.34, 0.36, 0.2, 0x5b3a24);
    q("ball", 5.0, 1.62, -2.9, 0.34, 0.2, 0.2, 0x5b3a24);
    q("limb", 5.0, 1.5, -2.79, 0.23, 0.02, 0.23, 0xf0e6cc).rotation.x = PI / 2;
    q("block", 4.98, 1.52, -2.77, 0.02, 0.09, 0.01, 0x1c1814).rotation.z = 0.5;
  });
  make("toy", (q) => {
    q("ball", 1.5, 0.09, 0.95, 0.13, 0.11, 0.21, 0x8e8b93);
    for (const e of [-1, 1]) q("ball", 1.5 + e * 0.05, 0.16, 0.86, 0.06, 0.07, 0.025, 0xd99aa4);
    q("limb", 1.5, 0.07, 1.14, 0.016, 0.24, 0.016, 0xd99aa4).rotation.x = PI / 2;
  });
}
function showDecor() {
  const home = mode === "story" && story?.room === "flat";
  if (home && !decor.plant) buildDecor();
  for (const id in decor) decor[id].visible = home && !!wallet.count(id) && !creating;
  if (decor.player?.visible) decor.player.userData.disc.rotation.y = roomTime * 3;
}
// Names over the doors.
for (const [kind, o] of Object.entries(storefronts)) {
  const m = sign(city, [o.name.toUpperCase()], o.x + o.s * 0.46, o.high ? 3.52 : 3.12, o.z, 3.6, 0.42, o.back, o.ink, kind === "pawn" || kind === "tailor" ? 18.5 : 26);
  m.rotation.y = (o.s * PI) / 2;
}
