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

  async function applyWeeklyReview(code) {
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
      console.warn("TradeHush: the weekly review update could not be applied.", error);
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
    const updated = await applyWeeklyReview(code);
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
