import { useState } from 'react';
import type { HouseQuality, MakanState, MarlaStandard } from '../types/bhumi';
import { formatINR } from '../utils/landMath';
import { computeDetailedMakanEstimate, getKaramFeet } from '../utils/patwariMathEngine';
import { MultiUnitStrip } from './MultiUnitStrip';
import { NumericInput } from './NumericInput';

interface MakanPanelProps {
  makan: MakanState;
  marlaStd?: MarlaStandard;
  onChange: (next: MakanState) => void;
}

const MAKAN_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<MakanState>;
}> = [
  {
    id: 'khet_kamra',
    label: 'खेत कमरा (12×15 ft - 100%)',
    patch: {
      plotLengthFt: 15,
      plotWidthFt: 12,
      floors: 1,
      coveragePct: 100,
      frontSetbackFt: 0,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
    },
  },
  {
    id: 'plot_100gaj',
    label: '100 गज़ (30×30 ft)',
    patch: {
      plotLengthFt: 30,
      plotWidthFt: 30,
      floors: 2,
      coveragePct: 80,
      frontSetbackFt: 5,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
    },
  },
  {
    id: 'plot_150gaj',
    label: '150 गज़ (30×45 ft)',
    patch: {
      plotLengthFt: 45,
      plotWidthFt: 30,
      floors: 2,
      coveragePct: 75,
      frontSetbackFt: 8,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
    },
  },
  {
    id: 'plot_200gaj',
    label: '200 गज़ (30×60 ft)',
    patch: {
      plotLengthFt: 60,
      plotWidthFt: 30,
      floors: 2,
      coveragePct: 75,
      frontSetbackFt: 10,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
    },
  },
];

