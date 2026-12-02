require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

async function candles(symbol, start, end) {
  const url = `https://pro-api.coinmarketcap.com/v2/cryptocurrency/ohlcv/historical` +
    `?symbol=${symbol}&convert=USD&time_start=${start}&time_end=${end}&interval=daily`;
  const r = await fetch(url, { headers: { 'X-CMC_PRO_API_KEY': process.env.CMC_API_KEY } });
  const j = await r.json();
  if (j.status.error_code) throw new Error(j.status.error_message);
  return j.data[symbol][0].quotes.map((c) => ({
    date: c.time_open.slice(0, 10), high: c.quote.USD.high, low: c.quote.USD.low,
    close: c.quote.USD.close, volume: c.quote.USD.volume, mcap: c.quote.USD.market_cap,
  }));
}

function scoreDay(rows, i) {
  const c = rows[i];
  const pegDevPct = Math.max(Math.abs(1 - c.low), Math.abs(c.high - 1)) * 100;
  const peg = clamp(pegDevPct * 50, 0, 60);
  const d1 = (c.close / rows[i - 1].close - 1) * 100;
  const d7 = (c.close / rows[i - 7].close - 1) * 100;
  const drift = clamp(Math.abs(d1) * 5 + Math.abs(d7) * 2, 0, 20);
  const avg = rows.slice(i - 7, i).reduce((s, r) => s + r.volume, 0) / 7;
  const volChange = (c.volume / avg - 1) * 100;
  const turnover = c.volume / c.mcap;
  const liquidity = clamp((volChange - 50) / 10, 0, 10) +
    (turnover > 1.5 ? clamp((turnover - 1.5) * 5, 0, 10) : 0);
  const score = clamp(Math.round(100 - peg - drift - liquidity), 0, 100);
  const level = pegDevPct > 0.5 || score < 50 ? 'DANGER'
    : score < 70 ? 'WARNING' : score < 85 ? 'WATCH' : 'OK';
  return { date: c.date, low: c.low, score, level };
}

(async () => {
  const rows = await candles('USDC', '2023-02-20', '2023-03-25');
  const out = [];
  for (let i = 7; i < rows.length; i++) out.push(scoreDay(rows, i));
  console.table(out);
  fs.mkdirSync('docs', { recursive: true });
  fs.writeFileSync('docs/backtest-usdc-march-2023.json', JSON.stringify(out, null, 2));
})().catch((e) => console.error(e.message));