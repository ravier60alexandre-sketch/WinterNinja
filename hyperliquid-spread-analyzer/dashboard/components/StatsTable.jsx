'use client';

import { useState } from 'react';

const WINDOWS = ['1m', '5m', '30m', '6h', '24h'];
const COLUMNS = [
  { key: 'mean', label: 'Mean' },
  { key: 'p50', label: 'Median' },
  { key: 'p10', label: 'P10' },
  { key: 'p90', label: 'P90' },
  { key: 'stddev', label: 'StdDev' },
  { key: 'edge_freq', label: 'Edge Freq' },
  { key: 'mean_reversion', label: 'Mean Rev' },
  { key: 'count', label: 'Count' }
];

function fmt(val, isPercent, isCount) {
  if (val == null || val === undefined) return '--';
  if (isCount) return val.toLocaleString();
  if (isPercent) return `${(val * 100).toFixed(1)}%`;
  return val.toFixed(2);
}

function MeanRevIndicator({ value }) {
  if (value == null) return <span className="text-slate-500">--</span>;
  const color = value < -0.3 ? 'text-accent-green' : value > 0.3 ? 'text-accent-red' : 'text-slate-400';
  const label = value < -0.3 ? 'MR' : value > 0.3 ? 'TR' : 'RW';
  return (
    <span className={color}>
      {value.toFixed(2)} <span className="text-xs opacity-60">({label})</span>
    </span>
  );
}

export default function StatsTable({ stats }) {
  const [direction, setDirection] = useState(1);

  const statsData = stats?.stats || {};

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-slate-300">Rolling Statistics</h2>
        <div className="flex gap-1">
          {[1, 2].map(d => (
            <button
              key={d}
              onClick={() => setDirection(d)}
              className={`px-3 py-1 text-xs rounded ${
                direction === d
                  ? 'bg-accent-blue text-white'
                  : 'bg-bg-primary text-slate-400 hover:text-slate-200'
              }`}
            >
              Direction {d}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-bg-border">
              <th className="text-left py-2 px-3 text-slate-500 font-medium text-xs">Window</th>
              {COLUMNS.map(col => (
                <th key={col.key} className="text-right py-2 px-3 text-slate-500 font-medium text-xs">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {WINDOWS.map(w => {
              const d = statsData[w]?.[`direction_${direction}`];
              return (
                <tr key={w} className="border-b border-bg-border/50 hover:bg-bg-primary/50">
                  <td className="py-2.5 px-3 font-medium text-slate-300">{w}</td>
                  <td className="text-right py-2.5 px-3 mono-numbers text-slate-200">{fmt(d?.mean)}</td>
                  <td className="text-right py-2.5 px-3 mono-numbers text-slate-200">{fmt(d?.p50)}</td>
                  <td className="text-right py-2.5 px-3 mono-numbers text-slate-400">{fmt(d?.p10)}</td>
                  <td className="text-right py-2.5 px-3 mono-numbers text-slate-400">{fmt(d?.p90)}</td>
                  <td className="text-right py-2.5 px-3 mono-numbers text-slate-400">{fmt(d?.stddev)}</td>
                  <td className="text-right py-2.5 px-3 mono-numbers">
                    <span className={d?.edge_freq > 0.1 ? 'text-accent-green' : 'text-slate-400'}>
                      {fmt(d?.edge_freq, true)}
                    </span>
                  </td>
                  <td className="text-right py-2.5 px-3 mono-numbers">
                    <MeanRevIndicator value={d?.mean_reversion} />
                  </td>
                  <td className="text-right py-2.5 px-3 mono-numbers text-slate-500">{fmt(d?.count, false, true)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex gap-4 text-xs text-slate-600">
        <span>MR = Mean Reverting</span>
        <span>RW = Random Walk</span>
        <span>TR = Trending</span>
        <span>All values in bps unless noted</span>
      </div>
    </div>
  );
}
