import type {
  AreaBreakdown,
  BatwaraCutDirection,
  BatwaraKhalPosition,
  BatwaraLayoutMode,
  BatwaraSplitMode,
  BatwaraUnit,
  CustomKanalMarla,
  KhetState,
  MarlaStandard,
} from '../types/bhumi';
import { computeAreaBreakdown, formatPatwariString, SQFT_PER_GAJ } from './landMath';

export interface Rect2D {
  x: number;
  y: number;
  widthFt: number; // span along X (Length axis)
  heightFt: number; // span along Y (Width axis)
}

export interface LabeledRect2D extends Rect2D {
  id: string;
  label: string;
  orientation: 'horizontal' | 'vertical';
}

export interface BrotherPlotItem {
  index: number; // 0-based
  label: string; // Custom name or "हिस्सा 1"
  defaultLabel: string; // "हिस्सा 1"
  colorHex: string;
  colorInt: number;
  x: number; // origin X along field Length [0..L]
  y: number; // origin Y along field Width [0..W]
  spanXFt: number; // extent along X (Length axis)
  spanYFt: number; // extent along Y (Width axis)
  frontageFt: number; // edge touching the road
  depthFt: number; // depth perpendicular to road
  hasRoadAccess: boolean;
  hasKhalAccess: boolean;
  accessBadgeText: string;
  sqFt: number;
  sqGaj: number;
  weight: number;
  sharePct: number;
  row: 'single' | 'top' | 'bottom' | 'left_stack' | 'front_row';
  sideLabelHi: string;
  breakdown: AreaBreakdown;
  patwariStr: string;
  compactKms: string;
  requestedSqFt?: number;
}

export interface BatwaraLandPreset {
  id: string;
  label: string;
  shortLabel: string;
  lengthKaram: number;
  widthKaram: number;
}

/**
 * Exact 8 Standard Land Presets in exact order.
 * Verified at 1 Karam = 5.5 ft (marlaStd = 272.25 ft²).
 */
export const BATWARA_LAND_PRESETS: BatwaraLandPreset[] = [
  { id: '1_killa', label: '1 किल्ला (8 कनाल)', shortLabel: '1 किल्ला', lengthKaram: 40, widthKaram: 36 },
  { id: '3_4_killa', label: '¾ किल्ला (पौना किल्ला - 6 कनाल)', shortLabel: '¾ किल्ला (6 कनाल)', lengthKaram: 30, widthKaram: 36 },
  { id: 'half_killa', label: 'आधा किल्ला (4 कनाल)', shortLabel: 'आधा किल्ला (4 कनाल)', lengthKaram: 20, widthKaram: 36 },
  { id: '2_kanal', label: '2 कनाल (¼ किल्ला)', shortLabel: '2 कनाल (¼ किल्ला)', lengthKaram: 20, widthKaram: 18 },
  { id: '1_kanal', label: '1 कनाल (20 मरला)', shortLabel: '1 कनाल (20 मरला)', lengthKaram: 10, widthKaram: 18 },
  { id: '10_marla', label: '10 मरला (½ कनाल)', shortLabel: '10 मरला (½ कनाल)', lengthKaram: 10, widthKaram: 9 },
  { id: '5_marla', label: '5 मरला (¼ कनाल)', shortLabel: '5 मरला (¼ कनाल)', lengthKaram: 5, widthKaram: 9 },
  { id: '1_marla', label: '1 मरला (9 सरसाही)', shortLabel: '1 मरला (9 सरसाही)', lengthKaram: 3, widthKaram: 3 },
];

export interface BatwaraPlanResult {
  fieldLengthFt: number;
  fieldWidthFt: number;
  karamFt: number;
  roadFt: number;
  sideRoadEnabled: boolean;
  sideRoadFt: number;
  sideRoadOrientation: 'vertical' | 'horizontal';
  khalFt: number;
  layoutMode: BatwaraLayoutMode;
  khalPosition: BatwaraKhalPosition;
  cutDir: BatwaraCutDirection;
  splitMode: BatwaraSplitMode;
  shares: number;
  lengthDeductionsFt: number;
  widthDeductionsFt: number;
  grossSqFt: number;
  totalDeductionSqFt: number; // Exact Total_Area - Net_Partitionable_Area (zero corner double-counting)
  roadSqFt: number;
  sideRoadSqFt: number;
  khalSqFt: number;
  netSqFt: number;
  usableLengthFt: number;
  usableWidthFt: number;
  usableOriginXFt: number;
  usableOriginYFt: number;
  roadRects: LabeledRect2D[];
  khalRects: LabeledRect2D[];
  roadRect: Rect2D | null;
  sideRoadRect: Rect2D | null;
  khalRect: Rect2D | null;
  brothers: BrotherPlotItem[];
  allBrothersHaveRoad: boolean;
  allBrothersHaveKhal: boolean;
  sumBrothersSqFt: number;
  conservationPct: number;
  kmRequestedTotalSqFt: number;
  kmDiffSqFt: number;
}

// High-contrast distinct architectural palette for 20+ brothers
const BROTHER_PALETTE: Array<{ hex: string; int: number }> = [
  { hex: '#10b981', int: 0x10b981 }, // Emerald
  { hex: '#38bdf8', int: 0x38bdf8 }, // Sky
  { hex: '#f59e0b', int: 0xf59e0b }, // Amber
  { hex: '#a78bfa', int: 0xa78bfa }, // Violet
  { hex: '#f472b6', int: 0xf472b6 }, // Pink
  { hex: '#2dd4bf', int: 0x2dd4bf }, // Teal
  { hex: '#fb923c', int: 0xfb923c }, // Orange
  { hex: '#60a5fa', int: 0x60a5fa }, // Blue
  { hex: '#84cc16', int: 0x84cc16 }, // Lime
  { hex: '#e879f9', int: 0xe879f9 }, // Fuchsia
  { hex: '#22d3ee', int: 0x22d3ee }, // Cyan
  { hex: '#facc15', int: 0xfacc15 }, // Yellow
  { hex: '#fb7185', int: 0xfb7185 }, // Rose
  { hex: '#34d399', int: 0x34d399 }, // Mint
  { hex: '#818cf8', int: 0x818cf8 }, // Indigo
  { hex: '#c084fc', int: 0xc084fc }, // Purple
  { hex: '#4ade80', int: 0x4ade80 }, // Green
  { hex: '#fdba74', int: 0xfdba74 }, // Peach
  { hex: '#67e8f9', int: 0x67e8f9 }, // Aqua
  { hex: '#fca5a5', int: 0xfca5a5 }, // Coral
];

export function getKaramFeet(marlaStd: MarlaStandard): number {
  return marlaStd === 272.25 ? 5.5 : 5.0;
}

export function batwaraUnitToFt(val: number, unit: BatwaraUnit, karamFt: number): number {
  const safe = Number.isFinite(val) ? Math.max(0, val) : 0;
  if (unit === 'karam') return safe * karamFt;
  if (unit === 'gaj') return safe * 3;
  return safe;
}

