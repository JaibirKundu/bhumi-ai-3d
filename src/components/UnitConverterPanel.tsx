import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Calculator,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Ruler,
  Square,
} from 'lucide-react';
import type { MarlaStandard } from '../types/bhumi';
import { INDIA_STATE_STANDARDS, type IndiaStateId } from '../utils/indiaStandards';
import {
  computeLandArithmetic,
  SQFT_PER_BISWA,
  SQFT_PER_KACHCHA_BIGHA,
  SQFT_PER_PUCCA_BIGHA,
  type LandRecordKMS,
} from '../utils/patwariMathEngine';
import { MultiUnitStrip } from './MultiUnitStrip';

interface UnitConverterPanelProps {
  marlaStd: MarlaStandard;
  stateId: IndiaStateId;
  areaSqFt: number;
  lengthFt: number;
  onAreaChange: (sqFt: number) => void;
  onLengthChange: (ft: number) => void;
}

type AreaUnitKey =
  | 'sqCm'
  | 'sqInch'
  | 'sqFt'
  | 'sqGaj'
  | 'sarsahi'
  | 'marla'
  | 'kanal'
  | 'biswa'
  | 'kachchaBigha'
  | 'puccaBigha'
  | 'killa'
  | 'hectare';

type LengthUnitKey = 'cm' | 'inch' | 'ft' | 'gaj' | 'karam' | 'meter';

function formatCleanNumber(val: number): string {
  if (!Number.isFinite(val) || val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1000000) return Number(val.toFixed(2)).toString();
  if (abs >= 100) return Number(val.toFixed(4)).toString();
  if (abs >= 1) return Number(val.toFixed(6)).toString();
  if (abs >= 0.0001) return Number(val.toFixed(6)).toString();
  return val.toExponential(4);
}

