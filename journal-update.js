/* Shared journal controls for the Russian and English application bundles. */
(() => {
  const en = document.documentElement.lang === "en";
  const redBlack = {
    n: en ? "Red & Black" : "Красно-чёрная",
    bg: "#090909",
    panel: "#141414",
    ink: "#F2F2F2",
    accent: "#D51C16",
  };
  const labels = en ? {
    review: "Trade review", select: "Trade", long: "Long", short: "Short",
    open: "Open trade", chart: "Trade chart", attach: "Attach photo",
    photo: "Trade photo", view: "Enlarge trade photo",
  } : {
    review: "Разбор сделки", select: "Сделка", long: "Лонг", short: "Шорт",
    open: "Открыть сделку", chart: "График сделки", attach: "Прикрепить фото",
    photo: "Фото сделки", view: "Увеличить фото сделки",
  };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

  const ui = en ? {
    real: "Journal", demo: "Demo", find: "Find a trade", placeholder: "Symbol or strategy", filters: "Filters", period: "Period",
    allTime: "All time", days7: "Last 7 days", days30: "Last 30 days", days90: "Last 90 days", strategy: "Strategy",
    everyStrategy: "All strategies", clear: "Clear filters", summary: "Journal statistics", filtered: "Filtered statistics",
    empty: "No trades match the current filters.", noDemo: "No closed demo trades yet.", strategies: "Strategies", trading: "Trading", wheel: "Lucky wheel",
  } : {
    real: "Обычные", demo: "Демо", find: "Поиск сделок", placeholder: "Тикер или стратегия", filters: "Фильтры", period: "Период",
    allTime: "Всё время", days7: "Последние 7 дней", days30: "Последние 30 дней", days90: "Последние 90 дней", strategy: "Стратегия",
    everyStrategy: "Все стратегии", clear: "Сбросить фильтры", summary: "Статистика журнала", filtered: "Статистика по фильтрам",
    empty: "По этим фильтрам сделки не найдены.", noDemo: "Закрытых демо-сделок пока нет.", strategies: "Стратегии", trading: "Торговля", wheel: "Колесо удачи",
  };
  const filter = { scope: "real", query: "", days: "", strategy: "", expanded: false };
  const hasFilters = () => Boolean(filter.query.trim() || filter.days || filter.strategy);
  const isDemo = ({ t, d }) => t?.source === "demo" || Boolean(d?.demoBox);
  const sourceRows = (rows, scope) => rows.filter(row => isDemo(row) === (scope === "demo"));
  const strategyKey = ({ t, sid }) => t.demoStrategyId || sid;
  const currentScope = () => filter.scope;
  const chartScope = (demoRows, selectedId) => selectedId && demoRows.some(({ t }) => t.id === selectedId) ? "demo" : "real";
  const normalize = value => String(value ?? "").toLowerCase().replace(/[-/\s_]+/g, "");
  const number = new Intl.NumberFormat(en ? "en-US" : "ru-RU", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

  function filterRows(rows, tradeTime, now = new Date()) {
    const terms = filter.query.trim().split(/\s+/).filter(Boolean).map(normalize);
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - Number(filter.days) + 1);
    return rows.filter(row => {
      const { t, d } = row;
      const match = [normalize(t.sym), normalize(d.title)];
      return (!filter.strategy || strategyKey(row) === filter.strategy) &&
        (!filter.days || tradeTime(t, "out") >= +from) &&
        terms.every(term => match.some(value => value.includes(term)));
    });
  }

  function showSavedTrade(row, tradeTime) {
    if (filterRows([row], tradeTime).length === 0) {
      Object.assign(filter, { query: "", days: "", strategy: "" });
    }
  }

  function renderFilters(rows) {
    const strategies = new Map(rows.map(row => [strategyKey(row), row.d.title || "—"]));
    const option = (value, label, active) =>
      `<option value="${escapeHtml(value)}"${value === active ? " selected" : ""}>${escapeHtml(label)}</option>`;
    return `<div class="journal-controls" data-journal-controls>
      <div class="seg journal-source" role="group" aria-label="${en ? "Trade source" : "Источник сделок"}">
        ${["real", "demo"].map(scope => `<button type="button" class="seg-b" data-journal-scope="${scope}" aria-pressed="${filter.scope === scope}">${ui[scope]}</button>`).join("")}
      </div>
      <label class="journal-search"><span class="journal-visually-hidden">${ui.find}</span><input class="in" type="search" data-journal-query maxlength="100" placeholder="${ui.placeholder}" value="${escapeHtml(filter.query)}"></label>
      <details class="journal-advanced"${filter.expanded ? " open" : ""}>
        <summary>${ui.filters}${filter.days || filter.strategy ? " •" : ""}</summary>
        <div class="journal-advanced-fields">
          <label class="fld"><span>${ui.period}</span><select class="in" data-journal-days>${option("", ui.allTime, filter.days)}${["7","30","90"].map(value => option(value, ui["days"+value], filter.days)).join("")}</select></label>
          <label class="fld"><span>${ui.strategy}</span><select class="in" data-journal-strategy>${option("", ui.everyStrategy, filter.strategy)}${[...strategies].map(([sid, name]) => option(sid, name, filter.strategy)).join("")}</select></label>
          ${hasFilters() ? `<button class="btn small ghost" type="button" data-journal-clear>${ui.clear}</button>` : ""}
        </div>
      </details>
    </div>`;
  }

  function summaryHeading(count, tab) {
    const title = hasFilters() ? ui.filtered : ui.summary;
    const context = filter.scope === "demo" ? ui.demo : ui.real;
    return `<div class="journal-summary-heading"><h3>${title}</h3><span>${context}</span></div>
      ${tab !== "trades" && !count && (hasFilters() || filter.scope === "demo") ? `<p class="hint journal-no-matches" role="status">${hasFilters() ? ui.empty : ui.noDemo}</p>` : ""}`;
  }

  function mountFilters(root, redraw) {
    const controls = root.querySelector("[data-journal-controls]");
    if (!controls) return;
    const tabs = root.querySelector(".journal-tabs");
    if (tabs) {
      const buttons = [...tabs.querySelectorAll('[role="tab"]')];
      for (const tab of buttons) tab.tabIndex = tab.getAttribute("aria-selected") === "true" ? 0 : -1;
      tabs.addEventListener("keydown", event => {
        const index = buttons.indexOf(event.target);
        if (index < 0 || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
          (index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length;
        buttons[next].click();
        root.querySelector('.journal-tabs [aria-selected="true"]')?.focus({ preventScroll: true });
      });
    }
    const query = controls.querySelector("[data-journal-query]");
    const panel = controls.querySelector(".journal-advanced");
    const rerender = selector => {
      filter.expanded = panel.open;
      redraw();
      if (selector) root.querySelector(selector)?.focus({ preventScroll: true });
    };
    let timer;
    const renderedQuery = filter.query;
    function doSearch() {
      if (!query.isConnected || renderedQuery === filter.query) return;
      rerender(document.activeElement === query ? "[data-journal-query]" : null);
    }
    function queueSearch() {
      filter.query = query.value;
      clearTimeout(timer);
      timer = setTimeout(doSearch, 240);
    }
    query.addEventListener("input", event => {
      clearTimeout(timer);
      if (!event.isComposing) queueSearch();
    });
    query.addEventListener("compositionend", queueSearch);
    query.addEventListener("keydown", event => {
      if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); filter.query = query.value; clearTimeout(timer); doSearch(); }
    });
    controls.addEventListener("change", event => {
      if (event.target === query) return;
      filter.query = query.value;
      const days = event.target.hasAttribute("data-journal-days");
      filter[days ? "days" : "strategy"] = event.target.value;
      rerender(days ? "[data-journal-days]" : "[data-journal-strategy]");
    });
    controls.addEventListener("click", event => {
      const scope = event.target.closest("[data-journal-scope]")?.dataset.journalScope;
      if (scope && scope !== filter.scope) {
        filter.scope = scope;
        filter.query = query.value;
        filter.strategy = "";
        return rerender(`[data-journal-scope="${scope}"]`);
      }
      if (event.target.closest("[data-journal-clear]")) {
        Object.assign(filter, { query: "", days: "", strategy: "" });
        rerender("[data-journal-query]");
      }
    });
  }

  // Dedicated view. No exchange calls, trading accounts or ledger entries.
  // The music player keeps playing when its controls are dismissed.
  document.addEventListener("click", event => {
    const panel = document.querySelector("#mu-panel:not([hidden])");
    if (panel && !event.target.closest?.("#mu-panel,[data-music]")) panel.hidden = true;
  }, true);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || document.querySelector("dialog[open],.modal,.lightbox")) return;
    const panel = document.querySelector("#mu-panel:not([hidden])");
    if (panel) {
      panel.hidden = true;
      event.stopPropagation();
    }
  }, true);

  const reduceMotion = () => document.documentElement.dataset.thMotion === "quiet" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  let wheelOpen, lifeOpen, wheelState;
  let wheelListenerBound = false;
  function bindWheel(open, openLife) {
    wheelOpen = open;
    lifeOpen = openLife;
    if (wheelListenerBound) return;
    wheelListenerBound = true;
    window.addEventListener("click", event => {
      const lifeTrigger = event.target.closest?.('[data-nav="life"]');
      if (lifeTrigger && lifeOpen) {
        event.stopImmediatePropagation();
        event.preventDefault();
        if(lifeTrigger.hasAttribute("data-life-today"))window.HushLife?.goToday();
        lifeOpen();
        return;
      }
      const trigger = event.target.closest?.('#nav-items [data-nav="wheel"], .nav-menu [data-journal-nav-shortcut="wheel"]');
      if (!trigger || !document.getElementById("sheet")) return;
      event.stopImmediatePropagation();
      event.preventDefault();
      wheelOpen();
    }, true);
  }

  function showWheel(sheet, settings, readOnly, save) {
    const t = (ru, english) => en ? english : ru;
    const state = settings.practiceWheel || { balance: 10000, stake: 100, payout: 400, unit: "USDT" };
    if (wheelState?.settings !== settings) wheelState = { settings, angle: 0 };
    const session = wheelState;
    const fmt = n => n.toLocaleString(en ? "en-US" : "ru-RU", { maximumFractionDigits: 2 });
    const money = n => fmt(n) + " " + unit.value;
    sheet.innerHTML = `<header class="sheet-head"><div class="head-top"><h2 class="view-title">${ui.wheel}</h2>
      <span class="hint">${t("Тренировка · только виртуальные средства","Practice · virtual funds only")}</span></div></header>
      <section class="sec th-wheel">
        <div class="wh-stage" aria-hidden="true"><div class="wh-face"><div class="wh-disc"></div>
        <div class="wh-pin"></div><div class="wh-core"><strong></strong><span>${t("шанс","chance")}</span></div></div></div>
        <form class="wh-form" novalidate>
          <div class="wh-row"><div><span class="hint">${t("Баланс колеса","Wheel balance")}</span><b class="wh-balance"></b></div>
          <select class="in" aria-label="${t("Единица баланса","Balance unit")}" name="unit"><option>USDT</option><option>USD</option><option>EUR</option><option>RUB</option></select></div>
          <div class="wh-fields"><label class="fld">${t("Ставка","Stake")}<input class="in" inputmode="decimal" name="stake" maxlength="14"></label>
          <label class="fld">${t("Выплата со ставкой","Total payout")}<input class="in" inputmode="decimal" name="payout" maxlength="14"></label></div>
          <div class="wh-row"><span class="hint">${t("Чистый выигрыш","Net win")}</span><strong class="wh-net"></strong></div>
          <button type="submit" class="btn primary wh-spin">${t("Крутить","Spin")}</button>
          <button type="button" class="btn wh-refill" hidden>${t("Пополнить на 10 000","Refill 10,000")}</button>
          <div class="wh-message" role="status" aria-live="polite"></div>
          <small class="hint">${t("Шанс равен ставке, делённой на выплату. Единица меняет только подпись. Баланс ведётся отдельно от торговли.","Chance is stake divided by payout. Units change the label only. Trading balances are separate.")}</small>
        </form></section>`;
    const get = s => sheet.querySelector(s), form = get(".wh-form"), disc = get(".wh-disc");
    const {stake,payout,unit} = form.elements;
    const balance = get(".wh-balance"), spin = get(".wh-spin"), refill = get(".wh-refill"), message = get(".wh-message");
    stake.value = state.stake; payout.value = state.payout; unit.value = state.unit;
    const cents = field => /^\d{1,10}([.,]\d{1,2})?$/.test(field.value.trim()) ? Math.round(Number(field.value.replace(",", "."))*100) : 0;
    function update() {
      const a = cents(stake), b = cents(payout), cash = Math.round(state.balance*100);
      const chance = a && b > a ? a/b : 0;
      const busy = session.until > Date.now();
      const error = readOnly ? t("Только просмотр","Read only") : !a || !b ? t("Введите положительные суммы с точностью до сотых.","Enter positive amounts with up to two decimals.")
        : b <= a ? t("Выплата должна превышать ставку.","Payout must exceed stake.")
        : cash < a ? t("Ставка превышает баланс.","Stake exceeds balance.") : "";
      for (const field of [stake,payout,unit,refill]) field.disabled = busy || readOnly;
      spin.disabled = busy || !!error;
      refill.hidden = cash > 0;
      balance.textContent = money(busy ? session.before : state.balance);
      get(".wh-net").textContent = chance ? "+" + money((b-a)/100) : "—";
      get(".wh-core strong").textContent = !chance ? "—" : chance < .0001 ? "<0.01%" : chance > .9999 ? ">99.99%" : fmt(chance*100)+"%";
      disc.style.setProperty("--sector", (chance*360)+"deg");
      disc.style.transform = "rotate("+session.angle+"deg)";
      message.textContent = busy ? t("Вращение…","Spinning…") : error || (session.result ? (session.result.won ? t("Выигрыш +","Won +") : t("Потеря −","Lost −")) + money(Math.abs(session.result.delta)/100) : "");
      return {a,b,cash,chance};
    }
    function finish() {
      if (!form.isConnected) return;
      const left = session.until-Date.now();
      if (left > 0) return setTimeout(finish, left+10);
      update();
    }
    form.onchange = event => {
      event.stopPropagation();
      if (event.target === unit && !readOnly && !(session.until > Date.now()) && state.unit !== unit.value) {
        state.unit = unit.value;
        settings.practiceWheel = state;
        session.result = "";
        save();
      }
      update();
    };
    form.oninput = () => { session.result = ""; update(); };
    refill.onclick = () => {
      if (readOnly || state.balance > 0 || session.until > Date.now()) return;
      state.balance = 10000; session.result = ""; settings.practiceWheel = state; save(); update();
    };
    form.onsubmit = event => {
      event.preventDefault();
      const {a,b,cash,chance} = update();
      if (spin.disabled || !form.isConnected) return;
      const draw = crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
      const won = draw < chance, delta = (won ? b : 0)-a;
      const start = session.angle;
      session.angle = (360-draw*360)%360;
      const duration = reduceMotion() ? 0 : 2700;
      session.before = state.balance;
      session.until = Date.now()+duration;
      session.result = { won, delta };
      Object.assign(state,{balance:(cash+delta)/100,stake:a/100,payout:b/100,unit:unit.value});
      settings.practiceWheel = state;
      save();
      update();
      if (duration) {
        disc.animate([{transform:"rotate("+start+"deg)"},{transform:"rotate("+(session.angle+1800)+"deg)"}],{duration,easing:"cubic-bezier(.12,.65,.16,1)"});
        get(".wh-pin").animate([{transform:"rotate(-9deg)"},{transform:"rotate(5deg)"},{transform:"rotate(0)"}],{duration:140,iterations:16});
        finish();
      }
    };
    update();
    if (session.until > Date.now()) finish();
  }

  function patchRoutes(code) {
    const entry = 'function renderSheet() {';
    if (!code.includes(entry) || !code.includes("function renderNav()") || !code.includes("function navKey()")) return code;
    return code
      .replace('const strategies = sorted().map(([id, x]) =>', 'const strategies = sorted().filter(([id, x]) => !x.demoBox || (existing && id === sid)).map(([id, x]) =>')
      .replaceAll('S.current && S.docs.has(S.current) ? S.current : sorted()[0]?.[0]', 'S.docs.has(S.current) && !S.docs.get(S.current).demoBox ? S.current : sorted().find(([,x]) => !x.demoBox)?.[0]')
      .replace('sorted().filter(([, d]) => !d.importBox).map', 'sorted().filter(([, d]) => !d.importBox && !d.demoBox).map')
      .replace('x.title === "Без стратегии"', '!x.demoBox && x.title === "Без стратегии"')
      .replace('t.tagName === "SELECT" && t.id !== "note-kind"', 't.tagName === "SELECT" && !t.closest("#tr-root, [data-journal-controls], [data-analysis-picker], .th-wheel") && t.id !== "note-kind"')
      .replace('function navKey() {','function navKey() { if (S.current === "@practiceWheel") return "wheel"; if (S.current === "@life") return "life";')
      .replace('const k = navKey();', 'const k = navKey(); box.dataset.thWheel = S.current === "@practiceWheel" ? "active" : ""; box.dataset.thLife = S.current === "@life" ? "active" : "";')
      .replace(entry, `window.TradeHushJournal.bindWheel(() => {
        closeMenus();
        openView("@practiceWheel");
      }, () => { closeMenus(); openView("@life"); });
      function renderSheet() {
        if (S.current !== "@today") window.TradeHushTree?.unmount();
        if (S.current === "@life") {
          renderNav();
          $("#app").classList.add("editing");
          renderedJson = "";
          $("#sheet").innerHTML = '<header class="sheet-head hl-scene-head" data-th-scene="plan"><div class="head-top"><h2 class="view-title">${en?"Personal diary":"Дневник дня"}</h2></div><img class="hl-scene-art" src="scene-plan.v1.webp" alt=""></header>' + (!S.loaded || S.viewing || S.readOnly ? '<section class="sec"><p class="hint">' + (!S.loaded ? ${JSON.stringify(en?"Loading planner…":"Загружаю планы…")} : ${JSON.stringify(en?"Open your own account to use the planner.":"Откройте свой аккаунт, чтобы пользоваться планами.")}) + '</p></section>' : "");
          return;
        }
        if (S.current === "@practiceWheel") {
          renderNav();
          $("#app").classList.add("editing");
          renderedJson = "";
          window.TradeHushJournal.showWheel($("#sheet"), S.settings, locked(), saveSettings);
          return;
        }`)
      .replace('const isView = id => ', 'const isView = id => id === "@life" || id === "@practiceWheel" || ')
      .replace('if (!$("#tvchart")) return;', 'if ($("#tvchart") !== el) return;')
      .replace('if (!$("#jchart")) return;', 'if ($("#jchart") !== el) return;');
  }

  const observedNavigation = new WeakSet();
  function mountNavigation(nav) {
    const home = nav.querySelector('[data-nav="today"] span');
    if(home)home.textContent=en?"Home":"Главная";
    if(lifeOpen && window.HushLife && !nav.querySelector('[data-nav="life"]')){
      const life=document.createElement("button");
      life.type="button";life.className="nav-b";life.dataset.nav="life";
      const label=document.createElement("span");
      label.textContent=en?"Planner":"Планы";
      life.setAttribute("aria-label",en?"Personal diary":"Повседневный дневник");
      life.setAttribute("aria-current",nav.dataset.thLife==="active"?"page":"false");
      life.append(label);
      nav.querySelector('[data-nav="today"]')?.after(life);
    }
    if (wheelOpen && !nav.querySelector('[data-nav="wheel"]')) {
      const wheel = document.createElement("button");
      wheel.type = "button";
      wheel.dataset.nav = "wheel";
      wheel.className = "nav-b";
      wheel.textContent = ui.wheel;
      wheel.setAttribute("aria-current", nav.dataset.thWheel === "active" ? "page" : "false");
      nav.insertBefore(wheel, nav.querySelector('[data-nav="analysis"]'));
    }
    if (nav.dataset.thWheel === "active") {
      for (const link of nav.querySelectorAll("[data-nav]")) link.setAttribute("aria-current",link.dataset.nav === "wheel" ? "page" : "false");
    }
    motion(nav);
    const menu = document.querySelector(".nav-menu .menu");
    if (!menu) return;
    document.documentElement.dataset.journalNavigation = "";
    const shortcuts = { strat: ui.strategies, trade: ui.trading, wheel: ui.wheel };
    for (const [key, label] of Object.entries(shortcuts)) {
      if (menu.querySelector(`[data-journal-nav-shortcut="${key}"]`)) continue;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.journalNavShortcut = key;
      button.textContent = label;
      button.addEventListener("click", () => {
        const original = nav.querySelector(`[data-nav="${key}"]`);
        if (original) {
          menu.hidden = true;
          menu.parentElement.querySelector("[aria-expanded]")?.setAttribute("aria-expanded", "false");
          original.click();
        }
      });
      menu.prepend(button);
    }
    menu.toggleAttribute("data-journal-has-trading", Boolean(nav.querySelector('[data-nav="trade"]')));
    // The wheel is added by the journal navigation once its module initializes.
    const syncWheel = () => menu.toggleAttribute("data-journal-has-wheel", Boolean(nav.querySelector('[data-nav="wheel"]')));
    if (!observedNavigation.has(nav)) {
      observedNavigation.add(nav);
      new MutationObserver(syncWheel).observe(nav, { childList: true });
    }
    syncWheel();
  }

  function tradeDate(t) {
    const date = !en && /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date.split("-").reverse().join(".") : t.date;
    return [date, t.time].filter(Boolean).join(" ");
  }

  function renderTradePicker(rows, readOnly) {
    if (!rows.length) return "";

    const previous = document.querySelector("[data-analysis-open]")?.dataset;
    const matchesPrevious = ({ t, sid }) => previous?.sid === String(sid) && previous.tid === String(t.id);
    const previousIndex = rows.findIndex(matchesPrevious);
    const selectedIndex = previousIndex < 0 ? rows.length - 1 : previousIndex;
    const selected = rows[selectedIndex];
    const options = rows.map(({ t, d }, index) => {
      const label = [t.sym || "—", tradeDate(t), d.title].filter(Boolean).join(" · ");
      return `<option value="${index}"${index === selectedIndex ? " selected" : ""}>${escapeHtml(label)}</option>`;
    }).reverse().join("");

    return `<section class="review-card" data-analysis-picker aria-label="${labels.review}">
      <div class="review-info">
        <label class="fld review-select"><span>${labels.select}</span><select class="in" data-analysis-select>${options}</select></label>
        <div class="review-trade" data-analysis-meta></div>
        <div class="review-actions">
          <button class="btn primary" type="button" data-analysis-open data-j="${readOnly ? "chart-trade" : "edit"}" data-sid="${escapeHtml(selected.sid)}" data-tid="${escapeHtml(selected.t.id)}">${readOnly ? labels.chart : labels.open}</button>
          ${readOnly ? "" : `<button class="btn" type="button" data-analysis-attach>${labels.attach}</button>`}
        </div>
      </div>
      <div class="review-media" data-analysis-media></div>
    </section>`;
  }

  function mountTradePicker(root, rows, hydrateImages, tradeEditor, photoView, currency) {
    const card = root.querySelector("[data-analysis-picker]");
    if (!card) return;
    const select = card.querySelector("[data-analysis-select]");
    const open = card.querySelector("[data-analysis-open]");
    const meta = card.querySelector("[data-analysis-meta]");
    const media = card.querySelector("[data-analysis-media]");
    const selected = () => rows[Number(select.value)];
    let photos = [];

    function showPhoto(index) {
      media.innerHTML = `<button class="review-shot" type="button" data-analysis-zoom aria-label="${labels.view}">
        <img data-enc="${escapeHtml(photos[index].id)}" alt="${labels.photo}">
      </button>
      ${photos.length > 1 ? `<div class="review-photos">${photos.map((photo, i) => `<button class="review-thumb" type="button" data-analysis-photo="${i}" aria-pressed="${index === i}" aria-label="${labels.photo} ${i + 1}"><img data-enc="${escapeHtml(photo.id)}" alt=""></button>`).join("")}</div>` : ""}`;
      hydrateImages(media);
    }

    function showTrade() {
      const { t, d, sid, pnl, r } = selected();
      open.dataset.sid = sid;
      open.dataset.tid = t.id;
      const side = t.side === "short" ? "short" : "long";
      const result = Number.isFinite(pnl) ? pnl : r;
      const unit = Number.isFinite(pnl) ? currency : "R";
      const outcome = Number.isFinite(result) ? `<span class="review-result ${result < 0 ? "down" : result > 0 ? "up" : ""}" aria-label="${Number.isFinite(pnl) ? "P&amp;L" : "R"}"><b>${number.format(result)}</b> ${escapeHtml(unit)}</span>` : "";
      meta.innerHTML = `<div class="review-instrument"><strong>${escapeHtml(t.sym || "—")}</strong><span class="review-side review-side-${side}">${labels[side]}</span>${outcome}</div>
        <p>${[tradeDate(t), d.title].filter(Boolean).map(escapeHtml).join(" / ")}</p>`;
      photos = (t.photos || []).filter(photo => photo?.id);
      media.hidden = false;
      card.toggleAttribute("data-has-photos", Boolean(photos.length));
      if (photos.length) showPhoto(0);
      else media.innerHTML = `<div class="review-empty" data-th-scene="review">
        <img src="scene-review.v1.webp" alt="">
        <span><strong>${en?"No trade screenshot":"Снимка сделки пока нет"}</strong>
        <small>${open.dataset.j==="chart-trade"?"":en?"Attach a chart to revisit the entry and exit.":"Добавьте график, чтобы вернуться к точкам входа и выхода."}</small></span>
      </div>`;
    }

    select.addEventListener("change", showTrade);
    media.addEventListener("click", event => {
      const thumbnail = event.target.closest("[data-analysis-photo]");
      if (thumbnail) {
        const index = Number(thumbnail.dataset.analysisPhoto);
        showPhoto(index);
        media.querySelector(`[data-analysis-photo="${index}"]`)?.focus();
        return;
      }
      const image = event.target.closest("[data-analysis-zoom]")?.querySelector("img");
      if (image?.complete && image.naturalWidth) photoView(image.src);
    });
    card.querySelector("[data-analysis-attach]")?.addEventListener("click", () => {
      const { t, sid } = selected();
      const previous = document.getElementById("te-ph-in");
      tradeEditor(sid, t.id);
      const input = document.getElementById("te-ph-in");
      if (!input || input === previous) return;
      input.closest(".te-sec")?.scrollIntoView({ block: "nearest" });
      input.click();
    });
    showTrade();
  }

  function guardPhotoUploads(modal, upload, discard) {
    const form = modal.querySelector("form");
    const save = form.querySelector('button[type="submit"]');
    let queue = Promise.resolve();
    let pending = 0;
    form.addEventListener("submit", event => {
      if (!pending) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);

    return files => {
      if (!files.length) return;
      pending++;
      save.disabled = true;
      queue = queue.then(() => {
        if (modal.isConnected) return upload(files);
      }).catch(error => {
        console.warn("TradeHush: trade photo processing failed.", error);
      }).finally(() => {
        save.disabled = --pending > 0;
        if (!modal.isConnected) discard();
      });
    };
  }

  // Runs inside the authorized app with its own local simulation and market registry.
  async function demoMarketRequest(symbol, kind, tf, limit, provider) {
    const cfg=window.SB_CONFIG;
    const client=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:false}});
    const {data:{session}}=await client.auth.getSession();
    if(!session) throw Error("Session unavailable");
    const q=new URLSearchParams({symbol,kind,tf:tf||"1m",limit:String(limit||2),provider:provider||""});
    const response=await fetch(cfg.SUPABASE_URL+"/functions/v1/demo-market-data?"+q,{headers:{apikey:cfg.SUPABASE_ANON_KEY,Authorization:"Bearer "+session.access_token},signal:AbortSignal.timeout(11000)});
    if(!response.ok)throw Error("Market data "+response.status);
    return response.json();
  }

  async function trDemoStart() {
    if (TR.tab !== "demo" || TR.demoPhase === "loading") return;
    clearInterval(TR.timer);
    const session = TR.demoSession = {};
    TR.demo = true; TR.acc = TR.key = "demo"; TR.view="up";
    TR.armed = TR.idem = TR.pick = null;
    TR.mk.clear(); TR.px.clear(); TR.down = 0;
    const state=demoSt();
    const bases=["BTC","ETH","SOL","BNB","XRP","DOGE","ADA","AVAX","LINK","LTC","DOT","BCH","TRX"];
    const market=(base,id)=>({id,config:{baseAsset:base,quoteAsset:"USDT",category:"crypto",description:base+"/USDT"},settings:{maxLeverageByAccount:{demo:"1000000000"}}});
    for(const base of bases)TR.mk.set(base,market(base,"thspot:"+base+"USDT"));
    // Preserve legacy positions and orders; never guess an unknown market identifier.
    const legacy=new Map();
    for(const p of state.pos){
      const x=instr(p.sym);
      if(x?.cat==="c"&&bases.includes(x.base))legacy.set(p.market,x.base);
    }
    for(const o of state.ord){
      const x=instr(o.sym);
      if(x?.cat==="c"&&bases.includes(x.base))legacy.set(o.market,x.base);
      else if(o.pos){const p=state.pos.find(p=>String(p.idx)===String(o.pos));if(p&&legacy.has(p.market))legacy.set(o.market,legacy.get(p.market));}
    }
    // Old Upscale positions stay separate from the new spot instruments.
    TR.demoLegacy=legacy;
    TR.sym=canonSym(TR.sym||S.jsym||"BTCUSDT");
    if(!trMarket(TR.sym))TR.sym="BTCUSDT";
    TR.accs=[demoAccount()];TR.pos=state.pos.map(demoPosOut);TR.ord=state.ord.map(demoOrdOut);
    TR.demoPhase="loading";renderSheet();
    try{
      await trRefresh(1);
      if(TR.demoSession!==session||TR.tab!=="demo")return;
      TR.demoPhase="";
    }catch(error){if(TR.demoSession!==session)return;TR.demoPhase="offline";}
    if($("#tr-root"))renderSheet();
  }

  function patchSpotDemo(code){
    const refresh='async function trRefresh(full) {';
    const guards=['const demoPx = id => TR.px.get(id);',refresh,'async function demoApi(path, opt = {}) {','async function trChartMount() {','async function trChartTick() {'];
    if(!guards.every(x=>code.includes(x)))return code;
    return code
      .replace('const demoPx = id => TR.px.get(id);','const demoPx = id => TR.demo && (TR.demoPhase || Date.now()-(TR.demoTimes?.get(id)||0)>30000) ? undefined : TR.px.get(id);')
      .replace(refresh,refresh+`
  if(TR.demo){
    const session=TR.demoSession;
    if(!session)throw Error("Demo session unavailable");
    if(session.refresh)return session.refresh;
    session.refresh=(async()=>{
      const state=demoSt();
      const ids=[...new Set([trMarket(TR.sym)?.id,...state.pos.map(p=>p.market),...state.ord.map(o=>o.market)].filter(Boolean))];
      TR.demoTimes ||= new Map(); TR.demoProviders ||= new Map();
      const results=await Promise.allSettled(ids.map(async id=>{
        if(typeof id!=="string"||!/^thspot:[A-Z0-9]+USDT$/.test(id))throw Error("Legacy market");
        const symbol=id.slice(7);
        const j=await window.TradeHushJournal.demoMarketRequest(symbol,"quote","1m",1,"");
        if(j.symbol!==symbol||!Number.isFinite(j.price)||j.price<=0||Math.abs(Date.now()-j.tradeTime)>30000)throw Error("Stale quote");
        return {id,j};
      }));
      if(!TR.demo||TR.demoSession!==session)return;
      for(let i=0;i<ids.length;i++){
        const r=results[i],id=ids[i];
        if(r.status==="fulfilled"){const j=r.value.j;TR.px.set(id,j.price);TR.demoTimes.set(id,j.tradeTime);TR.demoProviders.set(id,j.source);}
        else{TR.px.delete(id);TR.demoTimes.delete(id);TR.demoProviders.delete(id);}
      }
      TR.pos=state.pos.map(demoPosOut);TR.ord=state.ord.map(demoOrdOut);
      const active=trMarket(TR.sym)?.id;
      if(!TR.px.has(active)){trSetDown(true);throw Error("Demo quotes unavailable");}
      trSetDown(false);TR.accs=[demoAccount()];
    })();
    try{return await session.refresh;}finally{session.refresh=null;}
  }`)
      .replace('async function demoApi(path, opt = {}) {','async function demoApi(path, opt = {}) {\n  if ((opt.method === "POST" || opt.method === "PATCH") && TR.demoPhase) demoErr("market_price_unavailable");')
      .replace('function demoErr(code) {', `function demoErr(code) {
  if(code==="invalid_trigger_price")throw new Error(${JSON.stringify(en?"Enter a valid trigger price on the correct side of the current price.":"Укажите допустимую цену срабатывания с нужной стороны от текущей цены.")});
  if(code==="invalid_order")throw new Error(${JSON.stringify(en?"Check the direction and leverage.":"Проверьте направление и плечо.")});`)
      .replace('const mk = trMarketById(b.marketId), px = demoPx(b.marketId);',
        'const mk = trMarketById(b.marketId); let px = demoPx(b.marketId);')
      .replace('    if (px == null) demoErr("market_price_unavailable");\n    const price =',
        '    if (!b.positionId && px == null) demoErr("market_price_unavailable");\n    const price =')
      .replace('if (b.type === "take" && b.triggerPrice === "0")',
        'if (b.marketId !== p.market) demoErr("position_not_found"); px = demoPx(p.market); if (px == null) demoErr("market_price_unavailable"); if (b.type === "take" && b.triggerPrice === "0")')
      .replace('      const why = trLevelError(demoPosOut(p), b.type, price, px);',
        '      if (!["stop","take"].includes(b.type) || !Number.isFinite(price) || price <= 0) demoErr("invalid_trigger_price");\n      const why = trLevelError(demoPosOut(p), b.type, price, px);')
      .replace('    if (!(o.size > 0)) demoErr("amount_not_positive");',
        '    if (!Number.isFinite(o.size) || o.size <= 0) demoErr("amount_not_positive");\n    if (!["long","short"].includes(o.dir) || !Number.isFinite(o.lev) || o.lev < 1) demoErr("invalid_order");\n    if ([stop,take].some(v=>v!==null && (!Number.isFinite(v) || v<=0))) demoErr("invalid_trigger_price");')
      .replace('    const L = o.dir === "long";\n    if (b.type === "limit"',
        '    if (!["limit","stop_market"].includes(b.type) || !Number.isFinite(price) || price <= 0) demoErr("invalid_trigger_price");\n    const L = o.dir === "long";\n    if (b.type === "limit"')
      .replace('    const pos = o.pos && st.pos.find(x => x.idx === o.pos);',
        `    if (!Number.isFinite(price) || price <= 0) demoErr("invalid_trigger_price");
    if (px == null) demoErr("market_price_unavailable");
    const pos = o.pos && st.pos.find(x => x.idx === o.pos);
    if (!pos && !o.pos) {
      const long = o.dir === "long";
      const limit = o.type === "limit";
      if ((long === limit) ? price >= px : price <= px) demoErr("invalid_trigger_price");
      demoCheckSides(o.dir, price, o.stop, o.take);
    }`)
      .replace('demoClose(st, o.pos, o.price, o.type === "stop"',
        'demoClose(st, o.pos, o.type === "stop" ? px : o.price, o.type === "stop"')
      .replace('if (path === "/positions/demo/close-all" && m === "POST") {','if (path === "/positions/demo/close-all" && m === "POST") { if(st.pos.some(p=>demoPx(p.market)==null))demoErr("market_price_unavailable");')
      .replace('if (st.pos.length && st.bal + demoUpnl(st) <= 0)', 'if (st.pos.length && st.pos.every(p=>demoPx(p.market)!=null) && st.bal + demoUpnl(st) <= 0)')
      .replace('if (TR.view === "tv") {','if (!TR.demo && TR.view === "tv") {')
      .replace('data = await fetchKlines(TR.sym, TR.tf, 1000, "up");','data = TR.demo ? await window.TradeHushJournal.demoMarketRequest(TR.sym,"candles",TR.tf,200,TR.demoProviders?.get(trMarket(TR.sym)?.id)) : await fetchKlines(TR.sym, TR.tf, 1000, "up");')
      .replace('rows = await fetchUpscale(x.base, TR.tf, 2);','rows = TR.demo ? (await window.TradeHushJournal.demoMarketRequest(TR.sym,"candles",TR.tf,2,TR.demoProviders?.get(trMarket(TR.sym)?.id))).rows : await fetchUpscale(x.base, TR.tf, 2);')
      .replace('Цены настоящие, с Upscale.','Цены спотового рынка Binance / Bybit.')
      .replace('График Upscale</button>','${TR.demo ? "График рынка" : "График Upscale"}</button>')
      .replace('if (a === "view") { TR.view = k;','if (a === "view") { if(TR.demo)return; TR.view = k;')
      .replace('if (pollSession !== TR.demoSession || !TR.key || TR.demoPhase) return;','if (pollSession !== TR.demoSession || !TR.key || TR.demoPhase) return;')
      .replace('if (document.hidden || TR.drag) return;','if (document.hidden || TR.drag) return; if(TR.demo && TR.demoSession?.refresh)return;')
      .replace('if (TR.view === "up" && TR.main) await trChartTick();','if (TR.view === "up" && TR.main) await trChartTick();')
      .replace('if (TR.demo && TR.demoPhase) { trChartMount(); return; }','if (TR.demo && TR.demoPhase) { if(TR.demoPhase==="offline"){clearInterval(TR.timer);TR.timer=setInterval(()=>{if(TR.demo&&TR.tab==="demo"&&$("#tr-root"))trDemoStart();else clearInterval(TR.timer);},15000);} return; }');
  }

  function demoStatus(phase) {
    const loading = phase === "loading";
    const title = en ? "Demo account open" : "Демо-счёт открыт";
    const text = loading ? (en ? "Connecting to quotes…" : "Подключаем котировки…")
      : (en ? "Quotes unavailable. Demo orders are paused. Your data is saved." : "Цены недоступны. Демо-ордера приостановлены. Ваши данные сохранены.");
    return `<div class="th-demo-status" role="status"><strong>${title}</strong><p>${text}</p>
      ${loading ? '<span class="pay-wait"></span>' : `<button class="btn primary" type="button" data-tr="demo-retry">${en ? "Retry" : "Обновить котировки"}</button>`}</div>`;
  }

  function patchDemoStartup(code) {
    const start = /function trDemoStart\(\)\s*\{[^]*?(?=function tradeView\(\))/;
    const mount = /if \(!TR\.key && TR\.tab === "demo"\) \{ if \(!trDemoStart\.busy\)[^\n]+/;
    if (!start.test(code) || !mount.test(code) || !code.includes('id="tr-ticket">${trTicket()}')) return code;
    return code.replace(start, () => trDemoStart.toString() + "\n")
      .replace('const acc = TR.acc; if (!acc) return;', 'const acc = TR.acc, session = TR.demoSession; if (!acc || TR.demoPhase) return; const activeSession = () => TR.acc === acc && session === TR.demoSession;')
      .replace('then(m => { if (m?.config)', 'then(m => { if (activeSession() && m?.config)')
      .replace('then(x => { TR.pos = arr(x);', 'then(x => { if (activeSession()) TR.pos = arr(x);')
      .replace('then(x => { TR.ord = arr(x)', 'then(x => { if (activeSession()) TR.ord = arr(x)')
      .replace('if (a.length) TR.accs = a;', 'if (activeSession() && a.length) TR.accs = a;')
      .replace('TR.tick++;', 'const pollSession = TR.demoSession; TR.tick++;')
      .replace('if (TR.view === "up" && TR.main) await trChartTick();', 'if (pollSession !== TR.demoSession || !TR.key || TR.demoPhase) return; if (TR.view === "up" && TR.main) await trChartTick();')
      .replace(mount, 'if (!TR.key && TR.tab === "demo") { void trDemoStart(); return; }\n  if (TR.demo && TR.demoPhase) { trChartMount(); return; }')
      .replace('function trLock(why) {', 'function trLock(why) { TR.demoSession = null; TR.demoPhase = "";')
      .replace('if (a === "demo")', 'if (a === "demo-retry" && TR.demo && TR.demoPhase === "offline") return trDemoStart();\n  if (a === "demo")')
      .replace('${TR.demo ? trRefCard(true) : ""}', '')
      .replace('id="tr-ticket">${trTicket()}', 'id="tr-ticket">${TR.demo && TR.demoPhase ? window.TradeHushJournal.demoStatus(TR.demoPhase) : trTicket()}')
      .replace('id="tr-sym" list=', 'id="tr-sym" ${TR.demo && TR.demoPhase ? "disabled" : ""} list=')
      .replace('id="tr-live" ${TR.down ?', 'id="tr-live" ${TR.down || (TR.demo && TR.demoPhase) ?')
      .replace('data-tr="demo-reset"', 'data-tr="demo-reset" ${TR.demoPhase ? "disabled" : ""}');
  }

  // Decorative ribbon. Its coordinates are independent of market data.
  function ribbon() {
    const mesh = Array.from({length: 21}, (_,i) =>
      `<path d="M-25 ${97+i} C130 ${106-i*4} 166 ${-86+i*8} 355 ${58+i*2} S565 ${-58+i*7} 755 ${32+i*3}"/>`).join("");
    const bars = [85,73,62,70,55,43,51,66,59,46,31,42,50,37,24,34,41].map((y,i) => {
      const h = 16+(i*17)%27, x = 119+i*31;
      return `<g style="--i:${i}" opacity="${i%3===1 ? .57 : 1}">
        <g transform="translate(${x} ${y})">
          <path d="M1 -13V${h+12}" stroke="currentColor" stroke-width="1.6"/>
          <path d="M-7 0l11 2v${h}l-11 -2Z" fill="url(#th-glass)"/>
          <path d="M4 2l5 -4v${h}l-5 4Z" fill="currentColor"/>
          <path d="M4 2l5 -4v${h}l-5 4Z" fill="black" opacity=".42"/>
          <path d="M-7 0l5 -4 11 2 -5 4Z" fill="url(#th-cut)"/>
          <path d="M-7 ${h}V0l11 2" stroke="white" opacity=".53" fill="none" stroke-width=".8"/>
        </g></g>`;
    }).join("");
    return `<svg aria-hidden="true" focusable="false" viewBox="0 0 720 130" preserveAspectRatio="none" class="th-ribbon">
      <defs>
        <linearGradient id="th-glass" x2=".28" y2="1">
          <stop stop-color="currentColor"/><stop offset=".46" stop-color="currentColor" stop-opacity=".85"/>
          <stop offset="1" stop-color="currentColor" stop-opacity=".24"/>
        </linearGradient>
        <linearGradient id="th-cut"><stop stop-color="white"/><stop offset="1" stop-color="currentColor"/></linearGradient>
      </defs>
      <g class="th-back"><g class="th-wave" fill="none" stroke="currentColor" stroke-width=".85" opacity=".43">${mesh}</g></g>
      <g class="th-candles">${bars}</g>
      <g class="th-front" fill="none" stroke="currentColor">
        <path class="th-trace" pathLength="1" stroke-width="1.8" d="M-20 38 C125 3 191 152 338 92 S546 1 742 79"/>
        <path opacity=".38" d="M-20 42 C125 7 191 167 338 95 S546 15 742 82"/>
        <circle cx="338" cy="92" r="4" fill="white" stroke-width="2"/>
      </g>
    </svg>`;
  }

  // The portrait provides a fallback while the interactive model loads.
  function mountHush(head) {
    const row = head.querySelector(".jkpis");
    if (!row || head.querySelector(".pause-banner,.th-hush") || !head.querySelector(".head-top button")) return;
    const buddy = document.createElement("span");
    buddy.className = "th-hush";
    if(window.HushChat){
      buddy.setAttribute("role","button");
      buddy.tabIndex=0;
      buddy.setAttribute("aria-label",en?"Chat with HUSH":"Спросить HUSH");
      buddy.onclick=()=>window.HushChat.open();
      buddy.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();window.HushChat.open()}};
    }else buddy.setAttribute("aria-hidden","true");
    const portrait = new Image();
    portrait.alt = "";
    portrait.onload = () => buddy.classList.add("ready");
    portrait.onerror = () => { if (!buddy.classList.contains("is-3d")) buddy.remove(); };
    buddy.append(portrait,document.createElement("i"),document.createElement("i"));
    row.append(buddy);
    portrait.src = "hush.webp";
    window.TradeHushMascot?.attach(buddy, window.HushChat ? () => window.HushChat.open() : null);
    const quiet = reduceMotion;
    let pending = 0;
    head.addEventListener("pointermove", e => {
      if (buddy.classList.contains("is-3d") || e.pointerType !== "mouse" || quiet() || pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        if (!buddy.isConnected) return;
        const b = buddy.getBoundingClientRect();
        const dx = (e.clientX-b.left-b.width/2)/145;
        const dy = (e.clientY-b.top-b.height*.42)/90;
        buddy.style.setProperty("--gaze-x", Math.tanh(dx)*58+"%");
        buddy.style.setProperty("--gaze-y", Math.tanh(dy)*24+"%");
      });
    });
    head.addEventListener("pointerleave", () => {
      cancelAnimationFrame(pending);
      pending = 0;
      buddy.style.removeProperty("--gaze-x");
      buddy.style.removeProperty("--gaze-y");
    });
    head.addEventListener("pointerdown", e => {
      if (quiet() || !e.isPrimary || e.target.closest("button,a,input,select")) return;
      const b = buddy.getBoundingClientRect();
      if (e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) return;
      buddy.animate?.([{transform:"none"},{transform:"rotate(-8deg) scaleY(.93)"},
        {transform:"rotate(4deg) scaleY(1.03)"},{transform:"none"}],{duration:540,easing:"ease-in-out"});
    },{passive:true});
  }

  function bindDepth(head,art) {
    const fine = matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)");
    let frame = 0;
    head.addEventListener("pointerdown", e => {
      if (e.pointerType !== "touch" || !e.isPrimary || e.target.closest("button,input,select,a") ||
          reduceMotion()) return;
      const offset = e.clientX < innerWidth/2 ? -7 : 7;
      art.querySelectorAll(".th-back,.th-candles,.th-front").forEach((el,i) => {
        el.animate?.([{translate:"0px"}, {translate:offset*[-.6,1,1.6][i]+"px",offset:.32}, {translate:"0px"}],
          {duration:560,easing:"ease-in-out"});
      });
    }, {passive:true});
    head.addEventListener("pointermove", e => {
      if (!fine.matches || reduceMotion() || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (!art.isConnected) return;
        const box = head.getBoundingClientRect();
        const x = (e.clientX-box.left)/box.width-.5;
        const y = (e.clientY-box.top)/box.height-.5;
        art.style.setProperty("--dx", (x*38).toFixed(1)+"px");
        art.style.setProperty("--dy", (y*13).toFixed(1)+"px");
      });
    });
    head.addEventListener("pointerleave", () => {
      cancelAnimationFrame(frame);
      frame = 0;
      art.style.removeProperty("--dx");
      art.style.removeProperty("--dy");
    });
  }
  let previousPage, previousLeft, cachedArt;
  function motion(nav) {
    const active = nav.querySelector('[aria-current="page"]');
    const page = active?.dataset.nav;
    const sheet = document.getElementById("sheet");
    if (!page || !sheet) return;
    const left = active.getBoundingClientRect().left;
    const changed = page !== previousPage;
    const reduced = reduceMotion();
    if (changed && previousLeft != null && !reduced && matchMedia("(min-width: 921px)").matches && active.animate && active.offsetWidth) {
      const distance = Math.min(140, Math.max(-140, previousLeft-left));
      active.animate([{transform:`translateX(${distance}px)`,opacity:0},{transform:"translateX(0)",opacity:1}],
        {duration:285,easing:"cubic-bezier(.2,.8,.2,1)"});
    }
    previousPage = page;
    previousLeft = left;
    queueMicrotask(() => {
      if (previousPage !== page || !sheet.isConnected) return;
      sheet.dataset.thView = page;
      const head = sheet.querySelector(".sheet-head");
      if (head && page === "today") mountHush(head);
      if (head && ["today","analysis","journal","trade","overview"].includes(page) && !head.querySelector(".th-ribbon")) {
        const art = document.createElement("div");
        art.className = "th-art";
        art.innerHTML = cachedArt ||= ribbon();
        head.append(art);
        bindDepth(head,art);
      }
      if (!changed || reduced) return;
      sheet.querySelectorAll(".th-art").forEach(el => el.classList.add("th-enter"));
      sheet.querySelectorAll(".jkpis > .kpi, .review-card").forEach((el,i) => {
        el.animate?.([{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"translateY(0)"}],
          {duration:390, delay:55+Math.min(i,5)*48,fill:"backwards",easing:"cubic-bezier(.18,.82,.22,1)"});
      });
    });
  }

  function patchDemoTradingView(code) {
    const chart = /async function trChartMount\(\)\s*\{/;
    const toolbar = /<div class="seg" role="group" aria-label="[^"]+"><button\b[^>]*data-tr="view"[^>]*data-k="up"[^>]*>[^<]+<\/button><button\b[^>]*data-tr="view"[^>]*data-k="tv"[^>]*>TradingView<\/button><\/div>/;
    if (!chart.test(code) || !toolbar.test(code)) {
      console.warn("TradeHush: the demo chart update could not be applied.");
      return code;
    }

    const effectiveChart = '(TR.demo ? "tv" : TR.view)';
    return code.replace(/TR\.view\s*(===|!==)\s*(["'](?:up|tv)["'])/g, (match, operator, view) =>
      `${effectiveChart} ${operator} ${view}`)
      .replace(toolbar, original => '${TR.demo ? `<span class="tr-chart-provider">TradingView</span>` : `' + original + '`}')
      .replace(/<p class="hint">\$\{\(TR\.demo \? "tv" : TR\.view\) === ["']up["'] \? \(TR\.demo[^]*?<\/p>/,
        original => '${TR.demo ? `<p class="hint">${window.TradeHushJournal.demoChartNote} <a data-demo-tv-link href="${esc(tvLink(tvSymbol(TR.sym)))}" target="_blank" rel="noopener">${window.TradeHushJournal.openTradingView}</a></p>` : `' + original + '`}')
      .replace(/<button\b[^>]*data-tr="pick"[^>]*>[^<]*<\/button>/g,
        original => '${TR.demo ? "" : `' + original + '`}')
      .replace(/if \(a === ["']view["']\) \{ TR\.view = k;/,
        'if (a === "view") { if (TR.demo) return; TR.view = k;')
      .replace(/if \(ch\) trChartDrag\(ch\);/, 'if (ch && !TR.demo) trChartDrag(ch);')
      .replace(/el\.innerHTML = `<div id="tvtrade" style="height:100%"><\/div>`;\s*try \{ await loadTv\(\); \} catch \(e\) \{ el\.textContent = e\.message; return; \}\s*if \(!\$\("#tvtrade"\)\) return;/, [
        'const requestedSymbol = TR.sym;',
        '    el.innerHTML = `<div id="tvtrade" style="height:100%"></div>`;',
        '    const target = el.firstElementChild;',
        '    const external = $("[data-demo-tv-link]");',
        '    if (external) external.href = tvLink(tvSymbol(requestedSymbol));',
        '    const chartIsCurrent = () => target.isConnected && el.firstElementChild === target && TR.sym === requestedSymbol;',
        '    try { await loadTv(); } catch (e) {',
        '      if (chartIsCurrent()) window.TradeHushJournal.showChartError(el, e, tvLink(tvSymbol(requestedSymbol)), trChartMount);',
        '      return;',
        '    }',
        '    if (!chartIsCurrent()) return;',
      ].join("\n"));
  }

  const demoChartNote = en
    ? "Demo orders use Upscale quotes and may differ from the chart. Positions and orders are listed below."
    : "Демо-ордера используют котировки Upscale. Они могут отличаться от цен на графике. Позиции и ордера показаны ниже.";
  const openTradingView = en ? "Open in TradingView" : "Открыть в TradingView";

  function showChartError(container, error, url, retry) {
    const message = document.createElement("p");
    message.className = "hint tr-chart-err";
    message.setAttribute("role", "status");
    message.textContent = error?.message || (en ? "TradingView did not load." : "График TradingView не загрузился.");
    const link = document.createElement("a");
    link.className = "linklike";
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = openTradingView;
    const button = document.createElement("button");
    button.className = "btn small";
    button.type = "button";
    button.textContent = en ? "Retry" : "Повторить";
    button.addEventListener("click", retry);
    message.append(" ", link, " ", button);
    container.replaceChildren(message);
  }

  // Insert the controls into the loaded app after its normal authorization and decryption.
  function patchMusic(code) {
    const play = /async function muPlay\(i\)\s*\{[^]*?(?=function muRender\(\))/;
    const wire = /function muWire\(pl\)\s*\{[^]*?(?=async function muPlay\(i\))/;
    const load = 'async load(url) {';
    const playButton = /if \(a === "play"\) \{ if \(!MU\.player\?\.src\)[^\n]+/;
    if (!play.test(code) || !wire.test(code) || !code.includes(load) || !playButton.test(code)) return code;
    return code
      .replace(load, 'async load(url, isCurrent) {')
      .replace('this.stop(); this.src = url; this.off = 0;', 'this.stop(); this.buf = null; this.src = url; this.off = 0;')
      .replace('if (this.src !== url) return false;', 'if (!isCurrent() || this.src !== url) return false;')
      .replace('MU.list = [...MU_BUILTIN, ...mine]; MU.loaded = true;', [
        'const selected = MU.list[MU.cur]?.id;',
        'MU.list = [...MU_BUILTIN, ...mine];',
        'MU.cur = MU.list.findIndex(track => track.id === selected);',
        'MU.loaded = true;',
      ].join(' '))
      .replace(wire, () => `function muWire(pl) {
  pl.addEventListener("ended", () => {
    if (MU.player !== pl || MU.pending || !pl.paused) return;
    if (MU.list.length > 1 || MU.loop) muPlay(MU.cur + 1);
    else muRender();
  });
  pl.addEventListener("play", muRender);
  pl.addEventListener("pause", muRender);
  return pl;
}
`)
      .replace(play, () => `async function muPlay(i) {
  if (!MU.list.length) return;
  const request = MU.request = (MU.request || 0) + 1;
  const isCurrent = () => MU.request === request;
  MU.pending = true;
  MU.cur = (i + MU.list.length) % MU.list.length;
  const track = MU.list[MU.cur];
  MU.player?.pause();
  try {
    if (track.builtin) {
      LoopPlayer.wake();
      MU.wa ||= muWire(new LoopPlayer());
      MU.player = MU.wa;
      MU.wa.volume = MU.vol;
      MU.wa.loop = muLoops(track);
      muRender();
      if (await MU.wa.load(track.url, isCurrent) && isCurrent()) await MU.wa.play();
    } else {
      MU.audio ||= muWire(new Audio());
      MU.player = MU.audio;
      if (MU.url) URL.revokeObjectURL(MU.url);
      MU.url = URL.createObjectURL(track.blob);
      MU.audio.src = MU.url;
      MU.audio.volume = MU.vol;
      MU.audio.loop = muLoops(track);
      muRender();
      await MU.audio.play();
    }
  } catch {
    if (isCurrent()) toast(${JSON.stringify(en ? "Could not play this track." : "Не удалось воспроизвести трек.")});
  } finally {
    if (isCurrent()) { MU.pending = false; muRender(); }
  }
}
`)
      .replace(playButton, () => `if (a === "play") {
        if (MU.pending) {
          ++MU.request;
          MU.pending = false;
          MU.player?.pause();
          muRender();
          return;
        }
        if (!MU.player?.src || (MU.player === MU.wa && !MU.wa.buf)) return muPlay(Math.max(0, MU.cur));
        if (MU.player === MU.wa) LoopPlayer.wake();
        MU.player.paused ? MU.player.play().catch(() => {}) : MU.player.pause();
        return;
      }`)
      .replace('if (i === MU.cur) { MU.player?.pause(); MU.cur = -1; }',
        'if (i === MU.cur) { ++MU.request; MU.pending = false; MU.player?.pause(); MU.player = null; MU.cur = -1; }')
      .replace('const playing = !!MU.player && !MU.player.paused;', 'const playing = !MU.pending && !!MU.player && !MU.player.paused;')
      .replace('textContent = playing ? "❚❚" : "▶";', 'textContent = playing || MU.pending ? "❚❚" : "▶";')
      .replace(/p\.querySelector\("#mu-list"\)\.innerHTML = (MU\.list\.map[^]*?);\r?\n\}/, (_, list) => `const playlist = p.querySelector("#mu-list");
  const signature = JSON.stringify(MU.list.map(track => [track.id, track.name]));
  if (playlist.dataset.tracks !== signature) {
    playlist.dataset.tracks = signature;
    playlist.innerHTML = ${list};
  }
  playlist.querySelectorAll('[data-mu="pick"]').forEach(button => {
    const active = Number(button.dataset.i) === MU.cur;
    button.parentElement.classList.toggle("on", active);
    if (active) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  });
}`);
  }

  function withoutSubscription(code) {
    // The encrypted bundles still call these legacy hooks during startup and access refresh.
    return code
      .replace(/(?:async )?function subBar\(\)\s*\{[\s\S]*?^\}/m, "function subBar() {}")
      .replace(/(?:async )?function subModal\(\)\s*\{[\s\S]*?^\}/m, "async function subModal() {}")
      .replace(/^([ \t]*)setNote\(S\.isAdmin\s*\?[^\r\n]*\);/m,
        (_, indent) => indent + 'setNote(S.isAdmin ? who + ' +
          JSON.stringify(en ? " · administrator" : " · администратор") + ' : who);');
  }

  function patchManualDemoTrades(code) {
    const start = code.indexOf("function tradeEditor(sid, tid, preflight) {");
    const end = start < 0 ? -1 : code.indexOf("\n}", start);
    if (end < 0 || !code.includes('function journalRows(scope = "real")')) return code;

    const editor = code.slice(start, end);
    const demoTitle = JSON.stringify(en ? "Demo trading" : "Демо-торговля");
    const demoLabel = en ? "Demo account" : "Демо-счёт";
    const noStrategy = en ? "No strategy" : "Без стратегии";
    const changes = [
      ['  t.emo = Object.assign(', `  const demo = existing ? window.TradeHushJournal.isDemo({ t, d }) :
    S.current === "@journal" && !["trade", "chart"].includes(S.jtab) && window.TradeHushJournal.currentScope() === "demo";
  const demoBalance = demo ? num(existing ? t.demoBalanceBefore : demoSt().bal) : NaN;
  if (demo) t.source = "demo";
  const strategyId = demo && existing ? t.demoStrategyId : sid;
  t.emo = Object.assign(`],
      ['const strategies = sorted().map', 'const strategies = sorted().filter(([id, strategy]) => !strategy.demoBox || (!demo && existing && id === sid)).map'],
      ['<span class="eyebrow">${existing ?', `<span class="eyebrow">\${demo ? "${demoLabel} · " : ""}\${existing ?`],
      ['id === sid ? "selected" : ""', 'id === strategyId ? "selected" : ""'],
      [/\$\{!strategies\.length \? "selected" : ""\}>([^<]*)<\/option>/,
        (_, label) => `\${!strategies.length || (demo && !strategies.some(([id]) => id === strategyId)) ? "selected" : ""}>\${demo ? "${noStrategy}" : ${JSON.stringify(label)}}</option>`],
      ['dep = num(balanceAt(t.id))', 'dep = demo ? demoBalance : num(balanceAt(t.id))'],
      ['esc(cfg.cur)', 'esc(demo ? "USD" : cfg.cur)'],
      ['(r != null ? r * riskPct : null)', '(!demo && r != null ? r * riskPct : null)'],
      ['window.TradeHushJournal.isDemo({ t: existing, d }) ? "demo" : "real"', 'demo ? "demo" : "real"'],
      ['ruleCheck(t, jrows)', 'ruleCheck(t, jrows, demo ? { balance: demoBalance } : undefined)'],
      ['    if (target === "__new") {', `    if (demo) {
      if (target === "__new") delete t.demoStrategyId;
      else t.demoStrategyId = target;
      if (!existing && Number.isFinite(demoBalance) && demoBalance > 0) t.demoBalanceBefore = demoBalance;
      if (existing) target = sid;
      else {
        let box = [...S.docs].find(([, strategy]) => strategy.demoBox);
        if (!box) {
          const doc = blank();
          Object.assign(doc, { title: ${demoTitle}, status: "test", demoBox: true });
          box = [uid(), doc];
          S.docs.set(...box);
        }
        target = box[0];
      }
    } else if (target === "__new") {`],
      ['setTimeout(lossAlert, 500);', 'if (!demo) setTimeout(lossAlert, 500);'],
    ];
    let updated = editor;
    for (const [needle, replacement] of changes) {
      const next = updated.replace(needle, typeof replacement === "function" ? replacement : () => replacement);
      if (next === updated) {
        console.warn("TradeHush: manual demo trades could not be enabled.");
        return code;
      }
      updated = next;
    }
    updated = updated.replace('const originalStrategy = val("__sid").value === sid;',
      'const originalStrategy = val("__sid").value === strategyId;');
    return (code.slice(0, start) + updated + code.slice(end))
      .replace('const e = num(t.entry), s = num(t.stop), dep = num(jcfg().deposit);',
        'const e = num(t.entry), s = num(t.stop), dep = num(extra.balance ?? jcfg().deposit);')
      .replace('const row = { ...x, r, pnl, rr, pct, bal, riskPct };', `if (scope === "demo" && x.t.demoBalanceBefore > 0 && Number.isFinite(pnl)) pct = pnl / x.t.demoBalanceBefore * 100;
    const strategy = scope === "demo" && x.t.demoStrategyId && S.docs.get(x.t.demoStrategyId);
    const row = { ...x, d: strategy || x.d, r, pnl, rr, pct, bal, riskPct };`)
      .replace('data-open="${esc(x.sid)}">${esc(x.d.title', 'data-open="${esc(x.t.demoStrategyId || x.sid)}">${esc(x.d.title');
  }

  function patchJournalSaving(code) {
    const start = code.indexOf("function tradeEditor(sid, tid, preflight) {");
    const end = start < 0 ? -1 : code.indexOf("\n}", start);
    if (end < 0) return code;

    const editor = code.slice(start, end)
      .replace('const onPaste = e => {', 'let saving = false;\n  const onPaste = e => {\n    if (saving) return;')
      .replace('const close = () => { phDiscard();', 'const close = () => { if (saving) return; phDiscard();')
      .replace('m.querySelector("form").addEventListener("submit", e => {\n    e.preventDefault(); read();',
        'm.querySelector("form").addEventListener("submit", async e => {\n    e.preventDefault(); if (saving) return; read();')
      .replace('    if (!t.photos.length) delete t.photos;\n', '')
      .replace('if (i >= 0) doc.trades[i] = t; else doc.trades.push(t);', `const record = clone(t);
    if (!record.photos.length) delete record.photos;
    if (i >= 0) doc.trades[i] = record; else doc.trades.push(record);`)
      .replace('document.removeEventListener("paste", onPaste, true);\n    touch(target, { now: true }); m.remove(); renderSheet();', `if (!existing) {
      const form = e.currentTarget;
      const submit = form.querySelector('button[type="submit"]');
      saving = form.inert = submit.disabled = true;
      m.setAttribute("aria-busy", "true");
      const saved = await touch(target, { wait: true });
      saving = form.inert = submit.disabled = false;
      m.removeAttribute("aria-busy");
      if (!saved) {
        const index = doc.trades.indexOf(record);
        if (index >= 0) doc.trades.splice(index, 1);
        renderSheet();
        submit.focus();
        return;
      }
      const scope = window.TradeHushJournal.isDemo({ t, d: doc }) ? "demo" : "real";
      if (S.current === "@journal" && window.TradeHushJournal.currentScope() === scope) {
        window.TradeHushJournal.showSavedTrade({ t, d: S.docs.get(t.demoStrategyId) || doc, sid: target }, tradeTime);
      }
    } else touch(target, { now: true });
    document.removeEventListener("paste", onPaste, true);
    m.remove(); renderSheet();`);
    const queue = /(timers\[id\] = setTimeout\(\(\) => flush\(id\), opts\.now \? 0 : 700\);\n  setSave\([^\n]+\);\n  renderList\(\);)/;
    const saveStatus = /(    setSave\([^\n]+\);)\n  \} catch \(e\) \{\n    dirty\.delete\(id\);/;
    const flush = code.indexOf('async function flush(id) {');
    const flushEnd = flush < 0 ? -1 : code.indexOf("\n}", flush);
    if (!editor.includes('await touch(target, { wait: true })') || !editor.includes('async e =>') ||
        !editor.includes('const record = clone(t);') || !editor.includes('let saving = false;') ||
        !queue.test(code) || flushEnd < 0) return code;
    const writer = code.slice(flush, flushEnd);
    if (!saveStatus.test(writer)) return code;

    return (code.slice(0, start) + editor + code.slice(end))
      .replace(writer, writer.replace(saveStatus, '$1\n    return true;\n  } catch (e) {\n    if (ver[id] === v) dirty.delete(id);') + '\n  return false;')
      .replace('if (top) { top.remove(); return; }', 'if (top) { if (top.getAttribute("aria-busy") !== "true") top.remove(); return; }')
      .replace(queue, 'if (!opts.wait) $1\n  if (opts.wait) return flush(id);');
  }

  function applyTo(code) {
    code = withoutSubscription(code);
    const preset = /\b(?:var|const|let) LOOK_PRESETS\s*=\s*\{/;
    const kpis = /\$\{\[\s*["']chart["']\s*,\s*["']trade["']\s*\]\.includes\(tab\)\s*\?\s*""\s*:\s*`<div class="kpis jkpis">/;
    const chart = /if\s*\(tab\s*===\s*["']chart["']\)\s*jMountChart\(\);/;
    let updated = code.replace(preset, "$&\n  redBlack: window.TradeHushJournal.redBlack,");
    if (updated === code) console.warn("TradeHush: appearance preset could not be added.");
    const patternAttribute = /\bd\.setAttribute\(["']data-pat["'],\s*l\.pat\s*\|\|\s*["']waves["']\);/;
    updated = updated.replace(patternAttribute, '$&\n  d.setAttribute("data-look-preset", l.preset || "classic");');
    const journal = updated.indexOf("function renderJournal(");
    const chartCall = journal < 0 ? -1 : updated.slice(journal).search(chart);
    const end = chartCall < 0 ? -1 : updated.indexOf("\n}", journal + chartCall);
    const view = end < 0 ? "" : updated.slice(journal, end);
    const rows = /const cfg = jcfg\(\), rows = journalRows\(\), st = jStats\(rows\);/;
    const tabs = /\$\{\[\s*["']emotions["']\s*,\s*["']analysis["']\s*\]\.includes\(tab\)\s*\?\s*`<nav class="tabs" role="tablist">[^]*?<\/nav>`\s*:\s*""\s*\}/;
    const source = /function journalRows\(\)\s*\{\s*const cfg = jcfg\(\), start = num\(cfg\.deposit\);\s*let bal = Number\.isFinite\(start\) && start > 0 \? start : null;\s*return allTrades\(\)\.map\(x => \{/;
    if (!rows.test(view) || !tabs.test(view) || !kpis.test(view) || !source.test(updated)) {
      console.warn("TradeHush: journal filters could not be added.");
      if (kpis.test(view)) {
        const legacyPicker = '${["emotions", "analysis"].includes(tab) ? window.TradeHushJournal.renderTradePicker(rows, ro) : ""}';
        const legacyView = view.replace(kpis, legacyPicker + "\n      $&").replace(chart,
          'if (["emotions", "analysis"].includes(tab)) window.TradeHushJournal.mountTradePicker(sheet, rows, hydrateImages, tradeEditor, photoView, cfg.cur);\n  $&');
        updated = updated.slice(0, journal) + legacyView + updated.slice(end);
      }
    } else {
      const tabMarkup = view.match(tabs)[0].replace('class="tabs"', 'class="tabs journal-tabs"');
      // Keep the free preview boundary immediately before the paid insights.
      const navTabs = tabMarkup.replace(".includes(tab)", '.includes(tab) && (typeof isPro !== "function" || isPro())');
      const previewTabs = tabMarkup.replace(".includes(tab)", '.includes(tab) && typeof isPro === "function" && !isPro()');
      const beforeStats =
        '\n      ' + navTabs +
        '\n      ${!["chart", "trade"].includes(tab) ? window.TradeHushJournal.renderFilters(unfilteredRows) : ""}' +
        '\n      ${["emotions", "analysis"].includes(tab) ? window.TradeHushJournal.renderTradePicker(rows, ro) : ""}' +
        '\n      ${!["chart", "trade"].includes(tab) ? window.TradeHushJournal.summaryHeading(rows.length, tab) : ""}';
      const patchedView = view.replace(rows, [
        'const journalUi = window.TradeHushJournal;',
        '  const scope = S.jtab === "chart" ? journalUi.chartScope(journalRows("demo"), S.jsel) : journalUi.currentScope();',
        '  const cfg = scope === "demo" ? { ...jcfg(), cur: "USD" } : jcfg(), unfilteredRows = journalRows(scope);',
        '  const rows = ["chart", "trade"].includes(S.jtab) ? unfilteredRows : journalUi.filterRows(unfilteredRows, tradeTime);',
        '  const st = jStats(rows);',
      ].join("\n")).replace(tabs, previewTabs).replace(kpis, beforeStats + "\n      $&")
        .replace(chart, 'window.TradeHushJournal.mountFilters(sheet, () => renderJournal(sheet));\n  ' +
          'if (["emotions", "analysis"].includes(tab)) window.TradeHushJournal.mountTradePicker(sheet, rows, hydrateImages, tradeEditor, photoView, cfg.cur);\n  $&')
        .replace('tab !== "trades" ? "" : `<details class="fold" data-fold="jcfg"', 'tab !== "trades" || scope === "demo" ? "" : `<details class="fold" data-fold="jcfg"')
        .replace('includes(tab) || !statsSince() ?', 'includes(tab) || scope === "demo" || !statsSince() ?')
        .replace(' — более ранние сделки скрыты, но сохранены.', ' — новые записи учитываются и за прошлые даты.')
        .replace("fPct(st.pct), sgn(st.pct)", 'scope === "demo" || !rows.some(row => row.pct != null) ? "—" : fPct(st.pct), sgn(st.pct)')
        .replace("st.balance != null ?", "st.balance != null && !journalUi.hasFilters() ?")
        .replace("st.dd ? ", 'scope === "demo" || !rows.some(row => row.pct != null) ? "—" : st.dd ? ')
        .replace(/: `<div class="empty-mini"><p>[^]*?<\/p><\/div>`/, m =>
          m.replace("<p>", '<p>${journalUi.emptyJournalText() || `').replace("</p>", '`}</p>'));
      updated = (updated.slice(0, journal) + patchedView + updated.slice(end)).replace(source, [
        'function journalRows(scope = "real") {',
        '  const cfg = jcfg(), start = num(cfg.deposit);',
        '  let bal = scope !== "demo" && Number.isFinite(start) && start > 0 ? start : null;',
        '  return window.TradeHushJournal.sourceRows(allTrades(), scope).map(x => {',
      ].join("\n"))
        .replace('else if (r != null) pct = r * riskPct;', 'else if (scope !== "demo" && r != null) pct = r * riskPct;')
        .replace('const inStats = t => !statsSince() || tradeTime(t) >= statsSince();', `const inStats = t => {
  const since = statsSince();
  return !since || tradeTime(t) >= since || (!t.extId && !t.source && t.at >= since);
};`)
        .replace('if (inStats(t)) out.push({ t, d, sid });', 'if (window.TradeHushJournal.isDemo({ t, d }) || inStats(t)) out.push({ t, d, sid });')
        .replace('const rows = journalRows(), i = rows.findIndex(x => x.t.id === tid);', 'const demo = tid && journalRows("demo").some(x => x.t.id === tid);\n  const rows = journalRows(demo ? "demo" : "real"), i = rows.findIndex(x => x.t.id === tid);')
        .replace('const jrows = journalRows();', 'const jrows = journalRows(window.TradeHushJournal.isDemo({ t: existing, d }) ? "demo" : "real");')
        .replaceAll('journalRows().filter(x => canonSym(x.t.sym) === S.jsym', 'journalRows(window.TradeHushJournal.chartScope(journalRows("demo"), S.jsel)).filter(x => canonSym(x.t.sym) === S.jsym')
        .replace('tiltSignals(journalRows(), jcfg())', 'tiltSignals(journalRows(TR.demo ? "demo" : "real"), jcfg())')
        .replace('}, journalRows(), { riskPct:', '}, journalRows(TR.demo ? "demo" : "real"), { riskPct:')
        .replace('if (TR.key && TR.pos.length) {', 'if (TR.key && !TR.demo && TR.pos.length) {')
        .replace('const rows = sorted().map(([id, d]) => ({ id, d, s: stats(d) }));',
          'const rows = sorted().filter(([, d]) => !d.demoBox).map(([id, d]) => { const clean = { ...d, trades: (d.trades || []).filter(t => !window.TradeHushJournal.isDemo({ t, d }) && inStats(t)) }; return { id, d: clean, s: stats(clean) }; });')
        .replace("${f(avgL)}", "${f(Math.abs(avgL))}")
        .replace('setTimeout(lossAlert, 700);', 'window.TradeHushJournal.mountNavigation(box);\n  setTimeout(lossAlert, 700);');
    }

    updated = updated.replace(
      /(<h2 class="view-title">)(?:Сегодня|Today)(<\/h2>)/,
      `$1${en?"Home":"Главная"}$2`
    );
    const upload = /\bconst phAdd\s*=\s*async files\s*=>/;
    const onPaste = /\bconst onPaste\s*=\s*e\s*=>\s*\{\s*if\s*\(!document\.body\.contains\(m\)\)/;
    if (upload.test(updated) && onPaste.test(updated)) {
      updated = updated.replace(upload, "const uploadTradePhotos = async files =>").replace(onPaste,
        "const phAdd = window.TradeHushJournal.guardPhotoUploads(m, uploadTradePhotos, phDiscard);\n  $&");
    }
    if (!updated.includes("TradeHushJournal.mountNavigation(box)")) updated = updated.replace("setTimeout(lossAlert, 700);", "window.TradeHushJournal.mountNavigation(box); $&");
    updated = updated.replace("window.TradeHushJournal.mountNavigation(box);", `$&
    window.HushLife?.connect({
      user:store.me,
      active:()=>S.loaded && !S.viewing && !S.readOnly,
      onHome:()=>S.current==="@today",
      onLife:()=>S.current==="@life",
      currency:()=>jcfg().cur||"USDT",
      get:()=>S.settings.hushLife,
      async save(plan){
        if(!this.active() || store.me!==this.user)throw Error("Session changed");
        const settings=S.settings,old=settings.hushLife;
        settings.hushLife=plan;
        try{await store.save("_settings",clone(settings))}
        catch(e){if(settings.hushLife===plan)settings.hushLife=old;throw e}
      },
      stats(start,end,scope){
        const rows=window.TradeHushJournal.sourceRows(journalRows(scope),scope).filter(x=>{
          const out=tradeTime(x.t,"out");
          return out>=start && out<end && out<=Date.now();
        });
        const values=rows.map(x=>x.pnl).filter(Number.isFinite);
        return {total:values.length?values.reduce((a,b)=>a+b,0):null,partial:values.length!==rows.length};
      }
    });
    window.TradeHushIntro?.connect(store.me, () => S.loaded && !S.viewing && !S.readOnly, async () => {
      const { data, error } = await sb.rpc("claim_tradehush_intro");
      if (error) throw error;
      return data === true;
    });
    window.HushChat?.mount(store.me,S.viewing,(days,scope,offset=0)=>{
      if(!S.loaded || S.viewing || S.readOnly || document.body.classList.contains("gated"))return null;
      const start=new Date();start.setHours(0,0,0,0);start.setDate(start.getDate()-days+1-offset);
      const end=new Date(start);end.setDate(end.getDate()+days);
      const rows=window.TradeHushJournal.sourceRows(journalRows(scope),scope).filter(x=>{
        const date=tradeTime(x.t,"out");
        return date<=Date.now() && (!days || date>=start.getTime() && date<end.getTime());
      }).sort((a,b)=>tradeTime(a.t,"out")-tradeTime(b.t,"out"));
      const st=jStats(rows);
      function common(tags,labels){
        const freq=new Map();
        for(const x of rows)for(const k of new Set(tags(x.t)||[])){
          const label=labels[k]?.l||labels[k];if(typeof label==="string")freq.set(label,(freq.get(label)||0)+1);
        }
        const top=[...freq].sort((a,b)=>b[1]-a[1])[0];
        return top ? top[0]+" × "+top[1] : "";
      }
      const last=rows.filter(x=>Number.isFinite(x.r??x.pnl)).slice(-2);
      const holding=rows.map(({t})=>{
        if(!(t.entryTs || t.date && t.time) || !(t.exitTs || t.exitDate && t.exitTime))return NaN;
        return (tradeTime(t,"out")-tradeTime(t,"in"))/60000;
      }).filter(n=>Number.isFinite(n) && n>=0).sort((a,b)=>a-b);
      const mid=Math.floor(holding.length/2);
      const medianHoldMinutes=holding.length?Math.round((holding[mid]+holding[Math.floor((holding.length-1)/2)])/2):null;
      return {holdingSample:holding.length,medianHoldMinutes,count:st.count,n:st.n,wins:st.wins,losses:st.losses,wr:st.wr,pnl:st.pnl,cur:scope==="demo"?"USD":jcfg().cur||"",
        partial:rows.some(x=>!Number.isFinite(x.pnl)),streak:last.length===2&&last.every(x=>(x.r??x.pnl)<0),
        error:common(t=>t.mistakes,MIST),feel:common(t=>t.emo?.in,EMO)};
    });`);
    const profitFactorSource = 'const val = allR ? (x => x.r) : allP ? (x => x.pnl) : (x => x.r ?? 0);\n  const sw = wins.reduce((a, x) => a + val(x), 0), sl = losses.reduce((a, x) => a + val(x), 0);';
    if (updated.includes(profitFactorSource)) updated = updated.replace(
      profitFactorSource,
      `const values = allR ? ws.map(x => x.r) : allP ? ws.map(x => x.pnl) : [];
  const upValues = values.filter(v => v > 0), downValues = values.filter(v => v < 0);
  const sw = upValues.reduce((a,b) => a+b, 0), sl = downValues.reduce((a,b) => a+b, 0);`
    ).replace(
      'avgW: wins.length ? sw / wins.length : null, avgL: losses.length ? sl / losses.length : null, unitR: allR || !allP,',
      'avgW: upValues.length ? sw / upValues.length : null, avgL: downValues.length ? sl / downValues.length : null, unitR: allR,'
    );
    updated = updated
      .replace(/function lookGet\(\)\s*\{[^\n]+\}/, () => `function lookGet() {
        const seasonal = window.TradeHushWinter;
        const defaults = seasonal?.palette() || {};
        try {
          const value = JSON.parse(localStorage.getItem(seasonal?.appearanceKey() || "th.look") || "null");
          return value && Object.keys(value).length ? value : defaults;
        } catch { return defaults; }
      }`)
      .replace('localStorage.setItem("th.look", JSON.stringify(cur))', 'localStorage.setItem(window.TradeHushWinter?.appearanceKey() || "th.look", JSON.stringify(cur))')
      .replace('for (const k of Object.keys(cur)) delete cur[k]; changed = true;', 'for (const k of Object.keys(cur)) delete cur[k]; Object.assign(cur, window.TradeHushWinter?.palette()); changed = true;')
      .replace('else if (S.current === "@today") renderToday(sheet);', `else if (S.current === "@today") {
        renderToday(sheet);
        window.TradeHushTree?.mount({
          sheet, user: store.me,
          active: () => S.loaded && !locked() && !S.viewing && S.current === "@today",
          trades() {
            const rows = [];
            for (const [sid, strategy] of S.docs) {
              for (const trade of strategy.trades || []) {
                const pnl = tradePnl(trade);
                if (!trade.id || !Number.isFinite(pnl) || pnl <= 0) continue;
                const demo = window.TradeHushJournal.isDemo({ t: trade, d: strategy });
                rows.push({ sid, id: trade.id, symbol: trade.sym, title: strategy.title, pnl,
                  date: tradeTime(trade, "out"), demo, currency: demo ? "USD" : (jcfg().cur || "USDT") });
              }
            }
            return rows.sort((a,b) => b.date - a.date);
          },
          open: (sid, id) => tradeEditor(sid, id)
        });
      }`);
    updated = patchJournalSaving(patchManualDemoTrades(updated));
    return patchMusic(patchRoutes(patchSpotDemo(patchDemoStartup(updated))));
  }

  function emptyJournalText() {
    return hasFilters() ? ui.empty : filter.scope === "demo" ? ui.noDemo : "";
  }

  window.TradeHushJournal = {
    redBlack, renderTradePicker, mountTradePicker, guardPhotoUploads, applyTo,
    filterRows, sourceRows, currentScope, chartScope, isDemo, renderFilters, showSavedTrade,
    mountFilters, summaryHeading, emptyJournalText, mountNavigation, hasFilters, bindWheel, showWheel, demoStatus, demoChartNote, showChartError, openTradingView, demoMarketRequest,
  };
})();
