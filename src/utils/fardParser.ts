import type { AreaBreakdown, MarlaStandard } from '../types/bhumi';
import { computeAreaBreakdown, formatPatwariString } from './landMath';
import { SQFT_PER_BISWA, formatCleanNum, getKaramFeet } from './patwariMathEngine';

export interface DetectedFardArea {
  label: string;
  killa: number;
  kanal: number;
  marla: number;
  sarsahi: number;
  sourceText: string;
  qualifier?: string;
}

export interface DetectedFardShare {
  label: string;
  numerator: number;
  denominator: number;
  sourceText: string;
}

export interface ParsedFardData {
  normalizedText: string;
  areas: DetectedFardArea[];
  shares: DetectedFardShare[];
  khasras: string[];
}

export interface FardHissaResult {
  totalSqFt: number;
  shareSqFt: number;
  remainingSqFt: number;
  shareRatio: number;
  sharePct: number;
  totalBreakdown: AreaBreakdown;
  shareBreakdown: AreaBreakdown;
  remainingBreakdown: AreaBreakdown;
  shareBiswa: number;
  isValidFraction: boolean;
  reportText: string;
}

const DEVANAGARI_DIGITS: Record<string, string> = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9',
};

export function normalizeFardDigits(raw: string): string {
  return raw.replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] ?? ch);
}

/**
 * Parses OCR text extracted from Haryana/Punjab/North-India Jamabandi / Fard sheets
 * to auto-detect Total Area (Kanal-Marla / Killa-Kanal-Marla / Acre), Share Fractions (Hissa),
 * and Khewat/Khatoni/Murabba/Killa numbers.
 */
