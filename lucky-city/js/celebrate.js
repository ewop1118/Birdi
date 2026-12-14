/* Lucky City · celebrate.js
   Shared win / loss presentation for every casino game. The size of the celebration follows the
   size of the win (payout ÷ bet, see CONFIG.celebrate):
     small   → glow, a few coins fly to the balance, quick counter
     medium  → bigger banner and counter, confetti burst, more coins
     big     → full-screen BIG WIN with light rays and a long counter
     jackpot → full-screen JACKPOT: marquee lights, screen flash, coin shower, its own fanfare
   Losses and pushes get a calm, game-specific banner instead.
   Games call LC.UI.holdBalance() before they settle; Celebrate releases the balance display when
   the coins "arrive", so the top-bar number ticks up at the right moment. Money is already settled
   before any of this runs, so skipping or interrupting a celebration can never change a payout. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;

  let overlay = null; // the active full-screen celebration, if any

  const reduced = () => LC.motion.reduced();
  const fx = () => U.$("#fxLayer");

  /** Coins fly from `host` to the balance chip. Resolves when the last one lands. */
  function coinsToBalance(host, n) {
    return new Promise((resolve) => {
      const chip = U.$("#balanceChip");
      const layer = fx();
      if (!chip || !layer || !host || reduced() || !n || typeof Element === "undefined" || !Element.prototype.animate) { resolve(); return; }
      const a = host.getBoundingClientRect(), b = chip.getBoundingClientRect();
      if (!a.width || !b.width) { resolve(); return; }
      const tx = b.left + b.width * 0.25, ty = b.top + b.height / 2;
      let left = n;
      for (let i = 0; i < n; i++) {
        const c = document.createElement("i");
        c.className = "coin-fly";
        const sx = a.left + a.width * (0.3 + U.random() * 0.4), sy = a.top + a.height * (0.35 + U.random() * 0.3);
        c.style.left = sx + "px"; c.style.top = sy + "px";
        layer.append(c);
        const dx = tx - sx, dy = ty - sy;
        const lift = -80 - U.random() * 120, side = (U.random() - 0.5) * 160;
        const anim = c.animate([
          { transform: "translate(-50%,-50%) scale(.4)", opacity: 0 },
          { transform: "translate(calc(-50% + " + side + "px), calc(-50% + " + lift + "px)) scale(1.1)", opacity: 1, offset: 0.35 },
          { transform: "translate(calc(-50% + " + dx + "px), calc(-50% + " + dy + "px)) scale(.55)", opacity: 0.9 },
        ], { duration: 650 + U.random() * 350, delay: i * 45, easing: "cubic-bezier(.45,.05,.55,1)", fill: "forwards" });
        anim.onfinish = () => {
          c.remove();
          if (i % 3 === 0) LC.Audio.play("count");
          if (--left === 0) { chip.classList.remove("catch"); void chip.offsetWidth; chip.classList.add("catch"); resolve(); }
        };
      }
      setTimeout(resolve, 2600); // safety: never leave the balance held
    });
  }

  /** Confetti that rains from the top of the screen (big wins / jackpots). */
  function rain(n, coins) {
    const layer = fx();
    if (!layer || reduced()) return;
    const colors = ["#ffd45e", "#fff3c4", "#e3c36a", "#3dffc5", "#ff5ca8", "#4fe3ff"];
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i");
      p.className = coins && i % 2 === 0 ? "rain coin-rain" : "rain";
      p.style.left = U.random() * 100 + "vw";
      p.style.background = coins && i % 2 === 0 ? "" : colors[i % colors.length];
      p.style.animationDelay = U.random() * 1.6 + "s";
      p.style.animationDuration = 1.6 + U.random() * 1.6 + "s";
      p.style.setProperty("--sway", (U.random() - 0.5) * 160 + "px");
      p.style.setProperty("--rot", U.randInt(-720, 720) + "deg");
      layer.append(p);
      setTimeout(() => p.remove(), 3600);
    }
  }

  /** Banner over the game area with an animated amount. */
  function banner(host, kind, title, amount, sub, ms) {
    if (!host) return;
    U.$$(".result-banner", host).forEach((o) => o.remove());
    const b = U.h("div.result-banner." + kind, { role: "status" });
    b.innerHTML = '<div class="rb-title"></div>' + (amount != null ? '<div class="rb-amount"></div>' : "") + (sub ? '<div class="rb-sub"></div>' : "");
    U.$(".rb-title", b).textContent = title;
    if (sub) U.$(".rb-sub", b).textContent = sub;
    host.append(b);
    if (amount != null) LC.UI.countTo(U.$(".rb-amount", b), 0, amount, kind === "medium" ? 1100 : 600, null, "+");
    requestAnimationFrame(() => b.classList.add("in"));
    setTimeout(() => { b.classList.remove("in"); setTimeout(() => b.remove(), 400); }, ms || 2300);
  }

  /** Full-screen BIG WIN / JACKPOT. Resolves when dismissed (tap, key or timeout). */
  function fullScreen(tier, res, opts) {
    return new Promise((resolve) => {
      if (overlay) overlay.close(true);
      const jackpot = tier === "jackpot";
      const mult = res.bet ? res.payout / res.bet : 0;
      const el = U.h("div.celebrate." + tier, { role: "dialog", "aria-modal": "true", "aria-label": jackpot ? "Jackpot" : "Big win", tabindex: "-1" });
      el.innerHTML =
        '<div class="cel-rays" aria-hidden="true"></div>' +
        (jackpot ? '<div class="cel-bulbs" aria-hidden="true"></div>' : "") +
        '<div class="cel-card">' +
        '<div class="cel-game">' + U.esc(LC.UI.gameName(res.game)) + "</div>" +
        '<div class="cel-title">' + (jackpot ? "JACKPOT" : "BIG WIN") + "</div>" +
        '<div class="cel-amount">$0</div>' +
        '<div class="cel-meta"><span>' + U.esc(opts.label || res.detail || "") + "</span><b>" + (mult >= 100 ? Math.round(mult) : mult.toFixed(mult >= 10 ? 1 : 2)) + "×</b></div>" +
        '<div class="cel-hint">Tap to collect</div></div>';
      document.body.append(el);
      const amountEl = U.$(".cel-amount", el);
      const dur = reduced() ? 0 : jackpot ? 3200 : 2200;
      let closed = false, timer = null;
      const finishCount = () => { if (amountEl._raf) cancelAnimationFrame(amountEl._raf); amountEl.textContent = U.fmt(res.payout); };
      const close = (silent) => {
        if (closed) return;
        closed = true; overlay = null;
        clearTimeout(timer);
        finishCount();
        document.removeEventListener("keydown", onKey);
        el.classList.add("out");
        setTimeout(() => el.remove(), reduced() ? 0 : 380);
        if (!silent) resolve(); else resolve();
      };
      const onKey = (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") { e.preventDefault(); close(); } };
      el.addEventListener("click", () => close());
      document.addEventListener("keydown", onKey);
      overlay = { close };
      requestAnimationFrame(() => { el.classList.add("in"); el.focus({ preventScroll: true }); });
      if (jackpot) { LC.Audio.play("jackpot"); rain(70, true); flash(); }
      else { LC.Audio.play("drumroll"); setTimeout(() => LC.Audio.play("bigwin"), 650); rain(40, false); }
      // A slow counter that accelerates, with soft ticks
      if (dur) {
        const t0 = performance.now();
        let lastTick = 0;
        const step = (now) => {
          if (closed) return;
          const p = Math.min(1, (now - t0) / dur), e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          amountEl.textContent = U.fmt(Math.round(res.payout * e));
          if (now - lastTick > 90 && p < 1) { lastTick = now; LC.Audio.play("count"); }
          if (p < 1) amountEl._raf = requestAnimationFrame(step);
          else { el.classList.add("done"); amountEl.classList.add("pop"); }
        };
        amountEl._raf = requestAnimationFrame(step);
      } else { finishCount(); el.classList.add("done"); }
      timer = setTimeout(() => close(), dur + (jackpot ? 2600 : 1800));
    });
  }

  function flash() {
    if (reduced()) return;
    const f = U.h("div.screen-flash");
    document.body.append(f);
    setTimeout(() => f.remove(), 900);
  }

  function pulse(host, cls) {
    if (!host || reduced()) return;
    host.classList.remove("cel-glow", "cel-glow-strong");
    void host.offsetWidth;
    host.classList.add(cls);
    setTimeout(() => host.classList.remove(cls), 1400);
  }

  const Celebrate = (LC.Celebrate = {
    tier(res) { return LC.Economy.winTier(res.bet, res.payout, res.tags); },

    /**
     * Present a settled round. host = the game area for banners and coin origin.
     * opts: { label: headline, sub: line under it (losses), coinsFrom: element coins start from }
     * Releases one balance hold (taken by the game before settling). Returns a Promise.
     */
    async result(host, res, opts) {
      opts = opts || {};
      if (!res) { LC.UI.releaseBalance(); return; }
      const tier = Celebrate.tier(res);
      const from = opts.coinsFrom || host;
      if (tier === "loss") {
        LC.Audio.play("lose");
        banner(host, "loss", opts.label || "No win", null, opts.sub || "-" + U.fmt(-res.net), 2400);
        LC.UI.releaseBalance();
        return;
      }
      if (tier === "push") {
        LC.Audio.play("push");
        banner(host, "push", opts.label || "Push", null, opts.sub || "Your " + U.fmt(res.bet) + " bet is returned", 2200);
        LC.UI.releaseBalance();
        return;
      }
      if (tier === "small") {
        LC.Audio.play("smallwin");
        pulse(host, "cel-glow");
        banner(host, "win", opts.label || "Winner", res.payout, opts.sub || null, 2000);
        await coinsToBalance(from, Math.min(8, 3 + Math.round(res.payout / Math.max(1, res.bet))));
        LC.UI.releaseBalance();
        return;
      }
      if (tier === "medium") {
        LC.Audio.play("win");
        pulse(host, "cel-glow-strong");
        banner(host, "medium", opts.label || "Nice win", res.payout, (res.payout / res.bet).toFixed(1) + "× your bet", 2700);
        LC.UI.burst(host, 40);
        await coinsToBalance(from, 14);
        LC.UI.releaseBalance();
        return;
      }
      // big / jackpot
      pulse(host, "cel-glow-strong");
      await fullScreen(tier, res, opts);
      await coinsToBalance(host, tier === "jackpot" ? 24 : 18);
      LC.UI.releaseBalance();
    },

    /** Close any full-screen celebration (e.g. when leaving the screen). */
    dismiss() { if (overlay) overlay.close(true); },
    coinsToBalance,
    rain,
    flash,
  });
})(typeof window !== "undefined" ? window : globalThis);
