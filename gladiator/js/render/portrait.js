/* Gladiator · render/portrait.js: whose face it is, and the store of finished portraits. The painting itself is in bust.js. */
(function (GL) {
  "use strict";
  const P = GL.P, Po = (GL.Portrait = {});
  const cache = new Map();
  const lookOf = (id) => {
    const G = GL.G; if (id === "me") return { ...GL.Style.face(G.me), feel: GL.Feel.fighter(G.me) };
    if (GL.NPCS[id]) { const n = GL.NPCS[id]; return { face: n.name.length * 7 + n.role.length, name: n.name, ...n.look, feel: GL.Feel.npc(id) }; }
    const f = G && G.fighters[id]; if (f) return id === "orcus" && !(G.seen.unmask) ? { ...f.look, helm: 1 } : { ...GL.Style.face(f), blind: id === "orcus", feel: GL.Feel.fighter(f) };
    const F = GL.FAMOUS.find((x) => x.id === id); return F ? { skin: GL.ORIGINS[F.or].skin[0], hair: GL.ORIGINS[F.or].hair[0], f: F.f, age: F.age, beard: 2, face: F.name.length * 13, scar: 1, helm: id === "orcus" && !(G && G.seen.unmask) } : { skin: 2, face: 3 };
  };
  Po.look = lookOf;
  /* data URL for <img>, cached */
  Po.url = (id, L) => { L = L || lookOf(id); const key = JSON.stringify(L); let u = cache.get(key); if (!u) { const cv = P.canvas(176, 176); Po.paint(cv.getContext("2d"), L, 176); u = cv.toDataURL("image/webp", 0.86); cache.set(key, u); if (cache.size > 160) cache.delete(cache.keys().next().value); } return u; };
  Po.has = (L) => cache.has(JSON.stringify(L));
  /* the same face, with a feeling on it */
  Po.felt = (id, feel, cls = "") => { const L = lookOf(id); return Po.img(id, cls, { ...L, feel: feel || L.feel }); };
  Po.img = (id, cls = "", L) => `<img class="por ${cls}" alt="" src="${Po.url(id, L)}">`;
})(globalThis.GL);
