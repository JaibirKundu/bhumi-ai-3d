import { useEffect, useState } from 'react';
import type { MarlaStandard } from '../types/bhumi';
import { getKaramFeet } from '../utils/batwaraMath';

interface MurabbaLockedPresetsProps {
  lengthFt: number;
  widthFt: number;
  marlaStd: MarlaStandard;
  onChange: (lengthFt: number, widthFt: number) => void;
}

const PRESETS = [
  { label: '1 किल्ला / 8 कनाल / 160 मरले', lengthKaram: 40, widthKaram: 36 },
  { label: '7 कनाल / 140 मरले', lengthKaram: 35, widthKaram: 36 },
  { label: '3/4 किल्ला / 6 कनाल / 120 मरले', lengthKaram: 30, widthKaram: 36 },
  { label: '5 कनाल / 100 मरले', lengthKaram: 25, widthKaram: 36 },
  { label: 'आधा किल्ला / 4 कनाल / 80 मरले', lengthKaram: 20, widthKaram: 36 },
  { label: '3 कनाल / 60 मरले', lengthKaram: 15, widthKaram: 36 },
  { label: '1/4 किल्ला / 2 कनाल / 40 मरले', lengthKaram: 10, widthKaram: 36 },
  { label: '1 कनाल / 20 मरले', lengthKaram: 10, widthKaram: 18 },
] as const;

type Side = { karam: number; feet: number; gaj: number; inch: number; cm: number };

function getSide(feet: number, karamFt: number): Side {
  return {
    karam: feet / karamFt,
    feet,
    gaj: feet / 3,
    inch: feet * 12,
    cm: feet * 30.48,
  };
}

function fmt(value: number): string {
  return Number.isFinite(value)
    ? Number(value.toFixed(2)).toLocaleString('en-IN', { maximumFractionDigits: 2 })
    : '0';
}

export function MurabbaLockedPresets({
  lengthFt,
  widthFt,
  marlaStd,
  onChange,
}: MurabbaLockedPresetsProps) {
  const [locked, setLocked] = useState(true);
  const [lengthDraft, setLengthDraft] = useState(String(lengthFt));
  const [widthDraft, setWidthDraft] = useState(String(widthFt));
  const karamFt = getKaramFeet(marlaStd);
  const eastWest = getSide(lengthFt, karamFt);
  const northSouth = getSide(widthFt, karamFt);

  useEffect(() => {
    setLengthDraft(String(lengthFt));
    setWidthDraft(String(widthFt));
  }, [lengthFt, widthFt]);

  const applyCustom = (side: 'length' | 'width', text: string) => {
    if (side === 'length') setLengthDraft(text);
    else setWidthDraft(text);
    if (!text.trim()) return;

    const value = Number(text);
    if (!Number.isFinite(value) || value <= 0) return;
    const feet = value * 3.280839895;
    onChange(side === 'length' ? feet : lengthFt, side === 'width' ? feet : widthFt);
  };

  return (
    <section className="space-y-3 rounded-xl border border-emerald-500/30 bg-[#0f1724] p-3.5 sm:p-4">
      <div>
        <h3 className="text-sm font-extrabold text-emerald-300">मुरब्बाबंदी दिशा व लाइव नाप</h3>
        <p className="text-[11px] text-slate-400">1 करम = {fmt(karamFt)} फुट · सभी मान सक्रिय मरला मानक से</p>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <DirectionReadout title="पूर्व ↔ पश्चिम" side={eastWest} />
        <DirectionReadout title="उत्तर ↔ दक्षिण" side={northSouth} />
      </div>

      <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-[#070c14] p-1">
        <button
          type="button"
          aria-pressed={locked}
          onClick={() => setLocked(true)}
          className={`rounded-md px-2 py-2 text-xs font-bold transition-colors ${locked ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          🔒 मानक पैमाइश (लॉक)
        </button>
        <button
          type="button"
          aria-pressed={!locked}
          onClick={() => setLocked(false)}
          className={`rounded-md px-2 py-2 text-xs font-bold transition-colors ${!locked ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
        >
          ✏️ कस्टम नाप (अपनी मर्जी से)
        </button>
      </div>

      {locked ? (
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {PRESETS.map((preset) => {
            const presetLengthFt = preset.lengthKaram * karamFt;
            const presetWidthFt = preset.widthKaram * karamFt;
            const active = Math.abs(lengthFt - presetLengthFt) < 0.02 && Math.abs(widthFt - presetWidthFt) < 0.02;
            const ew = getSide(presetLengthFt, karamFt);
            const ns = getSide(presetWidthFt, karamFt);
            return (
              <button
                key={preset.label}
                type="button"
                aria-pressed={active}
                onClick={() => onChange(presetLengthFt, presetWidthFt)}
                className={`rounded-lg border p-2 text-left transition-colors ${active ? 'border-emerald-400 bg-emerald-950/50' : 'border-slate-800 bg-[#070c14] hover:border-slate-600'}`}
              >
                <span className="block text-[11px] font-bold text-slate-100">{preset.label}</span>
                <span className="mt-1 block text-[10px] leading-relaxed text-slate-400">
                  पू.↔प.: {preset.lengthKaram} करम · {fmt(ew.gaj)} गज़ · {fmt(ew.feet)} ft · {fmt(ew.inch)} in · {fmt(ew.cm)} cm
                  <br />उ.↔द.: {preset.widthKaram} करम · {fmt(ns.gaj)} गज़ · {fmt(ns.feet)} ft · {fmt(ns.inch)} in · {fmt(ns.cm)} cm
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            <span>पूर्व ↔ पश्चिम (मीटर)</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={lengthDraft}
              onChange={(event) => applyCustom('length', event.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070c14] px-3 py-2 font-mono text-sm text-white focus:border-sky-400 focus:outline-none"
            />
            <span className="block text-[10px] font-normal text-slate-500">Backspace से खाली करें; मान वैध होने पर खेत के आयाम अपडेट होंगे।</span>
          </label>
          <label className="space-y-1 text-xs font-semibold text-slate-300">
            <span>उत्तर ↔ दक्षिण (मीटर)</span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={widthDraft}
              onChange={(event) => applyCustom('width', event.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070c14] px-3 py-2 font-mono text-sm text-white focus:border-sky-400 focus:outline-none"
            />
            <span className="block text-[10px] font-normal text-slate-500">Backspace से खाली करें; मान वैध होने पर खेत के आयाम अपडेट होंगे।</span>
          </label>
        </div>
      )}
    </section>
  );
}

function DirectionReadout({ title, side }: { title: string; side: Side }) {
  const values = [
    ['करम', side.karam],
    ['फुट', side.feet],
    ['गज़', side.gaj],
    ['इंच', side.inch],
    ['सेमी (cm)', side.cm],
  ] as const;

  return (
    <div className="rounded-lg border border-slate-800 bg-[#070c14] p-2.5">
      <h4 className="mb-1.5 text-xs font-bold text-sky-300">{title}</h4>
      <dl className="grid grid-cols-5 gap-1">
        {values.map(([label, value]) => (
          <div key={label} className="min-w-0 text-center">
            <dt className="truncate text-[9px] text-slate-500">{label}</dt>
            <dd className="truncate font-mono text-[10px] font-bold text-slate-100">{fmt(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
