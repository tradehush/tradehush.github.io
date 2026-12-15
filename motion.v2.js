(() => {
  const pointerMotion = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
  let scene, frame = 0, pointer;

  function reset() {
    cancelAnimationFrame(frame);
    frame = 0;
    scene?.style.removeProperty("--scene-x");
    scene?.style.removeProperty("--scene-y");
    scene = null;
  }

  document.addEventListener("pointermove", event => {
    if (!pointerMotion.matches || document.documentElement.dataset.thMotion==="quiet" || event.pointerType !== "mouse") return;
    const target = event.target.closest?.("[data-th-scene]");
    if (target !== scene) {
      reset();
      scene = target;
    }
    if (!scene) return;
    pointer = { x: event.clientX, y: event.clientY };
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!scene?.isConnected) return;
      const box = scene.getBoundingClientRect();
      if (!box.width || !box.height) return;
      scene.style.setProperty("--scene-x", ((pointer.x - box.left) / box.width - .5) * 13 + "px");
      scene.style.setProperty("--scene-y", ((pointer.y - box.top) / box.height - .5) * 9 + "px");
    });
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", reset);
  window.addEventListener("blur", reset);
  pointerMotion.addEventListener("change", reset);
})();
