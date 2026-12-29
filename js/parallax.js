// Only for browsers without CSS scroll timelines; everywhere else css/style.css does the work.
if (!CSS.supports("animation-timeline: view()") && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const frames = document.querySelectorAll(".frame, .photos figure, .work .text");
  let waiting = false;
  const update = () => {
    waiting = false;
    for (const f of frames) {
      const box = f.getBoundingClientRect();
      const p = f.classList.contains("first") ? -box.top / box.height : (innerHeight - box.top) / (innerHeight + box.height);
      f.style.setProperty("--p", Math.min(1, Math.max(0, p)));
    }
  };
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  addEventListener("scroll", ask, { passive: true });
  addEventListener("resize", ask);
  update();
}
