/* Sovereign · ui/graphics.js
   The graphics settings block (used in the in-game Settings and on the title screen): three
   profile cards with the detected recommendation, plus dynamic resolution, a battery-saver frame cap
   and an FPS meter. Every choice applies immediately. */
import { h, btn, toast } from "./dom.js";
import { PROFILES } from "../render/quality.js";
import { setPref } from "../sim/save.js";

export function graphicsBlock(app, rerender) {
  const rec = app.detected || { id: "medium", why: [] };
  const cards = h("div.gfx-cards", {}, Object.values(PROFILES).map((p) =>
    h("button.gfx-card" + (app.prefs.quality === p.id ? ".on" : ""), {
      type: "button",
      onclick: () => {
        if (app.prefs.quality === p.id) return;
        app.setQuality(p.id);
        toast(`Graphics: ${p.label} (${p.sub}).`, "info");
        rerender?.();
      },
    },
    h("div.gfx-name", {}, p.label, rec.id === p.id ? h("span.gfx-rec", {}, "Recommended") : null),
    h("div.gfx-sub", {}, p.sub),
    h("div.gfx-desc", {}, p.desc))));
  const gov = app.world3d?.gov;
  return h("div.col.gfx", {},
    h("label", {}, "Graphics"),
    cards,
    h("p.small.dim", {}, rec.why.length ? `Suggested for this device: ${PROFILES[rec.id].label} (${rec.why.join(", ")}).` : `Suggested for this device: ${PROFILES[rec.id].label}.`),
    h("div.row.wrap", {},
      btn(gov && !gov.enabled ? "Dynamic resolution: Off" : "Dynamic resolution: On", () => {
        if (!gov) return;
        gov.enabled = !gov.enabled;
        if (!gov.enabled) gov.setProfile(gov.p);
        setPref("dynRes", gov.enabled);
        rerender?.();
      }, { cls: "small", tip: "Lowers the render resolution a little when the game slows down, and raises it again when there is room. Keeps play smooth on slower computers." }),
      btn(app.prefs.fpsCap ? "Frame cap: 30 fps (battery saver)" : "Frame cap: Off", () => { app.setFpsCap(app.prefs.fpsCap ? 0 : 30); rerender?.(); }, { cls: "small", tip: "Draws at most 30 frames a second: cooler and quieter, and the battery lasts longer on laptops and Chromebooks." }),
      btn(app.prefs.showFps ? "FPS meter: Shown" : "FPS meter: Hidden", () => { app.setShowFps(!app.prefs.showFps); rerender?.(); }, { cls: "small", tip: "Shows frames per second, render resolution and scene size in the corner." })));
}
