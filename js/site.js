// Menu, photo viewer and moves between pages. Without this script the plain links still work.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, from = document) => from.querySelector(s);
const $$ = (s, from = document) => [...from.querySelectorAll(s)];

/* Home: one whole photograph with its words at a time. */
const act = $(".scenes");
if (act) {
  const set = $(".set", act), scenes = $$(".scene", act), n = scenes.length, onward = $(".onward", act);
  const touch = matchMedia("(hover: none) and (pointer: coarse)");
  const names = scenes.map((s, i) => i === n - 1 ? "About" : $("h1,h2", s).textContent);
  let at = -1;
  const show = i => {
    i = Math.max(0, Math.min(n - 1, i));
    if (i === at) return;
    at = i;
    scenes.forEach((s, k) => s.classList.toggle("on", k === i));
    document.body.classList.toggle("up", i === n - 1);
    onward.innerHTML = i === n - 1 ? "Back to the start" : `<span>Next:</span> ${names[i + 1]}`;
    try { sessionStorage.setItem("scene", i); } catch {}
  };
  const step = () => (act.offsetHeight - set.offsetHeight) / n;
  const read = () => { if (!touch.matches) show(Math.floor(-act.getBoundingClientRect().top / step())); };
  // On a computer the scroll position chooses the scene; on a touch screen nothing scrolls, so it is simply shown.
  const go = i => {
    if (!touch.matches) scrollTo({ top: i ? act.getBoundingClientRect().top + scrollY + (i + .3) * step() : 0, behavior: "instant" });
    show(i);
  };
  onward.hidden = false;
  onward.addEventListener("click", () => go(at === n - 1 ? 0 : at + 1));
  scenes.forEach((s, i) => s.addEventListener("focusin", () => { if (i !== at) go(i); }));
  addEventListener("scroll", read, { passive: true });
  addEventListener("resize", read);
  addEventListener("keydown", e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || $("dialog[open]")) return;
    const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key]
      ?? (e.key === " " && !e.target.closest("button,a") ? (e.shiftKey ? -1 : 1) : 0);
    if (!d || at + d < 0 || at + d >= n) return;
    e.preventDefault(); go(at + d);
  });
  // One swipe, up or sideways, turns exactly one scene, however hard the flick.
  let from = null;
  set.addEventListener("touchstart", e => { from = touch.matches && e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  set.addEventListener("touchmove", e => {
    if (!touch.matches || e.touches.length > 1) { from = null; return; }
    if (e.cancelable) e.preventDefault();
    if (!from) return;
    const x = from.clientX - e.touches[0].clientX, y = from.clientY - e.touches[0].clientY, d = Math.abs(x) > Math.abs(y) ? x : y;
    if (Math.abs(d) > 28) { from = null; go(at + Math.sign(d)); }
  }, { passive: false });
  // A trackpad or mouse on a tablet: one push, one scene.
  let quiet = 0;
  set.addEventListener("wheel", e => {
    if (!touch.matches) return;
    e.preventDefault();
    if (e.timeStamp - quiet > 160 && Math.abs(e.deltaY) > 4) go(at + Math.sign(e.deltaY));
    quiet = e.timeStamp;
  }, { passive: false });
  // Coming back from a project returns to that project.
  const back = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  let start = 0;
  try { if (back) start = +sessionStorage.getItem("scene") || 0; } catch {}
  if (!start && location.hash === "#work") start = 1;
  if (touch.matches) show(start); else if (location.hash === "#work" && !back) go(1); else read();
}

/* A play: the photographs change by themselves while the facts stay put. */
const gallery = $(".gallery");
let turn = () => {};
if (gallery && $(".row", gallery)) {
  const frames = $(".frames", gallery), all = $$(".photo", frames), marks = $$(".line i", gallery), pause = $(".pause", gallery), count = $(".row p", gallery);
  let at = 0, auto = !calm, seen = true;
  // It waits while the photographs are off screen, the tab is hidden, or the menu or full screen is open.
  const state = () => {
    gallery.classList.toggle("playing", auto);
    gallery.classList.toggle("waiting", auto && (!seen || document.hidden || !!$("dialog[open]")));
    pause.textContent = auto ? "Pause" : "Play";
    count.setAttribute("aria-live", auto ? "off" : "polite");
  };
  turn = i => {
    at = (i + all.length) % all.length;
    all.forEach((p, k) => p.classList.toggle("on", k === at));
    marks.forEach((m, k) => { m.classList.toggle("past", k < at); m.classList.toggle("now", k === at); });
    count.textContent = `${at + 1} / ${all.length}`;
  };
  // Moving by hand stops the automatic change; Play starts it again.
  const byHand = i => { auto = false; state(); turn(i); };
  $(".line", gallery).addEventListener("animationend", async () => {
    const next = $("img", all[(at + 1) % all.length]), from = at;
    next.loading = "eager";
    await next.decode().catch(() => {});
    if (auto && at === from) turn(at + 1);
  });
  pause.addEventListener("click", () => { auto = !auto; state(); });
  $(".prev", gallery).addEventListener("click", () => byHand(at - 1));
  $(".following", gallery).addEventListener("click", () => byHand(at + 1));
  addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey || $("dialog[open]")) return;
    if (e.key === "ArrowRight") byHand(at + 1);
    if (e.key === "ArrowLeft") byHand(at - 1);
  });
  let from = null;
  frames.addEventListener("touchstart", e => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  frames.addEventListener("touchmove", e => {
    if (!from || e.touches.length > 1) { from = null; return; }
    const x = from.clientX - e.touches[0].clientX, y = from.clientY - e.touches[0].clientY;
    if (Math.abs(x) > 28 && Math.abs(x) > Math.abs(y)) { from = null; byHand(at + Math.sign(x)); }
  }, { passive: true });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; state(); }, { threshold: .3 }).observe(frames);
  document.addEventListener("visibilitychange", state);
  new MutationObserver(state).observe(document.body, { subtree: true, attributeFilter: ["open"] });
  turn(0); state();
}