export function parseFardOcrText(rawText: string): ParsedFardData {
  const normalizedText = normalizeFardDigits(rawText || '').replace(/[–—]/g, '-');
  const areas: DetectedFardArea[] = [];
  const shares: DetectedFardShare[] = [];
  const khasras: string[] = [];

  const seenAreaKeys = new Set<string>();
  const seenShareKeys = new Set<string>();
  const seenKhasraKeys = new Set<string>();

  const pushArea = (area: DetectedFardArea) => {
    const key = `${area.killa}-${area.kanal}-${area.marla}-${area.sarsahi}`;
    if (area.killa === 0 && area.kanal === 0 && area.marla === 0 && area.sarsahi === 0) return;
    if (seenAreaKeys.has(key)) return;
    seenAreaKeys.add(key);
    areas.push(area);
  };

  const pushShare = (num: number, den: number, sourceText: string) => {
    if (!Number.isFinite(num) || !Number.isFinite(den) || num <= 0 || den <= 0) return;
    if (num > den) return;
    // Filter out obvious calendar dates like 12/2024 or 05/2025
    if (den >= 1900 && den <= 2100 && num <= 31) return;
    const key = `${num}/${den}`;
    if (seenShareKeys.has(key)) return;
    seenShareKeys.add(key);
    shares.push({
      label: `${num}/${den} (${((num / den) * 100).toFixed(2)}%)`,
      numerator: num,
      denominator: den,
      sourceText,
    });
  };

  const pushKhasra = (val: string) => {
    const clean = val.trim();
    if (!clean || seenKhasraKeys.has(clean)) return;
    seenKhasraKeys.add(clean);
    khasras.push(clean);
  };

  // Jamabandi usually writes the tag after the parcel ("4-0 नहरी"). Look only at the
  // immediate non-digit suffix on the same line so neighbouring parcels do not leak tags.
  const detectQualifier = (index: number, length: number): string => {
    const newline = normalizedText.indexOf('\n', index + length);
    const lineEnd = newline === -1 ? normalizedText.length : newline;
    const after = normalizedText
      .slice(index + length, Math.min(lineEnd, index + length + 12))
      .split(/\d/)[0];
    const found = after.match(/(नहरी|चाही|नहर|nahri|chahi|nahar)/i);
    if (!found) return '';
    const tag = found[1].toLowerCase();
    return tag.startsWith('च') || tag === 'chahi' ? 'चाही' : 'नहरी';
  };

  // 1. Detect Murabba // Killa patterns (e.g., 14//8, 25//12/1)
  for (const m of normalizedText.matchAll(/\b(\d{1,4}\s*\/\/\s*\d{1,3}(?:\/\d{1,2})?)\b/g)) {
    pushKhasra(`मुरब्बा/किल्ला ${m[1].replace(/\s+/g, '')}`);
  }
  for (const m of normalizedText.matchAll(
    /(?:खेवट|खतौनी|खसरा|किल्ला|मुरब्बा|khewat|khatauni|khasra|killa|murabba)\s*(?:नं\.?|no\.?|:|-)?\s*(\d{1,5}(?:\/{1,2}\d{1,4})*)/gi,
  )) {
    pushKhasra(`${m[0].replace(/\s+/g, ' ').trim()}`);
  }

  // 2. Detect Hindi/English explicit Kanal + Marla patterns (e.g., "8 कनाल 12 मरला", "16K 10M")
  for (const m of normalizedText.matchAll(
    /(\d{1,4})\s*(?:कनाल|kanal|k)\s*[-, ]*\s*(\d{1,2})\s*(?:मरला|marla|m)(?:\s*[-, ]*\s*(\d(?:\.\d+)?)\s*(?:सरसाही|sarsahi|s))?/gi,
  )) {
    const rawK = Number(m[1]);
    const rawM = Number(m[2]);
    const rawS = m[3] ? Number(m[3]) : 0;
    if (rawM < 20 && rawS < 9) {
      const killa = Math.floor(rawK / 8);
      const kanal = rawK % 8;
      const qualifier = detectQualifier(m.index ?? 0, m[0].length);
      pushArea({
        label: `${rawK} कनाल ${rawM} मरला${rawS > 0 ? ` ${rawS} सरसाही` : ''}${qualifier ? ` · ${qualifier}` : ''}`,
        killa,
        kanal,
        marla: rawM,
        sarsahi: rawS,
        sourceText: m[0],
        qualifier: qualifier || undefined,
      });
    }
  }

  // 3. Detect explicit Killa + Kanal + Marla patterns (e.g., "2 किल्ला 4 कनाल 10 मरला")
  for (const m of normalizedText.matchAll(
    /(\d{1,3})\s*(?:किल्ला|एकड़|killa|acre)\s*[-, ]*\s*(\d{1,2})\s*(?:कनाल|kanal)(?:\s*[-, ]*\s*(\d{1,2})\s*(?:मरला|marla))?/gi,
  )) {
    const killa = Number(m[1]);
    const kanal = Number(m[2]);
    const marla = m[3] ? Number(m[3]) : 0;
    if (kanal < 8 && marla < 20) {
      const qualifier = detectQualifier(m.index ?? 0, m[0].length);
      pushArea({
        label: `${killa} किल्ला ${kanal} कनाल ${marla} मरला${qualifier ? ` · ${qualifier}` : ''}`,
        killa,
        kanal,
        marla,
        sarsahi: 0,
        sourceText: m[0],
        qualifier: qualifier || undefined,
      });
    }
  }

  // 4. Detect Jamabandi hyphenated Kanal-Marla format (e.g., "8-0", "16-12", "42-15", "0-18")
  // Avoid matching full dates like 12-05-2024
  for (const m of normalizedText.matchAll(/(?<![\d/-])(\d{1,4})\s*-\s*(\d{1,2})(?![\d/-])/g)) {
    const rawK = Number(m[1]);
    const rawM = Number(m[2]);
    if (rawM >= 0 && rawM < 20 && rawK <= 2000 && !(rawK === 0 && rawM === 0)) {
      const killa = Math.floor(rawK / 8);
      const kanal = rawK % 8;
      const qualifier = detectQualifier(m.index ?? 0, m[0].length);
      pushArea({
        label: `${rawK}-${rawM}${qualifier ? ` ${qualifier}` : ''} (${killa > 0 ? `${killa} किल्ला ` : ''}${kanal} कनाल ${rawM} मरला)`,
        killa,
        kanal,
        marla: rawM,
        sarsahi: 0,
        sourceText: m[0],
        qualifier: qualifier || undefined,
      });
    }
  }

  // 5. Detect Killa-Kanal-Marla 3-part hyphen format (e.g., "2-4-10")
  for (const m of normalizedText.matchAll(
    /(?<![\d/-])(\d{1,3})\s*-\s*([0-7])\s*-\s*(\d{1,2})(?![\d/-])/g,
  )) {
    const killa = Number(m[1]);
    const kanal = Number(m[2]);
    const marla = Number(m[3]);
    if (marla < 20 && killa < 32) {
      const qualifier = detectQualifier(m.index ?? 0, m[0].length);
      pushArea({
        label: `${killa}-${kanal}-${marla}${qualifier ? ` ${qualifier}` : ''} (${killa} किल्ला ${kanal} कनाल ${marla} मरला)`,
        killa,
        kanal,
        marla,
        sarsahi: 0,
        sourceText: m[0],
        qualifier: qualifier || undefined,
      });
    }
  }

  // 6. Detect explicit Hissa / Share Fractions (e.g., "1/4", "3/16", "245/1200", "हिस्सा 1/3")
  // Ignore double slashes (14//8) and 3-part date slashes (12/05/2024)
  for (const m of normalizedText.matchAll(
    /(?<![\d/])(\d{1,6})\s*\/\s*(\d{1,6})(?!\s*\/\s*\d)/g,
  )) {
    // Check character immediately before or after to skip '//' Murabba notation
    const startIdx = m.index ?? 0;
    const beforeChar = startIdx > 0 ? normalizedText[startIdx - 1] : '';
    const afterChar = normalizedText[startIdx + m[0].length] ?? '';
    if (beforeChar === '/' || afterChar === '/') continue;

    const num = Number(m[1]);
    const den = Number(m[2]);
    pushShare(num, den, m[0]);
  }

  return {
    normalizedText,
    areas: areas.slice(0, 12),
    shares: shares.slice(0, 12),
    khasras: khasras.slice(0, 6),
  };
}

