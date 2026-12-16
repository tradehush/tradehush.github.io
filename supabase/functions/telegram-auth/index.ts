// Вход через Telegram. Два способа:
//  1) через бота (основной): сайт получает одноразовый номер входа, человек открывает бота и нажимает «Старт»,
//     бот присылает 6-значный код, человек вводит его на сайте и получает токен входа в Supabase;
//  2) через Telegram Login Widget (запасной): проверка подписи данных виджета токеном бота.
// Секреты (Supabase → Edge Functions → Secrets):
//   TELEGRAM_BOT_TOKEN — токен бота от @BotFather
//   ADMIN_TELEGRAM_ID  — ваш числовой Telegram ID (узнать: @userinfobot); этот аккаунт станет администратором
// SUPABASE_URL и SUPABASE_SERVICE_ROLE_KEY Supabase подставляет сам.
// Для входа через бота нужна таблица tg_login (supabase/schema-tglogin.sql) и один раз — кнопка
// «Включить вход через бота» в панели администратора (она подключает этого бота к функции).
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const ADMIN_ID = (Deno.env.get("ADMIN_TELEGRAM_ID") ?? "").trim();
const SELF_URL = (Deno.env.get("SUPABASE_URL") ?? "") + "/functions/v1/telegram-auth";
const LOGIN_TTL = 10 * 60e3;
const cors = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sha = async (t: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
const sameText = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
// secret Telegram attaches to every webhook call; derived from the bot token, so no extra setting is needed
async function hookSecret() { return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tradehush-webhook:" + BOT_TOKEN))).slice(0, 48); }

async function validTelegram(data: Record<string, unknown>): Promise<boolean> {
  const { hash, ...rest } = data;
  if (typeof hash !== "string" || !BOT_TOKEN) return false;
  const check = Object.keys(rest).filter(k => rest[k] !== undefined && rest[k] !== null).sort()
    .map(k => `${k}=${rest[k]}`).join("\n");
  const secret = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(BOT_TOKEN));
  const key = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = hex(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(check)));
  const fresh = Date.now() / 1000 - Number(rest.auth_date) < 600; // данные входа живут 10 минут
  return sameText(sig, hash) && fresh;
}

// создаёт пользователя при первом входе и выдаёт одноразовый токен входа
async function sessionFor(tg: { id: string; username?: string | null; first_name?: string | null; photo_url?: string | null }) {
  const email = `tg${tg.id}@telegram.login`;
  const meta = { tg_id: tg.id, username: tg.username ?? null, first_name: tg.first_name ?? null, photo_url: tg.photo_url ?? null };
  await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: meta }).catch(() => null);
  const { data: link, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (error || !link?.properties?.hashed_token || !link.user) return null;
  const uid = link.user.id;
  await admin.from("profiles").upsert({ id: uid, tg_id: Number(tg.id), username: meta.username, first_name: meta.first_name, photo_url: meta.photo_url });
  if (ADMIN_ID && ADMIN_ID === tg.id) await admin.from("admins").upsert({ user_id: uid });
  await applyGrant(uid, meta.username, tg.id);
  return link.properties.hashed_token;
}

const FOREVER = "2100-01-01T00:00:00Z";
async function applyGrant(uid: string, username: string | null, tgId: string) {
  const u = String(username ?? "").toLowerCase().replace(/^@/, "");
  if (!u) return false;
  const { data: rows } = await admin.from("grants").update({ applied_at: new Date().toISOString(), applied_user: uid })
    .eq("username", u).is("applied_at", null).select("*");
  const g = rows?.[0];
  if (!g) return false;
  const { data: m } = await admin.from("memberships").select("expires_at, founder").eq("user_id", uid).maybeSingle();
  const until = g.days == null ? FOREVER : new Date(Math.max(Date.now(), m ? Date.parse(m.expires_at) : 0) + g.days * 864e5).toISOString();
  await admin.from("memberships").upsert({ user_id: uid, expires_at: until, blocked: false, key_code: "GIFT", founder: !!m?.founder, reminded_at: null, ended_notice_at: null, updated_at: new Date().toISOString() });
  await tg("sendMessage", { chat_id: Number(tgId), parse_mode: "HTML", text: g.days == null ? "🎁 <b>Вам открыт доступ к TradeHush навсегда.</b>" : `🎁 <b>Вам открыт доступ к TradeHush на ${g.days} дн.</b>` });
  return true;
}

async function tg(method: string, body: Record<string, unknown>) {
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json().catch(() => ({}));
}
const T = (lang: string | undefined, ru: string, en: string) => (lang ?? "").startsWith("ru") || (lang ?? "").startsWith("uk") || (lang ?? "").startsWith("be") || (lang ?? "").startsWith("kk") ? ru : en;

