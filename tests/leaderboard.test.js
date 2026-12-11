/* Daily leaderboard: overall totals, clean names, local mode, and the online requests. */
const assert = require("assert");
const vm = require("vm"), fs = require("fs"), path = require("path");
const { browser, suite, ROOT } = require("./helpers.js");
const { t, done } = suite();
const FILES = ["js/utils/dom.js", "js/utils/store.js", "js/utils/time.js", "js/data/db.js", "js/data/leaderboard.js"];
const TEAM = JSON.stringify({ team: "Owls", city: "Reno" });
const day = (date, extra = {}) => JSON.stringify({ [date]: { "general:football": { score: 7, unit: "PTS", win: true, time: 90, game: { result: { rank: 7, chain: ["broad", "niche", "legend"] } } }, ...extra } });

// Load with a fake online config and a recording fetch.
function onlineB(seed, serverRows = []) {
  const calls = [];
  const B = browser(FILES.slice(0, 4), seed);
  const ctx = vm.createContext({});
  // run leaderboard.js in the same sandbox as B by reaching it through a shared window object
  const win = { B, BIRDI_LEADERBOARD: { url: "https://x.supabase.co/", key: "sb_publishable_test" } };
  win.fetch = async (url, opt = {}) => { calls.push({ url, ...opt }); return opt.method === "POST" ? { ok: true, status: 201 } : { ok: true, status: 200, json: async () => serverRows }; };
  vm.runInContext(fs.readFileSync(path.join(ROOT, "js/data/leaderboard.js"), "utf8").replace(/^window\.B = window\.B \|\| \{\};/m, ""), Object.assign(ctx, { window: win, B, fetch: win.fetch }));
  return { B, calls };
}

(async () => {
  await t("a game's points: answers by rarity plus a win bonus, the same in every sport", () => {
    const B = browser(FILES);
    assert.strictEqual(B.lb.pointsOf(["broad", "medium", "niche", "legend", "inc"], false), 150);
    assert.strictEqual(B.lb.pointsOf(["broad", "niche", "legend"], true), 180);
    assert.strictEqual(B.lb.pointsOf([], false), 0);
  });
  await t("totals: one line per team, every sport and subject added together", () => {
    const B = browser(FILES);
    const rows = [
      { set_id: "general", sport: "golf", player: "p1", name: "Owls", points: 100, time: 60, rare: 1, win: true },
      { set_id: "biology", sport: "football", player: "p1", name: "Owls", points: 150, time: 90, rare: 2, win: false },
      { set_id: "general", sport: "soccer", player: "p2", name: "Rockets", points: 200, time: 30, rare: 3, win: true },
      { set_id: "chemistry", sport: "golf", player: "p3", name: "Comets", points: 250, time: 200, rare: 0, win: false, me: true },
    ];
    const list = B.lb.totals(rows);
    assert.strictEqual(JSON.stringify(list.map((r) => [r.name, r.points, r.games])), JSON.stringify([["Owls", 250, 2], ["Comets", 250, 1], ["Rockets", 200, 1]]), "Owls tie Comets on points but took less time");
    assert.strictEqual(list[0].time, 150);
    assert.strictEqual(list[0].wins, 1);
    assert.ok(list[1].me && !list[0].me);
  });
  await t("totals: ties go to less time, then more Rare+ answers", () => {
    const B = browser(FILES);
    const rows = [
      { player: "a", name: "a", points: 90, time: 50, rare: 0 },
      { player: "b", name: "b", points: 90, time: 40, rare: 0 },
      { player: "c", name: "c", points: 90, time: 40, rare: 2 },
      { player: "d", name: "d", points: 120, time: 999, rare: 0 },
    ];
    assert.strictEqual(B.lb.totals(rows).map((r) => r.name).join(), "d,c,b,a");
  });
  await t("totals: older rows without points still count (estimated, not dropped)", () => {
    const B = browser(FILES);
    assert.strictEqual(B.lb.rowPoints({ rare: 2, win: true }), 130);
    assert.strictEqual(B.lb.rowPoints({ rare: 0, win: false, points: null }), 0);
    assert.strictEqual(B.lb.rowPoints({ rare: 5, win: true, points: 70 }), 70);
    const list = B.lb.totals([{ player: "x", name: "Old", rare: 1, win: false }, { player: "x", name: "Old", points: 60, rare: 0 }]);
    assert.strictEqual(list.length, 1);
    assert.strictEqual(list[0].points, 100);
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
    assert.strictEqual(r.name, "Owls"); assert.strictEqual(r.rank, 7); assert.strictEqual(r.rare, 2); assert.strictEqual(r.score, "7"); assert.ok(r.me);
    assert.strictEqual(r.points, 180, "points come from the saved answers, so dailies saved before this change count too");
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
    const { B, calls } = onlineB(seed, [{ set_id: "general", sport: "football", player: "other-1", name: "Rockets", rank: 3, score: "3", unit: "PTS", time: 50, rare: 0, win: false }]);
    const d = await B.lb.today("2026-12-10");
    assert.strictEqual(d.rows.length, 2);
    assert.strictEqual(d.rows.filter((r) => r.me).length, 1);
    assert.match(calls[0].url, /date=eq\.2026-12-10/);
    assert.strictEqual(calls.filter((c) => c.method === "POST").length, 1, "missing result re-sent");
    const list = B.lb.totals(d.rows);
    assert.strictEqual(list.map((r) => r.name).join(), "Owls,Rockets");
    assert.strictEqual(list[1].points, 0, "a legacy row with no points and no Rare+ or win scores 0, but still shows");
  });
  await t("local mode: every daily finished today on this device adds up in one line", async () => {
    const two = JSON.stringify({ "2026-12-10": {
      "general:football": { score: 7, unit: "PTS", win: true, time: 90, game: { result: { rank: 7, chain: ["broad", "niche", "legend"] } } },
      "biology:golf": { score: "+1", unit: "TO PAR", win: false, time: 120, game: { result: { rank: 14, chain: ["medium", "medium", "inc"] } } },
    } });
    const B = browser(FILES, { "birdi:v1:team": TEAM, "birdi:v1:days": two });
    const list = B.lb.totals((await B.lb.today("2026-12-10")).rows);
    assert.strictEqual(list.length, 1);
    assert.strictEqual(JSON.stringify([list[0].name, list[0].points, list[0].games, list[0].time]), JSON.stringify(["Owls", 220, 2, 210]));
  });
  done();
})();
