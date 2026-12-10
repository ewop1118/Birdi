#!/usr/bin/env node
/* Birdi · tools/make-images.js
   Rebuilds the share images in assets/ from the real game, so they always match the look:
     og-image.png (1200×630 social preview), icon-180.png and icon-512.png (from favicon.svg).
   Needs Playwright (dev only, free): run the local server first (npm start), then
     node tools/make-images.js [url=http://localhost:8080/]  */
const { chromium } = require("playwright");
const path = require("path");
const url = process.argv[2] || "http://localhost:8080/";
const out = (f) => path.join(__dirname, "..", "assets", f);
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.addInitScript(() => localStorage.setItem("birdi:v1:theme", JSON.stringify("retro")));
  await p.goto(url); await p.waitForTimeout(2500);
  // Social card: the stadium hero without the header, countdown or nav.
  await p.addStyleTag({ content: "header.bar,.skip,.ledbox,.led-sub,.now,.cta-sub,#scrHome>:not(.hero){display:none!important} .hero{height:630px!important;min-height:630px!important} .hero-in{justify-content:center} *{animation:none!important}" });
  await p.waitForTimeout(400);
  await p.screenshot({ path: out("og-image.png") });
  await p.goto(url);
  for (const s of [180, 512]) {
    await p.setViewportSize({ width: s, height: s });
    await p.setContent(`<style>html,body{margin:0}img{width:${s}px;height:${s}px;image-rendering:pixelated;display:block}</style><img src="${new URL("assets/favicon.svg", url).href}">`);
    await p.waitForTimeout(200);
    await p.screenshot({ path: out(`icon-${s}.png`) });
  }
  await b.close();
  console.log("Wrote assets/og-image.png, icon-180.png, icon-512.png");
})();
