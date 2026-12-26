/* Wyrmcrown · js/shim.js: what the drawing, sound and fighting borrowed from Gladiator expect to find around them.
   This game has its own saves and its own settings; nothing of Gladiator's is ever read or written. */
(function (GL) {
  "use strict";
  const WY = (globalThis.WY = {}), SK = "wyrmcrown-settings-v1";
  const store = (WY.store = () => { try { return globalThis.localStorage || null; } catch { return null; } });
  GL.G = null; GL.set = { sfx: 0.7, crowd: 0.7, music: 0.4, amb: 0.6, blood: 1, gore: 1, wear: 1, shake: 1, q: 1, hints: 0 };
  try { Object.assign(GL.set, JSON.parse(store().getItem(SK) || "{}")); } catch { /* defaults */ }
  GL.saveSet = () => { try { store().setItem(SK, JSON.stringify(GL.set)); } catch { /* storage blocked */ } };
  GL.toast = (t, k) => GL.emit("toast", { t, k }); GL.free = () => true; GL.isMine = () => false;
  GL.Bouts = { mercy: () => 0.5, outcome: (g) => ({ win: g.winner === 0, hp: g.list[0].hp / g.list[0].st.maxHp, t: g.t }) };
  /* the same thirteen ways of fighting, under the names they go by in this country */
  const NAME = { murmillo: "Man-at-arms", thraex: "Raider", retiarius: "Netman", secutor: "Knight", hoplomachus: "Spearman", dimachaerus: "Twin blades", crupellarius: "Iron knight", provocator: "Serjeant", eques: "Rider", sagittarius: "Archer", laquearius: "Hangman", essedarius: "Swordsman", scissor: "Headsman" };
  for (const k in NAME) if (GL.CLASSES[k]) GL.CLASSES[k].name = NAME[k];
  /* what they shout for at the end of an argument. Nobody here has a chariot waiting, so the plain swordsman runs at people instead */
  const SAY = { murmillo: "Shield Wall", thraex: "Reaver's Leap", secutor: "Ride Them Down", hoplomachus: "The Long Point", crupellarius: "Hammer Fall", provocator: "Hold the Line", scissor: "The Block" }; for (const k in SAY) GL.CLASSES[k].special = { ...GL.CLASSES[k].special, name: SAY[k] };
  GL.CLASSES.essedarius.special = { ...GL.CLASSES.secutor.special, name: "All or Nothing" }; GL.CLASSES.essedarius.bash = "kick"; GL.CLASSES.essedarius.feat = GL.CLASSES.thraex.feat; GL.PLANS.show.name = "Likes to be watched";
})(globalThis.GL);
