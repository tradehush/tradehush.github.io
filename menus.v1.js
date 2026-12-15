(() => {
  if (!HTMLElement.prototype.showPopover) return;
  const en = document.documentElement.lang === "en";
  const controls = new WeakMap();
  let active;
  const eligible = select => !select.multiple && select.size <= 1 && !select.closest("[data-native-select]");

  function update(select, button) {
    button.textContent = select.selectedOptions[0]?.label || (en ? "Select…" : "Выбрать…");
    button.disabled = select.matches(":disabled");
    const label = select.getAttribute("aria-label") || [...select.labels].map(node => {
      const copy = node.cloneNode(true);
      copy.querySelectorAll("select,button").forEach(control => control.remove());
      return copy.textContent.trim();
    }).filter(Boolean).join(" ");
    if (label) button.setAttribute("aria-label", label + " · " + button.textContent);
    else button.removeAttribute("aria-label");
    if (select.hasAttribute("aria-labelledby")) {
      button.setAttribute("aria-labelledby", select.getAttribute("aria-labelledby"));
    }
  }

  function close(restore = false) {
    if (!active) return;
    const { button, panel } = active;
    active = null;
    panel.hidePopover();
    panel.remove();
    button.setAttribute("aria-expanded", "false");
    button.removeAttribute("aria-controls");
    if (restore && button.isConnected) button.focus({ preventScroll: true });
  }

  function open(select, button, last = false) {
    if (active?.select === select) return close(true);
    close();
    update(select, button);
    if (button.disabled) return;
    const panel = document.createElement("div");
    panel.className = "th-select-panel";
    panel.popover = "manual";
    panel.setAttribute("role", "listbox");
    panel.id = "th-list-" + (++open.count);
    panel.setAttribute("aria-label", button.getAttribute("aria-label") || button.textContent);
    button.setAttribute("aria-controls", panel.id);
    button.setAttribute("aria-expanded", "true");
    const choices = [];
    let lastGroup;
    for (const [index, option] of [...select.options].entries()) {
      if (option.hidden || option.parentElement.hidden) continue;
      const group = option.closest("optgroup");
      if (group && group !== lastGroup) {
        const heading = document.createElement("div");
        heading.className = "th-select-group";
        heading.textContent = group.label;
        panel.append(heading);
      }
      lastGroup = group;
      const choice = document.createElement("button");
      choice.type = "button";
      choice.tabIndex = -1;
      choice.className = "th-select-option";
      choice.setAttribute("role", "option");
      choice.setAttribute("aria-selected", String(option.selected));
      choice.textContent = option.label;
      choice.disabled = option.disabled || Boolean(group?.disabled);
      choice.onclick = () => {
        if (select.selectedIndex === index) return close(true);
        select.selectedIndex = index;
        update(select, button);
        close(true);
        select.dispatchEvent(new Event("input", { bubbles: true }));
        select.dispatchEvent(new Event("change", { bubbles: true }));
      };
      panel.append(choice);
      if (!choice.disabled) choices.push(choice);
    }
    if (!choices.length) {
      button.setAttribute("aria-expanded", "false");
      button.removeAttribute("aria-controls");
      return;
    }
    const root = button.closest("dialog[open]") || document.body;
    root.append(panel);
    panel.showPopover();
    active = { select, button, panel };
    const placement = () => {
      const r = button.getBoundingClientRect();
      const bounds = window.visualViewport;
      const width = bounds?.width ?? innerWidth;
      const top = bounds?.offsetTop ?? 0;
      const left = bounds?.offsetLeft ?? 0;
      const height = bounds?.height ?? innerHeight;
      const w = Math.min(width - 16, Math.max(r.width, 176));
      const below = top + height - r.bottom - 12;
      const above = r.top - top - 12;
      const up = below < 160 && above > below;
      panel.style.width = w + "px";
      panel.style.left = Math.max(left + 8, Math.min(r.left, left + width - w - 8)) + "px";
      panel.style.maxHeight = Math.max(40, Math.min(300, up ? above : below)) + "px";
      panel.style.top = (up ? r.top - panel.offsetHeight - 6 : r.bottom + 6) + "px";
    };
    active.placement = placement;
    placement();
    const chosen = choices.find(item => item.getAttribute("aria-selected") === "true");
    (chosen || choices[last ? choices.length - 1 : 0]).focus({ preventScroll: true });
    if (chosen) panel.scrollTop = Math.max(0, chosen.offsetTop - panel.clientHeight / 2);
    let buffer = "", typedAt = 0;
    panel.onkeydown = event => {
      const keys = ["Escape", "Tab", "ArrowDown", "ArrowUp", "Home", "End"];
      if (!keys.includes(event.key) && (event.key.length !== 1 || event.key === " " || event.metaKey || event.ctrlKey || event.altKey)) return;
      event.stopPropagation();
      if (event.key === "Tab") { close(true); return; }
      event.preventDefault();
      if (event.key === "Escape") return close(true);
      const index = choices.indexOf(document.activeElement);
      const length = choices.length;
      let next;
      if (event.key === "Home") next = choices[0];
      else if (event.key === "End") next = choices[length - 1];
      else if (event.key === "ArrowDown") next = choices[(index + 1) % length];
      else if (event.key === "ArrowUp") next = choices[(index + length - 1) % length];
      else {
        const now = Date.now();
        buffer = (now - typedAt > 650 ? "" : buffer) + event.key.toLocaleLowerCase();
        typedAt = now;
        next = choices.find(item => item.textContent.trim().toLocaleLowerCase().startsWith(buffer));
      }
      if(next){
        next.focus({preventScroll:true});
        if(next.offsetTop<panel.scrollTop || next.offsetTop+next.offsetHeight>panel.scrollTop+panel.clientHeight)panel.scrollTop=Math.max(0,next.offsetTop-panel.clientHeight/2);
      }
    };
  }
  open.count = 0;

  function enhance(select) {
    if (controls.has(select) || !eligible(select)) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "in th-select-button";
    button.setAttribute("aria-haspopup", "listbox");
    button.setAttribute("aria-expanded", "false");
    button.tabIndex = select.tabIndex;
    button.onclick = () => open(select, button);
    button.onkeydown = event => {
      if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
      open(select, button, event.key === "ArrowUp");
    };
    select.insertAdjacentElement("afterend", button);
    select.classList.add("th-select-native");
    select.tabIndex = -1;
    select.addEventListener("focus", () => button.focus());
    select.addEventListener("change", () => update(select, button));
    controls.set(select, button);
    update(select, button);
  }

  const scan = node => {
    if (!(node instanceof Element)) return;
    if (node.matches("select")) enhance(node);
    node.querySelectorAll("select").forEach(enhance);
  };
  scan(document.body);
  new MutationObserver(changes => {
    for (const change of changes) {
      change.addedNodes.forEach(scan);
      const select = change.target instanceof Element ? change.target.closest("select") : change.target.parentElement?.closest("select");
      if (select && controls.has(select)) update(select, controls.get(select));
    }
    if (active && !active.select.isConnected) close();
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled","label","selected","hidden"] });
  // Programmatic select.value changes and form resets do not emit change.
  setInterval(() => {
    if (document.hidden) return;
    document.querySelectorAll("select.th-select-native").forEach(select => {
      const button = controls.get(select);
      if (button && (button.textContent !== (select.selectedOptions[0]?.label || (en ? "Select…" : "Выбрать…")) ||
          button.disabled !== select.matches(":disabled"))) {
        if (active?.select === select) close();
        update(select, button);
      }
    });
  }, 400);
  document.addEventListener("pointerdown", event => {
    if (active && !active.panel.contains(event.target) && !active.button.contains(event.target)) close();
  }, true);
  document.addEventListener("scroll", event => {
    if (active && event.target !== active.panel) active.placement?.();
  }, true);
  window.addEventListener("resize", () => close(true));
  window.visualViewport?.addEventListener("resize", () => close(true));
})();
