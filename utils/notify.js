// Destination in: utils/notify.js
//
// Sends a Telegram message to the shop owner(s) when a new order request arrives.
// Env (set in .env AND in Vercel -> Settings -> Environment Variables):
//   TELEGRAM_BOT_TOKEN  token from @BotFather (secret, never NEXT_PUBLIC_)
//   TELEGRAM_CHAT_IDS   one or more chat ids, comma separated: 123456789,987654321
//                       (each person must press Start on the bot once)
// It NEVER throws and gives up after 4 seconds, so a Telegram problem can't break an order.

const SITE_URL = 'https://bazaar.et';
const API = 'https://api.telegram.org';
const TIMEOUT_MS = 4000;

const esc = (s) =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const money = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export async function sendTelegram(html) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatIds = (process.env.TELEGRAM_CHAT_IDS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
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
    ...(order.items || []).map((it) => `• ${it.quantity} × ${esc(it.name)} (ETB ${money(it.price)})`),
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
    const money_line =
      order.shippingPrice != null
        ? `Items ETB ${money(order.itemsPrice)} + delivery ETB ${money(order.shippingPrice)} = cash due <b>ETB ${money(order.totalPrice)}</b>`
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