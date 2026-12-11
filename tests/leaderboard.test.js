/* Daily leaderboard: ranking, champions, clean names, local mode, and the online requests. */
const assert = require("assert");
const vm = require("vm"), fs = require("fs"), path = require("path");
const { browser, suite, ROOT } = require("./helpers.js");
const { t, done } = suite();
const FILES = ["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/data/leaderboard.js"];
const TEAM = JSON.stringify({ team: "Owls", city: "Reno" });
const day = (date, extra = {}) => JSON.stringify({ [date]: { "general:football": { score: 7, unit: "PTS", win: true, time: 90, game: { plays: [{ pts: 10 }, { pts: 60 }, { pts: 100 }], result: { rank: 7, chain: ["broad", "niche", "legend"] } } }, ...extra } });

// Load with a fake online config and a recording fetch.
function onlineB(seed, serverRows = []) {
  const calls = [];
  const B = browser(FILES.slice(0, 4), seed);
  const ctx = vm.createContext({});
  // run leaderboard.js in the same sandbox as B by reaching it through a shared window object
  const win = { B, BIRDI_LEADERBOARD: { url: "https://x.supabase.co/", key: "sb_publishable_test" } };
  win.fetch = async (url, opt = {}) => { calls.push({ url, ...opt }); return opt.method === "POST" && !url.includes("/rpc/") ? { ok: true, status: 201 } : { ok: true, status: 200, json: async () => serverRows }; };
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js/data/leaderboard.js"), "utf8").replace(/^window\.B = window\.B \|\| \{\};/m, ""), Object.assign(ctx, { window: win, B, fetch: win.fetch }));
  return { B, calls };
}

