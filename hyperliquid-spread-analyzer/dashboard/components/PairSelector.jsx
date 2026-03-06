'use client';

export default function PairSelector({ pairs, selectedIndex, onSelect }) {
  return (
    <select
      value={selectedIndex}
      onChange={(e) => onSelect(parseInt(e.target.value, 10))}
      className="bg-bg-card border border-bg-border text-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-accent-blue cursor-pointer"
    >
      {pairs.map((pair, idx) => (
        <option key={idx} value={idx}>
          {pair.label}
        </option>
      ))}
    </select>
  );
}
