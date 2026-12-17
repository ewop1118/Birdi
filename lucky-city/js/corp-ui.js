/* Lucky City · corp-ui.js
   The HEADQUARTERS screens for the corporate empire (logic lives in corp.js):
   #/corp            overview: decisions, key numbers, the team, divisions, news
   #/corp/team       animated organization chart
   #/corp/hire/:role recruitment
   #/corp/x/:id      an executive's profile (or a candidate's: #/corp/c/:id)
   #/corp/staff[/:uid] employees at every business
   #/corp/fin        financial dashboard and monthly reports
   #/corp/grow       offices, regional offices, acquisitions and R&D */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  if (!root.document) return;
  const U = LC.util, ic = (n) => LC.UI.icon(n);
  const K = () => LC.Corp, S = () => LC.state, H = () => LC.Holdings;
  const money = (n) => U.fmt(Math.round(n));
  const signed = (n) => '<span class="' + (n >= 0 ? "up" : "down") + '">' + U.fmtSigned(Math.round(n)) + "</span>";
  let el = null, params = [];

  /* ---------- Pictures ---------- */
  const SKIN = ["#f6d3b3", "#e8b48f", "#c98e62", "#a86b45", "#7c4a2d", "#5a3420"];
  const HAIR = ["#1c1410", "#3b2416", "#6b4423", "#a36a35", "#d9b26a", "#8c8c8c", "#2a2a33"];
  const SUIT = ["#1d2536", "#2d2238", "#123a33", "#3a2a1a", "#2b2f36", "#401c26", "#1b2f4f"];
  const BGS = [["#2a2140", "#4b3a73"], ["#13303a", "#1f5866"], ["#3a2414", "#6e4520"], ["#1b2a40", "#33507a"], ["#2c1830", "#5d2f63"], ["#18302a", "#2d5d4f"]];
  /** A small, friendly portrait drawn from the person's look settings. */
  function avatar(p, size) {
    const a = p.av, s = SKIN[a.skin % SKIN.length], h = HAIR[a.hair % HAIR.length], su = SUIT[a.suit % SUIT.length], bg = BGS[a.bg % BGS.length];
    const gid = "av" + p.id;
    const hair = [
      '<path d="M18 30c0-10 6-16 14-16s14 6 14 16c-3-5-8-7-14-7s-11 2-14 7z" fill="' + h + '"/>',
      '<path d="M17 33c-1-12 6-19 15-19s16 7 15 19c-2-6-4-8-6-9-5 3-13 3-18 0-2 1-5 4-6 9z" fill="' + h + '"/>',
      '<path d="M16 44c-3-18 4-30 16-30s19 12 16 30l-4-2c1-8 0-13-3-16-6 2-12 2-18 0-3 3-4 8-3 16z" fill="' + h + '"/>',
      '<path d="M19 27c2-8 7-12 13-12s11 4 13 12c-4-3-9-4-13-4s-9 1-13 4z" fill="' + h + '"/><circle cx="32" cy="13" r="5" fill="' + h + '"/>',
      '<path d="M18 31c0-11 6-17 14-17 9 0 14 6 14 17-2-4-5-7-9-8l-11 3c-4 0-6 2-8 5z" fill="' + h + '"/>',
      '<path d="M17 36c-2-14 5-22 15-22s17 8 15 22c-1-2-2-3-3-3l-1-8c-7-3-15-3-22 0l-1 8c-1 0-2 1-3 3z" fill="' + h + '"/>',
      "",
    ][a.style % 7];
    return '<svg class="cp-av" viewBox="0 0 64 64" width="' + (size || 56) + '" height="' + (size || 56) + '" role="img" aria-label="Portrait of ' + U.esc(p.first + " " + p.last) + '">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + bg[1] + '"/><stop offset="1" stop-color="' + bg[0] + '"/></linearGradient></defs>' +
      '<rect width="64" height="64" rx="14" fill="url(#' + gid + ')"/>' +
      '<path d="M10 64c1-12 10-18 22-18s21 6 22 18z" fill="' + su + '"/>' +
      '<path d="M27 46l5 9 5-9z" fill="#f2efe8"/><path d="M31 50h2l1 10h-4z" fill="' + (a.suit % 2 ? "#b8913a" : "#7a1f2b") + '"/>' +
      '<rect x="28" y="38" width="8" height="9" rx="3" fill="' + s + '"/>' +
      '<ellipse cx="32" cy="30" rx="12" ry="14" fill="' + s + '"/>' +
      hair +
      '<circle cx="27.5" cy="31" r="1.5" fill="#1d1712"/><circle cx="36.5" cy="31" r="1.5" fill="#1d1712"/>' +
      '<path d="M28 37.5c2.4 1.8 5.6 1.8 8 0" stroke="#7a3d2b" stroke-width="1.4" fill="none" stroke-linecap="round"/>' +
      (a.glasses ? '<g fill="none" stroke="#1d1712" stroke-width="1.2"><circle cx="27.5" cy="31" r="3.6"/><circle cx="36.5" cy="31" r="3.6"/><path d="M31.1 31h1.8"/></g>' : "") +
      "</svg>";
  }
  /** The office building for each tier, drawn in code with lit windows. */
  function building(tier, w) {
    const win = (x, y, cols, rows, cw, ch, gap) => { let s = ""; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) s += '<rect x="' + (x + c * (cw + gap)) + '" y="' + (y + r * (ch + gap)) + '" width="' + cw + '" height="' + ch + '" class="cp-win' + ((r * 7 + c * 3) % 5 === 0 ? " off" : "") + '"/>'; return s; };
    const shapes = [
      '<path d="M70 120V80l40-28 40 28v40z" class="cp-wall"/><path d="M60 82l50-36 50 36" class="cp-roof"/>' + win(84, 88, 2, 1, 16, 14, 24) + '<rect x="102" y="96" width="16" height="24" class="cp-door"/>',
      '<rect x="62" y="64" width="96" height="56" class="cp-wall"/><rect x="58" y="58" width="104" height="8" class="cp-roof"/>' + win(72, 72, 6, 3, 10, 9, 4.6) + '<rect x="100" y="106" width="20" height="14" class="cp-door"/>',
      '<rect x="70" y="30" width="80" height="90" class="cp-wall"/><rect x="66" y="26" width="88" height="6" class="cp-roof"/>' + win(78, 38, 6, 7, 8, 7, 3.6) + '<rect x="98" y="106" width="24" height="14" class="cp-door"/>',
      '<rect x="40" y="60" width="44" height="60" class="cp-wall dim"/>' + win(46, 66, 4, 5, 6, 6, 4) + '<rect x="84" y="18" width="62" height="102" class="cp-wall glass"/>' + win(90, 24, 5, 10, 7, 6, 3.4) + '<rect x="146" y="50" width="36" height="70" class="cp-wall dim"/>' + win(150, 56, 3, 6, 6, 6, 4) + '<rect x="104" y="104" width="22" height="16" class="cp-door"/>',
      '<rect x="36" y="70" width="40" height="50" class="cp-wall dim"/>' + win(42, 76, 3, 4, 7, 6, 4) + '<path d="M86 120V22l24-14 24 14v98z" class="cp-wall glass"/><path d="M110 0v8" class="cp-spire"/>' + win(92, 26, 4, 12, 6, 5, 2.6) + '<rect x="144" y="56" width="40" height="64" class="cp-wall dim"/>' + win(149, 62, 3, 6, 7, 6, 3.6) + '<rect x="100" y="104" width="20" height="16" class="cp-door"/>',
    ];
    return '<svg class="cp-bld" viewBox="0 0 220 124" width="' + (w || 220) + '" role="img" aria-label="' + U.esc(K().OFFICES[tier].name) + '"><rect x="0" y="118" width="220" height="6" class="cp-ground"/>' + shapes[tier] + "</svg>";
  }
  const crest = (name) => '<span class="cp-crest" aria-hidden="true">' + U.esc((name || "LC").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase()) + "</span>";
  const starRow = (n) => '<span class="cp-stars" aria-label="' + n + ' out of 5 stars">' + "★★★★★".slice(0, n) + '<i>' + "★★★★★".slice(n) + "</i></span>";
  const meter = (v, cls) => '<span class="cp-meter ' + (cls || (v < 40 ? "bad" : v < 60 ? "mid" : "good")) + '"><i style="width:' + U.clamp(v, 0, 100) + '%"></i></span>';
  const roleIcon = { ceo: "crown", cfo: "coins", coo: "gear", cmo: "spark", cto: "target", hr: "users", cro: "trend", prop: "building" };

  /* ---------- Frame ---------- */
  const TABS = [["", "Overview", "home"], ["team", "Org chart", "users"], ["hire", "Recruit", "briefcase"], ["staff", "Employees", "users"], ["fin", "Finances", "chart"], ["grow", "Expansion", "trend"]];
  function frame(active, body) {
    const c = S().corp, of = K().office(), evn = K().events().length;
    return '<div class="page cp">' +
      '<div class="panel cp-hero"><div class="cp-hero-l">' + crest(c.name) + '<div><span class="eyebrow">' + U.esc(of.name) + " · " + U.esc(of.place) + " · founded day " + c.founded + '</span><h2>' + U.esc(c.name) + '</h2><div class="cp-hero-chips"><span>' + ic("users") + c.execs.length + "/" + of.seats + " executives</span><span>" + ic("star") + "Reputation " + Math.round(c.brand) + '</span><span>' + ic("coins") + "Valuation " + U.fmtShort(K().valuation()) + "</span></div></div></div>" +
      '<div class="cp-hero-r">' + building(c.tier, 230) + "</div></div>" +
      '<nav class="cp-tabs" aria-label="Headquarters">' + TABS.map(([id, label, icon]) => '<a href="#/corp' + (id ? "/" + id : "") + '" class="' + (active === id ? "on" : "") + '"' + (active === id ? ' aria-current="page"' : "") + ">" + ic(icon) + "<span>" + label + "</span>" + (id === "" && evn ? '<b class="cp-badge">' + evn + "</b>" : "") + "</a>").join("") + "</nav>" +
      body + "</div>";
  }

  /* ---------- Founding ---------- */
  function founding() {
    const can = K().canFound(), nw = LC.Economy.netWorth(), n = S().holdings.assets.length;
    const req = (ok, txt) => '<li class="' + (ok ? "ok" : "") + '">' + ic(ok ? "check" : "lock") + txt + "</li>";
    el.innerHTML = '<div class="page cp"><div class="panel cp-found">' + building(3, 320) +
      '<div><span class="eyebrow">Corporate Empire</span><h2>Turn your holdings into a company</h2>' +
      "<p>Found a corporation to run everything you own from one headquarters. Hire executives who really change your numbers, manage the staff at every business, buy other companies and grow from a kitchen table to a tower on the skyline.</p>" +
      '<ul class="cp-req">' + req(n >= K().FOUND_ASSETS, "Own at least " + K().FOUND_ASSETS + (K().FOUND_ASSETS === 1 ? " business or property" : " businesses or properties") + " (" + n + ")") + req(nw >= K().FOUND_NW, "Net worth of " + U.fmt(K().FOUND_NW) + " (" + U.fmtShort(nw) + ")") + req(S().wallet.balance >= K().FOUND_FEE, "Founding fee of " + U.fmt(K().FOUND_FEE) + " in your wallet") + "</ul>" +
      '<form class="cp-found-form"><label>Company name<input name="name" maxlength="32" autocomplete="off" placeholder="' + U.esc((S().profile.name || "Lucky") + " Holdings") + '"></label><button class="btn btn-gold" type="submit"' + (can.ok ? "" : " disabled") + ">" + ic("briefcase") + "Found the company</button></form>" +
      '<p class="muted small">Your businesses keep earning exactly as before until you hire executives or change staffing. Executives cost a daily salary, so hire the ones whose impact is bigger than their pay.</p></div></div></div>';
    U.$("form", el).onsubmit = (e) => {
      e.preventDefault();
      const r = K().found(U.$("input", el).value || U.$("input", el).placeholder);
      if (!r.ok) { LC.UI.toast(r.reason, { type: "error" }); return; }
      LC.Audio.play("levelup"); LC.UI.burst && LC.UI.burst(el, 60);
      LC.UI.toast("Welcome to the boardroom. Recruit your first executive next.", { title: S().corp.name, icon: "briefcase", type: "gold" });
      LC.Nav.go("corp/hire");
    };
  }

  /* ---------- Overview ---------- */
  function overview() {
    const c = S().corp, F = K().finance(30), sum = K().summary();
    const ev = K().events();
    let b = "";
    if (ev.length) b += '<div class="panel cp-decide"><h3 class="section-title">' + ic("info") + "Decisions waiting <small>They decide themselves after five days</small></h3>" + ev.map(eventCard).join("") + "</div>";
    b += '<div class="panel"><div class="stat-grid">' +
      LC.UI.stat("Revenue · 30 days", money(F.rev)) + LC.UI.stat("Operating income · 30 days", signed(F.noi), F.noi >= 0 ? "" : "neg") + LC.UI.stat("Margin", U.pct(F.margin, 1)) +
      LC.UI.stat("Executive payroll", money(sum.payroll) + '<small class="muted">/day</small>') + LC.UI.stat("Offices", money(sum.overhead) + '<small class="muted">/day</small>') + LC.UI.stat("Cash reserves", money(F.cash), "gold") + "</div>" +
      (F.days ? "" : '<p class="muted small">Numbers fill in as city days pass (one city day is 4 real minutes).</p>') + "</div>";
    b += '<div class="cp-2"><div class="panel"><h3 class="section-title">' + ic("chart") + 'Operating income per day <small>after staff, executives and offices</small></h3><div data-chart></div></div>' +
      '<div class="panel cp-acct"><h3 class="section-title">' + ic("vault") + 'Corporate account</h3><b class="cp-big ' + (c.till < 0 ? "down" : "") + '">' + money(c.till) + '</b><p class="muted small">Profit from the companies you acquire lands here. Payroll and offices are paid from it first, then from your wallet. Business and property income stays in Holdings.</p>' +
      (c.owed ? '<p class="cp-warn">' + ic("info") + "Unpaid payroll: " + money(c.owed) + ". Executives lose morale every day it's unpaid.</p>" : "") +
      '<button type="button" class="btn btn-gold btn-sm" data-act="collect"' + (c.till > 0 ? "" : " disabled") + ">" + ic("coins") + "Move to wallet</button></div></div>";
    b += '<h3 class="section-title">' + ic("users") + 'Executive team <small>' + c.execs.length + " of " + K().seats() + " seats filled</small></h3>" + '<div class="cp-team">' + K().ROLE_ORDER.map((r) => { const e = K().execOf(r); return e ? execCard(e) : emptySeat(r); }).join("") + "</div>";
    const divs = K().divisionList();
    if (divs.length) b += '<h3 class="section-title">' + ic("building") + 'Divisions <small>last 30 days</small></h3><div class="cp-divs">' + divs.map((d) => { const x = F.divs[d.id] || { r: 0, e: 0 }; return '<div class="panel cp-div">' + ic(d.icon) + "<div><b>" + d.name + "</b><small>" + U.plural(d.assets.length + d.cos.length, "unit") + '</small></div><div class="cp-div-n"><span>' + money(x.r) + " revenue</span>" + signed(x.r - x.e) + "</div></div>"; }).join("") + "</div>";
    b += '<div class="panel"><h3 class="section-title">' + ic("history") + "Company news</h3><ul class=\"cp-news\">" + (c.news.slice().reverse().slice(0, 12).map((n) => '<li class="k-' + n.k + '"><span>Day ' + n.d + "</span>" + U.esc(n.t) + "</li>").join("") || '<li class="muted">Nothing yet.</li>') + "</ul></div>";
    el.innerHTML = frame("", b);
    const data = c.hist.slice(-30).map((x) => ({ x: "Day " + x.d, v: x.noi }));
    LC.Chart.bars(U.$("[data-chart]", el), data, { height: 150, ariaLabel: "Daily operating income" });
  }
  function eventCard(v) {
    return '<div class="cp-ev"><div><b>' + U.esc(v.title) + "</b><p>" + U.esc(v.text) + '</p><small class="muted">Decide by day ' + v.exp + '</small></div><div class="cp-ev-ch">' + v.choices.map((ch) => '<button type="button" class="btn ' + (ch.tone === "gold" ? "btn-gold" : "btn-ghost") + ' btn-sm" data-ev="' + v.id + '" data-ch="' + ch.id + '">' + U.esc(ch.label) + "</button>").join("") + "</div></div>";
  }
  function execCard(e) {
    const imp = K().impactOf(e), perf = e.perf.length > 1 ? LC.Chart.sparkline(e.perf, 80, 22) : "";
    return '<a class="cp-card" href="#/corp/x/' + e.id + '">' + avatar(e, 52) + '<div class="cp-card-b"><b>' + U.esc(K().fullName(e)) + "</b><small>" + U.esc(K().roleTitle(e)) + " · " + starRow(K().stars(e)) + '</small><div class="cp-card-row"><span>Morale ' + meter(e.mor) + "</span>" + perf + '</div><div class="cp-card-row"><span>Impact ' + signed(imp.gain) + "</span><span>Pay " + money(e.salary) + "</span></div></div></a>";
  }
  function emptySeat(r) {
    const R = K().ROLES[r], full = S().corp.execs.length >= K().seats();
    return '<a class="cp-card empty" href="#/corp/hire/' + r + '"><span class="cp-seat">' + ic(roleIcon[r]) + '</span><div class="cp-card-b"><b>' + R.name + "</b><small>" + (full ? "No free seat: upgrade your office" : "Vacant · recruit") + "</small><p>" + R.does + "</p></div></a>";
  }

  /* ---------- Org chart ---------- */
  function orgChart() {
    const c = S().corp, ceo = K().execOf("ceo"), F = K().finance(30);
    const node = (e, role, i) => {
      const R = K().ROLES[role];
      return e ? '<a class="cp-node" style="--i:' + i + '" href="#/corp/x/' + e.id + '">' + avatar(e, 44) + "<b>" + U.esc(K().fullName(e)) + "</b><small>" + U.esc(K().roleTitle(e)) + "</small>" + meter(e.mor) + "</a>"
        : '<a class="cp-node vacant" style="--i:' + i + '" href="#/corp/hire/' + role + '"><span class="cp-seat sm">' + ic(roleIcon[role]) + "</span><b>" + R.short + "</b><small>Vacant</small></a>";
    };
    const divs = K().divisionList();
    const b = '<div class="panel cp-org-wrap"><div class="cp-org" role="tree" aria-label="Organization chart">' +
      '<div class="cp-lvl"><div class="cp-node chair" style="--i:0">' + crest(S().profile.name || "You") + "<b>" + U.esc(S().profile.name || "You") + "</b><small>Owner &amp; Chairman</small></div></div>" +
      '<div class="cp-lvl">' + node(ceo, "ceo", 1) + "</div>" +
      '<div class="cp-lvl cp-csuite">' + K().ROLE_ORDER.filter((r) => r !== "ceo").map((r, i) => node(K().execOf(r), r, i + 2)).join("") + "</div>" +
      (divs.length ? '<div class="cp-lvl cp-divrow">' + divs.map((d, i) => { const x = F.divs[d.id] || { r: 0, e: 0 }; return '<div class="cp-node div" style="--i:' + (i + 9) + '">' + ic(d.icon) + "<b>" + d.name + " Division</b><small>" + U.plural(d.assets.length + d.cos.length, "unit") + "</small>" + signed(x.r - x.e) + "</div>"; }).join("") + "</div>" : "") +
      '</div><p class="muted small">The CEO multiplies every other executive\'s effect. Tap anyone to open their profile, or a vacant seat to recruit.</p></div>';
    el.innerHTML = frame("team", b);
    const w = U.$(".cp-org-wrap", el); if (w && w.scrollWidth > w.clientWidth) w.scrollLeft = (w.scrollWidth - w.clientWidth) / 2;
    void c;
  }

  /* ---------- Recruitment ---------- */
  function recruit(role) {
    K().ensurePool();
    const c = S().corp, R = K().ROLES;
    role = R[role] ? role : (K().ROLE_ORDER.find((r) => !K().execOf(r)) || "ceo");
    const cands = c.pool.filter((p) => p.role === role), cur = K().execOf(role), full = c.execs.length >= K().seats();
    const next = c.poolDay + 15;
    let b = '<div class="cp-roles" role="tablist">' + K().ROLE_ORDER.map((r) => '<a role="tab" href="#/corp/hire/' + r + '" class="' + (r === role ? "on" : "") + (K().execOf(r) ? " filled" : "") + '" aria-selected="' + (r === role) + '">' + ic(roleIcon[r]) + R[r].short + "</a>").join("") + "</div>";
    b += '<div class="panel cp-rolehead"><div><span class="eyebrow">Recruiting</span><h3>' + R[role].name + "</h3><p>" + R[role].does + "</p></div><div class=\"cp-rolehead-r\">" +
      (cur ? '<p class="cp-warn">' + ic("info") + "Held by " + U.esc(K().fullName(cur)) + ". Let them go from their profile to hire someone new.</p>" : full ? '<p class="cp-warn">' + ic("lock") + "All " + K().seats() + " seats in the " + K().office().name + ' are taken. <a href="#/corp/grow">Upgrade the office</a>.</p>' : "") +
      '<small class="muted">New candidates on day ' + next + '</small><button type="button" class="btn btn-ghost btn-sm" data-act="headhunt">' + ic("redo") + "Headhunter " + U.fmt(K().headhunterFee()) + "</button></div></div>";
    b += '<div class="cp-cands">' + cands.map((p) => candCard(p, !cur && !full)).join("") + "</div>";
    b += '<p class="muted small">Impact is today\'s estimate of how much more the company would earn each day with this person, once staff have settled in. It grows with your company. Salaries are paid every city day.</p>';
    el.innerHTML = frame("hire", b);
  }
  function skillBars(p, keys) {
    return '<div class="cp-skills">' + keys.map((k) => '<div><span>' + K().SKILLS[k] + "</span>" + meter(p.sk[k], "sk") + "<b>" + Math.round(p.sk[k]) + "</b></div>").join("") + "</div>";
  }
  function candCard(p, canHire) {
    const R = K().ROLES[p.role], imp = K().impactOf(p), sw = K().strengths(p);
    return '<article class="panel cp-cand">' +
      '<header>' + avatar(p, 64) + "<div><h4>" + U.esc(K().fullName(p)) + "</h4><small>Age " + p.age + " · " + p.exp + " years · " + starRow(K().stars(p)) + "</small>" + '<div class="cp-traits">' + p.traits.map((t) => '<span title="' + U.esc(K().TRAITS[t].good + (K().TRAITS[t].bad ? ". " + K().TRAITS[t].bad : "")) + '">' + K().TRAITS[t].name + "</span>").join("") + "</div></div></header>" +
      '<p class="cp-bio">' + U.esc(p.bg) + "</p>" + skillBars(p, uniq([R.key, R.sec, "lead"])) +
      '<div class="cp-sw"><ul class="good">' + sw.good.slice(0, 3).map((x) => "<li>" + U.esc(x) + "</li>").join("") + '</ul><ul class="bad">' + sw.bad.slice(0, 2).map((x) => "<li>" + U.esc(x) + "</li>").join("") + "</ul></div>" +
      '<div class="cp-deal"><div><span>Salary</span><b>' + money(p.salary) + "<small>/day</small></b></div><div><span>Signing bonus</span><b>" + money(p.sign) + '</b></div><div><span>Est. impact</span><b>' + signed(imp.gain) + "<small>/day</small></b></div><div><span>Net for you</span><b>" + signed(imp.net) + "<small>/day</small></b></div></div>" +
      '<button type="button" class="btn btn-gold" data-hire="' + p.id + '"' + (canHire ? "" : " disabled") + ">" + ic("check") + "Hire for " + money(p.sign) + "</button></article>";
  }
  const uniq = (a) => a.filter((x, i) => a.indexOf(x) === i);

  /* ---------- Executive profile ---------- */
  function profile(id) {
    const e = K().findExec(id);
    if (!e) { el.innerHTML = frame("team", '<div class="panel"><p>That executive is no longer with the company.</p><a class="btn btn-ghost btn-sm" href="#/corp/team">Org chart</a></div>'); return; }
    const R = K().ROLES[e.role], imp = K().impactOf(e), mk = K().marketPay(e), sw = K().strengths(e), d = LC.Clock.day();
    const nextRev = Math.max(e.hired, e.rev || 0) + 30, trainReady = d - e.trained >= 20;
    let b = '<a class="btn btn-ghost btn-sm lcx-back" href="#/corp/team">' + ic("undo") + "Org chart</a>";
    b += '<div class="panel cp-prof">' + avatar(e, 112) + '<div class="cp-prof-b"><span class="eyebrow">' + U.esc(K().roleTitle(e)) + " · since day " + e.hired + "</span><h2>" + U.esc(K().fullName(e)) + "</h2><p>" + R.name + ". " + U.esc(e.bg) + "</p>" +
      '<div class="cp-traits">' + e.traits.map((t) => '<span title="' + U.esc(K().TRAITS[t].good) + '">' + K().TRAITS[t].name + "</span>").join("") + "</div>" +
      '<div class="cp-prof-m"><div><span>Rating</span>' + starRow(K().stars(e)) + "</div><div><span>Morale</span>" + meter(e.mor) + "<b>" + Math.round(e.mor) + "%</b></div><div><span>Ability</span>" + meter(K().score(e), "sk") + "<b>" + Math.round(K().score(e)) + "</b></div><div><span>Age</span><b>" + e.age + "</b></div></div></div></div>";
    b += '<div class="cp-2"><div class="panel"><h3 class="section-title">' + ic("chart") + 'Performance <small>last 30 days</small></h3><div data-chart></div>' + skillBars(e, Object.keys(K().SKILLS)) + "</div>";
    b += '<div class="panel"><h3 class="section-title">' + ic("coins") + "Pay and value</h3><div class=\"stat-grid\">" + LC.UI.stat("Salary", money(e.salary) + '<small class="muted">/day</small>') + LC.UI.stat("Market rate", money(mk), e.salary < mk * 0.95 ? "neg" : "") + LC.UI.stat("Est. impact", signed(imp.gain)) + LC.UI.stat("Net for you", signed(imp.net), imp.net >= 0 ? "gold" : "neg") + LC.UI.stat("Paid so far", money(e.paid)) + "</div>" +
      '<p class="muted small">' + (e.salary < mk * 0.95 ? "Paid below the market rate: morale will keep slipping and rivals may poach them." : "Paid at or above the market rate.") + " Strengths: " + U.esc(sw.good.slice(0, 3).join(", ")) + ". Weaknesses: " + U.esc(sw.bad.join(", ")) + ".</p>" +
      '<div class="cp-actions">' +
      '<div class="hd-row"><div><b>Raise</b><small>Lifts morale now and keeps them from looking elsewhere</small></div><div class="cp-btns">' + [5, 10, 15].map((p) => '<button type="button" class="btn btn-ghost btn-sm" data-raise="' + p + '">+' + p + "%</button>").join("") + "</div></div>" +
      '<div class="hd-row"><div><b>Bonus</b><small>A one-off payment: a quick morale boost</small></div><div class="cp-btns">' + [10, 30].map((n) => '<button type="button" class="btn btn-ghost btn-sm" data-bonus="' + n + '">' + money(e.salary * n) + "</button>").join("") + "</div></div>" +
      '<div class="hd-row"><div><b>Executive training</b><small>' + (trainReady ? "+3 " + K().SKILLS[R.key].toLowerCase() + ", +1 leadership" : "Back from training on day " + (e.trained + 20)) + '</small></div><button type="button" class="btn btn-ghost btn-sm" data-act="train"' + (trainReady ? "" : " disabled") + ">" + money(K().trainCost(e)) + "</button></div>" +
      '<div class="hd-row"><div><b>Performance review</b><small>' + (K().canReview(e) ? "Due now. 4★ or better can be promoted." : "Next review on day " + nextRev) + (e.stars ? " · last review " + e.stars + "★" : "") + '</small></div><button type="button" class="btn btn-gold btn-sm" data-act="review"' + (K().canReview(e) ? "" : " disabled") + ">Review</button></div>" +
      '<div class="hd-row"><div><b>Let go</b><small>Two weeks\' severance: ' + money(K().severance(e)) + '. The rest of the team will be uneasy.</small></div><button type="button" class="btn btn-danger btn-sm" data-act="fire">Let go</button></div>' +
      "</div></div></div>";
    el.innerHTML = frame("team", b);
    LC.Chart.line(U.$("[data-chart]", el), e.perf.map((v, i) => ({ x: "Day " + (d - e.perf.length + 1 + i), v })), { height: 140, fmt: (v) => Math.round(v) + "", ariaLabel: "Daily performance", zeroBased: true });
    el.dataset.exec = e.id;
  }

  /* ---------- Employees ---------- */
  function staffList() {
    const c = S().corp;
    K().syncStaff();
    const rows = Object.keys(c.staff).map((u) => ({ a: H().find(u), st: c.staff[u] })).filter((x) => x.a);
    const coRows = c.cos.map((co) => ({ co, st: co.staff }));
    const B = K().bonus();
    const row = (name, sub, kind, st, href) => {
      const fx = K().staffFx(kind, st, B), hc = K().headcount(st), std = K().STAFF[kind].reduce((s, x) => s + x.n, 0);
      return '<a class="cp-srow" href="' + href + '"><div><b>' + U.esc(name) + "</b><small>" + U.esc(sub) + '</small></div><div><span>Staff</span><b class="' + (fx.cov < 0.95 ? "down" : "") + '">' + hc + "/" + std + "</b></div><div><span>Wages</span><b>" + money(fx.wages) + '</b></div><div><span>Satisfaction</span>' + meter(st.sat) + '</div><div><span>Training</span>' + meter(st.tr, "sk") + "</div><div><span>Productivity</span><b>" + U.pct(fx.rev) + "</b></div></a>";
    };
    let b = '<div class="panel"><p class="muted small">Every business has a standard team whose wages are already part of its daily costs. Fewer people means lost sales; more people costs more but barely sells more. Pay, training and your HR Director keep staff happy. Unhappy staff (below 60%) start to quit.</p></div>';
    b += '<div class="panel cp-slist">' + (rows.length ? rows.map((x) => row(H().title(x.a), H().TYPES[x.a.type].name + " · " + H().placeName(x.a), x.a.type, x.st, "#/corp/staff/" + x.a.uid)).join("") : '<p class="muted">None of your businesses have staff yet (vending machines run themselves).</p>') +
      coRows.map((x) => row(K().comp(x.co.id).name, "Acquired · " + K().DIVISIONS[K().comp(x.co.id).div].name, K().comp(x.co.id).kind, x.st, "#/corp/staff/" + x.co.id)).join("") + "</div>";
    el.innerHTML = frame("staff", b);
  }
  function staffDetail(uid) {
    const c = S().corp, a = H().find(uid), co = c.cos.find((x) => x.id === uid);
    const st = a ? c.staff[uid] : co && co.staff;
    if (!st) { staffList(); return; }
    const kind = a ? a.type : K().comp(uid).kind, roles = K().STAFF[kind], B = K().bonus(), fx = K().staffFx(kind, st, B);
    const es = a ? H().estimate(a) : K().coEstimate(co);
    const name = a ? H().title(a) : K().comp(uid).name;
    let b = '<a class="btn btn-ghost btn-sm lcx-back" href="#/corp/staff">' + ic("undo") + "Employees</a>";
    b += '<div class="panel"><span class="eyebrow">' + U.esc(a ? H().TYPES[a.type].name + " · " + H().placeName(a) : "Acquired company") + "</span><h2>" + U.esc(name) + '</h2><div class="stat-grid">' +
      LC.UI.stat("Productivity", U.pct(fx.rev), fx.rev < 0.97 ? "neg" : fx.rev > 1.02 ? "gold" : "") + LC.UI.stat("Staffing", U.pct(fx.cov), fx.cov < 0.95 ? "neg" : "") + LC.UI.stat("Wages per day", money(fx.wages)) + LC.UI.stat("Standard wages", money(fx.base)) +
      LC.UI.stat("Est. result per day", signed(es.net)) + LC.UI.stat("Satisfaction", Math.round(st.sat) + "%", st.sat < 60 ? "neg" : "") + "</div></div>";
    b += '<div class="cp-2"><div class="panel"><h3 class="section-title">' + ic("users") + "Team</h3>" + roles.map((x) => {
      const n = st.r[x.id] || 0;
      return '<div class="hd-row cp-role"><div><b>' + x.name + "</b><small>Standard " + x.n + " · " + money(x.wage * st.w) + ' a day each</small></div><div class="cp-step"><button type="button" class="icon-btn" data-staff="' + x.id + '" data-d="-1" aria-label="One fewer ' + x.name + '"' + (n ? "" : " disabled") + ">" + ic("minus") + '</button><b class="' + (n < x.n ? "down" : n > x.n ? "up" : "") + '">' + n + '</b><button type="button" class="icon-btn" data-staff="' + x.id + '" data-d="1" aria-label="Hire one more ' + x.name + '">' + ic("plus") + "</button></div></div>";
    }).join("") + '<p class="muted small">Hiring costs one day\'s wage per person. Laying people off is free but worries the rest of the team.</p></div>';
    b += '<div class="panel"><h3 class="section-title">' + ic("gear") + "Pay and development</h3>" +
      '<div class="hd-row"><div><b>Wage level</b><small>' + U.pct(st.w) + " of the city's standard wage. Higher pay raises satisfaction.</small></div><div class=\"seg small\">" + [0.9, 1, 1.1, 1.2].map((w) => '<button type="button" data-wage="' + w + '" class="' + (Math.abs(st.w - w) < 0.001 ? "on" : "") + '">' + Math.round(w * 100) + "%</button>").join("") + "</div></div>" +
      '<div class="hd-row"><div><b>Training</b><small>Training ' + Math.round(st.tr) + "%: up to +8% sales. It slowly fades as people come and go.</small></div><button type=\"button\" class=\"btn btn-ghost btn-sm\" data-act=\"strain\"" + (st.tr >= 95 ? " disabled" : "") + ">" + money(K().trainStaffCost(kind, st)) + "</button></div>" +
      '<div class="hd-row"><div><b>Promote from within</b><small>Move a top ' + roles[0].name.toLowerCase().replace(/s$/, "") + " up to " + roles[roles.length - 1].name.toLowerCase().replace(/s$/, "") + ": happier, better-trained staff</small></div><button type=\"button\" class=\"btn btn-ghost btn-sm\" data-act=\"spromote\">" + money(roles[roles.length - 1].wage * 5) + "</button></div>" +
      (a && LC.CityTime && LC.CityTime.schedulesFor(a.type).length > 1 ? '<div class="hd-row"><div><b>Shifts</b><small>Longer hours need extra shifts (their wages are included above)</small></div><div class="seg small">' + LC.CityTime.schedulesFor(a.type).map((k) => '<button type="button" data-sched="' + k + '" class="' + ((a.sched || "std") === k ? "on" : "") + '">' + LC.CityTime.SCHEDULES[k].name.replace(" hours", "") + "</button>").join("") + "</div></div>" : "") +
      (a ? '<a class="btn btn-ghost btn-sm" href="#/holdings/a/' + a.uid + '">' + ic("building") + "Open in Holdings</a>" : "") + "</div></div>";
    el.innerHTML = frame("staff", b);
    el.dataset.uid = uid;
  }

  /* ---------- Finances ---------- */
  function finance() {
    const c = S().corp, F = K().finance(30), F7 = K().finance(7);
    let b = '<div class="panel"><div class="stat-grid">' +
      LC.UI.stat("Revenue · 30d", money(F.rev)) + LC.UI.stat("Operating costs", money(F.opex)) + LC.UI.stat("Employee payroll", money(F.sp)) + LC.UI.stat("Executives & offices", money(F.ep)) +
      LC.UI.stat("Net operating income", signed(F.noi), F.noi >= 0 ? "gold" : "neg") + LC.UI.stat("Margin", U.pct(F.margin, 1)) + LC.UI.stat("Growth vs prior 30d", F.growth == null ? "—" : signed(F.growth * 100).replace(/\$/, "") + "%") +
      LC.UI.stat("Last 7 days", signed(F7.noi)) + LC.UI.stat("Cash reserves", money(F.cash)) + LC.UI.stat("Company valuation", money(K().valuation()), "gold") + "</div>" +
      '<p class="muted small">Revenue and costs are read from your holdings\' own daily books plus your acquired companies, so nothing is counted twice. Operating costs include supplies, upkeep and loan payments. The valuation adds goodwill (based on operating income and reputation) to the book value; your net worth only ever counts the book value.</p></div>';
    b += '<div class="cp-2"><div class="panel"><h3 class="section-title">' + ic("trend") + 'Company valuation</h3><div data-val></div></div><div class="panel"><h3 class="section-title">' + ic("chart") + "Where the money goes <small>30 days</small></h3>" + waterfall(F) + "</div></div>";
    const divs = Object.keys(F.divs);
    b += '<div class="panel"><h3 class="section-title">' + ic("building") + "Division performance <small>30 days</small></h3>" + (divs.length ? '<div class="cp-table"><div class="th"><span>Division</span><span>Revenue</span><span>Costs</span><span>Profit</span><span>Margin</span></div>' + divs.map((k) => { const x = F.divs[k], m = x.r ? (x.r - x.e) / x.r : 0; return '<div><span>' + ic(K().DIVISIONS[k].icon) + K().DIVISIONS[k].name + "</span><span>" + money(x.r) + "</span><span>" + money(x.e) + "</span><span>" + signed(x.r - x.e) + '</span><span><i class="cp-mbar"><i style="width:' + U.clamp(m * 100, 0, 100) + '%"></i></i>' + U.pct(m) + "</span></div>"; }).join("") + "</div>" : '<p class="muted">No days recorded yet.</p>') + "</div>";
    b += '<div class="panel"><h3 class="section-title">' + ic("book") + "Monthly reports</h3>" + (c.reports.length ? '<div class="cp-table rep"><div class="th"><span>Month</span><span>Revenue</span><span>Op. costs</span><span>Staff</span><span>Execs & offices</span><span>Net income</span><span>Valuation</span></div>' + c.reports.slice().reverse().map((r) => "<div><span>" + LC.CityTime.MONTHS[r.m % 12] + " · Y" + (Math.floor(r.m / 12) + 1) + "</span><span>" + money(r.rev) + "</span><span>" + money(r.opex) + "</span><span>" + money(r.sp) + "</span><span>" + money(r.ep) + "</span><span>" + signed(r.noi) + "</span><span>" + U.fmtShort(r.val) + "</span></div>").join("") + "</div>" : '<p class="muted">The first report arrives at the end of this city month.</p>') + "</div>";
    el.innerHTML = frame("fin", b);
    const pts = c.hist.slice(-60).map((x) => ({ x: "Day " + x.d, v: x.val }));
    if (pts.length > 1) LC.Chart.line(U.$("[data-val]", el), pts, { height: 160, fmt: (v) => U.fmtShort(v), ariaLabel: "Company valuation" });
    else U.$("[data-val]", el).innerHTML = '<div class="chart-empty">The chart fills in as city days pass</div>';
  }
  function waterfall(F) {
    const max = Math.max(1, F.rev);
    const bar = (label, v, cls) => '<div class="cp-wf ' + cls + '"><span>' + label + '</span><i style="width:' + U.clamp(Math.abs(v) / max * 100, 0.5, 100) + '%"></i><b>' + money(v) + "</b></div>";
    return '<div class="cp-wfall">' + bar("Revenue", F.rev, "in") + bar("Operating costs", F.opex, "out") + bar("Employee payroll", F.sp, "out") + bar("Executives & offices", F.ep, "out") + bar("Net operating income", F.noi, F.noi >= 0 ? "net" : "out") + "</div>";
  }

  /* ---------- Expansion ---------- */
  function grow() {
    const c = S().corp, O = K().OFFICES, A = H().AREAS;
    let b = '<h3 class="section-title">' + ic("building") + "Offices <small>more seats, more reputation, better candidates</small></h3>";
    b += '<div class="cp-offices">' + O.map((o, i) => '<div class="panel cp-office ' + (i === c.tier ? "now" : i < c.tier ? "past" : "") + '">' + building(i, 170) + "<b>" + o.name + "</b><small>" + o.place + "</small><p>" + o.desc + '</p><ul><li>' + o.seats + " executive seat" + (o.seats > 1 ? "s" : "") + "</li><li>" + (o.daily ? money(o.daily) + " a day to run" : "Free") + "</li>" + (o.regions ? "<li>" + o.regions + " regional office" + (o.regions > 1 ? "s" : "") + "</li>" : "") + "</ul>" +
      (i === c.tier ? '<span class="hd-st ok">Current</span>' : i === c.tier + 1 ? '<button type="button" class="btn btn-gold btn-sm" data-act="office">Move in · ' + money(K().upgradeCost(i)) + "</button>" : i < c.tier ? '<span class="hd-st">Outgrown</span>' : '<span class="hd-st">' + ic("lock") + " Later</span>") + "</div>").join("") + "</div>";
    b += '<div class="panel"><h3 class="section-title">' + ic("map") + "Regional offices <small>" + c.regions.length + " of " + K().office().regions + " · " + money(K().REGION_PRICE) + " each, " + money(K().REGION_DAILY) + "/day</small></h3><p class=\"muted small\">A local office lifts sales 3% at your businesses in that area, leases property there faster, and opens deals that need a local presence.</p><div class=\"cp-regions\">" +
      Object.keys(A).map((k) => { const on = c.regions.includes(k), n = S().holdings.assets.filter((a) => a.place === k).length; return '<div class="cp-region ' + (on ? "on" : "") + '"><b>' + A[k].name + "</b><small>" + U.plural(n, "holding") + "</small>" + (on ? '<span class="hd-st ok">Open</span>' : '<button type="button" class="btn btn-ghost btn-sm" data-region="' + k + '">Open</button>') + "</div>"; }).join("") + "</div></div>";
    b += '<h3 class="section-title">' + ic("coins") + "Acquisitions <small>fictional companies with their own staff, income and bonuses</small></h3><div class=\"cp-cos\">" + K().COMPANIES.map(coCard).join("") + "</div>";
    b += '<div class="panel"><h3 class="section-title">' + ic("spark") + "Research &amp; development <small>one project at a time · your CTO speeds it up</small></h3>";
    if (c.rd.cur) { const p = K().RD.find((x) => x.id === c.rd.cur), done = 1 - c.rd.left / p.days; b += '<div class="cp-rdcur"><b>' + p.name + "</b><small>" + p.txt + " · about " + Math.ceil(c.rd.left / (1 + K().bonus().rd)) + ' days left</small><div class="bar"><i style="width:' + done * 100 + '%"></i></div></div>'; }
    b += '<div class="cp-rd">' + K().RD.map((p) => { const done = c.rd.done.includes(p.id), lock = c.tier < p.tier; return '<div class="cp-rdi ' + (done ? "done" : "") + '"><div><b>' + p.name + "</b><small>" + p.txt + " · " + p.days + " days</small></div>" + (done ? '<span class="hd-st ok">Done</span>' : c.rd.cur === p.id ? '<span class="hd-st">Running</span>' : '<button type="button" class="btn btn-ghost btn-sm" data-rd="' + p.id + '"' + (lock || c.rd.cur ? " disabled" : "") + ">" + (lock ? ic("lock") + O[p.tier].name : money(p.cost)) + "</button>") + "</div>"; }).join("") + "</div></div>";
    el.innerHTML = frame("grow", b);
  }
  function coCard(def) {
    const c = S().corp, own = c.cos.find((x) => x.id === def.id), can = K().canAcquire(def);
    const est = own ? K().coEstimate(own) : K().coEstimate({ id: def.id, staff: K().defStaff(def.kind), log: [] });
    return '<div class="panel cp-co ' + (own ? "own" : "") + '"><div class="cp-co-h">' + ic(K().DIVISIONS[def.div].icon) + "<div><b>" + def.name + "</b><small>" + K().DIVISIONS[def.div].name + " division</small></div></div><p>" + def.blurb + '</p><p class="cp-syn">' + ic("spark") + def.syn.txt + '</p><div class="cp-deal"><div><span>' + (own ? "Value" : "Price") + "</span><b>" + money(own ? K().coValue(own) : K().coPrice(def)) + "</b></div><div><span>Est. profit</span><b>" + signed(est.net) + '<small>/day</small></b></div></div>' +
      (own ? '<div class="cp-btns"><a class="btn btn-ghost btn-sm" href="#/corp/staff/' + def.id + '">' + ic("users") + 'Staff</a><button type="button" class="btn btn-ghost btn-sm" data-sellco="' + def.id + '">Sell</button></div>' : can.ok ? '<button type="button" class="btn btn-gold btn-sm" data-acq="' + def.id + '">Acquire</button>' : '<small class="cp-lock">' + ic("lock") + U.esc(can.reason) + "</small>") + "</div>";
  }

  /* ---------- Actions (one delegated handler) ---------- */
  function done(r, okMsg, opts) {
    if (!r || !r.ok) { LC.Audio.play("error"); LC.UI.toast((r && r.reason) || "That didn't work.", { type: "error" }); return false; }
    LC.Audio.play((opts && opts.sound) || "good"); if (okMsg) LC.UI.toast(okMsg, Object.assign({ icon: "check" }, opts || {}));
    return true;
  }
  async function onClick(ev) {
    const t = ev.target.closest("button, [data-hire]"); if (!t || !el.contains(t) || t.disabled) return;
    const d = t.dataset;
    if (d.ev) { const r = K().decide(d.ev, d.ch); if (r.ok) LC.UI.toast(r.msg, { title: "Decision made", icon: "check" }); else done(r); return paint(); }
    if (d.hire) {
      const p = S().corp.pool.find((x) => x.id === d.hire); if (!p) return;
      const ok = await LC.UI.confirm("Hire " + U.esc(K().fullName(p)) + "?", "<p>" + K().ROLES[p.role].name + " for <b>" + money(p.salary) + " a day</b>, plus a <b>" + money(p.sign) + "</b> signing bonus now.</p><p class=\"muted\">Estimated impact today: " + signed(K().impactOf(p).gain) + " a day.</p>", "Hire");
      if (!ok) return;
      if (done(K().hire(p.id), K().fullName(p) + " joins as " + K().ROLES[p.role].short + ".", { sound: "cash", type: "gold" })) { LC.UI.burst && LC.UI.burst(el, 30); LC.Nav.go("corp/x/" + p.id); }
      return;
    }
    if (d.raise) { done(K().giveRaise(el.dataset.exec, +d.raise / 100), "Raise given."); return paint(); }
    if (d.bonus) { done(K().giveBonus(el.dataset.exec, +d.bonus), "Bonus paid.", { sound: "cash" }); return paint(); }
    if (d.staff) { const st = (S().corp.staff[el.dataset.uid] || (S().corp.cos.find((x) => x.id === el.dataset.uid) || {}).staff); done(K().setStaff(el.dataset.uid, d.staff, (st.r[d.staff] || 0) + +d.d)); return paint(); }
    if (d.wage) { done(K().setWage(el.dataset.uid, +d.wage)); return paint(); }
    if (d.sched) { done(H().setSched(el.dataset.uid, d.sched)); return paint(); }
    if (d.region) { if (done(K().openRegion(d.region), "Regional office opened.", { sound: "cash" })) paint(); return; }
    if (d.rd) { if (done(K().startRD(d.rd), "Research started.")) paint(); return; }
    if (d.acq) {
      const def = K().comp(d.acq);
      if (!(await LC.UI.confirm("Acquire " + def.name + "?", "<p>Price <b>" + money(K().coPrice(def)) + "</b>. It joins your " + K().DIVISIONS[def.div].name + " division with its own staff. Profits go to the corporate account.</p><p>" + def.syn.txt + ".</p>", "Acquire"))) return;
      const r = K().acquire(d.acq); if (!done(r)) return;
      paint(); return;
    }
    if (d.sellco) {
      const co = S().corp.cos.find((x) => x.id === d.sellco), v = Math.round(K().coValue(co) * 0.95);
      if (!(await LC.UI.confirm("Sell " + K().comp(co.id).name + "?", "<p>You'd receive about <b>" + money(v) + "</b>. Its bonus ends.</p>", "Sell", true))) return;
      done(K().sellCompany(co.id), "Sold.", { sound: "cash" }); return paint();
    }
    switch (d.act) {
      case "collect": { const n = K().collect(); if (n) { LC.Audio.play("cash"); LC.UI.toast("Moved " + money(n) + " to your wallet.", { title: "Corporate account", icon: "coins", type: "gold" }); } return paint(); }
      case "headhunt": { if (done(K().headhunt(), "Fresh candidates for every role.")) paint(); return; }
      case "office": {
        const nx = S().corp.tier + 1, o = K().OFFICES[nx];
        if (!(await LC.UI.confirm("Move into the " + o.name + "?", "<p>" + o.desc + "</p><p>Cost <b>" + money(K().upgradeCost(nx)) + "</b> (you keep 80% of the office's value in your net worth). Running costs <b>" + money(o.daily) + " a day</b>.</p>", "Move in"))) return;
        if (done(K().upgradeOffice(), "Welcome to the " + o.name + ".", { sound: "levelup", type: "gold" })) { LC.UI.burst && LC.UI.burst(el, 50); paint(); }
        return;
      }
      case "train": { done(K().train(el.dataset.exec), "Training complete."); return paint(); }
      case "review": return reviewModal(el.dataset.exec);
      case "fire": {
        const e = K().findExec(el.dataset.exec);
        if (!(await LC.UI.confirm("Let " + U.esc(K().fullName(e)) + " go?", "<p>Severance: <b>" + money(K().severance(e)) + "</b>. Other executives lose a little morale and the seat becomes vacant.</p>", "Let go", true))) return;
        if (done(K().fire(e.id), K().fullName(e) + " has left.")) LC.Nav.go("corp/team");
        return;
      }
      case "strain": { done(K().trainStaff(el.dataset.uid), "Staff trained."); return paint(); }
      case "spromote": { done(K().promoteStaff(el.dataset.uid), "Promoted from within."); return paint(); }
    }
  }
  async function reviewModal(id) {
    const e = K().findExec(id), st = K().stars(e);
    const choice = await LC.UI.modal({
      title: "Review: " + U.esc(K().fullName(e)),
      html: '<div class="cp-review">' + avatar(e, 72) + "<div><p>" + starRow(st) + "</p><p>Average performance " + Math.round(e.perf.reduce((s, v) => s + v, 0) / Math.max(1, e.perf.length)) + " over the last " + e.perf.length + " days. Morale " + Math.round(e.mor) + "%.</p></div></div>",
      actions: [{ label: "Keep as is", cls: "btn-ghost", value: "keep" }, { label: "Warning (push harder)", cls: "btn-ghost", value: "warn" }].concat(st >= 4 && e.title < 2 ? [{ label: "Promote (+12% pay)", cls: "btn-gold", value: "promote" }] : []),
    });
    if (!choice) return;
    done(K().review(id, choice), choice === "promote" ? K().fullName(e) + " is now " + K().roleTitle(e) + "." : "Review recorded.");
    paint();
  }

  /* ---------- Routing ---------- */
  function paint() {
    if (!el) return;
    const y = root.scrollY;
    delete el.dataset.exec; delete el.dataset.uid;
    if (!K().founded()) founding();
    else {
      const [p0, p1] = params;
      if (p0 === "team") orgChart();
      else if (p0 === "hire") recruit(p1);
      else if (p0 === "x") profile(p1);
      else if (p0 === "staff") (p1 ? staffDetail(p1) : staffList());
      else if (p0 === "fin") finance();
      else if (p0 === "grow") grow();
      else overview();
    }
    if (paint.keep) root.scrollTo(0, y);
    paint.keep = false;
  }
  function render(host) { el = host; el.addEventListener("click", onClick); }
  function show(host, p) { el = host; params = p || []; paint(); }
  function visible() { return el && el.isConnected && el.offsetParent && location.hash.indexOf("#/corp") === 0; }

  LC.Nav.register("corp", {
    render, onShow: show,
    title: (p) => (!K().founded() ? "Headquarters" : p && p[0] === "x" && K().findExec(p[1]) ? K().fullName(K().findExec(p[1])) : S().corp.name || "Headquarters"),
  });
  // refresh the open page after a city day or a change made elsewhere; keep the scroll position
  ["corp:day", "corp:changed", "holdings:changed"].forEach((evt) => LC.bus.on(evt, () => { if (visible() && !document.querySelector(".modal-wrap")) { paint.keep = true; paint(); } }));
  LC.bus.on("corp:milestone", (m) => {
    LC.Audio.play("levelup");
    LC.UI.toast((m.kind === "merge" ? "Merger complete: " : "Acquisition complete: ") + m.name + " (" + money(m.price) + ").", { title: "Milestone", icon: "crown", type: "gold", ms: 6000 });
    if (LC.UI.burst) LC.UI.burst(document.body, 80);
  });
  LC.CorpUI = { avatar, building };
})(typeof window !== "undefined" ? window : globalThis);
