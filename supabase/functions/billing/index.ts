// Подписка TradeHush через Crypto Pay (@CryptoBot): счета, подтверждение оплаты, продление доступа, напоминания в боте.
// Секреты (Edge Functions → Secrets):
//   CRYPTO_PAY_TOKEN   — токен приложения из @CryptoBot → Crypto Pay → My Apps (или из @CryptoTestnetBot для проверки)
//   CRYPTO_PAY_TESTNET — "1", пока проверяете в тестовой сети; удалите, когда переходите на настоящие оплаты
//   TELEGRAM_BOT_TOKEN, CRON_SECRET — уже заданы ранее
// Webhook в Crypto Pay: https://<проект>.supabase.co/functions/v1/billing
// Verify JWT для этой функции выключите: пользователь проверяется внутри, а Crypto Pay и cron приходят без токена.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const PAY_TOKEN = Deno.env.get("CRYPTO_PAY_TOKEN") ?? "";
const PAY_API = Deno.env.get("CRYPTO_PAY_TESTNET") === "1" ? "https://testnet-pay.crypt.bot/api" : "https://pay.crypt.bot/api";
const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") ?? "";
const ADMIN_TG = (Deno.env.get("ADMIN_TELEGRAM_ID") ?? "").trim();
const ORIGINS = (Deno.env.get("SITE_ORIGINS") ?? "https://strategyjor.netlify.app").split(",").map(s => s.trim()).filter(Boolean);
const SITE = ORIGINS[0];
// Keep payment receipts and feedback operational while subscription sales are paused.
const SUBSCRIPTION_SALES_ENABLED = false;

// тарифы: цена в долларах, оплата в USDT или TON по курсу @CryptoBot
const PLANS: Record<string, { days: number; usd: number; founder: number; ru: string; en: string }> = {
  month: { days: 30, usd: 8, founder: 6, ru: "Месяц", en: "Month" },
  quarter: { days: 90, usd: 21, founder: 16, ru: "3 месяца", en: "3 months" },
  year: { days: 365, usd: 69, founder: 54, ru: "Год", en: "Year" },
};
const FOUNDER_LIMIT = 20;       // «цена основателя» — первым 20 оплатившим
const FOUNDER_GRACE = 7 * 864e5; // сохраняется, если продлить не позже чем через 7 дней после окончания
const ASSETS = "USDT,TON";

const cors = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs: number) {
  const now = Date.now(), a = (hits.get(key) ?? []).filter(t => now - t < windowMs);
  a.push(now); hits.set(key, a);
  if (hits.size > 5000) hits.clear();
  return a.length > max;
}
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const sameText = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const dateRu = (t: string | number) => new Date(t).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Moscow" });

async function tg(method: string, body: Record<string, unknown>) {
  if (!BOT_TOKEN) return {};
  const r = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json().catch(() => ({}));
}
async function cryptoPay(method: string, params: Record<string, unknown>) {
  const r = await fetch(`${PAY_API}/${method}`, { method: "POST", headers: { "Content-Type": "application/json", "Crypto-Pay-API-Token": PAY_TOKEN }, body: JSON.stringify(params) });
  const j = await r.json().catch(() => ({}));
  if (!j.ok) throw new Error("Crypto Pay: " + (j.error?.name || r.status));
  return j.result;
}

// цены для пользователя: «цена основателя», если она за ним закреплена или ещё остались места
async function priceFor(uid: string) {
  const { data: m } = await admin.from("memberships").select("founder, expires_at").eq("user_id", uid).maybeSingle();
  let founder = false, left = 0;
  if (m?.founder && Date.parse(m.expires_at) > Date.now() - FOUNDER_GRACE) founder = true;
  if (!m?.founder) {
    const { count } = await admin.from("memberships").select("user_id", { count: "exact", head: true }).eq("founder", true);
    left = Math.max(0, FOUNDER_LIMIT - (count ?? 0));
    founder = left > 0;
  }
  return { founder, left, plans: Object.entries(PLANS).map(([id, p]) => ({ id, days: p.days, name: p.ru, name_en: p.en, price: founder ? p.founder : p.usd, full: p.usd })) };
}

