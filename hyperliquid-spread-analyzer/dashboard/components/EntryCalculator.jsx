'use client';

import { useState, useMemo } from 'react';

export default function EntryCalculator({ stats, defaultFeePerLeg, defaultSlippage }) {
  const [feePerLeg, setFeePerLeg] = useState(defaultFeePerLeg || 1.5);
  const [slippage, setSlippage] = useState(defaultSlippage || 1.0);

  const totalFees = useMemo(() => (feePerLeg * 2) + slippage, [feePerLeg, slippage]);

  const thresholds = useMemo(() => {
    const result = { direction_1: null, direction_2: null };
    const refWindow = stats?.stats?.['30m'] || stats?.stats?.['5m'] || stats?.stats?.['1m'];
    if (!refWindow) return result;

    for (const dir of [1, 2]) {
      const d = refWindow[`direction_${dir}`];
      if (d) {
        result[`direction_${dir}`] = {
          aggressive: ((d.p10 || 0) + totalFees).toFixed(2),
          standard: ((d.p50 || 0) + totalFees).toFixed(2),
          conservative: (d.p90 || 0).toFixed(2)
        };
      }
    }

    return result;
  }, [stats, totalFees]);

  return (
    <div className="card">
      <h2 className="text-sm font-semibold text-slate-300 mb-4">Entry Threshold Calculator</h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Inputs */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Taker Fee per Leg (bps)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={feePerLeg}
              onChange={e => setFeePerLeg(parseFloat(e.target.value) || 0)}
              className="w-full bg-bg-primary border border-bg-border text-slate-200 text-sm rounded px-3 py-2 mono-numbers focus:outline-none focus:border-accent-blue"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Slippage Buffer (bps)</label>
            <input
              type="number"
              step="0.1"
              min="0"
              value={slippage}
              onChange={e => setSlippage(parseFloat(e.target.value) || 0)}
              className="w-full bg-bg-primary border border-bg-border text-slate-200 text-sm rounded px-3 py-2 mono-numbers focus:outline-none focus:border-accent-blue"
            />
          </div>
          <div className="pt-2 border-t border-bg-border">
            <p className="text-xs text-slate-500">Total Round-Trip Cost</p>
            <p className="text-lg font-bold mono-numbers text-accent-blue">{totalFees.toFixed(2)} <span className="text-sm text-slate-500">bps</span></p>
            <p className="text-xs text-slate-600 mt-1">(2 x {feePerLeg} fee) + {slippage} slippage</p>
          </div>
        </div>

        {/* Direction 1 */}
        <div>
          <h3 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Direction 1 (Short A / Long B)</h3>
          {thresholds.direction_1 ? (
            <div className="space-y-3">
              <ThresholdRow
                label="Aggressive"
                value={thresholds.direction_1.aggressive}
                color="text-accent-red"
                desc="P10 + fees (high risk, frequent fills)"
              />
              <ThresholdRow
                label="Standard"
                value={thresholds.direction_1.standard}
                color="text-accent-blue"
                desc="P50 + fees (balanced risk/reward)"
              />
              <ThresholdRow
                label="Conservative"
                value={thresholds.direction_1.conservative}
                color="text-accent-green"
                desc="P90 (low risk, rare fills)"
              />
            </div>
          ) : (
            <p className="text-sm text-slate-600">Waiting for data...</p>
          )}
        </div>

        {/* Direction 2 */}
        <div>
          <h3 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Direction 2 (Short B / Long A)</h3>
          {thresholds.direction_2 ? (
            <div className="space-y-3">
              <ThresholdRow
                label="Aggressive"
                value={thresholds.direction_2.aggressive}
                color="text-accent-red"
                desc="P10 + fees (high risk, frequent fills)"
              />
              <ThresholdRow
                label="Standard"
                value={thresholds.direction_2.standard}
                color="text-accent-blue"
                desc="P50 + fees (balanced risk/reward)"
              />
              <ThresholdRow
                label="Conservative"
                value={thresholds.direction_2.conservative}
                color="text-accent-green"
                desc="P90 (low risk, rare fills)"
              />
            </div>
          ) : (
            <p className="text-sm text-slate-600">Waiting for data...</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ThresholdRow({ label, value, color, desc }) {
  return (
    <div className="bg-bg-primary rounded p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">{label}</span>
        <span className={`text-lg font-bold mono-numbers ${color}`}>
          {value} <span className="text-xs text-slate-500">bps</span>
        </span>
      </div>
      <p className="text-xs text-slate-600 mt-1">{desc}</p>
    </div>
  );
}