export function UnitConverterPanel({
  marlaStd,
  stateId,
  areaSqFt,
  lengthFt,
  onAreaChange,
  onLengthChange,
}: UnitConverterPanelProps) {
  // Active input tracking so decimal typing (e.g. "1.", "0.0") is never overwritten mid-keystroke
  const [activeAreaKey, setActiveAreaKey] = useState<string | null>(null);
  const [rawAreaInput, setRawAreaInput] = useState<string>('');

  const [activeLengthKey, setActiveLengthKey] = useState<LengthUnitKey | null>(null);
  const [rawLengthInput, setRawLengthInput] = useState<string>('');

  // Kanal-Marla-Sarsahi Land Arithmetic Calculator (Default example from Patwari standard)
  const [arithOp, setArithOp] = useState<'add' | 'subtract'>('add');
  const [recA, setRecA] = useState<LandRecordKMS>({ killa: 0, kanal: 3, marla: 14, sarsahi: 6 });
  const [recB, setRecB] = useState<LandRecordKMS>({ killa: 0, kanal: 2, marla: 8, sarsahi: 5 });

  const activeState = INDIA_STATE_STANDARDS[stateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;

  // Dynamic conversion factors respecting Village (272.25) vs Urban/HSVP (225)
  const sarsahiSqFt = marlaStd / 9; // 30.25 ft² (Village) or 25 ft² (Urban/HSVP)
  const marlaSqFt = marlaStd; // 272.25 ft² or 225 ft²
  const kanalSqFt = marlaStd * 20; // 5445 ft² or 4500 ft²
  const karamFt = marlaStd === 272.25 ? 5.5 : 5.0; // sqrt(30.25)=5.5 ft vs sqrt(25)=5.0 ft

  const arithResult = computeLandArithmetic(recA, recB, arithOp, marlaStd);

  const areaUnits: Array<{
    key: AreaUnitKey;
    labelHi: string;
    labelEn: string;
    sqFtPerUnit: number;
    hint: string;
  }> = [
    {
      key: 'sqCm',
      labelHi: 'वर्ग सेमी',
      labelEn: 'Sq. cm',
      sqFtPerUnit: 1 / 929.0304,
      hint: '1 ft² = 929.03 cm²',
    },
    {
      key: 'sqInch',
      labelHi: 'वर्ग इंच',
      labelEn: 'Sq. Inch',
      sqFtPerUnit: 1 / 144,
      hint: '1 ft² = 144 in²',
    },
    {
      key: 'sqFt',
      labelHi: 'वर्ग फुट',
      labelEn: 'Sq. Feet',
      sqFtPerUnit: 1,
      hint: 'मानक आधार इकाई',
    },
    {
      key: 'sqGaj',
      labelHi: 'वर्ग गज़',
      labelEn: 'Sq. Gaj / Yard',
      sqFtPerUnit: 9,
      hint: '1 गज़ = 9 ft²',
    },
    {
      key: 'sarsahi',
      labelHi: 'सरसाही (वर्ग करम)',
      labelEn: 'Sq. Karam / Sarsahi',
      sqFtPerUnit: sarsahiSqFt,
      hint: `1 सरसाही = ${sarsahiSqFt} ft²`,
    },
    {
      key: 'marla',
      labelHi: 'मरला',
      labelEn: 'Marla',
      sqFtPerUnit: marlaSqFt,
      hint: `1 मरला = ${marlaSqFt} ft²`,
    },
    {
      key: 'kanal',
      labelHi: 'कनाल',
      labelEn: 'Kanal',
      sqFtPerUnit: kanalSqFt,
      hint: `20 मरले = ${kanalSqFt.toLocaleString('en-IN')} ft²`,
    },
    {
      key: 'biswa',
      labelHi: 'बिस्वा',
      labelEn: 'Biswa',
      sqFtPerUnit: SQFT_PER_BISWA,
      hint: '1 बिस्वा = 151.25 गज़ (1,361.25 ft²)',
    },
    {
      key: 'kachchaBigha',
      labelHi: 'कच्चा बीघा',
      labelEn: 'Kachha Bigha',
      sqFtPerUnit: SQFT_PER_KACHCHA_BIGHA,
      hint: '1 कच्चा बीघा = 1,008.33 गज़ (9,075 ft²)',
    },
    {
      key: 'puccaBigha',
      labelHi: 'पक्का बीघा',
      labelEn: 'Pucca Bigha',
      sqFtPerUnit: SQFT_PER_PUCCA_BIGHA,
      hint: '1 पक्का बीघा = 3,025 गज़ (27,225 ft²)',
    },
    {
      key: 'killa',
      labelHi: 'किल्ला / एकड़',
      labelEn: 'Killa / Acre',
      sqFtPerUnit: 43560,
      hint: '1 एकड़ = 43,560 ft² (4,840 गज़)',
    },
    {
      key: 'hectare',
      labelHi: 'हेक्टेयर',
      labelEn: 'Hectare',
      sqFtPerUnit: 107639.104167,
      hint: '1 हेक्टेयर = 2.471 एकड़',
    },
  ];

  const lengthUnits: Array<{
    key: LengthUnitKey;
    labelHi: string;
    labelEn: string;
    ftPerUnit: number;
    hint: string;
  }> = [
    {
      key: 'cm',
      labelHi: 'सेंटीमीटर',
      labelEn: 'cm',
      ftPerUnit: 1 / 30.48,
      hint: '1 फुट = 30.48 cm',
    },
    {
      key: 'inch',
      labelHi: 'इंच',
      labelEn: 'Inch',
      ftPerUnit: 1 / 12,
      hint: '1 फुट = 12 इंच',
    },
    {
      key: 'ft',
      labelHi: 'फुट',
      labelEn: 'Foot',
      ftPerUnit: 1,
      hint: 'मानक आधार इकाई',
    },
    {
      key: 'gaj',
      labelHi: 'गज़ (यार्ड)',
      labelEn: 'Gaj / Yard',
      ftPerUnit: 3,
      hint: '1 गज़ = 3 फुट',
    },
    {
      key: 'karam',
      labelHi: 'करम',
      labelEn: `Karam (${karamFt} ft)`,
      ftPerUnit: karamFt,
      hint:
        marlaStd === 272.25
          ? 'पटवारी: 1 करम = 5.5 फुट (66")'
          : 'शहरी/HSVP: 1 करम = 5.0 फुट (60")',
    },
    {
      key: 'meter',
      labelHi: 'मीटर',
      labelEn: 'Meter',
      ftPerUnit: 3.280839895,
      hint: '1 मीटर = 3.2808 फुट',
    },
  ];

  // Clear raw override when standard or state switches so recalculated values display immediately
  useEffect(() => {
    setActiveAreaKey(null);
    setActiveLengthKey(null);
  }, [marlaStd, stateId]);

  const handleAreaInput = (key: string, raw: string, sqFtPerUnit: number) => {
    setActiveAreaKey(key);
    setRawAreaInput(raw);
    const parsed = parseFloat(raw);
    if (raw.trim() === '' || Number.isNaN(parsed) || !Number.isFinite(parsed)) {
      onAreaChange(0);
      return;
    }
    onAreaChange(Math.max(0, parsed) * sqFtPerUnit);
  };

  const handleLengthInput = (key: LengthUnitKey, raw: string, ftPerUnit: number) => {
    setActiveLengthKey(key);
    setRawLengthInput(raw);
    const parsed = parseFloat(raw);
    if (raw.trim() === '' || Number.isNaN(parsed)) {
      onLengthChange(0);
      return;
    }
    onLengthChange(Math.max(0, parsed) * ftPerUnit);
  };

  const setQuickArea = (key: AreaUnitKey, qty: number) => {
    const unit = areaUnits.find((u) => u.key === key);
    if (!unit) return;
    setActiveAreaKey(null);
    onAreaChange(qty * unit.sqFtPerUnit);
  };

  const setQuickLength = (key: LengthUnitKey, qty: number) => {
    const unit = lengthUnits.find((u) => u.key === key);
    if (!unit) return;
    setActiveLengthKey(null);
    onLengthChange(qty * unit.ftPerUnit);
  };

  const updateRecA = (field: keyof LandRecordKMS, raw: string) => {
    const num = Math.max(0, Number(raw) || 0);
    setRecA((prev) => ({ ...prev, [field]: num }));
  };

  const updateRecB = (field: keyof LandRecordKMS, raw: string) => {
    const num = Math.max(0, Number(raw) || 0);
    setRecB((prev) => ({ ...prev, [field]: num }));
  };

  return (
    <div className="space-y-5 w-full max-w-full overflow-hidden">
      {/* SECTION 1: BI-DIRECTIONAL AREA CONVERTER (ALL 12 UNITS + STATE UNITS) */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-5 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Square className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-100">
                क्षेत्रफल कन्वर्टर (All 12 Area Units)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                किसी भी एक बॉक्स में संख्या लिखें — बाकी सभी इकाइयां 0ms में बदल जाएंगी · सक्रिय मानक:{' '}
                <span className="text-emerald-400 font-semibold">
                  {marlaStd === 272.25 ? 'गांव / पटवारी (272.25 ft²)' : 'शहरी / HSVP (225 ft²)'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setQuickArea('marla', 1)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              1 मरला
            </button>
            <button
              type="button"
              onClick={() => setQuickArea('kanal', 1)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              1 कनाल
            </button>
            <button
              type="button"
              onClick={() => setQuickArea('puccaBigha', 1)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              1 पक्का बीघा
            </button>
            <button
              type="button"
              onClick={() => setQuickArea('killa', 1)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              1 किल्ला
            </button>
            <button
              type="button"
              onClick={() => setQuickArea('sqGaj', 100)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              100 गज़
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveAreaKey(null);
                onAreaChange(0);
              }}
              title="साफ़ करें"
              className="p-1.5 rounded-md bg-[#070c14] border border-slate-700 hover:border-slate-500 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {areaUnits.map((unit) => {
            const isEditing = activeAreaKey === unit.key;
            const computedVal = areaSqFt / unit.sqFtPerUnit;
            const displayValue = isEditing ? rawAreaInput : formatCleanNumber(computedVal);

            return (
              <div
                key={unit.key}
                className={`rounded-lg p-3 border transition-colors min-w-0 ${
                  isEditing
                    ? 'bg-[#070c14] border-emerald-500'
                    : 'bg-[#070c14]/75 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <label
                    htmlFor={`area-${unit.key}`}
                    className="text-xs font-bold text-slate-200 truncate"
                  >
                    {unit.labelHi}
                  </label>
                  <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                    {unit.labelEn}
                  </span>
                </div>
                <input
                  id={`area-${unit.key}`}
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  value={displayValue}
                  onFocus={() => {
                    setActiveAreaKey(unit.key);
                    setRawAreaInput(displayValue);
                  }}
                  onBlur={() => setActiveAreaKey(null)}
                  onChange={(e) => handleAreaInput(unit.key, e.target.value, unit.sqFtPerUnit)}
                  className="w-full px-3 py-2 rounded-md bg-[#0f1724] border border-slate-700/90 text-sm sm:text-base font-mono tabular-nums font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                />
                <div className="text-[11px] text-slate-500 font-mono mt-1.5 truncate">
                  {unit.hint}
                </div>
              </div>
            );
          })}
        </div>

        {/* ALL-INDIA ACTIVE STATE REGIONAL UNITS (Live Bi-Directional Sync) */}
        <div className="mt-4 pt-4 border-t border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>सक्रिय राज्य मानक इकाइयाँ: {activeState.shortLabelHi}</span>
            </div>
            <span className="text-[11px] text-slate-400 font-mono">
              {activeState.primarySummaryHi}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {activeState.units.map((u) => {
              const unitKey = `state-${activeState.id}-${u.id}`;
              const isEditing = activeAreaKey === unitKey;
              const computedVal = areaSqFt / u.sqFt;
              const displayValue = isEditing ? rawAreaInput : formatCleanNumber(computedVal);
              return (
                <div
                  key={unitKey}
                  className={`rounded-lg p-2.5 border transition-colors min-w-0 ${
                    isEditing
                      ? 'bg-[#070c14] border-amber-400'
                      : 'bg-[#070c14]/75 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-1.5 mb-1">
                    <label
                      htmlFor={unitKey}
                      className="text-xs font-bold text-amber-300 truncate"
                    >
                      {u.nameHi}
                    </label>
                    <span className="text-[10px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                      {u.nameEn}
                    </span>
                  </div>
                  <input
                    id={unitKey}
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min={0}
                    value={displayValue}
                    onFocus={() => {
                      setActiveAreaKey(unitKey);
                      setRawAreaInput(displayValue);
                    }}
                    onBlur={() => setActiveAreaKey(null)}
                    onChange={(e) => handleAreaInput(unitKey, e.target.value, u.sqFt)}
                    className="w-full px-2.5 py-1.5 rounded-md bg-[#0f1724] border border-slate-700/90 text-sm font-mono tabular-nums font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
                  />
                  <div className="text-[10px] text-slate-500 font-mono mt-1 truncate">
                    {u.noteHi}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SECTION 2: KANAL-MARLA-SARSAHI LAND ARITHMETIC (ADD / SUBTRACT WITH STRICT ROLLOVER) */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-5 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Calculator className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-100">
                जमीन जोड़-घटाव कैलकुलेटर (Kanal-Marla-Sarsahi Add / Subtract)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                9 सरसाही = 1 मरला · 20 मरला = 1 कनाल · 8 कनाल = 1 किल्ला (स्वतः कैरी-ओवर, शून्य त्रुटि)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="inline-flex p-0.5 rounded-lg bg-[#070c14] border border-slate-700">
              <button
                type="button"
                onClick={() => setArithOp('add')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  arithOp === 'add'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>जोड़ें (+)</span>
              </button>
              <button
                type="button"
                onClick={() => setArithOp('subtract')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                  arithOp === 'subtract'
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Minus className="w-3.5 h-3.5" />
                <span>घटाएं (−)</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setArithOp('add');
                setRecA({ killa: 0, kanal: 3, marla: 14, sarsahi: 6 });
                setRecB({ killa: 0, kanal: 2, marla: 8, sarsahi: 5 });
              }}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 cursor-pointer"
            >
              उदाहरण भरें
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {/* Record A */}
          <div className="bg-[#070c14] border border-slate-800 rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-emerald-300">पहला रकबा (Record A)</div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { key: 'killa', label: 'किल्ला' },
                  { key: 'kanal', label: 'कनाल' },
                  { key: 'marla', label: 'मरला' },
                  { key: 'sarsahi', label: 'सरसाही' },
                ] as Array<{ key: keyof LandRecordKMS; label: string }>
              ).map((f) => (
                <div key={f.key} className="min-w-0">
                  <label className="block text-[10px] text-slate-400 mb-1">{f.label}</label>
                  <input
                    type="number"
                    min={0}
                    step={f.key === 'sarsahi' ? 'any' : 1}
                    value={recA[f.key]}
                    onChange={(e) => updateRecA(f.key, e.target.value)}
                    className="w-full px-2 py-1.5 rounded-md bg-[#0f1724] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Record B */}
          <div className="bg-[#070c14] border border-slate-800 rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-sky-300">
              दूसरा रकबा (Record B) — {arithOp === 'add' ? 'जोड़ना है (+)' : 'घटाना है (−)'}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(
                [
                  { key: 'killa', label: 'किल्ला' },
                  { key: 'kanal', label: 'कनाल' },
                  { key: 'marla', label: 'मरला' },
                  { key: 'sarsahi', label: 'सरसाही' },
                ] as Array<{ key: keyof LandRecordKMS; label: string }>
              ).map((f) => (
                <div key={f.key} className="min-w-0">
                  <label className="block text-[10px] text-slate-400 mb-1">{f.label}</label>
                  <input
                    type="number"
                    min={0}
                    step={f.key === 'sarsahi' ? 'any' : 1}
                    value={recB[f.key]}
                    onChange={(e) => updateRecB(f.key, e.target.value)}
                    className="w-full px-2 py-1.5 rounded-md bg-[#0f1724] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Arithmetic Live Output Card */}
        <div className="mt-3.5 rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-emerald-300">
              {arithOp === 'add' ? 'कुल जोड़ परिणाम (A + B):' : 'अंतर परिणाम (A − B):'}
              {arithResult.isNegative && (
                <span className="ml-2 text-amber-300">(ऋणात्मक अंतर / B बड़ा है)</span>
              )}
            </div>
            <div className="text-base sm:text-lg font-extrabold text-white mt-0.5 break-words">
              {arithResult.isNegative ? '− ' : ''}
              {arithResult.kanalMarlaSarsahiOnly}
              {arithResult.breakdown.killaPart > 0 && (
                <span className="text-xs sm:text-sm font-bold text-emerald-300 ml-2">
                  ({arithResult.patwariLabel})
                </span>
              )}
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-300 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
              <span>{(arithResult.absSqFt / 9).toFixed(2)} वर्ग गज़</span>
              <span>· {Math.round(arithResult.absSqFt).toLocaleString('en-IN')} ft²</span>
              <span>· {arithResult.breakdown.acres.toFixed(4)} एकड़</span>
              <span>· {arithResult.breakdown.puccaBigha.toFixed(3)} पक्का बीघा</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveAreaKey(null);
              onAreaChange(arithResult.absSqFt);
            }}
            className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ऊपर कन्वर्टर में भेजें
          </button>
        </div>
      </div>

      {/* SECTION 3: BI-DIRECTIONAL LENGTH CONVERTER (ALL 6 UNITS + TAPE READOUT) */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-5 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Ruler className="w-4 h-4 text-sky-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-100">
                लंबाई कन्वर्टर (Length Converter)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                सेमी, इंच, फुट, गज़, करम ({karamFt} ft) और मीटर — किसी भी बॉक्स में 1 या कोई भी मान
                डालें
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => setQuickLength('karam', 1)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              1 करम
            </button>
            <button
              type="button"
              onClick={() => setQuickLength('gaj', 1)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              1 गज़
            </button>
            <button
              type="button"
              onClick={() => setQuickLength('meter', 1)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              1 मीटर
            </button>
            <button
              type="button"
              onClick={() => setQuickLength('karam', 40)}
              className="px-2.5 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              40 करम (1 किल्ला भुजा)
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveLengthKey(null);
                onLengthChange(0);
              }}
              title="साफ़ करें"
              className="p-1.5 rounded-md bg-[#070c14] border border-slate-700 hover:border-slate-500 text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Live Tape Readout (Feet-Inches + Meters-cm + Karam) */}
        <div className="mb-3.5 bg-[#070c14] border border-slate-800 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-sky-300">फीता / टेप नाप (Exact Rollover):</span>
          <MultiUnitStrip feet={lengthFt} karamFt={karamFt} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {lengthUnits.map((unit) => {
            const isEditing = activeLengthKey === unit.key;
            const computedVal = lengthFt / unit.ftPerUnit;
            const displayValue = isEditing ? rawLengthInput : formatCleanNumber(computedVal);

            return (
              <div
                key={unit.key}
                className={`rounded-lg p-3 border transition-colors min-w-0 ${
                  isEditing
                    ? 'bg-[#070c14] border-sky-400'
                    : 'bg-[#070c14]/75 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-baseline justify-between gap-2 mb-1.5">
                  <label
                    htmlFor={`len-${unit.key}`}
                    className="text-xs font-bold text-slate-200 truncate"
                  >
                    {unit.labelHi}
                  </label>
                  <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap shrink-0">
                    {unit.labelEn}
                  </span>
                </div>
                <input
                  id={`len-${unit.key}`}
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min={0}
                  value={displayValue}
                  onFocus={() => {
                    setActiveLengthKey(unit.key);
                    setRawLengthInput(displayValue);
                  }}
                  onBlur={() => setActiveLengthKey(null)}
                  onChange={(e) => handleLengthInput(unit.key, e.target.value, unit.ftPerUnit)}
                  className="w-full px-3 py-2 rounded-md bg-[#0f1724] border border-slate-700/90 text-sm sm:text-base font-mono tabular-nums font-bold text-sky-300 focus:border-sky-400 focus:outline-none"
                />
                <div className="text-[11px] text-slate-500 font-mono mt-1.5 truncate">
                  {unit.hint}
                </div>
              </div>
            );
          })}
        </div>

        {/* Helpful Reference Strip */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              ऊपर गांव/पटवारी (272.25 ft²) या शहरी/HSVP (225 ft²) बदलते ही सरसाही, मरला, कनाल व करम
              तुरंत अपडेट होते हैं।
            </span>
          </div>
          <span className="font-mono text-slate-300">
            1 कनाल = 20 मरला · 1 मरला = 9 सरसाही
          </span>
        </div>
      </div>
    </div>
  );
}
