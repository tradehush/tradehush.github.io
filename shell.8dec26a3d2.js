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
