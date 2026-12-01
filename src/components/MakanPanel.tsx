import type { HouseQuality, MakanState } from '../types/bhumi';
import { computeMakanEstimate, formatINR } from '../utils/landMath';
import { MultiUnitStrip } from './MultiUnitStrip';

interface MakanPanelProps {
  makan: MakanState;
  onChange: (next: MakanState) => void;
}

export function MakanPanel({ makan, onChange }: MakanPanelProps) {
  const update = (patch: Partial<MakanState>) => onChange({ ...makan, ...patch });

  const est = computeMakanEstimate(
    makan.plotLengthFt,
    makan.plotWidthFt,
    makan.floors,
    makan.coveragePct,
    makan.quality,
  );

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden min-w-0">
      {/* 3D House Configuration */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">3D मकान नक्शा व निर्माण बजट</h2>
          <span className="text-[11px] font-mono text-slate-400">
            {(est.plotSqFt / 9).toFixed(0)} गज़ प्लॉट
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <div className="min-w-0 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400">
              प्लॉट गहराई / लंबाई (फुट)
            </label>
            <input
              type="number"
              min={20}
              max={150}
              value={makan.plotLengthFt || ''}
              onChange={(e) => update({ plotLengthFt: Math.max(15, Number(e.target.value)) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            <MultiUnitStrip feet={makan.plotLengthFt} karamFt={5.5} compact />
          </div>
          <div className="min-w-0 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400">
              प्लॉट फ्रंट / चौड़ाई (फुट)
            </label>
            <input
              type="number"
              min={15}
              max={120}
              value={makan.plotWidthFt || ''}
              onChange={(e) => update({ plotWidthFt: Math.max(12, Number(e.target.value)) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            <MultiUnitStrip feet={makan.plotWidthFt} karamFt={5.5} compact />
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

        {/* Coverage & Setback Sliders */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400 font-semibold">कवर्ड एरिया</span>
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
          <div>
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

      {/* Civil Engineering Material & Cost Table */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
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
