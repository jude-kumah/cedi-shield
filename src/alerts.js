const { quotes } = require('./cmc');
const { scoreCoin } = require('./score');
const store = require('./store');

const COINS = 'USDT,USDC,DAI';
const icon = { OK: '🟢', WATCH: '🟡', WARNING: '🟠', DANGER: '🔴' };

function explain(s, q) {
  const bits = [];
  if (s.pegDevPct > 0.1)
    bits.push(`It is trading ${s.pegDevPct.toFixed(2)}% ${q.price < 1 ? 'below' : 'above'} $1.`);
  if (Math.abs(q.percent_change_1h) > 0.3)
    bits.push(`Its price moved ${q.percent_change_1h.toFixed(2)}% in the last hour.`);
  if (q.volume_change_24h > 100)
    bits.push(`Trading volume is up ${Math.round(q.volume_change_24h)}% in a day, which can mean people are rushing to sell.`);
  return bits.join(' ') || 'Small changes across several measures.';
}

function alertText(sym, s, q, prev) {
  const better = s.level === 'OK';
  return (
    `${icon[s.level]} ${sym} safety score: ${s.score}/100\n` +
    `Status changed from ${prev} to ${s.level}.\n\n` +
    `${explain(s, q)}\n\n` +
    (better
      ? 'It looks like things are settling.'
      : 'What to watch: whether the price returns to $1 within the hour. This is information, not financial advice.')
  );
}

/* async function check(bot) {
  const usd = await quotes(COINS, 'USD');
  for (const sym of Object.keys(usd)) {
    const q = usd[sym].quote.USD;
    const s = scoreCoin(q);
    const prev = last[sym];
    last[sym] = s.level;
    if (prev && prev !== s.level) {
      for (const id of store.list()) bot.sendMessage(id, alertText(sym, s, q, prev));
    }
  }
} */

async function check(bot) {
  const usd = await quotes(COINS, 'USD');
  for (const sym of Object.keys(usd)) {
    const q = usd[sym].quote.USD;
    const s = scoreCoin(q);
    const prev = await store.getLevel(sym);
    await store.setLevel(sym, s.level);
    if (prev && prev !== s.level) {
      for (const id of await store.list()) {
        bot.sendMessage(id, alertText(sym, s, q, prev)).catch((e) => console.error(e.message));
      }
    }
  }
}

function startPoller(bot) {
  check(bot).catch((e) => console.error(e.message));
  setInterval(() => check(bot).catch((e) => console.error(e.message)), 15 * 60 * 1000);
}

// Demo: real CMC data with a fake depeg applied, clearly labelled
async function simulate(bot, chatId) {
  const real = (await quotes('USDC', 'USD')).USDC.quote.USD;
  const fake = { ...real, price: 0.992, percent_change_1h: -0.6,
                 percent_change_24h: -0.9, percent_change_7d: -1.2, volume_change_24h: 180 };
  const s = scoreCoin(fake);
  bot.sendMessage(chatId,
    '⚠️ SIMULATION: this is a test, not a real event.\n\n' + alertText('USDC', s, fake, 'OK'));
}

module.exports = { startPoller, simulate };