/* The menu: a follow spot finds each photograph in the dark. */
const menu = $("#menu"), stage = $(".stage", menu), items = $$(".list a", menu), shots = $$(".stage span", menu);
const opener = $(".menu-button");
const spot = { x: 0, y: 0, tx: 0, ty: 0, frame: 0 };
let sweep = [];
let lit = -1, layer = 0;
const light = (i, still = false) => {
  if (i === lit && !still) return;
  const before = lit;
  lit = i;
  items.forEach((a, n) => a.classList.toggle("on", n === i));
  const shot = shots[i];
  shot.classList.add("on"); shot.style.zIndex = ++layer;
  const settle = () => { if (lit === i) shots.forEach((s, n) => s.classList.toggle("on", n === i)); };
  if (still || calm || before < 0 || !shot.animate) return settle();
  // The light opens onto the next photograph from the side of its title, while the last one dims beneath it.
  const row = items[i].getBoundingClientRect(), disc = stage.getBoundingClientRect(), below = disc.top > row.bottom;
  const at = below ? "50% 0%" : `0% ${Math.max(0, Math.min(100, (row.top + row.height / 2 - disc.top) / disc.height * 100))}%`;
  const time = { duration: 850, easing: "cubic-bezier(.3,.6,.15,1)" };
  shots[before].animate([{ opacity: 1 }, { opacity: .25 }], time);
  shot.animate([{ clipPath: `circle(0% at ${at})`, opacity: .4 }, { clipPath: `circle(145% at ${at})`, opacity: 1 }], time).finished.then(settle, () => {});
};
const move = () => {
  const k = calm ? 1 : .14;
  spot.x += (spot.tx - spot.x) * k; spot.y += (spot.ty - spot.y) * k;
  for (const [k, v] of [["--mx", spot.x + "px"], ["--my", spot.y + "px"], ["--r", home[2] + "px"]]) stage.style.setProperty(k, v);
  spot.frame = Math.abs(spot.tx - spot.x) + Math.abs(spot.ty - spot.y) > .5 ? requestAnimationFrame(move) : 0;
};
const aim = (x, y) => { spot.tx = x; spot.ty = y; if (!spot.frame) spot.frame = requestAnimationFrame(move); };
// Where the light rests, and how wide it is: beside the titles, or below them on a phone.
let home = [0, 0, 0];
const rest = () => {
  const list = $(".list", menu).getBoundingClientRect(), floor = $(".other", menu).getBoundingClientRect().top;
  if (innerWidth > 760) return [innerWidth * .71, 58 + (floor - 58) / 2, Math.min(innerWidth * .225, (floor - 58) / 2 - 6)];
  const r = Math.max(60, Math.min(innerWidth * .42, (floor - list.bottom) / 2 - 6));
  return [innerWidth * .5, floor - r - 6, r];
};
// The light follows the pointer, but never far enough to cover the titles or leave the stage.
const follow = (px, py) => {
  const [x, y, r] = home, room = Math.max(0, innerWidth - r - 16 - x);
  aim(x + room * Math.max(0, Math.min(1, (px - x) / room || 0)), y + (py - innerHeight / 2) / innerHeight * r * .5);
};
const stopSweep = () => { sweep.forEach(clearTimeout); sweep = []; };
const current = Math.max(0, items.findIndex(a => a.hasAttribute("aria-current")));
opener.addEventListener("click", () => {
  menu.showModal();
  document.documentElement.classList.add("held");
  home = rest();
  [spot.x, spot.y] = [spot.tx, spot.ty] = home;
  move(); light(current, true);
  // On touch screens nothing hovers, so the light passes over the list once.
  if (!calm && !matchMedia("(hover: hover)").matches)
    sweep = [...items.keys(), current].map((n, i) => setTimeout(() => light(n), 700 + i * 800));
});
menu.addEventListener("pointermove", e => { if (e.pointerType === "mouse") follow(e.clientX, e.clientY); });
items.forEach((a, i) => {
  a.addEventListener("pointerenter", () => { stopSweep(); light(i); });
  a.addEventListener("focus", () => {
    if (!a.matches(":focus-visible")) return;
    stopSweep(); light(i); aim(home[0], home[1]);
  });
});
// A finger sliding over the titles lights each one; a tap opens it.
$(".list", menu).addEventListener("touchmove", e => {
  const t = e.touches[0], i = items.indexOf(document.elementFromPoint(t.clientX, t.clientY)?.closest(".list a"));
  stopSweep();
  if (i >= 0) light(i);
}, { passive: true });
addEventListener("resize", () => { if (menu.open) { home = rest(); aim(home[0], home[1]); } });
$(".close", menu).addEventListener("click", () => menu.close());
menu.addEventListener("close", () => { stopSweep(); document.documentElement.classList.remove("held"); });

