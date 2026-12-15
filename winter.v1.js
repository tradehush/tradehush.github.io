(() => {
  const root = document.documentElement;
  const en = root.lang === "en";
  const label = (ru, english) => en ? english : ru;
  const storage = "tradehush.winter.v1";
  const outfitOptions = [
    ["none", label("Без аксессуаров", "No accessories")],
    ["hat", label("Колпак", "Santa hat")],
    ["scarf", label("Шарф", "Scarf")],
    ["antlers", label("Рожки", "Reindeer antlers")],
  ];
  const theme = { bg: "#091315", panel: "#142322", ink: "#f6efe0", accent: "#f2cca2", pat: "none" };
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storage)); } catch {}
  const prefs = {
    enabled: saved?.enabled === true,
    snow: saved?.snow !== false,
    visibility: Number.isFinite(saved?.visibility) ? Math.min(100, Math.max(0, saved.visibility)) : 42,
    outfit: outfitOptions.some(([value]) => value === saved?.outfit) ? saved.outfit : "hat",
  };
  window.TradeHushWinter = {
    palette: () => prefs.enabled ? { ...theme } : null,
    appearanceKey: () => prefs.enabled ? "th.winter.look" : "th.look",
  };

  function updateRoot() {
    root.toggleAttribute("data-winter", prefs.enabled);
    root.toggleAttribute("data-winter-snow", prefs.enabled && prefs.snow && prefs.visibility > 0);
    root.dataset.winterOutfit = prefs.outfit;
    root.style.setProperty("--winter-snow", prefs.visibility / 100);
  }
  updateRoot();

  function init() {
    const title = label("Новогодний режим", "Holiday mode");
    const drawer = document.querySelector(".side-foot .menu [data-look], .nav-menu .menu [data-look]");
    const desktop = document.querySelector("#nav-end > [data-look]");
    if (!drawer || !desktop) return;

    const snow = document.createElement("div");
    snow.id = "th-winter-snow";
    snow.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 32; i++) {
      const flake = document.createElement("span");
      flake.style.setProperty("--x", (i * 37 % 101) + "%");
      flake.style.setProperty("--y", (i * 59 % 99) + "%");
      flake.style.setProperty("--size", (7 + i % 6) + "px");
      flake.style.setProperty("--duration", (13 + i * 7 % 14) + "s");
      flake.style.setProperty("--delay", (-i * 11 % 29) + "s");
      snow.append(flake);
    }
    document.body.prepend(snow);

    const dialog = document.createElement("dialog");
    dialog.className = "th-winter-dialog";
    dialog.setAttribute("aria-labelledby", "th-winter-title");
    dialog.innerHTML = `
      <form method="dialog">
        <header><h2 id="th-winter-title">${title}</h2><button class="btn ghost" aria-label="${label("Закрыть","Close")}">×</button></header>
        <div class="th-winter-controls">
          <label class="th-winter-row"><strong>${label("Праздничное оформление","Holiday theme")}</strong><input type="checkbox" name="enabled"></label>
          <label class="th-winter-row"><span>${label("Снег на фоне","Background snow")}</span><input type="checkbox" name="snow"></label>
          <label class="th-winter-slider"><span>${label("Видимость снега","Snow visibility")} <output for="th-winter-intensity"></output></span>
            <input id="th-winter-intensity" type="range" min="0" max="100" step="1" name="visibility"></label>
          <fieldset><legend>${label("Аксессуар HUSH","HUSH accessory")}</legend><div class="th-winter-options">
            ${outfitOptions.map(([value, name]) => `<label><input type="radio" name="outfit" value="${value}"><span>${name}</span></label>`).join("")}
          </div></fieldset>
        </div>
      </form>`;
    document.body.append(dialog);
    const form = dialog.querySelector("form");
    const controls = form.elements;
    const output = form.querySelector("output");

    const buttons = [desktop, drawer].map((anchor, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = index === 0 ? "nav-mu th-winter-trigger" : "th-winter-trigger th-winter-menu";
      button.setAttribute("aria-label", title);
      button.setAttribute("aria-haspopup", "dialog");
      button.title = title;
      if (index === 1) button.textContent = title;
      anchor.after(button);
      button.addEventListener("click", () => {
        if (!prefs.enabled) {
          prefs.enabled = true;
          apply(true);
        }
        syncControls();
        if (!dialog.open) dialog.showModal();
      });
      return button;
    });
    const mascotSelector = ".ha-face, .th-hush";
    function dress(mascot) {
      if (mascot.querySelector(":scope > .th-winter-costume")) return;
      const costume = document.createElement("span");
      costume.className = "th-winter-costume";
      costume.setAttribute("aria-hidden", "true");
      mascot.prepend(costume);
    }
    const costumes = new MutationObserver(records => {
      for (const record of records) for (const node of record.addedNodes) {
        if (!(node instanceof Element)) continue;
        if (node.matches(mascotSelector)) dress(node);
        for (const mascot of node.querySelectorAll(mascotSelector)) dress(mascot);
      }
    });
    function apply(refreshTheme = false) {
      updateRoot();
      for (const button of buttons) button.toggleAttribute("data-active", prefs.enabled);
      if (refreshTheme) window.dispatchEvent(new Event("tradehush:winter"));
      if (prefs.enabled && refreshTheme) {
        document.querySelectorAll(mascotSelector).forEach(dress);
        costumes.observe(document.body, { childList: true, subtree: true });
      } else if (!prefs.enabled) {
        costumes.disconnect();
      }
      try { localStorage.setItem(storage, JSON.stringify(prefs)); } catch {}
    }
    function syncControls() {
      controls.enabled.checked = prefs.enabled;
      controls.snow.checked = prefs.snow;
      controls.visibility.value = prefs.visibility;
      output.textContent = prefs.visibility + "%";
      controls.visibility.disabled = !prefs.snow;
      controls.outfit.value = prefs.outfit;
    }
    form.addEventListener("input", event => {
      const control = event.target;
      const field = control.name;
      if (field === "enabled" || field === "snow") prefs[field] = control.checked;
      else if (field === "visibility") prefs.visibility = control.valueAsNumber;
      else if (field === "outfit") prefs.outfit = control.value;
      else return;
      apply(field === "enabled");
      syncControls();
    });
    dialog.addEventListener("click", event => {
      if (event.target === dialog) dialog.close();
    });
    dialog.addEventListener("close", () => {
      const opener = matchMedia("(max-width: 920px)").matches
        ? document.getElementById("th-nav-handle") : buttons[0];
      opener?.focus({ preventScroll: true });
    });
    syncControls();
    apply(true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
