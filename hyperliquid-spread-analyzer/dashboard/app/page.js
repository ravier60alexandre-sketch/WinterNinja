'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import ConnectionStatus from '../components/ConnectionStatus';
import PairSelector from '../components/PairSelector';
import MetricCards from '../components/MetricCards';
import SpreadChart from '../components/SpreadChart';
import DistributionChart from '../components/DistributionChart';
import StatsTable from '../components/StatsTable';
import EntryCalculator from '../components/EntryCalculator';

export default function Dashboard() {
  const [pairs, setPairs] = useState([]);
  const [feeAssumptions, setFeeAssumptions] = useState({ taker_fee_bps_per_leg: 1.5, slippage_buffer_bps: 1.0 });
  const [selectedPairIndex, setSelectedPairIndex] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [liveData, setLiveData] = useState(null);
  const [stats, setStats] = useState(null);
  const eventSourceRef = useRef(null);

  const feeThreshold = (feeAssumptions.taker_fee_bps_per_leg * 2) + feeAssumptions.slippage_buffer_bps;
  const selectedPair = pairs[selectedPairIndex] || null;

  // Fetch pairs on mount
  useEffect(() => {
    async function fetchPairs() {
      try {
        const res = await fetch('/api/pairs');
        const json = await res.json();
        if (json.pairs) {
          setPairs(json.pairs);
        }
        if (json.fee_assumptions) {
          setFeeAssumptions(json.fee_assumptions);
        }
      } catch (e) {
        console.error('Failed to fetch pairs:', e);
      }
    }
    fetchPairs();
  }, []);

  // SSE connection for live data
  useEffect(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource('/api/spreads/live');
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        setConnectionStatus(payload.connectionStatus || 'unknown');

        if (payload.observations && selectedPair) {
          const obs = payload.observations.find(
            o => o.pair_a === selectedPair.asset_a && o.pair_b === selectedPair.asset_b
          );
          if (obs) {
            setLiveData(obs);
          }
        }
      } catch (e) {
        // Ignore parse errors
      }
    };

    es.onerror = () => {
      setConnectionStatus('disconnected');
    };

    return () => {
      es.close();
    };
  }, [selectedPair]);

  // Fetch stats periodically
  const fetchStats = useCallback(async () => {
    if (!selectedPair) return;
    try {
      const res = await fetch(
        `/api/stats?pair_a=${encodeURIComponent(selectedPair.asset_a)}&pair_b=${encodeURIComponent(selectedPair.asset_b)}`
      );
      const json = await res.json();
      setStats(json);
    } catch (e) {
      console.error('Failed to fetch stats:', e);
    }
  }, [selectedPair]);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 5000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  return (
    <div className="min-h-screen p-4 md:p-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-slate-100">HiP-3 Spread Analyzer</h1>
          <ConnectionStatus status={connectionStatus} />
        </div>
        <div className="flex items-center gap-3">
          {pairs.length > 0 && (
            <PairSelector
              pairs={pairs}
              selectedIndex={selectedPairIndex}
              onSelect={setSelectedPairIndex}
            />
          )}
        </div>
      </header>

      {/* Content */}
      {pairs.length === 0 ? (
        <div className="card text-center py-16">
          <p className="text-slate-400 text-lg mb-2">Loading configuration...</p>
          <p className="text-slate-600 text-sm">Make sure the collector is running and config.json is properly configured.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Key Metrics */}
          <MetricCards
            liveData={liveData}
            stats={stats}
            feeThreshold={feeThreshold}
          />

          {/* Spread Chart */}
          <SpreadChart
            pairA={selectedPair?.asset_a}
            pairB={selectedPair?.asset_b}
            feeThreshold={feeThreshold}
          />

          {/* Distribution + Stats in a row on large screens */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <DistributionChart
              pairA={selectedPair?.asset_a}
              pairB={selectedPair?.asset_b}
              feeThreshold={feeThreshold}
              stats={stats}
            />
            <StatsTable stats={stats} />
          </div>

          {/* Entry Calculator */}
          <EntryCalculator
            stats={stats}
            defaultFeePerLeg={feeAssumptions.taker_fee_bps_per_leg}
            defaultSlippage={feeAssumptions.slippage_buffer_bps}
          />

          {/* Footer info */}
          <div className="text-center text-xs text-slate-600 py-4">
            {selectedPair && (
              <span>
                {selectedPair.label}: {selectedPair.asset_a} / {selectedPair.asset_b}
                {' | '}Fee threshold: {feeThreshold.toFixed(1)} bps
                {liveData && ` | Last update: ${new Date(liveData.timestamp).toLocaleTimeString()}`}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
