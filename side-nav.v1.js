(() => {
  const nav = document.getElementById("mainnav");
  if (!nav) return;
  const root = document.documentElement;
  const mobile = matchMedia("(max-width: 920px)");
  const en = root.lang === "en";
  const handle = document.createElement("button");
  handle.type = "button";
  handle.id = "th-nav-handle";
  handle.setAttribute("aria-label", en ? "Open sections" : "Открыть разделы");
  handle.setAttribute("aria-controls", nav.id);
  handle.setAttribute("aria-expanded", "false");

  const backdrop = document.createElement("div");
  backdrop.id = "th-nav-backdrop";
  backdrop.setAttribute("aria-hidden", "true");
  const header = document.createElement("div");
  header.className = "th-nav-heading";
  const title = document.createElement("strong");
  title.textContent = nav.getAttribute("aria-label") || (en ? "Sections" : "Разделы");
  const dismiss = document.createElement("button");
  dismiss.className = "btn ghost";
  dismiss.type = "button";
  dismiss.textContent = "×";
  dismiss.setAttribute("aria-label", en ? "Close sections" : "Закрыть разделы");
  header.append(title, dismiss);
  nav.prepend(header);
  nav.before(handle, backdrop);

  function setOpen(open, restoreFocus = false) {
    const active = mobile.matches && open;
    root.toggleAttribute("data-th-side-open", active);
    handle.setAttribute("aria-expanded", String(active));
    if (!active && restoreFocus && mobile.matches) handle.focus({ preventScroll: true });
    nav.inert = mobile.matches && !active;
    if (active) {
      nav.scrollTop = 0;
      dismiss.focus({ preventScroll: true });
    } else {
      const menu = nav.querySelector(".nav-menu .menu");
      if (menu) {
        menu.hidden = true;
        menu.parentElement.querySelector("[data-act='menu']")?.setAttribute("aria-expanded", "false");
      }
    }
  }

  handle.addEventListener("click", () => setOpen(true));
  dismiss.addEventListener("click", () => setOpen(false, true));
  backdrop.addEventListener("click", () => setOpen(false, true));
  mobile.addEventListener("change", () => setOpen(false));
  window.addEventListener("click", event => {
    if (!root.hasAttribute("data-th-side-open")) return;
    const action = event.target.closest?.("#mainnav button");
    if (!action || action === dismiss || action.matches('[data-act="menu"]')) return;
    setTimeout(() => setOpen(false, nav.contains(document.activeElement)), 0);
  }, true);
  window.addEventListener("keydown", event => {
    if (!root.hasAttribute("data-th-side-open")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false, true);
    }
    if (event.key !== "Tab") return;
    const buttons = [...nav.querySelectorAll("button:not(:disabled)")].filter(button => button.getClientRects().length);
    const edge = event.shiftKey ? buttons.at(-1) : buttons[0];
    if (!nav.contains(document.activeElement) ||
        document.activeElement === (event.shiftKey ? buttons[0] : buttons.at(-1))) {
      event.preventDefault();
      edge?.focus();
    }
  }, true);
  const gate = document.getElementById("gate");
  if (gate) new MutationObserver(() => { if (!gate.hidden) setOpen(false); })
    .observe(gate, { attributes: true, attributeFilter: ["hidden"] });
  root.setAttribute("data-th-side-nav", "");
  setOpen(false);
})();
