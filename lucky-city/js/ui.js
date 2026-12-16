/* Lucky City · ui.js
   Shared interface pieces: toasts, modal dialogs, confirmations, balance display, animated
   counters, the bet selector, history lists, result banners and celebration effects. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;

  const UI = (LC.UI = {});

  /* ---------- Icons (inline SVG, stroke-based) ---------- */
  const ICONS = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    jet: '<path d="M12 2l1.6 6.2L21 12.5v2l-7.4-2.2-.6 5.2 2.5 2v1.5L12 20l-3.5 1v-1.5l2.5-2-.6-5.2L3 14.5v-2l7.4-4.3z"/>',
    casino: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.4"/><circle cx="15.5" cy="15.5" r="1.4"/><circle cx="15.5" cy="8.5" r="1.4"/><circle cx="8.5" cy="15.5" r="1.4"/>',
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8M9 17h6"/>',
    crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    vault: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="12" cy="12" r="4"/><path d="M12 8v1M12 15v1M8 12h1M15 12h1M6 20v1M18 20v1"/>',
    gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    check: '<path d="M5 12l5 5 9-11"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="M4 4v6h6"/><path d="M20 20a8 8 0 0 0-14-9.5L4 10"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    flame: '<path d="M12 3s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4S9 12 11 12c0-4 1-9 1-9z"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    spark: '<path d="M12 2v6M12 16v6M2 12h6M16 12h6M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3"/>',
    door: '<path d="M4 21h16M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17"/><circle cx="14.5" cy="12" r="1"/>',
    cards: '<rect x="3" y="5" width="11" height="15" rx="2" transform="rotate(-8 8 12)"/><rect x="10" y="4" width="11" height="15" rx="2" transform="rotate(8 15 11)"/>',
    reels: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M8.7 5v14M15.3 5v14"/>',
    wheel: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6M5.6 5.6l4.3 4.3M14.1 14.1l4.3 4.3M18.4 5.6l-4.3 4.3M9.9 14.1l-4.3 4.3"/>',
    plinko: '<circle cx="12" cy="4" r="1.6"/><circle cx="8" cy="9" r="1.2"/><circle cx="16" cy="9" r="1.2"/><circle cx="4" cy="14" r="1.2"/><circle cx="12" cy="14" r="1.2"/><circle cx="20" cy="14" r="1.2"/><path d="M3 20h18M7 18v2M12 18v2M17 18v2"/>',
    die: '<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.2"/><circle cx="16" cy="16" r="1.2"/><circle cx="12" cy="12" r="1.2"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    upload: '<path d="M12 15V3M7 8l5-5 5 5M4 21h16"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
    trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    ball: '<circle cx="12" cy="12" r="9"/><path d="M12 7l4 3-1.5 4.5h-5L8 10z"/><path d="M12 3v4M16 10l4.5-1.5M14.5 14.5l2.5 4M9.5 14.5L7 18.5M8 10L3.5 8.5"/>',
    building: '<path d="M4 21V6l8-3v18M12 9h8v12M2 21h20"/><path d="M7 8h2M7 12h2M7 16h2M15 13h2M15 17h2"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21a2 2 0 0 1 2-2h13v2H6M9 7h6M9 11h4"/>',
    coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M9 14v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-4c0-1.6-2.4-2.9-5.5-3"/>',
    map: '<path d="M9 4L3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    pause: '<path d="M9 5v14M15 5v14"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 4.5a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 5"/>',
    more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  };
  UI.icon = (name, cls) => '<svg class="ic ' + (cls || "") + '" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[name] || ICONS.info) + "</svg>";

  /* ---------- Toasts ---------- */
  UI.toast = (msg, opts) => {
    opts = opts || {};
    const box = U.$("#toasts");
    if (!box) return;
    while (box.children.length >= 4) box.firstChild.remove();
    const t = U.h("div.toast" + (opts.type ? "." + opts.type : ""), { role: "status" });
    t.innerHTML = (opts.icon ? UI.icon(opts.icon) : "") + '<div class="toast-body">' + (opts.title ? "<b>" + U.esc(opts.title) + "</b>" : "") + "<span>" + U.esc(msg) + "</span></div>";
    box.append(t);
    requestAnimationFrame(() => t.classList.add("in"));
    const close = () => { t.classList.remove("in"); t.classList.add("out"); setTimeout(() => t.remove(), 350); };
    t.addEventListener("click", close);
    setTimeout(close, opts.ms || 3200);
  };

  /* ---------- Modals ---------- */
  let modalStack = [];
  UI.modal = (opts) => {
    // opts: { title, html | node, actions: [{label, cls, value, onClick}], dismissable, wide, className }
    return new Promise((resolve) => {
      const rootEl = U.$("#modalRoot");
      const prevFocus = document.activeElement;
      const wrap = U.h("div.modal-wrap" + (opts.className ? "." + opts.className : ""), { role: "dialog", "aria-modal": "true", "aria-label": opts.title || "Dialog" });
      const box = U.h("div.modal" + (opts.wide ? ".wide" : ""));
      if (opts.title) box.append(U.h("h2.modal-title", { html: opts.title }));
      const body = U.h("div.modal-body");
      if (opts.node) body.append(opts.node); else if (opts.html) body.innerHTML = opts.html;
      box.append(body);
      let done = false;
      const close = (val) => {
        if (done) return; done = true;
        wrap.classList.remove("in");
        document.removeEventListener("keydown", onKey);
        modalStack = modalStack.filter((m) => m !== wrap);
        setTimeout(() => { wrap.remove(); if (prevFocus && prevFocus.focus) prevFocus.focus(); }, LC.motion.d(220));
        resolve(val);
      };
      if (opts.actions && opts.actions.length) {
        const row = U.h("div.modal-actions");
        opts.actions.forEach((a) => {
          const b = U.h("button.btn" + (a.cls ? "." + a.cls.split(" ").join(".") : ".btn-ghost"), { type: "button", html: a.label });
          b.addEventListener("click", () => {
            LC.Audio.play("click");
            if (a.onClick) { const r = a.onClick(body); if (r === false) return; }
            close(a.value);
          });
          row.append(b);
        });
        box.append(row);
      }
      if (opts.dismissable !== false) {
        const x = U.h("button.modal-x.icon-btn", { type: "button", "aria-label": "Close", html: UI.icon("close") });
        x.addEventListener("click", () => close(undefined));
        box.append(x);
        wrap.addEventListener("mousedown", (e) => { if (e.target === wrap) close(undefined); });
      }
      const onKey = (e) => {
        if (modalStack[modalStack.length - 1] !== wrap) return;
        if (e.key === "Escape" && opts.dismissable !== false) close(undefined);
        if (e.key === "Tab") { // keep focus inside
          const f = U.$$("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])", box).filter((n) => !n.disabled);
          if (!f.length) return;
          if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
          else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
        }
      };
      document.addEventListener("keydown", onKey);
      wrap.append(box);
      rootEl.append(wrap);
      modalStack.push(wrap);
      if (opts.onOpen) opts.onOpen(body, close);
      requestAnimationFrame(() => {
        wrap.classList.add("in");
        const first = U.$("[autofocus]", box) || U.$(".modal-actions .btn:last-child", box) || U.$("button", box);
        if (first) first.focus();
      });
    });
  };
  UI.confirm = (title, html, okLabel, danger) =>
    UI.modal({
      title, html,
      actions: [
        { label: "Cancel", cls: "btn-ghost", value: false },
        { label: okLabel || "Confirm", cls: danger ? "btn-danger" : "btn-gold", value: true },
      ],
    }).then((v) => !!v);
  UI.alert = (title, html, label) => UI.modal({ title, html, actions: [{ label: label || "Got it", cls: "btn-gold", value: true }] });
  UI.modalOpen = () => modalStack.length > 0;

  /* ---------- Balance display ---------- */
  let shown = 0, holds = 0, raf = null;
  UI.holdBalance = () => { holds++; };
  // Releasing always repaints: a round still in flight has not been paid yet, so the wallet
  // already shows the right amount for it (stake out, winnings not in).
  UI.releaseBalance = () => { const h = Math.max(0, holds - 1); holds = 0; UI.renderBalance(); holds = h; };
  UI.renderBalance = (instant) => {
    const el = U.$("#balanceValue");
    if (!el || holds) return;
    const target = LC.state.wallet.balance;
    const chip = U.$("#balanceChip");
    if (target !== shown && chip && !instant) {
      chip.classList.remove("up", "down");
      void chip.offsetWidth;
      chip.classList.add(target > shown ? "up" : "down");
    }
    UI.countTo(el, shown, target, instant ? 0 : 600, (v) => (shown = v));
  };
  /** Animate a number in an element. */
  UI.countTo = (el, from, to, ms, onStep, prefix) => {
    if (el._raf) cancelAnimationFrame(el._raf);
    ms = LC.motion.d(ms);
    prefix = prefix || "";
    if (!ms || from === to) { el.textContent = prefix + U.fmt(to); if (onStep) onStep(to); return; }
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - p, 3);
      const v = Math.round(from + (to - from) * e);
      el.textContent = prefix + U.fmt(v);
      if (onStep) onStep(v);
      if (p < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  };
  void raf;

  /* ---------- Bet selector ---------- */
  /**
   * Creates a bet control: [-] $amount [+] with quick chips. Returns { el, get, set, refresh, setDisabled }.
   * opts: { options: [amounts], value, onChange, label }
   */
  UI.betControl = (opts) => {
    const el = U.h("div.bet-control");
    const label = U.h("div.bet-label", { text: opts.label || "Bet" });
    const minus = U.h("button.icon-btn.bet-step", { type: "button", "aria-label": "Lower bet", html: UI.icon("minus") });
    const plus = U.h("button.icon-btn.bet-step", { type: "button", "aria-label": "Raise bet", html: UI.icon("plus") });
    const val = U.h("div.bet-value", { "aria-live": "polite" });
    const quick = U.h("div.bet-quick");
    const half = U.h("button.chip-btn", { type: "button", text: "½" });
    const dbl = U.h("button.chip-btn", { type: "button", text: "2×" });
    const max = U.h("button.chip-btn", { type: "button", text: "Max" });
    quick.append(half, dbl, max);
    el.append(label, U.h("div.bet-row", null, minus, val, plus), quick);
    let value = opts.value || opts.options[0], disabled = false;

    const allowed = () => {
      const cap = Math.min(LC.Economy.maxBet(), LC.state.wallet.balance);
      const list = opts.options.filter((o) => o <= cap);
      return list.length ? list : [opts.options[0]];
    };
    const set = (v, silent) => {
      const list = allowed();
      // snap to the closest allowed option not above v
      let best = list[0];
      for (const o of list) if (o <= v) best = o;
      value = best;
      val.textContent = U.fmt(value);
      const i = list.indexOf(value);
      minus.disabled = disabled || i <= 0;
      plus.disabled = disabled || i >= list.length - 1;
      half.disabled = dbl.disabled = max.disabled = disabled;
      el.classList.toggle("short", value > LC.state.wallet.balance);
      if (!silent && opts.onChange) opts.onChange(value);
    };
    const step = (dir) => {
      const list = allowed();
      const i = Math.max(0, list.indexOf(value));
      set(list[U.clamp(i + dir, 0, list.length - 1)]);
      LC.Audio.play("chip");
    };
    minus.addEventListener("click", () => step(-1));
    plus.addEventListener("click", () => step(1));
    half.addEventListener("click", () => { set(Math.max(opts.options[0], Math.floor(value / 2))); LC.Audio.play("chip"); });
    dbl.addEventListener("click", () => { const list = allowed(); let n = list[0]; for (const o of list) if (o <= value * 2) n = o; set(n); LC.Audio.play("chip"); });
    max.addEventListener("click", () => { const list = allowed(); set(list[list.length - 1]); LC.Audio.play("chip"); });
    set(value, true);
    return {
      el,
      get: () => value,
      set,
      refresh: () => set(value, true),
      setDisabled(d) { disabled = d; set(value, true); },
    };
  };

  /** Ask before risking a big part of the balance (setting can turn it off). */
  UI.confirmBigBet = async (amount) => {
    const bal = LC.state.wallet.balance;
    if (!LC.state.settings.confirmBigBets || amount < bal * LC.CONFIG.highBetConfirmRatio || amount < 100) return true;
    return UI.confirm("Big bet", "<p>You're about to bet <b>" + U.fmt(amount) + "</b>, which is <b>" + U.pct(amount / bal) + "</b> of your balance.</p><p class='muted'>You can turn this check off in Settings.</p>", "Place bet");
  };

  /* ---------- Game history list ---------- */
  const GAME_NAMES = { slots: "Golden Reels", blackjack: "Blackjack", roulette: "Roulette", poker: "Video Poker", dice: "High Roll Dice", plinko: "Neon Plinko" };
  UI.gameName = (id) => GAME_NAMES[id] || id;
  UI.historyList = (entries, opts) => {
    opts = opts || {};
    if (!entries.length) {
      return '<div class="empty"><div class="empty-ic">' + UI.icon("history") + "</div><b>" + (opts.emptyTitle || "No rounds yet") + "</b><span>" + (opts.emptyText || "Your results will show up here.") + "</span></div>";
    }
    return '<ul class="history">' + entries.map((h) => {
      const cls = h.net > 0 ? "win" : h.net < 0 ? "loss" : "push";
      return '<li class="' + cls + '">' +
        (opts.showGame ? '<span class="h-game">' + U.esc(UI.gameName(h.game)) + "</span>" : "") +
        '<span class="h-detail">' + U.esc(h.detail || "") + "</span>" +
        '<span class="h-bet">' + U.fmt(h.bet) + "</span>" +
        '<span class="h-net">' + (h.net === 0 ? "Push" : U.fmtSigned(h.net)) + "</span>" +
        "</li>";
    }).join("") + "</ul>";
  };
  UI.gameHistory = (game, n) => LC.state.history.filter((h) => h.game === game).slice(0, n || 12);

  /* ---------- Result banner ---------- */
  /** Show a result over a game area. kind: "win" | "loss" | "push" | "big" */
  UI.resultBanner = (host, kind, title, sub) => {
    const old = U.$(".result-banner", host);
    if (old) old.remove();
    const b = U.h("div.result-banner." + kind, { role: "status" }, U.h("div.rb-title", { text: title }), sub ? U.h("div.rb-sub", { text: sub }) : null);
    host.append(b);
    requestAnimationFrame(() => b.classList.add("in"));
    setTimeout(() => { b.classList.remove("in"); setTimeout(() => b.remove(), 400); }, kind === "big" ? 3200 : 2200);
  };

  /* ---------- Effects ---------- */
  /** Coin / confetti burst from the center of an element. Skipped with reduced motion. */
  UI.burst = (host, n) => {
    if (LC.motion.reduced()) return;
    const layer = U.$("#fxLayer");
    if (!layer || !host) return;
    const r = host.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const colors = ["var(--gold)", "var(--champagne)", "#fff3c4", "var(--emerald-hi)", "var(--neon)"];
    n = Math.min(n || 24, 70);
    for (let i = 0; i < n; i++) {
      const p = document.createElement("i");
      p.className = "particle" + (i % 3 === 0 ? " coin-p" : "");
      const ang = U.random() * Math.PI * 2, dist = 80 + U.random() * 220;
      p.style.left = cx + "px"; p.style.top = cy + "px";
      p.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      p.style.setProperty("--dy", Math.sin(ang) * dist - 60 + "px");
      p.style.setProperty("--rot", U.randInt(-540, 540) + "deg");
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = 700 + U.random() * 700 + "ms";
      layer.append(p);
      setTimeout(() => p.remove(), 1500);
    }
  };
  /** Floating "+$200" text near an element. */
  UI.floatText = (host, text, cls) => {
    if (!host) return;
    const layer = U.$("#fxLayer"), r = host.getBoundingClientRect();
    const f = U.h("div.float-text" + (cls ? "." + cls : ""), { text });
    f.style.left = r.left + r.width / 2 + "px"; f.style.top = r.top + "px";
    layer.append(f);
    setTimeout(() => f.remove(), 1300);
  };

  /** Standard header for a game screen: title, subtitle and How to play button. */
  UI.gameHeader = (title, sub, onHelp) => {
    const head = U.h("div.game-head");
    head.innerHTML = '<a class="back-link" href="#/casino">' + UI.icon("arrow", "flip") + "<span>Casino floor</span></a>" +
      '<div class="game-titles"><h2>' + title + "</h2><p>" + sub + "</p></div>";
    const help = U.h("button.btn.btn-ghost.btn-sm", { type: "button", html: UI.icon("info") + "<span>How to play</span>" });
    help.addEventListener("click", () => { LC.Audio.play("click"); onHelp(); });
    head.append(help);
    return head;
  };

  /** Stat tile markup */
  UI.stat = (label, value, cls) => '<div class="stat ' + (cls || "") + '"><span>' + label + "</span><b>" + value + "</b></div>";

  /** Make buttons give a click sound and unlock audio on first gesture. */
  UI.wireGlobalSounds = () => {
    document.addEventListener("pointerdown", () => LC.Audio.unlock(), { once: true });
    document.addEventListener("click", (e) => {
      const b = e.target.closest("[data-sound]");
      if (b) LC.Audio.play(b.dataset.sound);
    });
  };
})(typeof window !== "undefined" ? window : globalThis);
