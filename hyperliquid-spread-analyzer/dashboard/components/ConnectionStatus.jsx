'use client';

export default function ConnectionStatus({ status }) {
  const isConnected = status === 'connected';

  return (
    <div className="flex items-center gap-2">
      <div
        className={`w-2.5 h-2.5 rounded-full ${
          isConnected ? 'bg-accent-green animate-pulse' : 'bg-accent-red'
        }`}
      />
      <span className="text-sm text-slate-400">
        {isConnected ? 'Connected' : 'Disconnected'}
      </span>
    </div>
  );
}
