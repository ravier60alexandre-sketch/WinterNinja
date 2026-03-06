const database = require('../database');

const WINDOW_MS = {
  '1m': 60 * 1000,
  '5m': 5 * 60 * 1000,
  '30m': 30 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000
};

class StatsEngine {
  constructor(config) {
    this.windows = config.rolling_windows || ['1m', '5m', '30m', '6h', '24h'];
    this.feeThresholdBps =
      (config.fee_assumptions.taker_fee_bps_per_leg * 2) +
      config.fee_assumptions.slippage_buffer_bps;
    this.pairs = config.pairs;
    this.intervalMs = config.stats_update_interval_ms || 5000;
    this.timer = null;
  }

  start() {
    console.log('[STATS] Engine started. Computing every', this.intervalMs, 'ms');
    this.timer = setInterval(() => this.computeAll(), this.intervalMs);
    this.computeAll();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  computeAll() {
    const now = Date.now();

    for (const pair of this.pairs) {
      for (const window of this.windows) {
        const windowMs = WINDOW_MS[window];
        if (!windowMs) continue;

        const since = now - windowMs;
        let rows;
        try {
          rows = database.getSpreadValues(pair.asset_a, pair.asset_b, since);
        } catch (e) {
          console.error(`[STATS] Error fetching data for ${pair.label}:`, e.message);
          continue;
        }

        if (rows.length === 0) continue;

        for (const direction of [1, 2]) {
          const field = direction === 1 ? 'spread_1_bps' : 'spread_2_bps';
          const values = rows.map(r => r[field]).filter(v => isFinite(v));

          if (values.length === 0) continue;

          const stats = this.computeStats(values);

          try {
            database.insertRollingStats({
              timestamp: now,
              pair_a: pair.asset_a,
              pair_b: pair.asset_b,
              window,
              direction,
              count: stats.count,
              mean_spread_bps: stats.mean,
              median_spread_bps: stats.p50,
              p10_spread_bps: stats.p10,
              p90_spread_bps: stats.p90,
              stddev_spread_bps: stats.stddev,
              max_spread_bps: stats.max,
              min_spread_bps: stats.min,
              edge_frequency: stats.edgeFreq,
              mean_reversion_score: stats.meanReversion
            });
          } catch (e) {
            console.error(`[STATS] Error storing stats for ${pair.label}:`, e.message);
          }
        }
      }
    }
  }

  computeStats(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const n = sorted.length;

    const sum = sorted.reduce((a, b) => a + b, 0);
    const mean = sum / n;

    const p10 = sorted[Math.floor(n * 0.10)] || sorted[0];
    const p50 = sorted[Math.floor(n * 0.50)] || sorted[0];
    const p90 = sorted[Math.floor(n * 0.90)] || sorted[sorted.length - 1];

    const variance = sorted.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / n;
    const stddev = Math.sqrt(variance);

    const edgeCount = sorted.filter(v => v > this.feeThresholdBps).length;
    const edgeFreq = edgeCount / n;

    const meanReversion = this.autocorrelationLag1(values);

    return {
      count: n,
      mean,
      p10,
      p50,
      p90,
      stddev,
      max: sorted[n - 1],
      min: sorted[0],
      edgeFreq,
      meanReversion
    };
  }

  autocorrelationLag1(values) {
    if (values.length < 3) return 0;

    const n = values.length - 1;
    const x = values.slice(0, n);
    const y = values.slice(1, n + 1);

    const meanX = x.reduce((a, b) => a + b, 0) / n;
    const meanY = y.reduce((a, b) => a + b, 0) / n;

    let numerator = 0;
    let denomX = 0;
    let denomY = 0;

    for (let i = 0; i < n; i++) {
      const dx = x[i] - meanX;
      const dy = y[i] - meanY;
      numerator += dx * dy;
      denomX += dx * dx;
      denomY += dy * dy;
    }

    const denom = Math.sqrt(denomX * denomY);
    if (denom === 0) return 0;

    return numerator / denom;
  }
}

module.exports = { StatsEngine };
