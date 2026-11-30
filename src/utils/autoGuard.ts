import type { KhetState, MakanState, MultiCornerState, PlotState, SavedRecord } from '../types/bhumi';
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
  const lengthFt = safePositive(khet.lengthFt, 220, 10, 50_000);
  const widthFt = safePositive(khet.widthFt, 198, 10, 50_000);
  const maxRoad = Math.max(0, Math.floor(widthFt * 0.45));
  const maxKhal = Math.max(0, Math.floor(lengthFt * 0.25));

  return {
    ...khet,
    lengthFt,
    widthFt,
    roadFt: safeNum(khet.roadFt, 20, 0, maxRoad),
    khalFt: safeNum(khet.khalFt, 0, 0, maxKhal),
    plotGaj: safePositive(khet.plotGaj, 200, 15, 25_000),
    shares: Math.round(safeNum(khet.shares, 2, 2, 10)),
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
    ratePerGaj: safeNum(plot.ratePerGaj, 18000, 0, 50_000_000),
    wallHeightFt: safeNum(plot.wallHeightFt, 6, 2, 20),
    wallThicknessIn: plot.wallThicknessIn === 4.5 ? 4.5 : 9,
  };
}

export function sanitizeMakanState(makan: MakanState): MakanState {
  return {
    ...makan,
    plotLengthFt: safePositive(makan.plotLengthFt, 50, 15, 300),
    plotWidthFt: safePositive(makan.plotWidthFt, 30, 12, 300),
    floors: Math.round(safeNum(makan.floors, 2, 1, 4)),
    coveragePct: Math.round(safeNum(makan.coveragePct, 75, 45, 100)),
    frontSetbackFt: safeNum(makan.frontSetbackFt, 8, 0, 40),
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
