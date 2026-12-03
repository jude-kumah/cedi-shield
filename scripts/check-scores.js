require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { quotes } = require('../src/cmc');
const { scoreCoin } = require('../src/score');

(async () => {
  const data = await quotes('USDT,USDC,DAI', 'USD');
  for (const [sym, coin] of Object.entries(data)) {
    console.log(sym, scoreCoin(coin.quote.USD));
  }
})();