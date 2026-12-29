// Capture before creator lists can stop propagation. Leave one-finger panning
// to the scroll containers and simultaneous game controls to Pointer Events.
(() => {
  const active = { capture: true, passive: false };
  const prevent = e => e.preventDefault();
  for (const type of ["dblclick", "gesturestart", "gesturechange", "gestureend"])
    window.addEventListener(type, prevent, active);

  let lastEnd = -Infinity;
  const taps = new Map();
  window.addEventListener("touchstart", e => {
    for (const t of e.changedTouches) taps.set(t.identifier, t);
  }, { capture: true, passive: true });
  window.addEventListener("touchmove", e => {
    if (e.touches.length > 1) e.preventDefault();
    for (const t of e.changedTouches) {
      const start = taps.get(t.identifier);
      if (start && Math.hypot(start.clientX-t.clientX, start.clientY-t.clientY) > 10)
        taps.delete(t.identifier);
    }
  }, active);
  window.addEventListener("touchcancel", () => taps.clear(), true);
  window.addEventListener("touchend", e => {
    const now = performance.now(), rapid = now-lastEnd <= 350;
    lastEnd = now;
    const end = e.changedTouches[0], start = end && taps.get(end.identifier);
    for (const t of e.changedTouches) taps.delete(t.identifier);
    if (!rapid || !e.cancelable) return;
    e.preventDefault();
    // Cancelling touchend removes Safari's compatibility click. Restore it
    // only for a real tap. Joystick, action and drag already use pointerdown.
    if (!start || e.changedTouches.length !== 1 ||
        Math.hypot(start.clientX-end.clientX, start.clientY-end.clientY) > 10) return;
    const target = e.target.closest("button, input, textarea, select, a, canvas, [role=button]") || e.target;
    if (!target.isConnected || !target.contains(document.elementFromPoint(end.clientX,end.clientY))) return;
    if (target.matches("input,textarea,select")) target.focus();
    else if (target.onclick || target.matches("button,a,[role=button]")) target.click();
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
