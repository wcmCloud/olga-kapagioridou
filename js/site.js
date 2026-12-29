// Menu, photo viewer and moves between pages. Without this script the plain links still work.
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, from = document) => from.querySelector(s);
const $$ = (s, from = document) => [...from.querySelectorAll(s)];

/* A swipe that starts at the side of the screen may be the browser's own Back or Forward. The page never blocks it and
   never acts while it moves: only if the finger lifts normally, so the browser did not take it, may the page answer. */
const side = t => t.clientX < 40 ? -1 : t.clientX > innerWidth - 30 ? 1 : 0;
const across = (a, b) => { const x = b.clientX - a.clientX, y = b.clientY - a.clientY; return Math.abs(x) > 40 && Math.abs(x) > 1.5 * Math.abs(y) ? Math.sign(x) : 0; };

/* The two sites share one address, so what this one remembers is kept under its own folder name. */
const folder = p => p.slice(0, p.lastIndexOf("/") + 1), file = p => p.slice(p.lastIndexOf("/") + 1) || "index.html";
const memo = {
  put(k, v) { try { sessionStorage.setItem(folder(location.pathname) + k, JSON.stringify(v)); } catch {} },
  take(k) { try { const n = folder(location.pathname) + k, v = JSON.parse(sessionStorage.getItem(n)); sessionStorage.removeItem(n); return v; } catch { return null; } }
};
const arrival = performance.getEntriesByType("navigation")[0]?.type;
let home = null;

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
  };
  const step = () => (act.offsetHeight - set.offsetHeight) / n;
  const read = () => { if (!touch.matches) show(Math.floor(-act.getBoundingClientRect().top / step())); };
  // On a computer the scroll position chooses the scene; on a touch screen nothing scrolls, so it is simply shown.
  const go = i => {
    if (!touch.matches) scrollTo({ top: i ? act.getBoundingClientRect().top + scrollY + (i + .3) * step() : 0, behavior: "instant" });
    show(i);
  };
  onward.hidden = false;
  onward.addEventListener("click", () => { go(at === n - 1 ? 0 : at + 1); settle(); });
  scenes.forEach((s, i) => s.addEventListener("focusin", () => { if (i !== at) go(i); }));
  addEventListener("scroll", read, { passive: true });
  addEventListener("resize", read);
  addEventListener("keydown", e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || $("dialog[open]")) return;
    const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key]
      ?? (e.key === " " && !e.target.closest("button,a") ? (e.shiftKey ? -1 : 1) : 0);
    if (!d || at + d < 0 || at + d >= n) return;
    e.preventDefault(); go(at + d); settle();
  });
  // On the home page itself the name goes straight back to the opening view.
  $$(".home-link").forEach(a => a.addEventListener("click", e => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (history.state?.list) toOpening();
    else { $("#menu").close(); history.replaceState(history.state, "", location.pathname); go(0); }
  }));
  // One swipe, up or sideways, turns exactly one scene, however hard the flick.
  let from = null;
  set.addEventListener("touchstart", e => { from = touch.matches && e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  set.addEventListener("touchmove", e => {
    if (!touch.matches || e.touches.length > 1) { from = null; return; }
    if (e.cancelable && !(from && side(from))) e.preventDefault();
    if (!from) return;
    const x = from.clientX - e.touches[0].clientX, y = from.clientY - e.touches[0].clientY, d = Math.abs(x) > Math.abs(y) ? x : y;
    if (d === x && side(from)) return;
    if (Math.abs(d) > 28) { from = null; go(at + Math.sign(d)); settle(); }
  }, { passive: false });
  set.addEventListener("touchend", e => { if (from && side(from) === 1 && across(from, e.changedTouches[0]) === -1) go(at + 1); from = null; });
  set.addEventListener("touchcancel", () => { from = null; });
  // A trackpad or mouse on a tablet: one push, one scene.
  let quiet = 0;
  set.addEventListener("wheel", e => {
    if (!touch.matches) return;
    e.preventDefault();
    if (e.timeStamp - quiet > 160 && Math.abs(e.deltaY) > 4) { go(at + Math.sign(e.deltaY)); settle(); }
    quiet = e.timeStamp;
  }, { passive: false });
  const start = location.hash === "#work" ? 1 : 0;
  if (touch.matches) show(start); else if (start && arrival !== "back_forward") go(start); else read();
  home = { go, get at() { return at; } };
}

/* A play: the photographs change by themselves while the facts stay put. */
const gallery = $(".gallery");
let turn = () => {};
if (gallery && $(".row", gallery)) {
  const frames = $(".frames", gallery), all = $$(".photo", frames), marks = $$(".strip button", gallery), pause = $(".pause", gallery), count = $(".row p", gallery);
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
    marks.forEach((m, k) => { m.classList.toggle("now", k === at); m.setAttribute("aria-current", k === at); });
    count.textContent = `Photo ${at + 1} of ${all.length}`;
  };
  // Moving by hand stops the automatic change; Play starts it again.
  const byHand = i => { auto = false; state(); turn(i); };
  $(".strip", gallery).addEventListener("animationend", async () => {
    const next = $("img", all[(at + 1) % all.length]), from = at;
    next.loading = "eager";
    await next.decode().catch(() => {});
    if (auto && at === from) turn(at + 1);
  });
  marks.forEach((m, k) => m.addEventListener("click", () => byHand(k)));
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
    if (Math.abs(x) > 28 && Math.abs(x) > Math.abs(y) && !side(from)) { from = null; byHand(at + Math.sign(x)); }
  }, { passive: true });
  frames.addEventListener("touchend", e => { if (from && side(from) === 1 && across(from, e.changedTouches[0]) === -1) byHand(at + 1); from = null; });
  frames.addEventListener("touchcancel", () => { from = null; });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; state(); }, { threshold: .3 }).observe(frames);
  document.addEventListener("visibilitychange", state);
  new MutationObserver(state).observe(document.body, { subtree: true, attributeFilter: ["open"] });
  turn(0); state();
}