// ---- partner program: anyone gets a personal link (/ref) ----
const SITE = (Deno.env.get("SITE_ORIGINS") ?? "https://tradehush.github.io").split(",")[0].trim();
async function refShow(tgId: number, chat: number) {
  const { data: m, error } = await admin.rpc("ref_mine_tg", { p_tg: tgId });
  if (error || !m) {
    await tg("sendMessage", { chat_id: chat, text: "Сначала войдите на сайт TradeHush через Telegram — потом здесь появится ваша партнёрская ссылка.", reply_markup: { inline_keyboard: [[{ text: "Открыть TradeHush", url: SITE }]] } });
    return;
  }
  const link = `${SITE}/?r=${m.code}`;
  const share = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent("Журнал трейдера TradeHush: эмоции, правила, разбор ошибок и демо-счёт $10 000. Бесплатно.")}`;
  await tg("sendMessage", {
    chat_id: chat, parse_mode: "HTML", disable_web_page_preview: true,
    text: `🤝 <b>Партнёрская программа TradeHush</b>\n\nВаша ссылка:\n${link}\n\nПриглашайте людей — вы получаете <b>${m.first_percent}%</b> с первой покупки каждого приглашённого и <b>${m.percent}%</b> со всех следующих — бессрочно, пока он платит.${m.active ? "" : "\n⚠️ Ссылка сейчас отключена администратором."}\n\n📊 Переходов: ${m.hits} · Регистраций: ${m.users} · Оплатили: ${m.payers}\n💰 Начислено: $${m.earned} · Выплачено: $${m.paid_out}\nК выплате: <b>$${m.due}</b>\n\nВыплаты в USDT, от $${m.min_payout}. Засчитываются новые пользователи, вошедшие в течение 30 дней после перехода по ссылке.`,
    reply_markup: { inline_keyboard: [[{ text: "📤 Поделиться ссылкой", url: share }], [{ text: "🔄 Обновить", callback_data: "ref:show" }, { text: "💸 Запросить выплату", callback_data: "ref:pay" }]] },
  });
}

// ---- updates from Telegram (the bot) ----
async function onUpdate(u: any) {
  const msg = u.message, cb = u.callback_query;
  if (msg?.text?.startsWith("/start")) {
    const lang = msg.from?.language_code, nonce = msg.text.split(/\s+/)[1] ?? "";
    const { data: row } = nonce ? await admin.from("tg_login").select("*").eq("nonce", nonce).maybeSingle() : { data: null };
    // a sign-in link belongs to the first Telegram account that opened it
    if (!row || Date.now() - Date.parse(row.created_at) > LOGIN_TTL || row.used || row.denied || (row.tg_id && String(row.tg_id) !== String(msg.from.id))) {
      const un = String(msg.from?.username ?? "").toLowerCase();
      const { data: gift } = un ? await admin.from("grants").select("days").eq("username", un).is("applied_at", null).maybeSingle() : { data: null };
      if (gift) {
        await tg("sendMessage", { chat_id: msg.chat.id, parse_mode: "HTML", text: `🎁 <b>Вам подарен доступ к TradeHush ${gift.days == null ? "навсегда" : `на ${gift.days} дн.`}</b>