export function ftToBatwaraUnit(ft: number, unit: BatwaraUnit, karamFt: number): number {
  const safe = Number.isFinite(ft) ? Math.max(0, ft) : 0;
  if (unit === 'karam') return karamFt > 0 ? safe / karamFt : 0;
  if (unit === 'gaj') return safe / 3;
  return safe;
}

export function batwaraUnitLabelHi(unit: BatwaraUnit): string {
  if (unit === 'karam') return 'करम';
  if (unit === 'gaj') return 'गज़';
  return 'फुट';
}

export function formatCleanNum(val: number, maxDecimals = 2): string {
  if (!Number.isFinite(val)) return '0';
  const rounded = Number(val.toFixed(maxDecimals));
  return String(rounded === 0 ? 0 : rounded);
}

/**
 * Compact Kanal-Marla-Sarsahi label for 3D/2D map overlays (e.g., "1क 9म 3स").
 */
export function formatCompactKMS(breakdown: AreaBreakdown): string {
  const totalKanal = breakdown.killaPart * 8 + breakdown.kanalPart;
  const parts: string[] = [];
  if (totalKanal > 0) parts.push(`${totalKanal}क`);
  if (breakdown.marlaPart > 0 || (totalKanal > 0 && breakdown.sarsahiPart > 0)) {
    parts.push(`${breakdown.marlaPart}म`);
  }
  if (breakdown.sarsahiPart > 0 || parts.length === 0) {
    parts.push(`${breakdown.sarsahiPart}स`);
  }
  return parts.join(' ');
}

/**
 * Full bold Kanal - Marla - Sarsahi string for Individual Brother Plot Cards.
 */
export function formatFullKMS(breakdown: AreaBreakdown): string {
  const totalKanal = breakdown.killaPart * 8 + breakdown.kanalPart;
  return `${totalKanal} कनाल · ${breakdown.marlaPart} मरला · ${breakdown.sarsahiPart} सरसाही`;
}

export const METERS_PER_FOOT = 0.3048;
export const CM_PER_FOOT = 30.48;

/**
 * Exact Tape-Measure Feet & Inches conversion with clean 12-inch rollover
 * (so 12.0 इंच never appears — e.g. 27.5 ft => "27 फुट 6 इंच", total "330 इंच").
 */
export function formatFeetInches(ft: number): {
  feetInt: number;
  inchesRem: number;
  totalInches: number;
  feetInchesLabel: string;
  totalInchesLabel: string;
} {
  const safeFt = Number.isFinite(ft) ? Math.max(0, ft) : 0;
  const roundedTotalInches = Math.round(safeFt * 12 * 10) / 10;
  let feetInt = Math.floor(roundedTotalInches / 12);
  let inchesRem = Number((roundedTotalInches - feetInt * 12).toFixed(1));
  if (inchesRem >= 12) {
    feetInt += Math.floor(inchesRem / 12);
    inchesRem = Number((inchesRem % 12).toFixed(1));
  }
  const inchesClean = inchesRem === 0 ? '0' : String(Number(inchesRem.toFixed(1)));
  const totalClean = Number(roundedTotalInches.toFixed(1)).toLocaleString('en-IN');
  return {
    feetInt,
    inchesRem,
    totalInches: roundedTotalInches,
    feetInchesLabel: `${feetInt} फुट ${inchesClean} इंच`,
    totalInchesLabel: `${totalClean} इंच`,
  };
}

/**
 * Exact international standard metric conversion (1 ft = 0.3048 m = 30.48 cm).
 */
export function formatMetersCm(ft: number): {
  meters: number;
  cm: number;
  label: string;
} {
  const safeFt = Number.isFinite(ft) ? Math.max(0, ft) : 0;
  const meters = safeFt * METERS_PER_FOOT;
  const cm = safeFt * CM_PER_FOOT;
  const mStr = meters.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const cmStr = cm.toLocaleString('en-IN', { maximumFractionDigits: 1 });
  return {
    meters,
    cm,
    label: `${mStr} मी (${cmStr} cm)`,
  };
}

export interface CompassEdgeDirs {
  top: string;
  bottom: string;
  right: string;
  left: string;
  horizAxisHi: string;
  vertAxisHi: string;
  isSwapped: boolean;
}

/**
 * Computes cardinal edge labels around the Killa map for 0°, 90°, 180°, 270° rotation.
 * Standard Murabba-bandi (0°): Horizontal = East↔West (220 ft / 40 करम), Vertical = North↔South (198 ft / 36 करम).
 */
export function getCompassEdgeDirs(rotationDeg = 0): CompassEdgeDirs {
  const norm = ((Math.round(rotationDeg / 90) * 90) % 360 + 360) % 360;
  if (norm === 90) {
    return {
      top: 'पश्चिम (W)',
      bottom: 'पूर्व (E)',
      right: 'उत्तर (N)',
      left: 'दक्षिण (S)',
      horizAxisHi: 'उत्तर ↔ दक्षिण',
      vertAxisHi: 'पूर्व ↔ पश्चिम',
      isSwapped: true,
    };
  }
  if (norm === 180) {
    return {
      top: 'दक्षिण (S)',
      bottom: 'उत्तर (N)',
      right: 'पश्चिम (W)',
      left: 'पूर्व (E)',
      horizAxisHi: 'पूर्व ↔ पश्चिम',
      vertAxisHi: 'उत्तर ↔ दक्षिण',
      isSwapped: false,
    };
  }
  if (norm === 270) {
    return {
      top: 'पूर्व (E)',
      bottom: 'पश्चिम (W)',
      right: 'दक्षिण (S)',
      left: 'उत्तर (N)',
      horizAxisHi: 'उत्तर ↔ दक्षिण',
      vertAxisHi: 'पूर्व ↔ पश्चिम',
      isSwapped: true,
    };
  }
  return {
    top: 'उत्तर (N)',
    bottom: 'दक्षिण (S)',
    right: 'पूर्व (E)',
    left: 'पश्चिम (W)',
    horizAxisHi: 'पूर्व ↔ पश्चिम',
    vertAxisHi: 'उत्तर ↔ दक्षिण',
    isSwapped: false,
  };
}

/**
 * Strips leading zeros (e.g. "011" -> "11", "005.5" -> "5.5") while preserving "0", "0.", and "".
 */
export function sanitizeNumericString(raw: string, allowDecimal = true): string {
  let cleaned = raw.replace(allowDecimal ? /[^0-9.]/g : /[^0-9]/g, '');
  if (allowDecimal) {
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      cleaned =
        cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
    }
  }
  if (cleaned === '') return '';
  if (cleaned.startsWith('.')) cleaned = '0' + cleaned;
  cleaned = cleaned.replace(/^0+(?=\d)/, '');
  return cleaned;
}

export function getCutDirectionLabelHi(dir: BatwaraCutDirection): string {
  switch (dir) {
    case 'deduct_length':
      return 'चौड़ाई की तरफ़ से (लंबाई घटेगी)';
    case 'center_road':
      return 'बीच से मुख्य गली (दोनों तरफ़ हिस्से)';
    case 'deduct_width':
    default:
      return 'लंबाई की तरफ़ से (चौड़ाई घटेगी)';
  }
}

