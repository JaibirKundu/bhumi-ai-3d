import type { KhetAction, KhetState, MarlaStandard } from '../types/bhumi';
import {
  buildDefaultMultiCorner,
  computeAreaBreakdown,
  computePlotCutting,
  formatPatwariString,
  solveMultiCorner,
} from '../utils/landMath';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface KhetPanelProps {
  khet: KhetState;
  marlaStd: MarlaStandard;
  onChange: (next: KhetState) => void;
}

const CORNER_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

export function KhetPanel({ khet, marlaStd, onChange }: KhetPanelProps) {
  const update = (patch: Partial<KhetState>) => onChange({ ...khet, ...patch });

  const setAction = (action: KhetAction) => {
    update({ action });
  };

  const setCorners = (corners: number) => {
    update({
      action: 'multi_corner',
      multiCorner: buildDefaultMultiCorner(corners),
    });
  };

  const updateSide = (idx: number, val: number) => {
    const sides = [...khet.multiCorner.sides];
    sides[idx] = Math.max(1, val);
    update({ multiCorner: { ...khet.multiCorner, sides } });
  };

  const updateDiagonal = (idx: number, val: number) => {
    const diagonals = [...khet.multiCorner.diagonals];
    diagonals[idx] = Math.max(1, val);
    update({ multiCorner: { ...khet.multiCorner, diagonals } });
  };

  const mcResult = solveMultiCorner(khet.multiCorner);
  const cutting = computePlotCutting(
    khet.lengthFt,
    khet.widthFt,
    khet.action === 'measure' ? 0 : khet.roadFt,
    khet.action === 'measure' ? 0 : khet.khalFt,
    khet.plotGaj,
  );

  const activeNetSqFt =
    khet.action === 'multi_corner'
      ? mcResult.totalSqFt
      : khet.action === 'measure'
        ? khet.lengthFt * khet.widthFt
        : cutting.netSqFt;

  const breakdown = computeAreaBreakdown(activeNetSqFt, marlaStd);
  const perShareArea =
    khet.action === 'bantwara'
      ? computeAreaBreakdown(cutting.netSqFt / Math.max(2, khet.shares), marlaStd)
      : null;

  return (
    <div className="space-y-4">
      {/* Mode selector */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">
            खेत नाप, रास्ता-खाल बंटवारा व प्लॉट कटिंग
          </h2>
          <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0">
            1 किल्ला = 220 × 198 ft
          </span>
        </div>

        {/* Interactive Mode Segmented Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#070c14] rounded-lg border border-slate-800/80 mb-4">
          {(
            [
              { id: 'measure', label: 'सीधा नाप' },
              { id: 'bantwara', label: 'बंटवारा' },
              { id: 'cut_plots', label: 'प्लॉट कटिंग' },
              { id: 'multi_corner', label: '3–8 कोने' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAction(item.id)}
              className={`px-2.5 py-2 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                khet.action === item.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Standard Rectangular Inputs (Measure / Bantwara / Cut Plots) */}
        {khet.action !== 'multi_corner' ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  लंबाई (फुट)
                </label>
                <input
                  type="number"
                  min={10}
                  value={khet.lengthFt || ''}
                  onChange={(e) => update({ lengthFt: Math.max(0, Number(e.target.value)) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  चौड़ाई (फुट)
                </label>
                <input
                  type="number"
                  min={10}
                  value={khet.widthFt || ''}
                  onChange={(e) => update({ widthFt: Math.max(0, Number(e.target.value)) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Quick Haryana Presets */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500 font-medium mr-1">तुरंत चुनें:</span>
              {[
                { label: '1 किल्ला (220×198)', l: 220, w: 198 },
                { label: 'आधा किल्ला (110×198)', l: 110, w: 198 },
                { label: '2 कनाल (110×99)', l: 110, w: 99 },
                { label: '1 कनाल (55×99)', l: 55, w: 99 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => update({ lengthFt: preset.l, widthFt: preset.w })}
                  className="px-2.5 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {khet.action !== 'measure' && (
              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    रास्ता / गली (फुट)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={khet.roadFt}
                    onChange={(e) => update({ roadFt: Math.max(0, Number(e.target.value)) })}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    पानी खाल (फुट)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={khet.khalFt}
                    onChange={(e) => update({ khalFt: Math.max(0, Number(e.target.value)) })}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                {khet.action === 'bantwara' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      हिस्से / भाई
                    </label>
                    <input
                      type="number"
                      min={2}
                      max={10}
                      value={khet.shares}
                      onChange={(e) =>
                        update({ shares: Math.max(2, Math.min(10, Number(e.target.value) || 2)) })
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      प्लॉट साइज (गज़)
                    </label>
                    <input
                      type="number"
                      min={25}
                      value={khet.plotGaj}
                      onChange={(e) =>
                        update({ plotGaj: Math.max(25, Number(e.target.value) || 100) })
                      }
                      className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Bantwara Share Breakdown */}
            {khet.action === 'bantwara' && perShareArea && (
              <div className="pt-3 border-t border-slate-800 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span>रास्ता + खाल में गया रकबा</span>
                  <span className="font-mono tabular-nums font-bold text-amber-400">
                    {((cutting.roadSqFt + cutting.khalSqFt) / 9).toFixed(1)} गज़ (
                    {Math.round(cutting.roadSqFt + cutting.khalSqFt).toLocaleString('en-IN')} ft²)
                  </span>
                </div>
                <div className="flex justify-between text-slate-200">
                  <span>प्रत्येक हिस्सेदार ({khet.shares} में से 1 हिस्सा)</span>
                  <span className="font-mono tabular-nums font-bold text-emerald-400">
                    {formatPatwariString(perShareArea)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>प्रति हिस्सा लंबाई × चौड़ाई</span>
                  <span className="font-mono tabular-nums">
                    {((khet.lengthFt - khet.khalFt) / Math.max(2, khet.shares)).toFixed(1)} ×{' '}
                    {Math.max(1, khet.widthFt - khet.roadFt).toFixed(1)} ft (
                    {perShareArea.sqGaj.toFixed(1)} गज़)
                  </span>
                </div>
              </div>
            )}

            {/* Plot Cutting Summary */}
            {khet.action === 'cut_plots' && (
              <div className="pt-3 border-t border-slate-800 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-200">
                  <span>कुल कटने वाले प्लॉट ({khet.plotGaj} गज़ के)</span>
                  <span className="font-mono tabular-nums font-bold text-emerald-400">
                    {cutting.totalPlots} प्लॉट
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>गली / रास्ता क्षेत्रफल ({khet.roadFt} ft चौड़ी)</span>
                  <span className="font-mono tabular-nums text-amber-400">
                    {(cutting.roadSqFt / 9).toFixed(1)} गज़
                  </span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>अनुमानित प्लॉट साइज (लेआउट)</span>
                  <span className="font-mono tabular-nums">
                    {cutting.plotWidthFt.toFixed(1)} ft × {cutting.plotDepthFt.toFixed(1)} ft · बची
                    जमीन {cutting.leftoverGaj.toFixed(1)} गज़
                  </span>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* MULTI-CORNER (3 TO 8 CORNERS) PATWARI TRIANGULATION */
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-300">
                कोनों की संख्या चुनें (3 से 8 कोने):
              </span>
              <button
                type="button"
                onClick={() => setCorners(khet.multiCorner.corners)}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>रीसेट</span>
              </button>
            </div>

            <div className="grid grid-cols-6 gap-1.5">
              {[3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setCorners(n)}
                  className={`py-2 rounded-lg text-xs font-mono font-bold transition-colors cursor-pointer ${
                    khet.multiCorner.corners === n
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-[#070c14] border border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {n} कोने
                </button>
              ))}
            </div>

            {/* Side Inputs */}
            <div>
              <div className="text-xs font-semibold text-slate-400 mb-2">
                बाहरी भुजाएं (फुट में)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {khet.multiCorner.sides.map((side, idx) => {
                  const nextLabel = CORNER_LABELS[(idx + 1) % khet.multiCorner.corners];
                  return (
                    <div key={idx}>
                      <label className="block text-[11px] font-mono text-slate-400 mb-1">
                        {CORNER_LABELS[idx]}–{nextLabel} (ft)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={side || ''}
                        onChange={(e) => updateSide(idx, Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Diagonal Inputs (when corners >= 4) */}
            {khet.multiCorner.diagonals.length > 0 && (
              <div className="pt-2 border-t border-slate-800">
                <div className="text-xs font-semibold text-sky-400 mb-2">
                  तिरछी नाप / विकर्ण (कोना A से सामने वाले कोने तक — फुट में)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {khet.multiCorner.diagonals.map((diag, idx) => (
                    <div key={idx}>
                      <label className="block text-[11px] font-mono text-sky-300 mb-1">
                        विकर्ण A–{CORNER_LABELS[idx + 2]} (ft)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={diag || ''}
                        onChange={(e) => updateDiagonal(idx, Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-sky-800/70 text-xs font-mono font-bold text-sky-100 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!mcResult.valid && mcResult.errorMessage && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-red-950/60 border border-red-800/80 text-xs text-red-200">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{mcResult.errorMessage}</span>
              </div>
            )}

            {mcResult.valid && (
              <div className="pt-2 border-t border-slate-800 text-xs text-slate-300 space-y-1">
                <div className="flex justify-between">
                  <span>कुल परिमाप (बाउंड्री)</span>
                  <span className="font-mono tabular-nums font-bold text-slate-100">
                    {mcResult.perimeterFt.toFixed(1)} फुट ({(mcResult.perimeterFt / 5.5).toFixed(1)}{' '}
                    करम)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>कुल त्रिकोण (हेरोन विधि)</span>
                  <span className="font-mono tabular-nums text-sky-400">
                    {mcResult.triangles.length} त्रिकोण सटीक जुड़े
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Full Patwari / HSVP Unit Conversion Table */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-800">
          <h3 className="text-xs font-bold text-slate-200">पटवारी व शहरी रकबा विवरण</h3>
          <span className="text-[11px] font-mono text-slate-400">
            मानक: {marlaStd} ft² / मरला
          </span>
        </div>
        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-800/80">
            <tr>
              <td className="py-2 text-slate-400">पटवारी हिसाब (किल्ला / कनाल / मरला)</td>
              <td className="py-2 text-right font-bold text-emerald-400">
                {formatPatwariString(breakdown)}
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">कुल एकड़ (किल्ला)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {breakdown.acres.toFixed(4)} एकड़
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">वर्ग गज़ (Sq. Yards)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {breakdown.sqGaj.toLocaleString('en-IN', { maximumFractionDigits: 2 })} गज़
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">वर्ग फुट (Sq. Feet)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {Math.round(breakdown.sqFt).toLocaleString('en-IN')} ft²
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">पक्का बीघा · कच्चा बीघा</td>
              <td className="py-2 text-right font-mono tabular-nums font-semibold text-slate-200">
                {breakdown.puccaBigha.toFixed(2)} · {breakdown.kachchaBigha.toFixed(2)}
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">हेक्टेयर · वर्ग मीटर</td>
              <td className="py-2 text-right font-mono tabular-nums font-semibold text-slate-200">
                {breakdown.hectare.toFixed(4)} ha · {Math.round(breakdown.sqMeter).toLocaleString('en-IN')} m²
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