export function computeFardHissa(
  totalKilla: number,
  totalKanal: number,
  totalMarla: number,
  totalSarsahi: number,
  numerator: number,
  denominator: number,
  marlaStd: MarlaStandard,
  khasraNote = '',
): FardHissaResult {
  const safeKilla = Math.max(0, Number.isFinite(totalKilla) ? totalKilla : 0);
  const safeKanal = Math.max(0, Number.isFinite(totalKanal) ? totalKanal : 0);
  const safeMarla = Math.max(0, Number.isFinite(totalMarla) ? totalMarla : 0);
  const safeSarsahi = Math.max(0, Number.isFinite(totalSarsahi) ? totalSarsahi : 0);

  const kanalSqFt = marlaStd * 20;
  const killaSqFt = kanalSqFt * 8;
  const sarsahiSqFt = marlaStd / 9;

  const totalSqFt =
    safeKilla * killaSqFt +
    safeKanal * kanalSqFt +
    safeMarla * marlaStd +
    safeSarsahi * sarsahiSqFt;

  const safeNum = Math.max(0, Number.isFinite(numerator) ? numerator : 0);
  const safeDen = Number.isFinite(denominator) && denominator > 0 ? denominator : 1;
  const isValidFraction = safeNum > 0 && safeDen > 0 && safeNum <= safeDen;
  const shareRatio = isValidFraction ? safeNum / safeDen : safeDen > 0 ? Math.min(1, safeNum / safeDen) : 0;
  const sharePct = shareRatio * 100;

  const shareSqFt = totalSqFt * shareRatio;
  const remainingSqFt = Math.max(0, totalSqFt - shareSqFt);

  const totalBreakdown = computeAreaBreakdown(totalSqFt, marlaStd);
  const shareBreakdown = computeAreaBreakdown(shareSqFt, marlaStd);
  const remainingBreakdown = computeAreaBreakdown(remainingSqFt, marlaStd);
  const shareBiswa = shareSqFt / SQFT_PER_BISWA;
  const karamFt = getKaramFeet(marlaStd);

  const reportLines = [
    khasraNote ? `खसरा / खेवट: ${khasraNote}` : null,
    `कुल फर्द रकबा: ${formatPatwariString(totalBreakdown)} (${formatCleanNum(totalSqFt, 2)} ft²)`,
    `हिस्सा (Hissa): ${formatCleanNum(safeNum, 2)} / ${formatCleanNum(safeDen, 2)} (${sharePct.toFixed(2)}%)`,
    `प्राप्त हिस्सा रकबा: ${formatPatwariString(shareBreakdown)}`,
    `= ${formatCleanNum(shareSqFt, 2)} ft² · ${formatCleanNum(shareBreakdown.sqGaj, 2)} वर्ग गज़ · ${shareBreakdown.acres.toFixed(4)} एकड़ · ${shareBreakdown.puccaBigha.toFixed(3)} पक्का बीघा`,
    `बचा हुआ रकबा: ${formatPatwariString(remainingBreakdown)} (${formatCleanNum(remainingSqFt, 2)} ft²)`,
    `मानक: 1 मरला = ${marlaStd} ft² · 1 करम = ${karamFt} ft`,
  ].filter(Boolean);

  return {
    totalSqFt,
    shareSqFt,
    remainingSqFt,
    shareRatio,
    sharePct,
    totalBreakdown,
    shareBreakdown,
    remainingBreakdown,
    shareBiswa,
    isValidFraction,
    reportText: reportLines.join('\n'),
  };
}
