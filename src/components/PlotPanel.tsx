import { useState } from 'react';
import type { LengthUnit, MarlaStandard, PlotState, VastuDirection } from '../types/bhumi';
import {
  computeAreaBreakdown,
  computeBoundaryWall,
  computeRegistryEstimate,
  formatINR,
  formatPatwariString,
  heronArea,
  toFeet,
  unitLabelHi,
} from '../utils/landMath';
import { formatCleanNum, getKaramFeet } from '../utils/batwaraMath';
import { MultiUnitStrip } from './MultiUnitStrip';
import { NumericInput } from './NumericInput';

interface PlotPanelProps {
  plot: PlotState;
  marlaStd: MarlaStandard;
  onChange: (next: PlotState) => void;
}

const VASTU_OPTIONS: Array<{ id: VastuDirection; label: string; deg: number; auspicious: boolean }> = [
  { id: 'north', label: 'उत्तर (कुबेर)', deg: 0, auspicious: true },
  { id: 'north_east', label: 'उत्तर-पूर्व (ईशान)', deg: 45, auspicious: true },
  { id: 'east', label: 'पूर्व (इंद्र)', deg: 90, auspicious: true },
  { id: 'south_east', label: 'दक्षिण-पूर्व (अग्नि)', deg: 135, auspicious: false },
  { id: 'south', label: 'दक्षिण (यम)', deg: 180, auspicious: false },
  { id: 'south_west', label: 'दक्षिण-पश्चिम (नैऋत्य)', deg: 225, auspicious: false },
  { id: 'west', label: 'पश्चिम (वरुण)', deg: 270, auspicious: false },
  { id: 'north_west', label: 'उत्तर-पश्चिम (वायव्य)', deg: 315, auspicious: false },
];

