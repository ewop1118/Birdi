#!/usr/bin/env node
/* Primal · tools/stamp.mjs
   Gives every script, the style sheet and the animal files a version taken from their contents, so an update never
   mixes old and new files in a browser's cache, and unchanged files are not fetched again.
   Usage: node primal/tools/stamp.mjs   (--check only reports whether the stamps are current) */
import fs from "fs"; import path from "path"; import { createHash } from "crypto"; import { fileURLToPath } from "url";
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), at = (f) => path.join(root, f), sha = (...b) => { const h = createHash("sha1"); for (const x of b) h.update(x); return h.digest("hex").slice(0, 8); };
const walk = (d) => fs.readdirSync(at(d), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap((e) => (e.isDirectory() ? walk(d + "/" + e.name) : [d + "/" + e.name]));
const check = process.argv.includes("--check"), stale = [], write = (f, s) => { if (fs.readFileSync(at(f), "utf8") === s) return; stale.push(f); if (!check) fs.writeFileSync(at(f), s); };
const bj = "js/view/beasts.js"; write(bj, fs.readFileSync(at(bj), "utf8").replace(/\bV = "[^"]*"/, `V = "${sha(...walk("assets/beasts").map((f) => fs.readFileSync(at(f))))}"`));
const ver = (f) => `${f}?h=${sha(fs.readFileSync(at(f)))}`, mods = [...walk("js"), ...walk("vendor")].filter((f) => f.endsWith(".js") && f !== "js/main.js"), map = { three: "./" + ver("vendor/three.module.min.js") }; for (const f of mods) map["./" + f] = "./" + ver(f);
write("index.html", fs.readFileSync(at("index.html"), "utf8").replace(/<script type="importmap">[^]*?<\/script>/, `<script type="importmap">${JSON.stringify({ imports: map })}</script>`).replace(/css\/primal\.css(\?[^"]*)?/, ver("css/primal.css")).replace(/js\/main\.js(\?[^"]*)?/, ver("js/main.js")));
if (check && stale.length) { console.error("Primal version stamps are out of date (" + stale.join(", ") + "). Run: node primal/tools/stamp.mjs"); process.exit(1); }
console.log(stale.length ? "Stamped " + stale.join(", ") : "Primal stamps are current");