/* The menu: pointing at a photograph opens its panel; css/style.css does the rest. */
const menu = $("#menu"), panels = $$(".panels li", menu);
const pick = li => panels.forEach(p => p.classList.toggle("on", p === li));
const here = panels.find(p => $("[aria-current]", p)) || panels[0];
pick(here);
const openMenu = (li, back) => {
  pick(li);
  menu.classList.toggle("back", back);
  if (!menu.open) menu.showModal();
  document.documentElement.classList.add("held");
};
$(".menu-button").addEventListener("click", () => openMenu(here, false));
panels.forEach(li => {
  li.addEventListener("pointerenter", () => { if (matchMedia("(hover:hover)").matches) pick(li); });
  li.addEventListener("focusin", () => { if ($("a", li).matches(":focus-visible")) pick(li); });
});
menu.addEventListener("keydown", e => {
  const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
  if (!d) return;
  e.preventDefault();
  const on = panels.findIndex(p => p.classList.contains("on"));
  const next = panels[(on + d + panels.length) % panels.length];
  $("a", next).focus(); pick(next);
});
$(".close", menu).addEventListener("click", () => menu.close());
menu.addEventListener("close", () => { document.documentElement.classList.remove("held"); if (history.state?.list) { history.replaceState({ ...history.state, menu: null }, ""); settle(); } });

/* Going back. From any play, back leads to the open menu if the play was chosen there, and otherwise to the opening view of
   the home page. Nothing else ever lies underneath. history.state: n = steps from the opening view (0), list = the home page
   with its menu open (1), menu = which item was chosen. A play replaces the play before it instead of adding a step. */
const page = file(location.pathname), local = location.protocol === "file:"; // opened from a folder, a page may not name another as its address
let leaving = false, was = history.state?.n;
function toOpening() { if (!leaving) { leaving = true; setTimeout(() => history.back(), 0); } }
// The menu closed again is the opening view: do not keep two of them.
function settle() { if (home && history.state?.list && home.at === 0 && !menu.open) toOpening(); }
const restore = () => {
  let s = history.state;
  const before = was;
  was = s?.n;
  // This step belongs to another page than the one on show: load that one.
  if (file(location.pathname) !== page) { location.reload(); return; }
  if (!home) { if (menu.open) menu.close(); return; }
  if (s?.n == null) return;
  history.scrollRestoration = "manual";
  if (s.list) {
    const last = memo.take("list"); // another play was opened since, without returning here
    if (last) history.replaceState(s = { ...s, menu: last.menu ? panels.findIndex(p => $("a", p).getAttribute("href") === last.file) : null }, "");
  }
  home.go(0);
  if (s.list && s.menu != null) { openMenu(panels[s.menu] || here, true); menu.tabIndex = -1; menu.focus(); }
  else if (menu.open) menu.close();
  else if (before !== 0) settle();
};
addEventListener("popstate", () => { leaving = false; restore(); });
addEventListener("pageshow", e => { leaving = false; if (e.persisted) { was = undefined; restore(); } });
// The short fade between two pages sits on top of the new one: hand a click made meanwhile to what is under it.
addEventListener("click", e => {
  if (!e.isTrusted || e.target !== document.documentElement) return;
  const until = performance.now() + 600;
  (function look() {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (el && el !== document.documentElement) el.dispatchEvent(new MouseEvent("click", e));
    else if (performance.now() < until) requestAnimationFrame(look);
  })();
});
const steps = memo.take("next");
if (arrival === "navigate" && steps != null) history.replaceState({ n: steps }, "");
was = undefined;
if (arrival !== "navigate") restore();
// Someone who came straight to a play gets the home page underneath it, at their first tap: browsers ignore steps added sooner.
const ground = () => {
  if (home || local || history.state?.n != null || navigator.userActivation?.isActive === false) return;
  const at = location.href;
  history.scrollRestoration = "manual"; // the home page is not to open as far down as this one was read
  history.replaceState({ n: 0 }, "", "index.html");
  history.pushState({ n: 1 }, "", at);
  history.scrollRestoration = "auto";
  was = 1;
};
for (const t of ["pointerup", "touchend", "keydown", "click"]) addEventListener(t, ground, { capture: true, passive: true });

