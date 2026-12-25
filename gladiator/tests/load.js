/* Loads the game's non-visual scripts into Node, in the order index.html uses. */
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const ORDER = ["core/util", "data/gear", "data/arms", "data/skills", "data/arts", "data/marks", "data/world", "data/people", "data/style", "data/empire", "data/voices", "data/nooks", "data/hearth", "data/yard", "combat/stats", "combat/ai", "combat/body", "combat/engine", "sim/fighters", "sim/style", "sim/state", "sim/bouts", "sim/school", "sim/world", "sim/deeds", "sim/life", "data/story", "data/origins", "data/events", "data/days", "data/chains", "data/roads", "data/after", "sim/season", "sim/relics", "sim/market", "sim/empire", "sim/affairs", "sim/shows", "sim/chains", "sim/race", "sim/roads", "sim/ash", "sim/heirs", "sim/heart", "data/younger", "data/drivers", "data/people2", "data/pears", "data/town2", "data/pairs", "data/dogs", "data/year", "data/corners", "data/echo"];
module.exports = () => { ORDER.forEach((f) => vm.runInThisContext(fs.readFileSync(path.join(root, "js", f + ".js"), "utf8"), { filename: f + ".js" })); return globalThis.GL; };
module.exports.ORDER = ORDER;
