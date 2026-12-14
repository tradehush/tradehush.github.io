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
  const currentScope = () => filter.scope;
  const chartScope = (demoRows, selectedId) => selectedId && demoRows.some(({ t }) => t.id === selectedId) ? "demo" : "real";
  const normalize = value => String(value ?? "").toLowerCase().replace(/[-/\s_]+/g, "");
  const number = new Intl.NumberFormat(en ? "en-US" : "ru-RU", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

  function filterRows(rows, tradeTime, now = new Date()) {
    const terms = filter.query.trim().split(/\s+/).filter(Boolean).map(normalize);
    const from = new Date(now);
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - Number(filter.days) + 1);
    return rows.filter(({ t, d, sid }) => {
      const match = [normalize(t.sym), normalize(d.title)];
      return (!filter.strategy || sid === filter.strategy) &&
        (!filter.days || tradeTime(t, "out") >= +from) &&
        terms.every(term => match.some(value => value.includes(term)));
    });
  }

  function renderFilters(rows) {
    const strategies = new Map(rows.map(({ sid, d }) => [sid, d.title || "—"]));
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

  const observedNavigation = new WeakSet();
  function mountNavigation(nav) {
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
      media.hidden = !photos.length;
      card.toggleAttribute("data-has-photos", Boolean(photos.length));
      if (photos.length) showPhoto(0);
      else media.replaceChildren();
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
  function applyTo(code) {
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
      const navTabs = view.match(tabs)[0].replace('class="tabs"', 'class="tabs journal-tabs"');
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
      ].join("\n")).replace(tabs, "").replace(kpis, beforeStats + "\n      $&")
        .replace(chart, 'window.TradeHushJournal.mountFilters(sheet, () => renderJournal(sheet));\n  ' +
          'if (["emotions", "analysis"].includes(tab)) window.TradeHushJournal.mountTradePicker(sheet, rows, hydrateImages, tradeEditor, photoView, cfg.cur);\n  $&')
        .replace('tab !== "trades" ? "" : `<details class="fold" data-fold="jcfg"', 'tab !== "trades" || scope === "demo" ? "" : `<details class="fold" data-fold="jcfg"')
        .replace('includes(tab) || !statsSince() ?', 'includes(tab) || scope === "demo" || !statsSince() ?')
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

    const upload = /\bconst phAdd\s*=\s*async files\s*=>/;
    const onPaste = /\bconst onPaste\s*=\s*e\s*=>\s*\{\s*if\s*\(!document\.body\.contains\(m\)\)/;
    if (upload.test(updated) && onPaste.test(updated)) {
      updated = updated.replace(upload, "const uploadTradePhotos = async files =>").replace(onPaste,
        "const phAdd = window.TradeHushJournal.guardPhotoUploads(m, uploadTradePhotos, phDiscard);\n  $&");
    }
    return patchDemoTradingView(updated);
  }

  function emptyJournalText() {
    return hasFilters() ? ui.empty : filter.scope === "demo" ? ui.noDemo : "";
  }

  window.TradeHushJournal = {
    redBlack, renderTradePicker, mountTradePicker, guardPhotoUploads, applyTo,
    filterRows, sourceRows, currentScope, chartScope, isDemo, renderFilters,
    mountFilters, summaryHeading, emptyJournalText, mountNavigation, hasFilters, demoChartNote, showChartError, openTradingView,
  };
})();
