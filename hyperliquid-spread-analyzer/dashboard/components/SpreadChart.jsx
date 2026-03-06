'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ReferenceLine, ResponsiveContainer
} from 'recharts';

const TIME_RANGES = ['1m', '5m', '30m', '1h', '6h', '24h'];

function formatTime(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export default function SpreadChart({ pairA, pairB, feeThreshold }) {
  const [range, setRange] = useState('30m');
  const [data, setData] = useState([]);

  const fetchHistory = useCallback(async () => {
    if (!pairA || !pairB) return;
    try {
      const res = await fetch(
        `/api/spreads/history?pair_a=${encodeURIComponent(pairA)}&pair_b=${encodeURIComponent(pairB)}&window=${range}&limit=500`
      );
      const json = await res.json();
      if (json.data) {
        setData(json.data.map(d => ({
          time: d.timestamp,
          timeLabel: formatTime(d.timestamp),
          dir1: parseFloat(d.spread_1_bps.toFixed(2)),
          dir2: parseFloat(d.spread_2_bps.toFixed(2))
        })));
      }
    } catch (e) {
      console.error('Failed to fetch history:', e);
    }
  }, [pairA, pairB, range]);

  useEffect(() => {
    fetchHistory();
    const interval = setInterval(fetchHistory, 2000);
    return () => clearInterval(interval);
  }, [fetchHistory]);

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-slate-300">Real-Time Spread</h2>
        <div className="flex gap-1">
          {TIME_RANGES.map(r => (
            <button
              key={r}
              onClick={() => setRange(r)}
              className={`px-2.5 py-1 text-xs rounded ${
                range === r
                  ? 'bg-accent-blue text-white'
                  : 'bg-bg-primary text-slate-400 hover:text-slate-200'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={350}>
        <LineChart data={data} margin={{ top: 5, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
          <XAxis
            dataKey="timeLabel"
            stroke="#475569"
            tick={{ fontSize: 11, fill: '#64748b' }}
            interval="preserveStartEnd"
          />
          <YAxis
            stroke="#475569"
            tick={{ fontSize: 11, fill: '#64748b' }}
            tickFormatter={v => `${v} bps`}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: '#12121a',
              border: '1px solid #1e1e2e',
              borderRadius: '6px',
              fontSize: '12px'
            }}
            labelStyle={{ color: '#94a3b8' }}
            formatter={(value) => [`${value} bps`]}
          />
          <Legend
            wrapperStyle={{ fontSize: '12px', color: '#94a3b8' }}
          />
          <ReferenceLine
            y={feeThreshold}
            stroke="#3b82f6"
            strokeDasharray="5 5"
            label={{ value: `Fee: ${feeThreshold} bps`, fill: '#3b82f6', fontSize: 10, position: 'right' }}
          />
          <ReferenceLine
            y={-feeThreshold}
            stroke="#3b82f6"
            strokeDasharray="5 5"
          />
          <ReferenceLine y={0} stroke="#334155" />
          <Line
            type="monotone"
            dataKey="dir1"
            name="Dir 1 (Short A / Long B)"
            stroke="#00d4aa"
            dot={false}
            strokeWidth={1.5}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="dir2"
            name="Dir 2 (Short B / Long A)"
            stroke="#ff4757"
            dot={false}
            strokeWidth={1.5}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
