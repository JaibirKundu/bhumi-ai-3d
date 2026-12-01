import { useState } from 'react';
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
  computeAreaBreakdown,
  computeLandArithmetic,
  SQFT_PER_BISWA,
  SQFT_PER_KACHCHA_BIGHA,
  SQFT_PER_PUCCA_BIGHA,
  type LandRecordKMS,
} from '../utils/patwariMathEngine';
import { MultiUnitStrip } from './MultiUnitStrip';
import { NumericInput } from './NumericInput';
import { PatwariMathCard } from './PatwariMathCard';
import { UniversalLand3D } from './UniversalLand3D';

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
  | 'hectare'
  | 'kattha'
  | 'dhur'
  | 'guntha'
  | 'cent'
  | 'ground'
  | 'ankanam'
  | 'kuncham'
  | 'vigha'
  | 'mpBigha'
  | 'biharBigha'
  | 'lessa'
  | 'chatak';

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
  const [areaSyncRev, setAreaSyncRev] = useState(0);
  const [lengthSyncRev, setLengthSyncRev] = useState(0);
  const [arithSyncRev, setArithSyncRev] = useState(0);

  // Kanal-Marla-Sarsahi Land Arithmetic Calculator (Default example from Patwari standard)
  const [arithOp, setArithOp] = useState<'add' | 'subtract'>('add');
  const [recA, setRecA] = useState<LandRecordKMS>({ killa: 0, kanal: 3, marla: 14, sarsahi: 6 });
  const [recB, setRecB] = useState<LandRecordKMS>({ killa: 0, kanal: 2, marla: 8, sarsahi: 5 });

  // Bigha-Biswa arithmetic (Rajasthan / UP / MP / Bihar belt)
  const [bighaA, setBighaA] = useState(1);
  const [biswaA, setBiswaA] = useState(10);
  const [bighaB, setBighaB] = useState(0);
  const [biswaB, setBiswaB] = useState(15);

  const activeState = INDIA_STATE_STANDARDS[stateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;

  // Dynamic conversion factors respecting Village (272.25) vs Urban/HSVP (225)
  const sarsahiSqFt = marlaStd / 9; // 30.25 ft² (Village) or 25 ft² (Urban/HSVP)
  const marlaSqFt = marlaStd; // 272.25 ft² or 225 ft²
  const kanalSqFt = marlaStd * 20; // 5445 ft² or 4500 ft²
  const karamFt = marlaStd === 272.25 ? 5.5 : 5.0; // sqrt(30.25)=5.5 ft vs sqrt(25)=5.0 ft

  const arithResult = computeLandArithmetic(recA, recB, arithOp, marlaStd);

  const bighaTotalA = bighaA * 20 + biswaA;
  const bighaTotalB = bighaB * 20 + biswaB;
  const bighaRaw = arithOp === 'add' ? bighaTotalA + bighaTotalB : bighaTotalA - bighaTotalB;
  const bighaNegative = bighaRaw < 0;
  const bighaAbs = Math.abs(bighaRaw);
  const bighaOut = Math.floor(bighaAbs / 20);
  const biswaOut = bighaAbs % 20;
  const bighaSqFt = bighaAbs * SQFT_PER_BISWA;
  const bighaBreakdown = computeAreaBreakdown(bighaSqFt, marlaStd);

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
    {
      key: 'kattha',
      labelHi: 'कठ्ठा (बिहार)',
      labelEn: 'Kattha (Bihar)',
      sqFtPerUnit: 1361.25,
      hint: '1 कठ्ठा = 20 धुर = 151.25 गज़',
    },
    {
      key: 'dhur',
      labelHi: 'धुर',
      labelEn: 'Dhur',
      sqFtPerUnit: 68.0625,
      hint: '1 धुर = 7.56 गज़ (1/20 कठ्ठा)',
    },
    {
      key: 'guntha',
      labelHi: 'गुंठा (MH/GJ)',
      labelEn: 'Guntha',
      sqFtPerUnit: 1089,
      hint: '1 गुंठा = 121 गज़ = 2.5 डिसमिल',
    },
    {
      key: 'cent',
      labelHi: 'सेंट / डिसमिल',
      labelEn: 'Cent / Decimal',
      sqFtPerUnit: 435.6,
      hint: '1 सेंट = 48.4 गज़ = 1/100 एकड़',
    },
    {
      key: 'ground',
      labelHi: 'ग्राउंड (दक्षिण भारत)',
      labelEn: 'Ground',
      sqFtPerUnit: 2400,
      hint: '1 ग्राउंड = 2,400 ft²',
    },
    {
      key: 'ankanam',
      labelHi: 'अंकनम (AP/TS)',
      labelEn: 'Ankanam',
      sqFtPerUnit: 72,
      hint: '1 अंकनम = 72 ft² (8 गज़)',
    },
    {
      key: 'kuncham',
      labelHi: 'कुंचम (AP/TS)',
      labelEn: 'Kuncham',
      sqFtPerUnit: 4356,
      hint: '1 कुंचम = 10 सेंट = 4,356 ft²',
    },
    {
      key: 'vigha',
      labelHi: 'वीघा (गुजरात)',
      labelEn: 'Vigha (Gujarat)',
      sqFtPerUnit: 17424,
      hint: '1 वीघा = 16 गुंठा = 1,936 गज़',
    },
    {
      key: 'mpBigha',
      labelHi: 'MP बीघा',
      labelEn: 'MP Bigha',
      sqFtPerUnit: 12000,
      hint: '1 MP बीघा = 20 कठ्ठा = 1,333.33 गज़',
    },
    {
      key: 'biharBigha',
      labelHi: 'बिहार बीघा',
      labelEn: 'Bihar Bigha',
      sqFtPerUnit: 27220,
      hint: '1 बिहार बीघा = 20 कठ्ठा = 3,024.44 गज़',
    },
    {
      key: 'lessa',
      labelHi: 'लेस्सा (असम)',
      labelEn: 'Lessa',
      sqFtPerUnit: 144,
      hint: '1 लेस्सा = 144 ft² (16 गज़)',
    },
    {
      key: 'chatak',
      labelHi: 'छटाक (बंगाल)',
      labelEn: 'Chatak',
      sqFtPerUnit: 45,
      hint: '1 छटाक = 5 गज़',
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

  const setQuickArea = (key: AreaUnitKey, qty: number) => {
    const unit = areaUnits.find((u) => u.key === key);
    if (!unit) return;
    onAreaChange(qty * unit.sqFtPerUnit);
    setAreaSyncRev((r) => r + 1);
  };

  const setQuickLength = (key: LengthUnitKey, qty: number) => {
    const unit = lengthUnits.find((u) => u.key === key);
    if (!unit) return;
    onLengthChange(qty * unit.ftPerUnit);
    setLengthSyncRev((r) => r + 1);
  };

  const updateRecA = (field: keyof LandRecordKMS, num: number) => {
    setRecA((prev) => ({ ...prev, [field]: Math.max(0, num) }));
  };

  const updateRecB = (field: keyof LandRecordKMS, num: number) => {
    setRecB((prev) => ({ ...prev, [field]: Math.max(0, num) }));
  };

  const standardSqFtKeys = new Set(areaUnits.map((u) => u.sqFtPerUnit.toFixed(4)));
  const standardNames = new Set(areaUnits.map((u) => u.labelHi));
  const extraStateUnits = activeState.units.filter(
    (u) => !standardSqFtKeys.has(u.sqFt.toFixed(4)) && !standardNames.has(u.nameHi),
  );

  const areaSyncKey = `${marlaStd}-${stateId}-${areaSyncRev}`;
  const lengthSyncKey = `${marlaStd}-${lengthSyncRev}`;

  return (
    <div className="space-y-5 w-full max-w-full overflow-hidden">
      {/* SECTION 1: BI-DIRECTIONAL AREA CONVERTER (ALL-INDIA UNITS + STATE EXTRAS) */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-5 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Square className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-100">
                क्षेत्रफल कन्वर्टर (All-India 24 Area Units)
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
                onAreaChange(0);
                setAreaSyncRev((r) => r + 1);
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
            const computedVal = areaSqFt / unit.sqFtPerUnit;
            return (
              <div
                key={unit.key}
                className="rounded-lg p-3 border transition-colors min-w-0 bg-[#070c14]/75 border-slate-800 hover:border-slate-700 focus-within:border-emerald-500 focus-within:bg-[#070c14]"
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
                <NumericInput
                  id={`area-${unit.key}`}
                  ariaLabel={unit.labelHi}
                  value={computedVal}
                  min={0}
                  max={1_000_000_000}
                  emitZeroOnEmpty
                  formatValue={formatCleanNumber}
                  syncKey={areaSyncKey}
                  onChangeValue={(val) => onAreaChange(Math.max(0, val) * unit.sqFtPerUnit)}
                  className="w-full px-3 py-2 rounded-md bg-[#0f1724] border border-slate-700/90 text-sm sm:text-base font-mono tabular-nums font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                />
                <div className="text-[11px] text-slate-500 font-mono mt-1.5 truncate">
                  {unit.hint}
                </div>
              </div>
            );
          })}
        </div>

        {/* Regional state units only when they add something beyond the standard units above */}
        {extraStateUnits.length > 0 && (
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
              {extraStateUnits.map((u) => {
                const unitKey = `state-${activeState.id}-${u.id}`;
                const computedVal = areaSqFt / u.sqFt;
                return (
                  <div
                    key={unitKey}
                    className="rounded-lg p-2.5 border transition-colors min-w-0 bg-[#070c14]/75 border-slate-800 hover:border-slate-700 focus-within:border-amber-400 focus-within:bg-[#070c14]"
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
                    <NumericInput
                      id={unitKey}
                      ariaLabel={u.nameHi}
                      value={computedVal}
                      min={0}
                      max={1_000_000_000}
                      emitZeroOnEmpty
                      formatValue={formatCleanNumber}
                      syncKey={areaSyncKey}
                      onChangeValue={(val) => onAreaChange(Math.max(0, val) * u.sqFt)}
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
        )}
      </div>

      {/* Live 3D model + Patwari arithmetic for the active area conversion */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
        <UniversalLand3D
          areaSqFt={areaSqFt}
          karamFt={karamFt}
          title="सक्रिय क्षेत्रफल · 3D नाप मॉडल"
        />
        <PatwariMathCard areaSqFt={areaSqFt} karamFt={karamFt} />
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
                setArithSyncRev((r) => r + 1);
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
                  <NumericInput
                    ariaLabel={`पहला रकबा ${f.label}`}
                    value={recA[f.key]}
                    allowDecimal={f.key === 'sarsahi'}
                    maxDecimals={f.key === 'sarsahi' ? 2 : 0}
                    min={0}
                    max={100000}
                    emitZeroOnEmpty
                    syncKey={arithSyncRev}
                    onChangeValue={(num) => updateRecA(f.key, num)}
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
                  <NumericInput
                    ariaLabel={`दूसरा रकबा ${f.label}`}
                    value={recB[f.key]}
                    allowDecimal={f.key === 'sarsahi'}
                    maxDecimals={f.key === 'sarsahi' ? 2 : 0}
                    min={0}
                    max={100000}
                    emitZeroOnEmpty
                    syncKey={arithSyncRev}
                    onChangeValue={(num) => updateRecB(f.key, num)}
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
              onAreaChange(arithResult.absSqFt);
              setAreaSyncRev((r) => r + 1);
            }}
            className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ऊपर कन्वर्टर में भेजें
          </button>
        </div>
      </div>

      {/* BIGHa-BISWA LAND ARITHMETIC (Rajasthan / UP / MP / Bihar) */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-5 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-4 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Calculator className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-100">
                बीघा-बिस्वा जोड़-घटाव कैलकुलेटर (Bigha-Biswa Add / Subtract)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                1 पक्का बीघा = 20 बिस्वा = 27,225 ft² · राजस्थान / यूपी / एमपी / बिहार पटवारी हिसाब
              </p>
            </div>
          </div>

          <div className="inline-flex p-0.5 rounded-lg bg-[#070c14] border border-slate-700">
            <button
              type="button"
              onClick={() => setArithOp('add')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                arithOp === 'add' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              जोड़ें
            </button>
            <button
              type="button"
              onClick={() => setArithOp('subtract')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                arithOp === 'subtract' ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Minus className="w-3.5 h-3.5" />
              घटाएं
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          <div className="bg-[#070c14] border border-slate-800 rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-emerald-300">पहला रकबा (Bigha-Biswa A)</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">बीघा</label>
                <NumericInput
                  ariaLabel="पहला रकबा बीघा"
                  value={bighaA}
                  allowDecimal={false}
                  min={0}
                  max={100000}
                  emitZeroOnEmpty
                  onChangeValue={(val) => setBighaA(Math.max(0, Math.round(val)))}
                  className="w-full px-2 py-1.5 rounded-md bg-[#0f1724] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">बिस्वा</label>
                <NumericInput
                  ariaLabel="पहला रकबा बिस्वा"
                  value={biswaA}
                  allowDecimal={false}
                  min={0}
                  max={100000}
                  emitZeroOnEmpty
                  onChangeValue={(val) => setBiswaA(Math.max(0, Math.round(val)))}
                  className="w-full px-2 py-1.5 rounded-md bg-[#0f1724] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-400 focus:outline-none"
                />
              </div>
            </div>
            <div className="text-[10px] text-slate-500 font-mono">
              = {(bighaTotalA / 20).toFixed(3)} बीघा · {bighaTotalA} बिस्वा · {(bighaTotalA * SQFT_PER_BISWA).toLocaleString('en-IN')} ft²
            </div>
          </div>

          <div className="bg-[#070c14] border border-slate-800 rounded-lg p-3 space-y-2">
            <div className="text-xs font-bold text-sky-300">
              दूसरा रकबा (Bigha-Biswa B) — {arithOp === 'add' ? 'जोड़ना है (+)' : 'घटाना है (−)'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">बीघा</label>
                <NumericInput
                  ariaLabel="दूसरा रकबा बीघा"
                  value={bighaB}
                  allowDecimal={false}
                  min={0}
                  max={100000}
                  emitZeroOnEmpty
                  onChangeValue={(val) => setBighaB(Math.max(0, Math.round(val)))}
                  className="w-full px-2 py-1.5 rounded-md bg-[#0f1724] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">बिस्वा</label>
                <NumericInput
                  ariaLabel="दूसरा रकबा बिस्वा"
                  value={biswaB}
                  allowDecimal={false}
                  min={0}
                  max={100000}
                  emitZeroOnEmpty
                  onChangeValue={(val) => setBiswaB(Math.max(0, Math.round(val)))}
                  className="w-full px-2 py-1.5 rounded-md bg-[#0f1724] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>
            <div className="text-[10px] text-slate-500 font-mono">
              = {(bighaTotalB / 20).toFixed(3)} बीघा · {bighaTotalB} बिस्वा · {(bighaTotalB * SQFT_PER_BISWA).toLocaleString('en-IN')} ft²
            </div>
          </div>
        </div>

        <div className="mt-3.5 rounded-lg border border-emerald-500/40 bg-emerald-950/20 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-emerald-300">
              {arithOp === 'add' ? 'कुल जोड़ परिणाम (A + B):' : 'अंतर परिणाम (A − B):'}
              {bighaNegative && <span className="ml-2 text-amber-300">(ऋणात्मक अंतर / B बड़ा है)</span>}
            </div>
            <div className="text-base sm:text-lg font-extrabold text-white mt-0.5 break-words">
              {bighaNegative ? '− ' : ''}
              {bighaOut} बीघा {formatCleanNumber(biswaOut)} बिस्वा
              <span className="text-xs sm:text-sm font-bold text-emerald-300 ml-2">
                ({bighaBreakdown.killaPart > 0 ? `${bighaBreakdown.killaPart} किल्ला ` : ''}
                {bighaBreakdown.kanalPart} कनाल {formatCleanNumber(bighaBreakdown.marlaPart)} मरला)
              </span>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-300 mt-1 flex flex-wrap gap-x-3 gap-y-0.5">
              <span>{bighaBreakdown.sqGaj.toFixed(2)} वर्ग गज़</span>
              <span>· {Math.round(bighaSqFt).toLocaleString('en-IN')} ft²</span>
              <span>· {bighaBreakdown.acres.toFixed(4)} एकड़</span>
              <span>· {bighaBreakdown.puccaBigha.toFixed(3)} पक्का बीघा</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onAreaChange(bighaSqFt);
              setAreaSyncRev((r) => r + 1);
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
                onLengthChange(0);
                setLengthSyncRev((r) => r + 1);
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
            const computedVal = lengthFt / unit.ftPerUnit;
            return (
              <div
                key={unit.key}
                className="rounded-lg p-3 border transition-colors min-w-0 bg-[#070c14]/75 border-slate-800 hover:border-slate-700 focus-within:border-sky-400 focus-within:bg-[#070c14]"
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
                <NumericInput
                  id={`len-${unit.key}`}
                  ariaLabel={unit.labelHi}
                  value={computedVal}
                  min={0}
                  max={10_000_000}
                  emitZeroOnEmpty
                  formatValue={formatCleanNumber}
                  syncKey={lengthSyncKey}
                  onChangeValue={(val) => onLengthChange(Math.max(0, val) * unit.ftPerUnit)}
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
