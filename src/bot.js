require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');
const { quotes } = require('./cmc');
const { scoreCoin } = require('./score');
const store = require('./store');
const alerts = require('./alerts');

const bot = new TelegramBot(process.env.TELEGRAM_TOKEN, { polling: true });
const COINS = 'USDT,USDC,DAI';
const icon = { OK: '🟢', WATCH: '🟡', WARNING: '🟠', DANGER: '🔴' };

// cache for 5 minutes so repeated commands and page loads don't burn API credits
let cache = { t: 0, data: null };
async function getData() {
    if (cache.data && Date.now() - cache.t < 300000) return cache.data;
    const [usd, ghs] = await Promise.all([quotes(COINS, 'USD'), quotes(COINS, 'GHS')]);
    cache = { t: Date.now(), data: { usd, ghs } };
    return cache.data;
}

bot.onText(/^\/start/, (m) => 
    bot.sendMessage(m.chat.id,
        'Welcome to Cedi Shield.\n\n' +
        '/score - safety score for USDT, USDC and DAI\n' +
        '/savings 500 USDT - what your coins are worth in cedis\n' +
        '/subscribe - get an alert if a coin gets risky\n' +
        '/unsubscribe - stop alerts\n' +
        '/simulate - see what a depeg alert looks like (test only)'
));

bot.onText(/^\/score/, async (m) => {
    try {
        const { usd, ghs } = await getData();
        const lines = Object.keys(usd).map((sym) => {
            const s = scoreCoin(usd[sym].quote.USD);
            const price = ghs[sym].quote.GHS.price.toFixed(2);
            return `${icon[s.level]} ${sym}: ${s.score}/100 (${s.level}), GH₵${price}`;
        });
        bot.sendMessage(m.chat.id, lines.join('\n'));
    } catch(e) {
        bot.sendMessage(m.chat.id, 'Could not fetch data right now. Try again in a minute.');
        console.error(e.message);
    }
});

bot.onText(/^\/savings(?:@\w+)?(?:\s+(.+))?$/i, async (m, match) => {
  const parts = (match[1] || '').trim().match(/^([\d,]+(?:\.\d+)?)\s+([a-z]+)$/i);
  if (!parts) {
    return bot.sendMessage(m.chat.id, 'Tell me the amount and the coin, like this:\n/savings 500 USDT');
  }
  try {
    const amount = parseFloat(parts[1].replace(/,/g, ''));
    if (!(amount > 0)) return bot.sendMessage(m.chat.id, 'Tell me the amount and the coin, like this:\n/savings 500 USDT');
    const sym = parts[2].toUpperCase();
    const { ghs } = await getData();
    if (!ghs[sym]) return bot.sendMessage(m.chat.id, 'Supported coins: USDT, USDC, DAI');
    const value = (amount * ghs[sym].quote.GHS.price).toFixed(2);
    bot.sendMessage(m.chat.id, `${amount} ${sym} is about GH₵${value} right now.`);
  } catch (e) {
    bot.sendMessage(m.chat.id, 'Could not fetch data right now. Try again in a minute.');
  }
});


bot.onText(/^\/subscribe/, async (m) => {
  try {
    await store.add(m.chat.id);
    bot.sendMessage(m.chat.id, 'You are subscribed. I will message you if a stablecoin gets risky.');
  } catch (e) {
    console.error(e.message);
    bot.sendMessage(m.chat.id, 'Could not subscribe right now. Try again in a minute.');
  }
});
bot.onText(/^\/unsubscribe/, async (m) => {
  try {
    await store.remove(m.chat.id);
    bot.sendMessage(m.chat.id, 'Unsubscribed.');
  } catch (e) {
    console.error(e.message);
    bot.sendMessage(m.chat.id, 'Could not unsubscribe right now. Try again in a minute.');
  }
});
bot.onText(/^\/simulate/, (m) =>
  alerts.simulate(bot, m.chat.id).catch((e) => {
    console.error(e.message);
    bot.sendMessage(m.chat.id, 'Could not run the simulation right now. Try again in a minute.');
  }));

const send = (res, code, type, body) => { 
  res.writeHead(code, { 
    'Content-Type': type 
  }); 
  res.end(body); 
};

require('http').createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  try {
    if (url === '/api/scores') {
      const { usd, ghs } = await getData();
      const coins = Object.keys(usd).map((sym) => {
        const s = scoreCoin(usd[sym].quote.USD);
        return { symbol: sym, score: s.score, level: s.level, pegDevPct: s.pegDevPct,
                 priceGhs: ghs[sym].quote.GHS.price };
      });
      return send(res, 200, 'application/json', JSON.stringify({ updated: new Date().toISOString(), coins }));
    }
    if (url === '/api/backtest')
      return send(res, 200, 'application/json',
        fs.readFileSync(path.join(__dirname, '..', 'docs', 'backtest-usdc-march-2023.json')));
    if (url === '/' || req.url === '/index.html')
      return send(res, 200, 'text/html; charset=utf-8',
        fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html')));
    send(res, 404, 'text/plain', 'Not found');
  } catch (e) {
    console.error(e.message);
    send(res, 500, 'text/plain', 'Something went wrong');
  }
}).listen(process.env.PORT || 3000);

store.init()
  .then(async () => {
    console.log('subscribers:', (await store.list()).length);
    alerts.startPoller(bot);
  })
.catch((e) => console.error('DB error:',e.message));

bot.setMyCommands([
  { command: 'score', description: 'Safety score for USDT, USDC, DAI' },
  { command: 'savings', description: 'Value your coins in cedis, e.g. /savings 500 USDT' },
  { command: 'subscribe', description: 'Get alerts when a coin gets risky' },
  { command: 'unsubscribe', description: 'Stop alerts' },
  { command: 'simulate', description: 'See a test depeg alert' },
]);

console.log('Cedi Shield bot running');

process.on('unhandledRejection', (e) => console.error('Unhandled:', e));