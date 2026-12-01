import type {
  BatwaraUnit,
  KhetState,
  MakanState,
  MultiCornerState,
  PlotState,
  SavedRecord,
} from '../types/bhumi';
import { buildDefaultMultiCorner } from './landMath';

/**
 * Self-Healing Auto-Guard utilities:
 * Ensures negative numbers, zero, NaN, Infinity, or malformed persisted values
 * automatically self-correct to valid physical bounds without crashes or freezes.
 */
export function safeNum(val: unknown, fallback: number, min = 0, max = 1_000_000): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

export function safePositive(val: unknown, fallback: number, min = 1, max = 100_000): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function sanitizeMultiCorner(mc: MultiCornerState): MultiCornerState {
  const corners = Math.max(3, Math.min(8, Math.round(safePositive(mc?.corners, 5, 3, 8))));
  const fallback = buildDefaultMultiCorner(corners);

  const sides = Array.from({ length: corners }, (_, idx) =>
    safePositive(mc?.sides?.[idx], fallback.sides[idx] ?? 80, 1, 20_000),
  );
  const diagCount = Math.max(0, corners - 3);
  const diagonals = Array.from({ length: diagCount }, (_, idx) =>
    safePositive(mc?.diagonals?.[idx], fallback.diagonals[idx] ?? 120, 1, 40_000),
  );

  return { corners, sides, diagonals };
}

export function sanitizeKhetState(khet: KhetState): KhetState {
  const lengthFt = safePositive(khet.lengthFt, 220, 5, 50_000);
  const widthFt = safePositive(khet.widthFt, 198, 5, 50_000);
  const cutDir =
    khet.batwaraCutDir === 'deduct_length' ||
    khet.batwaraCutDir === 'center_road' ||
    khet.batwaraCutDir === 'deduct_width'
      ? khet.batwaraCutDir
      : 'deduct_width';
  const maxRoad =
    cutDir === 'deduct_length'
      ? Math.max(0, Math.floor(lengthFt * 0.65))
      : Math.max(0, Math.floor(widthFt * 0.65));
  const maxSideRoad =
    cutDir === 'deduct_length'
      ? Math.max(0, Math.floor(widthFt * 0.5))
      : Math.max(0, Math.floor(lengthFt * 0.5));
  const maxKhal = Math.max(0, Math.floor(lengthFt * 0.35));
  const shares = Math.round(safeNum(khet.shares, 2, 2, 50));

  const validUnit = (u: unknown): BatwaraUnit =>
    u === 'karam' || u === 'gaj' || u === 'ft' ? u : 'ft';

  const dimUnit = validUnit(khet.dimUnit);
  const roadUnit = validUnit(khet.roadUnit);
  const khalUnit = validUnit(khet.khalUnit);
  const sideRoadUnit = validUnit(khet.sideRoadUnit);

  const batwaraLayoutMode =
    khet.batwaraLayoutMode === 'front_parallel' ||
    khet.batwaraLayoutMode === 'center_spine' ||
    khet.batwaraLayoutMode === 'l_access'
      ? khet.batwaraLayoutMode
      : cutDir === 'center_road'
        ? 'center_spine'
        : 'front_parallel';

  const khalPosition =
    khet.khalPosition === 'parallel_with_road' ||
    khet.khalPosition === 'width_edge' ||
    khet.khalPosition === 'length_edge' ||
    khet.khalPosition === 'opposite_edge'
      ? khet.khalPosition
      : 'parallel_with_road';

  const batwaraSplitMode =
    khet.batwaraSplitMode === 'custom_ratio' ||
    khet.batwaraSplitMode === 'custom_km' ||
    khet.batwaraSplitMode === 'equal'
      ? khet.batwaraSplitMode
      : 'equal';

  const customRatios = Array.isArray(khet.customRatios)
    ? khet.customRatios.slice(0, 50).map((r) => safeNum(r, 1, 0.05, 1000))
    : undefined;

  const customKanalMarla = Array.isArray(khet.customKanalMarla)
    ? khet.customKanalMarla.slice(0, 50).map((item) => ({
        kanal: safeNum(item?.kanal, 0, 0, 5000),
        marla: safeNum(item?.marla, 0, 0, 1000),
      }))
    : undefined;

  const brotherNames = Array.isArray(khet.brotherNames)
    ? khet.brotherNames.slice(0, 50).map((n) => (typeof n === 'string' ? n.slice(0, 40) : ''))
    : undefined;

  const killaKhasraNo =
    typeof khet.killaKhasraNo === 'string' ? khet.killaKhasraNo.slice(0, 80) : '';

  const chauhaddi = khet.chauhaddi
    ? {
        north: typeof khet.chauhaddi.north === 'string' ? khet.chauhaddi.north.slice(0, 40) : '',
        south: typeof khet.chauhaddi.south === 'string' ? khet.chauhaddi.south.slice(0, 40) : '',
        east: typeof khet.chauhaddi.east === 'string' ? khet.chauhaddi.east.slice(0, 40) : '',
        west: typeof khet.chauhaddi.west === 'string' ? khet.chauhaddi.west.slice(0, 40) : '',
      }
    : undefined;

  const chaturbhuj = khet.chaturbhuj
    ? {
        mode: (khet.chaturbhuj.mode === 'triangle' ? 'triangle' : 'quad') as 'quad' | 'triangle',
        unit: validUnit(khet.chaturbhuj.unit),
        east: safePositive(khet.chaturbhuj.east, 40, 0.5, 20_000),
        west: safePositive(khet.chaturbhuj.west, 38, 0.5, 20_000),
        north: safePositive(khet.chaturbhuj.north, 36, 0.5, 20_000),
        south: safePositive(khet.chaturbhuj.south, 35, 0.5, 20_000),
        diagonal: safeNum(khet.chaturbhuj.diagonal, 0, 0, 40_000),
      }
    : undefined;

  return {
    ...khet,
    lengthFt,
    widthFt,
    roadFt: safeNum(khet.roadFt, 20, 0, maxRoad),
    khalFt: safeNum(khet.khalFt, 0, 0, maxKhal),
    sideRoadEnabled: Boolean(khet.sideRoadEnabled),
    sideRoadFt: safeNum(khet.sideRoadFt, 11, 0, maxSideRoad),
    plotGaj: safePositive(khet.plotGaj, 200, 15, 25_000),
    shares,
    dimUnit,
    roadUnit,
    khalUnit,
    sideRoadUnit,
    batwaraCutDir: cutDir,
    batwaraLayoutMode,
    khalPosition,
    batwaraSplitMode,
    customRatios,
    customKanalMarla,
    brotherNames,
    killaKhasraNo,
    chauhaddi,
    chaturbhuj,
    multiCorner: sanitizeMultiCorner(khet.multiCorner),
  };
}

