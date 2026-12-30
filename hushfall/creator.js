// The character screen: tabs of options, a live figure to spin, and a wardrobe.
const lookTabs = [
  ["Hair", [["hair", hairTypes, "Style"], ["hairColor", hairColors, "Color"], ["wear", headwear, "Headwear"]], "face"],
  ["Face", [["brow", browTypes, "Eyebrows"], ["eye", eyeTypes, "Eyes"], ["nose", noseTypes, "Nose"], ["mouth", mouthTypes, "Mouth"], ["eyeColor", eyeColors, "Eye color"]], "face"],
  ["Skin", [["skin", skinTones, "Skin tone"], ["beard", beardTypes, "Facial hair"], ["extra", extraTypes, "Details"]], "face"],
  ["Body", [["body", bodyTypes, "Body type"]], "body"],
  ["Clothes", [["outfit", outfits, "Outfit"], ["cloth", cloths, "Color"], ["shoes", shoeTypes, "Shoes"], ["night", nightTypes, "Worn after the bite"], ["coat", Object.entries(coatColors), "Coat after the bite"]], "body"],
  ["Jewelry", [["neck", neckTypes, "Neck"], ["ears", earTypes, "Ears"], ["hands", handTypes, "Hands"]], "chest"],
];
const creator = { tab: 0, turn: 0.35, bitten: false, zoom: 0, figure: null, back: null };
// Swap the bodies in play for ones wearing the new look.
function applyLook() {
  const fresh = (old, hero) => {
    const m = hero ? person(0x101925, true) : person(0xe1c99c, false, 5);
    m.root.visible = old.root.visible;
    m.phase = old.phase;
    removeActor({ model: old });
    return m;
  };
  const wearingHuman = human && p.model === human;
  if (wearingHuman) originalPlayer = fresh(originalPlayer, true);
  else {
    p.model = fresh(p.model, true);
    if (originalPlayer) originalPlayer = p.model;
  }
  if (human) {
    human = fresh(human, false);
    if (wearingHuman) p.model = human;
  }
}
// The preview is a separate rig. Trying a stride never moves the player
// or alters the saved look. Keep shop fitting and face close-ups still.
const motionLabels = ["Walk", "Run", "Stalk", "Stop"];
const previewSpeeds = [0, 1.45, S.run, S.creep * .82];
function previewMotion(index) {
  creator.motion = index;
  const button = $("tryMotion");
  button.hidden = !!trying || lookTabs[creator.tab][2] !== "body";
  button.textContent = motionLabels[index];
  button.setAttribute("aria-label", index === 3 ? "Stop preview" : "Preview " + motionLabels[index]);
}
$("tryMotion").onclick = () => previewMotion((creator.motion + 1) % motionLabels.length);
function dressFigure() {
  if (creator.figure) removeActor(creator.figure);
  creator.figure = {
    model: creator.bitten ? person(0, true) : person(0, false, 5),
    x: 0,
    z: 0.9,
    dir: PI + creator.turn,
    speed: 0,
    state: "Calm",
  };
  castOverride = trying ? [creator.figure, shopCast(trying.kind).keeper, ...shopCast(trying.kind).dummies] : [creator.figure];
}
function openCreator(next) {
  creator.back = { mode, next, cast: castOverride, room: story?.room };
  resetInput();
  mode = "create";
  creating = true;
  $("menu").hidden = true;
  $("hud").hidden = true;
  $("storyLayer").hidden = true;
  $("creator").hidden = false;
  creator.city = city.visible;
  creator.pet = pet?.root.visible;
  city.visible = stains.visible = posters.visible = false;
  if (dogRig) dogRig.root.visible = false;
  if (pet) pet.root.visible = false;
  for (const r of Object.values(rooms)) r.visible = false;
  roomMesh(trying ? "shop" : "flat").visible = true;
  for (const a of [p, ...people, ...storyActors]) a.model.root.visible = false;
  street.uniforms.focus.value.set(0, 0, 0, 0);
  creator.bitten = false;
  creator.turn = 0.35;
  previewMotion(0);
  creator.zoom = lookTabs[creator.tab][2] === "face" ? 1 : 0;
  dressFigure();
  document.body.classList.add("hunting");
  resize();
  drawLooks();
}
function closeCreator() {
  const { mode: was, next, cast } = creator.back;
  if (trying) closeStock();
  saveLook();
  removeActor(creator.figure);
  creator.figure = null;
  creator.bitten = false;
  creating = false;
  $("creator").hidden = true;
  applyLook();
  if (rooms.flat) rooms.flat.visible = false;
  city.visible = creator.city;
  stains.visible = posters.visible = was !== "story";
  if (dogRig?.on) dogRig.root.visible = was !== "story";
  mode = was;
  if (was === "story") {
    castOverride = cast;
    roomMesh(creator.back.room).visible = true;
    if (pet) pet.root.visible = creator.pet;
    p.model.root.visible = true;
    $("hud").hidden = $("storyLayer").hidden = false;
    previous = performance.now();
    storyFrame(0);
    return;
  }
  castOverride = null;
  cam.fov = 59;
  p.model.root.visible = true;
  for (const a of people) a.model.root.visible = true;
  document.body.classList.remove("hunting");
  resize();
  if (next) {
    next();
    return;
  }
  $("menu").hidden = false;
  intro();
}
function creatorFrame(dt) {
  const f = creator.figure,
    view = trying ? trying.view : lookTabs[creator.tab][2],
    want = { face: 1, chest: 0.72 }[view] ?? 0,
    drop = view === "feet" ? 1 : 0;
  creator.drop = (creator.drop || 0) + (drop - (creator.drop || 0)) * Math.min(1, dt * 7);
  creator.zoom += (want - creator.zoom) * Math.min(1, dt * 7);
  f.dir = PI + creator.turn;
  const motion = creator.motion;
  f.speed = previewSpeeds[motion];
  f.previewLow = motion === 3 ? 1 : motion && creator.bitten ? .36 : 0;
  pose(f, Math.min(dt, .06));
  // Keep the figure in the left part of the screen, beside the options.
  const z = creator.zoom,
    tall = f.model.body.scale.y,
    low = creator.drop,
    // A side-on stride is wider than a standing figure on 4:3 tablets.
    // A stalking figure also reaches forward and sits lower in the frame.
    stalking = motion === 3,
    wide = motion && cam.aspect > 2,
    distance = motion ? Math.max(wide ? 8.5 : 7.65, (stalking ? 15.4 : 13.5) * Math.max(1, f.model.body.scale.x) / cam.aspect) : 6.9,
    aim = ((stalking ? .68 : 1) * (1 - z) + 1.71 * z) * tall * (1 - low) + .42 * low,
    far = (distance * (1 - z) + 2.75 * z) * (1 - low) + 3.4 * low,
    side = Math.tan((9.25 * PI) / 180) * far * cam.aspect * (wide ? .53 : motion ? .56 : .55) + (stalking ? .16 * sin(f.dir) : 0);
  cam.fov = 18.5;
  cam.position.set(side, aim + 0.1 * (1 - z), f.z + far);
  cam.lookAt(side, aim, f.z);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  renderNight();
}
// Options the player has, plus a line about where the rest are sold.
const soldAt = { hair: "Crown & Coil", hairColor: "Crown & Coil", wear: "Second Skin and Crown & Coil", extra: "Quill’s Pawn", outfit: "Second Skin and Vesper’s", cloth: "Second Skin and Vesper’s", coat: "Vesper’s", shoes: "Second Skin and Vesper’s", neck: "Quill’s Pawn", ears: "Quill’s Pawn", hands: "Quill’s Pawn" };
function drawLooks() {
  if (trying) return drawStock();
  $("lookTabs").replaceChildren(
    ...lookTabs.map(([name], i) => {
      const b = document.createElement("button");
      b.textContent = name;
      b.setAttribute("aria-pressed", i === creator.tab);
      b.onclick = () => {
        creator.tab = i;
        previewMotion(0);
        drawLooks();
        $("lookList").scrollTop = 0;
      };
      return b;
    }),
  );
  $("lookList").replaceChildren(
    ...lookTabs[creator.tab][1].flatMap(([key, options, title]) => {
      const head = document.createElement("h3"),
        grid = document.createElement("div");
      head.textContent = title;
      const color = (o) =>
        typeof o === "number" ? o : typeof o[1] === "number" ? o[1] : null;
      const more = options.filter((o, i) => !wallet.has(key, i)).length;
      options.forEach((o, i) => {
        if (!wallet.has(key, i)) return;
        const b = document.createElement("button"),
          c = color(o),
          name = typeof o === "string" ? o : typeof o === "number" ? title + " " + (i + 1) : o[0];
        const hex = (n) => "#" + n.toString(16).padStart(6, "0");
        if (key === "hairColor") {
          b.className = "swatch";
          b.style.background = `linear-gradient(${hex(o[1][0])} 25%, ${hex(o[1][4])} 80%)`;
          b.setAttribute("aria-label", name);
        } else if (c !== null) {
          b.className = "swatch";
          b.style.background = hex(c);
          b.setAttribute("aria-label", name);
        } else b.textContent = name;
        b.setAttribute("aria-pressed", look[key] === i);
        b.onclick = () => {
          look[key] = i;
          for (const x of grid.children) x.setAttribute("aria-pressed", x === b);
          if (key === "coat" || key === "night") creator.bitten = true;
          else if (key === "outfit" || key === "cloth") creator.bitten = false;
          $("bitten").setAttribute("aria-pressed", creator.bitten);
          dressFigure();
        };
        grid.append(b);
      });
      if (!more) return [head, grid];
      const note = document.createElement("p");
      note.className = "sold";
      note.textContent = more + " more at " + soldAt[key];
      return [head, grid, note];
    }),
  );
  $("bitten").setAttribute("aria-pressed", creator.bitten);
}
$("bitten").onclick = () => {
  creator.bitten = !creator.bitten;
  $("bitten").setAttribute("aria-pressed", creator.bitten);
  dressFigure();
};
$("surprise").onclick = () => {
  for (const k in lookSizes) {
    const mine = Array.from({ length: lookSizes[k] }, (_, i) => i).filter((i) => wallet.has(k, i));
    if (k !== "night") look[k] = mine[Math.floor(Math.random() * mine.length)];
  }
  // Hats, beards and extras are nicer as an occasional surprise.
  for (const k of ["wear", "beard", "extra", "neck", "hands"]) if (Math.random() < 0.6) look[k] = 0;
  dressFigure();
  drawLooks();
};
$("lookDone").onclick = closeCreator;
// Spin with one finger. Scrolling the list must not reach the game's touch lock.
let spinning = null;
$("spin").onpointerdown = (e) => {
  spinning = { id: e.pointerId, x: e.clientX };
};
$("spin").onpointermove = (e) => {
  if (spinning?.id !== e.pointerId) return;
  creator.turn += (e.clientX - spinning.x) * 0.012;
  spinning.x = e.clientX;
};
$("spin").onpointerup = $("spin").onpointercancel = () => (spinning = null);
// A place in the flat to change between chapters.
function wardrobe() {
  return {
    label: "Wardrobe",
    action: "Change",
    extra: true,
    x: 4.4,
    z: -1.1,
    y: 1.75,
    r: 1.3,
    act: () => openCreator(),
  };
}
