/* Sovereign · ui/sound.js
   The sound settings block, used in the in-game Settings and on the title screen: four volume
   sliders and a mute switch. Changes apply at once and are remembered. */
import { h, btn, slider } from "./dom.js";
import { audio, setVolume, sfx } from "../core/audio.js";

export function soundBlock(redraw) {
  const row = (key, label, test) => h("div.snd-row", {},
    h("span", {}, label),
    slider(0, 1, 0.05, audio.vol[key], (v) => setVolume(key, v), { onchange: () => sfx(test) }),
    h("b", {}, Math.round(audio.vol[key] * 100) + "%"));
  const el = h("div.col.snd", {},
    h("label", {}, "Sound"),
    row("master", "Master", "good"),
    row("music", "Music", "click"),
    row("ambient", "Ambience", "bird"),
    row("ui", "Interface", "click"),
    h("div.row", {}, btn(audio.vol.muted ? "Sound off" : "Sound on", () => { setVolume("muted", !audio.vol.muted); redraw(); }, { cls: audio.vol.muted ? "" : "gold" })));
  // keep the percentages beside the sliders in step while dragging
  el.addEventListener("input", (e) => { const b = e.target.parentElement?.querySelector("b"); if (b) b.textContent = Math.round(+e.target.value * 100) + "%"; });
  return el;
}
