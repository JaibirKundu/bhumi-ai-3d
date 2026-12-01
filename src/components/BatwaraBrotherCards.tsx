import { Compass, Users } from 'lucide-react';
import type { MarlaStandard } from '../types/bhumi';
import type { BatwaraPlanResult } from '../utils/batwaraMath';
import {
  formatCleanNum,
  formatFeetInches,
  formatFullKMS,
  formatMetersCm,
  getLayoutModeLabelHi,
} from '../utils/batwaraMath';

interface BatwaraBrotherCardsProps {
  plan: BatwaraPlanResult;
  marlaStd: MarlaStandard;
}

export function BatwaraBrotherCards({ plan, marlaStd }: BatwaraBrotherCardsProps) {
  const hasBothEverywhere =
    plan.allBrothersHaveRoad && (plan.khalFt <= 0 || plan.allBrothersHaveKhal);

  return (
    <section className="w-full max-w-full overflow-hidden bg-[#0f1724] border border-slate-800 rounded-xl">
      {/* Section Header */}
      <div className="px-3.5 sm:px-4 py-3 bg-[#0c1424] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2 className="text-sm font-extrabold text-slate-100 break-words">
              प्रत्येक भाई का पूरा हिसाब ({plan.shares} हिस्से)
            </h2>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5 break-words">
            {getLayoutModeLabelHi(plan.layoutMode)} · 1 करम = {plan.karamFt} फुट ({marlaStd} ft²/मरला)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 max-w-full">
          <span
            className={`text-[11px] font-bold px-2.5 py-1 rounded-md border break-words ${
              hasBothEverywhere
                ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/50 text-amber-200'
            }`}
          >
            {plan.allBrothersHaveRoad && plan.allBrothersHaveKhal
              ? '✅ 0 बंद प्लॉट · सबको रास्ता + खाल'
              : plan.allBrothersHaveRoad
                ? '✅ सबको सीधा रास्ता'
                : `कुल योग ${plan.conservationPct.toFixed(1)}%`}
          </span>
        </div>
      </div>

      {/* Color-Coded Individual Brother Plot Cards Grid */}
      <div className="p-3 sm:p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-full">
        {plan.brothers.map((b) => {
          const lenKaram = b.spanXFt / plan.karamFt;
          const widKaram = b.spanYFt / plan.karamFt;
          const frontKaram = b.frontageFt / plan.karamFt;
          const lenFI = formatFeetInches(b.spanXFt);
          const widFI = formatFeetInches(b.spanYFt);
          const lenMC = formatMetersCm(b.spanXFt);
          const widMC = formatMetersCm(b.spanYFt);
          const frontFI = formatFeetInches(b.frontageFt);
          const frontMC = formatMetersCm(b.frontageFt);

          return (
            <article
              key={b.index}
              className="relative w-full max-w-full min-w-0 overflow-hidden bg-[#080f1c] border border-slate-800 hover:border-slate-600 rounded-xl transition-colors flex flex-col"
            >
              {/* Exact 3D Plot Color Top Accent Strip */}
              <div
                className="h-1.5 w-full shrink-0"
                style={{ backgroundColor: b.colorHex }}
              />

              <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5 min-w-0">
                {/* 1. Brother Name / Number + Side Label + Share % */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/60"
                      style={{ backgroundColor: b.colorHex }}
                    />
                    <span className="text-sm font-extrabold text-white break-words">
                      {b.label}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-slate-200">
                      {b.sideLabelHi}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums font-bold text-slate-400">
                      {b.sharePct.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* 2. Exact Share Area: Large Bold Kanal - Marla - Sarsahi + Sq. Yards + Sq. Feet */}
                <div className="bg-[#050a14] border border-emerald-900/50 rounded-lg px-2.5 sm:px-3 py-2 min-w-0">
                  <div className="text-[10px] font-semibold text-slate-400">
                    कुल हिस्सा रकबा (कनाल - मरला - सरसाही)
                  </div>
                  <div className="text-sm sm:text-[16px] font-extrabold text-emerald-400 leading-snug mt-0.5 break-words">
                    {formatFullKMS(b.breakdown)}
                  </div>
                  {b.breakdown.killaPart > 0 && (
                    <div className="text-[11px] font-semibold text-emerald-300/80 mt-0.5 break-words">
                      ({b.patwariStr})
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-xs font-mono tabular-nums">
                    <span className="font-extrabold text-amber-300">
                      {b.sqGaj.toLocaleString('en-IN', { maximumFractionDigits: 2 })} वर्ग गज़
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-semibold text-slate-300">
                      {Math.round(b.sqFt).toLocaleString('en-IN')} ft²
                    </span>
                  </div>
                </div>

                {/* 3. Exact Plot Dimensions: Length × Width in Feet, full करम, Feet-Inches & Meters-cm */}
                <div className="bg-[#060b14] border border-slate-800/90 rounded-lg px-2.5 sm:px-3 py-2 space-y-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-400">
                    <Compass className="w-3 h-3 text-sky-400 shrink-0" />
                    <span>प्लॉट साइज (लंबाई × चौड़ाई — फुट, करम, इंच, मीटर)</span>
                  </div>

                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono tabular-nums">
                    <span className="text-xs sm:text-sm font-extrabold text-slate-100">
                      {formatCleanNum(b.spanXFt, 2)} ft × {formatCleanNum(b.spanYFt, 2)} ft
                    </span>
                    <span className="text-xs font-extrabold text-sky-300">
                      ({formatCleanNum(lenKaram, 2)} करम × {formatCleanNum(widKaram, 2)} करम)
                    </span>
                  </div>

                  {/* Exact Tape-Measure Feet-Inches & Metric cm breakdown */}
                  <div className="pt-1 border-t border-slate-800/70 space-y-1 text-[10px] font-mono tabular-nums">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-sans font-bold text-slate-400">लंबाई:</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950/50 border border-emerald-800/50 text-emerald-300">
                        {lenFI.feetInchesLabel} ({lenFI.totalInchesLabel})
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-950/50 border border-indigo-800/50 text-indigo-200">
                        {lenMC.label}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-sans font-bold text-slate-400">चौड़ाई:</span>
                      <span className="px-1.5 py-0.5 rounded bg-emerald-950/50 border border-emerald-800/50 text-emerald-300">
                        {widFI.feetInchesLabel} ({widFI.totalInchesLabel})
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-indigo-950/50 border border-indigo-800/50 text-indigo-200">
                        {widMC.label}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Access Badge + Exact Road Frontage in Feet, full करम, Inches & Meters */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5 min-w-0">
                  <span
                    className={`inline-flex items-center text-[11px] font-bold px-2 py-1 rounded-md border ${
                      b.hasRoadAccess && b.hasKhalAccess
                        ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                        : b.hasRoadAccess
                          ? 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                          : 'bg-slate-800 border-slate-700 text-slate-300'
                    }`}
                  >
                    {b.accessBadgeText}
                  </span>

                  <span className="text-[10.5px] font-mono tabular-nums font-bold text-sky-300">
                    फ्रंट: {formatCleanNum(b.frontageFt, 2)} ft ({formatCleanNum(frontKaram, 2)} करम) ·{' '}
                    {frontFI.feetInchesLabel} · {frontMC.meters.toFixed(2)} मी
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
