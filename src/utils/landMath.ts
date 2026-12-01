import type {
  AreaBreakdown,
  HouseQuality,
  LatLngPoint,
  LengthUnit,
  MarlaStandard,
  MultiCornerState,
  Point2D,
} from '../types/bhumi';

export const SQFT_PER_GAJ = 9;
export const SQFT_PER_ACRE = 43560;
export const SQFT_PER_METER = 10.7639104;
export const SQFT_PER_HECTARE = 107639.104;
export const SQFT_PER_PUCCA_BIGHA = 27225; // 5 Kanal (Haryana/Punjab standard)
export const SQFT_PER_KACHCHA_BIGHA = 9075; // 1/3 Pucca Bigha

export function toFeet(value: number, unit: LengthUnit, karamFt = 5.5): number {
  const safe = Number.isFinite(value) && value > 0 ? value : 0;
  switch (unit) {
    case 'gaj':
      return safe * 3;
    case 'karam':
      return safe * karamFt;
    case 'm':
      return safe * 3.28084;
    case 'ft':
    default:
      return safe;
  }
}

export function unitLabelHi(unit: LengthUnit): string {
  switch (unit) {
    case 'gaj':
      return 'गज़';
    case 'karam':
      return 'करम';
    case 'm':
      return 'मीटर';
    case 'ft':
    default:
      return 'फुट';
  }
}

export function computeAreaBreakdown(rawSqFt: number, marlaStd: MarlaStandard): AreaBreakdown {
  const sqFt = Math.max(0, Number.isFinite(rawSqFt) ? rawSqFt : 0);
  const sqGaj = sqFt / SQFT_PER_GAJ;
  const sqMeter = sqFt / SQFT_PER_METER;
  const kanalSqFt = marlaStd * 20;
  const killaSqFt = kanalSqFt * 8; // 43560 for 272.25, 36000 for 225 HSVP

  const acres = sqFt / SQFT_PER_ACRE;
  const kanalsTotal = sqFt / kanalSqFt;
  const marlasTotal = sqFt / marlaStd;

  // Strict Patwari decomposition: 1 Killa = 8 Kanal, 1 Kanal = 20 Marla, 1 Marla = 9 Sarsahi
  // Rollover rule: if remaining Sarsahi >= 8.995, roll over +1 Marla and set Sarsahi = 0;
  // if Marla >= 20, roll over +1 Kanal; if Kanal >= 8, roll over +1 Killa.
  const rawSarsahi = (sqFt / marlaStd) * 9;
  let totalMarlas = Math.floor(rawSarsahi / 9);
  let remSarsahi = rawSarsahi - totalMarlas * 9;

  if (remSarsahi >= 8.995) {
    totalMarlas += 1;
    remSarsahi = 0;
  } else if (remSarsahi < 0.005) {
    remSarsahi = 0;
  }

  const nearestIntSarsahi = Math.round(remSarsahi);
  const sarsahiPart =
    Math.abs(remSarsahi - nearestIntSarsahi) < 0.01
      ? nearestIntSarsahi
      : Number(remSarsahi.toFixed(2));

  const totalKanals = Math.floor(totalMarlas / 20);
  const marlaPart = totalMarlas % 20;
  const killaPart = Math.floor(totalKanals / 8);
  const kanalPart = totalKanals % 8;

  // Suppress unused variable warning for clarity
  void killaSqFt;

  return {
    sqFt,
    sqGaj,
    sqMeter,
    acres,
    kanalsTotal,
    marlasTotal,
    killaPart,
    kanalPart,
    marlaPart,
    sarsahiPart,
    puccaBigha: sqFt / SQFT_PER_PUCCA_BIGHA,
    kachchaBigha: sqFt / SQFT_PER_KACHCHA_BIGHA,
    hectare: sqFt / SQFT_PER_HECTARE,
  };
}

export function formatPatwariString(area: AreaBreakdown): string {
  const parts: string[] = [];
  if (area.killaPart > 0) parts.push(`${area.killaPart} किल्ला`);
  if (area.kanalPart > 0) parts.push(`${area.kanalPart} कनाल`);
  if (area.marlaPart > 0) parts.push(`${area.marlaPart} मरला`);
  if (area.sarsahiPart > 0 || parts.length === 0) {
    const sStr = Number.isInteger(area.sarsahiPart)
      ? String(area.sarsahiPart)
      : area.sarsahiPart.toFixed(2).replace(/\.?0+$/, '');
    parts.push(`${sStr} सरसाही`);
  }
  return parts.join(', ');
}

