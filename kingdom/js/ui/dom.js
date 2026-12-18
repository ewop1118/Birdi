/* Sovereign · ui/dom.js
   Small DOM helpers: element builder, tooltips, toasts, modal dialogs, number formatting.
   Buttons, tabs, dialogs and toasts give a soft sound as feedback (core/audio.js). */
import { sfx } from "../core/audio.js";

export function h(tag, attrs = {}, ...kids) {
  const [name, ...cls] = tag.split(".");
  const el = document.createElement(name || "div");
  if (cls.length) el.className = cls.join(" ");
  for (const k in attrs || {}) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === "class") el.className += (el.className ? " " : "") + v;
    else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "html") el.innerHTML = v;
    else if (k === "tip") el.dataset.tip = v;
    else if (k in el && k !== "list") { try { el[k] = v; } catch { el.setAttribute(k, v); } }
    else el.setAttribute(k, v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const c of kids) {
    if (c == null || c === false) continue;
    if (Array.isArray(c)) add(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

export function btn(label, onclick, opts = {}) {
  const b = h("button.btn" + (opts.cls ? "." + opts.cls : ""), { onclick: (e) => { if (!b.disabled) { sfx(opts.sound || "click"); onclick(e); } }, tip: opts.tip, type: "button" }, label);
  if (opts.disabled) { b.disabled = true; if (typeof opts.disabled === "string") b.dataset.tip = opts.disabled; }
  return b;
}
export const num = (v, d = 0) => (v == null || !isFinite(v) ? "—" : Math.abs(v) >= 10000 ? (v / 1000).toFixed(v >= 100000 ? 0 : 1) + "k" : (+v).toFixed(d).replace(/\B(?=(\d{3})+(?!\d))/g, ","));
export const signed = (v, d = 0) => (v >= 0 ? "+" : "−") + num(Math.abs(v), d);
export function bar(v, max = 1, cls = "") {
  const p = Math.max(0, Math.min(1, v / max));
  return h("div.bar" + (cls ? "." + cls : ""), {}, h("i", { style: { width: (p * 100).toFixed(1) + "%" } }));
}
export function stat(label, value, tip) { return h("div.stat", { tip }, h("span", {}, label), h("b", {}, value)); }
export function section(title, ...kids) { return h("section.sec", {}, title ? h("h3", {}, title) : null, ...kids); }

/* ---------- tooltips (data-tip on anything) ---------- */
let tipEl;
export function initTips() {
  tipEl = h("div.tooltip");
  document.body.appendChild(tipEl);
  let cur = null;
  document.addEventListener("pointerover", (e) => {
    const t = e.target.closest("[data-tip]");
    cur = t;
    if (!t || !t.dataset.tip) { tipEl.style.display = "none"; return; }
    tipEl.innerHTML = t.dataset.tip;
    tipEl.style.display = "block";
    place(e);
  });
  document.addEventListener("pointermove", (e) => { if (cur && tipEl.style.display === "block") place(e); });
  document.addEventListener("pointerdown", () => { tipEl.style.display = "none"; });
  function place(e) {
    const r = tipEl.getBoundingClientRect();
    let x = e.clientX + 14, y = e.clientY + 16;
    if (x + r.width > innerWidth - 6) x = e.clientX - r.width - 10;
    if (y + r.height > innerHeight - 6) y = e.clientY - r.height - 10;
    tipEl.style.left = x + "px"; tipEl.style.top = y + "px";
  }
}
export function showTip(html, x, y) {
  if (!tipEl) return;
  if (!html) { tipEl.style.display = "none"; return; }
  tipEl.innerHTML = html; tipEl.style.display = "block";
  tipEl.style.left = x + 14 + "px"; tipEl.style.top = y + 16 + "px";
}

/* ---------- toasts ---------- */
const TOAST_SOUND = { feat: "fanfare", good: "good", peace: "good", build: "good", discover: "good", quest: "good", bad: "bad", warn: "bad", death: "bad", siege: "bad", war: "drum", battle: "drum", military: "info" };
export function toast(text, kind = "info", onclick = null) {
  let box = $("#toasts");
  if (!box) { box = h("div#toasts"); box.id = "toasts"; document.body.appendChild(box); }
  const t = h("div.toast." + kind, { onclick: () => { if (onclick) onclick(); t.remove(); } }, text);
  const now = performance.now();
  if (now - (toast.last || 0) > 700) { toast.last = now; sfx(TOAST_SOUND[kind] || "info"); }
  box.appendChild(t);
  while (box.children.length > 6) box.firstChild.remove();
  setTimeout(() => t.classList.add("fade"), 6500);
  setTimeout(() => t.remove(), 7400);
}

/* ---------- modal dialogs ---------- */
export function modal(content, opts = {}) {
  const back = h("div.modal-back" + (opts.cls ? "." + opts.cls : ""));
  const box = h("div.modal.parch", {}, opts.title ? h("h2.mtitle", {}, opts.title) : null, content);
  if (opts.close !== false) box.appendChild(h("button.x", { onclick: () => close(), tip: "Close" }, "✕"));
  back.appendChild(box);
  document.body.appendChild(back);
  sfx("open");
  let closed = false;
  const close = () => { if (closed) return; closed = true; sfx("close"); back.classList.add("out"); setTimeout(() => back.remove(), 150); if (opts.onclose) opts.onclose(); };
  if (opts.close !== false) back.addEventListener("pointerdown", (e) => { if (e.target === back) close(); });
  return { el: box, close };
}
export function confirmBox(text, yes, opts = {}) {
  const m = modal(h("div", {}, h("p", {}, text), h("div.row.end", {}, btn(opts.no || "Cancel", () => m.close()), btn(opts.yes || "Confirm", () => { m.close(); yes(); }, { cls: "gold" }))), { title: opts.title || "Are you sure?" });
}
export function promptBox(title, value, cb) {
  const inp = h("input.inp", { value: value || "" });
  const m = modal(h("div", {}, inp, h("div.row.end", {}, btn("Cancel", () => m.close()), btn("Accept", () => { m.close(); cb(inp.value.trim()); }, { cls: "gold" }))), { title });
  setTimeout(() => inp.focus(), 30);
}
export function tabs(list, active, onpick) {
  return h("div.tabs", {}, list.map(([id, label]) => h("button.tab" + (id === active ? ".on" : ""), { onclick: () => { sfx("tab"); onpick(id); }, type: "button" }, label)));
}
export function select(options, value, onchange, attrs = {}) {
  const s = h("select.inp", { ...attrs, onchange: (e) => onchange(e.target.value) }, options.map(([v, l]) => h("option", { value: v, selected: String(v) === String(value) }, l)));
  return s;
}
export function slider(min, max, step, value, oninput, attrs = {}) {
  return h("input.slider", { type: "range", min, max, step, value, oninput: (e) => oninput(+e.target.value), ...attrs });
}
