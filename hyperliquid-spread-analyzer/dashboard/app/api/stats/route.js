import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const pairA = searchParams.get('pair_a');
    const pairB = searchParams.get('pair_b');

    if (!pairA || !pairB) {
      return NextResponse.json({ error: 'pair_a and pair_b are required' }, { status: 400 });
    }

    const configPath = path.join(process.cwd(), 'config.json');
    const config = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    const pairConfig = config.pairs.find(p => p.asset_a === pairA && p.asset_b === pairB);
    const feeTotalBps = (config.fee_assumptions.taker_fee_bps_per_leg * 2) + config.fee_assumptions.slippage_buffer_bps;

    const database = require('../../../database');
    const rows = database.getLatestStats(pairA, pairB);

    const stats = {};
    for (const row of rows) {
      if (!stats[row.window]) {
        stats[row.window] = {};
      }
      stats[row.window][`direction_${row.direction}`] = {
        mean: row.mean_spread_bps,
        p50: row.median_spread_bps,
        p10: row.p10_spread_bps,
        p90: row.p90_spread_bps,
        stddev: row.stddev_spread_bps,
        max: row.max_spread_bps,
        min: row.min_spread_bps,
        edge_freq: row.edge_frequency,
        mean_reversion: row.mean_reversion_score,
        count: row.count
      };
    }

    // Compute recommendations from 30m stats if available
    const recommendation = { direction_1: null, direction_2: null };
    const refWindow = stats['30m'] || stats['5m'] || stats['1m'];
    if (refWindow) {
      for (const dir of [1, 2]) {
        const d = refWindow[`direction_${dir}`];
        if (d) {
          recommendation[`direction_${dir}`] = {
            entry_bps: parseFloat(((d.p50 || 0) + feeTotalBps).toFixed(2)),
            aggressive_bps: parseFloat(((d.p10 || 0) + feeTotalBps).toFixed(2)),
            conservative_bps: parseFloat((d.p90 || 0).toFixed(2))
          };
        }
      }
    }

    return NextResponse.json({
      pair_a: pairA,
      pair_b: pairB,
      label: pairConfig ? pairConfig.label : `${pairA} / ${pairB}`,
      fee_total_bps: feeTotalBps,
      stats,
      recommendation
    });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
