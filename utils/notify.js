// Destination in : utils/notify.js  (replaces the whole file)
//
// Sends a Telegram message to the shop owner(s) when a new order request arrives.
// Env (set in .env AND in Vercel -> Settings -> Environment Variables):
//   TELEGRAM_BOT_TOKEN  token from @BotFather (secret, never NEXT_PUBLIC_)
//   TELEGRAM_CHAT_IDS   one or more chat ids, comma separated: 123456789,987654321
//                       (each person must press Start on the bot once)
// It NEVER throws and gives up after 4 seconds, so a Telegram problem can't break an order.

import { SITE_URL } from './site';

const API = 'https://api.telegram.org';
const TIMEOUT_MS = 4000;

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const money = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

// Also accepts the spellings TELEGRAM_TOKEN and TELEGRAM_CHAT_ID, in case the variable was named that way.
const getToken = () => (process.env.TELEGRAM_BOT_TOKEN || process.env.TELEGRAM_TOKEN || '').trim();
const getChatIds = () =>
  (process.env.TELEGRAM_CHAT_IDS || process.env.TELEGRAM_CHAT_ID || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

export async function sendTelegram(html) {
  const token = getToken();
  const chatIds = getChatIds();
  if (!token || chatIds.length === 0) {
    console.warn('[notify] Telegram is not configured, skipping');
    return false;
  }

  const results = await Promise.all(
    chatIds.map(async (chat_id) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const r = await fetch(`${API}/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id,
            text: html.slice(0, 4000), // Telegram's limit is 4096 characters
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
          signal: controller.signal,
        });
        if (!r.ok) {
          console.error('[notify] Telegram rejected the message', r.status, (await r.text()).slice(0, 200));
          return false;
        }
        return true;
      } catch (err) {
        // log only the type of failure: error objects can contain the request URL (= the token)
        console.error('[notify] Telegram request failed:', err?.name, err?.cause?.code || '');
        return false;
      } finally {
        clearTimeout(timer);
      }
    })
  );
  return results.some(Boolean);
}

// Used by /api/admin/notify-test: sends one test message and says exactly what went wrong.
// Never returns the token.
export async function testTelegram() {
  const token = getToken();
  const chatIds = getChatIds();
  const report = {
    tokenSet: Boolean(token),
    chatIdsCount: chatIds.length,
    // names only (never values) of every environment variable that looks Telegram-related: shows typos
    telegramVariableNamesFound: Object.keys(process.env).filter((k) => /telegram|^tg_/i.test(k)),
    bot: null,
    chats: [],
    hints: [],
  };
  if (!token) report.hints.push('TELEGRAM_BOT_TOKEN is not set (check .env locally, or Vercel > Settings > Environment Variables, then redeploy).');
  if (chatIds.length === 0) report.hints.push('TELEGRAM_CHAT_IDS is empty. Put your numeric chat id there (comma separated for several people).');
  if (!token) return report;

  const call = async (method, body) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const r = await fetch(`${API}/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
        signal: controller.signal,
      });
      const j = await r.json().catch(() => ({}));
      return { ok: r.ok && j.ok !== false, description: j.description || (r.ok ? '' : `HTTP ${r.status}`), result: j.result };
    } catch (err) {
      return { ok: false, description: `Could not reach Telegram (${err?.name || 'error'})` };
    } finally {
      clearTimeout(timer);
    }
  };

  const me = await call('getMe');
  report.bot = me.ok ? { ok: true, username: me.result?.username } : { ok: false, error: me.description };
  if (!me.ok) {
    report.hints.push('Telegram does not accept this bot token. Copy it again from @BotFather (/mybots > API Token).');
    return report;
  }
  for (const chat_id of chatIds) {
    const r = await call('sendMessage', { chat_id, text: 'Bazaar test message: order alerts work.' });
    report.chats.push({ chat_id, ok: r.ok, error: r.ok ? undefined : r.description });
    if (!r.ok && /can't initiate|blocked|chat not found/i.test(r.description)) {
      report.hints.push(`Chat ${chat_id}: open the bot @${me.result?.username} in Telegram and press Start (and check this is your own numeric chat id).`);
    }
  }
  return report;
}

export function newOrderMessage(order) {
  const c = order.customer || {};
  const where = [c.city, c.address].filter(Boolean).join(', ');
  return [
    `🛒 <b>New order request #${esc(String(order._id).slice(-6).toUpperCase())}</b>`,
    '',
    `👤 ${esc(c.name)}`,
    `📞 ${esc(c.phone)}`,
    where ? `📍 ${esc(where)}` : '📍 No location yet. Ask by phone.',
    ...(c.note ? [`📝 ${esc(c.note)}`] : []),
    '',
    ...(order.items || []).map((it) => {
      const short = it.quantity - (it.reserved ?? it.quantity);
      return `• ${it.quantity} × ${esc(it.name)} (ETB ${money(it.price)})${short > 0 ? ` ⚠️ ${short} NOT IN STOCK, must be sourced` : ''}`;
    }),
    '',
    `Items total: <b>ETB ${money(order.itemsPrice)}</b> + delivery (to quote)`,
    '',
    `Open: ${SITE_URL}/admin/orders`,
  ].join('\n');
}

// For later events (customer accepted the price, customer cancelled...).
// `headline` must be fixed text written by us, never user input.
export async function notifyOrderEvent(order, headline) {
  try {
    const c = order.customer || {};
    const dep = Number(order.depositAmount) || 0;
    const money_line =
      order.shippingPrice != null && dep > 0
        ? `Total ETB ${money(order.totalPrice)}: advance ETB ${money(dep)}${order.depositPaidAt ? ' (received)' : ' (not received yet)'}, rest ETB ${money(order.totalPrice - dep)}`
        : order.shippingPrice != null
        ? `Items ETB ${money(order.itemsPrice)} + delivery ETB ${money(order.shippingPrice)} = total <b>ETB ${money(order.totalPrice)}</b>`
        : `Items total ETB ${money(order.itemsPrice)} (delivery not quoted)`;
    return await sendTelegram(
      [
        `${headline} <b>#${esc(String(order._id).slice(-6).toUpperCase())}</b>`,
        `👤 ${esc(c.name)} · 📞 ${esc(c.phone)}`,
        money_line,
        '',
        `Open: ${SITE_URL}/admin/orders`,
      ].join('\n')
    );
  } catch (err) {
    console.error('[notify] could not build or send the message');
    return false;
  }
}

export async function notifyNewOrder(order) {
  try {
    return await sendTelegram(newOrderMessage(order));
  } catch (err) {
    console.error('[notify] could not build or send the message');
    return false;
  }
}