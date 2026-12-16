// Импорт сделок с бирж через API (только чтение). Работает с биржами, которые поддерживает CCXT.
// Ключи хранятся в таблице exchange_keys зашифрованными (AES-256-GCM) секретом EXCHANGE_KEY_SECRET.
// Секреты (Edge Functions → Secrets): EXCHANGE_KEY_SECRET — длинная случайная строка,
// CRON_SECRET — пароль для автозапуска по расписанию (pg_cron каждые 15 минут).
// Verify JWT для этой функции выключите: пользователь проверяется внутри по его токену.
import ccxt from "npm:ccxt@4.4.40";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const cors = {
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// ---------- шифрование ключей ----------
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function aesKey() {
  const secret = Deno.env.get("EXCHANGE_KEY_SECRET") ?? "";
  if (secret.length < 24) throw new Error("На сервере не задан секрет EXCHANGE_KEY_SECRET");
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
// v2 boxes are bound to their owner (user id as additional data): a sealed key copied into another
// user's row will not decrypt. Boxes without the "v2." prefix were sealed before and still open.
async function seal(text: string, owner: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(owner) }, await aesKey(), new TextEncoder().encode(text)));
  const out = new Uint8Array(iv.length + c.length); out.set(iv); out.set(c, iv.length);
  return "v2." + b64(out);
}
async function open(box: string, owner: string) {
  const v2 = box.startsWith("v2."), all = unb64(v2 ? box.slice(3) : box);
  const alg: AesGcmParams = v2 ? { name: "AES-GCM", iv: all.slice(0, 12), additionalData: new TextEncoder().encode(owner) } : { name: "AES-GCM", iv: all.slice(0, 12) };
  const p = await crypto.subtle.decrypt(alg, await aesKey(), all.slice(12));
  return new TextDecoder().decode(p);
}

// ---------- доступ ----------
async function userFrom(req: Request) {
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await admin.auth.getUser(token);
  const user = data?.user; if (!user) return null;
  return await hasAccess(user.id) ? user : null;
}

async function hasAccess(userId: string) {
  const [adminResult, membershipResult] = await Promise.all([
    admin.from("admins").select("user_id").eq("user_id", userId).maybeSingle(),
    admin.from("memberships").select("blocked").eq("user_id", userId).maybeSingle(),
  ]);
  if (adminResult.error || membershipResult.error) throw new Error("Could not verify access");
  return Boolean(adminResult.data) || !membershipResult.data?.blocked;
}