async function invoiceFor(uid: string, plan: string) {
  const p = PLANS[plan];
  if (!p) throw new Error("Неизвестный тариф");
  if (!PAY_TOKEN) throw new Error("Оплата ещё не настроена");
  const { founder } = await priceFor(uid);
  const amount = founder ? p.founder : p.usd;
  // открытый счёт на тот же тариф и сумму (моложе 50 минут) отдаём повторно, а не плодим новые
  const { data: old } = await admin.from("payments").select("invoice_id, pay_url").eq("user_id", uid).eq("plan", plan).eq("amount", amount)
    .eq("status", "active").gt("created_at", new Date(Date.now() - 50 * 60e3).toISOString()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (old?.pay_url) return { url: old.pay_url, amount, founder, plan: p };
  const inv = await cryptoPay("createInvoice", {
    currency_type: "fiat", fiat: "USD", amount: String(amount), accepted_assets: ASSETS,
    description: `TradeHush — ${p.ru} (${p.days} дней доступа)${founder ? " · цена основателя" : ""}`,
    payload: JSON.stringify({ u: uid, p: plan }), expires_in: 3600,
    paid_btn_name: "callback", paid_btn_url: SITE, allow_comments: false, allow_anonymous: false,
  });
  const url = inv.bot_invoice_url || inv.mini_app_invoice_url || inv.web_app_invoice_url;
  await admin.from("payments").insert({ invoice_id: inv.invoice_id, user_id: uid, plan, days: p.days, amount, founder, pay_url: url });
  return { url, amount, founder, plan: p };
}

// оплата пришла: один раз отмечаем счёт и продлеваем доступ (новые дни прибавляются к оставшимся)
async function paid(inv: any) {
  const { data: rows } = await admin.from("payments").update({ status: "paid", paid_at: new Date().toISOString(), asset: inv.paid_asset ?? inv.asset ?? null })
    .eq("invoice_id", inv.invoice_id).neq("status", "paid").select("*");
  const row = rows?.[0];
  if (!row) return; // уже обработан или чужой счёт
  if (inv.fiat && inv.fiat !== "USD") return;
  if (Number(inv.amount) + 1e-9 < Number(row.amount)) return;
  const { data: m } = await admin.from("memberships").select("expires_at, founder").eq("user_id", row.user_id).maybeSingle();
  const base = Math.max(Date.now(), m ? Date.parse(m.expires_at) : 0);
  const until = new Date(base + row.days * 864e5).toISOString();
  await admin.from("memberships").upsert({
    user_id: row.user_id, expires_at: until, key_code: "PAY", founder: !!(m?.founder || row.founder),
    reminded_at: null, ended_notice_at: null, updated_at: new Date().toISOString(),
  });
  const { data: pr } = await admin.from("profiles").select("tg_id").eq("id", row.user_id).maybeSingle();
  if (pr?.tg_id) await tg("sendMessage", {
    chat_id: pr.tg_id, parse_mode: "HTML",
    text: `✅ <b>Оплата получена</b>\nДоступ к TradeHush открыт до <b>${dateRu(until)}</b>.\n\nВернитесь на сайт — он откроется сам. Все ваши стратегии и сделки на месте.`,
    reply_markup: { inline_keyboard: [[{ text: "Открыть TradeHush", url: SITE }]] },
  });
}

async function plansKeyboard(uid: string) {
  const { plans, founder } = await priceFor(uid);
  return {
    founder,
    kb: { inline_keyboard: plans.map(p => [{ text: `${p.name} — $${p.price}${founder && p.price < p.full ? ` (вместо $${p.full})` : ""}`, callback_data: "buy:" + p.id }]) },
  };
}
const PLANS_NOTE = "Оплата в USDT или TON прямо в Telegram через @CryptoBot.";

// раз в час: напоминание за 2 дня до конца и сообщение, когда доступ закончился
async function cron() {
  const now = Date.now(), soon = new Date(now + 2 * 864e5).toISOString(), nowIso = new Date(now).toISOString();
  const { data: admins } = await admin.from("admins").select("user_id");
  const skip = new Set((admins ?? []).map(a => a.user_id));
  let sent = 0;
  const notify = async (m: any, text: string, field: string) => {
    if (skip.has(m.user_id)) return;
    const { data: pr } = await admin.from("profiles").select("tg_id").eq("id", m.user_id).maybeSingle();
    await admin.from("memberships").update({ [field]: nowIso }).eq("user_id", m.user_id);
    if (!pr?.tg_id) return;
    const { kb } = await plansKeyboard(m.user_id);
    const r: any = await tg("sendMessage", { chat_id: pr.tg_id, parse_mode: "HTML", text: text + "\n\n" + PLANS_NOTE, reply_markup: kb });
    if (r?.ok) sent++;
  };
  const { data: ending } = await admin.from("memberships").select("user_id, expires_at, key_code, reminded_at")
    .eq("blocked", false).gt("expires_at", nowIso).lt("expires_at", soon).limit(500);
  for (const m of ending ?? []) {
    if (m.reminded_at && Date.parse(m.reminded_at) > Date.parse(m.expires_at) - 3 * 864e5) continue;
    await notify(m, `⏳ <b>${m.key_code === "TRIAL" ? "Пробный Pro" : "Подписка Pro"} TradeHush заканчивается ${dateRu(m.expires_at)}</b>\nПотом вы перейдёте на бесплатную версию: журнал, 3 стратегии и 30 сделок в месяц — все данные сохранятся. Чтобы оставить анализ эмоций, автоимпорт, бэктест и работу без лимитов, выберите тариф Pro — новые дни прибавятся к оставшимся.`, "reminded_at");
  }
  const { data: ended } = await admin.from("memberships").select("user_id, expires_at, key_code, ended_notice_at")
    .eq("blocked", false).lt("expires_at", nowIso).gt("expires_at", new Date(now - 30 * 864e5).toISOString()).limit(500);
  for (const m of ended ?? []) {
    if (m.ended_notice_at && Date.parse(m.ended_notice_at) > Date.parse(m.expires_at)) continue;
    await notify(m, `🔓 <b>${m.key_code === "TRIAL" ? "Пробный Pro закончился" : "Подписка Pro закончилась"}</b>\nВы на бесплатной версии: журнал, 3 стратегии и 30 сделок в месяц. Все ваши стратегии и сделки на месте. Pro возвращает анализ эмоций, автоимпорт с бирж, бэктест и снимает лимиты.`, "ended_notice_at");
  }
  return { ending: ending?.length ?? 0, ended: ended?.length ?? 0, sent };
}

// доступ в подарок по Telegram-нику: если человек уже входил — сразу, иначе при его первом входе через бота
const FOREVER = "2100-01-01T00:00:00Z";
async function grants(data: any) {
  if (data.action === "grants") {
    const { data: rows } = await admin.from("grants").select("username, days, created_at, applied_at").order("created_at", { ascending: false }).limit(100);
    return { grants: rows ?? [] };
  }
  const u = String(data.username ?? "").trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\/t\.me\//, "");
  if (!/^[a-z0-9_]{4,32}$/.test(u)) throw new Error("Введите Telegram-ник, например @username");
  if (data.action === "grant-cancel") {
    await admin.from("grants").delete().eq("username", u).is("applied_at", null);
    return { ok: true };
  }
  const days = data.days == null || data.days === "forever" ? null : Math.round(Number(data.days));
  if (days != null && !(days >= 1 && days <= 3650)) throw new Error("Срок — от 1 до 3650 дней");
  const { data: pr } = await admin.from("profiles").select("id, tg_id").ilike("username", u).maybeSingle();
  if (!pr) {
    await admin.from("grants").upsert({ username: u, days, created_at: new Date().toISOString(), applied_at: null, applied_user: null });
    return { applied: false, username: u, days };
  }
  const { data: m } = await admin.from("memberships").select("expires_at, founder").eq("user_id", pr.id).maybeSingle();
  const until = days == null ? FOREVER : new Date(Math.max(Date.now(), m ? Date.parse(m.expires_at) : 0) + days * 864e5).toISOString();
  await admin.from("memberships").upsert({ user_id: pr.id, expires_at: until, blocked: false, key_code: "GIFT", founder: !!m?.founder, reminded_at: null, ended_notice_at: null, updated_at: new Date().toISOString() });
  await admin.from("grants").upsert({ username: u, days, created_at: new Date().toISOString(), applied_at: new Date().toISOString(), applied_user: pr.id });
  if (pr.tg_id) await tg("sendMessage", {
    chat_id: pr.tg_id, parse_mode: "HTML",
    text: days == null ? "🎁 <b>Вам открыт доступ к TradeHush навсегда.</b>" : `🎁 <b>Вам открыт доступ к TradeHush до ${dateRu(until)}.</b>`,
    reply_markup: { inline_keyboard: [[{ text: "Открыть TradeHush", url: SITE }]] },
  });
  return { applied: true, username: u, days, until };
}

Deno.serve(async req => {
  const o = req.headers.get("Origin");
  if (o && !ORIGINS.includes(o)) return new Response("forbidden origin", { status: 403 });
  const res = await (async () => {
    if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
    if (req.method !== "POST") return json({ error: "method" }, 405);
    const raw = await req.text();

    // 1) уведомление от Crypto Pay — проверяем подпись: HMAC-SHA256(тело, ключ = SHA256(токен))
    const sig = req.headers.get("crypto-pay-api-signature");
    if (sig) {
      if (!PAY_TOKEN) return json({ error: "not configured" }, 500);
      const key = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", enc.encode(PAY_TOKEN)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      if (!sameText(hex(await crypto.subtle.sign("HMAC", key, enc.encode(raw))), sig.toLowerCase())) return json({ error: "bad signature" }, 401);
      const u = JSON.parse(raw);
      if (u.update_type === "invoice_paid" && u.payload) await paid(u.payload);
      return json({ ok: true });
    }
    let data: any = {}; try { data = JSON.parse(raw || "{}"); } catch { return json({ error: "Неверный запрос" }, 400); }

    // 2) внутренние вызовы: cron и бот (кнопки тарифов в Telegram) — по секрету CRON_SECRET
    const cs = req.headers.get("x-cron-secret") ?? "";
    if (cs) {
      if (!CRON_SECRET || !sameText(cs, CRON_SECRET)) return json({ error: "forbidden" }, 403);
      if (data.action === "cron") return json(SUBSCRIPTION_SALES_ENABLED ? await cron() : { ok: true, paused: true });
      if (!SUBSCRIPTION_SALES_ENABLED && (data.action === "bot-plans" || data.action === "bot-buy")) {
        return json({ ok: true, paused: true });
      }
      const { data: pr } = await admin.from("profiles").select("id").eq("tg_id", Number(data.tg_id)).maybeSingle();
      if (!pr) {
        await tg("sendMessage", { chat_id: data.chat_id, text: "Сначала войдите на сайт TradeHush через Telegram — потом здесь можно будет оплатить подписку.", reply_markup: { inline_keyboard: [[{ text: "Открыть TradeHush", url: SITE }]] } });
        return json({ ok: true });
      }
      if (data.action === "bot-plans") {
        const { kb, founder } = await plansKeyboard(pr.id);
        await tg("sendMessage", { chat_id: data.chat_id, parse_mode: "HTML", text: `<b>Тарифы TradeHush</b>${founder ? "\n🔥 Для вас — цена основателя, она сохранится при продлении." : ""}\n\n${PLANS_NOTE}`, reply_markup: kb });
        return json({ ok: true });
      }
      if (data.action === "bot-buy") {
        if (limited("buy:" + pr.id, 10, 10 * 60e3)) return json({ ok: true });
        try {
          const r = await invoiceFor(pr.id, String(data.plan));
          await tg("sendMessage", { chat_id: data.chat_id, parse_mode: "HTML", text: `Счёт: <b>${r.plan.ru}</b> — $${r.amount} в USDT или TON.\nСчёт действует 1 час.`, reply_markup: { inline_keyboard: [[{ text: `Оплатить $${r.amount}`, url: r.url }]] } });
        } catch (e) { await tg("sendMessage", { chat_id: data.chat_id, text: "Не удалось создать счёт: " + (e as Error).message }); }
        return json({ ok: true });
      }
      return json({ error: "Неверный запрос" }, 400);
    }

    // 3) сайт: тарифы и счёт на оплату для вошедшего пользователя
    const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: ud } = jwt ? await admin.auth.getUser(jwt) : { data: null };
    const user = ud?.user;
    if (!user) return json({ error: "Войдите через Telegram" }, 401);
    if (!SUBSCRIPTION_SALES_ENABLED && (data.action === "plans" || data.action === "invoice")) {
      return json({ error: "TradeHush бесплатен. Подписки приостановлены.", code: "billing_paused" }, 410);
    }
    if (data.action === "plans") return json(await priceFor(user.id));
    // a message to the developer: saved for the admin panel and sent to the admin in Telegram
    if (data.action === "feedback") {
      if (limited("fb:" + user.id, 6, 60 * 60e3)) return json({ error: "Слишком много сообщений. Попробуйте через час." }, 429);
      const text = String(data.text ?? "").trim().slice(0, 2000), kind = ["bug", "idea", "other"].includes(data.kind) ? data.kind : "other";
      if (text.length < 3) return json({ error: "Напишите, что случилось или что хотите предложить" }, 400);
      const { data: pr } = await admin.from("profiles").select("username, first_name").eq("id", user.id).maybeSingle();
      const who = pr?.username ? "@" + pr.username : (pr?.first_name || "без имени");
      const { error } = await admin.from("feedback").insert({ user_id: user.id, username: pr?.username ?? pr?.first_name ?? null, kind, text, page: String(data.page ?? "").slice(0, 120), ua: String(data.ua ?? "").slice(0, 200) });
      if (error) return json({ error: "Не удалось сохранить сообщение" }, 500);
      const esc = (t: string) => t.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
      if (ADMIN_TG) await tg("sendMessage", { chat_id: ADMIN_TG, parse_mode: "HTML", text: `${kind === "bug" ? "🐞 Ошибка" : kind === "idea" ? "💡 Пожелание" : "✉️ Сообщение"} от ${esc(who)}

${esc(text)}${data.page ? "\n\n<i>Раздел: " + esc(String(data.page).slice(0, 120)) + "</i>" : ""}` });
      return json({ ok: true });
    }
    if (String(data.action).startsWith("fb-")) {
      const { data: adm } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!adm) return json({ error: "Только для администратора" }, 403);
      if (data.action === "fb-list") { const { data: rows } = await admin.from("feedback").select("*").order("created_at", { ascending: false }).limit(200); return json({ items: rows ?? [] }); }
      const id = Number(data.id); if (!Number.isFinite(id)) return json({ error: "Неверный запрос" }, 400);
      if (data.action === "fb-done") await admin.from("feedback").update({ done: !!data.done }).eq("id", id);
      else if (data.action === "fb-del") await admin.from("feedback").delete().eq("id", id);
      return json({ ok: true });
    }
    if (String(data.action).startsWith("grant")) {
      const { data: adm } = await admin.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
      if (!adm) return json({ error: "Только для администратора" }, 403);
      try { return json(await grants(data)); } catch (e) { return json({ error: (e as Error).message }, 400); }
    }
    if (data.action === "invoice") {
      if (limited("inv:" + user.id, 10, 10 * 60e3)) return json({ error: "Слишком много запросов. Подождите несколько минут." }, 429);
      try { const r = await invoiceFor(user.id, String(data.plan)); return json({ url: r.url, amount: r.amount }); }
      catch (e) { return json({ error: (e as Error).message }, 400); }
    }
    return json({ error: "Неверный запрос" }, 400);
  })();
  const h = new Headers(res.headers);
  h.set("Access-Control-Allow-Origin", o && ORIGINS.includes(o) ? o : ORIGINS[0]); h.set("Vary", "Origin");
  return new Response(res.body, { status: res.status, headers: h });
});
