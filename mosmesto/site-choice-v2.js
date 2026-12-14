(function () {
  "use strict";

  if (!window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return;

  const mobile = matchMedia("(max-width: 700px), (pointer: coarse)");
  let select = null;
  let activeIndex = -1;
  let rows = [];
  let typed = "";
  let typedAt = 0;
  let restoreFocus = true;

  const dialog = document.createElement("dialog");
  dialog.className = "ms-choice";
  dialog.id = "ms-site-choice";
  dialog.setAttribute("aria-labelledby", "ms-choice-title");
  dialog.innerHTML = '<header class="ms-choice-head"><h2 id="ms-choice-title">Выберите вариант</h2>' +
    '<button class="ms-choice-close" type="button" aria-label="Закрыть меню">×</button></header>' +
    '<div class="ms-choice-list" role="listbox" aria-labelledby="ms-choice-title"></div>';
  const list = dialog.querySelector(".ms-choice-list");
  const title = dialog.querySelector("h2");

  function fieldFrom(event) {
    const field = event.target.closest("select");
    return field && !field.multiple && field.size <= 1 &&
      !field.matches(":disabled") && field.options.length ? field : null;
  }

  function fieldTitle(field) {
    const labelled = (field.getAttribute("aria-labelledby") || "").split(/\s+/)
      .map(id => document.getElementById(id)?.textContent.trim()).filter(Boolean).join(" ");
    if (labelled || field.getAttribute("aria-label")) return labelled || field.getAttribute("aria-label");
    const label = field.labels[0]?.cloneNode(true);
    label?.querySelectorAll("select,small,[aria-hidden=true]").forEach(node => node.remove());
    return label?.textContent.trim() || field.title || "Выберите вариант";
  }

  function focusRow(index) {
    if (!rows[index]) return;
    if (rows[activeIndex]) rows[activeIndex].tabIndex = -1;
    activeIndex = index;
    rows[index].tabIndex = 0;
    rows[index].focus({preventScroll: true});
    rows[index].scrollIntoView({block: "nearest"});
  }

  function position() {
    if (!select) return;
    if (mobile.matches) {
      dialog.removeAttribute("style");
      return;
    }
    const rect = select.getBoundingClientRect();
    const width = Math.min(innerWidth - 24, Math.max(rect.width, 240));
    const below = innerHeight - rect.bottom - 20;
    const above = rect.top - 20;
    const opensAbove = below < 240 && above > below;
    dialog.style.width = width + "px";
    dialog.style.left = Math.max(12, Math.min(rect.left, innerWidth - width - 12)) + "px";
    dialog.style.maxHeight = Math.max(100, Math.min(440, opensAbove ? above : below)) + "px";
    dialog.style.top = opensAbove ? "auto" : (rect.bottom + 8) + "px";
    dialog.style.bottom = opensAbove ? (innerHeight - rect.top + 8) + "px" : "auto";
  }

  function close(focus = true) {
    if (!dialog.open) return;
    restoreFocus = focus;
    dialog.close();
  }

  function open(field) {
    if (dialog.open) return;
    select = field;
    rows = [];
    activeIndex = -1;
    typed = "";
    restoreFocus = true;
    title.textContent = fieldTitle(field);
    const entries = document.createDocumentFragment();
    let group = null;
    for (const option of field.options) {
      const parent = option.parentElement;
      const optgroup = parent.tagName === "OPTGROUP" ? parent : null;
      if (option.hidden || optgroup?.hidden) continue;
      if (optgroup && optgroup !== group) {
        const heading = document.createElement("div");
        heading.className = "ms-choice-group";
        heading.setAttribute("role", "presentation");
        heading.textContent = optgroup.label;
        entries.append(heading);
      }
      group = optgroup;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ms-choice-option";
      button.dataset.index = option.index;
      button.setAttribute("role", "option");
      button.setAttribute("aria-selected", String(option.selected));
      button.tabIndex = -1;
      button.disabled = option.disabled || Boolean(optgroup?.disabled);
      const label = document.createElement("span");
      label.textContent = option.label || option.text || "—";
      button.append(label);
      entries.append(button);
      if (!button.disabled) rows.push(button);
    }
    list.replaceChildren(entries);
    field.setAttribute("aria-expanded", "true");
    field.setAttribute("aria-controls", list.id || (list.id = "ms-choice-list"));
    position();
    dialog.showModal();
    list.scrollTop = 0;
    const current = rows.findIndex(row => row.getAttribute("aria-selected") === "true");
    focusRow(Math.max(current, 0));
  }

  function preventNativePicker(event) {
    if (event.button === 0 && fieldFrom(event)) event.preventDefault();
  }

  document.addEventListener("pointerdown", preventNativePicker, true);
  document.addEventListener("mousedown", preventNativePicker, true);
  document.addEventListener("click", event => {
    const field = fieldFrom(event);
    if (!field) return;
    event.preventDefault();
    open(field);
  }, true);
  document.addEventListener("keydown", event => {
    const field = fieldFrom(event);
    if (!field || ![" ", "Enter", "ArrowDown", "ArrowUp"].includes(event.key)) return;
    event.preventDefault();
    open(field);
  }, true);

  dialog.addEventListener("click", event => {
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) close();
      return;
    }
    if (event.target.closest(".ms-choice-close")) { close(); return; }
    const option = event.target.closest(".ms-choice-option");
    if (!option || option.disabled || !select) return;
    const field = select;
    const index = Number(option.dataset.index);
    close();
    if (field.selectedIndex === index) return;
    field.selectedIndex = index;
    field.dispatchEvent(new Event("input", {bubbles: true}));
    field.dispatchEvent(new Event("change", {bubbles: true}));
  });
  dialog.addEventListener("keydown", event => {
    if (!rows.length) return;
    const direction = {ArrowDown: 1, ArrowUp: -1}[event.key];
    if (direction || event.key === "Home" || event.key === "End") {
      event.preventDefault();
      const last = rows.length - 1;
      const next = event.key === "Home" ? 0 : event.key === "End" ? last
        : Math.max(0, Math.min(last, activeIndex + direction));
      focusRow(next);
    } else if (event.key.length === 1 && /\S/.test(event.key) &&
               !event.ctrlKey && !event.altKey && !event.metaKey) {
      const now = Date.now();
      typed = (now - typedAt < 650 ? typed : "") + event.key.toLocaleLowerCase();
      typedAt = now;
      const index = rows.findIndex(row => row.textContent.trim().toLocaleLowerCase().startsWith(typed));
      if (index >= 0) focusRow(index);
    }
  });
  dialog.addEventListener("close", () => {
    if (dialog.open || !select) return;
    const field = select;
    select = null;
    field.removeAttribute("aria-expanded");
    field.removeAttribute("aria-controls");
    if (restoreFocus && field.isConnected) field.focus({preventScroll: true});
  });
  window.addEventListener("hashchange", () => close(false));
  window.addEventListener("resize", position);
  document.body.append(dialog);
})();
