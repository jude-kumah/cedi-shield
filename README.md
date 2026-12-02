# Cedi Shield

A Telegram bot that tells people who save in stablecoins (USDT, USDC, DAI) how safe their money is, and warns them when a coin slips off its $1 peg. Built for savers in Ghana, with values shown in cedis.

**Track:** Markets and Trading Tools
**Live bot:** t.me/CediShieldBot
**Demo video:** TODO link
**Built with:** Node.js, CoinMarketCap API, Telegram Bot API

## The problem
Many people in Ghana keep savings in USDT or USDC because the cedi loses value. Nobody monitors that money. If a stablecoin loses its peg, savers usually find out from a rumor.

## What it does
- `/score` gives each stablecoin a safety score from 0 to 100, with its cedi price
- `/savings 500 USDT` converts a stablecoin amount to cedis
- `/subscribe` sends an alert when a coin's level changes (OK, WATCH, WARNING, DANGER), with a plain-language explanation
- `/simulate` shows what a depeg alert looks like, using real data with a fake price drop. It is labelled as a simulation.

![Simulated alert](docs/screenshots/simulate-alert.png)

## CMC API endpoints used
| Endpoint | Used for |
|---|---|
| `GET /v1/cryptocurrency/quotes/latest` (`convert=USD` and `convert=GHS`) | Live price, 1h/24h/7d change, volume and market cap. USD feeds the peg check. GHS feeds the cedi values. |
| `GET /v2/cryptocurrency/ohlcv/historical` (`interval=daily`) | Backtesting the score on past depegs |

Real request and response: `docs/sample-response.json`
(request: `/v2/cryptocurrency/ohlcv/historical?symbol=USDC&convert=USD&count=7&interval=daily`)

## How the score works
It starts at 100 and subtracts penalties:
- **Peg deviation** from $1 (up to 60 points; 1% off costs 50)
- **Price drift** over 1h, 24h and 7d (up to 20)
- **Liquidity stress** from volume spikes and unusually high trading relative to market cap (up to 20)

Levels: OK (85+), WATCH (70-84), WARNING (50-69), DANGER (below 50, or more than 0.5% off the peg). Code: `src/score.js`.

## Backtest: USDC, March 2023
Run with `node scripts/backtest.js`. Output: `docs/backtest-usdc-march-2023.json`.

The score held at 97-98 in the days before the depeg, dropped to 86 the day before (still OK), hit 10 (DANGER) on 11 March when USDC fell to $0.877, and stayed in DANGER for three days. Daily candles cannot show timing within a day. The live bot checks every 15 minutes, so a real depeg would trigger an alert within 15 minutes.

## What the API made possible, and where it got in the way
**Made possible:** one quotes call returns price, percentage changes, and 24h volume split between exchanges and DEXs, in both USD and cedis. That was enough to build a risk score without any other data source.

**Got in the way:**
- Basic plan limits requests to one `convert` currency, so on Basic the bot needs two calls to show USD and GHS.
- The historical endpoint is not available on Basic (error 1006).
- The RWA list endpoint returned an empty result for `asset_type=government_security`, so I could not use RWA data.
- `minted_market_cap` for USDT is about 3% above circulating supply even in normal conditions, so I dropped a supply-based signal because it would unfairly penalise USDT.

## Run it yourself
```
npm install
```
Copy `.env.example` to `.env` and fill in `CMC_API_KEY` and `TELEGRAM_TOKEN`, then:
```
node src/bot.js            # run the bot
node scripts/backtest.js   # run the backtest
```

## Limitations
- The score is information, not financial advice.
- It covers USDT, USDC and DAI only.
- TODO: delete or update this once deployment and database are done.