export function formatINR(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '₹0';
  if (amount >= 10000000) {
    return `₹${(amount / 10000000).toFixed(2)} करोड़`;
  }
  if (amount >= 100000) {
    return `₹${(amount / 100000).toFixed(2)} लाख`;
  }
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

export function heronArea(a: number, b: number, c: number): { valid: boolean; area: number } {
  if (a <= 0 || b <= 0 || c <= 0) return { valid: false, area: 0 };
  if (a + b <= c || a + c <= b || b + c <= a) {
    return { valid: false, area: 0 };
  }
  const s = (a + b + c) / 2;
  const val = s * (s - a) * (s - b) * (s - c);
  if (val <= 0) return { valid: false, area: 0 };
  return { valid: true, area: Math.sqrt(val) };
}

/**
 * Generates realistic default regular-ish polygon sides & diagonals (from vertex 0)
 * for any N corners between 3 and 8 so users immediately see a valid, geometrically sound field.
 */
export function buildDefaultMultiCorner(corners: number, radiusFt = 115): MultiCornerState {
  const n = Math.max(3, Math.min(8, Math.round(corners)));
  const pts: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const angle = (i / n) * Math.PI * 2;
    // Slight realistic rural irregularity
    const r = radiusFt * (1 + (i % 2 === 0 ? 0.08 : -0.05));
    pts.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
  }
  const sides: number[] = [];
  for (let i = 0; i < n; i++) {
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    sides.push(Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y)));
  }
  const diagonals: number[] = [];
  for (let i = 2; i <= n - 2; i++) {
    const p0 = pts[0];
    const pi = pts[i];
    diagonals.push(Math.round(Math.hypot(pi.x - p0.x, pi.y - p0.y)));
  }
  return { corners: n, sides, diagonals };
}

export interface MultiCornerResult {
  valid: boolean;
  totalSqFt: number;
  perimeterFt: number;
  triangles: Array<{ index: number; a: number; b: number; c: number; area: number; valid: boolean }>;
  points: Point2D[];
  errorMessage?: string;
}

/**
 * Computes exact area of a 3-to-8 corner irregular field using Patwari triangulation
 * from vertex A (index 0) and reconstructs exact 2D vertex coordinates for 3D extrusion.
 */
export function solveMultiCorner(mc: MultiCornerState): MultiCornerResult {
  const n = Math.max(3, Math.min(8, mc.corners));
  const sides = mc.sides.slice(0, n);
  const diags = mc.diagonals.slice(0, Math.max(0, n - 3));
  const perimeterFt = sides.reduce((acc, s) => acc + (Number.isFinite(s) && s > 0 ? s : 0), 0);

  const triangles: MultiCornerResult['triangles'] = [];
  let totalSqFt = 0;
  let allValid = true;
  let errorMessage: string | undefined;

  // Build vertex coordinates sequentially from vertex 0 at (0,0) and vertex 1 at (s0, 0)
  const pts: Point2D[] = [];
  const s0 = Math.max(1, sides[0] || 1);
  pts.push({ x: 0, y: 0 });
  pts.push({ x: s0, y: 0 });

  let cumulativeAngle = 0;

  for (let t = 0; t < n - 2; t++) {
    // Triangle t has vertices (0, t+1, t+2)
    // Edge from 0 to t+1 is prevLen; edge from t+1 to t+2 is sides[t+1]; edge from 0 to t+2 is nextLen
    const a = t === 0 ? sides[0] : diags[t - 1];
    const b = sides[t + 1];
    const c = t === n - 3 ? sides[n - 1] : diags[t];

    const res = heronArea(a, b, c);
    triangles.push({ index: t + 1, a, b, c, area: res.area, valid: res.valid });

    if (!res.valid) {
      allValid = false;
      errorMessage = `त्रिकोण ${t + 1} (${a}, ${b}, ${c} फुट) की भुजाएं ज्यामितीय रूप से संभव नहीं हैं — विकर्ण या भुजा जांचें।`;
    } else {
      totalSqFt += res.area;
      // Angle at vertex 0 inside triangle t using Law of Cosines: cos(theta) = (a^2 + c^2 - b^2) / (2ac)
      const cosTheta = Math.max(-1, Math.min(1, (a * a + c * c - b * b) / (2 * a * c)));
      const theta = Math.acos(cosTheta);
      cumulativeAngle += theta;
      pts.push({
        x: Math.cos(cumulativeAngle) * c,
        y: Math.sin(cumulativeAngle) * c,
      });
    }
  }

  // Fallback regular polygon points if user typed an impossible triangle mid-edit
  if (!allValid || pts.length !== n) {
    const fallbackPts: Point2D[] = [];
    const avgSide = perimeterFt / n || 80;
    const radius = avgSide / (2 * Math.sin(Math.PI / n));
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2;
      fallbackPts.push({ x: Math.cos(ang) * radius, y: Math.sin(ang) * radius });
    }
    return {
      valid: false,
      totalSqFt: 0,
      perimeterFt,
      triangles,
      points: fallbackPts,
      errorMessage,
    };
  }

  // Center polygon around origin for clean 3D rendering
  let cx = 0;
  let cy = 0;
  for (const p of pts) {
    cx += p.x;
    cy += p.y;
  }
  cx /= pts.length;
  cy /= pts.length;

  const centeredPts = pts.map((p) => ({ x: p.x - cx, y: p.y - cy }));

  return {
    valid: true,
    totalSqFt,
    perimeterFt,
    triangles,
    points: centeredPts,
  };
}

