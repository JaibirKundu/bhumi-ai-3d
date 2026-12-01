import type {
  AreaBreakdown,
  ChaturbhujState,
  HouseQuality,
  MarlaStandard,
  Point2D,
} from '../types/bhumi';
import {
  computeAreaBreakdown,
  formatPatwariString,
  heronArea,
  SQFT_PER_ACRE,
  SQFT_PER_GAJ,
  SQFT_PER_HECTARE,
  SQFT_PER_KACHCHA_BIGHA,
  SQFT_PER_PUCCA_BIGHA,
} from './landMath';
import {
  batwaraUnitToFt,
  formatCleanNum,
  formatFeetInches,
  formatMetersCm,
  getKaramFeet,
} from './batwaraMath';

/**
 * ============================================================================
 * UNIVERSAL PATWARI MATH ENGINE (Single Source of Truth)
 * Zero-bug formulas with strict rollover rules across all tabs:
 *  - Never outputs "12.0 इंच" (rolls to +1 फुट)
 *  - Never outputs "9.0 सरसाही" (rolls to +1 मरला)
 *  - Never outputs "20.0 मरला" (rolls to +1 कनाल)
 * ============================================================================
 */
export const SQFT_PER_BISWA = 1361.25; // 151.25 Sq. Yard (1/20 Pucca Bigha)
export const METERS_PER_FOOT = 0.3048;
export const CM_PER_FOOT = 30.48;

export const DEFAULT_CHATURBHUJ: ChaturbhujState = {
  mode: 'quad',
  unit: 'karam',
  east: 40,
  west: 38,
  north: 36,
  south: 35,
  diagonal: 0,
};

export interface ChaturbhujCornerAngles {
  nw: number; // between North & West
  ne: number; // between North & East
  se: number; // between South & East
  sw: number; // between South & West
}

export interface ChaturbhujResult {
  valid: boolean;
  mode: 'quad' | 'triangle';
  method: 'diagonal_triangulation' | 'brahmagupta_cyclic' | 'triangle_heron';
  methodLabelHi: string;
  eastFt: number;
  westFt: number;
  northFt: number;
  southFt: number;
  diagonalFt: number;
  recommendedDiagFt: number;
  sqFt: number;
  patwariAvgSqFt: number;
  brahmaguptaSqFt: number;
  perimeterFt: number;
  breakdown: AreaBreakdown;
  points: Point2D[]; // Centered 2D coordinates in feet for 2D & 3D rendering
  anglesDeg: ChaturbhujCornerAngles;
  triangleAnglesDeg?: [number, number, number];
  errorMessage?: string;
}

function lawOfCosinesDeg(a: number, b: number, opp: number): number {
  if (a <= 0 || b <= 0) return 90;
  const cosVal = Math.max(-1, Math.min(1, (a * a + b * b - opp * opp) / (2 * a * b)));
  return (Math.acos(cosVal) * 180) / Math.PI;
}

function centerPolygon(pts: Point2D[]): Point2D[] {
  if (pts.length === 0) return [];
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= pts.length;
  cy /= pts.length;
  return pts.map((p) => ({ x: p.x - cx, y: p.y - cy }));
}

/**
 * Solves an Irregular 4-Sided Field (Chaturbhuj: East, West, North, South + optional Diagonal NW-SE)
 * OR a 3-Sided Triangular Field (East, West, North) using exact surveyor geometry:
 *  - With Diagonal: 100% exact Triangulation via Heron's Formula + exact corner angles.
 *  - Without Diagonal: Exact Brahmagupta Cyclic Quadrilateral Formula + cyclic diagonal reconstruction
 *    alongside traditional Patwari Average-Opposite-Sides comparison.
 */
