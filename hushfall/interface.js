// Capture before creator lists can stop propagation. Leave one-finger panning
// to the scroll containers and simultaneous game controls to Pointer Events.
(() => {
  const active = { capture: true, passive: false };
  const prevent = e => e.preventDefault();
  for (const type of ["dblclick", "gesturestart", "gesturechange", "gestureend"])
    window.addEventListener(type, prevent, active);

  // Activate click-based controls once on release. A canvas/icon inside a
  // button belongs to the button. Keep pointer-driven hold controls separate.
  const taps = new Map();
  let lastEnd = -Infinity;
  window.addEventListener("touchstart", e => {
    for (const t of e.changedTouches) {
      const target = t.target.closest("button, [role=button]") || t.target;
      if (!target.onclick || target.disabled) continue;
      const panel = target.closest("#panel, #whistleCard, #lookList, #lookTabs, article, #offlinePanel, .legend");
      taps.set(t.identifier, {
        target, x: t.clientX, y: t.clientY, panel,
        top: panel?.scrollTop, left: panel?.scrollLeft
      });
    }
  }, { capture: true, passive: true });

  function moved(t, tap) {
    return Math.hypot(t.clientX-tap.x, t.clientY-tap.y) > 20 ||
      tap.panel?.scrollTop !== tap.top || tap.panel?.scrollLeft !== tap.left;
  }
  window.addEventListener("touchmove", e => {
    if (e.touches.length > 1) {
      e.preventDefault();
      // Keep a thumb on the stick while tapping a control with the other.
      if (![...e.touches].some(t => t.target.closest("#stick,#look,#action,#drag")))
        taps.clear();
    }
    for (const t of e.changedTouches) {
      const tap = taps.get(t.identifier);
      if (tap && moved(t, tap)) taps.delete(t.identifier);
    }
  }, active);
  window.addEventListener("touchcancel", e => {
    for (const t of e.changedTouches) taps.delete(t.identifier);
  }, true);
  window.addEventListener("touchend", e => {
    const now = performance.now(), rapid = now-lastEnd <= 350;
    lastEnd = now;
    // Safari can report a stick release and a quick-power tap together.
    // Accept exactly one click target, never two competing menu choices.
    let end, tap, candidates = 0;
    for (const t of e.changedTouches) {
      const item = taps.get(t.identifier);
      taps.delete(t.identifier);
      if (!item) continue;
      end = t;
      tap = item;
      candidates++;
    }
    if (!e.cancelable || e.defaultPrevented) return;
    if (tap || rapid) e.preventDefault();
    if (candidates === 1 && !moved(end, tap) && tap.target.isConnected && tap.target.getClientRects().length)
      tap.target.click();
    else if (rapid && e.target.matches("input,textarea,select")) e.target.focus();
  }, active);
})();

// CSS is the single source for both DOM and baked canvas lettering.
const typefaces = (() => {
  const css = getComputedStyle(document.documentElement);
  const story = css.getPropertyValue("--story-font").trim();
  const ui = css.getPropertyValue("--ui-font").trim();
  let loaded = false;
  const ready = Promise.all([story, ui].map((family,i) =>
    document.fonts.load((i ? "600 " : "") + "16px " + family).catch(() => [])
  )).then(() => { loaded = true; });
  return { story, ui, ready, get loaded() { return loaded; } };
})();
// Four toes and a pad. The shop sign and the maps share it.
function paw(g, x, y, s) {
  g.beginPath();
  g.ellipse(x, y + s * 0.36, s * 0.56, s * 0.46, 0, 0, 7);
  g.fill();
  for (const [u, v, turn] of [[-0.72, -0.12, -0.5], [-0.27, -0.6, -0.15], [0.27, -0.6, 0.15], [0.72, -0.12, 0.5]]) {
    g.beginPath();
    g.ellipse(x + u * s, y + v * s, s * 0.2, s * 0.29, turn, 0, 7);
    g.fill();
  }
}
