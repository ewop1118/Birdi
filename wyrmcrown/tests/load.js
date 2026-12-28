/* Loads what this game borrows from Gladiator and its own rules into Node, in the order index.html uses. No pictures. */
const fs = require("fs"), path = require("path"), vm = require("vm"), root = path.join(__dirname, "..");
const SHARED = ["core/util", "data/gear", "data/arms", "data/skills", "data/arts", "data/marks", "data/six", "data/feats", "data/world", "data/people", "data/style", "data/voices", "combat/stats", "combat/ai", "combat/body", "combat/wild", "combat/engine", "combat/six", "combat/feats", "sim/fighters", "sim/style"];
const OWN = ["shim", "gear", "battle", "ride", "lore", "world", "road", "craft", "story", "court", "troubles", "realm", "siege", "events", "voices", "tale", "crown", "quests", "hearth", "keep", "chores", "thrall", "cast", "memory", "hearsay", "warcry", "recap"];
module.exports = () => { const run = (f) => vm.runInThisContext(fs.readFileSync(f, "utf8"), { filename: path.basename(f) }); SHARED.forEach((f) => run(path.join(root, "../gladiator/js", f + ".js"))); OWN.forEach((f) => { const p = path.join(root, "js", f + ".js"); if (fs.existsSync(p)) run(p); }); return globalThis.WY; };
Object.assign(module.exports, { SHARED, OWN });