export function PlotPanel({ plot, marlaStd, onChange }: PlotPanelProps) {
  const [presetRev, setPresetRev] = useState(0);
  const update = (patch: Partial<PlotState>) => onChange({ ...plot, ...patch });

  const karamFt = getKaramFeet(marlaStd);

  // Convert inputs to feet respecting active regional Karam (5.5 ft or 5.0 ft)
  const lenFt = toFeet(plot.length, plot.unit, karamFt);
  const widFt = toFeet(plot.width, plot.unit, karamFt);
  const nFt = toFeet(plot.north, plot.unit, karamFt);
  const sFt = toFeet(plot.south, plot.unit, karamFt);
  const eFt = toFeet(plot.east, plot.unit, karamFt);
  const wFt = toFeet(plot.west, plot.unit, karamFt);
  const dFt = toFeet(plot.diagonal, plot.unit, karamFt);

  let grossSqFt = 0;
  let perimeterFt = 0;
  let exactDiagUsed = false;
  let frontSpanFt = widFt;

  if (plot.shape === 'rect') {
    grossSqFt = lenFt * widFt;
    perimeterFt = 2 * (lenFt + widFt);
    frontSpanFt = widFt;
  } else {
    perimeterFt = nFt + sFt + eFt + wFt;
    frontSpanFt = (nFt + sFt) / 2;
    if (dFt > 0) {
      const t1 = heronArea(nFt, wFt, dFt);
      const t2 = heronArea(sFt, eFt, dFt);
      if (t1.valid && t2.valid) {
        grossSqFt = t1.area + t2.area;
        exactDiagUsed = true;
      } else {
        grossSqFt = ((nFt + sFt) / 2) * ((eFt + wFt) / 2);
      }
    } else {
      grossSqFt = ((nFt + sFt) / 2) * ((eFt + wFt) / 2);
    }
  }

  const setbackGaliFt = Math.max(0, plot.setbackGaliFt ?? 0);
  const sideSetbackFt = Math.max(0, plot.sideSetbackFt ?? 0);
  const roadWidthFt = Math.max(0, plot.roadWidthFt ?? 0);
  const frontDeductionSqFt = Math.min(grossSqFt, setbackGaliFt * Math.max(0, frontSpanFt));
  const sideDeductionSqFt = plot.shape === 'rect'
    ? Math.min(
        Math.max(0, grossSqFt - frontDeductionSqFt),
        sideSetbackFt * 2 * Math.max(0, lenFt - setbackGaliFt),
      )
    : Math.min(
        Math.max(0, grossSqFt - frontDeductionSqFt),
        sideSetbackFt * Math.max(0, perimeterFt / 2),
      );
  const galiDeductionSqFt = frontDeductionSqFt;
  const totalSetbackSqFt = frontDeductionSqFt + sideDeductionSqFt;
  const netSqFt = Math.max(0, grossSqFt - totalSetbackSqFt);

  const ratePerMarla = plot.ratePerGaj * (marlaStd / 9);
  const ratePerSqFt = plot.ratePerGaj / 9;
  const vastu = VASTU_OPTIONS.find((v) => v.id === plot.vastuDirection) ?? VASTU_OPTIONS[1];

  const grossArea = computeAreaBreakdown(grossSqFt, marlaStd);
  const area = computeAreaBreakdown(netSqFt, marlaStd);
  const registry = computeRegistryEstimate(
    area.sqGaj,
    plot.ratePerGaj,
    plot.buyerType,
    plot.isUrban,
  );
  const wall = computeBoundaryWall(perimeterFt, plot.wallHeightFt, plot.wallThicknessIn);
  const uLabel = unitLabelHi(plot.unit);

  const planW = Math.max(1, plot.shape === 'rect' ? widFt : (nFt + sFt) / 2);
  const planH = Math.max(1, plot.shape === 'rect' ? lenFt : (eFt + wFt) / 2);
  const svgPad = 30;
  const svgScale = Math.min((320 - svgPad * 2) / planW, (200 - svgPad * 2) / planH);
  const svgRw = planW * svgScale;
  const svgRh = planH * svgScale;
  const svgX = (320 - svgRw) / 2;
  const svgY = 14;
  const frontPx = Math.min(svgRh * 0.35, setbackGaliFt * svgScale);
  const sidePx = Math.min(svgRw * 0.25, sideSetbackFt * svgScale);
  const roadPx = roadWidthFt > 0 ? Math.min(14, Math.max(5, roadWidthFt * svgScale * 0.25)) : 0;

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden min-w-0">
      {/* Plot & Rudi Dimensions */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">प्लॉट / रूड़ी नाप (सीधा व टेढ़ा)</h2>
          <div className="flex items-center gap-1 p-0.5 bg-[#070c14] rounded-md border border-slate-800">
            {(['rect', 'rudi'] as const).map((shape) => (
              <button
                key={shape}
                type="button"
                onClick={() => update({ shape })}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  plot.shape === shape
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {shape === 'rect' ? 'सीधा प्लॉट' : 'टेढ़ी रूड़ी (4 भुजा)'}
              </button>
            ))}
          </div>
        </div>

        {/* Unit Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold text-slate-400">
            नाप की इकाई (1 करम = {karamFt} ft):
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {(['ft', 'gaj', 'karam', 'm'] as LengthUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => update({ unit: u })}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  plot.unit === u
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-[#070c14] border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {unitLabelHi(u)}
              </button>
            ))}
          </div>
        </div>

        {plot.shape === 'rect' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-400">
                लंबाई / गहराई ({uLabel})
              </label>
              <NumericInput
                ariaLabel={`प्लॉट लंबाई (${uLabel})`}
                value={plot.length}
                min={1}
                max={20000}
                onChangeValue={(val) => update({ length: Math.max(1, val) })}
                className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
              <MultiUnitStrip feet={lenFt} karamFt={karamFt} compact />
            </div>
            <div className="min-w-0 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-400">
                चौड़ाई / फ्रंट ({uLabel})
              </label>
              <NumericInput
                ariaLabel={`प्लॉट चौड़ाई (${uLabel})`}
                value={plot.width}
                min={1}
                max={20000}
                onChangeValue={(val) => update({ width: Math.max(1, val) })}
                className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
              <MultiUnitStrip feet={widFt} karamFt={karamFt} compact />
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="min-w-0 space-y-1">
                <label className="block text-xs font-semibold text-slate-400">
                  उत्तर भुजा ({uLabel})
                </label>
                <NumericInput
                  ariaLabel={`उत्तर भुजा (${uLabel})`}
                  value={plot.north}
                  min={1}
                  max={20000}
                  onChangeValue={(val) => update({ north: Math.max(1, val) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={nFt} karamFt={karamFt} compact />
              </div>
              <div className="min-w-0 space-y-1">
                <label className="block text-xs font-semibold text-slate-400">
                  दक्षिण भुजा ({uLabel})
                </label>
                <NumericInput
                  ariaLabel={`दक्षिण भुजा (${uLabel})`}
                  value={plot.south}
                  min={1}
                  max={20000}
                  onChangeValue={(val) => update({ south: Math.max(1, val) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={sFt} karamFt={karamFt} compact />
              </div>
              <div className="min-w-0 space-y-1">
                <label className="block text-xs font-semibold text-slate-400">
                  पूर्व भुजा ({uLabel})
                </label>
                <NumericInput
                  ariaLabel={`पूर्व भुजा (${uLabel})`}
                  value={plot.east}
                  min={1}
                  max={20000}
                  onChangeValue={(val) => update({ east: Math.max(1, val) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={eFt} karamFt={karamFt} compact />
              </div>
              <div className="min-w-0 space-y-1">
                <label className="block text-xs font-semibold text-slate-400">
                  पश्चिम भुजा ({uLabel})
                </label>
                <NumericInput
                  ariaLabel={`पश्चिम भुजा (${uLabel})`}
                  value={plot.west}
                  min={1}
                  max={20000}
                  onChangeValue={(val) => update({ west: Math.max(1, val) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={wFt} karamFt={karamFt} compact />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-sky-400">
                तिरछी नाप / विकर्ण ({uLabel}) — सटीक हेरोन नाप के लिए (वैकल्पिक, 0 = औसत विधि)
              </label>
              <NumericInput
                ariaLabel={`तिरछी नाप (${uLabel})`}
                value={plot.diagonal}
                min={0}
                max={40000}
                emitZeroOnEmpty
                onChangeValue={(val) => update({ diagonal: Math.max(0, val) })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-sky-800/70 text-sm font-mono font-bold text-sky-100 focus:border-sky-400 focus:outline-none"
              />
              {dFt > 0 && <MultiUnitStrip feet={dFt} karamFt={karamFt} compact />}
              <div className="text-[11px] text-slate-400 mt-1">
                सक्रिय विधि:{' '}
                <span className="text-emerald-400 font-semibold">
                  {exactDiagUsed ? 'सटीक विकर्ण (हेरोन त्रिकोण)' : 'पटवारी औसत भुजा विधि'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Optional Gali / Setback Deduction */}
        <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-semibold text-amber-300">
              गली / सेटबैक कटौती (फुट — वैकल्पिक, 0 = कोई कटौती नहीं)
            </label>
            <div className="flex items-center gap-1">
              {[0, 3, 5, 10, 15].map((presetFt) => (
                <button
                  key={presetFt}
                  type="button"
                  onClick={() => {
                    update({ setbackGaliFt: presetFt });
                    setPresetRev((r) => r + 1);
                  }}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold transition-colors cursor-pointer ${
                    setbackGaliFt === presetFt
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-[#070c14] border border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {presetFt === 0 ? '0' : `${presetFt}ft`}
                </button>
              ))}
            </div>
          </div>
          <NumericInput
            ariaLabel="गली या सेटबैक कटौती (फुट)"
            value={setbackGaliFt}
            min={0}
            max={60}
            emitZeroOnEmpty
            syncKey={presetRev}
            onChangeValue={(val) => update({ setbackGaliFt: Math.max(0, Math.min(60, val)) })}
            className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-amber-200 focus:border-amber-400 focus:outline-none"
          />
          {setbackGaliFt > 0 && <MultiUnitStrip feet={setbackGaliFt} karamFt={karamFt} compact />}
        </div>

        {/* Gross / Deduction / Net Summary */}
        <div className="mt-3 pt-3 border-t border-slate-800 space-y-1.5 text-xs">
          {totalSetbackSqFt > 0 && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-slate-400">
                <span>कुल प्लॉट रकबा (Gross)</span>
                <span className="font-mono tabular-nums">
                  {grossArea.sqGaj.toFixed(2)} गज़ ({Math.round(grossSqFt).toLocaleString('en-IN')} ft²)
                </span>
              </div>
              {setbackGaliFt > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-amber-400">
                  <span>फ्रंट गली / सेटबैक कटौती ({setbackGaliFt} ft)</span>
                  <span className="font-mono tabular-nums font-bold">
                    -{(galiDeductionSqFt / 9).toFixed(2)} गज़ ({Math.round(galiDeductionSqFt).toLocaleString('en-IN')} ft²)
                  </span>
                </div>
              )}
              {sideSetbackFt > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-amber-400">
                  <span>साइड सेटबैक कटौती ({sideSetbackFt} ft × 2)</span>
                  <span className="font-mono tabular-nums font-bold">
                    -{(sideDeductionSqFt / 9).toFixed(2)} गज़ ({Math.round(sideDeductionSqFt).toLocaleString('en-IN')} ft²)
                  </span>
                </div>
              )}
            </>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-200 font-semibold">
              {totalSetbackSqFt > 0 ? 'शुद्ध उपयोग योग्य प्लॉट (Net)' : 'कुल क्षेत्रफल'}
            </span>
            <span className="font-mono tabular-nums font-bold text-emerald-400">
              {area.sqGaj.toFixed(2)} गज़ · {formatPatwariString(area)} ({Math.round(netSqFt).toLocaleString('en-IN')} ft²)
            </span>
          </div>
        </div>
      </div>

      {/* Road, front/side setbacks, Vastu and saleable-area plan */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h3 className="text-xs font-bold text-sky-400">रोड, फ्रंट/साइड सेटबैक व वास्तु दिशा</h3>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${
              vastu.auspicious
                ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/60 text-amber-200'
            }`}
          >
            🧭 वास्तु: {vastu.label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="text-xs font-semibold text-amber-300">साइड सेटबैक (प्रति तरफ, फुट)</label>
              <div className="flex gap-1">
                {[0, 3, 5, 8, 10].map((ft) => (
                  <button
                    key={ft}
                    type="button"
                    onClick={() => update({ sideSetbackFt: ft })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                      sideSetbackFt === ft
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-[#070c14] border border-slate-700 text-slate-300'
                    }`}
                  >
                    {ft}
                  </button>
                ))}
              </div>
            </div>
            <NumericInput
              ariaLabel="साइड सेटबैक (फुट)"
              value={sideSetbackFt}
              min={0}
              max={60}
              emitZeroOnEmpty
              onChangeValue={(val) => update({ sideSetbackFt: Math.max(0, Math.min(60, val)) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-amber-200 focus:border-amber-400 focus:outline-none"
            />
            {sideSetbackFt > 0 && <MultiUnitStrip feet={sideSetbackFt} karamFt={karamFt} compact />}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="text-xs font-semibold text-sky-300">सामने की रोड / गली चौड़ाई (फुट)</label>
              <div className="flex gap-1">
                {[0, 10, 12, 20, 30].map((ft) => (
                  <button
                    key={ft}
                    type="button"
                    onClick={() => update({ roadWidthFt: ft })}
                    className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                      roadWidthFt === ft
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-[#070c14] border border-slate-700 text-slate-300'
                    }`}
                  >
                    {ft}
                  </button>
                ))}
              </div>
            </div>
            <NumericInput
              ariaLabel="रोड या गली की चौड़ाई (फुट)"
              value={roadWidthFt}
              min={0}
              max={300}
              emitZeroOnEmpty
              onChangeValue={(val) => update({ roadWidthFt: Math.max(0, Math.min(300, val)) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-sky-200 focus:border-sky-400 focus:outline-none"
            />
            {roadWidthFt > 0 && <MultiUnitStrip feet={roadWidthFt} karamFt={karamFt} compact />}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-[1fr_200px] gap-3 items-start">
          <div className="rounded-lg border border-slate-800 bg-[#060d17] p-1.5 overflow-hidden">
            <svg viewBox="0 0 320 230" className="w-full h-auto" role="img" aria-label="रोड और सेटबैक प्लान">
              <defs>
                <linearGradient id="plotSaleable" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.25" />
                </linearGradient>
              </defs>
              <rect x={svgX} y={svgY} width={svgRw} height={svgRh} fill="#0b2536" stroke="#475569" strokeWidth="1.2" rx="2" />
              <rect
                x={svgX}
                y={svgY + svgRh - frontPx}
                width={svgRw}
                height={Math.max(0, frontPx)}
                fill="#f59e0b"
                fillOpacity="0.22"
              />
              {sidePx > 0 && (
                <>
                  <rect x={svgX} y={svgY} width={sidePx} height={svgRh} fill="#f59e0b" fillOpacity="0.14" />
                  <rect x={svgX + svgRw - sidePx} y={svgY} width={sidePx} height={svgRh} fill="#f59e0b" fillOpacity="0.14" />
                </>
              )}
              <rect
                x={svgX + sidePx}
                y={svgY}
                width={Math.max(1, svgRw - sidePx * 2)}
                height={Math.max(1, svgRh - frontPx)}
                fill="url(#plotSaleable)"
                stroke="#34d399"
                strokeWidth="1.1"
                strokeDasharray="4 3"
              />
              {roadPx > 0 && (
                <>
                  <rect x={svgX} y={svgY + svgRh + 3} width={svgRw} height={roadPx} fill="#334155" rx="2" />
                  <text x={svgX + svgRw / 2} y={svgY + svgRh + 3 + roadPx - 3} textAnchor="middle" fill="#cbd5e1" fontSize="8" fontWeight="700">
                    रोड / गली {formatCleanNum(roadWidthFt, 1)} ft
                  </text>
                </>
              )}
              <text x={svgX + svgRw / 2} y={svgY - 4} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="ui-monospace, monospace">
                {formatCleanNum(planW, 1)} ft
              </text>
              <text x={svgX - 5} y={svgY + svgRh / 2} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="ui-monospace, monospace" transform={`rotate(-90 ${svgX - 5} ${svgY + svgRh / 2})`}>
                {formatCleanNum(planH, 1)} ft
              </text>
              {frontPx > 8 && (
                <text x={svgX + svgRw / 2} y={svgY + svgRh - frontPx / 2 + 3} textAnchor="middle" fill="#fbbf24" fontSize="8" fontWeight="700">
                  फ्रंट सेटबैक {formatCleanNum(setbackGaliFt, 1)} ft
                </text>
              )}
              <text x={svgX + sidePx + (svgRw - sidePx * 2) / 2} y={svgY + (svgRh - frontPx) / 2} textAnchor="middle" fill="#d1fae5" fontSize="10" fontWeight="800">
                सेलबल {Math.round(netSqFt).toLocaleString('en-IN')} ft²
              </text>
              <text x={svgX + sidePx + (svgRw - sidePx * 2) / 2} y={svgY + (svgRh - frontPx) / 2 + 13} textAnchor="middle" fill="#a7f3d0" fontSize="8" fontFamily="ui-monospace, monospace">
                {area.sqGaj.toFixed(1)} गज़ · {formatPatwariString(area)}
              </text>
              <g transform={`translate(292 26) rotate(${vastu.deg})`}>
                <circle r="14" fill="#070c14" stroke="#38bdf8" strokeWidth="1" />
                <path d="M0 -11 L4 2 L0 0 L-4 2 Z" fill="#38bdf8" />
                <text x="0" y="-16" textAnchor="middle" fill="#7dd3fc" fontSize="7" fontWeight="800">N</text>
              </g>
            </svg>
          </div>

          <div className="space-y-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">वास्तु मुख दिशा</label>
              <select
                value={plot.vastuDirection ?? 'north_east'}
                onChange={(e) => update({ vastuDirection: e.target.value as VastuDirection })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
              >
                {VASTU_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#070c14] p-2 text-[10px] space-y-1">
              <div className="flex justify-between gap-1">
                <span className="text-slate-400">ग्रॉस</span>
                <span className="font-mono text-slate-200">{grossArea.sqGaj.toFixed(2)} गज़</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-slate-400">फ्रंट कटौती</span>
                <span className="font-mono text-amber-300">-{(frontDeductionSqFt / 9).toFixed(2)} गज़</span>
              </div>
              <div className="flex justify-between gap-1">
                <span className="text-slate-400">साइड कटौती</span>
                <span className="font-mono text-amber-300">-{(sideDeductionSqFt / 9).toFixed(2)} गज़</span>
              </div>
              <div className="flex justify-between gap-1 pt-1 border-t border-slate-800">
                <span className="text-emerald-300 font-bold">सेलबल</span>
                <span className="font-mono font-bold text-emerald-300">{area.sqGaj.toFixed(2)} गज़</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Valuation & Stamp Duty / Registry */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800">
          <h3 className="text-xs font-bold text-amber-400">कीमत व रजिस्ट्री खर्च (हरियाणा दरें)</h3>
          <button
            type="button"
            onClick={() => update({ isUrban: !plot.isUrban })}
            className="text-xs font-semibold text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
          >
            {plot.isUrban ? 'शहरी क्षेत्र (बदलें)' : 'ग्रामीण क्षेत्र (बदलें)'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              भाव (₹ प्रति वर्ग गज़)
            </label>
            <NumericInput
              ariaLabel="भाव प्रति वर्ग गज़"
              value={plot.ratePerGaj}
              allowDecimal={false}
              maxDecimals={0}
              min={0}
              max={50000000}
              emitZeroOnEmpty
              onChangeValue={(val) => update({ ratePerGaj: Math.max(0, val) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-amber-500 focus:outline-none"
            />
            <div className="text-[10px] text-slate-500 font-mono mt-1">
              ₹ {ratePerSqFt.toFixed(2)} / ft² · {formatINR(ratePerMarla)} / मरला
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              भाव (₹ प्रति मरला) — दोनों सिंक
            </label>
            <NumericInput
              ariaLabel="भाव प्रति मरला"
              value={Number(ratePerMarla.toFixed(2))}
              allowDecimal={false}
              maxDecimals={0}
              min={0}
              max={50000000}
              emitZeroOnEmpty
              onChangeValue={(val) => update({ ratePerGaj: Math.max(0, (val * 9) / marlaStd) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-amber-200 focus:border-amber-500 focus:outline-none"
            />
            <div className="text-[10px] text-slate-500 font-mono mt-1">
              1 मरला = {marlaStd} ft²
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">खरीदार श्रेणी</label>
            <select
              value={plot.buyerType}
              onChange={(e) =>
                update({ buyerType: e.target.value as PlotState['buyerType'] })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-bold text-slate-100 focus:border-amber-500 focus:outline-none"
            >
              <option value="female">महिला ({plot.isUrban ? '5%' : '3%'})</option>
              <option value="joint">संयुक्त ({plot.isUrban ? '6%' : '4%'})</option>
              <option value="male">पुरुष ({plot.isUrban ? '7%' : '5%'})</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-3 text-[10px]">
          <div className="rounded-lg bg-[#070c14] border border-slate-800 p-2">
            <div className="text-slate-400">ग्रॉस प्लॉट</div>
            <div className="font-mono font-bold text-slate-200 mt-0.5">{grossArea.sqGaj.toFixed(1)} गज़</div>
          </div>
          <div className="rounded-lg bg-[#070c14] border border-amber-900/60 p-2">
            <div className="text-slate-400">रोड/गली + सेटबैक</div>
            <div className="font-mono font-bold text-amber-300 mt-0.5">-{(totalSetbackSqFt / 9).toFixed(1)} गज़</div>
          </div>
          <div className="rounded-lg bg-[#070c14] border border-emerald-900/60 p-2">
            <div className="text-slate-400">बिक्री योग्य (Saleable)</div>
            <div className="font-mono font-bold text-emerald-300 mt-0.5">{area.sqGaj.toFixed(1)} गज़</div>
          </div>
        </div>

        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-800/80">
            <tr>
              <td className="py-1.5 text-slate-400">बिक्री योग्य क्षेत्र (Saleable)</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-semibold text-emerald-300">
                {area.sqGaj.toFixed(2)} गज़ · {formatPatwariString(area)}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-400">सड़क / गली चौड़ाई</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-semibold text-sky-300">
                {roadWidthFt > 0 ? `${roadWidthFt} ft` : '—'} · फ्रंट {formatCleanNum(frontSpanFt, 1)} ft
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-400">प्लॉट की कुल कीमत</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-bold text-slate-100">
                {formatINR(registry.propertyValue)}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-400">स्टाम्प ड्यूटी ({registry.stampPct}%)</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-bold text-amber-400">
                {formatINR(registry.stampDuty)}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-400">रजिस्ट्रेशन शुल्क</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-semibold text-slate-200">
                {formatINR(registry.regFee)}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-200 font-semibold">कुल खर्च (रजिस्ट्री सहित)</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-bold text-emerald-400">
                {formatINR(registry.totalCost)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Boundary Wall & Bricks Estimator */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800">
          <h3 className="text-xs font-bold text-sky-400">चारदीवारी (बाउंड्री वॉल) व ईंट हिसाब</h3>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={plot.showWall3D}
              onChange={(e) => update({ showWall3D: e.target.checked })}
              className="accent-emerald-500 w-4 h-4 rounded"
            />
            <span>3D में दीवार दिखाएं</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              दीवार ऊंचाई (फुट)
            </label>
            <NumericInput
              ariaLabel="दीवार ऊंचाई (फुट)"
              value={plot.wallHeightFt}
              min={2}
              max={14}
              onChangeValue={(val) => update({ wallHeightFt: Math.max(2, Math.min(14, val)) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">दीवार मोटाई</label>
            <select
              value={plot.wallThicknessIn}
              onChange={(e) =>
                update({ wallThicknessIn: Number(e.target.value) === 9 ? 9 : 4.5 })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              <option value={9}>9 इंच (पक्की बाहरी दीवार)</option>
              <option value={4.5}>4.5 इंच (आधी ईंट दीवार)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-xs">
          <div>
            <div className="text-slate-400">कुल ईंटें</div>
            <div className="font-mono tabular-nums font-bold text-slate-100 mt-0.5">
              {wall.totalBricks.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div className="text-slate-400">सीमेंट कट्टे</div>
            <div className="font-mono tabular-nums font-bold text-slate-100 mt-0.5">
              {wall.cementBags} बैग
            </div>
          </div>
          <div>
            <div className="text-slate-400">रेत</div>
            <div className="font-mono tabular-nums font-bold text-slate-100 mt-0.5">
              {wall.sandCft} cft
            </div>
          </div>
          <div>
            <div className="text-slate-400">अनुमानित खर्च</div>
            <div className="font-mono tabular-nums font-bold text-emerald-400 mt-0.5">
              {formatINR(wall.estimatedCost)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