// ---------- запись в журнал на сервере (для автозапуска) ----------
function importBox() {
  const now = Date.now();
  return {
    title: "Импорт с биржи", status: "live", market: "", timeframe: "", kind: "Импорт", tags: "", rating: 0, pinned: false,
    idea: "Сделки, загруженные с бирж по API. Откройте сделку, добавьте стоп, эмоции и перенесите её в нужную стратегию.",
    indicators: [], rules: { entry: [], exit: [], stop: [], avoid: [] }, risk: { riskPct: 1, rr: 2, dayLimit: 3, deposit: "" },
    sketch: { shapes: [], style: { up: "", down: "", mode: "fill" } }, images: [], notes: [], trades: [],
    createdAt: now, updatedAt: now, importBox: true,
  };
}
async function saveTrades(userId: string, trades: Record<string, any>[], label: string) {
  const { data: rows } = await admin.from("strategies").select("id, data").eq("user_id", userId);
  const known = new Set<string>(); let box: { id: string; data: any } | null = null;
  for (const r of rows ?? []) {
    for (const t of r.data?.trades ?? []) if (t.extId) known.add(t.extId);
    for (const e of r.data?.deletedExt ?? []) known.add(e);
    if (r.data?.importBox && !box) box = r;
  }
  const fresh = trades.filter(t => !known.has(t.extId));
  if (!fresh.length) return 0;
  if (!box) box = { id: "imp" + crypto.randomUUID().replace(/-/g, "").slice(0, 10), data: importBox() };
  box.data.trades = box.data.trades ?? [];
  const iso = (ms: number) => new Date(ms).toISOString();
  for (const x of fresh) box.data.trades.push({
    id: crypto.randomUUID().replace(/-/g, "").slice(0, 12), at: Date.now(), extId: x.extId, source: x.source, utc: true,
    entryTs: x.entryTs, exitTs: x.exitTs, date: iso(x.entryTs).slice(0, 10), time: iso(x.entryTs).slice(11, 16),
    exitDate: iso(x.exitTs).slice(0, 10), exitTime: iso(x.exitTs).slice(11, 16),
    sym: x.sym, side: x.side, entry: String(x.entry), exit: String(x.exit), qty: String(x.qty), fee: String(x.fee), pnl: String(x.pnl),
    plan: true, note: x.note || "Импорт: " + label, emo: { in: [], out: [], lvl: 3, text: "" }, mistakes: [],
  });
  box.data.updatedAt = Date.now();
  const { error } = await admin.from("strategies").upsert({ user_id: userId, id: box.id, data: box.data, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  return fresh.length;
}
async function syncKey(k: any, since?: number) {
  const from = since || (k.last_sync ? new Date(k.last_sync).getTime() - 3 * 864e5 : Date.now() - 90 * 864e5);
  if (k.exchange === "upscale") {
    const trades = await upscaleTrades(await open(k.api_key_enc, k.user_id), from);
    return { trades, fills: trades.length };
  }
  const ex = makeExchange(k.exchange, k.market, await open(k.api_key_enc, k.user_id), await open(k.secret_enc, k.user_id), k.password_enc ? await open(k.password_enc, k.user_id) : undefined);
  const symbols = String(k.symbols || "").split(/[\s,;]+/).filter(Boolean);
  const fills = await fetchFills(ex, symbols, from, k.market);
  return { trades: fillsToTrades(fills, k.market, k.exchange), fills: fills.length };
}

// ---------- Upscale (проп-компания, свой API: https://docs.upscale.trade/developers) ----------
// Ключ usk_… наследует права пользователя (в т.ч. торговлю). Здесь вызываются только методы чтения.
const UPSCALE = "https://api.upscale.trade";
async function upGet(key: string, path: string) {
  let r: Response;
  try { r = await fetch(UPSCALE + path, { headers: { Authorization: `Bearer ${key}`, Accept: "application/json" }, signal: AbortSignal.timeout(20000) }); }
  catch { throw new Error("Upscale не отвечает — импорт повторится автоматически."); }
  if (r.status >= 500) throw new Error(`Upscale временно не работает (ошибка ${r.status}) — импорт повторится автоматически.`);
  if (r.status === 401) throw new Error("Upscale отклонил ключ: проверьте, что скопирован весь ключ usk_…");
  if (r.status === 403) throw new Error("На счёте Upscale не включена торговля через API: включите API trading в настройках счёта");
  if (r.status === 429) throw new Error("Upscale ограничил частоту запросов, попробуйте через минуту");
  if (!r.ok) throw new Error(`Upscale ответил ошибкой ${r.status}`);
  return r.json();
}
const fp9 = (v: unknown) => (v == null || v === "" ? null : Number(v) / 1e9);
async function upscaleAccounts(key: string) {
  const list = await upGet(key, "/accounts/with-risk-status");
  return (Array.isArray(list) ? list : list?.data ?? []) as any[];
}
async function upscaleTrades(key: string, since: number) {
  const accounts = await upscaleAccounts(key);
  if (!accounts.length) throw new Error("Upscale не вернул ни одного счёта: включите API trading на нужных счетах");
  const markets = await upGet(key, "/v2/markets");
  const mk = new Map<string, any>(); for (const m of (Array.isArray(markets) ? markets : markets?.data ?? [])) mk.set(m.id, m);
  const trades: Record<string, unknown>[] = [];
  for (const acc of accounts) {
    const accId = acc.accountId ?? acc.id; if (!accId) continue;
    for (let offset = 0, page = 0; page < 20; page++, offset += 100) {
      const res = await upGet(key, `/positions/${accId}/portfolio/history?limit=100&offset=${offset}`);
      const rows: any[] = res?.data ?? (Array.isArray(res) ? res : []);
      let older = false;
      for (const p of rows) {
        if (p.status === "opened" || !p.closedAt) continue;
        const closed = Date.parse(p.closedAt), opened = Date.parse(p.openedAt);
        if (closed < since) { older = true; continue; }
        const size = Math.abs(fp9(p.size) ?? 0), notional = Math.abs(fp9(p.notional) ?? 0);
        if (!size || !notional) continue;
        const pnl = fp9(p.pnl) ?? 0, fee = Math.abs(fp9(p.fee) ?? 0), funding = fp9(p.funding) ?? 0;
        const long = p.type !== "short", entry = notional / size, exit = long ? entry + pnl / size : entry - pnl / size;
        const m = mk.get(p.market), base = m?.config?.baseAsset, quote = m?.config?.quoteAsset, crypto = m?.config?.category === "crypto";
        const ticker = m?.ticker ?? (base && quote ? `${base}/${quote}` : "UPSCALE");
        trades.push({
          extId: `upscale:${accId}:${p.idx}`, source: "upscale",
          sym: crypto && base ? `${base}USDT` : ticker.replace(/[^A-Za-z0-9]/g, "").toUpperCase(),
          side: long ? "long" : "short", entry: +entry.toPrecision(10), exit: +exit.toPrecision(10), qty: +size.toPrecision(10),
          fee: +fee.toFixed(6), pnl: +pnl.toFixed(6), entryTs: opened, exitTs: closed,
          note: `Upscale · ${ticker} · счёт ${acc.type === "real" ? "funded" : acc.currentPhase || acc.type || ""} · комиссия ${fee.toFixed(2)}${funding ? ` · funding ${funding.toFixed(2)}` : ""}${p.status === "liquidated" ? " · ликвидация" : ""}`,
        });
      }
      if (older || rows.length < 100 || offset + 100 >= (res?.totalCount ?? 0)) break;
    }
  }
  return trades.sort((a, b) => (a.entryTs as number) - (b.entryTs as number));
}

// ---------- биржа ----------
// What an exchange key is allowed to do. Only keys limited to reading are stored.
// Binance, Bybit and OKX report it; for other exchanges the user's choice of a read-only key is trusted.
async function keyRights(ex: any): Promise<{ trade: boolean; withdraw: boolean } | null> {
  try {
    if (ex.id === "binance") {
      const r = await ex.sapiGetAccountApiRestrictions();
      return { withdraw: !!r.enableWithdrawals || !!r.enableInternalTransfer || !!r.permitsUniversalTransfer,
        trade: !!(r.enableSpotAndMarginTrading || r.enableFutures || r.enableMargin || r.enableVanillaOptions || r.enablePortfolioMarginTrading) };
    }
    if (ex.id === "bybit") {
      const r = (await ex.privateGetV5UserQueryApi())?.result ?? {};
      const wallet: string[] = r.permissions?.Wallet ?? [];
      return { withdraw: wallet.some(x => /withdraw|transfer/i.test(x)), trade: String(r.readOnly) === "0" };
    }
    if (ex.id === "okx") {
      const perm = String((await ex.privateGetAccountConfig())?.data?.[0]?.perm ?? "");
      return { withdraw: /withdraw/.test(perm), trade: /trade/.test(perm) };
    }
  } catch { /* the exchange did not answer this question */ }
  return null;
}
function makeExchange(id: string, market: string, apiKey: string, secret: string, password?: string) {
  if (!(ccxt.exchanges as string[]).includes(id)) throw new Error(`Биржа «${id}» не поддерживается`);
  // deno-lint-ignore no-explicit-any
  const Cls = (ccxt as any)[id];
  return new Cls({
    apiKey, secret, password: password || undefined, enableRateLimit: true, timeout: 20000,
    options: { defaultType: market === "swap" ? "swap" : "spot" },
  });
}
// exchange errors can echo request URLs; never let query strings or key-like values reach the user or the database
const redact = (t: string) => t
  .replace(/(https?:\/\/[^\s?"']+)\?[^\s"']*/g, "$1?…")
  .replace(/("?(?:api[-_]?key|apikey|key|secret|signature|sign|passphrase|password|token)"?\s*[:=]\s*"?)[^"&\s,}]+/gi, "$1***");
const msg = (e: unknown) => {
  const t = redact(String((e as Error)?.message ?? e));
  if (/auth|signature|api[- ]?key|invalid key|permission|401|403/i.test(t)) return "Биржа отклонила ключ: проверьте API key, Secret и права (нужно чтение).";
  if (/restricted location|unavailable in your region|451/i.test(t)) return "Биржа не обслуживает регион сервера. Попробуйте другую биржу.";
  return t.slice(0, 300);
};

type Fill = { id: string; sym: string; side: "buy" | "sell"; price: number; amount: number; fee: number; ts: number };
// Собирает сделки из исполненных ордеров: позиция открывается с нуля и закрывается обратно в ноль.
export function fillsToTrades(fills: Fill[], market: string, exchange: string) {
  const bySym = new Map<string, Fill[]>();
  for (const f of fills) { if (!bySym.has(f.sym)) bySym.set(f.sym, []); bySym.get(f.sym)!.push(f); }
  const trades: Record<string, unknown>[] = [];
  for (const [sym, fs] of bySym) {
    fs.sort((a, b) => a.ts - b.ts);
    let qty = 0, avg = 0, dir = 0, entryTs = 0, fees = 0, realized = 0, exitCost = 0, exitQty = 0, maxQty = 0, firstId = "";
    const close = (ts: number) => {
      const pad = (n: number) => String(n).padStart(2, "0");
      const d0 = new Date(entryTs), d1 = new Date(ts);
      trades.push({
        extId: `${exchange}:${sym}:${firstId}`, source: exchange, sym, side: dir > 0 ? "long" : "short",
        entry: +avg.toPrecision(10), exit: +(exitCost / exitQty).toPrecision(10), qty: +maxQty.toPrecision(10),
        fee: +fees.toFixed(8), pnl: +(realized - fees).toFixed(8),
        entryTs, exitTs: ts,
        dateUtc: `${d0.getUTCFullYear()}-${pad(d0.getUTCMonth() + 1)}-${pad(d0.getUTCDate())}`,
      });
      qty = 0; avg = 0; dir = 0; fees = 0; realized = 0; exitCost = 0; exitQty = 0; maxQty = 0;
    };
    for (const f of fs) {
      let amt = f.amount; const s = f.side === "buy" ? 1 : -1;
      if (qty === 0) {
        if (market !== "swap" && s < 0) continue; // продажа монет, купленных до периода импорта
        dir = s; qty = s * amt; avg = f.price; entryTs = f.ts; fees = f.fee; maxQty = amt; firstId = f.id; continue;
      }
      if (s === dir) { avg = (avg * Math.abs(qty) + f.price * amt) / (Math.abs(qty) + amt); qty += s * amt; fees += f.fee; maxQty = Math.max(maxQty, Math.abs(qty)); continue; }
      const c = Math.min(amt, Math.abs(qty));
      realized += (f.price - avg) * c * dir; exitCost += f.price * c; exitQty += c; fees += f.fee * (c / amt);
      qty += s * c; amt -= c;
      if (Math.abs(qty) < 1e-12) {
        close(f.ts);
        if (amt > 1e-12 && market === "swap") { dir = s; qty = s * amt; avg = f.price; entryTs = f.ts; fees = f.fee * (amt / f.amount); maxQty = amt; firstId = f.id + "r"; }
      }
    }
  }
  return trades.sort((a, b) => (a.entryTs as number) - (b.entryTs as number));
}

async function fetchFills(ex: any, symbols: string[], since: number, market: string) {
  await ex.loadMarkets();
  const fills: Fill[] = [];
  // Binance and Bybit return fills for a limited window per request (Binance spot: 24 hours, futures and Bybit: 7 days),
  // so a longer period is read window by window
  const span = ex.id === "binance" && market !== "swap" ? 864e5 - 1 : ["binance", "binanceusdm", "bybit"].includes(ex.id) ? 7 * 864e5 - 1 : 0;
  const pull = async (symbol?: string) => {
    if (!span) return pullRange(symbol, since);
    for (let from = since; from < Date.now(); from += span + 1) await pullRange(symbol, from, Math.min(from + span, Date.now()));
  };
  const pullRange = async (symbol: string | undefined, since: number, until?: number) => {
    let from = since;
    for (let page = 0; page < 10; page++) {
      const batch = await ex.fetchMyTrades(symbol, from, 500, until ? { until } : {});
      for (const t of batch) {
        const m = ex.markets[t.symbol];
        fills.push({ id: String(t.id), sym: (m?.id ?? t.symbol).toString().toUpperCase(), side: t.side, price: +t.price, amount: +t.amount,
          fee: t.fee?.currency && m && t.fee.currency === m.quote ? +t.fee.cost || 0 : 0, ts: +t.timestamp });
      }
      if (batch.length < 500) break;
      from = +batch[batch.length - 1].timestamp + 1;
    }
  };
  if (symbols.length) {
    for (const raw of symbols) {
      const id = raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
      const want = (x: any) => market === "swap" ? (x.swap || x.future) : x.spot;
      const cands: any[] = [...(ex.markets_by_id?.[id] ?? []), ...Object.values(ex.markets).filter((x: any) => x.symbol.split(":")[0].replace(/[^A-Z0-9]/gi, "").toUpperCase() === id)];
      const m = cands.find(want) ?? cands[0];
      if (!m) throw new Error(`Не нашёл пару ${raw} на бирже`);
      await pull((m as any).symbol);
    }
  } else {
    try { await pull(undefined); }
    catch (e) {
      if (/symbol/i.test(String((e as Error).message))) throw new Error("Эта биржа отдаёт сделки только по конкретным парам. Укажите пары в поле «Пары», например BTCUSDT, ETHUSDT.");
      throw e;
    }
  }
  return fills;
}


// Only our site may call this function from a browser (SITE_ORIGINS secret, comma-separated; requests without an Origin,
// such as the scheduled run, are not browser requests and pass). Plus a best-effort per-instance rate limit.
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

Deno.serve(guarded(async req => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  // автозапуск по расписанию: pg_cron вызывает функцию с заголовком x-cron-secret
  const cronSecret = Deno.env.get("CRON_SECRET") ?? "";
  if (cronSecret.length >= 24 && req.headers.get("x-cron-secret") === cronSecret) {
    const started = Date.now(), report: unknown[] = [];
    const { data: keys } = await admin.from("exchange_keys").select("*").order("last_sync", { ascending: true, nullsFirst: true }).limit(8);
    for (const k of keys ?? []) {
      if (Date.now() - started > 100_000) break;
      if (!(await hasAccess(k.user_id))) continue;
      try {
        const { trades } = await syncKey(k);
        const added = await saveTrades(k.user_id, trades, k.label || k.exchange);
        await admin.from("exchange_keys").update({ last_sync: new Date().toISOString(), last_error: null }).eq("id", k.id);
        report.push({ id: k.id, added });
      } catch (e) {
        await admin.from("exchange_keys").update({ last_sync: new Date().toISOString(), last_error: msg(e) }).eq("id", k.id);
        report.push({ id: k.id, error: msg(e) });
      }
    }
    return json({ ok: true, report });
  }

  const user = await userFrom(req);
  if (!user) return json({ error: "Войдите в TradeHush через Telegram" }, 401);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "Неверный запрос" }, 400); }
  const act = body.action;
  if (limited(user.id + ":" + act, act === "add" ? 10 : act === "sync" ? 30 : 120, 10 * 60e3)) return json({ error: "Слишком много запросов. Подождите несколько минут." }, 429);

  if (act === "exchanges") return json({ exchanges: ccxt.exchanges });

  if (act === "list") {
    const { data } = await admin.from("exchange_keys").select("id, exchange, market, label, key_hint, symbols, last_sync, last_error, created_at").eq("user_id", user.id).order("created_at");
    return json({ items: data ?? [] });
  }

  if (act === "add") {
    const { exchange, market = "spot", apiKey, secret, password, symbols = "", label = "" } = body;
    const isUp = exchange === "upscale";
    if (!exchange || !apiKey || (!secret && !isUp)) return json({ error: isUp ? "Нужен API-ключ Upscale (usk_…)" : "Нужны биржа, API key и Secret" }, 400);
    try {
      if (isUp) {
        const accs = await upscaleAccounts(apiKey.trim());
        if (!accs.length) throw new Error("Upscale не вернул ни одного счёта: включите API trading на нужных счетах");
      } else {
        const ex = makeExchange(exchange, market, apiKey.trim(), secret.trim(), password?.trim());
        await ex.fetchBalance();
        const rights = await keyRights(ex);
        if (rights?.withdraw) return json({ error: "У ключа включены вывод или переводы средств. Такой ключ не сохраняется — создайте ключ только с правом «Чтение»." }, 400);
        if (rights?.trade) return json({ error: "У ключа включена торговля. Такой ключ не сохраняется — создайте ключ только с правом «Чтение» (Read-only)." }, 400);
      }
    } catch (e) { return json({ error: isUp ? String((e as Error).message) : msg(e) }, 400); }
    const { error } = await admin.from("exchange_keys").insert({
      user_id: user.id, exchange, market, label: String(label).slice(0, 40), symbols: String(symbols).slice(0, 500),
      key_hint: apiKey.trim().slice(0, 4) + "…" + apiKey.trim().slice(-4),
      api_key_enc: await seal(apiKey.trim(), user.id), secret_enc: await seal(String(secret ?? "").trim(), user.id), password_enc: password ? await seal(password.trim(), user.id) : null,
    });
    if (error) return json({ error: error.message }, 500);
    return json({ ok: true });
  }

  if (act === "remove") {
    await admin.from("exchange_keys").delete().eq("id", body.id).eq("user_id", user.id);
    return json({ ok: true });
  }

  if (act === "sync") {
    const { data: k } = await admin.from("exchange_keys").select("*").eq("id", body.id).eq("user_id", user.id).maybeSingle();
    if (!k) return json({ error: "Подключение не найдено" }, 404);
    try {
      const { trades, fills } = await syncKey(k, Number(body.since) || undefined);
      await admin.from("exchange_keys").update({ last_sync: new Date().toISOString(), last_error: null }).eq("id", k.id);
      return json({ trades, fills });
    } catch (e) {
      const m = msg(e);
      await admin.from("exchange_keys").update({ last_error: m }).eq("id", k.id);
      return json({ error: m }, 400);
    }
  }
  return json({ error: "Неизвестное действие" }, 400);
}));
