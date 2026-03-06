'use client';

function MetricCard({ title, value, suffix, color, subtext }) {
  return (
    <div className="card">
      <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{title}</p>
      <p className={`text-2xl font-bold mono-numbers ${color || 'text-slate-200'}`}>
        {value !== null && value !== undefined ? Number(value).toFixed(2) : '--'}
        {suffix && <span className="text-sm text-slate-500 ml-1">{suffix}</span>}
      </p>
      {subtext && <p className="text-xs text-slate-500 mt-1">{subtext}</p>}
    </div>
  );
}

export default function MetricCards({ liveData, stats, feeThreshold }) {
  const spread1 = liveData?.spread_1_bps;
  const spread2 = liveData?.spread_2_bps;

  const color1 = spread1 != null
    ? (spread1 > feeThreshold ? 'text-accent-green' : spread1 < 0 ? 'text-accent-red' : 'text-slate-200')
    : 'text-slate-500';

  const color2 = spread2 != null
    ? (spread2 > feeThreshold ? 'text-accent-green' : spread2 < 0 ? 'text-accent-red' : 'text-slate-200')
    : 'text-slate-500';

  const recommendation = stats?.recommendation?.direction_1;
  const edgeFreq24h = stats?.stats?.['24h']?.direction_1?.edge_freq;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      <MetricCard
        title="Spread Dir 1 (Short A / Long B)"
        value={spread1}
        suffix="bps"
        color={color1}
        subtext={liveData ? `Size: ${Number(liveData.exec_size_1).toFixed(2)}` : null}
      />
      <MetricCard
        title="Spread Dir 2 (Short B / Long A)"
        value={spread2}
        suffix="bps"
        color={color2}
        subtext={liveData ? `Size: ${Number(liveData.exec_size_2).toFixed(2)}` : null}
      />
      <MetricCard
        title="Recommended Entry"
        value={recommendation?.entry_bps}
        suffix="bps"
        color="text-accent-blue"
        subtext={recommendation ? `Aggressive: ${recommendation.aggressive_bps} | Conservative: ${recommendation.conservative_bps}` : null}
      />
      <MetricCard
        title="Edge Frequency (24h)"
        value={edgeFreq24h != null ? (edgeFreq24h * 100) : null}
        suffix="%"
        color={edgeFreq24h > 0.1 ? 'text-accent-green' : 'text-slate-200'}
        subtext={`Fee threshold: ${feeThreshold.toFixed(1)} bps`}
      />
    </div>
  );
}