/**
 * Computes residential plot cutting grid inside a field after deducting road/gali and water khal.
 */
export function computePlotCutting(
  lengthFt: number,
  widthFt: number,
  roadFt: number,
  khalFt: number,
  targetPlotGaj: number,
) {
  const L = Math.max(10, lengthFt);
  const W = Math.max(10, widthFt);
  const road = Math.max(0, Math.min(W * 0.45, roadFt));
  const khal = Math.max(0, Math.min(L * 0.25, khalFt));

  const usableL = Math.max(1, L - khal);
  const usableW = Math.max(1, W - road);
  const netSqFt = usableL * usableW;
  const plotSqFt = Math.max(90, targetPlotGaj * SQFT_PER_GAJ);

  const totalPlots = Math.floor(netSqFt / plotSqFt);
  const leftoverSqFt = Math.max(0, netSqFt - totalPlots * plotSqFt);

  // Determine neat 2-row (both sides of central road) or single-row layout for 3D rendering
  const rows = road > 0 && totalPlots >= 4 ? 2 : 1;
  const cols = Math.max(1, Math.ceil(totalPlots / rows));
  const plotWidthFt = usableL / cols;
  const plotDepthFt = usableW / rows;

  return {
    grossSqFt: L * W,
    roadSqFt: road * usableL,
    khalSqFt: khal * W,
    netSqFt,
    plotSqFt,
    totalPlots,
    leftoverSqFt,
    leftoverGaj: leftoverSqFt / SQFT_PER_GAJ,
    rows,
    cols,
    plotWidthFt,
    plotDepthFt,
  };
}

/**
 * Computes boundary wall masonry & cost estimation for residential plots / rudis.
 */
export function computeBoundaryWall(
  perimeterFt: number,
  wallHeightFt: number,
  thicknessIn: 4.5 | 9,
) {
  const gateWidthFt = Math.min(10, perimeterFt * 0.12);
  const effectiveLen = Math.max(0, perimeterFt - gateWidthFt);
  const wallAreaSqFt = effectiveLen * Math.max(1, wallHeightFt);
  const bricksPerSqFt = thicknessIn === 9 ? 10 : 5;
  const totalBricks = Math.ceil(wallAreaSqFt * bricksPerSqFt);
  const cementBags = Math.ceil(totalBricks / 380); // ~1 bag per 350-400 bricks including plaster
  const sandCft = Math.ceil(cementBags * 4.8);
  const estimatedCost = Math.round(
    totalBricks * 8.5 + cementBags * 400 + sandCft * 58 + wallAreaSqFt * 45,
  );

  return {
    effectiveLenFt: effectiveLen,
    wallAreaSqFt,
    totalBricks,
    cementBags,
    sandCft,
    estimatedCost,
  };
}

/**
 * Computes Haryana / North India property valuation & stamp duty.
 */
