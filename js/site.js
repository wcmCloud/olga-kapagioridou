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

/* A play: the photograph changes in place while the facts stay put. */
const gallery = $(".gallery");
let turn = () => {};
if (gallery && $(".row", gallery)) {
  const frames = $(".frames", gallery), all = $$(".photo", frames), thumbs = $$(".thumbs button", gallery), strip = $(".thumbs", gallery);
  let at = 0;
  turn = i => {
    at = (i + all.length) % all.length;
    all.forEach((p, k) => p.classList.toggle("on", k === at));
    thumbs.forEach((b, k) => k === at ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"));
    $(".row p", gallery).textContent = `${at + 1} of ${all.length}`;
    const b = thumbs[at];
    strip.scrollTo({ left: b.offsetLeft - strip.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: calm ? "instant" : "smooth" });
  };
  thumbs.forEach((b, i) => b.addEventListener("click", () => turn(i)));
  $(".next-photo", gallery).addEventListener("click", () => turn(at + 1));
  addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey || $("dialog[open]")) return;
    if (e.key === "ArrowRight") turn(at + 1);
    if (e.key === "ArrowLeft") turn(at - 1);
  });
  let from = null;
  frames.addEventListener("touchstart", e => { from = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  frames.addEventListener("touchmove", e => {
    if (!from || e.touches.length > 1) { from = null; return; }
    const x = from.clientX - e.touches[0].clientX, y = from.clientY - e.touches[0].clientY;
    if (Math.abs(x) > 28 && Math.abs(x) > Math.abs(y)) { from = null; turn(at + Math.sign(x)); }
  }, { passive: true });
}

/* The menu: a follow spot finds each photograph in the dark. */
const menu = $("#menu"), stage = $(".stage", menu), items = $$(".list a", menu), shots = $$(".stage img", menu);
const opener = $(".menu-button");
const spot = { x: 0, y: 0, tx: 0, ty: 0, frame: 0 };
let sweep = [];
const light = i => {
  items.forEach((a, n) => a.classList.toggle("on", n === i));
  shots.forEach((s, n) => s.classList.toggle("on", n === i));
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
  if (innerWidth > 760) return [innerWidth * .775, 58 + (floor - 58) / 2, Math.min(innerWidth * .2, (floor - 58) / 2 - 6)];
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
  move(); light(current);
  // On touch screens nothing hovers, so the light passes over the list once.
  if (!calm && !matchMedia("(hover: hover)").matches)
    sweep = [...items.keys(), current].map((n, i) => setTimeout(() => light(n), 500 + i * 700));
});
menu.addEventListener("pointermove", e => { if (e.pointerType === "mouse") follow(e.clientX, e.clientY); });
items.forEach((a, i) => {
  a.addEventListener("pointerenter", () => { stopSweep(); light(i); });
  a.addEventListener("focus", () => {
    if (!a.matches(":focus-visible")) return;
    stopSweep(); light(i); aim(home[0], home[1]);
  });
});
addEventListener("resize", () => { if (menu.open) { home = rest(); aim(home[0], home[1]); } });
$(".close", menu).addEventListener("click", () => menu.close());
menu.addEventListener("close", () => { stopSweep(); document.documentElement.classList.remove("held"); });

/* The viewer: any photograph on a project page, full screen. */
const photos = $$(".frames img");
if (photos.length) {
  const viewer = document.createElement("dialog");
  viewer.className = "viewer";
  viewer.setAttribute("aria-label", "Photographs");
  viewer.innerHTML = `<div class="bar"><p aria-live="polite"></p><button type="button" class="plain close">Close</button></div>
    <div class="shot"></div>
    <div class="bar"><button type="button" class="plain prev">Previous</button><button type="button" class="plain following">Next</button></div>`;
  document.body.append(viewer);
  const shot = $(".shot", viewer);
  let at = 0;
  const show = i => {
    at = (i + photos.length) % photos.length;
    const img = photos[at].cloneNode();
    for (const a of ["class", "tabindex", "role", "aria-label"]) img.removeAttribute(a);
    img.loading = "eager"; img.removeAttribute("fetchpriority");
    if (img.srcset) img.sizes = "100vw";
    shot.replaceChildren(img);
    $("p", viewer).textContent = `${at + 1} of ${photos.length}`;
  };
  const close = () => viewer.close();
  photos.forEach((p, i) => {
    const open = () => { show(i); viewer.showModal(); document.documentElement.classList.add("held"); };
    p.classList.add("enlarge"); p.tabIndex = 0; p.setAttribute("role", "button");
    p.setAttribute("aria-label", "Enlarge photograph: " + p.alt);
    p.addEventListener("click", open);
    p.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
  });
  $(".close", viewer).addEventListener("click", close);
  $(".prev", viewer).addEventListener("click", () => show(at - 1));
  $(".following", viewer).addEventListener("click", () => show(at + 1));
  shot.addEventListener("click", e => { if (e.target === shot) close(); });
  viewer.addEventListener("close", () => { document.documentElement.classList.remove("held"); turn(at); photos[at].focus({ preventScroll: true }); });
  viewer.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft") show(at - 1);
    if (e.key === "ArrowRight") show(at + 1);
  });
  let down = null;
  shot.addEventListener("touchstart", e => { down = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  shot.addEventListener("touchend", e => {
    if (down === null) return;
    const d = e.changedTouches[0].clientX - down;
    if (Math.abs(d) > 45) show(at + (d < 0 ? 1 : -1));
  });
}

addEventListener("pageshow", e => { if (e.persisted && menu.open) menu.close(); });

$(".print")?.addEventListener("click", () => print());
