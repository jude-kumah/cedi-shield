const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// q = the USD quote object for one coin from CMC
function scoreCoin(q) {
  const pegDevPct = Math.abs(q.price - 1) * 100;
  const peg = clamp(pegDevPct * 50, 0, 60);        // 1% off = 50 pts

  const drift = clamp(
    Math.abs(q.percent_change_1h) * 10 +
    Math.abs(q.percent_change_24h) * 5 +
    Math.abs(q.percent_change_7d) * 2, 0, 20);

  const turnover = q.volume_24h / q.market_cap;     // trading vs size
  const spike = clamp((q.volume_change_24h - 50) / 10, 0, 10);
  const churn = turnover > 1.5 ? clamp((turnover - 1.5) * 5, 0, 10) : 0;
  const liquidity = spike + churn;

  const total = clamp(Math.round(100 - peg - drift - liquidity), 0, 100);
  const level = pegDevPct > 0.5 || total < 50 ? 'DANGER'
              : total < 70 ? 'WARNING'
              : total < 85 ? 'WATCH' : 'OK';

  return { score: total, level, parts: { peg, drift, liquidity }, pegDevPct };
}
module.exports = { scoreCoin };