export function MakanPanel({ makan, marlaStd = 272.25, onChange }: MakanPanelProps) {
  const [presetRev, setPresetRev] = useState(0);
  const update = (patch: Partial<MakanState>) => onChange({ ...makan, ...patch });
  const karamFt = getKaramFeet(marlaStd);

  const rearSetbackFt = makan.rearSetbackFt ?? 0;
  const sideSetbackFt = makan.sideSetbackFt ?? 0;
  const galiDeductionFt = makan.galiDeductionFt ?? 0;

  const est = computeDetailedMakanEstimate(
    makan.plotLengthFt,
    makan.plotWidthFt,
    makan.floors,
    makan.coveragePct,
    makan.quality,
    makan.frontSetbackFt,
    rearSetbackFt,
    sideSetbackFt,
    galiDeductionFt,
  );

  const applyPreset = (patch: Partial<MakanState>) => {
    update(patch);
    setPresetRev((r) => r + 1);
  };

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden min-w-0">
      {/* 3D House Configuration */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">3D मकान नक्शा व निर्माण बजट</h2>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {(est.grossPlotSqFt / 9).toFixed(1)} गज़ प्लॉट · शुद्ध {est.floorAreaSqFt} ft²/मंजिल
          </span>
        </div>

        {/* Quick Makan Presets (including 100% coverage Khet Kamra with frontSetback = 0) */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3 text-xs">
          <span className="text-slate-400 font-semibold">तुरंत चुनें:</span>
          {MAKAN_PRESETS.map((preset) => {
            const isActive =
              makan.plotLengthFt === preset.patch.plotLengthFt &&
              makan.plotWidthFt === preset.patch.plotWidthFt &&
              makan.coveragePct === preset.patch.coveragePct &&
              makan.frontSetbackFt === preset.patch.frontSetbackFt;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.patch)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  isActive
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#070c14] border-slate-700 text-slate-200 hover:border-slate-500'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <div className="min-w-0 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400">
              प्लॉट गहराई / लंबाई (फुट)
            </label>
            <NumericInput
              ariaLabel="प्लॉट गहराई या लंबाई (फुट)"
              value={makan.plotLengthFt}
              min={6}
              max={300}
              syncKey={presetRev}
              onChangeValue={(val) => update({ plotLengthFt: Math.max(6, val) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            <MultiUnitStrip feet={makan.plotLengthFt} karamFt={karamFt} compact />
          </div>
          <div className="min-w-0 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400">
              प्लॉट फ्रंट / चौड़ाई (फुट)
            </label>
            <NumericInput
              ariaLabel="प्लॉट फ्रंट या चौड़ाई (फुट)"
              value={makan.plotWidthFt}
              min={6}
              max={300}
              syncKey={presetRev}
              onChangeValue={(val) => update({ plotWidthFt: Math.max(6, val) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            <MultiUnitStrip feet={makan.plotWidthFt} karamFt={karamFt} compact />
          </div>
        </div>

        {/* Floors Selector */}
        <div className="mb-3">
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            मंजिल की संख्या (3D लाइव अपडेट)
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => update({ floors: f })}
                className={`py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  makan.floors === f
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#070c14] border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {f} मंजिल
              </button>
            ))}
          </div>
        </div>

        {/* Coverage, Setbacks & Gali Deduction */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3 pt-2 border-t border-slate-800/80">
          <div className="min-w-0">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400 font-semibold">अधिकतम कवर्ड एरिया</span>
              <span className="font-mono font-bold text-emerald-400">{makan.coveragePct}%</span>
            </div>
            <input
              type="range"
              min={55}
              max={100}
              step={5}
              value={makan.coveragePct}
              onChange={(e) => update({ coveragePct: Number(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400 font-semibold">फ्रंट आंगन (सेटबैक)</span>
              <span className="font-mono font-bold text-sky-400">{makan.frontSetbackFt} ft</span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={1}
              value={makan.frontSetbackFt}
              onChange={(e) => update({ frontSetbackFt: Number(e.target.value) })}
              className="w-full accent-sky-500 cursor-pointer"
            />
            {makan.frontSetbackFt > 0 && (
              <MultiUnitStrip feet={makan.frontSetbackFt} karamFt={karamFt} compact />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3">
          <div className="min-w-0 space-y-1">
            <label className="block text-[11px] font-semibold text-amber-300">
              गली कटौती (फुट)
            </label>
            <NumericInput
              ariaLabel="गली कटौती (फुट)"
              value={galiDeductionFt}
              min={0}
              max={25}
              emitZeroOnEmpty
              syncKey={presetRev}
              onChangeValue={(val) => update({ galiDeductionFt: Math.max(0, Math.min(25, val)) })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-amber-200 focus:border-amber-400 focus:outline-none"
            />
            {galiDeductionFt > 0 && (
              <MultiUnitStrip feet={galiDeductionFt} karamFt={karamFt} compact />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <label className="block text-[11px] font-semibold text-slate-400">
              पीछे सेटबैक (फुट)
            </label>
            <NumericInput
              ariaLabel="पीछे सेटबैक (फुट)"
              value={rearSetbackFt}
              min={0}
              max={15}
              emitZeroOnEmpty
              syncKey={presetRev}
              onChangeValue={(val) => update({ rearSetbackFt: Math.max(0, Math.min(15, val)) })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
            />
            {rearSetbackFt > 0 && (
              <MultiUnitStrip feet={rearSetbackFt} karamFt={karamFt} compact />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <label className="block text-[11px] font-semibold text-slate-400">
              साइड सेटबैक (फुट)
            </label>
            <NumericInput
              ariaLabel="साइड सेटबैक (फुट)"
              value={sideSetbackFt}
              min={0}
              max={15}
              emitZeroOnEmpty
              syncKey={presetRev}
              onChangeValue={(val) => update({ sideSetbackFt: Math.max(0, Math.min(15, val)) })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
            />
            {sideSetbackFt > 0 && (
              <MultiUnitStrip feet={sideSetbackFt} karamFt={karamFt} compact />
            )}
          </div>
        </div>

        {/* Construction Quality Tier */}
        <div className="mb-3">
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            निर्माण श्रेणी (मटेरियल + लेबर रेट)
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'standard', label: 'साधारण', rate: '₹1,450/ft²' },
                { id: 'medium', label: 'मीडियम', rate: '₹1,850/ft²' },
                { id: 'luxury', label: 'लग्ज़री', rate: '₹2,400/ft²' },
              ] as Array<{ id: HouseQuality; label: string; rate: string }>
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => update({ quality: q.id })}
                className={`p-2 rounded-lg text-center transition-colors cursor-pointer ${
                  makan.quality === q.id
                    ? 'bg-emerald-500/20 border border-emerald-500 text-emerald-300'
                    : 'bg-[#070c14] border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="text-xs font-bold">{q.label}</div>
                <div className="text-[10px] font-mono opacity-80 mt-0.5">{q.rate}</div>
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-2 border-t border-slate-800">
          <input
            type="checkbox"
            checked={makan.hasMumty}
            onChange={(e) => update({ hasMumty: e.target.checked })}
            className="accent-emerald-500 w-4 h-4 rounded"
          />
          <span>छत पर सीढ़ी ममटी व पानी की टंकी शामिल करें</span>
        </label>
      </div>

      {/* Floor-wise Covered Area Breakdown */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-800">
          <h3 className="text-xs font-bold text-emerald-400">
            मंजिल-वार कवर्ड एरिया तालिका (Floor-wise Breakdown)
          </h3>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            खुला / सेटबैक: {est.setbackOpenSqFt.toLocaleString('en-IN')} ft²
            {est.galiDeductionSqFt > 0
              ? ` · गली कटौती: ${Math.round(est.galiDeductionSqFt)} ft²`
              : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[11px] text-slate-400 border-b border-slate-800">
                <th className="py-1.5 text-left font-semibold">मंजिल</th>
                <th className="py-1.5 text-right font-semibold">कवर्ड (ft²)</th>
                <th className="py-1.5 text-right font-semibold">वर्ग गज़</th>
                <th className="py-1.5 text-right font-semibold">लागत</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {est.floorRows.map((row) => (
                <tr key={row.floorIndex}>
                  <td className="py-1.5 text-slate-200 font-medium">{row.labelHi}</td>
                  <td className="py-1.5 text-right font-mono tabular-nums text-slate-100">
                    {row.coveredSqFt.toLocaleString('en-IN')}
                  </td>
                  <td className="py-1.5 text-right font-mono tabular-nums text-sky-300">
                    {row.coveredGaj.toFixed(1)}
                  </td>
                  <td className="py-1.5 text-right font-mono tabular-nums font-bold text-emerald-400">
                    {formatINR(row.estimatedCost)}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#070c14]/70 font-bold">
                <td className="py-2 text-slate-100">कुल ({makan.floors} मंजिल)</td>
                <td className="py-2 text-right font-mono tabular-nums text-white">
                  {est.totalBuiltUpSqFt.toLocaleString('en-IN')} ft²
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-sky-300">
                  {(est.totalBuiltUpSqFt / 9).toFixed(1)} गज़
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-emerald-400">
                  {formatINR(est.totalCost)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Civil Engineering Material & Cost Table */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-800">
          <h3 className="text-xs font-bold text-amber-400">मकान निर्माण सामग्री व बजट विवरण</h3>
          <span className="text-xs font-mono tabular-nums font-bold text-emerald-400">
            {formatINR(est.totalCost)}
          </span>
        </div>

        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-800/80">
            <tr>
              <td className="py-2 text-slate-400">कुल निर्मित क्षेत्र (Built-up Area)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {est.totalBuiltUpSqFt.toLocaleString('en-IN')} ft² ({makan.floors} ×{' '}
                {est.floorAreaSqFt} ft²)
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">सीमेंट (50 kg बैग)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {est.cementBags.toLocaleString('en-IN')} कट्टे
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">सरिया / स्टील (TMT)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {est.steelKg.toLocaleString('en-IN')} kg ({est.steelTons.toFixed(2)} टन)
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">ईंटें (अव्वल लाल ईंट)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {est.bricks.toLocaleString('en-IN')} ईंट
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">रेत (Sand) · बजरी / रोड़ी</td>
              <td className="py-2 text-right font-mono tabular-nums font-semibold text-slate-200">
                {est.sandCft.toLocaleString('en-IN')} · {est.aggregateCft.toLocaleString('en-IN')}{' '}
                cft
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">मटेरियल अनुमान · लेबर व फिनिशिंग</td>
              <td className="py-2 text-right font-mono tabular-nums font-semibold text-amber-300">
                {formatINR(est.materialCost)} · {formatINR(est.laborAndFinishing)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
