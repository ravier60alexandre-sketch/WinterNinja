'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ReferenceLine, ResponsiveContainer, Cell
} from 'recharts';

const WINDOWS = ['5m', '30m', '1h', '6h', '24h'];

function buildHistogram(values, binCount = 40) {
  if (!values || values.length === 0) return [];

  const min = Math.min(...values);
  const max = Math.max(...values);
  if (min === max) return [{ bin: min.toFixed(2), count: values.length, binCenter: min }];

  const binWidth = (max - min) / binCount;
  const bins = Array.from({ length: binCount }, (_, i) => ({
    binStart: min + i * binWidth,
    binEnd: min + (i + 1) * binWidth,
    binCenter: min + (i + 0.5) * binWidth,
    bin: (min + (i + 0.5) * binWidth).toFixed(2),
    count: 0
  }));

  for (const v of values) {
    let idx = Math.floor((v - min) / binWidth);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count++;
  }

  return bins;
}

export default function DistributionChart({ pairA, pairB, feeThreshold, stats }) {
  const [window, setWindow] = useState('30m');
  const [direction, setDirection] = useState(1);
  const [data, setData] = useState([]);
  const [p50, setP50] = useState(null);
  const [p90, setP90] = useState(null);

  const fetchData = useCallback(async () => {
    if (!pairA || !pairB) return;
    try {
      const res = await fetch(
        `/api/spreads/history?pair_a=${encodeURIComponent(pairA)}&pair_b=${encodeURIComponent(pairB)}&window=${window}&limit=2000`
      );
      const json = await res.json();
      if (json.data) {
        const values = json.data.map(d => direction === 1 ? d.spread_1_bps : d.spread_2_bps);
        const histogram = buildHistogram(values);
        setData(histogram);
      }
    } catch (e) {
      console.error('Failed to fetch distribution data:', e);
    }
  }, [pairA, pairB, window, direction]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [fetchData]);

  useEffect(() => {
    if (stats?.stats?.[window]) {
      const dirStats = stats.stats[window][`direction_${direction}`];
      if (dirStats) {
        setP50(dirStats.p50);
        setP90(dirStats.p90);
      }
    }
  }, [stats, window, direction]);

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-slate-300">Spread Distribution</h2>
        <div className="flex gap-2">
          <div className="flex gap-1">
            {[1, 2].map(d => (
              <button
                key={d}
                onClick={() => setDirection(d)}
                className={`px-2.5 py-1 text-xs rounded ${
                  direction === d
                    ? 'bg-accent-blue text-white'
                    : 'bg-bg-primary text-slate-400 hover:text-slate-200'
                }`}
              >
                Dir {d}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {WINDOWS.map(w => (
              <button
                key={w}
                onClick={() => setWindow(w)}
                className={`px-2.5 py-1 text-xs rounded ${
                  window === w
                    ? 'bg-accent-blue text-white'
                    : 'bg-bg-primary text-slate-400 hover:text-slate-200'
                }`}
              >
                {w}
              </button>
            ))}
          </div>
        </div>
      </div>

      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
          <XAxis
            dataKey="bin"
            stroke="#475569"
            tick={{ fontSize: 10, fill: '#64748b' }}
            interval="preserveStartEnd"
            label={{ value: 'Spread (bps)', position: 'insideBottom', offset: -2, fill: '#64748b', fontSize: 11 }}
          />
          <YAxis
            stroke="#475569"
            tick={{ fontSize: 11, fill: '#64748b' }}
            label={{ value: 'Count', angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 11 }}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#12121a',
              border: '1px solid #1e1e2e',
              borderRadius: '6px',
              fontSize: '12px'
            }}
            formatter={(value, name) => [value, 'Observations']}
            labelFormatter={(label) => `${label} bps`}
          />
          {p50 != null && (
            <ReferenceLine
              x={p50.toFixed(2)}
              stroke="#00d4aa"
              strokeDasharray="5 5"
              label={{ value: `P50`, fill: '#00d4aa', fontSize: 10, position: 'top' }}
            />
          )}
          {p90 != null && (
            <ReferenceLine
              x={p90.toFixed(2)}
              stroke="#f59e0b"
              strokeDasharray="5 5"
              label={{ value: `P90`, fill: '#f59e0b', fontSize: 10, position: 'top' }}
            />
          )}
          <Bar dataKey="count" radius={[2, 2, 0, 0]}>
            {data.map((entry, idx) => (
              <Cell
                key={idx}
                fill={entry.binCenter > feeThreshold ? '#00d4aa' : '#475569'}
                fillOpacity={0.7}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
