/* Birdi · tests/helpers.js
   Loads browser scripts (which attach to window.B) into a Node sandbox, with a fetch that reads
   files from the repo and an in-memory localStorage. */
const vm = require("vm"), fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");

// seed: optional localStorage contents to start with, e.g. { "birdi:v1:theme": '"auto"' }
function browser(files, seed = {}) {
  const mem = { ...seed };
  const ctx = {
    console, Intl, Date, Math, JSON, Promise, setTimeout, clearTimeout, URL,
    localStorage: { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; }, key: (i) => Object.keys(mem)[i] ?? null, get length() { return Object.keys(mem).length; } },
    fetch: async (url) => {
      const file = path.join(ROOT, String(url).split("?")[0]);
      try { const txt = fs.readFileSync(file, "utf8"); return { ok: true, status: 200, json: async () => JSON.parse(txt) }; }
      catch { return { ok: false, status: 404, json: async () => ({}) }; }
    },
  };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f });
  return ctx.B;
}
// Tiny test harness shared by the test files
function suite() {
  let pass = 0, fail = 0;
  const t = async (name, fn) => {
    try { await fn(); pass++; } catch (e) { fail++; console.log(`✗ ${name}\n   ${e.message}`); }
  };
  const done = () => { console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); };
  return { t, done };
}
module.exports = { browser, suite, ROOT };
