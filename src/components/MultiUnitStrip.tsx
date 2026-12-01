import {
  formatCleanNum,
  formatFeetInches,
  formatMetersCm,
} from '../utils/batwaraMath';

interface MultiUnitStripProps {
  feet: number;
  karamFt: number;
  label?: string;
  compact?: boolean;
}

/**
 * Displays complete, mobile-safe wrapping multi-unit readouts under any length measurement:
 * Feet (फुट) · Karam (करम) · Yards (गज़) · Tape Feet-Inches (फुट-इंच + कुल इंच) · Meters (cm).
 */
export function MultiUnitStrip({
  feet,
  karamFt,
  label,
  compact = false,
}: MultiUnitStripProps) {
  const safeFt = Number.isFinite(feet) ? Math.max(0, feet) : 0;
  const karamVal = karamFt > 0 ? safeFt / karamFt : 0;
  const gajVal = safeFt / 3;
  const fi = formatFeetInches(safeFt);
  const mc = formatMetersCm(safeFt);

  return (
    <div
      className={`flex flex-wrap items-center gap-1.5 w-full max-w-full font-mono tabular-nums ${
        compact ? 'text-[10px]' : 'text-[10.5px]'
      }`}
    >
      {label && (
        <span className="font-sans font-bold text-slate-400 mr-0.5">{label}:</span>
      )}
      <span className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-800 text-slate-200 font-bold">
        {formatCleanNum(safeFt, 2)} फुट
      </span>
      <span className="px-1.5 py-0.5 rounded bg-sky-950/60 border border-sky-800/60 text-sky-300 font-bold">
        {formatCleanNum(karamVal, 2)} करम
      </span>
      <span className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-800 text-amber-300 font-semibold">
        {formatCleanNum(gajVal, 2)} गज़
      </span>
      <span className="px-1.5 py-0.5 rounded bg-emerald-950/50 border border-emerald-800/60 text-emerald-300 font-semibold">
        फीता: {fi.feetInchesLabel} ({fi.totalInchesLabel})
      </span>
      <span className="px-1.5 py-0.5 rounded bg-indigo-950/50 border border-indigo-800/60 text-indigo-200 font-semibold">
        {mc.label}
      </span>
    </div>
  );
}