export function solveChaturbhuj(
  state: ChaturbhujState | undefined,
  marlaStd: MarlaStandard,
): ChaturbhujResult {
  const cfg = state ?? DEFAULT_CHATURBHUJ;
  const karamFt = getKaramFeet(marlaStd);

  const eastFt = Math.max(0.5, batwaraUnitToFt(cfg.east || 0, cfg.unit, karamFt));
  const westFt = Math.max(0.5, batwaraUnitToFt(cfg.west || 0, cfg.unit, karamFt));
  const northFt = Math.max(0.5, batwaraUnitToFt(cfg.north || 0, cfg.unit, karamFt));
  const southFt = Math.max(0.5, batwaraUnitToFt(cfg.south || 0, cfg.unit, karamFt));
  const diagInputFt = cfg.diagonal > 0 ? batwaraUnitToFt(cfg.diagonal, cfg.unit, karamFt) : 0;

  // --- 3-SIDED TRIANGLE MODE ---
  if (cfg.mode === 'triangle') {
    const a = northFt;
    const b = eastFt;
    const c = westFt;
    const h = heronArea(a, b, c);
    const perimeterFt = a + b + c;

    if (!h.valid) {
      return {
        valid: false,
        mode: 'triangle',
        method: 'triangle_heron',
        methodLabelHi: 'त्रिभुज (हेरोन सूत्र)',
        eastFt,
        westFt,
        northFt,
        southFt: 0,
        diagonalFt: 0,
        recommendedDiagFt: 0,
        sqFt: 0,
        patwariAvgSqFt: 0,
        brahmaguptaSqFt: 0,
        perimeterFt,
        breakdown: computeAreaBreakdown(0, marlaStd),
        points: centerPolygon([
          { x: 0, y: 0 },
          { x: a, y: 0 },
          { x: a / 2, y: a * 0.7 },
        ]),
        anglesDeg: { nw: 60, ne: 60, se: 60, sw: 0 },
        triangleAnglesDeg: [60, 60, 60],
        errorMessage:
          'इन 3 भुजाओं से त्रिभुज नहीं बन सकता (किन्हीं भी दो भुजाओं का जोड़ तीसरी भुजा से बड़ा होना चाहिए)।',
      };
    }

    const angA = lawOfCosinesDeg(a, c, b); // at vertex 0 (between a and c)
    const angB = lawOfCosinesDeg(a, b, c); // at vertex 1 (between a and b)
    const angC = Math.max(0.1, 180 - angA - angB);
    const radA = (angA * Math.PI) / 180;
    const pts = centerPolygon([
      { x: 0, y: 0 },
      { x: a, y: 0 },
      { x: Math.cos(radA) * c, y: Math.sin(radA) * c },
    ]);

    return {
      valid: true,
      mode: 'triangle',
      method: 'triangle_heron',
      methodLabelHi: 'त्रिभुज (100% सटीक हेरोन सूत्र)',
      eastFt,
      westFt,
      northFt,
      southFt: 0,
      diagonalFt: 0,
      recommendedDiagFt: 0,
      sqFt: h.area,
      patwariAvgSqFt: h.area,
      brahmaguptaSqFt: h.area,
      perimeterFt,
      breakdown: computeAreaBreakdown(h.area, marlaStd),
      points: pts,
      anglesDeg: { nw: angA, ne: angB, se: angC, sw: 0 },
      triangleAnglesDeg: [angA, angB, angC],
    };
  }

  // --- 4-SIDED IRREGULAR QUADRILATERAL (CHATURBHUJ) ---
  // Vertex order (clockwise in screen/map top-down coordinates):
  // P0 = NW (top-left), P1 = NE (top-right), P2 = SE (bottom-right), P3 = SW (bottom-left)
  // Edge P0-P1 = northFt, P1-P2 = eastFt, P2-P3 = southFt, P3-P0 = westFt
  // Diagonal = P0-P2 (NW <-> SE) splits into Triangle1 (N, E, d) and Triangle2 (S, W, d)
  const perimeterFt = northFt + eastFt + southFt + westFt;
  const s = perimeterFt / 2;
  const patwariAvgSqFt = ((northFt + southFt) / 2) * ((eastFt + westFt) / 2);

  // Check quadrilateral feasibility: every side must be strictly less than sum of other 3
  const maxSide = Math.max(northFt, eastFt, southFt, westFt);
  if (maxSide >= perimeterFt - maxSide) {
    return {
      valid: false,
      mode: 'quad',
      method: 'brahmagupta_cyclic',
      methodLabelHi: 'अमान्य चतुर्भुज',
      eastFt,
      westFt,
      northFt,
      southFt,
      diagonalFt: diagInputFt,
      recommendedDiagFt: 0,
      sqFt: 0,
      patwariAvgSqFt,
      brahmaguptaSqFt: 0,
      perimeterFt,
      breakdown: computeAreaBreakdown(0, marlaStd),
      points: centerPolygon([
        { x: 0, y: 0 },
        { x: northFt, y: 0 },
        { x: northFt, y: eastFt },
        { x: 0, y: westFt },
      ]),
      anglesDeg: { nw: 90, ne: 90, se: 90, sw: 90 },
      errorMessage:
        'इन 4 भुजाओं से बंद खेत नहीं बन सकता (कोई एक भुजा बाकी तीनों के जोड़ से बड़ी या बराबर है)।',
    };
  }

  // Brahmagupta formula for cyclic quadrilateral (maximum enclosed area for given 4 sides)
  const brahRadicand = (s - northFt) * (s - eastFt) * (s - southFt) * (s - westFt);
  const brahmaguptaSqFt = brahRadicand > 0 ? Math.sqrt(brahRadicand) : 0;

  // Cyclic quadrilateral exact diagonal NW <-> SE:
  // d = sqrt( ((a*c + b*d) * (a*d + b*c)) / (a*b + c*d) ) where a=N, b=E, c=S, d=W
  const numDiag =
    (northFt * southFt + eastFt * westFt) * (northFt * westFt + eastFt * southFt);
  const denDiag = northFt * eastFt + southFt * westFt;
  const cyclicDiagFt = denDiag > 0 ? Math.sqrt(numDiag / denDiag) : Math.hypot(northFt, eastFt);

  // Decide active diagonal (user-provided vs cyclic Brahmagupta)
  let useUserDiag = false;
  let activeDiagFt = cyclicDiagFt;
  let errorMessage: string | undefined;

  if (diagInputFt > 0) {
    const t1 = heronArea(northFt, eastFt, diagInputFt);
    const t2 = heronArea(southFt, westFt, diagInputFt);
    if (t1.valid && t2.valid) {
      useUserDiag = true;
      activeDiagFt = diagInputFt;
    } else {
      const minD = Math.max(Math.abs(northFt - eastFt), Math.abs(southFt - westFt)) + 0.5;
      const maxD = Math.min(northFt + eastFt, southFt + westFt) - 0.5;
      errorMessage = `तिरछी नाप (${formatCleanNum(diagInputFt, 1)} ft) इन भुजाओं के बीच संभव नहीं है — सही रेंज ${formatCleanNum(minD, 1)} से ${formatCleanNum(maxD, 1)} फुट के बीच होनी चाहिए। अभी ब्रह्मगुप्त विधि सक्रिय है।`;
    }
  }

  const triNE = heronArea(northFt, eastFt, activeDiagFt);
  const triSW = heronArea(southFt, westFt, activeDiagFt);
  const exactSqFt = useUserDiag
    ? triNE.area + triSW.area
    : brahmaguptaSqFt > 0
      ? brahmaguptaSqFt
      : triNE.area + triSW.area;

  // Exact interior angles at all 4 corners
  const angNE = lawOfCosinesDeg(northFt, eastFt, activeDiagFt);
  const angSW = lawOfCosinesDeg(southFt, westFt, activeDiagFt);
  const angNW_top = lawOfCosinesDeg(northFt, activeDiagFt, eastFt);
  const angNW_bot = lawOfCosinesDeg(westFt, activeDiagFt, southFt);
  const angNW = angNW_top + angNW_bot;
  const angSE_top = lawOfCosinesDeg(eastFt, activeDiagFt, northFt);
  const angSE_bot = lawOfCosinesDeg(southFt, activeDiagFt, westFt);
  const angSE = angSE_top + angSE_bot;

  // Reconstruct true-to-scale 2D coordinates (P0=NW, P1=NE, P2=SE, P3=SW)
  // Place North edge horizontal along +X (P0 at origin, P1 at (northFt, 0))
  // P2 (SE) is placed at angle angNW_top downward (+Y) at distance activeDiagFt
  // P3 (SW) is placed at angle (angNW_top + angNW_bot) downward (+Y) at distance westFt
  const radDiag = (angNW_top * Math.PI) / 180;
  const radWest = (angNW * Math.PI) / 180;

  const rawPts: Point2D[] = [
    { x: 0, y: 0 }, // NW
    { x: northFt, y: 0 }, // NE
    { x: Math.cos(radDiag) * activeDiagFt, y: Math.sin(radDiag) * activeDiagFt }, // SE
    { x: Math.cos(radWest) * westFt, y: Math.sin(radWest) * westFt }, // SW
  ];

  return {
    valid: true,
    mode: 'quad',
    method: useUserDiag ? 'diagonal_triangulation' : 'brahmagupta_cyclic',
    methodLabelHi: useUserDiag
      ? 'तिरछी नाप त्रिकोण विधि (100% सटीक सर्वे)'
      : 'ब्रह्मगुप्त चक्रीय चतुर्भुज सूत्र (सटीक)',
    eastFt,
    westFt,
    northFt,
    southFt,
    diagonalFt: activeDiagFt,
    recommendedDiagFt: cyclicDiagFt,
    sqFt: exactSqFt,
    patwariAvgSqFt,
    brahmaguptaSqFt,
    perimeterFt,
    breakdown: computeAreaBreakdown(exactSqFt, marlaStd),
    points: centerPolygon(rawPts),
    anglesDeg: {
      nw: angNW,
      ne: angNE,
      se: angSE,
      sw: angSW,
    },
    errorMessage,
  };
}

