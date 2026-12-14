/* Shared journal controls for the Russian and English application bundles. */
(() => {
  const en = document.documentElement.lang === "en";
  const redBlack = {
    n: en ? "Red & Black" : "Красно-чёрная",
    bg: "#09090B",
    panel: "#181316",
    ink: "#F6EDF0",
    accent: "#C32642",
  };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

  function renderTradePicker(rows, readOnly) {
    if (!rows.length) return "";

    const previous = document.querySelector("[data-analysis-open]")?.dataset;
    const matchesPrevious = ({ t, sid }) => previous?.sid === String(sid) && previous.tid === String(t.id);
    const selected = rows.find(matchesPrevious) || rows[rows.length - 1];
    const options = rows.slice().reverse().map(row => {
      const { t, d, sid } = row;
      const date = !en && /^\d{4}-\d{2}-\d{2}$/.test(t.date) ? t.date.split("-").reverse().join(".") : t.date;
      const label = [t.sym || "—", [date, t.time].filter(Boolean).join(" "), d.title].filter(Boolean).join(" · ");
      return `<option data-sid="${escapeHtml(sid)}" data-tid="${escapeHtml(t.id)}"${row === selected ? " selected" : ""}>${escapeHtml(label)}</option>`;
    }).join("");

    return `<div class="jchart-bar" data-analysis-picker>
      <label class="fld"><span>${en ? "Trade to review" : "Сделка для разбора"}</span><select class="in" data-analysis-select>${options}</select></label>
      <button class="btn primary" type="button" data-analysis-open data-j="${readOnly ? "chart-trade" : "edit"}" data-sid="${escapeHtml(selected.sid)}" data-tid="${escapeHtml(selected.t.id)}">${readOnly ? (en ? "Trade chart" : "График сделки") : (en ? "Open trade" : "Открыть сделку")}</button>
    </div>`;
  }

  document.addEventListener("change", event => {
    const select = event.target.closest("[data-analysis-select]");
    if (!select) return;
    const option = select.selectedOptions[0];
    const button = select.closest("[data-analysis-picker]").querySelector("[data-analysis-open]");
    button.dataset.sid = option.dataset.sid;
    button.dataset.tid = option.dataset.tid;
  });

  // Insert the controls into the loaded app after its normal authorization and decryption.
  function applyTo(code) {
    const preset = /\b(?:var|const|let) LOOK_PRESETS\s*=\s*\{/;
    const journal = code.indexOf("function renderJournal(");
    const kpis = /\$\{\[\s*["']chart["']\s*,\s*["']trade["']\s*\]\.includes\(tab\)\s*\?\s*""\s*:\s*`<div class="kpis jkpis">/;
    let updated = code.replace(preset, "$&\n  redBlack: window.TradeHushJournal.redBlack,");
    if (updated === code) console.warn("TradeHush: appearance preset could not be added.");
    if (journal < 0 || !kpis.test(updated.slice(journal))) {
      console.warn("TradeHush: analysis trade picker could not be added.");
      return updated;
    }
    const picker = '${["emotions", "analysis"].includes(tab) ? window.TradeHushJournal.renderTradePicker(rows, ro) : ""}';
    return updated.slice(0, journal) + updated.slice(journal).replace(kpis, picker + "\n      $&");
  }

  window.TradeHushJournal = { redBlack, renderTradePicker, applyTo };
})();