export function getLayoutModeLabelHi(mode: BatwaraLayoutMode): string {
  switch (mode) {
    case 'center_spine':
      return 'बीच से रास्ता + खाल (दोनों तरफ़ प्लॉट)';
    case 'l_access':
      return 'कोना / साइड रास्ता + खाल (L-Access)';
    case 'front_parallel':
    default:
      return 'सीधा फ्रंट बंटवारा (सबके आगे रास्ता + खाल)';
  }
}

export function getKhalPositionLabelHi(pos: BatwaraKhalPosition): string {
  switch (pos) {
    case 'width_edge':
      return 'चौड़ाई की तरफ़ (दाईं बाउंड्री)';
    case 'length_edge':
      return 'लंबाई की तरफ़ (आगे बाउंड्री)';
    case 'opposite_edge':
      return 'विपरीत किनारे पर (पीछे की तरफ़)';
    case 'parallel_with_road':
    default:
      return 'रास्ते के साथ-साथ (हर भाई को खाल)';
  }
}

export function ensureRatiosLength(ratios: number[] | undefined, count: number): number[] {
  return Array.from({ length: count }, (_, idx) => {
    const v = ratios?.[idx];
    return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 1;
  });
}

export function ensureBrotherNamesLength(names: string[] | undefined, count: number): string[] {
  return Array.from({ length: count }, (_, idx) => {
    const raw = names?.[idx];
    return typeof raw === 'string' ? raw : '';
  });
}

export function ensureCustomKMLength(
  items: CustomKanalMarla[] | undefined,
  count: number,
  netSqFt: number,
  marlaStd: MarlaStandard,
): CustomKanalMarla[] {
  const defaultPerShareSqFt = count > 0 ? netSqFt / count : 0;
  const defBreakdown = computeAreaBreakdown(defaultPerShareSqFt, marlaStd);
  const defKanal = defBreakdown.killaPart * 8 + defBreakdown.kanalPart;
  const defMarla = Number((defBreakdown.marlaPart + defBreakdown.sarsahiPart / 9).toFixed(2));

  return Array.from({ length: count }, (_, idx) => {
    const existing = items?.[idx];
    if (
      existing &&
      typeof existing.kanal === 'number' &&
      Number.isFinite(existing.kanal) &&
      typeof existing.marla === 'number' &&
      Number.isFinite(existing.marla)
    ) {
      return {
        kanal: Math.max(0, existing.kanal),
        marla: Math.max(0, existing.marla),
      };
    }
    return { kanal: defKanal, marla: defMarla };
  });
}

/**
 * Checks whether a plot rectangle shares a positive-length boundary (or sits right across
 * a thin parallel water channel) with any strip in a list of road/khal strips.
 */
function rectTouchesAnyStrip(
  plot: Rect2D,
  strips: Rect2D[],
  toleranceFt = 0.08,
): boolean {
  if (strips.length === 0) return false;
  const px1 = plot.x;
  const px2 = plot.x + plot.widthFt;
  const py1 = plot.y;
  const py2 = plot.y + plot.heightFt;

  for (const s of strips) {
    const sx1 = s.x;
    const sx2 = s.x + s.widthFt;
    const sy1 = s.y;
    const sy2 = s.y + s.heightFt;

    const overlapX = Math.min(px2, sx2) - Math.max(px1, sx1);
    const overlapY = Math.min(py2, sy2) - Math.max(py1, sy1);

    // Touching along a horizontal edge (top or bottom)
    const touchesHorizontalEdge =
      overlapX > 0.25 && (Math.abs(py1 - sy2) <= toleranceFt || Math.abs(py2 - sy1) <= toleranceFt);
    // Touching along a vertical edge (left or right)
    const touchesVerticalEdge =
      overlapY > 0.25 && (Math.abs(px1 - sx2) <= toleranceFt || Math.abs(px2 - sx1) <= toleranceFt);

    if (touchesHorizontalEdge || touchesVerticalEdge) return true;
  }
  return false;
}

