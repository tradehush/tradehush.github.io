(() => {
  const key = "tradehush.hush-position.v1";
  const selector = "#ha .ha-launch";
  const observer = new MutationObserver(attach);
  if (!attach()) observer.observe(document.body, { childList: true });

  function attach() {
    const button = document.querySelector(selector);
    if (!button) return false;
    observer.disconnect();

    const nav = document.querySelector("#mainnav");
    const fab = document.querySelector("#fab");
    const mobile = matchMedia("(max-width: 920px)");
    const viewport = window.visualViewport;
    const en = document.documentElement.lang === "en";
    const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
    const gap = 10;
    let position, press, blockedClick = false;
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
        position = { x: clamp(saved.x, 0, 1), y: clamp(saved.y, 0, 1) };
      }
    } catch {}

    function bounds() {
      const { width, height } = button.getBoundingClientRect();
      if (!width || !height) return null;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const right = left + (viewport?.width ?? document.documentElement.clientWidth);
      const bottom = top + (viewport?.height ?? innerHeight);
      const bar = nav?.getBoundingClientRect();
      const minX = left + gap;
      const minY = Math.max(top, !mobile.matches && bar?.height ? bar.bottom : top) + gap;
      const bottomNav = mobile.matches && !document.documentElement.hasAttribute("data-th-side-nav");
      const floor = bottomNav && bar?.height ? Math.min(bottom, bar.top) : bottom;
      return {
        minX, minY, width, height,
        maxX: Math.max(minX, right - width - gap),
        maxY: Math.max(minY, floor - height - gap),
      };
    }

    function place(x, y, area) {
      x = clamp(x, area.minX, area.maxX);
      y = clamp(y, area.minY, area.maxY);
      const reserved = fab?.getBoundingClientRect();
      if (reserved?.width && reserved.height &&
          x < reserved.right + gap && x + area.width > reserved.left - gap &&
          y < reserved.bottom + gap && y + area.height > reserved.top - gap) {
        y = Math.max(area.minY, reserved.top - area.height - gap);
      }
      const handle = mobile.matches && document.getElementById("th-nav-handle")?.getBoundingClientRect();
      if (handle?.width && x + area.width > handle.left - gap &&
          y < handle.bottom + gap && y + area.height > handle.top - gap) {
        x = Math.max(area.minX, handle.left - area.width - gap);
      }
      button.style.setProperty("--hush-x", x + "px");
      button.style.setProperty("--hush-y", y + "px");
      button.setAttribute("data-hush-position", "");
    }

    function restore() {
      const area = position && bounds();
      if (!area || press?.moved) return;
      place(area.minX + position.x * (area.maxX - area.minX),
        area.minY + position.y * (area.maxY - area.minY), area);
    }

    function save() {
      const area = bounds();
      if (!area) return;
      const rect = button.getBoundingClientRect();
      position = {
        x: clamp((rect.left - area.minX) / (area.maxX - area.minX || 1), 0, 1),
        y: clamp((rect.top - area.minY) / (area.maxY - area.minY || 1), 0, 1),
      };
      try { localStorage.setItem(key, JSON.stringify(position)); } catch {}
    }

    function reset() {
      position = null;
      button.removeAttribute("data-hush-position");
      button.style.removeProperty("--hush-x");
      button.style.removeProperty("--hush-y");
      try { localStorage.removeItem(key); } catch {}
    }

    button.addEventListener("pointerdown", event => {
      if (press || !event.isPrimary || event.button !== 0) return;
      blockedClick = false;
      const rect = button.getBoundingClientRect();
      press = { id: event.pointerId, x: event.clientX, y: event.clientY,
        left: rect.left, top: rect.top, moved: false };
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointermove", event => {
      if (press?.id !== event.pointerId) return;
      const dx = event.clientX - press.x, dy = event.clientY - press.y;
      if (!press.moved && Math.hypot(dx, dy) < 8) return;
      const area = bounds();
      if (!area) return;
      press.moved = true;
      button.setAttribute("data-hush-dragging", "");
      place(press.left + dx, press.top + dy, area);
    });
    function finish(event) {
      if (press?.id !== event.pointerId) return;
      blockedClick = press.moved;
      press = null;
      button.removeAttribute("data-hush-dragging");
      if (blockedClick) save();
    }
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, finish);
    }
    button.addEventListener("click", event => {
      if (blockedClick && event.detail > 0) {
        event.preventDefault();
        event.stopImmediatePropagation();
        blockedClick = false;
      }
    }, true);
    button.addEventListener("contextmenu", event => event.preventDefault());
    button.addEventListener("keydown", event => {
      const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0],
        ArrowUp: [0, -24], ArrowDown: [0, 24] }[event.key];
      if (!event.shiftKey || !step) return;
      const area = bounds();
      if (!area) return;
      event.preventDefault();
      event.stopPropagation();
      const rect = button.getBoundingClientRect();
      place(rect.left + step[0], rect.top + step[1], area);
      save();
    });

    const resetButton = document.createElement("button");
    resetButton.type = "button";
    resetButton.textContent = en ? "Reset HUSH button position" : "Вернуть кнопку HUSH на место";
    resetButton.onclick = reset;
    const hint = document.createElement("small");
    hint.id = "hush-move-help";
    hint.textContent = en ? "Drag the HUSH button, or focus it and use Shift + arrow keys."
      : "Перетащите кнопку HUSH или выделите её и нажмите Shift + стрелку.";
    button.setAttribute("aria-describedby", hint.id);
    document.querySelector("#ha .ha-reset").before(hint, resetButton);

    const geometry = new ResizeObserver(restore);
    for (const item of [button, nav, fab]) if (item) geometry.observe(item);
    window.addEventListener("resize", restore);
    viewport?.addEventListener("resize", restore);
    viewport?.addEventListener("scroll", restore);
    restore();
    return true;
  }
})();
