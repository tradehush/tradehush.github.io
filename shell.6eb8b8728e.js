/* TradeHush loader. Handles sign-in and the access check only. The app itself sits on the site encrypted;
   the server hands out the decryption key (and the user's watermark) only to members with active access,
   so without a subscription there is nothing readable to copy. */
(() => {
  const CFG = window.SB_CONFIG || {};
  const LANG = document.documentElement.lang === "en" ? "en" : "ru";
  const APP_FILE = "app.1b45172c5f.bin", WM0 = "wm00000000000000000000000000000000";
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const trSrv = t => { for (const [a, b] of Object.entries(window.__SRV || {})) t = t.split(a).join(b); return t; };
  const errText = e => trSrv(String(e?.message || e?.error_description || e || "ошибка").replace(/^.*?ERROR:\s*/, ""));
  const sb = window.supabase && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY
    ? window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  // the install prompt can fire before the app is loaded; keep it for the app's "Install on desktop"
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); window.__installPrompt = e; });

  function setLang(l) {
    try { localStorage.setItem("setup-book.lang", l); } catch {}
    if (l !== LANG) location.replace((l === "en" ? "en" : "./") + location.hash);
  }
  async function fn(name, body, jwt) {
    const r = await fetch(`${CFG.SUPABASE_URL}/functions/v1/${name}`, {
      method: "POST", headers: { "Content-Type": "application/json", apikey: CFG.SUPABASE_ANON_KEY, ...(jwt ? { Authorization: "Bearer " + jwt } : {}) }, body: JSON.stringify(body || {}),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || "Сервер не ответил"), { data: j });
    return j;
  }

  function gate(mode, msg = "") {
    const g = $("#gate"); if (!g) return;
    document.body.classList.add("gated");
    const T = {
      wait: ["Подключаюсь…", ""],
      config: ["Сайт ещё не настроен", "Заполните файл config.js: адрес Supabase, публичный ключ и имя Telegram-бота."],
      login: ["TradeHush", "Сервис для трейдеров: риск-менеджмент, дисциплина и статистика. Войдите через Telegram — бесплатно навсегда, а первые 30 дней открыты все функции Pro."],
      key: ["Введите ключ доступа", "Ключ выдаёт администратор. Он одноразовый: после ввода работает только для вашего аккаунта, срок отсчитывается с момента активации."],
      pay: [ACC?.trial ? "Пробный период закончился" : ACC?.had_access ? "Подписка закончилась" : "Оформите подписку", "Ваши стратегии, сделки и настройки сохранены — после оплаты всё откроется на том же месте."],
      blocked: ["Доступ закрыт", "Администратор закрыл вам доступ. Если это ошибка — напишите ему."],
    };
    const [h, p] = T[mode];
    g.innerHTML = `<div class="gate-box" role="dialog" aria-modal="true" aria-labelledby="gate-h">
      <div class="gate-mark" aria-hidden="true">${mode === "blocked" ? "✕" : "◆"}</div>
      <h2 id="gate-h">${h}</h2>${p ? `<p>${p}</p>` : ""}
      ${mode === "login" ? `<div class="tg-bot"><a class="btn primary tg-btn" id="tg-go" target="_blank" rel="noopener">Получить код в Telegram</a>
        <div class="tg-wait" id="tg-wait" hidden><p>Откроется бот <b>@${esc(CFG.TELEGRAM_BOT || "")}</b>. Нажмите в нём «Старт» — бот пришлёт 6-значный код.</p>
        <div class="otp" id="otp" data-st="wait" role="group" aria-label="Код из Telegram">${[0, 1, 2, 3, 4, 5].map(i => `<input class="otp-d" inputmode="numeric" pattern="[0-9]*" autocomplete="${i ? "off" : "one-time-code"}" aria-label="Цифра ${i + 1}">`).join("")}<span class="otp-bar" aria-hidden="true"></span></div>
        <p class="hint tg-state" id="tg-state" aria-live="polite">Ждём код из Telegram…</p></div>
        <button type="button" class="linklike tg-alt" id="tg-alt">Другой способ входа</button><div id="tg-login" class="tg-login" hidden></div></div>` : ""}
      ${mode === "pay" ? `<div class="pay-plans" id="pay-plans" aria-busy="true">${[0, 1, 2].map(() => `<div class="pay-card sk"></div>`).join("")}</div>
        <p class="pay-note" id="pay-note">Оплата в USDT или TON через @CryptoBot прямо в Telegram. Доступ откроется сам через несколько секунд после оплаты.</p>
        <button type="button" class="linklike tg-alt" id="pay-key">У меня есть ключ доступа</button>` : ""}
      ${mode === "key" ? `<form id="key-gate" autocomplete="off"><label class="fld"><span>Ключ</span><input class="in key-in" id="g-key" placeholder="SB-XXXX-XXXX-XXXX-XXXX" spellcheck="false" autocapitalize="characters" required></label>
        <button class="btn primary" type="submit">Активировать</button></form>${ACC && !ACC.has_access ? `<button type="button" class="linklike tg-alt" id="pay-back">← Тарифы и оплата</button>` : ""}` : ""}
      <p class="gate-msg" id="gate-msg" role="alert">${esc(msg)}</p>
      ${mode === "wait" ? "" : `<div class="gate-lang" role="group" aria-label="Language">${["ru", "en"].map(l => `<button type="button" data-lang="${l}" aria-pressed="${LANG === l}">${l.toUpperCase()}</button>`).join("")}</div>`}
      ${mode === "key" || mode === "blocked" || mode === "pay" ? `<button class="btn ghost small" type="button" id="gate-logout">Выйти из аккаунта</button>` : ""}
    </div>`;
    g.hidden = false;
    $("#gate-logout")?.addEventListener("click", async () => { try { await sb.auth.signOut(); } catch {} location.reload(); });
    g.querySelectorAll("[data-lang]").forEach(b => b.addEventListener("click", () => setLang(b.dataset.lang)));
    if (mode === "login") {
      if (!CFG.TELEGRAM_BOT) { $("#gate-msg").textContent = "Не указано имя бота в config.js."; return; }
      botLogin();
      $("#tg-alt").onclick = () => {
        $("#tg-alt").hidden = true; $("#tg-login").hidden = false;
        const s = document.createElement("script");
        s.async = true; s.src = "https://telegram.org/js/telegram-widget.js?22";
        s.setAttribute("data-telegram-login", CFG.TELEGRAM_BOT);
        s.setAttribute("data-lang", LANG); s.setAttribute("data-size", "large"); s.setAttribute("data-radius", "10");
        s.setAttribute("data-auth-url", location.origin + location.pathname); // redirect mode: no eval, the strict CSP holds
        s.setAttribute("data-request-access", "write");
        $("#tg-login").append(s);
      };
    }
    if (mode === "pay") payGate();
    $("#pay-back")?.addEventListener("click", () => gate("pay"));
    if (mode === "key") {
      $("#g-key").focus();
      $("#key-gate").addEventListener("submit", async e => {
        e.preventDefault();
        const btn = e.target.querySelector("button"), out = $("#gate-msg");
        btn.disabled = true; out.textContent = "Проверяю ключ…";
        const { error } = await sb.rpc("redeem_key", { p_code: $("#g-key").value });
        if (error) { out.textContent = errText(error); btn.disabled = false; return; }
        start();
      });
    }
  }

  // sign-in through the bot: the bot sends a 6-digit code, the user types it here
  function otpWire(send) {
    const box = $("#otp"); if (!box) return;
    const cells = [...box.querySelectorAll(".otp-d")];
    const value = () => cells.map(c => c.value).join("");
    const fill = (from, digits) => { for (const d of digits) { if (from >= cells.length) break; cells[from].value = d; cells[from].classList.remove("pop"); void cells[from].offsetWidth; cells[from].classList.add("pop"); from++; } return from; };
    const done = () => { if (value().length === 6 && box.dataset.st !== "check" && box.dataset.st !== "ok") send(value()); };
    cells.forEach((c, i) => {
      c.addEventListener("input", () => {
        const d = c.value.replace(/\D/g, ""); c.value = "";
        const next = fill(i, d); (cells[Math.min(next, 5)]).focus(); done();
      });
      c.addEventListener("keydown", e => {
        if (e.key === "Backspace" && !c.value && i) { cells[i - 1].value = ""; cells[i - 1].focus(); e.preventDefault(); }
        else if (e.key === "ArrowLeft" && i) cells[i - 1].focus();
        else if (e.key === "ArrowRight" && i < 5) cells[i + 1].focus();
      });
      c.addEventListener("paste", e => {
        const d = (e.clipboardData?.getData("text") || "").replace(/\D/g, "").slice(0, 6); if (!d) return;
        e.preventDefault(); cells.forEach(x => x.value = ""); cells[Math.min(fill(0, d), 5)].focus(); done();
      });
      c.addEventListener("focus", () => c.select());
    });
  }
  async function otpSend(me, code) {
    const box = $("#otp"), state = t => { const el = $("#tg-state"); if (el) el.textContent = t; };
    if (!box || !me?.nonce) return;
    box.dataset.st = "check"; state("Проверяю код…");
    box.querySelectorAll(".otp-d").forEach(c => c.blur());
    let j = {}, err = "";
    try { j = await fn("telegram-auth", { action: "code", nonce: me.nonce, code }); } catch (e) { err = errText(e); j = e.data || {}; }
    if (j.token_hash) {
      const { error } = await sb.auth.verifyOtp({ token_hash: j.token_hash, type: "magiclink" });
      if (error) { box.dataset.st = "err"; state(errText(error)); return; }
      clearTimeout(me.timer); box.dataset.st = "ok"; state("Готово — вход выполнен");
      return setTimeout(start, 900);
    }
    box.dataset.st = "err"; state(err || "Неверный код");
    setTimeout(() => {
      if (me !== L || box.dataset.st !== "err") return;
      if (j.expired) { const m = $("#gate-msg"); if (m) m.textContent = (err || "Код устарел") + "."; return botLogin(); }
      box.dataset.st = "sent"; state("Введите код ещё раз"); box.querySelectorAll(".otp-d").forEach(c => c.value = ""); box.querySelector(".otp-d").focus();
    }, 700);
  }
  let L = null;
  async function botLogin() {
    const go = $("#tg-go"); if (!go) return;
    if (L) clearTimeout(L.timer);
    const me = L = { nonce: null, timer: 0, started: false, until: 0 };
    go.removeAttribute("href"); go.classList.add("loading"); go.textContent = "Получить код в Telegram"; const w = $("#tg-wait"); if (w) { w.hidden = true; w.outerHTML = w.outerHTML.replace(/data-st="\w+"/, 'data-st="wait"'); }
    try {
      const j = await fn("telegram-auth", { action: "init" });
      if (me !== L) return;
      me.nonce = j.nonce; me.until = Date.now() + (j.ttl || 600000) - 15000;
      go.href = `https://t.me/${CFG.TELEGRAM_BOT}?start=${j.nonce}`;
    } catch (e) {
      const m = $("#gate-msg"); if (m) m.textContent = errText(e) + " — воспользуйтесь другим способом входа ниже.";
      return;
    } finally { go.classList.remove("loading"); }
    go.onclick = () => {
      $("#tg-wait").hidden = false; go.textContent = "Открыть бота ещё раз";
      if (!me.started) { me.started = true; me.timer = setTimeout(poll, 1500); otpWire(code => otpSend(me, code)); }
    };
  }
  async function poll() {
    const me = L; if (!me?.nonce || !$("#tg-go")) return;
    const state = t => { const el = $("#tg-state"); if (el) el.textContent = t; }, msg = t => { const el = $("#gate-msg"); if (el) el.textContent = t; };
    if (Date.now() > me.until) { msg("Время входа истекло — нажмите кнопку ещё раз."); return botLogin(); }
    let j = {}; try { j = await fn("telegram-auth", { action: "poll", nonce: me.nonce }); } catch {}
    if (me !== L) return;
    if (j.denied) { msg("Слишком много попыток — получите новый код."); return botLogin(); }
    if (j.expired) { msg("Время входа истекло — нажмите кнопку ещё раз."); return botLogin(); }
    if (j.opened) {
      const box = $("#otp");
      if (box?.dataset.st === "wait") { box.dataset.st = "sent"; state("Код отправлен в Telegram — введите его"); if (!document.activeElement?.classList.contains("otp-d")) box.querySelector(".otp-d")?.focus({ preventScroll: true }); }
    }
    me.timer = setTimeout(poll, document.hidden ? 4000 : j.opened ? 6000 : 2000);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && L?.started && $("#tg-go")) { clearTimeout(L.timer); poll(); } });
  // the fallback widget redirects back with signed user data in the query string
  async function widgetAuth(user) {
    gate("wait");
    try {
      const j = await fn("telegram-auth", user);
      if (!j.token_hash) throw new Error("Сервер не подтвердил вход");
      const { error } = await sb.auth.verifyOtp({ token_hash: j.token_hash, type: "magiclink" });
      if (error) throw error;
      return start();
    } catch (e) { gate("login", errText(e)); }
  }

  // subscription: plans come from the server, the invoice opens in @CryptoBot, access is checked until it opens
  let ACC = null, payTimer = 0;
  async function payGate() {
    const box = $("#pay-plans"), note = $("#pay-note"), out = $("#gate-msg");
    $("#pay-key").onclick = () => gate("key");
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return gate("login");
    let pl;
    try { pl = await fn("billing", { action: "plans" }, session.access_token); }
    catch (e) { box.innerHTML = ""; out.textContent = errText(e); return; }
    const per = p => p.days >= 60 ? ` · $${(p.price / (p.days / 30)).toFixed(2).replace(/\.00$/, "")}/мес` : "";
    box.removeAttribute("aria-busy");
    box.innerHTML = pl.plans.map((p, i) => `<button type="button" class="pay-card${p.id === "year" ? " best" : ""}" data-plan="${esc(p.id)}" style="--d:${i * 70}ms">
      ${p.id === "year" ? `<span class="pay-badge">Выгоднее всего</span>` : ""}
      <span class="pay-name">${esc(LANG === "en" ? p.name_en : p.name)}</span>
      <span class="pay-price">$${p.price}${p.price < p.full ? ` <s>$${p.full}</s>` : ""}</span>
      <span class="pay-sub">${p.days} дней${per(p)}</span></button>`).join("");
    if (pl.founder) note.insertAdjacentHTML("beforebegin", `<p class="pay-founder">🔥 Цена основателя${pl.left ? ` — для первых 20, осталось мест: ${pl.left}` : " — закреплена за вами"}. Сохраняется при продлении.</p>`);
    box.addEventListener("click", async e => {
      const b = e.target.closest("[data-plan]"); if (!b || box.classList.contains("busy")) return;
      box.classList.add("busy"); b.classList.add("on"); out.textContent = "";
      const w = window.open("", "_blank"); // opened right away so the browser does not block it
      try {
        const r = await fn("billing", { action: "invoice", plan: b.dataset.plan }, session.access_token);
        if (w) w.location.href = r.url; else location.href = r.url;
        note.innerHTML = `<span class="pay-wait"></span> Ждём оплату в Telegram… Если окно не открылось — <a href="${esc(r.url)}" target="_blank" rel="noopener">откройте счёт</a>.`;
        clearInterval(payTimer); payTimer = setInterval(payCheck, 4000);
      } catch (err) { if (w) w.close(); out.textContent = errText(err); }
      box.classList.remove("busy"); b.classList.remove("on");
    });
  }
  async function payCheck() {
    if (!$("#pay-plans")) return clearInterval(payTimer);
    try {
      const { data } = await sb.rpc("my_access");
      if (data?.has_access) { clearInterval(payTimer); const n = $("#pay-note"); if (n) n.innerHTML = "✅ Оплата получена — открываю…"; setTimeout(start, 700); }
    } catch {}
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && payTimer) payCheck(); });

  // This delta is bound to the existing application bundle. Apply it only after
  // the normal access check and decryption, before adding the session watermark.
  const WEEKLY_DELTA = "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";

  async function applyAppUpdate(code) {
    try {
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();
      const normalized = code.replace(/\r\n/g, "\n");
      const baseline = normalized.replace(/(const WATERMARK = ")wm[0-9a-f]{32}(";)/i, "$1" + WM0 + "$2").trimEnd();
      const material = await crypto.subtle.digest("SHA-256", encoder.encode("TradeHush/weekly-review/v1\n" + baseline));
      const key = await crypto.subtle.importKey("raw", material, "AES-GCM", false, ["decrypt"]);
      const sealed = Uint8Array.from(atob(WEEKLY_DELTA), c => c.charCodeAt(0));
      const delta = await crypto.subtle.decrypt({ name: "AES-GCM", iv: sealed.slice(0, 12) }, key, sealed.slice(12));
      const edits = JSON.parse(decoder.decode(delta));
      const lines = normalized.split("\n");
      for (const [start, end, expected, replacement] of edits.reverse()) {
        const hash = await crypto.subtle.digest("SHA-256", encoder.encode(lines.slice(start, end).join("\n")));
        const observed = Array.from(new Uint8Array(hash), x => x.toString(16).padStart(2, "0")).join("");
        if (observed !== expected) throw new Error("Update baseline mismatch");
        lines.splice(start, end - start, ...replacement);
      }
      return lines.join("\n");
    } catch (error) {
      console.warn("TradeHush: the application update could not be applied.", error);
      return code;
    }
  }

  async function loadApp(session) {
    const [k, enc] = await Promise.all([
      fn("app-key", {}, session.access_token),
      fetch(APP_FILE, { cache: "force-cache" }).then(r => { if (!r.ok) throw new Error("app " + r.status); return r.arrayBuffer(); }),
    ]);
    const raw = Uint8Array.from(atob(k.key), c => c.charCodeAt(0));
    const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    const buf = new Uint8Array(enc);
    const code = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf.slice(0, 12) }, key, buf.slice(12)));
    const s = document.createElement("script");
    const weekly = await applyAppUpdate(code);
    const updated = window.TradeHushJournal?.applyTo(weekly) ?? weekly;
    s.src = URL.createObjectURL(new Blob([updated.split(WM0).join(k.wm)], { type: "text/javascript" }));
    document.body.append(s);
  }

  // a content creator's link (?r=CODE): remembered for 30 days (the first creator wins), the visit is counted once per browser
  const REF_DAYS = 30;
  (function refCapture() {
    const q = new URLSearchParams(location.search), code = (q.get("r") || q.get("ref") || "").trim().toLowerCase();
    if (!q.has("r") && !q.has("ref")) return;
    q.delete("r"); q.delete("ref");
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
    if (!/^[a-z0-9_-]{3,32}$/.test(code)) return;
    let vid = "";
    try {
      vid = localStorage.getItem("th.vid") || "";
      if (!/^[a-z0-9]{8,40}$/.test(vid)) { vid = (crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now()).replace(/[^a-z0-9]/g, "").slice(0, 32); localStorage.setItem("th.vid", vid); }
      const cur = JSON.parse(localStorage.getItem("th.ref") || "null");
      if (!cur || Date.now() - cur.at > REF_DAYS * 864e5) localStorage.setItem("th.ref", JSON.stringify({ code, at: Date.now() }));
    } catch {}
    if (sb && vid) sb.rpc("ref_hit", { p_code: code, p_visitor: vid }).then(() => {}, () => {});
  })();
  // after sign-in: tie a new account to the creator whose link brought it (the server accepts only new accounts, once)
  function refClaim() {
    let r = null; try { r = JSON.parse(localStorage.getItem("th.ref") || "null"); } catch {}
    if (!r?.code || Date.now() - r.at > REF_DAYS * 864e5) return;
    sb.rpc("ref_claim", { p_code: r.code }).then(({ error }) => { if (!error) try { localStorage.removeItem("th.ref"); } catch {} }, () => {});
  }

  // a public journal (?p=slug): read-only, no sign-in, only what its author chose to show
  async function publicView(slug) {
    document.body.classList.remove("gated");
    document.body.innerHTML = `<main class="pj-page"><p class="hint">Загружаю журнал…</p></main>`;
    const host = $(".pj-page");
    const { data, error } = await sb.rpc("public_journal", { p_slug: slug });
    const cta = `<a class="btn primary" href="./">Вести свой журнал в TradeHush — бесплатно</a>`;
    if (error || !data?.data) { host.innerHTML = `<section class="pj-card"><h1>Журнал не найден</h1><p class="hint">Ссылка неверная или автор закрыл доступ.</p>${cta}</section>`; return; }
    renderPublic(host, data);
    document.title = (data.data.name ? data.data.name + " — " : "") + "журнал трейдера · TradeHush";
  }
  // the same page inside the app («Трейдеры» section) — the app calls window.thRenderPublic
  function renderPublic(host, data, inApp) {
    const cta = inApp ? "" : `<a class="btn primary" href="./">Вести свой журнал в TradeHush — бесплатно</a>`;
    const D = data.data, cur = esc(D.cur || "USDT");
    const n = (v, d = 2) => v == null || !isFinite(v) ? "—" : Number(v).toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d });
    const R = v => v == null || !isFinite(v) ? "—" : (v > 0 ? "+" : "") + Number(v).toFixed(2) + "R";
    const P = v => v == null || !isFinite(v) ? "—" : (v > 0 ? "+" : "") + Number(v).toFixed(2) + "%";
    const W = v => v == null ? "—" : Math.round(v * 100) + "%";
    const sg = v => v > 0 ? "up" : v < 0 ? "down" : "";
    const tile = (l, v, cls = "", sub = "") => `<div class="kpi"><span>${l}</span><b class="${cls}">${v}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
    const curve = c => {
      if (!c || c.length < 2) return "";
      const lo = Math.min(0, ...c), hi = Math.max(0, ...c), sp = hi - lo || 1, w = 640, h = 160, X = i => 8 + (w - 16) * i / (c.length - 1), Y = v => 8 + (h - 16) * (1 - (v - lo) / sp);
      const pts = c.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(" "), col = c[c.length - 1] >= 0 ? "var(--up)" : "var(--down)";
      return `<svg viewBox="0 0 ${w} ${h}" class="pj-curve" preserveAspectRatio="none" role="img" aria-label="Кривая доходности"><line x1="8" x2="${w - 8}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)"/><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
    };
    const K = D.kpis, parts = [];
    parts.push(`<header class="pj-head"><span class="eyebrow">Публичный журнал TradeHush</span><h1>${D.name ? "Журнал трейдера " + esc(D.name) : "Журнал трейдера"}</h1>
      <p class="hint">Обновлён ${esc(new Date(data.updated_at).toLocaleString("ru-RU", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }))}${D.since ? ` · статистика с ${esc(new Date(D.since).toLocaleDateString("ru-RU"))}` : ""}</p></header>`);
    const tiles = [];
    if (K) tiles.push(tile("Сделок", K.n, "", `${K.wins} в плюс · ${K.losses} в минус`), tile("Винрейт", W(K.wr)), tile("Средний R", R(K.avgR), sg(K.avgR), `итого ${R(K.totalR)}`),
      tile("Profit factor", K.pf === "inf" ? "∞" : K.pf == null ? "—" : Number(K.pf).toFixed(2), K.pf === "inf" || K.pf >= 1 ? "up" : "down"), tile("Макс. просадка", K.dd ? "−" + Number(K.dd).toFixed(2) + "%" : "0%", K.dd ? "down" : ""));
    if (D.pct != null) tiles.push(tile("Доходность", P(D.pct), sg(D.pct)));
    if (D.money) tiles.push(tile("P&L", n(D.money.pnl), sg(D.money.pnl), cur), tile("Баланс", n(D.money.balance), "", cur));
    if (tiles.length) parts.push(`<section class="pj-card"><div class="kpis">${tiles.join("")}</div>${D.curve ? curve(D.curve) : ""}</section>`);
    else if (D.curve) parts.push(`<section class="pj-card">${curve(D.curve)}</section>`);
    if (D.strategies?.length) parts.push(`<section class="pj-card"><h2>Стратегии</h2><div class="table-wrap"><table class="trades overview"><thead><tr><th>Стратегия</th><th class="n">Сделок</th><th class="n">Винрейт</th><th class="n">Средний R</th><th class="n">Итого</th></tr></thead><tbody>
      ${D.strategies.map(s => `<tr><td><b>${esc(s.title)}</b></td><td class="n">${s.n}</td><td class="n">${W(s.wr)}</td><td class="n ${sg(s.avgR)}">${R(s.avgR)}</td><td class="n ${sg(s.totalR)}">${R(s.totalR)}</td></tr>`).join("")}</tbody></table></div></section>`);
    if (D.emotions?.length) parts.push(`<section class="pj-card"><h2>Эмоции и результат</h2><div class="table-wrap"><table class="trades overview"><thead><tr><th>Эмоция</th><th class="n">Сделок</th><th class="n">Винрейт</th><th class="n">Средний R</th></tr></thead><tbody>
      ${D.emotions.map(e => `<tr><td><span class="emo" style="--ec:${esc(e.c)}"><i></i>${esc(e.l)}</span></td><td class="n">${e.n}</td><td class="n">${W(e.wr)}</td><td class="n ${sg(e.avgR)}">${R(e.avgR)}</td></tr>`).join("")}</tbody></table></div></section>`);
    if (D.trades?.length) {
      const pr = D.show?.prices, st = D.trades.some(t => t.st), em = D.trades.some(t => t.emo?.length), pc = D.trades.some(t => t.pct != null), pm = D.trades.some(t => t.pnl != null);
      parts.push(`<section class="pj-card"><h2>Сделки <small>${D.trades.length}${D.trades.length >= 300 ? " последних" : ""}</small></h2><div class="table-wrap"><table class="trades overview"><thead><tr><th>Дата</th><th>Инструмент</th>${st ? "<th>Стратегия</th>" : ""}${pr ? '<th class="n">Вход</th><th class="n">Стоп</th><th class="n">Выход</th>' : ""}<th class="n">R</th>${pc ? '<th class="n">%</th>' : ""}${pm ? '<th class="n">P&amp;L</th>' : ""}${em ? "<th>Эмоции</th>" : ""}</tr></thead><tbody>
        ${D.trades.map(t => `<tr class="${t.r > 0 ? "win" : t.r < 0 ? "loss" : ""}"><td>${esc(String(t.d || "").split("-").reverse().join("."))}</td><td><b>${esc(t.sym || "—")}</b><div class="meta-s">${t.side === "short" ? "шорт" : "лонг"}</div></td>${st ? `<td>${esc(t.st || "")}</td>` : ""}
          ${pr ? `<td class="n">${esc(t.e ?? "")}</td><td class="n">${esc(t.s ?? "")}</td><td class="n">${esc(t.x ?? "")}</td>` : ""}<td class="n ${sg(t.r)}">${R(t.r)}</td>${pc ? `<td class="n ${sg(t.pct)}">${P(t.pct)}</td>` : ""}${pm ? `<td class="n ${sg(t.pnl)}">${n(t.pnl)}</td>` : ""}
          ${em ? `<td>${(t.emo || []).map(([l, c]) => `<span class="emo" style="--ec:${esc(c)}"><i></i>${esc(l)}</span>`).join("")}</td>` : ""}</tr>`).join("")}</tbody></table></div></section>`);
    }
    if (parts.length === 1) parts.push(`<section class="pj-card"><p class="hint">Автор пока ничего не открыл для просмотра.</p></section>`);
    if (!inApp) parts.push(`<footer class="pj-foot"><span>Журнал ведётся в TradeHush — эмоции, правила и разбор ошибок трейдера.</span>${cta}</footer>`);
    host.innerHTML = parts.join("");
  }
  window.thRenderPublic = renderPublic;

  async function start() {
    if (!sb) return gate("config");
    const q = new URLSearchParams(location.search);
    const pslug = (q.get("p") || "").trim().toLowerCase();
    if (/^[a-z0-9_-]{3,32}$/.test(pslug)) return publicView(pslug);
    if (q.has("hash") && q.has("id") && q.has("auth_date")) {
      const user = {};
      for (const k of ["id", "first_name", "last_name", "username", "photo_url", "auth_date", "hash"]) if (q.has(k)) user[k] = q.get(k);
      history.replaceState(null, "", location.pathname + location.hash);
      return widgetAuth(user);
    }
    gate("wait");
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return gate("login");
    refClaim();
    let acc;
    try { const r = await sb.rpc("my_access"); if (r.error) throw r.error; acc = r.data; }
    catch (e) { return gate("login", "Не удалось проверить доступ: " + errText(e)); }
    ACC = acc;
    if (!acc?.has_access) return gate(acc?.blocked ? "blocked" : "pay");
    try { await loadApp(session); }
    catch (e) { gate("login", "Не удалось загрузить приложение: " + errText(e) + ". Обновите страницу."); }
  }
  start();
})();