export function computeBatwaraPlan(
  khet: KhetState,
  marlaStd: MarlaStandard,
): BatwaraPlanResult {
  const L = Math.max(1, Number.isFinite(khet.lengthFt) ? khet.lengthFt : 220);
  const W = Math.max(1, Number.isFinite(khet.widthFt) ? khet.widthFt : 198);
  const karamFt = getKaramFeet(marlaStd);

  const cutDir: BatwaraCutDirection = khet.batwaraCutDir ?? 'deduct_width';
  const layoutMode: BatwaraLayoutMode =
    khet.batwaraLayoutMode ??
    (cutDir === 'center_road' ? 'center_spine' : 'front_parallel');
  const khalPosition: BatwaraKhalPosition = khet.khalPosition ?? 'parallel_with_road';
  const splitMode: BatwaraSplitMode = khet.batwaraSplitMode ?? 'equal';
  const shares = Math.max(
    2,
    Math.min(50, Math.round(Number.isFinite(khet.shares) ? khet.shares : 2)),
  );

  let roadFt = Math.max(0, Number.isFinite(khet.roadFt) ? khet.roadFt : 0);
  let khalFt = Math.max(0, Number.isFinite(khet.khalFt) ? khet.khalFt : 0);
  const sideRoadEnabled =
    layoutMode === 'l_access' ? true : Boolean(khet.sideRoadEnabled);
  let sideRoadFt = sideRoadEnabled
    ? Math.max(
        0,
        Number.isFinite(khet.sideRoadFt)
          ? (khet.sideRoadFt as number)
          : layoutMode === 'l_access'
            ? Math.min(roadFt > 0 ? roadFt : 11, L * 0.22)
            : 0,
      )
    : 0;

  // Clamp deductions cleanly so usable plot always stays >= 1 ft in both dimensions
  const clampPair = (a: number, b: number, maxSum: number): [number, number] => {
    if (a + b <= maxSum || a + b <= 0) return [a, b];
    const r = maxSum / (a + b);
    return [Number((a * r).toFixed(4)), Number((b * r).toFixed(4))];
  };

  let usableOriginXFt = 0;
  let usableOriginYFt = 0;
  let lengthDeductionsFt = 0;
  let widthDeductionsFt = 0;

  const roadRects: LabeledRect2D[] = [];
  const khalRects: LabeledRect2D[] = [];

  const roadLabelText = (prefix: string, ft: number) =>
    `${prefix} ${formatCleanNum(ft, 1)} ft (${formatCleanNum(ft / karamFt, 1)} करम)`;
  const khalLabelText = (ft: number) =>
    `खाल ${formatCleanNum(ft, 1)} ft (${formatCleanNum(ft / karamFt, 1)} करम)`;

  const sideRoadOrientation: 'vertical' | 'horizontal' =
    layoutMode === 'front_parallel' && cutDir === 'deduct_length' ? 'horizontal' : 'vertical';

  // Determine exact deductions and strip placements per Smart Panchayat Layout Mode
  if (layoutMode === 'front_parallel') {
    if (cutDir === 'deduct_length') {
      // Main Road runs vertically along Left edge (deducts from Length)
      // Optional Side Road runs horizontally along Front/Bottom edge (deducts from Width)
      let lenKhal = 0;
      let widKhal = 0;
      if (khalPosition === 'length_edge') {
        widKhal = khalFt;
      } else {
        // parallel_with_road, width_edge, opposite_edge all deduct from Length
        lenKhal = khalFt;
      }

      [roadFt, lenKhal] = clampPair(roadFt, lenKhal, Math.max(0, L - 1));
      [sideRoadFt, widKhal] = clampPair(sideRoadFt, widKhal, Math.max(0, W - 1));
      khalFt = khalPosition === 'length_edge' ? widKhal : lenKhal;

      lengthDeductionsFt = roadFt + lenKhal;
      widthDeductionsFt = sideRoadFt + widKhal;

      const netL = Math.max(0, L - lengthDeductionsFt);
      const netW = Math.max(0, W - widthDeductionsFt);

      // Left main vertical road
      if (roadFt > 0) {
        roadRects.push({
          id: 'main-road',
          x: 0,
          y: 0,
          widthFt: roadFt,
          heightFt: W,
          label: roadLabelText('रास्ता', roadFt),
          orientation: 'vertical',
        });
      }
      // Optional bottom side road
      if (sideRoadFt > 0) {
        roadRects.push({
          id: 'side-road',
          x: roadFt,
          y: W - sideRoadFt,
          widthFt: Math.max(0, L - roadFt),
          heightFt: sideRoadFt,
          label: roadLabelText('साइड गली', sideRoadFt),
          orientation: 'horizontal',
        });
      }

      // Khal placement
      if (khalFt > 0) {
        if (khalPosition === 'parallel_with_road') {
          khalRects.push({
            id: 'khal-parallel',
            x: roadFt,
            y: 0,
            widthFt: khalFt,
            heightFt: netW,
            label: khalLabelText(khalFt),
            orientation: 'vertical',
          });
          usableOriginXFt = roadFt + khalFt;
          usableOriginYFt = 0;
        } else if (khalPosition === 'opposite_edge' || khalPosition === 'width_edge') {
          khalRects.push({
            id: 'khal-right',
            x: L - khalFt,
            y: 0,
            widthFt: khalFt,
            heightFt: netW,
            label: khalLabelText(khalFt),
            orientation: 'vertical',
          });
          usableOriginXFt = roadFt;
          usableOriginYFt = 0;
        } else {
          // length_edge -> top horizontal boundary
          khalRects.push({
            id: 'khal-top',
            x: roadFt,
            y: 0,
            widthFt: netL,
            heightFt: khalFt,
            label: khalLabelText(khalFt),
            orientation: 'horizontal',
          });
          usableOriginXFt = roadFt;
          usableOriginYFt = khalFt;
        }
      } else {
        usableOriginXFt = roadFt;
        usableOriginYFt = 0;
      }
    } else {
      // Main Road runs horizontally along Front/Bottom edge (deducts from Width)
      // Optional Side Road runs vertically along Left edge (deducts from Length)
      let lenKhal = 0;
      let widKhal = 0;
      if (khalPosition === 'width_edge') {
        lenKhal = khalFt;
      } else {
        // parallel_with_road, length_edge, opposite_edge all deduct from Width
        widKhal = khalFt;
      }

      [sideRoadFt, lenKhal] = clampPair(sideRoadFt, lenKhal, Math.max(0, L - 1));
      [roadFt, widKhal] = clampPair(roadFt, widKhal, Math.max(0, W - 1));
      khalFt = khalPosition === 'width_edge' ? lenKhal : widKhal;

      lengthDeductionsFt = sideRoadFt + lenKhal;
      widthDeductionsFt = roadFt + widKhal;

      const netL = Math.max(0, L - lengthDeductionsFt);
      const netW = Math.max(0, W - widthDeductionsFt);

      // Optional left side road
      if (sideRoadFt > 0) {
        roadRects.push({
          id: 'side-road',
          x: 0,
          y: 0,
          widthFt: sideRoadFt,
          heightFt: W,
          label: roadLabelText('साइड गली', sideRoadFt),
          orientation: 'vertical',
        });
      }
      // Front main horizontal road
      if (roadFt > 0) {
        roadRects.push({
          id: 'main-road',
          x: sideRoadFt,
          y: W - roadFt,
          widthFt: Math.max(0, L - sideRoadFt - lenKhal),
          heightFt: roadFt,
          label: roadLabelText('रास्ता', roadFt),
          orientation: 'horizontal',
        });
      }

      // Khal placement
      if (khalFt > 0) {
        if (khalPosition === 'parallel_with_road' || khalPosition === 'length_edge') {
          khalRects.push({
            id: 'khal-parallel',
            x: sideRoadFt,
            y: W - roadFt - khalFt,
            widthFt: netL,
            heightFt: khalFt,
            label: khalLabelText(khalFt),
            orientation: 'horizontal',
          });
          usableOriginXFt = sideRoadFt;
          usableOriginYFt = 0;
        } else if (khalPosition === 'opposite_edge') {
          khalRects.push({
            id: 'khal-opposite',
            x: sideRoadFt,
            y: 0,
            widthFt: netL,
            heightFt: khalFt,
            label: khalLabelText(khalFt),
            orientation: 'horizontal',
          });
          usableOriginXFt = sideRoadFt;
          usableOriginYFt = khalFt;
        } else {
          // width_edge -> right edge
          khalRects.push({
            id: 'khal-right',
            x: L - khalFt,
            y: 0,
            widthFt: khalFt,
            heightFt: W,
            label: khalLabelText(khalFt),
            orientation: 'vertical',
          });
          usableOriginXFt = sideRoadFt;
          usableOriginYFt = 0;
        }
      } else {
        usableOriginXFt = sideRoadFt;
        usableOriginYFt = 0;
      }
      void netW;
    }
  } else if (layoutMode === 'center_spine') {
    // MODE 2: Central Spine (Road + Khal down the middle, brothers on both Top & Bottom sides!)
    let lenKhal = 0;
    let widKhal = 0;
    if (khalPosition === 'width_edge') {
      lenKhal = khalFt;
    } else {
      widKhal = khalFt;
    }

    [sideRoadFt, lenKhal] = clampPair(sideRoadFt, lenKhal, Math.max(0, L - 1));
    [roadFt, widKhal] = clampPair(roadFt, widKhal, Math.max(0, W - 1));
    khalFt = khalPosition === 'width_edge' ? lenKhal : widKhal;

    lengthDeductionsFt = sideRoadFt + lenKhal;
    widthDeductionsFt = roadFt + widKhal;
    usableOriginXFt = sideRoadFt;
    usableOriginYFt = khalPosition === 'opposite_edge' ? khalFt / 2 : 0;

    if (sideRoadFt > 0) {
      roadRects.push({
        id: 'side-road',
        x: 0,
        y: 0,
        widthFt: sideRoadFt,
        heightFt: W,
        label: roadLabelText('साइड गली', sideRoadFt),
        orientation: 'vertical',
      });
    }
    if (khalFt > 0 && khalPosition === 'width_edge') {
      khalRects.push({
        id: 'khal-right',
        x: L - khalFt,
        y: 0,
        widthFt: khalFt,
        heightFt: W,
        label: khalLabelText(khalFt),
        orientation: 'vertical',
      });
    }
  } else {
    // MODE 3: L-Access (Main horizontal road along bottom + vertical internal L-road along left)
    // Both legs carry parallel Water Khal when khalPosition === 'parallel_with_road' so EVERY brother
    // (both left-stack inner plots and bottom-row front plots) gets direct Road + Khal access!
    const sideLegKhal = khalPosition === 'parallel_with_road' ? khalFt : 0;
    const rightEdgeKhal = khalPosition === 'width_edge' ? khalFt : 0;
    const bottomLegKhal =
      khalPosition === 'parallel_with_road' || khalPosition === 'length_edge' ? khalFt : 0;
    const topEdgeKhal = khalPosition === 'opposite_edge' ? khalFt : 0;

    const totalLenK = sideLegKhal + rightEdgeKhal;
    const totalWidK = bottomLegKhal + topEdgeKhal;

    const [cSideRoad, cLenK] = clampPair(sideRoadFt, totalLenK, Math.max(0, L - 1));
    const [cMainRoad, cWidK] = clampPair(roadFt, totalWidK, Math.max(0, W - 1));

    sideRoadFt = cSideRoad;
    roadFt = cMainRoad;

    const effSideKhal = khalPosition === 'parallel_with_road' ? cLenK : 0;
    const effRightKhal = khalPosition === 'width_edge' ? cLenK : 0;
    const effBottomKhal =
      khalPosition === 'parallel_with_road' || khalPosition === 'length_edge' ? cWidK : 0;
    const effTopKhal = khalPosition === 'opposite_edge' ? cWidK : 0;

    lengthDeductionsFt = sideRoadFt + effSideKhal + effRightKhal;
    widthDeductionsFt = roadFt + effBottomKhal + effTopKhal;

    usableOriginXFt = sideRoadFt + effSideKhal;
    usableOriginYFt = effTopKhal;

    const netL = Math.max(0, L - lengthDeductionsFt);
    const netW = Math.max(0, W - widthDeductionsFt);

    // L-Road Vertical Left Leg
    if (sideRoadFt > 0) {
      roadRects.push({
        id: 'l-side-road',
        x: 0,
        y: 0,
        widthFt: sideRoadFt,
        heightFt: W,
        label: roadLabelText('L-रास्ता', sideRoadFt),
        orientation: 'vertical',
      });
    }
    // L-Road Horizontal Bottom Main Leg
    if (roadFt > 0) {
      roadRects.push({
        id: 'l-main-road',
        x: sideRoadFt,
        y: W - roadFt,
        widthFt: Math.max(0, L - sideRoadFt - effRightKhal),
        heightFt: roadFt,
        label: roadLabelText('मुख्य रास्ता', roadFt),
        orientation: 'horizontal',
      });
    }

    // L-Khal Channels
    if (effSideKhal > 0) {
      khalRects.push({
        id: 'khal-l-vertical',
        x: sideRoadFt,
        y: effTopKhal,
        widthFt: effSideKhal,
        heightFt: netW + effBottomKhal,
        label: khalLabelText(effSideKhal),
        orientation: 'vertical',
      });
    }
    if (effBottomKhal > 0) {
      khalRects.push({
        id: 'khal-l-horizontal',
        x: sideRoadFt + effSideKhal,
        y: W - roadFt - effBottomKhal,
        widthFt: netL,
        heightFt: effBottomKhal,
        label: khalLabelText(effBottomKhal),
        orientation: 'horizontal',
      });
    }
    if (effTopKhal > 0) {
      khalRects.push({
        id: 'khal-top',
        x: sideRoadFt,
        y: 0,
        widthFt: netL,
        heightFt: effTopKhal,
        label: khalLabelText(effTopKhal),
        orientation: 'horizontal',
      });
    }
    if (effRightKhal > 0) {
      khalRects.push({
        id: 'khal-right',
        x: L - effRightKhal,
        y: 0,
        widthFt: effRightKhal,
        heightFt: W,
        label: khalLabelText(effRightKhal),
        orientation: 'vertical',
      });
    }
  }

  // Strict Patwari Accounting Formulas (zero double-counting of corner overlaps!)
  const grossSqFt = L * W;
  const usableLengthFt = Math.max(0, L - lengthDeductionsFt);
  const usableWidthFt = Math.max(0, W - widthDeductionsFt);
  const netSqFt = Math.max(0, usableLengthFt * usableWidthFt);
  const totalDeductionSqFt = Math.max(0, grossSqFt - netSqFt);

  // Determine share weights & Kanal-Marla totals
  const kanalSqFt = marlaStd * 20;
  let weights: number[] = [];
  let requestedSqFts: number[] | undefined;
  let kmRequestedTotalSqFt = netSqFt;
  let kmDiffSqFt = 0;

  if (splitMode === 'custom_ratio') {
    weights = ensureRatiosLength(khet.customRatios, shares);
  } else if (splitMode === 'custom_km') {
    const kmList = ensureCustomKMLength(khet.customKanalMarla, shares, netSqFt, marlaStd);
    requestedSqFts = kmList.map((item) => Math.max(0, item.kanal * kanalSqFt + item.marla * marlaStd));
    kmRequestedTotalSqFt = requestedSqFts.reduce((acc, v) => acc + v, 0);
    kmDiffSqFt = netSqFt - kmRequestedTotalSqFt;
    if (kmRequestedTotalSqFt > 0) {
      weights = requestedSqFts.map((v) => (v > 0 ? v : 0.0001));
    } else {
      weights = Array.from({ length: shares }, () => 1);
    }
  } else {
    weights = Array.from({ length: shares }, () => 1);
  }

  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || shares;
  const customNames = khet.brotherNames ?? [];
  const getBrotherLabel = (idx: number) => {
    const trimmed = customNames[idx]?.trim();
    return trimmed ? trimmed : `हिस्सा ${idx + 1}`;
  };

  // Place Center Spine road & parallel Khal now that topDepth is known from weights
  const topCount = Math.ceil(shares / 2);
  const topWeightSum = weights.slice(0, topCount).reduce((a, b) => a + b, 0) || 1;
  const bottomWeightSum = weights.slice(topCount).reduce((a, b) => a + b, 0) || 0;

  let centerTopDepth = 0;
  let centerBottomDepth = 0;
  let centerSpineStartY = 0;
  let centerSpineTotalH = 0;

  if (layoutMode === 'center_spine') {
    centerTopDepth = usableWidthFt * (topWeightSum / totalWeight);
    centerBottomDepth = Math.max(0, usableWidthFt - centerTopDepth);

    if (khalPosition === 'parallel_with_road' && khalFt > 0) {
      // Split khal into two neat parallel channels hugging both sides of the central road
      // Total khal width = khalFt/2 + khalFt/2 = exact khalFt -> EVERY brother on BOTH sides touches Khal + Road!
      const halfKhal = khalFt / 2;
      centerSpineStartY = centerTopDepth;
      centerSpineTotalH = roadFt + khalFt;

      khalRects.push({
        id: 'khal-spine-top',
        x: usableOriginXFt,
        y: centerSpineStartY,
        widthFt: usableLengthFt,
        heightFt: halfKhal,
        label: khalLabelText(halfKhal),
        orientation: 'horizontal',
      });
      if (roadFt > 0) {
        roadRects.push({
          id: 'main-road-spine',
          x: usableOriginXFt,
          y: centerSpineStartY + halfKhal,
          widthFt: usableLengthFt,
          heightFt: roadFt,
          label: roadLabelText('मुख्य गली', roadFt),
          orientation: 'horizontal',
        });
      }
      khalRects.push({
        id: 'khal-spine-bottom',
        x: usableOriginXFt,
        y: centerSpineStartY + halfKhal + roadFt,
        widthFt: usableLengthFt,
        heightFt: halfKhal,
        label: khalLabelText(halfKhal),
        orientation: 'horizontal',
      });
    } else {
      centerSpineStartY = usableOriginYFt + centerTopDepth;
      centerSpineTotalH = roadFt;
      if (roadFt > 0) {
        roadRects.push({
          id: 'main-road-spine',
          x: usableOriginXFt,
          y: centerSpineStartY,
          widthFt: usableLengthFt,
          heightFt: roadFt,
          label: roadLabelText('मुख्य गली', roadFt),
          orientation: 'horizontal',
        });
      }
      if (khalFt > 0 && khalPosition === 'opposite_edge') {
        const halfKhal = khalFt / 2;
        khalRects.push({
          id: 'khal-opp-top',
          x: usableOriginXFt,
          y: 0,
          widthFt: usableLengthFt,
          heightFt: halfKhal,
          label: khalLabelText(halfKhal),
          orientation: 'horizontal',
        });
        khalRects.push({
          id: 'khal-opp-bottom',
          x: usableOriginXFt,
          y: W - halfKhal,
          widthFt: usableLengthFt,
          heightFt: halfKhal,
          label: khalLabelText(halfKhal),
          orientation: 'horizontal',
        });
      } else if (khalFt > 0 && khalPosition === 'length_edge') {
        khalRects.push({
          id: 'khal-bottom-edge',
          x: usableOriginXFt,
          y: W - khalFt,
          widthFt: usableLengthFt,
          heightFt: khalFt,
          label: khalLabelText(khalFt),
          orientation: 'horizontal',
        });
      }
    }
  }

  // Helper to evaluate geometric Road & Khal access for any brother plot
  // Note: when Khal runs parallel right between a plot and the road, the plot directly accesses the road across the thin khal (culvert/puliya),
  // so we allow tolerance = khalFt + 0.15 when parallel_with_road is active.
  const evaluateAccess = (
    plotRect: Rect2D,
  ): { hasRoadAccess: boolean; hasKhalAccess: boolean; accessBadgeText: string } => {
    const roadTol = khalPosition === 'parallel_with_road' ? khalFt + 0.15 : 0.15;
    const hasRoadAccess = roadFt > 0 || sideRoadFt > 0
      ? rectTouchesAnyStrip(plotRect, roadRects, roadTol)
      : false;
    const hasKhalAccess = khalFt > 0 ? rectTouchesAnyStrip(plotRect, khalRects, 0.15) : false;

    let accessBadgeText = '✅ सीधा प्लॉट बंटवारा';
    if (hasRoadAccess && hasKhalAccess) {
      accessBadgeText = '✅ रास्ता + खाल दोनों लगे हैं';
    } else if (hasRoadAccess && khalFt <= 0) {
      accessBadgeText = '✅ रास्ता लगा है (खाल 0 ft)';
    } else if (hasRoadAccess && !hasKhalAccess) {
      accessBadgeText = '✅ रास्ता लगा · खाल किनारे पर';
    } else if (!hasRoadAccess && hasKhalAccess) {
      accessBadgeText = '✅ पानी खाल लगा है';
    }
    return { hasRoadAccess, hasKhalAccess, accessBadgeText };
  };

  // Partition brothers cleanly with 100.00% area conservation
  const brothers: BrotherPlotItem[] = [];

  if (layoutMode === 'front_parallel') {
    if (cutDir === 'deduct_length') {
      // Horizontal slices stacked top-to-bottom along Y, each facing the vertical Left Road
      let cursorY = usableOriginYFt;
      for (let i = 0; i < shares; i++) {
        const frac = weights[i] / totalWeight;
        const isLast = i === shares - 1;
        const spanY = isLast
          ? Math.max(0, usableOriginYFt + usableWidthFt - cursorY)
          : usableWidthFt * frac;
        const spanX = usableLengthFt;
        const sqFt = spanX * spanY;
        const breakdown = computeAreaBreakdown(sqFt, marlaStd);
        const pal = BROTHER_PALETTE[i % BROTHER_PALETTE.length];
        const rect: Rect2D = { x: usableOriginXFt, y: cursorY, widthFt: spanX, heightFt: spanY };
        const access = evaluateAccess(rect);

        brothers.push({
          index: i,
          label: getBrotherLabel(i),
          defaultLabel: `हिस्सा ${i + 1}`,
          colorHex: pal.hex,
          colorInt: pal.int,
          x: rect.x,
          y: rect.y,
          spanXFt: spanX,
          spanYFt: spanY,
          frontageFt: spanY,
          depthFt: spanX,
          ...access,
          sqFt,
          sqGaj: sqFt / SQFT_PER_GAJ,
          weight: weights[i],
          sharePct: netSqFt > 0 ? (sqFt / netSqFt) * 100 : frac * 100,
          row: 'single',
          sideLabelHi: i < Math.ceil(shares / 2) ? 'बायां हिस्सा' : 'दायां हिस्सा',
          breakdown,
          patwariStr: formatPatwariString(breakdown),
          compactKms: formatCompactKMS(breakdown),
          requestedSqFt: requestedSqFts?.[i],
        });
        cursorY += spanY;
      }
    } else {
      // Vertical slices side-by-side along X, each facing the Front Road (+ parallel Khal)
      let cursorX = usableOriginXFt;
      for (let i = 0; i < shares; i++) {
        const frac = weights[i] / totalWeight;
        const isLast = i === shares - 1;
        const spanX = isLast
          ? Math.max(0, usableOriginXFt + usableLengthFt - cursorX)
          : usableLengthFt * frac;
        const spanY = usableWidthFt;
        const sqFt = spanX * spanY;
        const breakdown = computeAreaBreakdown(sqFt, marlaStd);
        const pal = BROTHER_PALETTE[i % BROTHER_PALETTE.length];
        const rect: Rect2D = { x: cursorX, y: usableOriginYFt, widthFt: spanX, heightFt: spanY };
        const access = evaluateAccess(rect);

        brothers.push({
          index: i,
          label: getBrotherLabel(i),
          defaultLabel: `हिस्सा ${i + 1}`,
          colorHex: pal.hex,
          colorInt: pal.int,
          x: rect.x,
          y: rect.y,
          spanXFt: spanX,
          spanYFt: spanY,
          frontageFt: spanX,
          depthFt: spanY,
          ...access,
          sqFt,
          sqGaj: sqFt / SQFT_PER_GAJ,
          weight: weights[i],
          sharePct: netSqFt > 0 ? (sqFt / netSqFt) * 100 : frac * 100,
          row: 'single',
          sideLabelHi: i < Math.ceil(shares / 2) ? 'बायां हिस्सा' : 'दायां हिस्सा',
          breakdown,
          patwariStr: formatPatwariString(breakdown),
          compactKms: formatCompactKMS(breakdown),
          requestedSqFt: requestedSqFts?.[i],
        });
        cursorX += spanX;
      }
    }
  } else if (layoutMode === 'center_spine') {
    // Top Row (facing central spine on bottom)
    let cursorXTop = usableOriginXFt;
    for (let i = 0; i < topCount; i++) {
      const isLastInRow = i === topCount - 1;
      const rowFrac = weights[i] / topWeightSum;
      const spanX = isLastInRow
        ? Math.max(0, usableOriginXFt + usableLengthFt - cursorXTop)
        : usableLengthFt * rowFrac;
      const spanY = centerTopDepth;
      const sqFt = spanX * spanY;
      const breakdown = computeAreaBreakdown(sqFt, marlaStd);
      const pal = BROTHER_PALETTE[i % BROTHER_PALETTE.length];
      const rect: Rect2D = { x: cursorXTop, y: usableOriginYFt, widthFt: spanX, heightFt: spanY };
      const access = evaluateAccess(rect);

      brothers.push({
        index: i,
        label: getBrotherLabel(i),
        defaultLabel: `हिस्सा ${i + 1}`,
        colorHex: pal.hex,
        colorInt: pal.int,
        x: rect.x,
        y: rect.y,
        spanXFt: spanX,
        spanYFt: spanY,
        frontageFt: spanX,
        depthFt: spanY,
        ...access,
        sqFt,
        sqGaj: sqFt / SQFT_PER_GAJ,
        weight: weights[i],
        sharePct: netSqFt > 0 ? (sqFt / netSqFt) * 100 : (weights[i] / totalWeight) * 100,
        row: 'top',
        sideLabelHi: 'बायां हिस्सा',
        breakdown,
        patwariStr: formatPatwariString(breakdown),
        compactKms: formatCompactKMS(breakdown),
        requestedSqFt: requestedSqFts?.[i],
      });
      cursorXTop += spanX;
    }

    // Bottom Row (facing central spine on top)
    let cursorXBottom = usableOriginXFt;
    const bottomY = centerSpineStartY + centerSpineTotalH;
    const bottomCount = shares - topCount;
    for (let j = 0; j < bottomCount; j++) {
      const i = topCount + j;
      const isLastInRow = j === bottomCount - 1;
      const rowFrac = bottomWeightSum > 0 ? weights[i] / bottomWeightSum : 1 / bottomCount;
      const spanX = isLastInRow
        ? Math.max(0, usableOriginXFt + usableLengthFt - cursorXBottom)
        : usableLengthFt * rowFrac;
      const spanY = centerBottomDepth;
      const sqFt = spanX * spanY;
      const breakdown = computeAreaBreakdown(sqFt, marlaStd);
      const pal = BROTHER_PALETTE[i % BROTHER_PALETTE.length];
      const rect: Rect2D = { x: cursorXBottom, y: bottomY, widthFt: spanX, heightFt: spanY };
      const access = evaluateAccess(rect);

      brothers.push({
        index: i,
        label: getBrotherLabel(i),
        defaultLabel: `हिस्सा ${i + 1}`,
        colorHex: pal.hex,
        colorInt: pal.int,
        x: rect.x,
        y: rect.y,
        spanXFt: spanX,
        spanYFt: spanY,
        frontageFt: spanX,
        depthFt: spanY,
        ...access,
        sqFt,
        sqGaj: sqFt / SQFT_PER_GAJ,
        weight: weights[i],
        sharePct: netSqFt > 0 ? (sqFt / netSqFt) * 100 : (weights[i] / totalWeight) * 100,
        row: 'bottom',
        sideLabelHi: 'दायां हिस्सा',
        breakdown,
        patwariStr: formatPatwariString(breakdown),
        compactKms: formatCompactKMS(breakdown),
        requestedSqFt: requestedSqFts?.[i],
      });
      cursorXBottom += spanX;
    }
  } else {
    // MODE 3: L-Access (Zero landlocked plots!)
    // Upper Zone: leftCount brothers stacked horizontally (every plot touches Left Vertical L-Road + Khal)
    // Lower Zone: frontCount brothers side-by-side vertically (every plot touches Bottom Horizontal Main Road + Khal)
    const leftCount = Math.ceil(shares / 2);
    const frontCount = shares - leftCount;
    const leftWeightSum = weights.slice(0, leftCount).reduce((a, b) => a + b, 0) || 1;
    const frontWeightSum = weights.slice(leftCount).reduce((a, b) => a + b, 0) || 0;

    const upperZoneH = usableWidthFt * (leftWeightSum / totalWeight);
    const lowerZoneH = Math.max(0, usableWidthFt - upperZoneH);

    // Upper Zone (Left-Access Stack)
    let cursorY = usableOriginYFt;
    for (let i = 0; i < leftCount; i++) {
      const isLastInZone = i === leftCount - 1;
      const zoneFrac = weights[i] / leftWeightSum;
      const spanY = isLastInZone
        ? Math.max(0, usableOriginYFt + upperZoneH - cursorY)
        : upperZoneH * zoneFrac;
      const spanX = usableLengthFt;
      const sqFt = spanX * spanY;
      const breakdown = computeAreaBreakdown(sqFt, marlaStd);
      const pal = BROTHER_PALETTE[i % BROTHER_PALETTE.length];
      const rect: Rect2D = { x: usableOriginXFt, y: cursorY, widthFt: spanX, heightFt: spanY };
      const access = evaluateAccess(rect);

      brothers.push({
        index: i,
        label: getBrotherLabel(i),
        defaultLabel: `हिस्सा ${i + 1}`,
        colorHex: pal.hex,
        colorInt: pal.int,
        x: rect.x,
        y: rect.y,
        spanXFt: spanX,
        spanYFt: spanY,
        frontageFt: spanY, // frontage along left vertical L-road
        depthFt: spanX,
        ...access,
        sqFt,
        sqGaj: sqFt / SQFT_PER_GAJ,
        weight: weights[i],
        sharePct: netSqFt > 0 ? (sqFt / netSqFt) * 100 : (weights[i] / totalWeight) * 100,
        row: 'left_stack',
        sideLabelHi: 'बायां हिस्सा (L-साइड)',
        breakdown,
        patwariStr: formatPatwariString(breakdown),
        compactKms: formatCompactKMS(breakdown),
        requestedSqFt: requestedSqFts?.[i],
      });
      cursorY += spanY;
    }

    // Lower Zone (Front-Access Row along bottom Main Road + Khal)
    let cursorX = usableOriginXFt;
    const lowerOriginY = usableOriginYFt + upperZoneH;
    for (let j = 0; j < frontCount; j++) {
      const i = leftCount + j;
      const isLastInZone = j === frontCount - 1;
      const zoneFrac = frontWeightSum > 0 ? weights[i] / frontWeightSum : 1 / frontCount;
      const spanX = isLastInZone
        ? Math.max(0, usableOriginXFt + usableLengthFt - cursorX)
        : usableLengthFt * zoneFrac;
      const spanY = lowerZoneH;
      const sqFt = spanX * spanY;
      const breakdown = computeAreaBreakdown(sqFt, marlaStd);
      const pal = BROTHER_PALETTE[i % BROTHER_PALETTE.length];
      const rect: Rect2D = { x: cursorX, y: lowerOriginY, widthFt: spanX, heightFt: spanY };
      const access = evaluateAccess(rect);

      brothers.push({
        index: i,
        label: getBrotherLabel(i),
        defaultLabel: `हिस्सा ${i + 1}`,
        colorHex: pal.hex,
        colorInt: pal.int,
        x: rect.x,
        y: rect.y,
        spanXFt: spanX,
        spanYFt: spanY,
        frontageFt: spanX, // frontage along bottom main road
        depthFt: spanY,
        ...access,
        sqFt,
        sqGaj: sqFt / SQFT_PER_GAJ,
        weight: weights[i],
        sharePct: netSqFt > 0 ? (sqFt / netSqFt) * 100 : (weights[i] / totalWeight) * 100,
        row: 'front_row',
        sideLabelHi: 'दायां हिस्सा (फ्रंट)',
        breakdown,
        patwariStr: formatPatwariString(breakdown),
        compactKms: formatCompactKMS(breakdown),
        requestedSqFt: requestedSqFts?.[i],
      });
      cursorX += spanX;
    }
  }

  const sumBrothersSqFt = brothers.reduce((acc, b) => acc + b.sqFt, 0);
  const conservationPct = netSqFt > 0 ? (sumBrothersSqFt / netSqFt) * 100 : 100;
  const allBrothersHaveRoad = brothers.length > 0 && brothers.every((b) => b.hasRoadAccess);
  const allBrothersHaveKhal = brothers.length > 0 && brothers.every((b) => b.hasKhalAccess);

  const roadSqFt = roadRects.reduce((acc, r) => acc + r.widthFt * r.heightFt, 0);
  const khalSqFt = khalRects.reduce((acc, k) => acc + k.widthFt * k.heightFt, 0);
  const sideRoadSqFt =
    roadRects.length > 1 ? roadRects[0].widthFt * roadRects[0].heightFt : 0;

  return {
    fieldLengthFt: L,
    fieldWidthFt: W,
    karamFt,
    roadFt,
    sideRoadEnabled,
    sideRoadFt,
    sideRoadOrientation,
    khalFt,
    layoutMode,
    khalPosition,
    cutDir,
    splitMode,
    shares,
    lengthDeductionsFt,
    widthDeductionsFt,
    grossSqFt,
    totalDeductionSqFt,
    roadSqFt,
    sideRoadSqFt,
    khalSqFt,
    netSqFt,
    usableLengthFt,
    usableWidthFt,
    usableOriginXFt,
    usableOriginYFt,
    roadRects,
    khalRects,
    roadRect: roadRects[0] ?? null,
    sideRoadRect: roadRects[1] ?? null,
    khalRect: khalRects[0] ?? null,
    brothers,
    allBrothersHaveRoad,
    allBrothersHaveKhal,
    sumBrothersSqFt,
    conservationPct,
    kmRequestedTotalSqFt,
    kmDiffSqFt,
  };
}

