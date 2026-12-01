import { useState } from 'react';
import type {
  BatwaraCutDirection,
  BatwaraKhalPosition,
  BatwaraLayoutMode,
  BatwaraSplitMode,
  BatwaraUnit,
  ChaturbhujState,
  KhetAction,
  KhetState,
  MarlaStandard,
} from '../types/bhumi';
import {
  buildDefaultMultiCorner,
  computeAreaBreakdown,
  computePlotCutting,
  formatPatwariString,
  solveMultiCorner,
} from '../utils/landMath';
import {
  BATWARA_LAND_PRESETS,
  batwaraUnitLabelHi,
  buildPatwariParchiText,
  batwaraUnitToFt,
  computeBatwaraPlan,
  ensureBrotherNamesLength,
  ensureCustomKMLength,
  ensureRatiosLength,
  formatCleanNum,
  ftToBatwaraUnit,
  getKaramFeet,
} from '../utils/batwaraMath';
import { BatwaraMap2D } from './BatwaraMap2D';
import { ChaturbhujMap2D } from './ChaturbhujMap2D';
import { MultiUnitStrip } from './MultiUnitStrip';
import { NumericInput } from './NumericInput';
import { DEFAULT_CHATURBHUJ, solveChaturbhuj } from '../utils/patwariMathEngine';
import { MurabbaLockedPresets } from './MurabbaLockedPresets';
import {
  AlertTriangle,
  Calculator,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MapPin,
  RotateCcw,
  Scale,
  Share2,
  SplitSquareHorizontal,
  Users,
} from 'lucide-react';

interface KhetPanelProps {
  khet: KhetState;
  marlaStd: MarlaStandard;
  compassRotationDeg?: number;
  onChange: (next: KhetState) => void;
}

const CORNER_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

interface CleanNumInputProps {
  value: number;
  onChangeValue: (num: number) => void;
  allowDecimal?: boolean;
  maxDecimals?: number;
  min?: number;
  max?: number;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  syncKey?: string | number;
}

/**
 * Leading-zero-free reactive numeric input backed by shared NumericInput
 * so Backspace clears completely to "" and never snaps back to 0, 5, 6, or 30.
 */
function CleanNumInput({
  value,
  onChangeValue,
  allowDecimal = true,
  maxDecimals = 2,
  min = 0,
  max = 100_000,
  placeholder,
  className,
  ariaLabel,
  syncKey,
}: CleanNumInputProps) {
  return (
    <NumericInput
      value={value}
      onChangeValue={onChangeValue}
      allowDecimal={allowDecimal}
      maxDecimals={maxDecimals}
      min={min}
      max={max}
      placeholder={placeholder}
      className={className}
      ariaLabel={ariaLabel}
      emitZeroOnEmpty={min === 0}
      syncKey={syncKey}
    />
  );
}

const UNIT_OPTIONS: Array<{ id: BatwaraUnit; label: string; fullLabel: string }> = [
  { id: 'ft', label: 'फुट', fullLabel: 'फुट (ft)' },
  { id: 'karam', label: 'करम', fullLabel: 'करम (Karam)' },
  { id: 'gaj', label: 'गज़', fullLabel: 'गज़ (Yd)' },
];

const ROAD_UNIT_OPTIONS: Array<{ id: BatwaraUnit; label: string }> = [
  { id: 'karam', label: 'करम' },
  { id: 'ft', label: 'फुट' },
  { id: 'gaj', label: 'गज़' },
];

const LAYOUT_MODE_OPTIONS: Array<{
  id: BatwaraLayoutMode;
  title: string;
  sub: string;
}> = [
  {
    id: 'front_parallel',
    title: 'सीधा फ्रंट बंटवारा',
    sub: 'सबके आगे रास्ता + खाल',
  },
  {
    id: 'center_spine',
    title: 'बीच से रास्ता + खाल',
    sub: 'दोनों तरफ़ भाइयों के प्लॉट (3–6+ बेस्ट)',
  },
  {
    id: 'l_access',
    title: 'कोना / साइड L-Access',
    sub: 'मुख्य + साइड रास्ता-खाल, 0 बंद प्लॉट',
  },
];

const KHAL_POSITION_OPTIONS: Array<{
  id: BatwaraKhalPosition;
  label: string;
}> = [
  { id: 'parallel_with_road', label: 'रास्ते के साथ-साथ (हर भाई को खाल)' },
  { id: 'width_edge', label: 'चौड़ाई की तरफ़' },
  { id: 'length_edge', label: 'लंबाई की तरफ़' },
  { id: 'opposite_edge', label: 'विपरीत किनारे पर' },
];

const FRONT_AXIS_OPTIONS: Array<{
  id: BatwaraCutDirection;
  label: string;
}> = [
  { id: 'deduct_width', label: 'लंबाई की तरफ़ से (चौड़ाई घटेगी)' },
  { id: 'deduct_length', label: 'चौड़ाई की तरफ़ से (लंबाई घटेगी)' },
];

