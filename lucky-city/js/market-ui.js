/* Lucky City · market-ui.js
   LCX screens: market overview, company pages, portfolio, and the trade ticket
   (also used by Learn to Trade's practice account). Dark trading-terminal look. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;
  const M = () => LC.Market;
  const S = () => LC.state;
  const ic = (n) => LC.UI.icon(n);

  /* ---------- Logos (original marks, drawn here) ---------- */
  const MARKS = {
    NKLC: '<path d="M9 28V12l11 12V12M24 12l7 8-7 8" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
    APLC: '<path d="M20 8l10 6v12l-10 6-10-6V14z" fill="none" stroke="#fff" stroke-width="2.8" stroke-linejoin="round"/><circle cx="20" cy="20" r="3.4" fill="#fff"/>',
    AZLC: '<rect x="9" y="18" width="10" height="10" rx="1.5" fill="#fff"/><rect x="21" y="18" width="10" height="10" rx="1.5" fill="#fff" opacity=".8"/><rect x="15" y="8" width="10" height="9" rx="1.5" fill="#fff" opacity=".6"/>',
    VTLC: '<path d="M22 7L11 22h8l-2 11 12-16h-8z" fill="#fff"/>',
    MBLC: '<path d="M30 20a10 10 0 1 1-6-9.2 4 4 0 0 0 5 5.2 9.9 9.9 0 0 1 1 4z" fill="#fff"/><path d="M12 21h14" stroke="#e0a21a" stroke-width="2.4" stroke-linecap="round"/>',
    CNLC: '<circle cx="20" cy="20" r="11" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M20 12l2.2 5 5.3.4-4 3.4 1.3 5.2L20 23.2 15.2 26l1.3-5.2-4-3.4 5.3-.4z" fill="#fff"/>',
    STLC: '<path d="M15 12l13 8-13 8z" fill="#fff"/><path d="M8 28c3-2 5-2 8 0s5 2 8 0 5-2 8 0" fill="none" stroke="#fff" stroke-width="2" opacity=".7"/>',
    GCLC: '<rect x="8" y="14" width="24" height="13" rx="6.5" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M14 17.5v6M11 20.5h6" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="25" cy="19" r="1.6" fill="#fff"/><circle cx="28" cy="22" r="1.6" fill="#fff"/>',
    SKLC: '<ellipse cx="20" cy="20" rx="13" ry="5.5" fill="none" stroke="#fff" stroke-width="2.2" transform="rotate(-25 20 20)"/><circle cx="20" cy="20" r="5" fill="#fff"/><circle cx="31" cy="14" r="2" fill="#fff"/>',
    GVLC: '<path d="M20 31V17" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M20 19c-6 0-9-4-9-9 5 0 9 3 9 9zM20 22c5 0 9-3 9-8-5 0-9 3-9 8z" fill="#fff"/>',
  };
  function logo(id, size) {
    const d = M().def(id); size = size || 36;
    return '<svg class="lcx-logo" width="' + size + '" height="' + size + '" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="10" fill="' + d.color + '"/><rect width="40" height="40" rx="10" fill="url(#lcxShade)"/>' + (MARKS[id] || "") + "</svg>";
  }
  const SHADE = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="lcxShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs></svg>';

  const pctTxt = (p) => (p >= 0 ? "+" : "") + (p * 100).toFixed(2) + "%";
  const cls = (v) => (v > 0.00001 ? "up" : v < -0.00001 ? "down" : "flat");
  const capTxt = (n) => (n >= 1e12 ? "$" + (n / 1e12).toFixed(2) + "T" : n >= 1e9 ? "$" + (n / 1e9).toFixed(1) + "B" : "$" + (n / 1e6).toFixed(0) + "M");
  const shTxt = (n) => (Math.abs(n - Math.round(n)) < 1e-6 ? U.num(n) : n.toFixed(4).replace(/0+$/, ""));
  const fmtPx = (v) => U.fmtCents(v);

  /* ---------- Shared terminal header ---------- */
  function termHead(sub) {
    const r = M().regime(), mk = M().m().mkt;
    return '<div class="lcx-head"><div class="lcx-brand"><span class="lcx-mark">LCX</span><div><b>Lucky City Stock Exchange</b><small>' + (sub || "Fictional companies · simulated prices · not real market data") + "</small></div></div>" +
      '<div class="lcx-status"><span class="lcx-pill mood-' + M().m().mkt.regime + '" title="' + U.esc(r.desc) + '">' + ic("chart") + r.name + '</span><span class="lcx-pill">Rate ' + mk.rate.toFixed(2) + '%</span><span class="lcx-clock" data-clock>' + LC.Clock.label() + '</span><span class="lcx-next" title="Prices update every city hour"><i data-next></i></span></div></div>';
  }
  function tape() {
    const items = M().quotes().map((q) => '<a href="#/lcx/co/' + q.id + '" class="tp ' + cls(q.chg) + '"><b>' + q.id + "</b>" + fmtPx(q.p) + "<em>" + pctTxt(q.pct) + "</em></a>").join("");
    return '<div class="lcx-tape" aria-label="Ticker tape"><div class="tp-track">' + items + items + "</div></div>";
  }

  /* ---------- Trade ticket ---------- */
  /** opts: { kind: "real"|"practice", id, onDone } */
  function tradePanel(host, opts) {
    const kind = opts.kind || "real";
    let side = "buy", type = "market", unit = "dollars";
    host.classList.add("lcx-ticket");
    host.innerHTML =
      '<div class="tk-tabs"><button type="button" data-side="buy" class="on">Buy</button><button type="button" data-side="sell">Sell</button></div>' +
      '<div class="tk-body">' +
      '<div class="tk-row"><span class="tk-lab">Order type</span><div class="seg small" data-type><button type="button" data-v="market" class="on">Market</button><button type="button" data-v="limit">Limit</button></div></div>' +
      '<div class="tk-row" data-unitrow><span class="tk-lab">Buy in</span><div class="seg small" data-unit><button type="button" data-v="dollars" class="on">Dollars</button><button type="button" data-v="shares">Shares</button></div></div>' +
      '<label class="tk-field"><span data-amtlab>Amount ($)</span><input type="number" inputmode="decimal" min="0" step="any" data-amt placeholder="0"></label>' +
      '<label class="tk-field" data-limitrow hidden><span>Limit price ($)</span><input type="number" inputmode="decimal" min="0" step="0.01" data-limit></label>' +
      '<div class="tk-quick" data-quick></div>' +
      '<dl class="tk-break" data-break></dl>' +
      '<p class="tk-err" data-err role="alert"></p>' +
      '<button type="button" class="btn btn-gold tk-go" data-go>Review order</button>' +
      '<p class="tk-note" data-note></p></div>';
    const $ = (s) => U.$(s, host);
    const amt = $("[data-amt]"), lim = $("[data-limit]"), err = $("[data-err]");

    function cashNow() { return kind === "real" ? S().wallet.balance : M().account("practice").cash; }
    function state() {
      const q = M().quote(opts.id), a = parseFloat(amt.value), l = parseFloat(lim.value);
      const avail = M().available(kind, opts.id);
      return { q, a: isFinite(a) ? a : 0, l: isFinite(l) ? l : 0, avail, cash: cashNow() };
    }
    function preview() {
      const st = state(), E = M().engine;
      if (type === "limit") {
        const sh = E.floor4(st.a), l = st.l;
        if (!(sh > 0) || !(l > 0)) return { st, ok: false };
        if (side === "buy") { const res = Math.ceil(sh * l - 1e-9); return { st, ok: res <= st.cash, sh, cost: res, why: res > st.cash ? "Not enough cash to reserve " + U.fmt(res) + "." : "" }; }
        return { st, ok: sh <= st.avail + 1e-9, sh, proceeds: Math.round(sh * l), why: sh > st.avail + 1e-9 ? (st.avail > 0 ? "You have " + shTxt(st.avail) + " shares free to sell." : "You don't own any shares to sell.") : "" };
      }
      if (side === "buy") {
        const pv = E.previewBuy(st.q.p, unit, st.a);
        if (!pv) return { st, ok: false };
        return Object.assign({ st, ok: pv.cost <= st.cash, why: pv.cost > st.cash ? "Not enough cash: you have " + U.fmt(st.cash) + "." : "" }, pv);
      }
      const pv = E.previewSell(st.q.p, st.a);
      if (!pv) return { st, ok: false };
      const pos = M().account(kind).pos[opts.id];
      const basis = pos && pos.sh ? (pos.cost * pv.sh) / pos.sh : 0;
      return Object.assign({ st, ok: pv.sh <= st.avail + 1e-9, pl: pv.proceeds - basis, why: pv.sh > st.avail + 1e-9 ? (st.avail > 0 ? "You can sell at most " + shTxt(st.avail) + " shares." : "You don't own any " + opts.id + " shares.") : "" }, pv);
    }
    function paint() {
      U.$$("[data-side]", host).forEach((b) => b.classList.toggle("on", b.dataset.side === side));
      host.dataset.side = side;
      U.$$("[data-type] button", host).forEach((b) => b.classList.toggle("on", b.dataset.v === type));
      U.$$("[data-unit] button", host).forEach((b) => b.classList.toggle("on", b.dataset.v === unit));
      $("[data-unitrow]").hidden = !(side === "buy" && type === "market");
      $("[data-limitrow]").hidden = type !== "limit";
      const byDollars = side === "buy" && type === "market" && unit === "dollars";
      $("[data-amtlab]").textContent = byDollars ? "Amount ($)" : "Shares";
      amt.step = byDollars ? "1" : "any";
      const st = state();
      const q = $("[data-quick]");
      if (side === "buy") q.innerHTML = byDollars ? [100, 500, 1000].map((v) => '<button type="button" data-q="' + v + '">$' + U.num(v) + "</button>").join("") + '<button type="button" data-q="max">Max</button>' : [1, 5, 10].map((v) => '<button type="button" data-q="' + v + '">' + v + "</button>").join("");
      else q.innerHTML = st.avail > 0 ? '<button type="button" data-q="0.25">25%</button><button type="button" data-q="0.5">50%</button><button type="button" data-q="1">All ' + shTxt(st.avail) + "</button>" : "";
      refresh();
    }
    function refresh() {
      const pv = preview(), st = pv.st;
      const rows = [["Price now", fmtPx(st.q.p)]];
      if (type === "limit") rows.push(["Limit", st.l ? fmtPx(st.l) : "–"]);
      if (side === "buy") {
        rows.push(["Shares", pv.sh ? shTxt(pv.sh) : "–"]);
        rows.push([type === "limit" ? "Cash reserved" : "Total cost", pv.cost ? U.fmt(pv.cost) : "–"]);
        rows.push(["Cash after", pv.cost ? U.fmt(st.cash - pv.cost) : U.fmt(st.cash)]);
      } else {
        rows.push(["You own", shTxt(st.avail) + " free"]);
        rows.push([type === "limit" ? "Proceeds at limit" : "Proceeds", pv.proceeds ? U.fmt(pv.proceeds) : "–"]);
        if (type === "market" && pv.sh) rows.push(["Profit / loss", '<span class="' + cls(pv.pl) + '">' + U.fmtSigned(Math.round(pv.pl)) + "</span>"]);
      }
      $("[data-break]").innerHTML = rows.map((r) => "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>").join("");
      err.textContent = pv.why || "";
      const go = $("[data-go]");
      go.disabled = !pv.ok;
      go.textContent = (type === "limit" ? "Place limit " : "Review ") + side;
      $("[data-note]").textContent = type === "limit"
        ? (side === "buy" ? "Buys automatically if the price falls to your limit or lower. The cash is set aside until it fills or you cancel." : "Sells automatically if the price rises to your limit or higher. Those shares are set aside until then.")
        : side === "buy" ? (unit === "dollars" ? "Fractional shares: you get exactly as much of a share as your dollars buy." : "Cost is rounded up to whole dollars.") : "Sells at the current price. Proceeds are rounded to whole dollars.";
      if (kind === "practice") $("[data-note]").textContent += " Practice money only.";
    }

    host.addEventListener("click", async (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.side) { side = b.dataset.side; amt.value = ""; LC.Audio.play("click"); return paint(); }
      if (b.closest("[data-type]") && b.dataset.v) { type = b.dataset.v; if (type === "limit") lim.value = state().q.p.toFixed(2); LC.Audio.play("click"); return paint(); }
      if (b.closest("[data-unit]") && b.dataset.v) { unit = b.dataset.v; amt.value = ""; LC.Audio.play("click"); return paint(); }
      if (b.dataset.q) {
        const st = state();
        if (side === "buy") amt.value = b.dataset.q === "max" ? Math.floor(st.cash) : b.dataset.q;
        else amt.value = M().engine.floor4(st.avail * Number(b.dataset.q));
        return refresh();
      }
      if (b.dataset.go !== undefined) submit();
    });
    amt.addEventListener("input", refresh);
    lim.addEventListener("input", refresh);
    amt.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });

    async function submit() {
      const pv = preview();
      if (!pv.ok) { LC.Audio.play("error"); return; }
      const d = M().def(opts.id);
      const lines = [];
      if (type === "limit") lines.push(["Order", (side === "buy" ? "Buy " : "Sell ") + shTxt(pv.sh) + " " + d.id + " at " + fmtPx(pv.st.l) + " or " + (side === "buy" ? "better (lower)" : "better (higher)")]);
      else lines.push(["Order", (side === "buy" ? "Buy " : "Sell ") + shTxt(pv.sh) + " shares of " + d.name + " at about " + fmtPx(pv.st.q.p)]);
      if (side === "buy") lines.push([type === "limit" ? "Cash set aside now" : "Total cost", U.fmt(pv.cost)], ["Cash after", U.fmt(pv.st.cash - pv.cost)]);
      else { lines.push(["Proceeds", U.fmt(pv.proceeds)]); if (pv.pl != null && type === "market") lines.push(["Realized profit / loss", U.fmtSigned(Math.round(pv.pl))]); }
      const html = '<div class="tk-confirm">' + logo(d.id, 44) + "<dl>" + lines.map((l) => "<dt>" + l[0] + "</dt><dd>" + l[1] + "</dd>").join("") + "</dl></div>" +
        '<p class="muted small">' + (kind === "practice" ? "Practice account: no real wallet money moves." : "Uses your Lucky City wallet. Prices are simulated and keep moving; stocks can lose value.") + "</p>";
      const ok = await LC.UI.confirm("Confirm " + (type === "limit" ? "limit order" : side), html, type === "limit" ? "Place order" : side === "buy" ? "Buy now" : "Sell now");
      if (!ok) return;
      let r;
      if (type === "limit") r = M().placeLimit(kind, opts.id, side, pv.sh, pv.st.l);
      else if (side === "buy") r = M().buy(kind, opts.id, unit, unit === "dollars" ? pv.cost : pv.sh);
      else r = M().sell(kind, opts.id, pv.sh);
      if (!r.ok) { LC.Audio.play("error"); err.textContent = r.reason; return; }
      LC.Audio.play(side === "buy" ? "chip" : "cash");
      if (type === "limit") LC.UI.toast("Limit order placed for " + shTxt(pv.sh) + " " + d.id + ".", { title: "Order open", icon: "clock" });
      else if (side === "buy") LC.UI.toast("Bought " + shTxt(r.sh) + " " + d.id + " for " + U.fmt(r.cost) + ".", { title: kind === "practice" ? "Practice trade" : "Order filled", icon: "check" });
      else LC.UI.toast("Sold " + shTxt(r.sh) + " " + d.id + " for " + U.fmt(r.proceeds) + " (" + U.fmtSigned(r.pl) + ").", { title: kind === "practice" ? "Practice trade" : "Order filled", icon: "check", type: r.pl > 0 ? "gold" : "" });
      amt.value = "";
      paint();
      if (opts.onDone) opts.onDone(r);
    }
    paint();
    return { refresh: paint, setSide(s) { side = s; paint(); } };
  }

  /* ---------- Overview ---------- */
  let el = null, view = "", params = [], live = {}, filter = "all", query = "", indexRange = "3M", coRange = "1M", histFilter = "all";

  function render(host) { el = host; }
  function show(host, p) {
    el = host; params = p || [];
    if (live.chart) live.chart.destroy();
    live = {};
    if (params[0] === "co" && M().def(params[1])) return company(params[1]);
    if (params[0] === "portfolio") return portfolio();
    overview();
  }

  function accountStrip() {
    const s = M().summary("real");
    return '<div class="lcx-acct">' +
      LC.UI.stat("Cash available", U.fmt(S().wallet.balance), "gold") +
      LC.UI.stat("Portfolio value", U.fmtCents(s.value)) +
      LC.UI.stat("Today", '<span class="' + cls(s.dayChg) + '">' + (s.dayChg >= 0 ? "+" : "−") + U.fmtCents(Math.abs(s.dayChg)) + "</span>") +
      LC.UI.stat("Unrealized P/L", '<span class="' + cls(s.unrealized) + '">' + (s.unrealized >= 0 ? "+" : "−") + U.fmtCents(Math.abs(s.unrealized)) + "</span>") +
      LC.UI.stat("Realized P/L", '<span class="' + cls(s.realized) + '">' + U.fmtSigned(s.realized) + "</span>") +
      '<a class="btn btn-ghost lcx-pbtn" href="#/lcx/portfolio">' + ic("chart") + "Portfolio</a></div>";
  }

  function overview() {
    view = "overview";
    const idx = M().index();
    el.innerHTML = SHADE + '<div class="page lcx">' + termHead() + tape() +
      '<div class="lcx-grid"><div class="lcx-main">' +
      '<div class="panel lcx-index"><div class="li-top"><div><span class="eyebrow">LCX 10 index</span><b class="li-val" data-idx>' + idx.v.toFixed(2) + '</b><em data-idxchg class="' + cls(idx.chg) + '">' + (idx.chg >= 0 ? "+" : "") + idx.chg.toFixed(2) + " (" + pctTxt(idx.pct) + ') today</em></div>' +
      '<div class="seg small" data-irange>' + ["1M", "3M", "1Y", "ALL"].map((r) => '<button type="button" data-v="' + r + '" class="' + (r === indexRange ? "on" : "") + '">' + r + "</button>").join("") + "</div></div><div data-ichart></div>" +
      '<p class="li-note">All ten LCX companies, weighted by size. Up a lot in a bull market, down in a bear market.</p></div>' +
      accountStripWrap() +
      '<div class="panel lcx-list"><div class="ll-top"><div class="lcx-search">' + ic("target") + '<input type="search" placeholder="Search company, ticker or industry" aria-label="Search companies" data-q value="' + U.esc(query) + '"></div>' +
      '<div class="seg small" data-filter>' + [["all", "All"], ["watch", "Watchlist"], ["up", "Gainers"], ["down", "Losers"], ["owned", "Owned"]].map((f) => '<button type="button" data-v="' + f[0] + '" class="' + (filter === f[0] ? "on" : "") + '">' + f[1] + "</button>").join("") + "</div></div>" +
      '<div class="lcx-table" role="table" aria-label="Companies"><div class="lt-head" role="row"><span>Company</span><span>Today</span><span class="r">Price</span><span class="r">Change</span><span class="r hide-s">Market cap</span><span></span></div><div data-rows></div></div></div>' +
      '</div><aside class="lcx-side">' +
      '<a class="panel lcx-learn" href="#/learn">' + ic("star") + '<div><b>New to stocks?</b><span>Learn to Trade: 16 short lessons and a practice account with pretend money.</span></div></a>' +
      '<div class="panel"><div class="section-head"><h3 class="section-title">' + ic("info") + 'Market news</h3></div><div data-news></div></div>' +
      '<div class="panel"><div class="section-head"><h3 class="section-title">' + ic("clock") + 'Upcoming earnings</h3></div><div data-earn></div></div>' +
      "</aside></div></div>";
    live.chart = LC.Chart.line(U.$("[data-ichart]", el), M().indexSeries(indexRange), { height: 200, fmt: (v) => v.toFixed(0), ariaLabel: "LCX 10 index" });
    U.$("[data-irange]", el).addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; indexRange = b.dataset.v; U.$$("[data-irange] button", el).forEach((x) => x.classList.toggle("on", x === b)); live.chart.update(M().indexSeries(indexRange)); });
    U.$("[data-q]", el).addEventListener("input", (e) => { query = e.target.value; rows(); });
    U.$("[data-filter]", el).addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; filter = b.dataset.v; U.$$("[data-filter] button", el).forEach((x) => x.classList.toggle("on", x === b)); rows(); });
    U.$("[data-rows]", el).addEventListener("click", (e) => {
      const st = e.target.closest("[data-star]");
      if (st) { e.preventDefault(); const on = M().toggleWatch(st.dataset.star); LC.Audio.play("click"); LC.UI.toast(on ? st.dataset.star + " added to your watchlist." : st.dataset.star + " removed from your watchlist.", { icon: "star" }); rows(); }
    });
    rows(); newsList(); earnList();
  }
  function accountStripWrap() { return '<div class="panel lcx-acctwrap" data-acct>' + accountStrip() + "</div>"; }

  function rows() {
    const host = U.$("[data-rows]", el); if (!host) return;
    const q = query.trim().toLowerCase(), pos = M().account("real").pos;
    let list = M().quotes().filter((x) => !q || (x.d.name + " " + x.id + " " + x.d.industry + " " + x.sector).toLowerCase().includes(q));
    if (filter === "watch") list = list.filter((x) => M().watching(x.id));
    if (filter === "owned") list = list.filter((x) => pos[x.id]);
    if (filter === "up") list = list.filter((x) => x.pct > 0).sort((a, b) => b.pct - a.pct);
    if (filter === "down") list = list.filter((x) => x.pct < 0).sort((a, b) => a.pct - b.pct);
    host.innerHTML = list.length ? list.map((x) => {
      const c = M().m().co[x.id];
      return '<a role="row" class="lt-row ' + cls(x.chg) + '" href="#/lcx/co/' + x.id + '">' +
        '<span class="lt-co">' + logo(x.id, 34) + "<span><b>" + U.esc(x.d.name) + "</b><small>" + x.id + " · " + U.esc(x.d.industry) + (pos[x.id] ? ' · <em class="own">owned</em>' : "") + "</small></span></span>" +
        '<span class="lt-spark">' + LC.Chart.sparkline(c.intra.slice(-LC.CONFIG.city.stepsPerDay), 90, 28) + "</span>" +
        '<span class="r mono">' + fmtPx(x.p) + '</span><span class="r"><em class="chg ' + cls(x.chg) + '">' + pctTxt(x.pct) + "</em></span>" +
        '<span class="r mono hide-s">' + capTxt(x.cap) + "</span>" +
        '<button type="button" class="lt-star' + (M().watching(x.id) ? " on" : "") + '" data-star="' + x.id + '" aria-label="' + (M().watching(x.id) ? "Remove from" : "Add to") + ' watchlist" aria-pressed="' + M().watching(x.id) + '">' + ic("star") + "</button></a>";
    }).join("") : '<div class="empty small"><b>' + (filter === "watch" ? "Your watchlist is empty" : filter === "owned" ? "You don't own any stocks yet" : "No matches") + "</b><span>" + (filter === "watch" ? "Tap the star next to a company to follow it." : filter === "owned" ? "Open a company and use the trade ticket to buy." : "Try another search.") + "</span></div>";
  }
  function newsItem(n) {
    const tag = n.id ? '<a href="#/lcx/co/' + n.id + '" class="nw-tag">' + n.id + "</a>" : n.sector ? '<span class="nw-tag">' + M().SECTORS[n.sector] + "</span>" : '<span class="nw-tag macro">Economy</span>';
    return '<li class="nw ' + (n.tone > 0 ? "good" : n.tone < 0 ? "bad" : "") + '"><div class="nw-top">' + tag + "<small>Day " + n.day + "</small></div><b>" + U.esc(n.title) + "</b><p>" + U.esc(n.body) + "</p></li>";
  }
  function newsList(id) {
    const host = U.$("[data-news]", el); if (!host) return;
    const items = M().news(id).slice(0, id ? 8 : 10);
    host.innerHTML = items.length ? '<ul class="nw-list">' + items.map(newsItem).join("") + "</ul>" : '<div class="empty small"><b>No news yet</b><span>Headlines arrive as city days pass (about every few minutes).</span></div>';
  }
  function earnList() {
    const host = U.$("[data-earn]", el); if (!host) return;
    const m = M().m(), day = LC.Clock.day();
    const up = LC.CONFIG.lcx.companies.map((d) => ({ d, at: m.co[d.id].nextReport })).sort((a, b) => a.at - b.at).slice(0, 5);
    host.innerHTML = '<ul class="earn-list">' + up.map((u) => '<li><a href="#/lcx/co/' + u.d.id + '">' + logo(u.d.id, 26) + "<b>" + U.esc(u.d.name) + '</b></a><span>' + (u.at <= day ? "today" : "in " + U.plural(u.at - day, "day")) + "</span></li>").join("") + "</ul>";
  }

  /* ---------- Company page ---------- */
  function company(id) {
    view = "company";
    const q = M().quote(id), d = q.d, c = M().m().co[id];
    el.innerHTML = SHADE + '<div class="page lcx">' + termHead() +
      '<a class="btn btn-ghost btn-sm lcx-back" href="#/lcx">' + ic("undo") + "All companies</a>" +
      '<div class="panel lcx-cohead"><div class="ch-id">' + logo(id, 58) + '<div><h2>' + U.esc(d.name) + '</h2><span class="ch-sub"><b>LCX:' + id + "</b> · " + U.esc(d.industry) + "</span></div></div>" +
      '<div class="ch-px"><b data-px>' + fmtPx(q.p) + '</b><em data-chg class="' + cls(q.chg) + '">' + (q.chg >= 0 ? "+" : "−") + U.fmtCents(Math.abs(q.chg)) + " (" + pctTxt(q.pct) + ") today</em></div>" +
      '<button type="button" class="btn btn-ghost lt-star big' + (M().watching(id) ? " on" : "") + '" data-star aria-pressed="' + M().watching(id) + '">' + ic("star") + "<span>" + (M().watching(id) ? "Watching" : "Watch") + "</span></button></div>" +
      '<div class="lcx-cogrid"><div class="lcx-main">' +
      '<div class="panel lcx-chartpanel"><div class="seg small" data-range>' + ["1D", "1W", "1M", "3M", "1Y", "ALL"].map((r) => '<button type="button" data-v="' + r + '" class="' + (r === coRange ? "on" : "") + '">' + r + "</button>").join("") + '</div><div data-chart></div></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("info") + 'Key numbers</h3><div class="stat-grid lcx-keys" data-keys></div></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("briefcase") + 'About ' + U.esc(d.name) + '</h3><p class="lcx-about">' + U.esc(d.desc) + '</p><p class="muted small">A fictional company on a simulated exchange. Any resemblance to real businesses is not intended.</p></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("history") + 'Earnings reports</h3><div data-reports></div></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("info") + 'News</h3><div data-news></div></div>' +
      '</div><aside class="lcx-side"><div class="panel" data-pos></div><div class="panel" data-ticket></div></aside></div></div>';
    const chartOpts = () => { const p = M().account("real").pos[id]; return { height: 260, ariaLabel: d.name + " price", ref: p && p.sh ? { v: p.cost / p.sh, label: "Your average " + fmtPx(p.cost / p.sh) } : null }; };
    live.chart = LC.Chart.line(U.$("[data-chart]", el), M().series(id, coRange), chartOpts());
    live.chartOpts = chartOpts;
    U.$("[data-range]", el).addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; coRange = b.dataset.v; U.$$("[data-range] button", el).forEach((x) => x.classList.toggle("on", x === b)); live.chart.update(M().series(id, coRange), chartOpts()); });
    U.$("[data-star]", el).addEventListener("click", (e) => { const on = M().toggleWatch(id); const b = e.currentTarget; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); U.$("span", b).textContent = on ? "Watching" : "Watch"; LC.Audio.play("click"); });
    live.ticket = tradePanel(U.$("[data-ticket]", el), { kind: "real", id, onDone: () => { posCard(id); keys(id); live.chart.update(M().series(id, coRange), chartOpts()); } });
    live.id = id;
    keys(id); posCard(id); reports(id); newsList(id);
    void c;
  }
  function keys(id) {
    const q = M().quote(id), c = M().m().co[id], day = LC.Clock.day();
    const host = U.$("[data-keys]", el); if (!host) return;
    host.innerHTML =
      LC.UI.stat("Market cap", capTxt(q.cap)) +
      LC.UI.stat("P/E ratio", q.pe ? q.pe.toFixed(1) : "–") +
      LC.UI.stat("Earnings / share", U.fmtCents(c.eps) + " <small>last report</small>") +
      LC.UI.stat("52-week range", fmtPx(q.lo52) + " – " + fmtPx(q.hi52)) +
      LC.UI.stat("Dividend yield", q.yield ? (q.yield * 100).toFixed(1) + "% a year" : "None") +
      LC.UI.stat("Volatility", '<span class="vr vr-' + q.vol.toLowerCase().replace(" ", "") + '">' + q.vol + "</span>") +
      LC.UI.stat("Financial health", q.health + " · " + q.healthName) +
      LC.UI.stat("Next report", c.nextReport <= day ? "Today" : "In " + U.plural(c.nextReport - day, "day"));
  }
  function posCard(id) {
    const host = U.$("[data-pos]", el); if (!host) return;
    const a = M().account("real"), p = a.pos[id], q = M().quote(id);
    const orders = a.orders.filter((o) => o.id === id);
    if (!p) host.innerHTML = '<h3 class="section-title">' + ic("briefcase") + 'Your position</h3><p class="muted">You don\'t own ' + id + " yet. Cash available: <b>" + U.fmt(S().wallet.balance) + "</b>.</p>";
    else {
      const v = p.sh * q.p, pl = v - p.cost;
      host.innerHTML = '<h3 class="section-title">' + ic("briefcase") + 'Your position</h3><div class="pos-grid">' +
        LC.UI.stat("Shares", shTxt(p.sh)) + LC.UI.stat("Average price", fmtPx(p.cost / p.sh)) + LC.UI.stat("Position value", U.fmtCents(v)) +
        LC.UI.stat("Unrealized P/L", '<span class="' + cls(pl) + '">' + (pl >= 0 ? "+" : "−") + U.fmtCents(Math.abs(pl)) + " (" + pctTxt(p.cost ? pl / p.cost : 0) + ")</span>") + "</div>";
    }
    if (orders.length) host.innerHTML += '<div class="pos-orders"><b>Open orders</b>' + orders.map((o) => '<div class="po"><span>' + (o.side === "buy" ? "Buy " : "Sell ") + shTxt(o.sh) + " at " + fmtPx(o.limit) + '</span><button type="button" class="btn btn-ghost btn-sm" data-cancel="' + o.oid + '">Cancel</button></div>').join("") + "</div>";
    U.$$("[data-cancel]", host).forEach((b) => b.addEventListener("click", () => { M().cancelOrder("real", b.dataset.cancel); LC.UI.toast("Order cancelled.", { icon: "close" }); posCard(id); if (live.ticket) live.ticket.refresh(); }));
  }
  function reports(id) {
    const host = U.$("[data-reports]", el); if (!host) return;
    const list = M().reports(id).slice(0, 6), c = M().m().co[id];
    host.innerHTML = (list.length ? '<div class="table-wrap"><table class="rep-table"><thead><tr><th>Day</th><th>Expected EPS</th><th>Actual EPS</th><th>Surprise</th><th>Dividend</th></tr></thead><tbody>' +
      list.map((r) => '<tr><td>Day ' + r.day + "</td><td>" + U.fmtCents(r.est) + "</td><td>" + U.fmtCents(r.eps) + '</td><td class="' + cls(r.surprise) + '">' + (r.surprise >= 0 ? "Beat " : "Missed ") + (Math.abs(r.surprise) * 100).toFixed(1) + "%</td><td>" + (r.div ? U.fmtCents(r.div) + "/sh" : "–") + "</td></tr>").join("") + "</tbody></table></div>"
      : '<p class="muted">No reports since you joined. The next one is on day ' + c.nextReport + ".</p>") +
      '<p class="muted small">Earnings per share (EPS) is profit divided by the number of shares. Beating the estimate usually lifts the price; missing it usually drops it.</p>';
  }

  /* ---------- Portfolio ---------- */
  function portfolio() {
    view = "portfolio";
    el.innerHTML = SHADE + '<div class="page lcx">' + termHead("Your portfolio · fictional market") +
      '<a class="btn btn-ghost btn-sm lcx-back" href="#/lcx">' + ic("undo") + "Market</a>" +
      '<div class="panel" data-psum></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("chart") + 'Allocation by industry</h3><div data-alloc></div></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("briefcase") + 'Holdings</h3><div data-hold></div></div>' +
      '<div class="panel"><h3 class="section-title">' + ic("clock") + 'Open orders</h3><div data-orders></div></div>' +
      '<div class="panel"><div class="section-head"><h3 class="section-title">' + ic("history") + 'Transactions</h3><div class="seg small" data-hf>' + [["all", "All"], ["buy", "Buys"], ["sell", "Sells"], ["div", "Dividends"]].map((f) => '<button type="button" data-v="' + f[0] + '" class="' + (histFilter === f[0] ? "on" : "") + '">' + f[1] + "</button>").join("") + "</div></div><div data-tx></div></div></div>";
    U.$("[data-hf]", el).addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; histFilter = b.dataset.v; U.$$("[data-hf] button", el).forEach((x) => x.classList.toggle("on", x === b)); txList(); });
    portfolioLive(); txList();
  }
  function portfolioLive() {
    const s = M().summary("real"), a = M().account("real");
    U.$("[data-psum]", el).innerHTML = '<div class="stat-grid">' +
      LC.UI.stat("Cash available", U.fmt(s.cash), "gold") + LC.UI.stat("Portfolio value", U.fmtCents(s.value)) +
      LC.UI.stat("Total invested", U.fmt(Math.round(s.cost))) +
      LC.UI.stat("Unrealized P/L", '<span class="' + cls(s.unrealized) + '">' + (s.unrealized >= 0 ? "+" : "−") + U.fmtCents(Math.abs(s.unrealized)) + "</span>") +
      LC.UI.stat("Realized P/L", '<span class="' + cls(s.realized) + '">' + U.fmtSigned(s.realized) + "</span>") +
      LC.UI.stat("Dividends received", U.fmt(s.divs)) + LC.UI.stat("Today's change", '<span class="' + cls(s.dayChg) + '">' + (s.dayChg >= 0 ? "+" : "−") + U.fmtCents(Math.abs(s.dayChg)) + "</span>") +
      LC.UI.stat("Cash in open orders", U.fmt(s.reserved)) + "</div>" +
      '<p class="muted small">Unrealized P/L is on paper: it changes with the price until you sell. Realized P/L is locked in by selling.</p>';
    // allocation
    const by = {};
    s.rows.forEach((r) => { const d = M().def(r.id); by[d.industry] = (by[d.industry] || 0) + r.value; });
    const tot = s.value;
    const ents = Object.entries(by).sort((x, y) => y[1] - x[1]);
    const COLORS = ["#4f8cff", "#2fbf9f", "#e8a33c", "#d9577c", "#8f74e8", "#5cb85c", "#3fb8d6", "#c98a5a", "#b0b6c4", "#7d8590"];
    U.$("[data-alloc]", el).innerHTML = tot > 0 ? '<div class="alloc-bar">' + ents.map((e, i) => '<i style="width:' + ((e[1] / tot) * 100).toFixed(2) + "%;background:" + COLORS[i % COLORS.length] + '" title="' + U.esc(e[0]) + '"></i>').join("") + '</div><ul class="alloc-legend">' + ents.map((e, i) => '<li><i style="background:' + COLORS[i % COLORS.length] + '"></i>' + U.esc(e[0]) + "<b>" + ((e[1] / tot) * 100).toFixed(1) + "%</b><span>" + U.fmtCents(e[1]) + "</span></li>").join("") + "</ul>" +
      (ents.length < 3 ? '<p class="muted small">' + ic("info") + " Most of your money is in " + (ents.length === 1 ? "one industry" : "two industries") + ". Spreading it out (diversifying) means one bad headline can't sink everything.</p>" : "")
      : '<div class="empty small"><b>Nothing invested yet</b><span>Buy a stock from any company page.</span></div>';
    U.$("[data-hold]", el).innerHTML = s.rows.length ? '<div class="table-wrap"><table class="hold-table"><thead><tr><th>Company</th><th class="r">Shares</th><th class="r">Avg price</th><th class="r">Price</th><th class="r">Value</th><th class="r">P/L</th></tr></thead><tbody>' +
      s.rows.map((r) => { const q = M().quote(r.id); return '<tr><td><a href="#/lcx/co/' + r.id + '" class="ht-co">' + logo(r.id, 28) + "<span><b>" + r.id + "</b><small>" + U.esc(q.d.name) + '</small></span></a></td><td class="r mono">' + shTxt(r.sh) + '</td><td class="r mono">' + fmtPx(r.avg) + '</td><td class="r mono">' + fmtPx(q.p) + '</td><td class="r mono">' + U.fmtCents(r.value) + '</td><td class="r ' + cls(r.pl) + '">' + (r.pl >= 0 ? "+" : "−") + U.fmtCents(Math.abs(r.pl)) + "<br><small>" + pctTxt(r.plPct) + "</small></td></tr>"; }).join("") + "</tbody></table></div>"
      : '<div class="empty small"><b>No holdings</b><span>Your stocks will appear here.</span></div>';
    U.$("[data-orders]", el).innerHTML = a.orders.length ? '<ul class="ord-list">' + a.orders.map((o) => '<li>' + logo(o.id, 26) + "<span><b>" + (o.side === "buy" ? "Buy " : "Sell ") + shTxt(o.sh) + " " + o.id + "</b><small>Limit " + fmtPx(o.limit) + " · now " + fmtPx(M().quote(o.id).p) + (o.reserved ? " · " + U.fmt(o.reserved) + " reserved" : "") + '</small></span><button type="button" class="btn btn-ghost btn-sm" data-cancel="' + o.oid + '">Cancel</button></li>').join("") + "</ul>" : '<p class="muted">No open orders. Use a limit order on any company page to buy or sell at a price you choose.</p>';
    U.$$("[data-cancel]", el).forEach((b) => b.addEventListener("click", () => { M().cancelOrder("real", b.dataset.cancel); LC.UI.toast("Order cancelled.", { icon: "close" }); portfolioLive(); txList(); }));
  }
  function txList() {
    const host = U.$("[data-tx]", el); if (!host) return;
    host.innerHTML = txHtml(M().account("real").tx, histFilter);
  }
  function txHtml(tx, f) {
    const list = tx.filter((t) => f === "all" || t.side === f).slice(0, 60);
    const label = { buy: "Bought", sell: "Sold", div: "Dividend", order: "Order", cancel: "Cancelled" };
    return list.length ? '<ul class="tx-list">' + list.map((t) => '<li class="tx-' + t.side + '"><span class="tx-side">' + (label[t.side] || t.side) + "</span><span class=\"tx-what\"><b>" + (t.side === "div" ? shTxt(t.sh) + " sh × " + U.fmtCents(t.px) : shTxt(t.sh) + " " + t.id + " @ " + fmtPx(t.px)) + "</b><small>" + t.id + " · Day " + t.day + (t.note ? " · " + U.esc(t.note) : "") + '</small></span><span class="tx-amt">' + (t.side === "buy" || (t.side === "order" && t.amt) ? "−" : t.side === "cancel" && !t.amt ? "" : "+") + U.fmt(t.amt) + (t.pl != null ? '<small class="' + cls(t.pl) + '">' + U.fmtSigned(t.pl) + " P/L</small>" : "") + "</span></li>").join("") + "</ul>"
      : '<div class="empty small"><b>No transactions</b><span>Trades and dividends will be listed here.</span></div>';
  }

  /* ---------- Live updates ---------- */
  function tick() {
    if (!el || LC.Nav.current() !== "lcx") return;
    U.$$("[data-clock]", el).forEach((x) => (x.textContent = LC.Clock.label()));
    const t = U.$(".lcx-tape", el);
    if (t) t.outerHTML = tape();
    if (view === "overview") {
      const idx = M().index();
      U.$("[data-idx]", el).textContent = idx.v.toFixed(2);
      const ch = U.$("[data-idxchg]", el); ch.className = cls(idx.chg); ch.textContent = (idx.chg >= 0 ? "+" : "") + idx.chg.toFixed(2) + " (" + pctTxt(idx.pct) + ") today";
      if (live.chart) live.chart.update(M().indexSeries(indexRange));
      U.$("[data-acct]", el).innerHTML = accountStrip();
      rows(); newsList(); earnList();
    } else if (view === "company") {
      const id = live.id, q = M().quote(id);
      const px = U.$("[data-px]", el); px.textContent = fmtPx(q.p); px.classList.remove("flash-up", "flash-down"); void px.offsetWidth; px.classList.add(q.p >= (live.lastPx || q.p) ? "flash-up" : "flash-down");
      live.lastPx = q.p;
      const ch = U.$("[data-chg]", el); ch.className = cls(q.chg); ch.textContent = (q.chg >= 0 ? "+" : "−") + U.fmtCents(Math.abs(q.chg)) + " (" + pctTxt(q.pct) + ") today";
      if (live.chart) live.chart.update(M().series(id, coRange), live.chartOpts());
      keys(id); posCard(id); if (live.ticket) live.ticket.refresh();
      reports(id); newsList(id);
    } else if (view === "portfolio") { portfolioLive(); txList(); }
  }
  function countdown() {
    if (!el || LC.Nav.current() !== "lcx") return;
    const n = U.$("[data-next]", el); if (!n) return;
    n.style.transform = "scaleX(" + LC.Clock.frac().toFixed(3) + ")";
    n.parentNode.title = LC.Clock.paused() ? "The city clock is paused, so prices are holding still" : "Prices update every city hour";
  }

  LC.MarketUI = { logo, tradePanel, txHtml, SHADE, pctTxt, cls, shTxt, newsItem };
  if (root.document && LC.Nav) {
    LC.Nav.register("lcx", {
      render,
      onShow: show,
      onHide() { if (live.chart) live.chart.destroy(); live = {}; },
      title: (p) => (p && p[0] === "co" && M().def(p[1]) ? M().def(p[1]).name : p && p[0] === "portfolio" ? "My Portfolio" : "LCX Stock Exchange"),
    });
    LC.bus.on("city:tick", tick);
    LC.bus.on("lcx:trade", () => { if (LC.Nav.current() === "lcx" && view === "portfolio") { portfolioLive(); txList(); } });
    setInterval(countdown, 500);
  }
})(typeof window !== "undefined" ? window : globalThis);
