/* Gladiator · sim/heirs.js: the name after yours. When your own story is told you may put your sword into somebody else's hand, step back
   to the fence, and go on as them, with everything that the two of you built. No DOM. */
(function (GL) {
  "use strict";
  const U = GL.U, H = (GL.Heir = {}), G_ = () => GL.G;
  /* what the old one leaves in the hands of the new one, for good */
  H.GIFTS = {
    hand: { n: "The hand", ic: "sword", d: "How you strike. Every hit does 6% more.", mods: { dmg: 0.06 } }, breath: { n: "The breath", ic: "heal", d: "How you last. Breath comes back 12% faster.", mods: { stRegen: 0.12 } },
    skin: { n: "The scars", ic: "shield", d: "How you stay standing. 7% more health.", mods: { hp: 0.07 } }, name: { n: "The name", ic: "laurel", d: "How they shout. Purses are 10% larger.", mods: { purse: 0.1 } },
  };
  const mods = GL.modsOf; GL.modsOf = (f) => { const m = mods(f), G = GL.G; if (G && f === G.me && G.heirs) for (const h of G.heirs) { const x = (H.GIFTS[h.gift] || {}).mods; for (const k in x) m[k] = (m[k] || 0) + x[k]; } return m; };
  H.can = (f) => (f.id === "me" || !GL.isMine(f.id) ? "Not one of yours." : f.status === "slave" ? "Free them first. Nobody inherits a gate from the wrong side of it." : f.loyalty < 50 ? "They do not trust you enough yet." : f.lvl < 5 ? "Too new. Level 5." : f.cur ? "In the middle of a course." : G_().booked.some((m) => m.who === f.id || m.ally === f.id) ? "They still have a fight arranged." : "");
  H.list = () => GL.crew().filter((f) => f.id !== "me" && !f.rival).sort((a, b) => (H.can(a) ? 1 : 0) - (H.can(b) ? 1 : 0) || GL.power(b) - GL.power(a));
  H.open = () => { const G = G_(); return !!G.schools.length && !!G.seen.legend; };
  H.no = () => { const G = G_(); return !G.schools.length ? "You need a school to leave to somebody." : !G.seen.legend ? "Your own story is not over yet." : G.travel ? "Not on the road." : G.heirs && G.day - G.heirs[0].d < 40 ? "The new name is still wet on the wall." : G.booked.some((m) => m.who === "me" || m.ally === "me") ? "You still have a fight arranged." : G.tri || G.cup ? "Your people are in the middle of something." : !H.list().some((f) => !H.can(f)) ? "Nobody is ready: free, loyal, and level 5." : ""; };
  H.pass = (id, gift) => {
    const G = G_(), no = H.no(), f = GL.F(id), old = G.me; if (no) return { no }; if (!f || H.can(f)) return { no: f ? H.can(f) : "Nobody by that name." }; if (!H.GIFTS[gift]) return { no: "Choose what to leave them." }; const s = G.schools.find((x) => x.roster.includes(id)), oldName = GL.fname(old), n = old.name;
    /* what you wore goes on the rack */ Object.keys(old.gear).forEach((k) => { if (old.gear[k]) { G.inv.push(old.gear[k]); old.gear[k] = null; } });
    const ti = Object.keys(G.titles).filter((c) => G.titles[c] === "me"); ti.forEach((c) => { G.titles[c] = null; }); (G.heirs = G.heirs || []).unshift({ name: oldName, n, cls: old.cls, lvl: old.lvl, w: old.w, l: old.l, f: old.f ? 1 : 0, look: { ...old.look }, origin: old.origin, d: G.day, gift, to: GL.fname(f) }); (G.hall = G.hall || []).unshift({ name: n, ep: oldName, cls: old.cls, w: old.w, l: old.l, lvl: old.lvl, d: G.day, s: s.name, how: 1, titles: ti.map((c) => GL.CITIES[c].title), look: old.look, f: old.f ? 1 : 0 });
    s.staff.push({ id: GL.newId("h"), job: "doctor", name: n, skill: 3, f: old.f ? 1 : 0, cls: old.cls, wage: 0, look: { ...old.look, robe: "tunic" }, age: Math.round(old.age) + 6, was: 1, founder: 1 });
    /* and the other one steps forward */
    s.roster = s.roster.filter((x) => x !== id); delete G.fighters[id]; for (const c in G.titles) if (G.titles[c] === id) G.titles[c] = "me"; G.offers = G.offers.filter((m) => m.hint !== id && m.for !== "me"); ["reg", "was", "con", "want", "mentor", "sale", "cap2"].forEach((k) => delete f[k]);
    Object.values(G.fighters).forEach((x) => { const b = x.bonds || {}; delete b.me; if (b[id] !== undefined) { b.me = b[id]; delete b[id]; } }); f.bonds = Object.fromEntries(Object.entries(f.bonds || {}).filter(([k]) => k !== "me" && G.fighters[k])); G.schools.forEach((q) => { (q.pairs || []).length && (q.pairs = q.pairs.filter((x) => ![].concat(x).includes(id))); });
    Object.assign(f, { id: "me", house: s.id, status: "free", cap: Math.max(f.cap || 0, old.cap || 28, 28), ap: (f.ap || 0) + 6, sp: (f.sp || 0) + 2, cond: 100, morale: 85, wear: f.wear || {}, hist: f.hist || [] }); G.me = f; GL.Style.settle(f); G.nem = {}; G.hab = null; G.st.streak = 0; G.fame = Math.round(G.fame * 0.75);
    /* old quarrels are not inherited */ if (G.riv && G.riv.st !== 99) { G.riv.st = 99; G.riv.t = G.day; } if (G.riv2) G.riv2.st = 99; else if (G.riv) G.riv2 = { id: "", name: "", house: "", st: 99, t: G.day, h: 0 };
    GL.crew().forEach((x) => { x.loyalty = U.clamp(x.loyalty + 5, 0, 100); }); GL.hist(f, "Took the sword of " + oldName + "."); GL.news(oldName + " has handed the sword to " + GL.fname(f) + ".", "title"); G.st.heirs = G.heirs.length; GL.World.crown(); GL.World.refreshOffers(); GL.Ach.check();
    return { t: "The whole yard is standing. " + n + " holds out the sword by the blade, so that the handle is toward you. It is lighter than you thought. Then " + n + " walks to the fence, finds the place where the wood is worn smooth, and leans on it. “Well?” says " + n + ". “Your feet are wrong.”", out: ["You are now " + GL.fname(f), n + " is a trainer here now, grade 3, and will not hear of wages", H.GIFTS[gift].n + ": " + H.GIFTS[gift].d.split(". ")[1], "6 attribute points and 2 skill points to spend"] };
  };
  if (GL.Life) { const next = GL.Life.next; GL.Life.next = () => { const n = next(), G = G_(); return n.go === "endday" && !G.heirs && G.day % 4 === 0 && H.open() && !H.no() ? { t: "Somebody could follow you", why: "Your story is told. " + H.list()[0].name + " is ready for your sword.", go: "heir", b: "Look" } : n; }; }
  H.founder = () => { const G = G_(); return (G.heirs || [])[0] || null; };
})(globalThis.GL);