(async () => {
  await t("ranking: most points, then faster, then more rare", () => {
    const B = browser(FILES);
    const rows = [{ name: "a", points: 300, rank: 9, time: 50, rare: 0 }, { name: "b", points: 700, time: 200, rare: 0 }, { name: "c", points: 700, time: 100, rare: 0 }, { name: "d", points: 700, time: 100, rare: 2 }];
    assert.strictEqual(B.lb.ranked(rows).map((r) => r.name).join(), "d,c,b,a");
  });
  await t("champions: best per subject and sport", () => {
    const B = browser(FILES);
    const rows = [
      { set_id: "general", sport: "golf", name: "x", points: 150, time: 9, rare: 0 },
      { set_id: "general", sport: "golf", name: "y", points: 170, time: 99, rare: 0 },
      { set_id: "biology", sport: "golf", name: "z", points: 10, time: 9, rare: 0 },
    ];
    const c = B.lb.champions(rows);
    assert.strictEqual(c.general.golf.name, "y");
    assert.strictEqual(c.biology.golf.name, "z");
    assert.strictEqual(B.lb.standings(rows, "general", "golf").length, 2);
  });
  await t("team names are cleaned", () => {
    const B = browser(FILES);
    assert.strictEqual(B.lb.cleanName("  Owls   FC!!  "), "Owls FC");
    assert.strictEqual(B.lb.cleanName("A very long team name indeed"), "A very long team");
    assert.strictEqual(B.lb.cleanName("Sh1t Kickers"), "Mystery Team");
    assert.strictEqual(B.lb.cleanName(""), "Mystery Team");
    assert.strictEqual(B.lb.cleanName("Équipe Ñandú"), "Équipe Ñandú");
    assert.strictEqual(B.lb.cleanName("F.u.c.k Team"), "Mystery Team");
    assert.strictEqual(B.lb.cleanName("Big D1ck"), "Mystery Team");
    for (const ok of ["Canal Kings", "Essex Eagles", "Dickens Club", "Grapes", "Scunthorpe FC", "Cumberland", "Bass Pros", "Analysts"]) assert.strictEqual(B.lb.cleanName(ok), ok, ok);
  });
  await t("local mode: today's dailies from this device", async () => {
    const B = browser(FILES, { "birdi:v1:team": TEAM, "birdi:v1:days": day("2026-12-10") });
    assert.strictEqual(B.lb.online, false);
    const d = await B.lb.today("2026-12-10");
    assert.strictEqual(d.online, false);
    assert.strictEqual(d.rows.length, 1);
    const r = d.rows[0];
    assert.strictEqual(r.name, "Owls"); assert.strictEqual(r.rank, 7); assert.strictEqual(r.points, 170); assert.strictEqual(r.rare, 2); assert.strictEqual(r.score, "7"); assert.ok(r.me);
    assert.strictEqual((await B.lb.today("2026-12-11")).rows.length, 0);
  });
  await t("online: submit posts one row with the public key, never city", async () => {
    const { B, calls } = onlineB({ "birdi:v1:team": TEAM, "birdi:v1:days": day("2026-12-10") });
    assert.strictEqual(B.lb.online, true);
    assert.strictEqual(await B.lb.submit({ mode: "daily", date: "2026-12-10", set: "general", sport: "football" }), true);
    assert.strictEqual(calls.length, 1);
    const c = calls[0], body = JSON.parse(c.body);
    assert.strictEqual(c.url, "https://x.supabase.co/rest/v1/daily_scores");
    assert.strictEqual(c.headers.apikey, "sb_publishable_test");
    assert.ok(!c.headers.Authorization, "publishable keys go only in apikey");
    assert.match(c.headers.Prefer, /ignore-duplicates/);
    assert.strictEqual(body.length, 1);
    assert.deepStrictEqual(Object.keys(body[0]).sort(), ["date", "name", "player", "points", "rank", "rare", "score", "set_id", "sport", "time", "unit", "win"]);
    assert.ok(!JSON.stringify(body).includes("Reno"));
  });
  await t("online: practice games and opted-out players are not sent", async () => {
    const { B, calls } = onlineB({ "birdi:v1:team": TEAM, "birdi:v1:days": day("2026-12-10"), "birdi:v1:lbShow": "false" });
    assert.strictEqual(await B.lb.submit({ mode: "daily", date: "2026-12-10", set: "general", sport: "football" }), false);
    assert.strictEqual(await B.lb.submit({ mode: "practice", date: "2026-12-10", set: "general", sport: "football" }), false);
    assert.strictEqual(calls.length, 0);
  });
  await t("online: today() marks me and re-sends results that never arrived", async () => {
    const seed = { "birdi:v1:team": TEAM, "birdi:v1:days": day("2026-12-10"), "birdi:v1:pid": JSON.stringify("me-123456") };
    const { B, calls } = onlineB(seed, [{ set_id: "general", sport: "football", player: "other-1", name: "Rockets", rank: 3, points: 40, score: "3", unit: "PTS", time: 50, rare: 0, win: false }]);
    const d = await B.lb.today("2026-12-10");
    assert.strictEqual(d.rows.length, 2);
    assert.strictEqual(d.rows.filter((r) => r.me).length, 1);
    assert.match(calls[0].url, /date=eq\.2026-12-10/);
    assert.match(calls[0].url, /order=points\.desc/);
    assert.strictEqual(calls.filter((c) => c.method === "POST").length, 1, "missing result re-sent");
    assert.strictEqual(B.lb.standings(d.rows, "general", "football")[0].name, "Owls");
  });
  await t("player stats: local activity from this device's game log", async () => {
    const log = JSON.stringify([{ d: "2026-12-01", set: "general", sport: "golf", mode: "daily", pts: 90 }, { d: "2026-12-10", set: "biology", sport: "soccer", mode: "practice", pts: 40 }]);
    const B = browser(FILES, { "birdi:v1:gamelog": log });
    const a = await B.lb.activity("2026-12-05");
    assert.strictEqual(a.online, false);
    assert.strictEqual(a.rows.length, 1);
    assert.strictEqual(a.rows[0].sport, "soccer");
    assert.strictEqual(await B.lb.logGame({ d: "2026-12-10", set: "general", sport: "golf", mode: "daily" }), false);
  });
  await t("player stats: online games are posted anonymously and read back", async () => {
    const seed = { "birdi:v1:team": TEAM, "birdi:v1:pid": JSON.stringify("me-123456") };
    const { B, calls } = onlineB(seed, [{ date: "2026-12-10", player: "x-1", set_id: "general", sport: "golf", mode: "daily", points: 5 }]);
    assert.strictEqual(await B.lb.logGame({ d: "2026-12-10", set: "general", sport: "golf", mode: "daily", pts: 120 }), true);
    const body = JSON.parse(calls[0].body)[0];
    assert.strictEqual(calls[0].url, "https://x.supabase.co/rest/v1/games");
    assert.strictEqual(Object.keys(body).sort().join(), "date,mode,player,points,set_id,sport");
    assert.ok(!calls[0].body.includes("Owls") && !calls[0].body.includes("Reno"));
    const a = await B.lb.activity("2026-12-01", "code-123");
    assert.strictEqual(a.rows.length, 1);
    assert.strictEqual(calls[1].url, "https://x.supabase.co/rest/v1/rpc/games_since");
    assert.strictEqual(calls[1].body, JSON.stringify({ since: "2026-12-01", pass: "code-123" }));
  });
  done();
})();
