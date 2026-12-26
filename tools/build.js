#!/usr/bin/env node
/* Birdi · tools/build.js
   Production build into dist/ (no dependencies):
   - copies the files the game needs (index.html, 404.html, manifest, assets, styles, js, data);
   - stamps a fresh cache-busting version on every ?v= so returning players get the new files;
   - compacts the question JSON (about a third smaller);
   - fails if the question banks don't validate or the page refers to a missing file.
   Usage: npm run build   then   npm run preview   to play the built copy. */
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const root = path.join(__dirname, ".."), dist = path.join(root, "dist");
const SHIP = ["index.html", "404.html", "site.webmanifest", "assets", "styles", "js", "data", "lucky-city", "kingdom", "gladiator", "wyrmcrown", "primal"];

// 1. Questions must be valid.
execSync(`node "${path.join(__dirname, "validate-questions.js")}"`, { stdio: ["ignore", "ignore", "inherit"] });

// Primal stamps its own files by content; a stale stamp would let a browser mix old and new files.
execSync(`node "${path.join(root, "primal", "tools", "stamp.mjs")}" --check`, { stdio: ["ignore", "ignore", "inherit"] });

// 2. Version stamp: date + git commit when available.
let sha = "";
try { sha = execSync("git rev-parse --short HEAD", { cwd: root, stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { /* not a git checkout */ }
const ver = new Date().toISOString().slice(0, 10).replace(/-/g, "") + (sha ? "-" + sha : "");

fs.rmSync(dist, { recursive: true, force: true });
let files = 0, saved = 0;
function copy(rel) {
  const src = path.join(root, rel), dst = path.join(dist, rel);
  if (fs.statSync(src).isDirectory()) return fs.readdirSync(src).forEach((f) => copy(path.join(rel, f)));
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  const ext = path.extname(rel);
  if ([".html", ".js", ".css"].includes(ext)) {
    fs.writeFileSync(dst, fs.readFileSync(src, "utf8").replace(/(\bv=)\d{8}[\w-]*/g, `$1${ver}`));
  } else if (ext === ".json") {
    const raw = fs.readFileSync(src, "utf8"), out = JSON.stringify(JSON.parse(raw));
    saved += raw.length - out.length; fs.writeFileSync(dst, out);
  } else fs.copyFileSync(src, dst);
  files++;
}
SHIP.forEach(copy);

// 3. Every local src/href in index.html must exist in dist.
const html = fs.readFileSync(path.join(dist, "index.html"), "utf8");
const missing = [...html.matchAll(/(?:src|href)="([^"#:]+?)(?:\?[^"]*)?"/g)].map((m) => m[1]).filter((f) => f && !fs.existsSync(path.join(dist, f)));
if (missing.length) { console.error("Missing files referenced by index.html:\n  " + missing.join("\n  ")); process.exit(1); }
if (/localhost|127\.0\.0\.1/.test(html)) { console.error("index.html mentions localhost"); process.exit(1); }

console.log(`Built dist/ · ${files} files · version ${ver} · JSON ${Math.round(saved / 1024)} KB smaller`);
