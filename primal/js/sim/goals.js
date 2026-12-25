/* PRIMAL · sim/goals.js · a quiet thread to follow: what a newcomer might do next, in both lives. */
import { BUILD, ITEMS } from "../data/items.js";
const n = (s, f) => s.structs.filter((q) => q.tribe === 1 && q.done >= 1 && f(BUILD[q.k], q)).length;
export const GOALS = {
  human: [
    { id: "wood", text: "Gather wood and fibre", hint: "Walk up to fallen branches and leafy plants, then tap the button that appears.", n: 6, check: (s) => Math.min(4, s.pe.inv.wood || 0) + Math.min(2, s.pe.inv.fibre || 0) + (s.pe.hold ? 6 : 0) },
    { id: "tool", text: "Make a spear or an axe", hint: "Open Craft. Everything you need grows or lies nearby.", check: (s) => (s.pe.hold || Object.keys(s.pe.inv).some((k) => ITEMS[k].dmg) ? 1 : 0) },
    { id: "drink", text: "Drink from the water", hint: "Rivers and lakes are safe. Swamp water often is not.", check: (s) => (s.pe.thi < 0.14 ? 1 : 0) },
    { id: "fire", text: "Build a fire pit", hint: "Open Build. Fire means warmth, light and cooked food.", check: (s) => n(s, (D) => D.fire) },
    { id: "eat", text: "Cook and eat something", hint: "Hunt a small animal, spear a fish, or roast roots and mushrooms.", check: (s) => (s.player.cooked ? 1 : 0), xp: 20 },
    { id: "bed", text: "Build a shelter before the cold comes", hint: "A lean-to keeps the rain off. Sleep passes the night.", check: (s) => n(s, (D) => D.beds), xp: 20 },
    { id: "meet", text: "Find another human", hint: "Look for smoke by day and firelight at night. Wanderers live near you.", check: (s) => s.folk.list.filter((p) => p.met && !p.player).length },
    { id: "join", text: "Gain someone's trust until they join you", hint: "Talk often, share food, then ask.", check: (s) => s.folk.members(1).length - 1, xp: 40 },
    { id: "store", text: "Give your people a place for goods", hint: "Storage lets everyone use what anyone gathers.", check: (s) => n(s, (D) => D.cap), xp: 25 },
    { id: "work", text: "Raise a workshop", hint: "Flint spears, warm clothing and bows start here.", check: (s) => n(s, (D) => D.bench), xp: 30 },
    { id: "four", text: "Grow to five people", hint: "Beds, food and safety draw people in.", n: 5, check: (s) => s.folk.members(1).length, xp: 60 },
    { id: "wall", text: "Protect the camp with walls and a gate", hint: "Large hunters follow the smell of drying meat.", n: 6, check: (s) => n(s, (D) => D.wall), xp: 60 },
    { id: "child", text: "See a child born among you", hint: "Partners need a roof, food in the store and time.", check: (s) => s.folk.own?.born || 0, xp: 80 },
    { id: "peace", text: "Make peace with another tribe", hint: "Gifts and trade first, then speak of peace.", check: (s) => ([...s.folk.tribes.values()].some((t) => t.ally) ? 1 : 0), xp: 100 },
    { id: "rex", text: "Bring down a great hunter", hint: "Do it together. Spears from range, spikes in its path.", check: (s) => s.player.stats.great || 0, xp: 150 },
    { id: "totem", text: "Raise an ancestor totem", hint: "So those who come after remember.", check: (s) => n(s, (D) => D.spirit), xp: 200 },
    { id: "gen", text: "See the third generation", hint: "Your name lives in them.", n: 3, check: (s) => Math.max(1, ...s.folk.members(1).map((p) => p.gen || 1)), xp: 400 },
  ],
  dino: [
    { id: "drink", text: "Find water and drink", hint: "Use Scent to find the nearest water.", check: (s) => (s.pe.thi < 0.12 ? 1 : 0) },
    { id: "eat", text: "Eat your fill", hint: "Hunters: stalk, then strike. Grazers: find thick growth.", check: (s) => (s.pe.hun < 0.14 ? 1 : 0) },
    { id: "kin", text: "Find your own kind", hint: "Scent shows kin. Greet them, or call.", check: (s) => (s.player.pack().length || Object.keys(s.player.bondD).length ? 1 : 0), xp: 25 },
    { id: "pack", text: "Travel together", hint: "Greet or call until they follow you.", check: (s) => (s.player.pack().length ? 1 : 0), xp: 30 },
    { id: "days", text: "Survive two nights", hint: "Lie down somewhere quiet, then sleep.", n: 2, check: (s) => Math.floor(s.day - 0.2), xp: 40 },
    { id: "grow", text: "Grow to full size", hint: "Eat well. Time does the rest.", check: (s) => (s.pe.age >= s.pe.S.grow ? 1 : 0), xp: 60 },
    { id: "mate", text: "Find a mate", hint: "Spend time with an adult of your kind, then court.", check: (s) => (s.player.mate ? 1 : 0), xp: 50 },
    { id: "nest", text: "Raise young of your own", hint: "Dry ground, away from hunters, with your mate close by.", check: (s) => (s.nests.some((q) => q.own) || s.beasts.list.some((d) => d.own) ? 1 : 0), xp: 60 },
    { id: "young", text: "Raise a young one until it stands tall", hint: "Feed it, keep it close, face what comes.", check: (s) => (s.beasts.list.some((d) => d.own && !d.dead && d.age > d.S.grow * 0.6) ? 1 : 0), xp: 150 },
    { id: "herd", text: "Lead a family of six", hint: "Your blood on the island.", n: 6, check: (s) => s.player.pack().length + 1, xp: 300 },
  ],
};
