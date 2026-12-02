# Cedi Shield
Track: Markets and Trading Tools

Endpoint: GET /v2/cryptocurrency/ohlcv/historical?symbol=USDC&convert=USD&count=7&interval=daily
Sample response: docs/sample-response.json

Backtested on USDC during the March 2023 depeg using CMC historical daily data: the score held at 97-98 in the days before, dropped 11 points the day before the crash, hit 10 (DANGER) on the day it fell to $0.877, and stayed in DANGER for three days. Daily candles can't show timing within a day; the live bot checks every 15 minutes, so a real depeg would trigger an alert within minutes.