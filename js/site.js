// Menu, photo viewer and moves between pages. Without this script the plain links still work.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, from = document) => from.querySelector(s);
const $$ = (s, from = document) => [...from.querySelectorAll(s)];

/* Scenes: the scroll position chooses one whole photograph with its words. */
const act = $(".scenes");
let go = () => {};
if (act) {
  const set = $(".set", act), scenes = $$(".scene", act), n = scenes.length, home = document.body.classList.contains("home");
  let at = 0;
  const marks = document.createElement("div");
  marks.className = "marks"; marks.setAttribute("role", "group"); marks.setAttribute("aria-label", "Go to photograph");
  scenes.forEach((s, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.setAttribute("aria-label", `${i + 1} of ${n}`);
    b.addEventListener("click", () => go(i));
    marks.append(b);
    s.addEventListener("focusin", () => { if (i !== at) go(i); });
  });
  set.append(marks);
  const source = i => $("img", scenes[i])?.getAttribute("src");
  const step = () => (act.offsetHeight - set.offsetHeight) / n;
  const light = i => {
    scenes.forEach((s, k) => {
      // The same photograph with new words stays lit while the words change.
      s.classList.toggle("same", scenes[i] && scenes[at] && i !== at && (k === i || k === at) && source(i) === source(at));
      s.classList.toggle("on", k === i);
    });
    [...marks.children].forEach((b, k) => k === i ? b.setAttribute("aria-current", "true") : b.removeAttribute("aria-current"));
    document.body.classList.toggle("up", home && i === n - 1);
    document.body.classList.toggle("dark-end", i >= n);
    at = i;
  };
  const read = () => {
    const y = -act.getBoundingClientRect().top / step();
    // On project pages the last light goes out before the page moves on, so no photograph slides away.
    const i = !home && y > n - .2 ? n : Math.max(0, Math.min(n - 1, Math.floor(y)));
    if (i !== at) light(i);
  };
  go = i => {
    if (i < 0) return;
    const y = act.getBoundingClientRect().top + scrollY;
    scrollTo({ top: i >= n ? y + act.offsetHeight : i ? y + (i + .3) * step() : 0, behavior: "instant" });
    read();
  };
  addEventListener("scroll", read, { passive: true });
  addEventListener("resize", read);
  addEventListener("keydown", e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || $("dialog[open]") || at >= n) return;
    const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key]
      ?? (e.key === " " && !e.target.closest("button,a,[role=button]") ? (e.shiftKey ? -1 : 1) : 0);
    if (!d || at + d < 0 || (home && at + d >= n)) return;
    e.preventDefault(); go(at + d);
  });
  light(0); read();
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
const photos = document.body.classList.contains("home") ? [] : $$(".scene img").filter((p, i, all) => !i || p.getAttribute("src") !== all[i - 1].getAttribute("src"));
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
  viewer.addEventListener("close", () => { document.documentElement.classList.remove("held"); photos[at].focus({ preventScroll: true }); });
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
