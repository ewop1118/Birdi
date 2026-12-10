/* Every question file passes tools/validate-questions.js (unique ids, no repeated prompts, p values…). */
const { execFileSync } = require("child_process");
const path = require("path");
try {
  execFileSync(process.execPath, [path.join(__dirname, "..", "tools", "validate-questions.js")], { encoding: "utf8" });
  console.log("1 passed, 0 failed");
} catch (e) {
  console.log((e.stdout || "").split("\n").filter((l) => /error| {2}\S/.test(l)).slice(-25).join("\n"));
  console.log("0 passed, 1 failed");
  process.exit(1);
}
