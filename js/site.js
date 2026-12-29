// Menu, photo viewer and moves between pages. Without this script the plain links still work.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, from = document) => from.querySelector(s);
const $$ = (s, from = document) => [...from.querySelectorAll(s)];

/* The header steps aside on the way down and comes back on the way up. */
const top_ = $(".top");
let last = scrollY;
const header = () => {
  const y = Math.max(0, scrollY);
  top_.classList.toggle("solid", y > 60);
  if (Math.abs(y - last) > 6 || y < 60) {
    top_.classList.toggle("away", y > last && y > 160);
    last = y;
  }
};
addEventListener("scroll", header, { passive: true });
top_.addEventListener("focusin", () => top_.classList.remove("away"));
header();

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
  const [x, y, r] = home;
  for (const [k, v] of [["--mx", spot.x + "px"], ["--my", spot.y + "px"], ["--r", r + "px"],
    ["--dx", Math.max(-1, Math.min(1, (spot.x - x) / r))], ["--dy", Math.max(-1, Math.min(1, (spot.y - y) / r))]]) stage.style.setProperty(k, v);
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
const photos = $$(".hero img, .photos img");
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
    img.loading = "eager"; img.removeAttribute("fetchpriority");
    if (img.srcset) img.sizes = "100vw";
    shot.replaceChildren(img);
    $("p", viewer).textContent = `${at + 1} of ${photos.length}`;
  };
  // Grows the photograph out of its place on the page, and back again.
  const morph = (from, change, to) => {
    if (calm || !document.startViewTransition) return change();
    $$(".hero img").forEach(h => h.style.viewTransitionName = "none");
    from().style.viewTransitionName = "photo";
    const t = document.startViewTransition(() => {
      from().style.viewTransitionName = "none";
      change();
      to().style.viewTransitionName = "photo";
    });
    t.finished.finally(() => {
      photos.forEach(p => p.style.viewTransitionName = "");
      const s = $("img", shot); if (s) s.style.viewTransitionName = "";
    });
  };
  const inside = () => $("img", shot);
  const close = () => {
    const page = photos[at];
    page.scrollIntoView({ block: "center", behavior: "instant" });
    morph(inside, () => viewer.close(), () => page);
  };
  photos.forEach((p, i) => {
    const b = document.createElement("button");
    b.type = "button"; b.className = "enlarge";
    b.setAttribute("aria-label", "Enlarge photograph: " + p.alt);
    b.addEventListener("click", () => morph(() => p, () => { show(i); viewer.showModal(); document.documentElement.classList.add("held"); }, inside));
    p.after(b);
  });
  $(".close", viewer).addEventListener("click", close);
  $(".prev", viewer).addEventListener("click", () => show(at - 1));
  $(".following", viewer).addEventListener("click", () => show(at + 1));
  shot.addEventListener("click", e => { if (e.target === shot) close(); });
  viewer.addEventListener("cancel", e => { e.preventDefault(); close(); });
  viewer.addEventListener("close", () => { document.documentElement.classList.remove("held"); $$(".enlarge")[at].focus({ preventScroll: true }); });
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

/* A project's photograph travels with you to its page. */
const reset = () => $$("[data-to] img, .hero img").forEach(i => i.style.viewTransitionName = "");
$$("[data-to]").forEach(a => a.addEventListener("click", e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || calm) return;
  $$(".hero img").forEach(h => h.style.viewTransitionName = "none");
  $("img", a).style.viewTransitionName = "show";
}));
addEventListener("pageshow", e => { if (e.persisted) { reset(); if (menu.open) menu.close(); } });

$(".print")?.addEventListener("click", () => print());