export function sanitizePlotState(plot: PlotState): PlotState {
  return {
    ...plot,
    length: safePositive(plot.length, 60, 1, 20_000),
    width: safePositive(plot.width, 30, 1, 20_000),
    north: safePositive(plot.north, 62, 1, 20_000),
    south: safePositive(plot.south, 58, 1, 20_000),
    east: safePositive(plot.east, 32, 1, 20_000),
    west: safePositive(plot.west, 28, 1, 20_000),
    diagonal: safeNum(plot.diagonal, 0, 0, 40_000),
    setbackGaliFt: safeNum(plot.setbackGaliFt ?? 0, 0, 0, 200),
    sideSetbackFt: safeNum(plot.sideSetbackFt ?? 0, 0, 0, 60),
    roadWidthFt: safeNum(plot.roadWidthFt ?? 0, 0, 0, 300),
    vastuDirection: plot.vastuDirection ?? 'north_east',
    ratePerGaj: safeNum(plot.ratePerGaj, 18000, 0, 50_000_000),
    wallHeightFt: safeNum(plot.wallHeightFt, 6, 2, 20),
    wallThicknessIn: plot.wallThicknessIn === 4.5 ? 4.5 : 9,
  };
}

export function sanitizeMakanState(makan: MakanState): MakanState {
  return {
    ...makan,
    plotLengthFt: safePositive(makan.plotLengthFt, 50, 6, 300),
    plotWidthFt: safePositive(makan.plotWidthFt, 30, 6, 300),
    floors: Math.round(safeNum(makan.floors, 2, 1, 4)),
    coveragePct: Math.round(safeNum(makan.coveragePct, 75, 45, 100)),
    frontSetbackFt: safeNum(makan.frontSetbackFt, 8, 0, 40),
    rearSetbackFt: safeNum(makan.rearSetbackFt ?? 0, 0, 0, 30),
    sideSetbackFt: safeNum(makan.sideSetbackFt ?? 0, 0, 0, 30),
    galiDeductionFt: safeNum(makan.galiDeductionFt ?? 0, 0, 0, 60),
  };
}

export function loadSafeRecords(storageKey: string): SavedRecord[] {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedRecord =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.headline === 'string' &&
        Number.isFinite(Number(item.sqFt)),
    );
  } catch {
    return [];
  }
}
