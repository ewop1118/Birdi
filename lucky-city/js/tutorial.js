/* Lucky City · tutorial.js
   First-visit welcome: pick a name, then a short spotlight tour of the interface. */
(function (root) {
  "use strict";
  const LC = (root.LC = root.LC || {});
  const U = LC.util;

  const STEPS = [
    { sel: ["#balanceChip"], title: "Your wallet", text: "You start with <b>$1,000</b> in virtual money. Your balance is always shown up here, on every screen." },
    { sel: ['#sideNav [data-nav="casino"]', '#bottomNav [data-nav="casino"]'], title: "The casino floor", text: "Six games share this one wallet: Plinko, slots, blackjack, roulette, video poker and dice. Every game has a <b>How to play</b> guide." },
    { sel: ['#sideNav [data-nav="jobs"]', '#bottomNav [data-nav="jobs"]'], title: "The catch", text: "Nobody hands out free chips. If you go <b>broke</b>, you'll need a job: short, interactive shifts that pay real (virtual) paychecks." },
    { sel: ['#sideNav [data-nav="vault"]', '#bottomNav [data-more]'], title: "The City Vault", text: "Stash winnings in the vault so a bad streak can't touch them." },
    { sel: ['#sideNav [data-nav="rewards"]', '#bottomNav [data-nav="rewards"]'], title: "Rewards", text: "A daily login bonus, three daily challenges, and achievements. Level up and climb VIP tiers to unlock themes, titles and higher table limits." },
  ];

  function visible(sels) {
    for (const s of sels) { const e = U.$(s); if (e && e.offsetParent !== null && e.getBoundingClientRect().width) return e; }
    return null;
  }

  let layer = null, idx = 0;
  function close(finished) {
    if (layer) { layer.remove(); layer = null; }
    document.removeEventListener("keydown", onKey);
    root.removeEventListener("resize", place);
    LC.state.profile.tutorialDone = true;
    LC.Storage.save();
    if (finished) {
      LC.Nav.go("lobby");
      LC.UI.toast("Claim your first daily reward on the lobby, then hit the casino.", { title: "You're all set", icon: "star", type: "gold", ms: 5000 });
    }
  }
  function onKey(e) {
    if (e.key === "Escape") close(false);
    if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); next(); }
    if (e.key === "ArrowLeft") { e.preventDefault(); if (idx > 0) { idx--; place(); } }
  }
  function next() { idx++; if (idx >= STEPS.length) close(true); else place(); }

  function place() {
    if (!layer) return;
    const st = STEPS[idx];
    const target = visible(st.sel);
    const hole = U.$(".tour-hole", layer), tip = U.$(".tour-tip", layer);
    U.$(".tour-title", tip).textContent = st.title;
    U.$(".tour-text", tip).innerHTML = st.text;
    U.$(".tour-count", tip).textContent = idx + 1 + " / " + STEPS.length;
    U.$("[data-next]", tip).textContent = idx === STEPS.length - 1 ? "Let's play" : "Next";
    U.$("[data-prev]", tip).disabled = idx === 0;
    LC.Audio.play("hover");
    if (!target) { hole.style.cssText = "left:50%;top:40%;width:0;height:0"; tip.style.cssText = "left:50%;top:50%;transform:translate(-50%,-50%)"; return; }
    const r = target.getBoundingClientRect(), pad = 8;
    hole.style.cssText = "left:" + (r.left - pad) + "px;top:" + (r.top - pad) + "px;width:" + (r.width + pad * 2) + "px;height:" + (r.height + pad * 2) + "px";
    const tw = Math.min(340, root.innerWidth - 24);
    let left = U.clamp(r.left + r.width / 2 - tw / 2, 12, root.innerWidth - tw - 12);
    const below = r.bottom + 16, th = tip.offsetHeight || 180;
    let top = below + th < root.innerHeight ? below : r.top - th - 16;
    if (r.left > 240 && r.width < 260 && r.top > 80 && top < 0) top = 12;
    // Sidebar items: place the tip to the right
    if (r.right < 300 && r.left < 40 && root.innerWidth > 700) { left = r.right + 18; top = U.clamp(r.top + r.height / 2 - th / 2, 12, root.innerHeight - th - 12); }
    tip.style.cssText = "left:" + left + "px;top:" + Math.max(12, top) + "px;width:" + tw + "px";
  }

  function tour() {
    idx = 0;
    layer = U.h("div.tour", { role: "dialog", "aria-label": "Tutorial" });
    layer.innerHTML = '<div class="tour-hole"></div><div class="tour-tip"><div class="tour-count"></div><h3 class="tour-title"></h3><p class="tour-text"></p><div class="tour-actions"><button type="button" class="btn btn-ghost btn-sm" data-skip>Skip</button><span></span><button type="button" class="btn btn-ghost btn-sm" data-prev>Back</button><button type="button" class="btn btn-gold btn-sm" data-next>Next</button></div></div>';
    document.body.append(layer);
    U.$("[data-next]", layer).addEventListener("click", next);
    U.$("[data-prev]", layer).addEventListener("click", () => { if (idx > 0) { idx--; place(); } });
    U.$("[data-skip]", layer).addEventListener("click", () => close(false));
    document.addEventListener("keydown", onKey);
    root.addEventListener("resize", place);
    requestAnimationFrame(() => { place(); layer.classList.add("in"); U.$("[data-next]", layer).focus(); });
  }

  async function welcome() {
    const node = U.h("div.welcome");
    node.innerHTML =
      '<div class="welcome-logo"><span class="logo-mark"></span><span class="logo-word">LUCKY<b>CITY</b></span></div>' +
      "<p>Welcome to Lucky City, where fortunes are made and lost overnight. Build your wealth on the casino floor, and when luck runs dry, clock in at a job and earn your way back.</p>" +
      '<div class="welcome-note">' + LC.UI.icon("info") + "<span>Everything here uses <b>fictional money</b>. There are no real deposits, purchases or payouts, ever.</span></div>" +
      '<label class="welcome-name">What should we call you?<input maxlength="18" placeholder="Your name" autocomplete="off" autofocus value="' + U.esc(LC.state.profile.name) + '"></label><p class="vf-err" role="alert"></p>';
    await LC.UI.modal({
      title: "", node, dismissable: false, className: "welcome-modal",
      actions: [{
        label: "Take the tour", cls: "btn-gold btn-lg",
        onClick: (b) => {
          const v = U.$("input", b).value.replace(/[<>]/g, "").trim().slice(0, 18);
          if (!v) { U.$(".vf-err", b).textContent = "Pick a name to continue."; U.$("input", b).focus(); return false; }
          LC.state.profile.name = v; LC.Storage.save(); LC.bus.emit("profile");
          return true;
        },
      }],
      onOpen: (b) => U.$("input", b).addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); U.$(".modal-actions .btn", b.parentNode).click(); } }),
    });
    LC.Nav.go("lobby");
    setTimeout(tour, 300);
  }

  LC.Tutorial = {
    start(replay) {
      if (replay) { LC.Nav.go("lobby"); setTimeout(tour, 300); }
      else welcome();
    },
  };
})(typeof window !== "undefined" ? window : globalThis);