export function buildPatwariParchiText(
  plan: BatwaraPlanResult,
  khet: KhetState,
  marlaStd: MarlaStandard,
): string {
  const stdName =
    marlaStd === 272.25
      ? 'गांव / पटवारी (1 करम = 5.5 ft · 272.25 ft²/मरला)'
      : 'शहरी / HSVP (1 करम = 5 ft · 225 ft²/मरला)';
  const grossBreak = computeAreaBreakdown(plan.grossSqFt, marlaStd);
  const netBreak = computeAreaBreakdown(plan.netSqFt, marlaStd);
  const dedBreak = computeAreaBreakdown(plan.totalDeductionSqFt, marlaStd);

  const lines: string[] = [
    `📜 Bhumi-AI स्मार्ट पंचायत बंटवारा पर्ची`,
    `मानक: ${stdName}`,
    `लेआउट मोड: ${getLayoutModeLabelHi(plan.layoutMode)}`,
    `खाल स्थिति: ${getKhalPositionLabelHi(plan.khalPosition)}`,
  ];

  if (khet.killaKhasraNo?.trim()) {
    lines.push(`खसरा / किल्ला नंबर: ${khet.killaKhasraNo.trim()}`);
  }

  lines.push(
    `कुल खेत साइज: ${formatCleanNum(plan.fieldLengthFt, 2)} × ${formatCleanNum(plan.fieldWidthFt, 2)} फुट (${formatCleanNum(plan.fieldLengthFt / plan.karamFt, 2)} × ${formatCleanNum(plan.fieldWidthFt / plan.karamFt, 2)} करम)`,
    `कुल रकबा: ${formatPatwariString(grossBreak)} (${grossBreak.sqGaj.toFixed(2)} वर्ग गज़ / ${Math.round(plan.grossSqFt).toLocaleString('en-IN')} ft²)`,
    `मुख्य रास्ता: ${formatCleanNum(plan.roadFt, 2)} ft (${formatCleanNum(plan.roadFt / plan.karamFt, 2)} करम)${plan.sideRoadEnabled && plan.sideRoadFt > 0 ? ` | साइड/L-रास्ता: ${formatCleanNum(plan.sideRoadFt, 2)} ft` : ''}${plan.khalFt > 0 ? ` | पानी खाल: ${formatCleanNum(plan.khalFt, 2)} ft (${formatCleanNum(plan.khalFt / plan.karamFt, 2)} करम)` : ''}`,
    `कुल कटौती (ओवरलैप रहित): ${formatPatwariString(dedBreak)} (${(plan.totalDeductionSqFt / 9).toFixed(2)} वर्ग गज़)`,
    `शुद्ध बंटवारा रकबा: ${formatPatwariString(netBreak)} (${netBreak.sqGaj.toFixed(2)} वर्ग गज़ · शुद्ध नाप ${formatCleanNum(plan.usableLengthFt, 2)} × ${formatCleanNum(plan.usableWidthFt, 2)} ft)`,
    `--- हिस्सेदारों का विवरण (${plan.shares} हिस्से · योग ${plan.conservationPct.toFixed(1)}%) ---`,
  );

  for (const b of plan.brothers) {
    lines.push(
      `${b.index + 1}. ${b.label} (${b.sharePct.toFixed(1)}%): ${b.patwariStr} | ${b.sqGaj.toFixed(2)} गज़ | ${formatCleanNum(b.spanXFt, 2)}×${formatCleanNum(b.spanYFt, 2)} ft | फ्रंट ${formatCleanNum(b.frontageFt, 1)} ft | ${b.accessBadgeText}`,
    );
  }

  const ch = khet.chauhaddi;
  if (ch && (ch.north || ch.south || ch.east || ch.west)) {
    lines.push(
      `चौहद्दी — उत्तर: ${ch.north || '-'} | दक्षिण: ${ch.south || '-'} | पूर्व: ${ch.east || '-'} | पश्चिम: ${ch.west || '-'}`,
    );
  }

  return lines.join('\n');
}