Откройте сайт, нажмите «Получить код в Telegram» и введите код — доступ включится сам.`, reply_markup: { inline_keyboard: [[{ text: "Открыть TradeHush", url: (Deno.env.get("SITE_ORIGINS") ?? "https://strategyjor.netlify.app").split(",")[0].trim() }]] } });
        return;
      }
      await tg("sendMessage", { chat_id: msg.chat.id, text: T(lang, "Это бот для входа в TradeHush. Откройте сайт TradeHush и нажмите «Получить код в Telegram».", "This bot signs you in to TradeHush. Open the TradeHush site and press “Get a code in Telegram”.") });
      return;
    }
    const otp = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const bad = row.tg_id ? String(row.code).split(":")[1] || "0" : "0"; // pressing «Старт» again does not reset failed attempts
    await admin.from("tg_login").update({ tg_id: msg.from.id, username: msg.from.username ?? null, first_name: msg.from.first_name ?? null, last_name: msg.from.last_name ?? null, code: (await sha(nonce + ":" + otp)) + ":" + bad }).eq("nonce", nonce);
    await tg("sendMessage", {
      chat_id: msg.chat.id, parse_mode: "HTML",
      text: T(lang, `Ваш код входа в TradeHush:\n\n<code>${otp.slice(0, 3)} ${otp.slice(3)}</code>\n\nВведите его на сайте. Код действует 10 минут.\nНикому не сообщайте этот код.`,
        `Your TradeHush sign-in code:\n\n<code>${otp.slice(0, 3)} ${otp.slice(3)}</code>\n\nEnter it on the site. The code is valid for 10 minutes.\nNever share this code.`),
    });
    return;
  }
  if (msg?.text && /^\/(ref|partner|referral)(@\w+)?\s*$/i.test(msg.text.trim())) { await refShow(msg.from.id, msg.chat.id); return; }
  if (msg?.text && /^\/(pay|buy|tariffs|subscribe)(@\w+)?\s*$/i.test(msg.text.trim())) {
    await tg("sendMessage", { chat_id: msg.chat.id, text: T(msg.from?.language_code,
      "Все функции TradeHush сейчас бесплатны. Откройте сайт и войдите через Telegram.",
      "All TradeHush features are currently free. Open the site and sign in with Telegram.") });
    return;
  }
  if (msg?.text) {
    await tg("sendMessage", { chat_id: msg.chat.id, text: T(msg.from?.language_code, "Это бот для входа в TradeHush. Откройте сайт и нажмите «Получить код в Telegram».", "This bot signs you in to TradeHush. Open the site and press “Get a code in Telegram”.") });
    return;
  }
  if (cb?.id && cb.data === "ref:show") { await tg("answerCallbackQuery", { callback_query_id: cb.id }); await refShow(cb.from.id, cb.message?.chat?.id ?? cb.from.id); return; }
  if (cb?.id && cb.data === "ref:pay") {
    const { data: m, error } = await admin.rpc("ref_request_tg", { p_tg: cb.from.id });
    if (error) { await tg("answerCallbackQuery", { callback_query_id: cb.id, text: String(error.message).replace(/^.*?ERROR:\s*/, ""), show_alert: true }); return; }
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "Запрос отправлен — администратор свяжется с вами в Telegram.", show_alert: true });
    const who = cb.from.username ? "@" + cb.from.username : (cb.from.first_name || "без ника");
    if (ADMIN_ID) await tg("sendMessage", { chat_id: ADMIN_ID, parse_mode: "HTML", text: `💸 <b>Запрос выплаты партнёру</b>\n${who} (id ${cb.from.id})\nК выплате: <b>$${m.due}</b>\nСсылка: ?r=${m.code} · оплатили ${m.payers} из ${m.users}\n\nПосле перевода отметьте выплату в админ-панели → «Реферальная программа».` });
    return;
  }
  if (cb?.id && String(cb.data ?? "").startsWith("buy:")) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id, show_alert: true,
      text: T(cb.from?.language_code, "Все функции TradeHush сейчас бесплатны.", "All TradeHush features are currently free.") });
    return;
  }
  if (cb?.id) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: T(cb.from?.language_code, "Теперь вход по коду: начните вход на сайте заново.", "Sign-in now uses a code: start again on the site."), show_alert: true });
  }
}

// Only our site may call this function from a browser (SITE_ORIGINS secret, comma-separated; requests without an Origin,
// such as Telegram's webhook, are not browser requests and pass). Plus a best-effort per-instance rate limit.
const ORIGINS = (Deno.env.get("SITE_ORIGINS") ?? "https://strategyjor.netlify.app").split(",").map(s => s.trim()).filter(Boolean);
const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number) {
  const now = Date.now(), a = (hits.get(key) ?? []).filter(t => now - t < windowMs);
  a.push(now); hits.set(key, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}
function guarded(handle: (req: Request) => Promise<Response>) {
  return async (req: Request) => {
    const o = req.headers.get("Origin");
    if (o && !ORIGINS.includes(o)) return new Response("forbidden origin", { status: 403 });
    const res = await handle(req);
    const h = new Headers(res.headers);
    h.set("Access-Control-Allow-Origin", o ?? ORIGINS[0]); h.set("Vary", "Origin");
    return new Response(res.body, { status: res.status, headers: h });
  };
}
const CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const b64url = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

Deno.serve(guarded(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  // webhook from Telegram
  const hook = req.headers.get("X-Telegram-Bot-Api-Secret-Token");
  if (hook !== null) {
    if (!BOT_TOKEN || !sameText(hook, await hookSecret())) return new Response("forbidden", { status: 403 });
    try { await onUpdate(await req.json()); } catch (e) { console.error(e); }
    return new Response("ok");
  }

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "?";
  let data: Record<string, any>;
  try { data = await req.json(); } catch { return json({ error: "Неверный запрос" }, 400); }

  // 1) sign-in through the bot
  if (data.action === "init") {
    if (limited("init:" + ip, 20, 10 * 60e3)) return json({ error: "Слишком много попыток входа. Подождите несколько минут." }, 429);
    const nonce = b64url(crypto.getRandomValues(new Uint8Array(24)));
    const code = [...crypto.getRandomValues(new Uint8Array(4))].map(x => CODE_ABC[x % CODE_ABC.length]).join("");
    await admin.from("tg_login").delete().lt("created_at", new Date(Date.now() - 864e5).toISOString());
    const { error } = await admin.from("tg_login").insert({ nonce, code });
    if (error) return json({ error: "Вход через бота ещё не настроен" }, 500);
    return json({ nonce, code, ttl: LOGIN_TTL });
  }
  if (data.action === "poll") {
    const nonce = String(data.nonce ?? "");
    if (!nonce || limited("poll:" + nonce, 400, LOGIN_TTL)) return json({ error: "Неверный запрос" }, 400);
    const { data: row } = await admin.from("tg_login").select("*").eq("nonce", nonce).maybeSingle();
    if (!row || Date.now() - Date.parse(row.created_at) > LOGIN_TTL) return json({ expired: true });
    if (row.denied) return json({ denied: true });
    if (row.used) return json({ expired: true });
    return json({ pending: true, opened: !!row.tg_id });
  }
  if (data.action === "code") {
    const nonce = String(data.nonce ?? ""), code = String(data.code ?? "").replace(/\D/g, "");
    if (!nonce || code.length !== 6) return json({ error: "Введите 6 цифр из сообщения бота" }, 400);
    if (limited("code:" + nonce, 20, LOGIN_TTL)) return json({ error: "Слишком много попыток — получите новый код" }, 429);
    const { data: row } = await admin.from("tg_login").select("*").eq("nonce", nonce).maybeSingle();
    if (!row || Date.now() - Date.parse(row.created_at) > LOGIN_TTL || row.used) return json({ expired: true, error: "Код устарел — получите новый" }, 400);
    if (row.denied) return json({ expired: true, error: "Слишком много попыток — получите новый код" }, 400);
    if (!row.tg_id) return json({ error: "Сначала откройте бота и нажмите «Старт»" }, 400);
    // в поле code хранится «хеш:число ошибок» — сам код в базе не лежит
    const [hash, bad] = String(row.code).split(":");
    if (!sameText(await sha(nonce + ":" + code), hash)) {
      const n = (+bad || 0) + 1;
      await admin.from("tg_login").update(n >= 5 ? { denied: true } : { code: hash + ":" + n }).eq("nonce", nonce);
      return json(n >= 5 ? { expired: true, error: "Слишком много попыток — получите новый код" } : { error: "Неверный код" }, 400);
    }
    const { data: took } = await admin.from("tg_login").update({ used: true }).eq("nonce", nonce).eq("used", false).select("nonce");
    if (!took?.length) return json({ expired: true, error: "Код устарел — получите новый" }, 400);
    const token = await sessionFor({ id: String(row.tg_id), username: row.username, first_name: row.first_name });
    if (!token) return json({ error: "Не удалось создать сессию" }, 500);
    return json({ token_hash: token });
  }
  // connects the bot to this function (administrator only, once)
  if (data.action === "setup") {
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u } = jwt ? await admin.auth.getUser(jwt) : { data: null };
    const { data: isAdm } = u?.user ? await admin.from("admins").select("user_id").eq("user_id", u.user.id).maybeSingle() : { data: null };
    if (!isAdm) return json({ error: "Только для администратора" }, 403);
    if (!BOT_TOKEN) return json({ error: "На сервере не задан TELEGRAM_BOT_TOKEN" }, 500);
    const r = await tg("setWebhook", { url: SELF_URL, secret_token: await hookSecret(), allowed_updates: ["message", "callback_query"], drop_pending_updates: true });
    await tg("setMyCommands", { commands: [{ command: "ref", description: "Партнёрская программа — моя ссылка" }] });
    return r.ok ? json({ ok: true }) : json({ error: "Telegram: " + (r.description ?? "ошибка") }, 400);
  }

  // 2) Telegram Login Widget (fallback)
  if (limited("ip:" + ip, 30, 10 * 60e3)) return json({ error: "Слишком много попыток входа. Подождите несколько минут." }, 429);
  if (!(await validTelegram(data))) return json({ error: "Не удалось подтвердить вход через Telegram. Попробуйте ещё раз." }, 401);
  const token = await sessionFor({ id: String(data.id), username: data.username, first_name: data.first_name, photo_url: data.photo_url });
  if (!token) return json({ error: "Не удалось создать сессию" }, 500);
  return json({ token_hash: token });
}));
