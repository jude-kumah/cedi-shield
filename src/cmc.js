const BASE = 'https://pro-api.coinmarketcap.com/v1';
async function quotes(symbols, convert) {
  const url = `${BASE}/cryptocurrency/quotes/latest?symbol=${symbols}&convert=${convert}`;
  const r = await fetch(url, { headers: { 'X-CMC_PRO_API_KEY': process.env.CMC_API_KEY } });
  const j = await r.json();
  if (j.status.error_code) throw new Error(j.status.error_message);
  return j.data;
}
module.exports = { quotes };