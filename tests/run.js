#!/usr/bin/env node
/* Birdi · tests/run.js — runs every tests/*.test.js file. `npm test` */
const { execFileSync } = require("child_process");
const fs = require("fs"), path = require("path");
let failed = 0;
for (const f of fs.readdirSync(__dirname).filter((f) => f.endsWith(".test.js")).sort()) {
  process.stdout.write(`${f}: `);
  try { process.stdout.write(execFileSync(process.execPath, [path.join(__dirname, f)], { encoding: "utf8" })); }
  catch (e) { failed++; process.stdout.write((e.stdout || "") + (e.stderr || "")); }
}
if (failed) { console.log(`\n${failed} test file(s) failed.`); process.exit(1); }
console.log("\nAll tests passed.");
