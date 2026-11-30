import { useEffect, useState } from 'react';
import { ArrowLeftRight, MapPin, RotateCcw, Ruler, Square } from 'lucide-react';
import type { MarlaStandard } from '../types/bhumi';
import { INDIA_STATE_STANDARDS, type IndiaStateId } from '../utils/indiaStandards';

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

  const activeState = INDIA_STATE_STANDARDS[stateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;

  // Dynamic conversion factors respecting Village (272.25) vs Urban/HSVP (225)
  const sarsahiSqFt = marlaStd / 9; // 30.25 ft² (Village) or 25 ft² (Urban/HSVP)
  const marlaSqFt = marlaStd; // 272.25 ft² or 225 ft²
  const kanalSqFt = marlaStd * 20; // 5445 ft² or 4500 ft²
  const karamFt = marlaStd === 272.25 ? 5.5 : 5.0; // sqrt(30.25)=5.5 ft vs sqrt(25)=5.0 ft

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
      key: 'killa',
      labelHi: 'किल्ला / एकड़',
      labelEn: 'Killa / Acre',
      sqFtPerUnit: 43560,
      hint: '1 एकड़ = 43,560 ft²',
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

  return (
    <div className="space-y-5">
      {/* SECTION 1: BI-DIRECTIONAL AREA CONVERTER (ALL 9 UNITS) */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Square className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-100">
                क्षेत्रफल कन्वर्टर (All Area Units)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                किसी भी एक बॉक्स में संख्या लिखें — बाकी सभी इकाइयां तुरंत बदल जाएंगी · सक्रिय मानक:{' '}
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {areaUnits.map((unit) => {
            const isEditing = activeAreaKey === unit.key;
            const computedVal = areaSqFt / unit.sqFtPerUnit;
            const displayValue = isEditing ? rawAreaInput : formatCleanNumber(computedVal);

            return (
              <div
                key={unit.key}
                className={`rounded-lg p-3 border transition-colors ${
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
                  className={`rounded-lg p-2.5 border transition-colors ${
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

      {/* SECTION 2: BI-DIRECTIONAL LENGTH CONVERTER (ALL 6 UNITS) */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Ruler className="w-4 h-4 text-sky-400 shrink-0" />
            <div>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {lengthUnits.map((unit) => {
            const isEditing = activeLengthKey === unit.key;
            const computedVal = lengthFt / unit.ftPerUnit;
            const displayValue = isEditing ? rawLengthInput : formatCleanNumber(computedVal);

            return (
              <div
                key={unit.key}
                className={`rounded-lg p-3 border transition-colors ${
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