/* Full screen: any photograph on a play page. */
const photos = $$(".frames img");
if (photos.length) {
  const viewer = document.createElement("dialog");
  viewer.className = "viewer";
  viewer.setAttribute("aria-label", "Photographs");
  viewer.innerHTML = `<div class="bar top-bar"><button type="button" class="plain close">Close</button></div>
    <div class="shot"></div>
    <div class="bar bottom-bar"><button type="button" class="plain prev">Previous</button><p aria-live="polite"></p><button type="button" class="plain following">Next</button></div>`;
  document.body.append(viewer);
  const shot = $(".shot", viewer), many = photos.length > 1;
  let at = 0, opener = null;
  const show = i => {
    at = (i + photos.length) % photos.length;
    const img = photos[at].cloneNode();
    for (const a of ["class", "tabindex", "role", "aria-label", "fetchpriority"]) img.removeAttribute(a);
    img.loading = "eager";
    if (img.srcset) img.sizes = "100vw";
    shot.replaceChildren(img);
    $("p", viewer).textContent = `${at + 1} / ${photos.length}`;
    if (many) for (const k of [1, -1]) photos[(at + k + photos.length) % photos.length].loading = "eager";
  };
  if (!many) $$(".prev, .following", viewer).forEach(b => b.style.visibility = "hidden");
  const open = (i, from) => { opener = from; show(i); viewer.showModal(); document.documentElement.classList.add("held"); };
  photos.forEach((p, i) => {
    p.classList.add("enlarge"); p.tabIndex = 0; p.setAttribute("role", "button");
    p.setAttribute("aria-label", "Open full screen: " + p.alt);
    p.addEventListener("click", () => open(i, null));
    p.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(i, null); } });
  });
  $$(".wall button").forEach((b, i) => b.addEventListener("click", () => open(i, b)));
  $(".close", viewer).addEventListener("click", () => viewer.close());
  $(".prev", viewer).addEventListener("click", () => show(at - 1));
  $(".following", viewer).addEventListener("click", () => show(at + 1));
  viewer.addEventListener("close", () => {
    document.documentElement.classList.remove("held");
    turn(at);
    (opener || photos[at]).focus({ preventScroll: true });
  });
  viewer.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft" && many) show(at - 1);
    if (e.key === "ArrowRight" && many) show(at + 1);
  });
  // Tap the right side for the next photograph, the left side for the one before; swipe sideways, or down to close.
  let from = null, moved = false;
  const tap = x => { if (many) show(at + (x > innerWidth * .4 ? 1 : -1)); };
  shot.addEventListener("click", e => tap(e.clientX));
  shot.addEventListener("touchstart", e => { moved = false; from = e.touches.length === 1 && (visualViewport?.scale ?? 1) < 1.05 ? e.touches[0] : null; }, { passive: true });
  shot.addEventListener("touchmove", e => {
    if (!from || e.touches.length > 1) { from = null; return; }
    const x = from.clientX - e.touches[0].clientX, y = from.clientY - e.touches[0].clientY;
    if (Math.hypot(x, y) > 10) moved = true;
    if (Math.abs(x) > 28 && Math.abs(x) > Math.abs(y)) { from = null; if (many) show(at + Math.sign(x)); }
    else if (y < -90) { from = null; viewer.close(); }
  }, { passive: true });
  // Browsers can swallow the first tap after a flick, so a tap is read from the touch itself.
  shot.addEventListener("touchend", e => {
    if (from && !moved && e.cancelable) { e.preventDefault(); tap(from.clientX); }
    from = null;
  });
}

addEventListener("pageshow", e => { if (e.persisted && menu.open) menu.close(); });

$(".print")?.addEventListener("click", () => print());
