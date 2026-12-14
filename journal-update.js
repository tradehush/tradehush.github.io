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
    empty: "No screenshots yet", photo: "Trade photo", view: "Enlarge trade photo",
  } : {
    review: "Разбор сделки", select: "Сделка", long: "Лонг", short: "Шорт",
    open: "Открыть сделку", chart: "График сделки", attach: "Прикрепить фото",
    empty: "Скриншотов пока нет", photo: "Фото сделки", view: "Увеличить фото сделки",
  };
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]
  );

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

  function mountTradePicker(root, rows, hydrateImages, tradeEditor, photoView) {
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
      const { t, d, sid } = selected();
      open.dataset.sid = sid;
      open.dataset.tid = t.id;
      const side = t.side === "short" ? "short" : "long";
      const details = [tradeDate(t), d.title].filter(Boolean).join(" · ");
      meta.innerHTML = `<div class="review-instrument"><strong>${escapeHtml(t.sym || "—")}</strong><span class="review-side review-side-${side}">${labels[side]}</span></div>
        ${details ? `<p>${escapeHtml(details)}</p>` : ""}`;
      photos = (t.photos || []).filter(photo => photo?.id);
      if (photos.length) showPhoto(0);
      else media.innerHTML = `<div class="review-shot review-empty"><span>${labels.empty}</span></div>`;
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
    if (journal < 0 || !kpis.test(updated.slice(journal)) || !chart.test(updated.slice(journal))) {
      console.warn("TradeHush: analysis trade picker could not be added.");
      return updated;
    }
    const picker = '${["emotions", "analysis"].includes(tab) ? window.TradeHushJournal.renderTradePicker(rows, ro) : ""}';
    updated = updated.slice(0, journal) + updated.slice(journal).replace(kpis, picker + "\n      $&").replace(chart,
      'if (["emotions", "analysis"].includes(tab)) window.TradeHushJournal.mountTradePicker(sheet, rows, hydrateImages, tradeEditor, photoView);\n  $&');

    const upload = /\bconst phAdd\s*=\s*async files\s*=>/;
    const onPaste = /\bconst onPaste\s*=\s*e\s*=>\s*\{\s*if\s*\(!document\.body\.contains\(m\)\)/;
    if (upload.test(updated) && onPaste.test(updated)) {
      updated = updated.replace(upload, "const uploadTradePhotos = async files =>").replace(onPaste,
        "const phAdd = window.TradeHushJournal.guardPhotoUploads(m, uploadTradePhotos, phDiscard);\n  $&");
    }
    return updated;
  }

  window.TradeHushJournal = { redBlack, renderTradePicker, mountTradePicker, guardPhotoUploads, applyTo };
})();