function LayoutMiniPreview({ mode }: { mode: BatwaraLayoutMode }) {
  if (mode === 'center_spine') {
    return (
      <svg viewBox="0 0 64 38" className="w-12 h-7 shrink-0 rounded border border-slate-700/80 bg-[#050912]">
        <rect x="2" y="2" width="19" height="11" fill="#10b981" fillOpacity="0.45" stroke="#10b981" strokeWidth="0.8" />
        <rect x="22" y="2" width="19" height="11" fill="#38bdf8" fillOpacity="0.45" stroke="#38bdf8" strokeWidth="0.8" />
        <rect x="42" y="2" width="20" height="11" fill="#f59e0b" fillOpacity="0.45" stroke="#f59e0b" strokeWidth="0.8" />
        <rect x="2" y="14" width="60" height="2.2" fill="#0ea5e9" />
        <rect x="2" y="16.5" width="60" height="5" fill="#475569" />
        <line x1="4" y1="19" x2="60" y2="19" stroke="#fbbf24" strokeWidth="0.8" strokeDasharray="3 2" />
        <rect x="2" y="21.8" width="60" height="2.2" fill="#0ea5e9" />
        <rect x="2" y="25" width="29" height="11" fill="#a78bfa" fillOpacity="0.45" stroke="#a78bfa" strokeWidth="0.8" />
        <rect x="33" y="25" width="29" height="11" fill="#f472b6" fillOpacity="0.45" stroke="#f472b6" strokeWidth="0.8" />
      </svg>
    );
  }
  if (mode === 'l_access') {
    return (
      <svg viewBox="0 0 64 38" className="w-12 h-7 shrink-0 rounded border border-slate-700/80 bg-[#050912]">
        <rect x="2" y="2" width="7" height="34" fill="#475569" />
        <rect x="9" y="2" width="2.4" height="27" fill="#0ea5e9" />
        <rect x="9" y="29" width="53" height="7" fill="#475569" />
        <rect x="11.4" y="26.6" width="50.6" height="2.4" fill="#0ea5e9" />
        <rect x="12.5" y="2.5" width="49" height="10" fill="#10b981" fillOpacity="0.45" stroke="#10b981" strokeWidth="0.8" />
        <rect x="12.5" y="13.5" width="24" height="12" fill="#38bdf8" fillOpacity="0.45" stroke="#38bdf8" strokeWidth="0.8" />
        <rect x="37.5" y="13.5" width="24" height="12" fill="#f59e0b" fillOpacity="0.45" stroke="#f59e0b" strokeWidth="0.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 64 38" className="w-12 h-7 shrink-0 rounded border border-slate-700/80 bg-[#050912]">
      <rect x="2" y="2" width="19" height="24" fill="#10b981" fillOpacity="0.45" stroke="#10b981" strokeWidth="0.8" />
      <rect x="22" y="2" width="19" height="24" fill="#38bdf8" fillOpacity="0.45" stroke="#38bdf8" strokeWidth="0.8" />
      <rect x="42" y="2" width="20" height="24" fill="#f59e0b" fillOpacity="0.45" stroke="#f59e0b" strokeWidth="0.8" />
      <rect x="2" y="26.8" width="60" height="2.6" fill="#0ea5e9" />
      <rect x="2" y="29.8" width="60" height="6.2" fill="#475569" />
      <line x1="4" y1="32.9" x2="60" y2="32.9" stroke="#fbbf24" strokeWidth="0.8" strokeDasharray="3 2" />
    </svg>
  );
}

export function KhetPanel({
  khet,
  marlaStd,
  compassRotationDeg = 0,
  onChange,
}: KhetPanelProps) {
  const update = (patch: Partial<KhetState>) => onChange({ ...khet, ...patch });

  // Local UI state for collapsible Batwara helper tools
  const [areaCalcOpen, setAreaCalcOpen] = useState(false);
  const [areaCalcMode, setAreaCalcMode] = useState<'kms' | 'gaj'>('kms');
  const [calcKanal, setCalcKanal] = useState(2);
  const [calcMarla, setCalcMarla] = useState(0);
  const [calcSarsahi, setCalcSarsahi] = useState(0);
  const [calcGaj, setCalcGaj] = useState(1210);
  const [calcKnownSide, setCalcKnownSide] = useState(99);
  const [calcKnownUnit, setCalcKnownUnit] = useState<BatwaraUnit>('ft');

  const [namesEditorOpen, setNamesEditorOpen] = useState(false);
  const [metaChauhaddiOpen, setMetaChauhaddiOpen] = useState(false);
  const [khalAutoSeeded, setKhalAutoSeeded] = useState(false);
  const [reportCopied, setReportCopied] = useState(false);

  const setAction = (action: KhetAction) => {
    if (action === 'bantwara' && !khalAutoSeeded && khet.khalFt === 0) {
      setKhalAutoSeeded(true);
      update({
        action,
        khalFt: Number((getKaramFeet(marlaStd) * 0.5).toFixed(2)),
        khalUnit: 'karam',
        khalPosition: 'parallel_with_road',
        batwaraLayoutMode: khet.shares >= 3 ? 'center_spine' : 'front_parallel',
      });
      return;
    }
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

  const karamFt = getKaramFeet(marlaStd);
  const sarsahiSqFt = marlaStd / 9;
  const dimUnit: BatwaraUnit = khet.dimUnit ?? 'ft';
  const roadUnit: BatwaraUnit = khet.roadUnit ?? 'ft';
  const khalUnit: BatwaraUnit = khet.khalUnit ?? 'ft';
  const sideRoadUnit: BatwaraUnit = khet.sideRoadUnit ?? 'ft';
  const sideRoadEnabled = Boolean(khet.sideRoadEnabled);
  const sideRoadFt = khet.sideRoadFt ?? 11;
  const cutDir: BatwaraCutDirection = khet.batwaraCutDir ?? 'deduct_width';
  const layoutMode: BatwaraLayoutMode =
    khet.batwaraLayoutMode ??
    (cutDir === 'center_road' ? 'center_spine' : 'front_parallel');
  const khalPosition: BatwaraKhalPosition = khet.khalPosition ?? 'parallel_with_road';
  const splitMode: BatwaraSplitMode = khet.batwaraSplitMode ?? 'equal';

  const mcResult = solveMultiCorner(khet.multiCorner);
  const chaturbhujCfg: ChaturbhujState = khet.chaturbhuj ?? DEFAULT_CHATURBHUJ;
  const chaturbhujRes = solveChaturbhuj(chaturbhujCfg, marlaStd);
  const updateChaturbhuj = (patch: Partial<ChaturbhujState>) =>
    update({ chaturbhuj: { ...chaturbhujCfg, ...patch } });

  const cutting = computePlotCutting(
    khet.lengthFt,
    khet.widthFt,
    khet.action === 'measure' ? 0 : khet.roadFt,
    khet.action === 'measure' ? 0 : khet.khalFt,
    khet.plotGaj,
  );
  const batwaraPlan = computeBatwaraPlan(khet, marlaStd);

  // Converted values for multi-unit display
  const lengthInDimUnit = ftToBatwaraUnit(khet.lengthFt, dimUnit, karamFt);
  const widthInDimUnit = ftToBatwaraUnit(khet.widthFt, dimUnit, karamFt);
  const roadValInUnit = ftToBatwaraUnit(khet.roadFt, roadUnit, karamFt);
  const khalValInUnit = ftToBatwaraUnit(khet.khalFt, khalUnit, karamFt);
  const sideRoadValInUnit = ftToBatwaraUnit(sideRoadFt, sideRoadUnit, karamFt);

  // Area-to-Dimensions live calculation
  const calcTotalSqFt =
    areaCalcMode === 'kms'
      ? calcKanal * (marlaStd * 20) + calcMarla * marlaStd + calcSarsahi * sarsahiSqFt
      : calcGaj * 9;
  const calcKnownFt = batwaraUnitToFt(calcKnownSide, calcKnownUnit, karamFt);
  const calcSecondSideFt = calcKnownFt > 0 && calcTotalSqFt > 0 ? calcTotalSqFt / calcKnownFt : 0;

  const handleApplyAreaToDims = () => {
    if (calcKnownFt <= 0 || calcSecondSideFt <= 0) return;
    const nextL = Number(Math.max(calcKnownFt, calcSecondSideFt).toFixed(2));
    const nextW = Number(Math.min(calcKnownFt, calcSecondSideFt).toFixed(2));
    update({ lengthFt: Math.max(5, nextL), widthFt: Math.max(5, nextW) });
  };

  const handleSetShares = (nextShares: number) => {
    const clamped = Math.max(2, Math.min(50, Math.round(nextShares)));
    const nextRatios = ensureRatiosLength(khet.customRatios, clamped);
    const nextKM = ensureCustomKMLength(
      khet.customKanalMarla,
      clamped,
      batwaraPlan.netSqFt,
      marlaStd,
    );
    const nextNames = ensureBrotherNamesLength(khet.brotherNames, clamped);
    update({
      shares: clamped,
      customRatios: nextRatios,
      customKanalMarla: nextKM,
      brotherNames: nextNames,
    });
  };

  const handleSetSplitMode = (mode: BatwaraSplitMode) => {
    if (mode === 'custom_ratio') {
      update({
        batwaraSplitMode: mode,
        customRatios: ensureRatiosLength(khet.customRatios, khet.shares),
      });
    } else if (mode === 'custom_km') {
      update({
        batwaraSplitMode: mode,
        customKanalMarla: ensureCustomKMLength(
          khet.customKanalMarla,
          khet.shares,
          batwaraPlan.netSqFt,
          marlaStd,
        ),
      });
    } else {
      update({ batwaraSplitMode: 'equal' });
    }
  };

  const handleUpdateRatio = (idx: number, val: number) => {
    const ratios = ensureRatiosLength(khet.customRatios, khet.shares);
    ratios[idx] = Math.max(0.1, val);
    update({ customRatios: ratios });
  };

  const handleApplyRatioPreset = (pattern: number[]) => {
    const shares = pattern.length;
    update({
      shares,
      batwaraSplitMode: 'custom_ratio',
      customRatios: pattern,
      brotherNames: ensureBrotherNamesLength(khet.brotherNames, shares),
    });
  };

  const handleUpdateKM = (idx: number, field: 'kanal' | 'marla', val: number) => {
    const list = ensureCustomKMLength(
      khet.customKanalMarla,
      khet.shares,
      batwaraPlan.netSqFt,
      marlaStd,
    );
    list[idx] = { ...list[idx], [field]: Math.max(0, val) };
    update({ customKanalMarla: list });
  };

  const handleBalanceLastBrotherKM = () => {
    const list = ensureCustomKMLength(
      khet.customKanalMarla,
      khet.shares,
      batwaraPlan.netSqFt,
      marlaStd,
    );
    const kanalSqFt = marlaStd * 20;
    const sumBeforeLast = list
      .slice(0, -1)
      .reduce((acc, item) => acc + item.kanal * kanalSqFt + item.marla * marlaStd, 0);
    const remainingSqFt = Math.max(0, batwaraPlan.netSqFt - sumBeforeLast);
    const remBreak = computeAreaBreakdown(remainingSqFt, marlaStd);
    const remKanal = remBreak.killaPart * 8 + remBreak.kanalPart;
    const remMarla = Number((remBreak.marlaPart + remBreak.sarsahiPart / 9).toFixed(2));
    list[list.length - 1] = { kanal: remKanal, marla: remMarla };
    update({ customKanalMarla: list });
  };

  const handleUpdateBrotherName = (idx: number, value: string) => {
    const names = ensureBrotherNamesLength(khet.brotherNames, khet.shares);
    names[idx] = value;
    update({ brotherNames: names });
  };

  const handleUpdateChauhaddi = (dir: 'north' | 'south' | 'east' | 'west', value: string) => {
    update({
      chauhaddi: {
        north: khet.chauhaddi?.north ?? '',
        south: khet.chauhaddi?.south ?? '',
        east: khet.chauhaddi?.east ?? '',
        west: khet.chauhaddi?.west ?? '',
        [dir]: value,
      },
    });
  };

  const roadPresets: Array<{ label: string; value: number; unit: BatwaraUnit }> = [
    { label: `1 करम (${formatCleanNum(karamFt, 2)}ft)`, value: 1, unit: 'karam' },
    { label: `1.5 करम (${formatCleanNum(karamFt * 1.5, 2)}ft)`, value: 1.5, unit: 'karam' },
    { label: `2 करम (${formatCleanNum(karamFt * 2, 2)}ft)`, value: 2, unit: 'karam' },
    { label: `3 करम (${formatCleanNum(karamFt * 3, 2)}ft)`, value: 3, unit: 'karam' },
    { label: '20 फुट', value: 20, unit: 'ft' },
    { label: '30 फुट', value: 30, unit: 'ft' },
  ];

  const activeRatios = ensureRatiosLength(khet.customRatios, khet.shares);
  const activeNames = ensureBrotherNamesLength(khet.brotherNames, khet.shares);
  const activeKM = ensureCustomKMLength(
    khet.customKanalMarla,
    khet.shares,
    batwaraPlan.netSqFt,
    marlaStd,
  );

  const patwariReportText = buildPatwariParchiText(batwaraPlan, khet, marlaStd);

  const handleCopyShareReport = async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(patwariReportText);
      copied = true;
      setReportCopied(true);
      window.setTimeout(() => setReportCopied(false), 2400);
    } catch {
      // clipboard may be unavailable; fall through to native share / WhatsApp
    }
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'पटवारी बंटवारा रिपोर्ट', text: patwariReportText });
      } catch {
        // user cancelled share
      }
    } else if (!copied) {
      window.open(`https://wa.me/?text=${encodeURIComponent(patwariReportText)}`, '_blank', 'noopener');
    }
  };

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden min-w-0">    
      <MurabbaLockedPresets
        lengthFt={khet.lengthFt}
        widthFt={khet.widthFt}
        marlaStd={marlaStd}
        onChange={(lengthFt, widthFt) => update({ lengthFt, widthFt })}
      />

      {/* Mode selector */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">
            खेत नाप, रास्ता-खाल बंटवारा व प्लॉट कटिंग
          </h2>
          <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap shrink-0">
            1 किल्ला = 220 × 198 ft (40 × 36 करम)
          </span>
        </div>

        {/* Interactive Mode Segmented Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 p-1 bg-[#070c14] rounded-lg border border-slate-800/80 mb-4">
          {(
            [
              { id: 'measure', label: 'सीधा नाप' },
              { id: 'chaturbhuj', label: 'चतुर्भुज (4 भुजा)' },
              { id: 'bantwara', label: 'बंटवारा' },
              { id: 'cut_plots', label: 'प्लॉट कटिंग' },
              { id: 'multi_corner', label: '3–8 कोने' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAction(item.id)}
              className={`px-2 py-2 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                khet.action === item.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800/80'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Chaturbhuj (4-Sided Irregular Field & 3-Sided Triangle) Surveyor Mode */}
        {khet.action === 'chaturbhuj' ? (
          <div className="space-y-3.5 w-full max-w-full overflow-hidden">
            {/* Shape & Unit Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex p-0.5 rounded-lg bg-[#070c14] border border-slate-700/80">
                {(
                  [
                    { id: 'quad', label: 'चतुर्भुज (4 भुजा)' },
                    { id: 'triangle', label: 'त्रिभुज (3 भुजा)' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => updateChaturbhuj({ mode: m.id })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      chaturbhujCfg.mode === m.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex p-0.5 rounded-lg bg-[#070c14] border border-slate-700/80">
                {UNIT_OPTIONS.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => updateChaturbhuj({ unit: u.id })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                      chaturbhujCfg.unit === u.id
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Irregular Field Presets */}
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-400 font-semibold">नमूना खेत:</span>
              <button
                type="button"
                onClick={() =>
                  updateChaturbhuj({
                    mode: 'quad',
                    unit: 'karam',
                    east: 40,
                    west: 38,
                    north: 36,
                    south: 35,
                    diagonal: 0,
                  })
                }
                className="px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
              >
                टेढ़ा किल्ला (40·38·36·35 करम)
              </button>
              <button
                type="button"
                onClick={() =>
                  updateChaturbhuj({
                    mode: 'quad',
                    unit: 'karam',
                    east: 40,
                    west: 40,
                    north: 36,
                    south: 36,
                    diagonal: 0,
                  })
                }
                className="px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
              >
                मानक 1 किल्ला (40×36 करम)
              </button>
              <button
                type="button"
                onClick={() =>
                  updateChaturbhuj({
                    mode: 'triangle',
                    unit: 'karam',
                    north: 40,
                    east: 36,
                    west: 32,
                    diagonal: 0,
                  })
                }
                className="px-2 py-1 rounded-md bg-slate-800/80 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer"
              >
                तिकोना खेत (40·36·32 करम)
              </button>
            </div>

            {/* Cardinal Side Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="min-w-0 space-y-1.5">
                <label className="block text-xs font-semibold text-emerald-300">
                  {chaturbhujCfg.mode === 'triangle'
                    ? `भुजा A / उत्तर (${batwaraUnitLabelHi(chaturbhujCfg.unit)})`
                    : `उत्तर भुजा / North (${batwaraUnitLabelHi(chaturbhujCfg.unit)})`}
                </label>
                <CleanNumInput
                  ariaLabel="उत्तर भुजा"
                  value={chaturbhujCfg.north}
                  min={0.5}
                  max={50000}
                  onChangeValue={(val) => updateChaturbhuj({ north: Math.max(0.5, val) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={chaturbhujRes.northFt} karamFt={karamFt} compact />
              </div>

              {chaturbhujCfg.mode === 'quad' && (
                <div className="min-w-0 space-y-1.5">
                  <label className="block text-xs font-semibold text-emerald-300">
                    दक्षिण भुजा / South ({batwaraUnitLabelHi(chaturbhujCfg.unit)})
                  </label>
                  <CleanNumInput
                    ariaLabel="दक्षिण भुजा"
                    value={chaturbhujCfg.south}
                    min={0.5}
                    max={50000}
                    onChangeValue={(val) => updateChaturbhuj({ south: Math.max(0.5, val) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                  <MultiUnitStrip feet={chaturbhujRes.southFt} karamFt={karamFt} compact />
                </div>
              )}

              <div className="min-w-0 space-y-1.5">
                <label className="block text-xs font-semibold text-sky-300">
                  {chaturbhujCfg.mode === 'triangle'
                    ? `भुजा B / पूर्व (${batwaraUnitLabelHi(chaturbhujCfg.unit)})`
                    : `पूर्व भुजा / East (${batwaraUnitLabelHi(chaturbhujCfg.unit)})`}
                </label>
                <CleanNumInput
                  ariaLabel="पूर्व भुजा"
                  value={chaturbhujCfg.east}
                  min={0.5}
                  max={50000}
                  onChangeValue={(val) => updateChaturbhuj({ east: Math.max(0.5, val) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                />
                <MultiUnitStrip feet={chaturbhujRes.eastFt} karamFt={karamFt} compact />
              </div>

              <div className="min-w-0 space-y-1.5">
                <label className="block text-xs font-semibold text-sky-300">
                  {chaturbhujCfg.mode === 'triangle'
                    ? `भुजा C / पश्चिम (${batwaraUnitLabelHi(chaturbhujCfg.unit)})`
                    : `पश्चिम भुजा / West (${batwaraUnitLabelHi(chaturbhujCfg.unit)})`}
                </label>
                <CleanNumInput
                  ariaLabel="पश्चिम भुजा"
                  value={chaturbhujCfg.west}
                  min={0.5}
                  max={50000}
                  onChangeValue={(val) => updateChaturbhuj({ west: Math.max(0.5, val) })}
                  className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                />
                <MultiUnitStrip feet={chaturbhujRes.westFt} karamFt={karamFt} compact />
              </div>
            </div>

            {/* Optional Diagonal (Karn) Input for Quad Mode */}
            {chaturbhujCfg.mode === 'quad' && (
              <div className="bg-[#0a101d] border border-sky-900/60 rounded-lg p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <label className="text-xs font-bold text-sky-300">
                    तिरछी नाप / कर्ण (NW↔SE, {batwaraUnitLabelHi(chaturbhujCfg.unit)}) — वैकल्पिक (0 = ब्रह्मगुप्त सूत्र)
                  </label>
                  {chaturbhujRes.recommendedDiagFt > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateChaturbhuj({
                          diagonal: Number(
                            ftToBatwaraUnit(
                              chaturbhujRes.recommendedDiagFt,
                              chaturbhujCfg.unit,
                              karamFt,
                            ).toFixed(2),
                          ),
                        })
                      }
                      className="text-[10px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                    >
                      अनुमानित कर्ण भरें (
                      {formatCleanNum(
                        ftToBatwaraUnit(
                          chaturbhujRes.recommendedDiagFt,
                          chaturbhujCfg.unit,
                          karamFt,
                        ),
                        2,
                      )}{' '}
                      {batwaraUnitLabelHi(chaturbhujCfg.unit)})
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <CleanNumInput
                    ariaLabel="तिरछी नाप या कर्ण"
                    value={chaturbhujCfg.diagonal}
                    min={0}
                    max={80000}
                    onChangeValue={(val) => updateChaturbhuj({ diagonal: Math.max(0, val) })}
                    className="w-full px-3 py-2 rounded-lg bg-[#060a12] border border-sky-800/70 text-sm font-mono tabular-nums font-bold text-sky-100 focus:border-sky-400 focus:outline-none"
                  />
                  {chaturbhujCfg.diagonal > 0 && (
                    <button
                      type="button"
                      onClick={() => updateChaturbhuj({ diagonal: 0 })}
                      className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 shrink-0 cursor-pointer"
                    >
                      ऑटो (0)
                    </button>
                  )}
                </div>
                {chaturbhujRes.diagonalFt > 0 && (
                  <MultiUnitStrip feet={chaturbhujRes.diagonalFt} karamFt={karamFt} compact />
                )}
              </div>
            )}

            {chaturbhujRes.errorMessage && (
              <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-950/60 border border-amber-700/80 text-xs text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>{chaturbhujRes.errorMessage}</span>
              </div>
            )}

            {/* Scaled 2D CAD Map with Compass & Corner Angles */}
            <ChaturbhujMap2D
              result={chaturbhujRes}
              marlaStd={marlaStd}
              compassRotationDeg={compassRotationDeg}
            />

            {/* Irregular 4-side + diagonal result in all Patwari land units */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-lg bg-[#070c14] border border-emerald-800/70 p-2">
                <div className="text-[10px] text-slate-400">कनाल-मरला-सरसाही</div>
                <div className="text-xs font-extrabold text-emerald-300 mt-0.5">
                  {formatPatwariString(chaturbhujRes.breakdown)}
                </div>
              </div>
              <div className="rounded-lg bg-[#070c14] border border-slate-800 p-2">
                <div className="text-[10px] text-slate-400">एकड़ (Acre)</div>
                <div className="text-xs font-extrabold text-sky-300 mt-0.5 font-mono">
                  {chaturbhujRes.breakdown.acres.toFixed(4)}
                </div>
              </div>
              <div className="rounded-lg bg-[#070c14] border border-slate-800 p-2">
                <div className="text-[10px] text-slate-400">पक्का बीघा</div>
                <div className="text-xs font-extrabold text-amber-300 mt-0.5 font-mono">
                  {chaturbhujRes.breakdown.puccaBigha.toFixed(3)}
                </div>
              </div>
              <div className="rounded-lg bg-[#070c14] border border-slate-800 p-2">
                <div className="text-[10px] text-slate-400">वर्ग गज़ (Sq. Yards)</div>
                <div className="text-xs font-extrabold text-violet-300 mt-0.5 font-mono">
                  {chaturbhujRes.breakdown.sqGaj.toFixed(2)}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#070c14] border border-slate-800 px-2.5 py-2 text-[11px]">
              <div className="text-slate-400">
                विधि: <span className="text-slate-200 font-semibold">{chaturbhujRes.methodLabelHi}</span>
                {' · '}कच्चा बीघा: <span className="font-mono text-amber-300">{chaturbhujRes.breakdown.kachchaBigha.toFixed(3)}</span>
                {chaturbhujRes.diagonalFt > 0 && (
                  <> {' · '}कर्ण: <span className="font-mono text-sky-300">{formatCleanNum(chaturbhujRes.diagonalFt, 2)} ft ({formatCleanNum(chaturbhujRes.diagonalFt / karamFt, 2)} करम)</span></>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  const side = Math.sqrt(Math.max(1, chaturbhujRes.sqFt));
                  update({ lengthFt: Number(side.toFixed(2)), widthFt: Number(side.toFixed(2)), action: 'bantwara' });
                }}
                className="px-2.5 py-1.5 rounded-md bg-violet-500 hover:bg-violet-400 text-white text-[11px] font-extrabold cursor-pointer"
              >
                इस रकबे से बंटवारा शुरू करें
              </button>
            </div>
          </div>
        ) : khet.action !== 'multi_corner' ? (
          <div className="space-y-3.5">
            {/* 1. MULTI-UNIT LENGTH & WIDTH SELECTOR (Batwara mode) */}
            {khet.action === 'bantwara' ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-200">
                    लंबाई व चौड़ाई की इकाई (1 करम = {karamFt} ft)
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-[#070c14] border border-slate-700/80">
                    {UNIT_OPTIONS.map((u) => (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => update({ dimUnit: u.id })}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          dimUnit === u.id
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {u.fullLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      लंबाई ({batwaraUnitLabelHi(dimUnit)})
                    </label>
                    <CleanNumInput
                      ariaLabel="खेत की लंबाई"
                      value={lengthInDimUnit}
                      min={1}
                      max={50000}
                      onChangeValue={(val) =>
                        update({ lengthFt: Math.max(5, batwaraUnitToFt(val, dimUnit, karamFt)) })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                    <MultiUnitStrip feet={khet.lengthFt} karamFt={karamFt} compact />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      चौड़ाई ({batwaraUnitLabelHi(dimUnit)})
                    </label>
                    <CleanNumInput
                      ariaLabel="खेत की चौड़ाई"
                      value={widthInDimUnit}
                      min={1}
                      max={50000}
                      onChangeValue={(val) =>
                        update({ widthFt: Math.max(5, batwaraUnitToFt(val, dimUnit, karamFt)) })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                    <MultiUnitStrip feet={khet.widthFt} karamFt={karamFt} compact />
                  </div>
                </div>

                {/* 2. ALL 8 STANDARD LAND PRESETS (EXACT ORDER & VERIFIED MATH) */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-slate-400">
                    <span className="font-semibold">तुरंत रकबा चुनें (सभी 8 मानक आकार):</span>
                    <span className="font-mono tabular-nums text-slate-500">
                      कुल: {Math.round(batwaraPlan.grossSqFt).toLocaleString('en-IN')} ft² (
                      {(batwaraPlan.grossSqFt / 9).toFixed(1)} गज़)
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {BATWARA_LAND_PRESETS.map((preset) => {
                      const pL = Number((preset.lengthKaram * karamFt).toFixed(2));
                      const pW = Number((preset.widthKaram * karamFt).toFixed(2));
                      const isActive =
                        Math.abs(khet.lengthFt - pL) < 0.1 && Math.abs(khet.widthFt - pW) < 0.1;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => update({ lengthFt: pL, widthFt: pW })}
                          className={`text-left px-2 py-1.5 rounded-lg border transition-colors cursor-pointer min-w-0 ${
                            isActive
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                              : 'bg-[#070c14] border-slate-800 text-slate-200 hover:border-slate-600'
                          }`}
                        >
                          <div className="text-[11px] font-bold leading-tight truncate">
                            {preset.shortLabel}
                          </div>
                          <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5 break-words">
                            {formatCleanNum(pL, 1)}×{formatCleanNum(pW, 1)}ft · {preset.lengthKaram}×
                            {preset.widthKaram} करम
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* COLLAPSIBLE: Area-to-Dimensions Calculator */}
                <div className="border border-slate-800 rounded-lg bg-[#0a101d] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setAreaCalcOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-xs font-bold text-sky-300 hover:bg-slate-800/50 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5">
                      <Calculator className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      <span>रकबा से आकार बनाएं (Area-to-Dimensions Calculator)</span>
                    </span>
                    {areaCalcOpen ? (
                      <ChevronUp className="w-4 h-4 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0" />
                    )}
                  </button>

                  {areaCalcOpen && (
                    <div className="p-3 border-t border-slate-800 space-y-3 bg-[#070c14]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">
                          कुल रकबा व एक ज्ञात भुजा (फ्रंट) डालें:
                        </span>
                        <div className="inline-flex p-0.5 rounded-md bg-[#0c1322] border border-slate-700">
                          <button
                            type="button"
                            onClick={() => setAreaCalcMode('kms')}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                              areaCalcMode === 'kms'
                                ? 'bg-sky-500 text-slate-950'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            कनाल-मरला-सरसाही
                          </button>
                          <button
                            type="button"
                            onClick={() => setAreaCalcMode('gaj')}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                              areaCalcMode === 'gaj'
                                ? 'bg-sky-500 text-slate-950'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            वर्ग गज़
                          </button>
                        </div>
                      </div>

                      {areaCalcMode === 'kms' ? (
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">कनाल</label>
                            <CleanNumInput
                              ariaLabel="कुल कनाल"
                              value={calcKanal}
                              allowDecimal={false}
                              maxDecimals={0}
                              min={0}
                              max={1000}
                              onChangeValue={setCalcKanal}
                              className="w-full px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">मरला</label>
                            <CleanNumInput
                              ariaLabel="कुल मरला"
                              value={calcMarla}
                              min={0}
                              max={1000}
                              onChangeValue={setCalcMarla}
                              className="w-full px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">सरसाही</label>
                            <CleanNumInput
                              ariaLabel="कुल सरसाही"
                              value={calcSarsahi}
                              min={0}
                              max={500}
                              onChangeValue={setCalcSarsahi}
                              className="w-full px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                            />
                          </div>
                        </div>
                      ) : (
                        <div>
                          <label className="block text-[10px] text-slate-400 mb-1">
                            कुल क्षेत्रफल (वर्ग गज़ / Sq. Yards)
                          </label>
                          <CleanNumInput
                            ariaLabel="कुल वर्ग गज़"
                            value={calcGaj}
                            min={1}
                            max={1000000}
                            onChangeValue={setCalcGaj}
                            className="w-full px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 items-end">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[10px] text-slate-400">
                              एक ज्ञात भुजा / फ्रंट ({batwaraUnitLabelHi(calcKnownUnit)})
                            </label>
                            <div className="inline-flex gap-0.5">
                              {UNIT_OPTIONS.map((u) => (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() => setCalcKnownUnit(u.id)}
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                    calcKnownUnit === u.id
                                      ? 'bg-emerald-500 text-slate-950'
                                      : 'bg-slate-800 text-slate-400'
                                  }`}
                                >
                                  {u.label}
                                </button>
                              ))}
                            </div>
                          </div>
                          <CleanNumInput
                            ariaLabel="ज्ञात भुजा की लंबाई"
                            value={calcKnownSide}
                            min={1}
                            max={50000}
                            onChangeValue={setCalcKnownSide}
                            className="w-full px-2.5 py-1.5 rounded bg-[#0c1322] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-emerald-400 focus:outline-none"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleApplyAreaToDims}
                          disabled={calcSecondSideFt <= 0}
                          className="w-full py-2 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          लंबाई × चौड़ाई में भरें
                        </button>
                      </div>

                      {calcSecondSideFt > 0 && (
                        <div className="text-[11px] font-mono tabular-nums text-slate-300 pt-2 border-t border-slate-800/80 flex flex-wrap justify-between gap-1">
                          <span>
                            कुल रकबा: <strong className="text-white">{formatCleanNum(calcTotalSqFt, 2)} ft²</strong> ({(calcTotalSqFt / 9).toFixed(2)} गज़)
                          </span>
                          <span className="text-emerald-400 font-bold">
                            दूसरी भुजा = {formatCleanNum(calcSecondSideFt, 2)} ft ({formatCleanNum(calcSecondSideFt / karamFt, 2)} करम)
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* Measure & Plot Cutting inputs (UNTOUCHED BEHAVIOR) */
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="min-w-0 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-400">
                      लंबाई (फुट)
                    </label>
                    <NumericInput
                      ariaLabel="खेत की लंबाई (फुट)"
                      value={khet.lengthFt}
                      min={5}
                      max={50000}
                      onChangeValue={(val) => update({ lengthFt: Math.max(5, val) })}
                      className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                    <MultiUnitStrip feet={khet.lengthFt} karamFt={karamFt} compact />
                  </div>
                  <div className="min-w-0 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-400">
                      चौड़ाई (फुट)
                    </label>
                    <NumericInput
                      ariaLabel="खेत की चौड़ाई (फुट)"
                      value={khet.widthFt}
                      min={5}
                      max={50000}
                      onChangeValue={(val) => update({ widthFt: Math.max(5, val) })}
                      className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                    <MultiUnitStrip feet={khet.widthFt} karamFt={karamFt} compact />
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
              </>
            )}

            {/* ===============================================================
                SMART PANCHAYAT EQUAL-ACCESS BANTWARA MODULE (ONLY when action === 'bantwara')
               =============================================================== */}
            {khet.action === 'bantwara' && (
              <div className="space-y-4 pt-3 border-t border-slate-800">
                {/* 1. SMART PANCHAYAT LAYOUT MODE SELECTOR */}
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                      <SplitSquareHorizontal className="w-4 h-4 text-emerald-400" />
                      <span>पंचायत बंटवारा लेआउट चुनें (हर भाई को रास्ता + खाल)</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {LAYOUT_MODE_OPTIONS.map((opt) => {
                      const active = layoutMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            const nextPatch: Partial<KhetState> = {
                              batwaraLayoutMode: opt.id,
                            };
                            if (opt.id === 'center_spine') {
                              nextPatch.batwaraCutDir = 'center_road';
                            } else if (opt.id === 'front_parallel' && cutDir === 'center_road') {
                              nextPatch.batwaraCutDir = 'deduct_width';
                            } else if (opt.id === 'l_access') {
                              nextPatch.sideRoadEnabled = true;
                              if (!khet.sideRoadFt || khet.sideRoadFt <= 0) {
                                nextPatch.sideRoadFt = khet.roadFt > 0 ? Math.min(khet.roadFt, 16.5) : 11;
                              }
                            }
                            update(nextPatch);
                          }}
                          className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer flex items-center gap-2.5 ${
                            active
                              ? 'bg-emerald-950/55 border-emerald-400 text-emerald-100'
                              : 'bg-[#070c14] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          <LayoutMiniPreview mode={opt.id} />
                          <div className="min-w-0">
                            <div className="text-xs font-bold leading-snug">{opt.title}</div>
                            <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                              {opt.sub}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Cut Axis sub-option when Straight Front Layout is active */}
                  {layoutMode === 'front_parallel' && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-slate-400 font-semibold">रास्ता दिशा:</span>
                      {FRONT_AXIS_OPTIONS.map((ax) => (
                        <button
                          key={ax.id}
                          type="button"
                          onClick={() => update({ batwaraCutDir: ax.id })}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer border ${
                            (cutDir === 'deduct_length' ? 'deduct_length' : 'deduct_width') === ax.id
                              ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                              : 'bg-[#070c14] border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {ax.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. DUAL ROAD & WATER CHANNEL DEDUCTIONS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
                  {/* Primary Road / Rasta */}
                  <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-3 space-y-2 min-w-0 w-full max-w-full overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <label className="text-xs font-bold text-amber-300">
                        रास्ता / गली ({batwaraUnitLabelHi(roadUnit)})
                      </label>
                      <div className="inline-flex p-0.5 rounded-md bg-[#060a12] border border-slate-700/80">
                        {ROAD_UNIT_OPTIONS.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => update({ roadUnit: u.id })}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                              roadUnit === u.id
                                ? 'bg-amber-400 text-slate-950'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {u.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <CleanNumInput
                        ariaLabel="मुख्य रास्ता या गली की चौड़ाई"
                        value={roadValInUnit}
                        min={0}
                        max={2000}
                        onChangeValue={(val) =>
                          update({ roadFt: batwaraUnitToFt(val, roadUnit, karamFt) })
                        }
                        className="w-full min-w-0 px-3 py-2 rounded-lg bg-[#060a12] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-amber-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => update({ roadFt: 0 })}
                        className="px-2 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-[11px] font-mono text-slate-300 shrink-0 cursor-pointer"
                        title="रास्ता 0 करें"
                      >
                        0
                      </button>
                    </div>

                    <MultiUnitStrip feet={batwaraPlan.roadFt} karamFt={karamFt} compact />
                  </div>

                  {/* Water Khal */}
                  <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-3 space-y-2 min-w-0 w-full max-w-full overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <label className="text-xs font-bold text-sky-300">
                        पानी खाल ({batwaraUnitLabelHi(khalUnit)})
                      </label>
                      <div className="inline-flex p-0.5 rounded-md bg-[#060a12] border border-slate-700/80">
                        {ROAD_UNIT_OPTIONS.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() => update({ khalUnit: u.id })}
                            className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                              khalUnit === u.id
                                ? 'bg-sky-400 text-slate-950'
                                : 'text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {u.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <CleanNumInput
                        ariaLabel="पानी खाल की चौड़ाई"
                        value={khalValInUnit}
                        min={0}
                        max={2000}
                        onChangeValue={(val) =>
                          update({ khalFt: batwaraUnitToFt(val, khalUnit, karamFt) })
                        }
                        className="w-full min-w-0 px-3 py-2 rounded-lg bg-[#060a12] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => update({ khalFt: 0 })}
                        className="px-2 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-[11px] font-mono text-slate-300 shrink-0 cursor-pointer"
                        title="खाल 0 करें"
                      >
                        0
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { l: '½ करम', v: 0.5, u: 'karam' as BatwaraUnit },
                        { l: '1 करम', v: 1, u: 'karam' as BatwaraUnit },
                        { l: '3 फुट', v: 3, u: 'ft' as BatwaraUnit },
                      ].map((kp) => (
                        <button
                          key={kp.l}
                          type="button"
                          onClick={() =>
                            update({
                              khalUnit: kp.u,
                              khalFt: batwaraUnitToFt(kp.v, kp.u, karamFt),
                            })
                          }
                          className="px-2 py-0.5 rounded bg-slate-800 hover:bg-sky-900/60 text-[10.5px] font-semibold text-sky-200 cursor-pointer"
                        >
                          {kp.l}
                        </button>
                      ))}
                    </div>

                    <MultiUnitStrip feet={batwaraPlan.khalFt} karamFt={karamFt} compact />
                  </div>
                </div>

                {/* Quick-tap Road Presets */}
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-400">
                    तुरंत रास्ता साइज चुनें:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {roadPresets.map((p) => {
                      const targetFt = batwaraUnitToFt(p.value, p.unit, karamFt);
                      const isActive = Math.abs(khet.roadFt - targetFt) < 0.05;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() =>
                            update({
                              roadUnit: p.unit,
                              roadFt: targetFt,
                            })
                          }
                          className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                            isActive
                              ? 'bg-amber-400 text-slate-950 border-amber-300'
                              : 'bg-[#070c14] text-slate-200 border-slate-700 hover:border-amber-400/70'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* INDEPENDENT WATER KHAL POSITION SELECTOR */}
                <div className="space-y-2 pt-2 border-t border-slate-800/80">
                  <div className="text-xs font-bold text-sky-300">
                    पानी खाल की स्थिति (Water Channel Position)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {KHAL_POSITION_OPTIONS.map((kp) => {
                      const active = khalPosition === kp.id;
                      return (
                        <button
                          key={kp.id}
                          type="button"
                          onClick={() => update({ khalPosition: kp.id })}
                          className={`text-left px-3 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                            active
                              ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                              : 'bg-[#070c14] border-slate-800 text-slate-300 hover:border-slate-600'
                          }`}
                        >
                          {kp.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* OPTIONAL SECOND PERPENDICULAR ROAD (SIDE ROAD / L-ACCESS LEG WIDTH) */}
                <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-100">
                        {layoutMode === 'l_access'
                          ? 'साइड L-रास्ता चौड़ाई (L-Access Leg)'
                          : 'दूसरा रास्ता / साइड गली (Corner Plot)'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {layoutMode === 'l_access'
                          ? 'अंदरूनी भाइयों के लिए साइड रास्ता — बिना ओवरलैप डबल-काउंटिंग के'
                          : 'कोने के खेत/प्लॉट के लिए दोनों तरफ़ से रास्ता बिना डबल-काउंटिंग घटाएं'}
                      </div>
                    </div>
                    {layoutMode !== 'l_access' && (
                      <button
                        type="button"
                        role="switch"
                        aria-checked={sideRoadEnabled}
                        onClick={() => update({ sideRoadEnabled: !sideRoadEnabled })}
                        className={`px-3 py-1 rounded-md text-xs font-bold transition-colors shrink-0 cursor-pointer border ${
                          sideRoadEnabled
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-[#070c14] text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {sideRoadEnabled ? 'चालू है' : 'जोड़ें'}
                      </button>
                    )}
                  </div>

                  {(sideRoadEnabled || layoutMode === 'l_access') && (
                    <div className="pt-2 border-t border-slate-800 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-amber-300">
                          साइड रास्ता चौड़ाई ({batwaraUnitLabelHi(sideRoadUnit)}) —{' '}
                          {layoutMode === 'front_parallel' && cutDir === 'deduct_length'
                            ? 'चौड़ाई से घटेगी'
                            : 'लंबाई से घटेगी'}
                        </span>
                        <div className="inline-flex p-0.5 rounded-md bg-[#060a12] border border-slate-700/80">
                          {ROAD_UNIT_OPTIONS.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => update({ sideRoadUnit: u.id })}
                              className={`px-2 py-0.5 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                                sideRoadUnit === u.id
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {u.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <CleanNumInput
                          ariaLabel="साइड गली की चौड़ाई"
                          value={sideRoadValInUnit}
                          min={0}
                          max={2000}
                          onChangeValue={(val) =>
                            update({ sideRoadFt: batwaraUnitToFt(val, sideRoadUnit, karamFt) })
                          }
                          className="w-28 px-3 py-1.5 rounded-lg bg-[#060a12] border border-slate-700 text-sm font-mono tabular-nums font-bold text-slate-100 focus:border-amber-400 focus:outline-none"
                        />
                        <div className="flex flex-wrap gap-1">
                          {[
                            { label: `1 करम`, v: 1, u: 'karam' as BatwaraUnit },
                            { label: `2 करम`, v: 2, u: 'karam' as BatwaraUnit },
                            { label: `15 ft`, v: 15, u: 'ft' as BatwaraUnit },
                            { label: `20 ft`, v: 20, u: 'ft' as BatwaraUnit },
                          ].map((sp) => (
                            <button
                              key={sp.label}
                              type="button"
                              onClick={() =>
                                update({
                                  sideRoadUnit: sp.u,
                                  sideRoadFt: batwaraUnitToFt(sp.v, sp.u, karamFt),
                                })
                              }
                              className="px-2 py-1 rounded bg-[#070c14] border border-slate-700 hover:border-amber-400 text-[11px] font-mono text-slate-200 cursor-pointer"
                            >
                              {sp.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <MultiUnitStrip
                        feet={batwaraPlan.sideRoadFt}
                        karamFt={karamFt}
                        label="साइड रास्ता"
                        compact
                      />
                      <div className="text-[11px] font-mono tabular-nums text-slate-400">
                        कुल कटौती (कोना ओवरलैप रहित) ={' '}
                        <span className="text-amber-300 font-bold">
                          {(batwaraPlan.totalDeductionSqFt / 9).toFixed(2)} गज़
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. NAMED SHAREHOLDERS, CUSTOM RATIOS & CHAUHADDI */}
                <div className="space-y-3 pt-2 border-t border-slate-800/80">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                      <Scale className="w-3.5 h-3.5 text-sky-400" />
                      <span>हिस्सेदार / भाई (2 से 50 तक)</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <CleanNumInput
                        ariaLabel="कुल हिस्सेदार या भाइयों की संख्या"
                        value={khet.shares}
                        allowDecimal={false}
                        maxDecimals={0}
                        min={2}
                        max={50}
                        onChangeValue={handleSetShares}
                        className="w-16 px-2.5 py-1 rounded-md bg-[#060a12] border border-emerald-600/80 text-center text-sm font-mono tabular-nums font-extrabold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                      />
                      <span className="text-xs text-slate-400 font-semibold">भाई</span>
                    </div>
                  </div>

                  {/* Quick-select brother count buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handleSetShares(n)}
                        className={`min-w-[36px] px-2.5 py-1 rounded-md text-xs font-mono font-bold transition-colors cursor-pointer border ${
                          khet.shares === n
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-[#070c14] text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>

                  {/* Split Type Toggle: Equal vs Custom Ratio vs Custom Kanal-Marla */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-slate-400">
                      बंटवारे का प्रकार:
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#070c14] rounded-lg border border-slate-800">
                      {(
                        [
                          { id: 'equal', label: 'बराबर हिस्से' },
                          { id: 'custom_ratio', label: 'कस्टम अनुपात' },
                          { id: 'custom_km', label: 'कनाल-मरला' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => handleSetSplitMode(tab.id)}
                          className={`py-1.5 px-2 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                            splitMode === tab.id
                              ? 'bg-sky-500 text-slate-950'
                              : 'text-slate-300 hover:bg-slate-800/80'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Custom Ratio Editor */}
                  {splitMode === 'custom_ratio' && (
                    <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[11px] font-semibold text-sky-300">
                          प्रत्येक भाई का अनुपात भरें (जैसे 2 : 1 : 1)
                        </span>
                        <div className="flex flex-wrap gap-1">
                          {[
                            { label: '2:1', arr: [2, 1] },
                            { label: '2:1:1', arr: [2, 1, 1] },
                            { label: '3:2:1', arr: [3, 2, 1] },
                          ].map((rp) => (
                            <button
                              key={rp.label}
                              type="button"
                              onClick={() => handleApplyRatioPreset(rp.arr)}
                              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono font-bold text-slate-200 cursor-pointer"
                            >
                              {rp.label}
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() =>
                              update({
                                customRatios: Array.from({ length: khet.shares }, () => 1),
                              })
                            }
                            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-emerald-300 cursor-pointer"
                          >
                            बराबर करें
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-0.5">
                        {activeRatios.map((ratio, idx) => {
                          const brother = batwaraPlan.brothers[idx];
                          return (
                            <div
                              key={idx}
                              className="bg-[#060a12] border border-slate-800 rounded-md p-2"
                            >
                              <div className="flex items-center justify-between text-[11px] mb-1 gap-1">
                                <span className="font-bold text-slate-200 flex items-center gap-1 truncate">
                                  <span
                                    className="w-2 h-2 rounded-sm shrink-0"
                                    style={{ backgroundColor: brother?.colorHex ?? '#10b981' }}
                                  />
                                  <span className="truncate">{brother?.label ?? `हिस्सा ${idx + 1}`}</span>
                                </span>
                                <span className="font-mono tabular-nums text-[10px] text-emerald-400 shrink-0">
                                  {brother ? `${brother.sharePct.toFixed(0)}%` : ''}
                                </span>
                              </div>
                              <CleanNumInput
                                ariaLabel={`हिस्सा ${idx + 1} अनुपात`}
                                value={ratio}
                                min={0.1}
                                max={1000}
                                onChangeValue={(val) => handleUpdateRatio(idx, val)}
                                className="w-full px-2 py-1 rounded bg-[#0c1322] border border-slate-700 text-xs font-mono tabular-nums font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Custom Exact Kanal-Marla Editor */}
                  {splitMode === 'custom_km' && (
                    <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-3 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-sky-300">
                          प्रत्येक भाई का कनाल-मरला हिस्सा चुनें
                        </span>
                        <button
                          type="button"
                          onClick={handleBalanceLastBrotherKM}
                          className="px-2 py-0.5 rounded bg-emerald-950/70 border border-emerald-700/70 hover:bg-emerald-900/70 text-[10px] font-semibold text-emerald-200 cursor-pointer"
                        >
                          शेष जमीन आखिरी हिस्से में सेट करें
                        </button>
                      </div>

                      {Math.abs(batwaraPlan.kmDiffSqFt) > 15 && (
                        <div
                          className={`text-[11px] px-2.5 py-1.5 rounded-md border ${
                            batwaraPlan.kmDiffSqFt > 0
                              ? 'bg-amber-950/40 border-amber-700/60 text-amber-200'
                              : 'bg-red-950/40 border-red-700/60 text-red-200'
                          }`}
                        >
                          {batwaraPlan.kmDiffSqFt > 0
                            ? `नोट: कुल आवंटित रकबा शुद्ध जमीन से ${(batwaraPlan.kmDiffSqFt / marlaStd).toFixed(2)} मरला कम है — नक्शे में अनुपात अनुसार फिट किया गया है।`
                            : `नोट: कुल आवंटित रकबा शुद्ध जमीन से ${(Math.abs(batwaraPlan.kmDiffSqFt) / marlaStd).toFixed(2)} मरला अधिक है — नक्शे में अनुपात अनुसार फिट किया गया है।`}
                        </div>
                      )}

                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
                        {activeKM.map((item, idx) => {
                          const brother = batwaraPlan.brothers[idx];
                          return (
                            <div
                              key={idx}
                              className="grid grid-cols-[1fr_76px_76px] items-center gap-2 bg-[#060a12] border border-slate-800 rounded-md px-2.5 py-1.5"
                            >
                              <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5 min-w-0">
                                <span
                                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                                  style={{ backgroundColor: brother?.colorHex ?? '#10b981' }}
                                />
                                <span className="truncate">{brother?.label ?? `हिस्सा ${idx + 1}`}</span>
                              </div>
                              <div>
                                <label className="block text-[9px] text-slate-500">कनाल</label>
                                <CleanNumInput
                                  ariaLabel={`हिस्सा ${idx + 1} कनाल`}
                                  value={item.kanal}
                                  allowDecimal={false}
                                  maxDecimals={0}
                                  min={0}
                                  max={5000}
                                  onChangeValue={(val) => handleUpdateKM(idx, 'kanal', val)}
                                  className="w-full px-2 py-1 rounded bg-[#0c1322] border border-slate-700 text-xs font-mono tabular-nums font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                                />
                              </div>
                              <div>
                                <label className="block text-[9px] text-slate-500">मरला</label>
                                <CleanNumInput
                                  ariaLabel={`हिस्सा ${idx + 1} मरला`}
                                  value={item.marla}
                                  min={0}
                                  max={1000}
                                  onChangeValue={(val) => handleUpdateKM(idx, 'marla', val)}
                                  className="w-full px-2 py-1 rounded bg-[#0c1322] border border-slate-700 text-xs font-mono tabular-nums font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Collapsible Editable Shareholder Names & Killa/Khasra + Chauhaddi */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setNamesEditorOpen((p) => !p)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0a101d] border border-slate-800 hover:border-slate-600 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>भाइयों के नाम लिखें ({khet.shares})</span>
                      </span>
                      {namesEditorOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setMetaChauhaddiOpen((p) => !p)}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0a101d] border border-slate-800 hover:border-slate-600 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        <span>खसरा / किल्ला नंबर व चौहद्दी</span>
                      </span>
                      {metaChauhaddiOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </button>
                  </div>

                  {namesEditorOpen && (
                    <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-3 space-y-2">
                      <div className="text-[11px] font-semibold text-slate-400">
                        प्रत्येक हिस्सेदार का नाम लिखें (सीधे नक्शे व पर्ची पर दिखेगा):
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-0.5">
                        {activeNames.map((name, idx) => {
                          const brother = batwaraPlan.brothers[idx];
                          return (
                            <div key={idx} className="flex items-center gap-2">
                              <span
                                className="w-3 h-3 rounded-sm shrink-0"
                                style={{ backgroundColor: brother?.colorHex ?? '#10b981' }}
                              />
                              <input
                                type="text"
                                value={name}
                                placeholder={`हिस्सा ${idx + 1} (जैसे राम कुमार)`}
                                onChange={(e) => handleUpdateBrotherName(idx, e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-md bg-[#060a12] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {metaChauhaddiOpen && (
                    <div className="bg-[#0a101d] border border-slate-800 rounded-lg p-3 space-y-2.5">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                          खेवट / खतौनी / खसरा / किल्ला नंबर (वैकल्पिक)
                        </label>
                        <input
                          type="text"
                          value={khet.killaKhasraNo ?? ''}
                          placeholder="जैसे: खेवट 45, खतौनी 62, किल्ला नं. 12//4"
                          onChange={(e) => update({ killaKhasraNo: e.target.value })}
                          className="w-full px-2.5 py-1.5 rounded-md bg-[#060a12] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { id: 'north', label: 'उत्तर (North)' },
                            { id: 'south', label: 'दक्षिण (South)' },
                            { id: 'east', label: 'पूर्व (East)' },
                            { id: 'west', label: 'पश्चिम (West)' },
                          ] as const
                        ).map((dir) => (
                          <div key={dir.id}>
                            <label className="block text-[10px] text-slate-400 mb-0.5">
                              {dir.label}
                            </label>
                            <input
                              type="text"
                              value={khet.chauhaddi?.[dir.id] ?? ''}
                              placeholder="पड़ोसी / रास्ता"
                              onChange={(e) => handleUpdateChauhaddi(dir.id, e.target.value)}
                              className="w-full px-2 py-1 rounded bg-[#060a12] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Strict Patwari Summary Strip (Zero-Error Accounting) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-xs">
                  <div className="bg-[#070c14] border border-slate-800 rounded-lg px-2.5 py-2 min-w-0">
                    <div className="text-[10px] text-slate-400">कुल रास्ता + खाल कटौती</div>
                    <div className="font-mono tabular-nums font-bold text-amber-400 mt-0.5">
                      {(batwaraPlan.totalDeductionSqFt / 9).toFixed(2)} गज़
                    </div>
                  </div>
                  <div className="bg-[#070c14] border border-slate-800 rounded-lg px-2.5 py-2 min-w-0">
                    <div className="text-[10px] text-slate-400">शुद्ध बंटवारा रकबा</div>
                    <div className="font-mono tabular-nums font-bold text-emerald-400 mt-0.5">
                      {(batwaraPlan.netSqFt / 9).toFixed(2)} गज़
                    </div>
                  </div>
                  <div className="bg-[#070c14] border border-slate-800 rounded-lg px-2.5 py-2 min-w-0">
                    <div className="text-[10px] text-slate-400">शुद्ध नाप (L × W)</div>
                    <div className="font-mono tabular-nums font-bold text-sky-300 mt-0.5">
                      {formatCleanNum(batwaraPlan.usableLengthFt, 1)}×
                      {formatCleanNum(batwaraPlan.usableWidthFt, 1)} ft
                    </div>
                  </div>
                </div>

                {/* 6. INTERACTIVE CAD 2D PARTITION BLUEPRINT & PATWARI PARCHI EXPORT */}
                <BatwaraMap2D
                  plan={batwaraPlan}
                  khet={khet}
                  marlaStd={marlaStd}
                  compassRotationDeg={compassRotationDeg}
                />

                {/* Gross vs net share after road + khal deduction, with exact 3D plot dimensions */}
                <div className="rounded-xl border border-slate-800 bg-[#070c14] overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800">
                    <span className="text-[11px] font-extrabold text-emerald-300">
                      ग्रॉस बनाम नेट हिस्सा (रास्ता + खाल कटौती सहित)
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      कुल ग्रॉस {formatPatwariString(computeAreaBreakdown(batwaraPlan.grossSqFt, marlaStd))}
                      {' · '}नेट {formatPatwariString(computeAreaBreakdown(batwaraPlan.netSqFt, marlaStd))}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-[11px]">
                      <thead className="bg-[#0f1724] text-slate-400">
                        <tr>
                          <th className="px-2 py-1.5 text-left font-semibold">हिस्सेदार</th>
                          <th className="px-2 py-1.5 text-left font-semibold">ग्रॉस रकबा</th>
                          <th className="px-2 py-1.5 text-left font-semibold">रास्ता+खाल कटौती</th>
                          <th className="px-2 py-1.5 text-left font-semibold">नेट रकबा</th>
                          <th className="px-2 py-1.5 text-left font-semibold">3D प्लॉट नाप (करम × करम / फुट)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {batwaraPlan.brothers.map((b) => {
                          const grossShareSqFt = batwaraPlan.grossSqFt * (b.sharePct / 100);
                          const grossShareBreak = computeAreaBreakdown(grossShareSqFt, marlaStd);
                          const deductionSqFt = Math.max(0, grossShareSqFt - b.sqFt);
                          const deductionBreak = computeAreaBreakdown(deductionSqFt, marlaStd);
                          const lenKaram = b.spanXFt / karamFt;
                          const widKaram = b.spanYFt / karamFt;
                          return (
                            <tr key={b.index} className="hover:bg-slate-800/30">
                              <td className="px-2 py-1.5">
                                <span className="inline-flex items-center gap-1.5 font-bold text-slate-100">
                                  <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: b.colorHex }} />
                                  {b.label}
                                </span>
                                <span className="ml-1 text-[10px] text-slate-500">{b.sharePct.toFixed(1)}%</span>
                              </td>
                              <td className="px-2 py-1.5 text-emerald-300">{formatPatwariString(grossShareBreak)}</td>
                              <td className="px-2 py-1.5 text-amber-300">
                                {formatPatwariString(deductionBreak)}
                                <span className="text-[10px] text-slate-500"> ({deductionBreak.sqGaj.toFixed(1)} गज़)</span>
                              </td>
                              <td className="px-2 py-1.5 font-bold text-sky-300">{formatPatwariString(b.breakdown)}</td>
                              <td className="px-2 py-1.5 font-mono text-slate-200">
                                {formatCleanNum(lenKaram, 2)} × {formatCleanNum(widKaram, 2)} करम
                                <span className="text-[10px] text-slate-500"> ({formatCleanNum(b.spanXFt, 1)} × {formatCleanNum(b.spanYFt, 1)} ft)</span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyShareReport}
                    className="flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-2.5 text-xs font-extrabold text-slate-950 cursor-pointer"
                  >
                    {reportCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {reportCopied ? '✅ रिपोर्ट कॉपी हो गई' : '📋 पटवारी बंटवारा रिपोर्ट कॉपी/शेयर करें'}
                  </button>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(patwariReportText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-2.5 text-xs font-extrabold text-emerald-200"
                  >
                    <Share2 className="w-4 h-4" />
                    WhatsApp पर रिपोर्ट भेजें
                  </a>
                </div>
              </div>
            )}

            {/* Plot Cutting Inputs (UNTOUCHED) */}
            {khet.action === 'cut_plots' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-800">
                  <div className="min-w-0 space-y-1">
                    <label className="block text-xs font-semibold text-slate-400">
                      रास्ता / गली (फुट)
                    </label>
                    <NumericInput
                      ariaLabel="रास्ता या गली (फुट)"
                      value={khet.roadFt}
                      min={0}
                      max={2000}
                      emitZeroOnEmpty
                      onChangeValue={(val) => update({ roadFt: Math.max(0, val) })}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                    {khet.roadFt > 0 && (
                      <MultiUnitStrip feet={khet.roadFt} karamFt={karamFt} compact />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <label className="block text-xs font-semibold text-slate-400">
                      पानी खाल (फुट)
                    </label>
                    <NumericInput
                      ariaLabel="पानी खाल (फुट)"
                      value={khet.khalFt}
                      min={0}
                      max={1000}
                      emitZeroOnEmpty
                      onChangeValue={(val) => update({ khalFt: Math.max(0, val) })}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                    {khet.khalFt > 0 && (
                      <MultiUnitStrip feet={khet.khalFt} karamFt={karamFt} compact />
                    )}
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-slate-400 mb-1">
                      प्लॉट साइज (गज़)
                    </label>
                    <NumericInput
                      ariaLabel="प्लॉट साइज (गज़)"
                      value={khet.plotGaj}
                      min={15}
                      max={25000}
                      onChangeValue={(val) => update({ plotGaj: Math.max(15, val) })}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                {/* Plot Cutting Summary */}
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
              </>
            )}
          </div>
        ) : (
          /* MULTI-CORNER (3 TO 8 CORNERS) PATWARI TRIANGULATION (UNTOUCHED) */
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
                      <NumericInput
                        ariaLabel={`भुजा ${CORNER_LABELS[idx]}–${nextLabel}`}
                        value={side}
                        min={1}
                        max={20000}
                        syncKey={khet.multiCorner.corners}
                        onChangeValue={(val) => updateSide(idx, val)}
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
                      <NumericInput
                        ariaLabel={`विकर्ण A–${CORNER_LABELS[idx + 2]}`}
                        value={diag}
                        min={1}
                        max={40000}
                        syncKey={khet.multiCorner.corners}
                        onChangeValue={(val) => updateDiagonal(idx, val)}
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
    </div>
  );
}
