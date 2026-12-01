import { useState } from 'react';
import type { HouseQuality, MakanState, MarlaStandard } from '../types/bhumi';
import { formatINR } from '../utils/landMath';
import { computeDetailedMakanEstimate, getKaramFeet } from '../utils/patwariMathEngine';
import { MultiUnitStrip } from './MultiUnitStrip';

interface MakanPanelProps {
  makan: MakanState;
  marlaStd?: MarlaStandard;
  onChange: (next: MakanState) => void;
}

const PRESETS = [
  { label: 'खेत कमरा (12×15 ft - 100%)', length: 15, width: 12, coverage: 100 },
  { label: '50 गज़ (15×30 - 85%)', length: 30, width: 15, coverage: 85 },
  { label: '100 गज़ (20×45 - 80%)', length: 45, width: 20, coverage: 80 },
  { label: '150 गज़ (25×54 - 75%)', length: 54, width: 25, coverage: 75 },
  { label: '200 गज़ (30×60 - 75%)', length: 60, width: 30, coverage: 75 },
];
const QUALITY_RATES: Record<HouseQuality, number> = { standard: 1450, medium: 1850, luxury: 2400 };
const TRACTOR_CAPACITY_CFT = 100;
const number = (value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 2 });

export function MakanPanel({ makan, marlaStd = 272.25, onChange }: MakanPanelProps) {
  const update = (patch: Partial<MakanState>) => onChange({ ...makan, ...patch });
  const karamFt = getKaramFeet(marlaStd);
  const [customRate, setCustomRate] = useState<number>(QUALITY_RATES[makan.quality]);
  const [rateDraft, setRateDraft] = useState(String(QUALITY_RATES[makan.quality]));
  const est = computeDetailedMakanEstimate(
    makan.plotLengthFt, makan.plotWidthFt, makan.floors, makan.coveragePct, makan.quality,
    makan.frontSetbackFt, makan.rearSetbackFt ?? 0, makan.sideSetbackFt ?? 0, makan.galiDeductionFt ?? 0,
  );
  const groundSqFt = est.floorAreaSqFt;
  const builtUpSqFt = est.totalBuiltUpSqFt;
  const perimeterFt = 2 * (makan.plotLengthFt + makan.plotWidthFt);
  const foundationBricks = 1500 + 8 * groundSqFt;
  const wallBricks = 16 * groundSqFt * makan.floors;
  const parapetBricks = 5 * perimeterFt;
  const brickCount = Math.ceil(foundationBricks + wallBricks + parapetBricks);
  const cementBags = builtUpSqFt * 0.42;
  const steelKg = builtUpSqFt * 3.5;
  const sandCft = builtUpSqFt * 1.8;
  const aggregateCft = builtUpSqFt * 1.35;
  const sandTractors = Math.ceil(sandCft / TRACTOR_CAPACITY_CFT);
  const aggregateTractors = Math.ceil(aggregateCft / TRACTOR_CAPACITY_CFT);
  const budget = Math.round(builtUpSqFt * customRate);

  const editDimension = (key: 'plotLengthFt' | 'plotWidthFt', raw: string) => {
    if (raw === '') return;
    const value = Number(raw);
    if (Number.isFinite(value) && value > 0) update({ [key]: Math.min(value, 1_000_000) });
  };

  return (
    <div className="space-y-4 w-full max-w-full overflow-x-hidden min-w-0">
      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">3D मकान नक्शा व निर्माण बजट</h2>
          <span className="text-[11px] font-mono text-slate-400">{number(est.grossPlotSqFt / 9)} गज़ · {number(groundSqFt)} ft²/मंजिल</span>
        </div>
        <div className="mb-3">
          <div className="text-xs font-semibold text-slate-400 mb-1.5">त्वरित प्लॉट प्रीसेट</div>
          <div className="flex flex-wrap gap-1.5">
            {PRESETS.map((preset) => (
              <button key={preset.label} type="button" onClick={() => update({ plotLengthFt: preset.length, plotWidthFt: preset.width, coveragePct: preset.coverage })}
                className="px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 hover:border-emerald-500 text-[11px] font-semibold text-slate-200 cursor-pointer">
                {preset.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          {([['plotLengthFt', 'प्लॉट गहराई / लंबाई (फुट)'], ['plotWidthFt', 'प्लॉट फ्रंट / चौड़ाई (फुट)']] as const).map(([key, label]) => (
            <div key={key} className="min-w-0 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-400">{label}</label>
              <input type="number" min="1" max="1000000" step="0.5" value={makan[key] || ''}
                onChange={(e) => editDimension(key, e.target.value)}
                className="w-full min-w-0 px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none" />
              <MultiUnitStrip feet={makan[key]} karamFt={karamFt} compact />
            </div>
          ))}
        </div>
        <label className="block text-xs font-semibold text-slate-400 mb-1.5">मंजिल की संख्या</label>
        <div className="grid grid-cols-4 gap-1.5 mb-3">
          {[1, 2, 3, 4].map((floor) => <button key={floor} type="button" onClick={() => update({ floors: floor })}
            className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${makan.floors === floor ? 'bg-emerald-500 text-slate-950' : 'bg-[#070c14] border border-slate-700 text-slate-300'}`}>{floor} मंजिल</button>)}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3 pt-2 border-t border-slate-800/80">
          <div className="min-w-0"><div className="flex justify-between text-xs mb-1"><span className="text-slate-400 font-semibold">अधिकतम कवर्ड एरिया</span><span className="font-mono font-bold text-emerald-400">{makan.coveragePct}%</span></div>
            <input type="range" min={40} max={100} step={5} value={makan.coveragePct} onChange={(e) => update({ coveragePct: Number(e.target.value) })} className="w-full accent-emerald-500" /></div>
          <div className="min-w-0"><div className="flex justify-between text-xs mb-1"><span className="text-slate-400 font-semibold">फ्रंट आंगन (सेटबैक)</span><span className="font-mono font-bold text-sky-400">{makan.frontSetbackFt} ft</span></div>
            <input type="range" min={0} max={15} step={1} value={makan.frontSetbackFt} onChange={(e) => update({ frontSetbackFt: Number(e.target.value) })} className="w-full accent-sky-500" /></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3">
          {([['galiDeductionFt', 'गली कटौती (फुट)', 25], ['rearSetbackFt', 'पीछे सेटबैक (फुट)', 15], ['sideSetbackFt', 'साइड सेटबैक (फुट)', 15]] as const).map(([key, label, max]) => (
            <label key={key} className="min-w-0 space-y-1 text-[11px] font-semibold text-slate-400">{label}<input type="number" min="0" max={max} step="0.5" value={makan[key] ?? 0}
              onChange={(e) => update({ [key]: Math.max(0, Math.min(max, Number(e.target.value) || 0)) })}
              className="w-full min-w-0 px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-slate-100" /></label>))}
        </div>
        <label className="block text-xs font-semibold text-slate-400 mb-1.5">निर्माण श्रेणी</label>
        <div className="grid grid-cols-3 gap-1.5 mb-3">
          {([{ id: 'standard', label: 'साधारण' }, { id: 'medium', label: 'मीडियम' }, { id: 'luxury', label: 'लग्ज़री' }] as const).map((quality) => (
            <button key={quality.id} type="button" onClick={() => { update({ quality: quality.id }); const r = QUALITY_RATES[quality.id]; setCustomRate(r); setRateDraft(String(r)); }}
              className={`p-2 rounded-lg text-xs font-bold cursor-pointer ${makan.quality === quality.id ? 'bg-emerald-500/20 border border-emerald-500 text-emerald-300' : 'bg-[#070c14] border border-slate-700 text-slate-300'}`}>{quality.label} · ₹{QUALITY_RATES[quality.id].toLocaleString('en-IN')}/ft²</button>))}
        </div>
        <label className="flex flex-wrap items-center gap-2 text-xs text-slate-300 pt-2 border-t border-slate-800">कस्टम बजट दर (₹/ft²)
          <input type="number" min="0" step="50" value={rateDraft} onChange={(e) => { setRateDraft(e.target.value); const n = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(n) && n >= 0) setCustomRate(n); }} className="w-32 max-w-full px-2 py-1 rounded bg-[#070c14] border border-slate-700 text-slate-100" />
        </label>
      </section>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden min-w-0">
        <h3 className="text-xs font-bold text-amber-400 pb-2 mb-2 border-b border-slate-800">भारतीय सिविल अनुमान — सामग्री व बजट</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          <Metric label="ग्राउंड कवर्ड एरिया" value={`${number(groundSqFt)} ft²`} />
          <Metric label="कुल निर्मित क्षेत्र" value={`${number(builtUpSqFt)} ft² (${makan.floors} मंजिल)`} />
          <Metric label="नींव + प्लिंथ ईंट (एक बार)" value={`1,500 + 8 × ${number(groundSqFt)} = ${Math.ceil(foundationBricks).toLocaleString('en-IN')}`} />
          <Metric label="सुपरस्ट्रक्चर दीवार ईंट" value={`16 × ${number(groundSqFt)} × ${makan.floors} = ${Math.ceil(wallBricks).toLocaleString('en-IN')}`} />
          <Metric label="छत पैरापेट ईंट (एक बार)" value={`5 × ${number(perimeterFt)} ft = ${Math.ceil(parapetBricks).toLocaleString('en-IN')}`} />
          <Metric label="कुल अनुमानित ईंटें" value={`${brickCount.toLocaleString('en-IN')} ईंट`} strong />
          <Metric label="सीमेंट (0.42 बैग/ft²)" value={`${number(cementBags)} बैग · खरीद अनुमान ${Math.ceil(cementBags)} बैग`} />
          <Metric label="स्टील (3.5 kg/ft²)" value={`${number(steelKg)} kg (${(steelKg / 1000).toFixed(2)} टन)`} />
          <Metric label="रेत (1.8 CFT/ft²)" value={`${number(sandCft)} CFT · लगभग ${sandTractors} ट्रैक्टर-ट्रॉली (${TRACTOR_CAPACITY_CFT} CFT/ट्रॉली)`} />
          <Metric label="एग्रीगेट (1.35 CFT/ft²)" value={`${number(aggregateCft)} CFT · लगभग ${aggregateTractors} ट्रैक्टर-ट्रॉली (${TRACTOR_CAPACITY_CFT} CFT/ट्रॉली)`} />
          <Metric label={`कुल बजट · ₹${number(customRate)}/ft²`} value={formatINR(budget)} strong />
        </div>
        <p className="mt-3 text-[10px] leading-relaxed text-slate-500">मात्राएं प्रारंभिक अनुमान हैं; दीवार मोटाई, मिट्टी, संरचनात्मक डिजाइन, स्थानीय दर और इंजीनियर की स्वीकृत ड्रॉइंग के अनुसार वास्तविक मात्रा बदल सकती है। ट्रॉली क्षमता संपादन योग्य/स्थानीय रूप से अलग हो सकती है (यहां 100 CFT मान)।</p>
      </section>
    </div>
  );
}

function Metric({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <div className="min-w-0 rounded-lg bg-[#070c14] p-2.5"><div className="text-slate-400">{label}</div><div className={`mt-1 break-words font-mono tabular-nums ${strong ? 'font-extrabold text-emerald-300' : 'font-bold text-slate-100'}`}>{value}</div></div>;
}