document.addEventListener("click", e => {
  const a = e.target.closest?.("a[href]");
  if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const to = new URL(a.href), f = file(to.pathname), inMenu = menu.contains(a);
  if (to.origin !== location.origin || folder(to.pathname) !== folder(location.pathname)) return;
  if (f === page) {
    if (inMenu) { e.preventDefault(); menu.close(); }
    else if (to.hash && !home) { e.preventDefault(); const s = history.state; location.replace(to); history.replaceState(s, ""); } // no extra step
    return;
  }
  const row = inMenu ? panels.indexOf(a.closest("li")) : null;
  a.blur(); // a page kept in memory would otherwise pick this link again on return
  if (home) {
    history.scrollRestoration = "manual"; // restore() shows the opening view
    if (inMenu && !history.state?.list) {
      history.replaceState({ n: 0 }, "");
      history.pushState({ n: 1, list: true }, "");
      history.scrollRestoration = "manual";
    }
    const list = !!history.state?.list;
    history.replaceState(list ? { n: 1, list, menu: row } : { n: 0 }, "");
    memo.take("list");
    memo.put("next", list ? 2 : 1);
    return;
  }
  const n = history.state?.n;
  if (f === "index.html") {
    if (!(n > 0)) return;
    // Return to the opening view that is already there instead of adding another one.
    e.preventDefault();
    const other = setTimeout(() => location.assign(to), 900);
    addEventListener("pagehide", () => clearTimeout(other), { once: true });
    history.go(-n);
  } else if (n === 1 && inMenu && !local) {
    // This step becomes the home page with its menu open, and the new play goes on top.
    memo.take("list");
    memo.put("next", 2);
    history.scrollRestoration = "manual";
    history.replaceState({ n: 1, list: true, menu: row }, "", "index.html");
  } else if (n > 0) {
    // From one play straight to another: the new one takes its place.
    e.preventDefault();
    if (n > 1) memo.put("list", { file: f, menu: inMenu });
    memo.put("next", n);
    location.replace(to);
  }
});

// Home and About: a swipe in from the left shows the menu, whenever the browser has not used it to go back.
if (document.body.matches(".home, .lit")) {
  let from = null;
  addEventListener("touchstart", e => { from = e.touches.length === 1 && side(e.touches[0]) === -1 && !$("dialog[open]") && (visualViewport?.scale ?? 1) < 1.05 ? e.touches[0] : null; }, { passive: true });
  addEventListener("touchend", e => { if (from && across(from, e.changedTouches[0]) === 1) openMenu(here, false); from = null; }, { passive: true });
  addEventListener("touchcancel", () => { from = null; }, { passive: true });
}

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
  let at = 0;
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
  const open = i => { show(i); viewer.showModal(); document.documentElement.classList.add("held"); };
  photos.forEach((p, i) => {
    p.classList.add("enlarge"); p.tabIndex = 0; p.setAttribute("role", "button");
    p.setAttribute("aria-label", "Open full screen: " + p.alt);
    p.addEventListener("click", () => open(i));
    p.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(i); } });
  });
  $(".close", viewer).addEventListener("click", () => viewer.close());
  $(".prev", viewer).addEventListener("click", () => show(at - 1));
  $(".following", viewer).addEventListener("click", () => show(at + 1));
  viewer.addEventListener("close", () => {
    document.documentElement.classList.remove("held");
    turn(at);
    photos[at].focus({ preventScroll: true });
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
    if (Math.abs(x) > 28 && Math.abs(x) > Math.abs(y)) { if (side(from)) return; from = null; if (many) show(at + Math.sign(x)); }
    else if (y < -90) { from = null; viewer.close(); }
  }, { passive: true });
  // Browsers can swallow the first tap after a flick, so a tap is read from the touch itself.
  shot.addEventListener("touchend", e => {
    if (from && !moved && e.cancelable) { e.preventDefault(); tap(from.clientX); }
    else if (from && many && side(from) === 1 && across(from, e.changedTouches[0]) === -1) show(at + 1);
    from = null;
  });
  shot.addEventListener("touchcancel", () => { from = null; });
}

$(".print")?.addEventListener("click", () => print());
