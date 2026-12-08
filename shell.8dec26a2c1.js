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
    const updated = await applyAppUpdate(code);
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