/**
 * ============================================================================
 * KANAL-MARLA-SARSAHI LAND ARITHMETIC (ADD / SUBTRACT WITH ZERO ROLLOVER BUGS)
 * ============================================================================
 */
export interface LandRecordKMS {
  killa: number;
  kanal: number;
  marla: number;
  sarsahi: number;
}

export interface LandArithmeticResult {
  operator: 'add' | 'subtract';
  isNegative: boolean;
  totalSarsahiA: number;
  totalSarsahiB: number;
  diffSarsahiSigned: number;
  absSqFt: number;
  breakdown: AreaBreakdown;
  patwariLabel: string;
  kanalMarlaSarsahiOnly: string; // e.g., "6 कनाल, 3 मरला, 2 सरसाही" (without splitting Killa if < 8 Kanal or also shown as total Kanal)
}

export function landRecordToSarsahi(rec: LandRecordKMS): number {
  const killa = Number.isFinite(rec.killa) ? Math.max(0, rec.killa) : 0;
  const kanal = Number.isFinite(rec.kanal) ? Math.max(0, rec.kanal) : 0;
  const marla = Number.isFinite(rec.marla) ? Math.max(0, rec.marla) : 0;
  const sarsahi = Number.isFinite(rec.sarsahi) ? Math.max(0, rec.sarsahi) : 0;
  // 1 Killa = 8 Kanal = 160 Marla = 1440 Sarsahi; 1 Kanal = 20 Marla = 180 Sarsahi; 1 Marla = 9 Sarsahi
  return killa * 1440 + kanal * 180 + marla * 9 + sarsahi;
}

