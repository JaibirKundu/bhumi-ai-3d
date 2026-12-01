import { useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, FileText, Layers } from 'lucide-react';
import type { KhetState, MarlaStandard } from '../types/bhumi';
import type { BatwaraPlanResult, BrotherPlotItem } from '../utils/batwaraMath';
import {
  formatCleanNum,
  formatFeetInches,
  formatFullKMS,
  formatMetersCm,
  getKhalPositionLabelHi,
  getLayoutModeLabelHi,
} from '../utils/batwaraMath';
import { BatwaraBlueprintSvg } from './BatwaraBlueprintSvg';
import { BatwaraParchiModal } from './BatwaraParchiModal';

interface BatwaraMap2DProps {
  plan: BatwaraPlanResult;
  khet: KhetState;
  marlaStd: MarlaStandard;
  compassRotationDeg?: number;
}

export function BatwaraMap2D({
  plan,
  khet,
  marlaStd,
  compassRotationDeg = 0,
}: BatwaraMap2DProps) {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [parchiOpen, setParchiOpen] = useState<boolean>(false);

  const safeSelectedIdx =
    selectedIdx >= 0 && selectedIdx < plan.brothers.length ? selectedIdx : 0;
  const activeIdx =
    hoveredIdx !== null && hoveredIdx < plan.brothers.length ? hoveredIdx : safeSelectedIdx;
  const activeBrother: BrotherPlotItem | undefined = plan.brothers[activeIdx];

  const stepBrother = (delta: number) => {
    const count = plan.brothers.length;
    if (count <= 0) return;
    setSelectedIdx((prev) => (prev + delta + count) % count);
  };

  return (
    <div className="w-full max-w-full overflow-hidden bg-[#080e19] border border-slate-800 rounded-xl">
      {/* Header strip + 1-tap Patwari Parchi button */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#0c1424] border-b border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-xs font-bold text-slate-100 truncate">
              स्मार्ट पंचायत 2D पटवारी नक्शा ({plan.shares} हिस्से)
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 truncate">
            {getLayoutModeLabelHi(plan.layoutMode)} · {getKhalPositionLabelHi(plan.khalPosition)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setParchiOpen(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>बंटवारा पर्ची डाउनलोड / WhatsApp</span>
        </button>
      </div>

      {/* Zero-Landlocked Panchayat Access Status Strip */}
      <div
        className={`px-3.5 py-2 border-b text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
          plan.allBrothersHaveRoad && (plan.khalFt <= 0 || plan.allBrothersHaveKhal)
            ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-200'
            : 'bg-amber-950/35 border-amber-800/60 text-amber-200'
        }`}
      >
        <span>
          {plan.allBrothersHaveRoad && plan.allBrothersHaveKhal
            ? `✅ सभी ${plan.shares} भाइयों के प्लॉट से रास्ता व पानी खाल दोनों लगे हैं (0 बंद प्लॉट)`
            : plan.allBrothersHaveRoad && plan.khalFt <= 0
              ? `✅ सभी ${plan.shares} भाइयों को सीधा रास्ता मिल रहा है (पानी खाल जोड़ने पर हर प्लॉट से जुड़ेगी)`
              : plan.allBrothersHaveRoad
                ? `✅ सभी ${plan.shares} भाइयों को रास्ता मिला · खाल केवल बाउंड्री किनारे पर है (सबको खाल देने हेतु "रास्ते के साथ-साथ" चुनें)`
                : `रास्ता की चौड़ाई > 0 डालें ताकि हर भाई को सीधा रास्ता मिले`}
        </span>
        <span className="font-mono tabular-nums text-[11px] text-emerald-300">
          कुल योग: {plan.conservationPct.toFixed(1)}%
        </span>
      </div>

      {/* Architectural CAD 2D Blueprint SVG */}
      <div className="p-2.5 sm:p-3 bg-[#060b13]">
        <BatwaraBlueprintSvg
          plan={plan}
          theme="dark"
          killaKhasraNo={khet.killaKhasraNo}
          chauhaddi={khet.chauhaddi}
          compassRotationDeg={compassRotationDeg}
          selectedIdx={safeSelectedIdx}
          hoveredIdx={hoveredIdx}
          onSelectBrother={setSelectedIdx}
          onHoverBrother={setHoveredIdx}
        />
      </div>

      {/* Selected Brother Inspector Card */}
      {activeBrother && (
        <div className="px-3.5 py-3 bg-[#0d1626] border-t border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span
                className="w-3.5 h-3.5 rounded-sm shrink-0 border border-white/60"
                style={{ backgroundColor: activeBrother.colorHex }}
              />
              <span className="text-xs font-extrabold text-white truncate">
                {activeBrother.label}
              </span>
              <span className="text-[11px] font-mono text-emerald-300 whitespace-nowrap">
                · {activeBrother.sharePct.toFixed(1)}% · {activeBrother.sideLabelHi}
              </span>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                  activeBrother.hasRoadAccess && activeBrother.hasKhalAccess
                    ? 'bg-emerald-500/20 border-emerald-500/70 text-emerald-300'
                    : activeBrother.hasRoadAccess
                      ? 'bg-sky-500/15 border-sky-500/60 text-sky-300'
                      : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {activeBrother.accessBadgeText}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => stepBrother(-1)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                aria-label="पिछला हिस्सा"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono tabular-nums text-slate-400 px-1">
                {activeBrother.index + 1}/{plan.brothers.length}
              </span>
              <button
                type="button"
                onClick={() => stepBrother(1)}
                className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                aria-label="अगला हिस्सा"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-[#070d18] border border-slate-800 rounded-lg px-2.5 py-2">
              <div className="text-[10px] text-slate-400 mb-0.5 flex items-center gap-1">
                <Compass className="w-3 h-3 text-sky-400" />
                <span>लंबाई × चौड़ाई (फुट व करम)</span>
              </div>
              <div className="font-mono tabular-nums font-bold text-slate-100">
                {formatCleanNum(activeBrother.spanXFt, 2)} × {formatCleanNum(activeBrother.spanYFt, 2)} ft
              </div>
              <div className="text-[11px] font-mono tabular-nums text-sky-300">
                {formatCleanNum(activeBrother.spanXFt / plan.karamFt, 2)} करम ×{' '}
                {formatCleanNum(activeBrother.spanYFt / plan.karamFt, 2)} करम
              </div>
              <div className="text-[10px] font-mono tabular-nums text-emerald-300/90 mt-0.5">
                {formatFeetInches(activeBrother.spanXFt).feetInchesLabel} ×{' '}
                {formatFeetInches(activeBrother.spanYFt).feetInchesLabel}
              </div>
              <div className="text-[10px] font-mono tabular-nums text-indigo-200/90">
                {formatMetersCm(activeBrother.spanXFt).meters.toFixed(2)} मी ×{' '}
                {formatMetersCm(activeBrother.spanYFt).meters.toFixed(2)} मी
              </div>
            </div>

            <div className="bg-[#070d18] border border-slate-800 rounded-lg px-2.5 py-2">
              <div className="text-[10px] text-slate-400 mb-0.5">
                कनाल · मरला · सरसाही
              </div>
              <div className="font-bold text-emerald-400 leading-snug">
                {formatFullKMS(activeBrother.breakdown)}
              </div>
              <div className="text-[11px] font-mono tabular-nums text-amber-300">
                {activeBrother.sqGaj.toLocaleString('en-IN', { maximumFractionDigits: 2 })} वर्ग गज़ ·{' '}
                {Math.round(activeBrother.sqFt).toLocaleString('en-IN')} ft²
              </div>
            </div>

            <div className="bg-[#070d18] border border-slate-800 rounded-lg px-2.5 py-2">
              <div className="text-[10px] text-slate-400 mb-0.5">रास्ते पर फ्रंट (Road Frontage)</div>
              <div className="font-mono tabular-nums font-bold text-sky-300">
                {formatCleanNum(activeBrother.frontageFt, 2)} फुट ({formatCleanNum(activeBrother.frontageFt / plan.karamFt, 2)} करम)
              </div>
              <div className="text-[11px] font-mono tabular-nums text-slate-400">
                गहराई: {formatCleanNum(activeBrother.depthFt, 2)} ft ({formatCleanNum(activeBrother.depthFt / plan.karamFt, 2)} करम)
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Individual Brother Result Cards with Green Access Verification Pill */}
      <div className="border-t border-slate-800 bg-[#070d18]">
        <div className="px-3.5 py-2 flex items-center justify-between text-[11px] font-semibold text-slate-400 border-b border-slate-800/80">
          <span>सभी {plan.brothers.length} भाइयों के हिस्से कार्ड (क्लिक कर नक्शे में देखें)</span>
          <span className="font-mono tabular-nums text-slate-500">1 करम = {plan.karamFt} ft</span>
        </div>
        <div className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-80 overflow-y-auto w-full max-w-full">
          {plan.brothers.map((b) => {
            const isSel = b.index === safeSelectedIdx;
            return (
              <button
                key={b.index}
                type="button"
                onClick={() => setSelectedIdx(b.index)}
                className={`w-full max-w-full min-w-0 overflow-hidden text-left p-2.5 rounded-lg border transition-colors cursor-pointer space-y-1.5 ${
                  isSel
                    ? 'bg-slate-800/80 border-emerald-400/80'
                    : 'bg-[#0b1220] border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: b.colorHex }}
                    />
                    <span className="text-xs font-extrabold text-white break-words">{b.label}</span>
                    <span className="text-[10px] font-semibold text-slate-300">
                      ({b.sideLabelHi})
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-bold text-amber-300 shrink-0">
                    {b.sqGaj.toFixed(1)} गज़
                  </span>
                </div>

                <div className="text-xs font-extrabold text-emerald-400 leading-tight break-words">
                  {formatFullKMS(b.breakdown)}
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-mono tabular-nums text-slate-300">
                  <span>
                    नाप: {formatCleanNum(b.spanXFt, 2)} × {formatCleanNum(b.spanYFt, 2)} ft (
                    {formatCleanNum(b.spanXFt / plan.karamFt, 2)} करम ×{' '}
                    {formatCleanNum(b.spanYFt / plan.karamFt, 2)} करम)
                  </span>
                  <span className="text-slate-400">
                    · {Math.round(b.sqFt).toLocaleString('en-IN')} ft²
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono tabular-nums">
                  <span className="text-emerald-300">
                    फीता: {formatFeetInches(b.spanXFt).feetInchesLabel} ×{' '}
                    {formatFeetInches(b.spanYFt).feetInchesLabel}
                  </span>
                  <span className="text-indigo-200">
                    · {formatMetersCm(b.spanXFt).meters.toFixed(2)}×
                    {formatMetersCm(b.spanYFt).meters.toFixed(2)} मी
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-0.5">
                  <span
                    className={`inline-block text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${
                      b.hasRoadAccess && b.hasKhalAccess
                        ? 'bg-emerald-500/20 border-emerald-500/60 text-emerald-300'
                        : b.hasRoadAccess
                          ? 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                          : 'bg-slate-800 border-slate-700 text-slate-400'
                    }`}
                  >
                    {b.accessBadgeText}
                  </span>
                  <span className="text-[10.5px] font-mono tabular-nums text-sky-300 font-bold">
                    फ्रंट: {formatCleanNum(b.frontageFt, 1)} ft ({formatCleanNum(b.frontageFt / plan.karamFt, 1)} करम)
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Printable & Shareable Patwari Parchi Modal */}
      <BatwaraParchiModal
        open={parchiOpen}
        onClose={() => setParchiOpen(false)}
        plan={plan}
        khet={khet}
        marlaStd={marlaStd}
      />
    </div>
  );
}
