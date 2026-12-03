# Cedi Shield

A Telegram bot that tells people who save in stablecoins (USDT, USDC, DAI) how safe their money is, and warns them when a coin slips off its $1 peg. Built for savers in Ghana, with values shown in cedis.

**Track:** Markets and Trading Tools
**Live bot:** [t.me/CediShieldBot](https://t.me/CediShieldBot)
**Live dashboard:** [cedi-shield.onrender.com](https://cedi-shield.onrender.com)
**Demo video:** TODO link
**Built with:** Node.js, PostgreSQL, CoinMarketCap API, Telegram Bot API, Render

## The problem
Many people in Ghana keep savings in USDT or USDC because the cedi loses value. Nobody monitors that money. If a stablecoin loses its peg, savers usually find out from a rumor.

## What it does
- `/score` gives each stablecoin a safety score from 0 to 100, with its cedi price
- `/savings 500 USDT` converts a stablecoin amount to cedis
- `/subscribe` sends an alert when a coin's level changes (OK, WATCH, WARNING, DANGER), with a plain-language explanation. `/unsubscribe` stops alerts.
- `/simulate` shows what a depeg alert looks like, using real data with a fake price drop. It is labelled as a simulation.

The bot checks CoinMarketCap every 15 minutes and messages subscribers only when a coin's level changes, so nobody gets spammed.

*Simulated alert (a test: real data with a fake price drop, labelled as a simulation in the bot):*

![Simulated alert](docs/screenshots/simulate-alert.png)

## Real live alerts
These are **not simulations**. They are real alerts sent by the deployed bot on Telegram on 3 December 2026, based on live CoinMarketCap data.

**1. DAI moves to WATCH**

![DAI moves to WATCH](docs/screenshots/real-alert-dai-1.png)

DAI scored 83/100 and changed from OK to WATCH, trading 0.11% below $1 with 24h volume up 341%.

**2. DAI slips a little further**

![DAI slips further](docs/screenshots/real-alert-dai-2.png)

DAI fell to 81/100, trading 0.16% below $1, with 24h volume up 378%.

**3. Recoveries: DAI and USDT back to OK**

![Real alerts in the Telegram chat](docs/screenshots/real-random-alert.png)

The full chat showing several real alerts together, including DAI and USDT each returning from WATCH to OK at 86/100. The bot tracks several coins at once and alerts when risk rises and when it passes.

These were small moves (under 0.2% from $1), so the bot reported WATCH, not an emergency. The DANGER level is reserved for large depegs like the March 2023 case in the backtest below.

## Live dashboard
The deployed service also serves a small web page with live safety scores in cedis and a chart of the March 2023 backtest, for anyone who does not use Telegram: [cedi-shield.onrender.com](https://cedi-shield.onrender.com)

![Live dashboard, top](docs/screenshots/live-dashboard-1.png)

![Live dashboard, bottom](docs/screenshots/live-dashboard-2.png)

## CMC API endpoints used
| Endpoint | Used for |
|---|---|
| `GET /v1/cryptocurrency/quotes/latest` (`convert=USD`, and a separate call with `convert=GHS`) | Live price, 1h/24h/7d change, volume and market cap. The USD call feeds the peg check and score. The GHS call feeds the cedi values. |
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

This is one event, so it shows the score reacts to a real depeg, not that it works for every case.

## Project structure
```
src/bot.js        Telegram commands and startup
src/alerts.js     15-minute monitoring loop, alert text, /simulate
src/score.js      the safety score
src/cmc.js        CoinMarketCap API calls
src/store.js      PostgreSQL storage (subscribers and last known level per coin)
scripts/backtest.js   historical backtest
docs/             sample API response, backtest output, screenshots
public/index.html   live dashboard page
scripts/check-scores.js prints current scores
```

## Deployment
Runs on Render as a free web service with a free PostgreSQL database. Subscribers and each coin's last level are stored in Postgres, so a restart does not lose them. The web service exposes a small health endpoint, and an uptime monitor pings it every 5 minutes so the free service does not go to sleep.

## What the API made possible, and where it got in the way
**Made possible:** one quotes call returns price, percentage changes, and 24h volume split between exchanges and DEXs, in USD or cedis. That was enough to build a risk score without any other data source.

**Got in the way:**
- The Basic plan allows only one `convert` currency per call, so the bot makes two calls to show USD and GHS. After the hackathon, access drops back to Basic, so the live bot is built around single-currency calls.
- The historical endpoint is not available on Basic (error 1006), so the backtest needs a paid plan to re-run. The saved output is in `docs/`.
- The RWA list endpoint returned an empty result for `asset_type=government_security`, so I could not use RWA data.
- `minted_market_cap` for USDT is about 3% above circulating supply even in normal conditions, so I dropped a supply-based signal because it would unfairly penalise USDT.

## Run it yourself
```
npm install
```
Copy `.env.example` to `.env` and fill in `CMC_API_KEY`, `TELEGRAM_TOKEN` (from @BotFather) and `DATABASE_URL` (any PostgreSQL database, for example `postgresql://postgres:password@localhost:5432/cedi_shield`). Tables are created automatically on start.
```
npm start                  # run the bot
node scripts/backtest.js   # run the backtest (needs a CMC plan with historical data)
```

## Limitations
- The score is information, not financial advice.
- It covers USDT, USDC and DAI only, and was backtested on one depeg event.
- The free hosting can restart at any time. If the bot does not reply, wait a minute and try again.
- The free Render database expires 30 days after it was created.