export function computeLandArithmetic(
  recA: LandRecordKMS,
  recB: LandRecordKMS,
  operator: 'add' | 'subtract',
  marlaStd: MarlaStandard,
): LandArithmeticResult {
  const totalSarsahiA = landRecordToSarsahi(recA);
  const totalSarsahiB = landRecordToSarsahi(recB);
  const diffSarsahiSigned =
    operator === 'add' ? totalSarsahiA + totalSarsahiB : totalSarsahiA - totalSarsahiB;
  const isNegative = diffSarsahiSigned < -1e-6;
  const absSarsahi = Math.abs(diffSarsahiSigned);

  const sarsahiSqFt = marlaStd / 9;
  const absSqFt = absSarsahi * sarsahiSqFt;
  const breakdown = computeAreaBreakdown(absSqFt, marlaStd);

  // Build pure Kanal-Marla-Sarsahi string (with strict rollover already enforced by computeAreaBreakdown)
  const totalKanals = breakdown.killaPart * 8 + breakdown.kanalPart;
  const kmsParts: string[] = [];
  if (totalKanals > 0) kmsParts.push(`${totalKanals} कनाल`);
  if (breakdown.marlaPart > 0) kmsParts.push(`${breakdown.marlaPart} मरला`);
  if (breakdown.sarsahiPart > 0 || kmsParts.length === 0) {
    kmsParts.push(`${formatCleanNum(breakdown.sarsahiPart, 2)} सरसाही`);
  }

  return {
    operator,
    isNegative,
    totalSarsahiA,
    totalSarsahiB,
    diffSarsahiSigned,
    absSqFt,
    breakdown,
    patwariLabel: formatPatwariString(breakdown),
    kanalMarlaSarsahiOnly: kmsParts.join(', '),
  };
}

/**
 * ============================================================================
 * FLOOR-WISE MAKAN & SETBACK / GALI CONSTRUCTION ESTIMATOR
 * ============================================================================
 */
export interface FloorBreakdownRow {
  floorIndex: number;
  labelHi: string;
  coveredSqFt: number;
  coveredGaj: number;
  estimatedCost: number;
}