export function computeRegistryEstimate(
  sqGaj: number,
  ratePerGaj: number,
  buyerType: 'female' | 'male' | 'joint',
  isUrban: boolean,
) {
  const propertyValue = Math.max(0, sqGaj * ratePerGaj);
  // Haryana standard rates: Urban (Male 7%, Joint 6%, Female 5%), Rural (Male 5%, Joint 4%, Female 3%)
  const stampPct = isUrban
    ? buyerType === 'female'
      ? 5
      : buyerType === 'joint'
        ? 6
        : 7
    : buyerType === 'female'
      ? 3
      : buyerType === 'joint'
        ? 4
        : 5;

  const stampDuty = Math.round((propertyValue * stampPct) / 100);
  // Haryana registration fee slab (capped ₹50,000 for high-value deeds)
  const regFee =
    propertyValue <= 500000
      ? 5000
      : propertyValue <= 1500000
        ? 15000
        : propertyValue <= 2500000
          ? 25000
          : 50000;

  return {
    propertyValue,
    stampPct,
    stampDuty,
    regFee,
    totalCost: propertyValue + stampDuty + regFee,
  };
}

/**
 * Computes civil construction material quantities and cost breakdown for Makan (House).
 */
export function computeMakanEstimate(
  plotLengthFt: number,
  plotWidthFt: number,
  floors: number,
  coveragePct: number,
  quality: HouseQuality,
) {
  const plotSqFt = Math.max(100, plotLengthFt * plotWidthFt);
  const floorAreaSqFt = Math.round((plotSqFt * Math.min(100, Math.max(40, coveragePct))) / 100);
  const totalBuiltUpSqFt = floorAreaSqFt * Math.max(1, Math.min(4, floors));

  const ratePerSqFt = quality === 'standard' ? 1450 : quality === 'medium' ? 1850 : 2400;
  const totalCost = totalBuiltUpSqFt * ratePerSqFt;

  // Standard Indian civil engineering thumb rules per sq ft of RCC frame construction
  const cementBags = Math.ceil(totalBuiltUpSqFt * 0.42);
  const steelKg = Math.ceil(totalBuiltUpSqFt * 3.8);
  const bricks = Math.ceil(totalBuiltUpSqFt * 9.5);
  const sandCft = Math.ceil(totalBuiltUpSqFt * 1.8);
  const aggregateCft = Math.ceil(totalBuiltUpSqFt * 1.35);
  const laborAndFinishing = Math.round(totalCost * 0.42);
  const materialCost = totalCost - laborAndFinishing;

  return {
    plotSqFt,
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
  };
}

/**
 * Geodesic spherical polygon area (Shoelace on WGS84 sphere) in sq ft + perimeter in ft
 * for real-world Leaflet satellite map coordinates.
 */
export function computeGeodesicPolygon(points: LatLngPoint[]): {
  sqFt: number;
  sqMeter: number;
  perimeterFt: number;
  edgeLengthsFt: number[];
} {
  if (points.length < 2) {
    return { sqFt: 0, sqMeter: 0, perimeterFt: 0, edgeLengthsFt: [] };
  }

  const R = 6378137; // WGS84 Earth radius in meters
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  // Edge distances using Haversine formula
  const edgeLengthsFt: number[] = [];
  let perimeterM = 0;
  const edgeCount = points.length >= 3 ? points.length : points.length - 1;

  for (let i = 0; i < edgeCount; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const dLat = toRad(p2.lat - p1.lat);
    const dLng = toRad(p2.lng - p1.lng);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRad(p1.lat)) * Math.cos(toRad(p2.lat)) * Math.sin(dLng / 2) ** 2;
    const distM = 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    perimeterM += distM;
    edgeLengthsFt.push(distM * 3.28084);
  }

  if (points.length < 3) {
    return {
      sqFt: 0,
      sqMeter: 0,
      perimeterFt: perimeterM * 3.28084,
      edgeLengthsFt,
    };
  }

  // Spherical excess / projected shoelace for crisp small-to-medium land parcel accuracy
  let areaRad = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    areaRad +=
      toRad(p2.lng - p1.lng) * (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
  }
  const sqMeter = Math.abs((areaRad * R * R) / 2);
  const sqFt = sqMeter * SQFT_PER_METER;

  return {
    sqFt,
    sqMeter,
    perimeterFt: perimeterM * 3.28084,
    edgeLengthsFt,
  };
}