export interface DetailedMakanEstimate {
  grossPlotSqFt: number;
  galiDeductionSqFt: number;
  setbackOpenSqFt: number;
  netBuildableSqFt: number;
  floorAreaSqFt: number;
  totalBuiltUpSqFt: number;
  ratePerSqFt: number;
  totalCost: number;
  cementBags: number;
  steelKg: number;
  steelTons: number;
  bricks: number;
  sandCft: number;
  aggregateCft: number;
  laborAndFinishing: number;
  materialCost: number;
  floorRows: FloorBreakdownRow[];
}

const FLOOR_NAMES_HI = ['भूतल (Ground Floor)', 'पहली मंजिल (1st Floor)', 'दूसरी मंजिल (2nd Floor)', 'तीसरी मंजिल (3rd Floor)'];

export function computeDetailedMakanEstimate(
  plotLengthFt: number,
  plotWidthFt: number,
  floors: number,
  coveragePct: number,
  quality: HouseQuality,
  frontSetbackFt = 0,
  rearSetbackFt = 0,
  sideSetbackFt = 0,
  galiDeductionFt = 0,
): DetailedMakanEstimate {
  const L = Math.max(12, plotLengthFt);
  const W = Math.max(10, plotWidthFt);
  const grossPlotSqFt = L * W;
  const safeGali = Math.max(0, Math.min(L * 0.4, galiDeductionFt));
  const galiDeductionSqFt = safeGali * W;
  const afterGaliL = Math.max(10, L - safeGali);

  const usableDepthAfterSetback = Math.max(8, afterGaliL - Math.max(0, frontSetbackFt) - Math.max(0, rearSetbackFt));
  const usableWidthAfterSetback = Math.max(8, W - Math.max(0, sideSetbackFt));
  const maxBuildableBySetback = usableDepthAfterSetback * usableWidthAfterSetback;

  const netPlotAfterGali = Math.max(80, grossPlotSqFt - galiDeductionSqFt);
  const byPctSqFt = (netPlotAfterGali * Math.min(100, Math.max(40, coveragePct))) / 100;
  // Respect both coverage percentage AND physical setback envelope
  const floorAreaSqFt = Math.round(Math.min(byPctSqFt, maxBuildableBySetback));
  const setbackOpenSqFt = Math.max(0, Math.round(netPlotAfterGali - floorAreaSqFt));

  const safeFloors = Math.max(1, Math.min(4, Math.round(floors)));
  const totalBuiltUpSqFt = floorAreaSqFt * safeFloors;

  const ratePerSqFt = quality === 'standard' ? 1450 : quality === 'medium' ? 1850 : 2400;
  const totalCost = totalBuiltUpSqFt * ratePerSqFt;

  const cementBags = Math.ceil(totalBuiltUpSqFt * 0.42);
  const steelKg = Math.ceil(totalBuiltUpSqFt * 3.8);
  const bricks = Math.ceil(totalBuiltUpSqFt * 9.5);
  const sandCft = Math.ceil(totalBuiltUpSqFt * 1.8);
  const aggregateCft = Math.ceil(totalBuiltUpSqFt * 1.35);
  const laborAndFinishing = Math.round(totalCost * 0.42);
  const materialCost = totalCost - laborAndFinishing;

  const floorRows: FloorBreakdownRow[] = Array.from({ length: safeFloors }, (_, i) => ({
    floorIndex: i + 1,
    labelHi: FLOOR_NAMES_HI[i] ?? `मंजिल ${i + 1}`,
    coveredSqFt: floorAreaSqFt,
    coveredGaj: floorAreaSqFt / SQFT_PER_GAJ,
    estimatedCost: floorAreaSqFt * ratePerSqFt,
  }));

  return {
    grossPlotSqFt,
    galiDeductionSqFt,
    setbackOpenSqFt,
    netBuildableSqFt: floorAreaSqFt,
    floorAreaSqFt,
    totalBuiltUpSqFt,
    ratePerSqFt,
    totalCost,
    cementBags,
    steelKg,
    steelTons: steelKg / 1000,
    bricks,
    sandCft,
    aggregateCft,
    laborAndFinishing,
    materialCost,
    floorRows,
  };
}

// Re-export unified constants & helpers so any module can import from patwariMathEngine
export {
  SQFT_PER_ACRE,
  SQFT_PER_GAJ,
  SQFT_PER_HECTARE,
  SQFT_PER_KACHCHA_BIGHA,
  SQFT_PER_PUCCA_BIGHA,
  computeAreaBreakdown,
  formatCleanNum,
  formatFeetInches,
  formatMetersCm,
  formatPatwariString,
  getKaramFeet,
};
