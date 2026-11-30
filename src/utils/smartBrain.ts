import type {
  FolderId,
  KhetState,
  MakanState,
  MarlaStandard,
  PlotState,
} from '../types/bhumi';
import {
  INDIA_STATE_STANDARDS,
  type IndiaStateId,
  formatAreaForState,
} from './indiaStandards';
import {
  buildDefaultMultiCorner,
  computeAreaBreakdown,
  computeMakanEstimate,
  computePlotCutting,
  computeRegistryEstimate,
  formatINR,
  formatPatwariString,
  SQFT_PER_ACRE,
  SQFT_PER_GAJ,
  SQFT_PER_HECTARE,
  SQFT_PER_KACHCHA_BIGHA,
  SQFT_PER_PUCCA_BIGHA,
} from './landMath';

const SQFT_PER_BISWA = 1361.25;
const SQFT_PER_BISWANSI = 68.0625;
const SQFT_PER_KATHA = 1361.25;
const SQFT_PER_DHUR = 68.0625;
const SQFT_PER_DECIMAL = 435.6;
const SQFT_PER_GUNTHA = 1089;
const SQFT_PER_GROUND = 2400;

export interface SmartCommandPatch {
  folder?: FolderId;
  stateId?: IndiaStateId;
  khetPatch?: Partial<KhetState>;
  plotPatch?: Partial<PlotState>;
  makanPatch?: Partial<MakanState>;
  converterAreaSqFt?: number;
  converterLengthFt?: number;
  customMessage: string;
  instantHeadline: string;
  instantBullets: string[];
  speechText?: string;
}

function normalizeQuery(input: string): string {
  const devMap: Record<string, string> = {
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
  return input
    .replace(/[०-९]/g, (ch) => devMap[ch] || ch)
    .replace(/×/g, 'x')
    .replace(/,/g, '')
    .toLowerCase()
    .trim();
}

function linearToFeet(val: number, unitToken: string, karamFt: number): number {
  const u = unitToken.toLowerCase();
  if (/करम|karam/.test(u)) return val * karamFt;
  if (/गज़|गज|gaj|yard|yd/.test(u)) return val * 3;
  if (/मीटर|meter|mtr|^m$/.test(u)) return val * 3.280839895;
  if (/इंच|inch|in/.test(u)) return val / 12;
  if (/सेमी|सेंटीमीटर|cm/.test(u)) return val / 30.48;
  return val; // foot / ft
}

function linearUnitLabel(unitToken: string): string {
  const u = unitToken.toLowerCase();
  if (/करम|karam/.test(u)) return 'करम';
  if (/गज़|गज|gaj|yard|yd/.test(u)) return 'गज़';
  if (/मीटर|meter|mtr|^m$/.test(u)) return 'मीटर';
  if (/इंच|inch|in/.test(u)) return 'इंच';
  if (/सेमी|सेंटीमीटर|cm/.test(u)) return 'सेमी';
  return 'फुट';
}

function detectStateFromQuery(q: string): IndiaStateId | null {
  if (/(hsvp|huda|हुडा|एचएसवीपी|शहरी\s*मरला|urban\s*marla)/.test(q)) return 'haryana_hsvp';
  if (/(rajasthan|राजस्थान|uttar\s*pradesh|उत्तर\s*प्रदेश|\bup\b|यूपी|madhya\s*pradesh|मध्य\s*प्रदेश|\bmp\b|एमपी|biswa|बिस्वा|biswansi|बिस्वांसी)/.test(q)) {
    return 'rajasthan_up_mp';
  }
  if (/(bihar|बिहार|jharkhand|झारखंड|west\s*bengal|bengal|बंगाल|\bwb\b|katha|kattha|कठ्ठा|कट्ठा|dhur|धुर)/.test(q)) {
    return 'bihar_jharkhand_wb';
  }
  if (/(odisha|orissa|ओडिशा|उड़ीसा|maharashtra|महाराष्ट्र|south\s*india|दक्षिण|tamil|karnataka|kerala|andhra|telangana|gujarat|decimal|डिसमिल|डेसीमल|cent|सेंट|guntha|गुंठा|गुंठे|ground|ग्राउंड)/.test(q)) {
    return 'odisha_mh_south';
  }
  if (/(haryana|हरियाणा|punjab|पंजाब|patwari|पटवारी)/.test(q)) {
    return 'haryana_punjab';
  }
  return null;
}

/**
 * Extracts total target area in sq ft from phrases like
 * "1 kanal", "2 kille", "10 marle", "200 gaj", "1.5 acre", "2 bigha", "5 katha", "25 decimal", "10 guntha"
 */
function extractTargetArea(
  q: string,
  marlaStd: MarlaStandard,
): { sqFt: number; label: string; isAgri: boolean } | null {
  const kanalSqFt = marlaStd * 20;
  const sarsahiSqFt = marlaStd / 9;

  const killaM = q.match(/(\d+(?:\.\d+)?)\s*(किल्ले|किल्ला|एकड़|एकड|acre|acres|killa|kille)\b/);
  const kanalM = q.match(/(\d+(?:\.\d+)?)\s*(कनाल|kanal|kanals)\b/);
  const marlaM = q.match(/(\d+(?:\.\d+)?)\s*(मरले|मरला|marla|marle|marlas)\b/);
  const sarsahiM = q.match(/(\d+(?:\.\d+)?)\s*(सरसाही|sarsahi)\b/);
  const bighaM = q.match(/(\d+(?:\.\d+)?)\s*(कच्चा\s*बीघा|kachcha\s*bigha|पक्का\s*बीघा|pukka\s*bigha|pucca\s*bigha|बीघा|bigha|bighe)\b/);
  const biswaM = q.match(/(\d+(?:\.\d+)?)\s*(बिस्वा|biswa|biswas)\b/);
  const biswansiM = q.match(/(\d+(?:\.\d+)?)\s*(बिस्वांसी|biswansi)\b/);
  const kathaM = q.match(/(\d+(?:\.\d+)?)\s*(कठ्ठा|कट्ठा|katha|kattha|kathas)\b/);
  const dhurM = q.match(/(\d+(?:\.\d+)?)\s*(धुर|dhur|dhurs)\b/);
  const decimalM = q.match(/(\d+(?:\.\d+)?)\s*(डिसमिल|डेसीमल|decimal|decimals|सेंट|cent|cents)\b/);
  const gunthaM = q.match(/(\d+(?:\.\d+)?)\s*(गुंठा|गुंठे|guntha|gunthas|gunta)\b/);
  const groundM = q.match(/(\d+(?:\.\d+)?)\s*(ग्राउंड|ground|grounds)\b/);
  const hectareM = q.match(/(\d+(?:\.\d+)?)\s*(हेक्टेयर|hectare|hectares|ha)\b/);
  const sqFtM = q.match(/(\d+(?:\.\d+)?)\s*(वर्ग\s*फुट|sq\.?\s*ft|sqft|square\s*feet|square\s*foot)\b/);
  const sqMeterM = q.match(/(\d+(?:\.\d+)?)\s*(वर्ग\s*मीटर|sq\.?\s*m|sqm|square\s*meter)\b/);
  const gajM = q.match(/(\d+(?:\.\d+)?)\s*(वर्ग\s*गज़|वर्ग\s*गज|sq\.?\s*gaj|sq\.?\s*yd|गज़|गज|gaj|gaz)\b/);

  let total = 0;
  const parts: string[] = [];
  let isAgri = false;

  if (killaM) {
    const v = Number(killaM[1]);
    total += v * SQFT_PER_ACRE;
    parts.push(`${v} किल्ला/एकड़`);
    isAgri = true;
  }
  if (kanalM) {
    const v = Number(kanalM[1]);
    total += v * kanalSqFt;
    parts.push(`${v} कनाल`);
    isAgri = true;
  }
  if (marlaM) {
    const v = Number(marlaM[1]);
    total += v * marlaStd;
    parts.push(`${v} मरला`);
  }
  if (sarsahiM) {
    const v = Number(sarsahiM[1]);
    total += v * sarsahiSqFt;
    parts.push(`${v} सरसाही`);
  }
  if (bighaM) {
    const v = Number(bighaM[1]);
    const isKachcha = /कच्चा|kachcha/.test(bighaM[2]);
    total += v * (isKachcha ? SQFT_PER_KACHCHA_BIGHA : SQFT_PER_PUCCA_BIGHA);
    parts.push(`${v} ${isKachcha ? 'कच्चा' : 'पक्का'} बीघा`);
    isAgri = true;
  }
  if (biswaM) {
    const v = Number(biswaM[1]);
    total += v * SQFT_PER_BISWA;
    parts.push(`${v} बिस्वा`);
  }
  if (biswansiM) {
    const v = Number(biswansiM[1]);
    total += v * SQFT_PER_BISWANSI;
    parts.push(`${v} बिस्वांसी`);
  }
  if (kathaM) {
    const v = Number(kathaM[1]);
    total += v * SQFT_PER_KATHA;
    parts.push(`${v} कठ्ठा`);
  }
  if (dhurM) {
    const v = Number(dhurM[1]);
    total += v * SQFT_PER_DHUR;
    parts.push(`${v} धुर`);
  }
  if (decimalM) {
    const v = Number(decimalM[1]);
    total += v * SQFT_PER_DECIMAL;
    parts.push(`${v} डिसमिल/सेंट`);
  }
  if (gunthaM) {
    const v = Number(gunthaM[1]);
    total += v * SQFT_PER_GUNTHA;
    parts.push(`${v} गुंठा`);
  }
  if (groundM) {
    const v = Number(groundM[1]);
    total += v * SQFT_PER_GROUND;
    parts.push(`${v} ग्राउंड`);
  }
  if (hectareM) {
    const v = Number(hectareM[1]);
    total += v * SQFT_PER_HECTARE;
    parts.push(`${v} हेक्टेयर`);
    isAgri = true;
  }
  if (sqFtM) {
    const v = Number(sqFtM[1]);
    total += v;
    parts.push(`${v} वर्ग फुट`);
  }
  if (sqMeterM) {
    const v = Number(sqMeterM[1]);
    total += v * 10.7639104;
    parts.push(`${v} वर्ग मीटर`);
  }
  // Only count Gaj as area if it isn't part of "X gaj x Y gaj" or "X gaj lambai/chaudai"
  if (gajM && total === 0) {
    const v = Number(gajM[1]);
    total += v * SQFT_PER_GAJ;
    parts.push(`${v} वर्ग गज़`);
  }

  if (total <= 0) return null;
  return { sqFt: total, label: parts.join(' + '), isAgri: isAgri || total >= 10000 };
}

/**
 * 0ms All-India State Standards Instant Q&A Engine.
 * Instantly resolves state-specific land unit questions (Rajasthan/UP/MP Bigha/Biswa,
 * Bihar/Jharkhand/WB Katha/Dhur, Odisha/Maharashtra/South Acre/Decimal/Cent/Guntha,
 * Haryana/Punjab Patwari & HSVP Urban) offline in 0ms with Hindi speech output.
 */
function parseStateStandardQA(
  q: string,
  currentMarlaStd: MarlaStandard,
  currentStateId: IndiaStateId,
): SmartCommandPatch | null {
  // Never intercept general policy/legal questions (stamp duty, collector rate, circle rate, registry rules)
  if (/(स्टाम्प|stamp|ड्यूटी|duty|collector|कलेक्टर|circle\s*rate|सर्किल\s*रेट|registry|रजिस्ट्री|लोन|loan|नियम|rule|tax|टैक्स|जमाबंदी\s*कैसे)/.test(q)) {
    return null;
  }

  const detectedState = detectStateFromQuery(q);
  const mentionsRegionalUnit =
    /(बीघा|bigha|bighe|बिस्वा|biswa|बिस्वांसी|biswansi|कठ्ठा|कट्ठा|katha|kattha|धुर|dhur|डिसमिल|डेसीमल|decimal|सेंट|cent|गुंठा|गुंठे|guntha|gunta|ग्राउंड|ground)/.test(
      q,
    );
  const mentionsStandardUnit =
    /(एकड़|एकड|acre|किल्ला|किल्ले|killa|कनाल|kanal|मरला|मरले|marla|सरसाही|sarsahi|गज़|गज|gaj|फुट|foot|ft|हेक्टेयर|hectare|मानक|unit|इकाई|इकाइयां)/.test(
      q,
    );

  // Must mention either a state + land unit, or any regional Indian unit (bigha/katha/decimal/guntha/biswa/dhur)
  if (!mentionsRegionalUnit && !(detectedState && mentionsStandardUnit)) {
    return null;
  }

  const targetStateId: IndiaStateId = detectedState ?? (
    /(कठ्ठा|कट्ठा|katha|kattha|धुर|dhur)/.test(q)
      ? 'bihar_jharkhand_wb'
      : /(डिसमिल|डेसीमल|decimal|सेंट|cent|गुंठा|गुंठे|guntha|gunta|ग्राउंड|ground)/.test(q)
        ? 'odisha_mh_south'
        : /(बिस्वा|biswa|बिस्वांसी|biswansi|बीघा|bigha|bighe)/.test(q)
          ? 'rajasthan_up_mp'
          : currentStateId
  );

  const std = INDIA_STATE_STANDARDS[targetStateId];
  const effectiveMarlaStd = std.marlaStd ?? currentMarlaStd;

  // Try extracting an explicit numeric area; if none is given (e.g. "Rajasthan bigha kitne gaj"), infer 1 unit
  let areaInfo = extractTargetArea(q, effectiveMarlaStd);
  if (!areaInfo) {
    if (/(कच्चा\s*बीघा|kachcha\s*bigha)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_KACHCHA_BIGHA, label: '1 कच्चा बीघा', isAgri: true };
    } else if (/(बीघा|bigha)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_PUCCA_BIGHA, label: '1 पक्का बीघा', isAgri: true };
    } else if (/(बिस्वांसी|biswansi)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_BISWANSI, label: '1 बिस्वांसी', isAgri: false };
    } else if (/(बिस्वा|biswa)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_BISWA, label: '1 बिस्वा', isAgri: false };
    } else if (/(कठ्ठा|कट्ठा|katha|kattha)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_KATHA, label: '1 कठ्ठा', isAgri: false };
    } else if (/(धुर|dhur)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_DHUR, label: '1 धुर', isAgri: false };
    } else if (/(गुंठा|गुंठे|guntha|gunta)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_GUNTHA, label: '1 गुंठा', isAgri: false };
    } else if (/(डिसमिल|डेसीमल|decimal|सेंट|cent)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_DECIMAL, label: '1 डिसमिल/सेंट', isAgri: false };
    } else if (/(ग्राउंड|ground)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_GROUND, label: '1 ग्राउंड', isAgri: false };
    } else if (/(एकड़|एकड|acre|किल्ला|किल्ले|killa)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_ACRE, label: '1 एकड़', isAgri: true };
    } else if (/(कनाल|kanal)/.test(q)) {
      areaInfo = { sqFt: effectiveMarlaStd * 20, label: '1 कनाल', isAgri: true };
    } else if (/(मरला|मरले|marla)/.test(q)) {
      areaInfo = { sqFt: effectiveMarlaStd, label: '1 मरला', isAgri: false };
    } else if (/(सरसाही|sarsahi)/.test(q)) {
      areaInfo = { sqFt: effectiveMarlaStd / 9, label: '1 सरसाही', isAgri: false };
    }
  }

  // General State Overview when no specific unit was extracted
  if (!areaInfo) {
    return {
      stateId: targetStateId,
      customMessage: `राज्य मानक बदला गया: ${std.shortLabelHi}`,
      instantHeadline: `${std.shortLabelHi} भूमि मानक: ${std.primarySummaryHi}`,
      instantBullets: std.units.map((u) => `${u.nameHi} (${u.nameEn}): ${u.sqFt.toLocaleString('en-IN')} ft² — ${u.noteHi}`),
      speechText: `${std.shortLabelHi} के भूमि मानक के अनुसार, ${std.primarySummaryHi}`,
    };
  }

  const sqFt = areaInfo.sqFt;
  const sqGaj = sqFt / SQFT_PER_GAJ;
  const acres = sqFt / SQFT_PER_ACRE;
  const decimals = sqFt / SQFT_PER_DECIMAL;
  const gunthas = sqFt / SQFT_PER_GUNTHA;
  const biswas = sqFt / SQFT_PER_BISWA;
  const biswansis = sqFt / SQFT_PER_BISWANSI;
  const kathas = sqFt / SQFT_PER_KATHA;
  const dhurs = sqFt / SQFT_PER_DHUR;
  const areaBreak = computeAreaBreakdown(sqFt, effectiveMarlaStd);
  const localBreakdown = formatAreaForState(sqFt, targetStateId);

  const fmt = (n: number, dec = 2) =>
    Number(n.toFixed(dec)).toLocaleString('en-IN', { maximumFractionDigits: dec });

  let headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(sqGaj, 2)} वर्ग गज़ (${fmt(sqFt, 2)} वर्ग फुट)`;
  let speechText = `${std.shortLabelHi} मानक के अनुसार ${areaInfo.label} में ${fmt(sqGaj, 2)} वर्ग गज और ${fmt(sqFt, 0)} वर्ग फुट होते हैं।`;
  const bullets: string[] = [];

  if (targetStateId === 'odisha_mh_south') {
    headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(decimals, 2)} डिसमिल/सेंट · ${fmt(gunthas, 2)} गुंठा`;
    speechText = `${std.shortLabelHi} में ${areaInfo.label} में ${fmt(decimals, 2)} डिसमिल या सेंट, ${fmt(gunthas, 2)} गुंठा और ${fmt(sqFt, 0)} वर्ग फुट होते हैं।`;
    bullets.push(
      `सटीक क्षेत्रफल: ${fmt(sqFt, 2)} वर्ग फुट · ${fmt(sqGaj, 2)} वर्ग गज़ · ${fmt(acres, 4)} एकड़ · ${fmt(areaBreak.hectare, 4)} हेक्टेयर`,
    );
    bullets.push(
      `क्षेत्रीय मानक: 1 एकड़ = 100 डिसमिल/सेंट (435.6 ft²) = 40 गुंठा (1,089 ft²) · स्थानीय विभाजन: ${localBreakdown}`,
    );
  } else if (targetStateId === 'rajasthan_up_mp') {
    headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(sqGaj, 2)} वर्ग गज़ (${fmt(sqFt, 2)} वर्ग फुट)`;
    speechText = `${std.shortLabelHi} में ${areaInfo.label}, ${fmt(sqGaj, 2)} वर्ग गज, ${fmt(sqFt, 0)} वर्ग फुट और ${fmt(biswas, 2)} बिस्वा का होता है।`;
    bullets.push(
      `बीघा / बिस्वा हिसाब: ${fmt(biswas, 2)} बिस्वा · ${fmt(biswansis, 1)} बिस्वांसी (${localBreakdown})`,
    );
    bullets.push(
      `अन्य मानक: ${fmt(acres, 4)} एकड़ · ${fmt(areaBreak.hectare, 4)} हेक्टेयर · (1 पक्का बीघा = 27,225 ft² = 3,025 गज़ = 20 बिस्वा)`,
    );
  } else if (targetStateId === 'bihar_jharkhand_wb') {
    headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(sqFt, 2)} वर्ग फुट (${fmt(kathas, 2)} कठ्ठा · ${fmt(dhurs, 1)} धुर)`;
    speechText = `${std.shortLabelHi} में ${areaInfo.label}, ${fmt(sqFt, 2)} वर्ग फुट, ${fmt(sqGaj, 2)} वर्ग गज और ${fmt(dhurs, 1)} धुर का होता है।`;
    bullets.push(
      `कठ्ठा / धुर हिसाब: ${fmt(kathas, 2)} कठ्ठा · ${fmt(dhurs, 1)} धुर · ${fmt(decimals, 2)} डिसमिल (${localBreakdown})`,
    );
    bullets.push(
      `अन्य मानक: ${fmt(sqGaj, 2)} वर्ग गज़ · ${fmt(acres, 4)} एकड़ · (1 कठ्ठा = 1,361.25 ft² = 20 धुर)`,
    );
  } else {
    const patwari = formatPatwariString(areaBreak);
    headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(sqGaj, 2)} वर्ग गज़ · ${fmt(sqFt, 2)} वर्ग फुट`;
    speechText = `${std.shortLabelHi} मानक के अनुसार ${areaInfo.label} में ${fmt(sqGaj, 2)} वर्ग गज और ${fmt(sqFt, 2)} वर्ग फुट होते हैं।`;
    bullets.push(
      `पटवारी हिसाब: ${patwari} (${fmt(areaBreak.kanalsTotal, 3)} कनाल · ${fmt(areaBreak.marlasTotal, 2)} मरला)`,
    );
    bullets.push(
      `मानक सूत्र: ${std.primarySummaryHi} · एकड़: ${fmt(acres, 4)}`,
    );
  }

  bullets.push(`राज्य मानक स्वचालित रूप से "${std.shortLabelHi}" पर सेट हो गया है (0ms ऑफ़लाइन उत्तर)।`);

  return {
    stateId: targetStateId,
    converterAreaSqFt: sqFt,
    customMessage: `ऑफ़लाइन राज्य मानक (${std.shortLabelHi}) से 0ms उत्तर तैयार`,
    instantHeadline: headline,
    instantBullets: bullets,
    speechText,
  };
}

/**
 * 0ms Instantaneous Local JavaScript Smart Brain Parser.
 * Handles ALL math, reverse dimensions, plot cutting, bantwara, multi-corner fields,
 * house cost estimation, rate valuation, All-India State Q&A, and unit conversions locally in 0ms.
 */
export function parseSmartQuery(
  rawQuery: string,
  marlaStd: MarlaStandard,
  stateId: IndiaStateId = 'haryana_punjab',
): SmartCommandPatch | null {
  try {
    return parseSmartQueryInner(rawQuery, marlaStd, stateId);
  } catch {
    return null;
  }
}

function parseSmartQueryInner(
  rawQuery: string,
  marlaStd: MarlaStandard,
  stateId: IndiaStateId,
): SmartCommandPatch | null {
  const q = normalizeQuery(rawQuery);
  if (!q) return null;

  const karamFt = marlaStd === 272.25 ? 5.5 : 5.0;
  const kanalSqFt = marlaStd * 20;
  const sarsahiSqFt = marlaStd / 9;
  const stdLabel = marlaStd === 272.25 ? 'गांव / पटवारी (272.25 ft²)' : 'शहरी / HSVP (225 ft²)';

  // 1. MULTI-CORNER FIELD QUERY (e.g. "5 कोने का खेत" / "6 corner khet")
  const cornerMatch = q.match(/([3-8])\s*(कोने|कोना|कोनों|corner|corners|sides|भुजा|भुजाएं)/);
  if (cornerMatch) {
    const c = Math.max(3, Math.min(8, Number(cornerMatch[1])));
    const mc = buildDefaultMultiCorner(c);
    return {
      folder: 'folderKhet',
      khetPatch: {
        action: 'multi_corner',
        multiCorner: mc,
      },
      customMessage: `${c} कोनों वाले टेढ़े खेत का 3D नक्शा तैयार है।`,
      instantHeadline: `${c} कोनों वाला टेढ़ा खेत (3D हेरोन त्रिकोण मोड सक्रिय)`,
      instantBullets: [
        `3D नक्शे में ${c} कोने (A से ${String.fromCharCode(64 + c)} तक) और ${c - 2} सटीक त्रिकोण लोड हो गए हैं।`,
        `दाईं ओर प्रत्येक भुजा और तिरछी नाप (विकर्ण) बदलकर अपना सटीक रकबा तुरंत निकालें।`,
      ],
    };
  }

  // 2. COLONY PLOT CUTTING IN KILLA / ACRE / KANAL / BIGHA
  // e.g. "1 kille me 200 gaj ke kitne plot katenge" or "2 acre me 150 gaj plot 20 ft gali"
  const isPlotCutQuery =
    /(प्लॉट|प्लाट|plot|plots|colony|कॉलोनी)/.test(q) &&
    /(किल्ले|किल्ला|एकड़|एकड|acre|killa|kille|कनाल|kanal|बीघा|bigha|हेक्टेयर|hectare)/.test(q);

  if (isPlotCutQuery) {
    const killaCount = Number(
      q.match(/(\d+(?:\.\d+)?)\s*(किल्ले|किल्ला|एकड़|एकड|acre|killa|kille)/)?.[1] || 0,
    );
    const kanalCount = Number(q.match(/(\d+(?:\.\d+)?)\s*(कनाल|kanal)/)?.[1] || 0);
    const bighaCount = Number(q.match(/(\d+(?:\.\d+)?)\s*(बीघा|bigha)/)?.[1] || 0);
    const gajMatch = q.match(/(\d+(?:\.\d+)?)\s*(गज़|गज|gaj|gaz|yd)/);
    const roadMatch = q.match(/(\d+(?:\.\d+)?)\s*(फुट|foot|ft)?\s*(रास्ता|गली|road|gali|street)/);

    const targetSqFt =
      killaCount > 0
        ? killaCount * SQFT_PER_ACRE
        : kanalCount > 0
          ? kanalCount * kanalSqFt
          : bighaCount > 0
            ? bighaCount * SQFT_PER_PUCCA_BIGHA
            : SQFT_PER_ACRE;

    const widthFt = 198;
    const lengthFt = Math.round(targetSqFt / widthFt);
    const plotGaj = gajMatch ? Math.max(25, Number(gajMatch[1])) : 200;
    const roadFt = roadMatch ? Number(roadMatch[1]) : 20;

    const cutWithRoad = computePlotCutting(lengthFt, widthFt, roadFt, 0, plotGaj);
    const rawCountNoRoad = Math.floor(targetSqFt / (plotGaj * SQFT_PER_GAJ));
    const totalGaj = targetSqFt / SQFT_PER_GAJ;

    return {
      folder: 'folderKhet',
      khetPatch: {
        action: 'cut_plots',
        lengthFt,
        widthFt,
        roadFt,
        khalFt: 0,
        plotGaj,
      },
      customMessage: `3D प्लॉट कटिंग तैयार: ${plotGaj} गज़ के ${cutWithRoad.totalPlots} प्लॉट (${roadFt} फुट गली सहित)।`,
      instantHeadline: `${roadFt} फुट गली सहित कुल ${cutWithRoad.totalPlots} प्लॉट कटेंगे (${plotGaj} गज़ के)`,
      instantBullets: [
        `कुल ज़मीन: ${Math.round(targetSqFt).toLocaleString('en-IN')} ft² (${totalGaj.toFixed(1)} वर्ग गज़)`,
        `${roadFt} फुट गली में गया रकबा: ${(cutWithRoad.roadSqFt / 9).toFixed(1)} वर्ग गज़ · शुद्ध प्लॉट योग्य ज़मीन: ${(cutWithRoad.netSqFt / 9).toFixed(1)} वर्ग गज़`,
        `गली सहित प्लॉट: ${cutWithRoad.totalPlots} प्लॉट (शेष ${cutWithRoad.leftoverGaj.toFixed(1)} गज़) · बिना गली सीधा हिसाब: ${rawCountNoRoad} प्लॉट`,
      ],
    };
  }

  // 3. REVERSE-DIMENSION QUERIES (0ms!)
  // e.g. "50 foot ki lambhai hai to 1 kanal me chodai kitni hogi"
  // e.g. "200 gaj plot me 30 ft front hai to gehrai kitni hogi"
  // e.g. "1 kille me 198 ft chaudai hai to lambai kitni"
  const asksMissingDim =
    /(चौड़ाई|चौडाई|chodai|chaudai|width|लंबाई|लम्बाई|lambai|lambhai|length|गहराई|gehrai|depth|front|फ्रंट|kitni\s*hogi|कितनी\s*होगी|kitna\s*hoga|कितना\s*होगा|कितने\s*फुट)/.test(
      q,
    );

  // Extract a known linear dimension (number + linear unit)
  const knownDimMatch = q.match(
    /(\d+(?:\.\d+)?)\s*(फुट|फीट|foot|feet|ft|करम|karam|मीटर|meter|mtr|गज़|गज|gaj|gaz)\s*(?:की|का|के|ki|ka|ke)?\s*(?:लंबाई|लम्बाई|lambai|lambhai|length|चौड़ाई|चौडाई|chodai|chaudai|width|फ्रंट|front|गहराई|gehrai|side|भुजा)?/,
  );

  // Make sure we don't confuse "X x Y" with reverse dimension
  const hasMultiply = /(\d+(?:\.\d+)?)\s*(?:[a-z\u0900-\u097f]*)\s*(?:x|\*|by|गुणा|बाई)\s*(\d+(?:\.\d+)?)/.test(q);

  if (asksMissingDim && knownDimMatch && !hasMultiply) {
    // Strip the known dimension substring before extracting target area so e.g. "30 gaj lambai" isn't read as area
    const withoutKnown = q.replace(knownDimMatch[0], ' ');
    const targetArea = extractTargetArea(withoutKnown, marlaStd);

    if (targetArea && targetArea.sqFt > 0) {
      const givenVal = Number(knownDimMatch[1]);
      const givenUnit = knownDimMatch[2];
      const givenFt = linearToFeet(givenVal, givenUnit, karamFt);

      if (givenFt > 0) {
        const missingFt = targetArea.sqFt / givenFt;
        const missingKaram = missingFt / karamFt;
        const missingGaj = missingFt / 3;
        const missingMeter = missingFt / 3.280839895;

        const askingWidth = /(चौड़ाई|चौडाई|chodai|chaudai|width|गहराई|gehrai|depth)/.test(q) &&
          !/(चौड़ाई|चौडाई|chodai|chaudai|width)\s*(है|hai)/.test(q);

        const lengthFt = askingWidth ? givenFt : missingFt;
        const widthFt = askingWidth ? missingFt : givenFt;
        const targetLabel = askingWidth ? 'चौड़ाई' : 'लंबाई';
        const givenLabel = askingWidth ? 'लंबाई' : 'चौड़ाई';

        const areaBreak = computeAreaBreakdown(targetArea.sqFt, marlaStd);

        if (targetArea.isAgri) {
          return {
            folder: 'folderKhet',
            khetPatch: {
              action: 'measure',
              lengthFt: Math.round(lengthFt * 100) / 100,
              widthFt: Math.round(widthFt * 100) / 100,
            },
            customMessage: `3D खेत अपडेट: ${lengthFt.toFixed(2)} ft × ${widthFt.toFixed(2)} ft`,
            instantHeadline: `${targetArea.label} में ${targetLabel} = ${missingFt.toFixed(2)} फुट होगी`,
            instantBullets: [
              `सटीक सूत्र (${stdLabel}): ${Math.round(targetArea.sqFt).toLocaleString('en-IN')} ft² ÷ ${givenFt.toFixed(2)} ft (${givenLabel}) = ${missingFt.toFixed(2)} फुट`,
              `अन्य इकाइयों में ${targetLabel}: ${missingKaram.toFixed(2)} करम · ${missingGaj.toFixed(2)} गज़ · ${missingMeter.toFixed(2)} मीटर`,
              `कुल क्षेत्रफल: ${formatPatwariString(areaBreak)} (${areaBreak.sqGaj.toFixed(1)} वर्ग गज़) — 3D नक्शा अपडेट हो गया है।`,
            ],
          };
        }

        return {
          folder: 'folderPlot',
          plotPatch: {
            shape: 'rect',
            unit: 'ft',
            length: Math.round(lengthFt * 100) / 100,
            width: Math.round(widthFt * 100) / 100,
          },
          customMessage: `3D प्लॉट अपडेट: ${lengthFt.toFixed(2)} ft × ${widthFt.toFixed(2)} ft`,
          instantHeadline: `${targetArea.label} में ${targetLabel} = ${missingFt.toFixed(2)} फुट होगी`,
          instantBullets: [
            `सटीक सूत्र (${stdLabel}): ${targetArea.sqFt.toFixed(2)} ft² ÷ ${givenFt.toFixed(2)} ft (${givenVal} ${linearUnitLabel(givenUnit)} ${givenLabel}) = ${missingFt.toFixed(2)} फुट`,
            `अन्य इकाइयों में ${targetLabel}: ${missingGaj.toFixed(2)} गज़ · ${missingKaram.toFixed(2)} करम · ${missingMeter.toFixed(2)} मीटर`,
            `3D प्लॉट मॉडल (${lengthFt.toFixed(1)} × ${widthFt.toFixed(1)} फुट) तुरंत अपडेट हो गया है।`,
          ],
        };
      }
    }
  }

  // 4. BANTWARA / BROTHER SHARE DIVISION
  if (/(बंटवारा|बटवारा|bantwara|batwara|भाई|bhai|हिस्से|हिससे|hisse|share)/.test(q)) {
    const shareMatch = q.match(/(\d+)\s*(भाई|भाइयों|bhai|हिस्से|हिस्सा|hisse|share|shares|brother)/);
    const roadMatch = q.match(/(\d+(?:\.\d+)?)\s*(फुट|foot|ft)?\s*(रास्ता|गली|road|rasta|gali)/);
    const khalMatch = q.match(/(\d+(?:\.\d+)?)\s*(फुट|foot|ft)?\s*(खाल|khal)/);
    const dimMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:x|\*|by|गुणा|बाई)\s*(\d+(?:\.\d+)?)/);

    const shares = shareMatch ? Math.max(2, Math.min(10, Number(shareMatch[1]))) : 2;
    const roadFt = roadMatch ? Number(roadMatch[1]) : 20;
    const khalFt = khalMatch ? Number(khalMatch[1]) : 0;

    let lengthFt = 220;
    let widthFt = 198;
    if (dimMatch) {
      lengthFt = Number(dimMatch[1]);
      widthFt = Number(dimMatch[2]);
    } else {
      const areaM = extractTargetArea(q, marlaStd);
      if (areaM && areaM.sqFt > 0) {
        widthFt = 198;
        lengthFt = Math.round((areaM.sqFt / widthFt) * 10) / 10;
      }
    }

    const cut = computePlotCutting(lengthFt, widthFt, roadFt, khalFt, 200);
    const shareArea = computeAreaBreakdown(cut.netSqFt / shares, marlaStd);

    return {
      folder: 'folderKhet',
      khetPatch: {
        action: 'bantwara',
        lengthFt,
        widthFt,
        roadFt,
        khalFt,
        shares,
      },
      customMessage: `${shares} हिस्सों में 3D बंटवारा तैयार (${roadFt} ft रास्ता घटाकर)।`,
      instantHeadline: `${shares} भाइयों का बंटवारा: प्रति हिस्सा ${formatPatwariString(shareArea)}`,
      instantBullets: [
        `खेत साइज: ${lengthFt} × ${widthFt} फुट · रास्ता: ${roadFt} फुट · खाल: ${khalFt} फुट`,
        `रास्ता + खाल में गया रकबा: ${((cut.roadSqFt + cut.khalSqFt) / 9).toFixed(1)} वर्ग गज़`,
        `प्रत्येक हिस्सेदार को मिलेगा: ${shareArea.sqGaj.toFixed(1)} वर्ग गज़ (${Math.round(shareArea.sqFt).toLocaleString('en-IN')} ft²) — 3D नक्शे में अलग-अलग रंगों में दिखाया गया है।`,
      ],
    };
  }

  // 5. HOUSE / MAKAN CONSTRUCTION COST & MATERIAL
  if (/(मकान|घर|makan|house|मंजिल|मंज़िल|manjil|manzil|floor|storey|story|निर्माण|construction)/.test(q)) {
    const dimMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:x|\*|by|गुणा|बाई)\s*(\d+(?:\.\d+)?)/);
    const floorMatch = q.match(/(\d+)\s*(मंजिल|मंज़िल|manjil|manzil|floor|story|storey)/);
    const areaOnly = !dimMatch ? extractTargetArea(q, marlaStd) : null;

    let plotLengthFt = 50;
    let plotWidthFt = 30;
    if (dimMatch) {
      const a = Math.max(15, Number(dimMatch[1]));
      const b = Math.max(15, Number(dimMatch[2]));
      plotLengthFt = Math.max(a, b);
      plotWidthFt = Math.min(a, b);
    } else if (areaOnly && areaOnly.sqFt >= 200 && areaOnly.sqFt <= 15000) {
      plotWidthFt = Math.round(Math.sqrt(areaOnly.sqFt * 0.6));
      plotLengthFt = Math.round(areaOnly.sqFt / plotWidthFt);
    }

    const floors = floorMatch ? Math.max(1, Math.min(4, Number(floorMatch[1]))) : 2;
    const quality: MakanState['quality'] =
      /(लग्जरी|लग्ज़री|luxury)/.test(q)
        ? 'luxury'
        : /(साधारण|basic|standard|सस्ता)/.test(q)
          ? 'standard'
          : 'medium';

    const est = computeMakanEstimate(plotLengthFt, plotWidthFt, floors, 75, quality);

    return {
      folder: 'folderMakan',
      makanPatch: {
        plotLengthFt,
        plotWidthFt,
        floors,
        quality,
      },
      customMessage: `3D मकान मॉडल (${plotWidthFt}×${plotLengthFt} ft, ${floors} मंजिल) तैयार है।`,
      instantHeadline: `${plotWidthFt}×${plotLengthFt} ft (${floors} मंजिल) मकान का अनुमानित खर्च: ${formatINR(est.totalCost)}`,
      instantBullets: [
        `कुल निर्मित क्षेत्र (75% कवर्ड): ${est.totalBuiltUpSqFt.toLocaleString('en-IN')} ft² (₹${est.ratePerSqFt}/ft²)`,
        `अनुमानित सामग्री: ${est.cementBags} सीमेंट बैग · ${est.steelTons.toFixed(2)} टन सरिया · ${est.bricks.toLocaleString('en-IN')} ईंटें`,
        `रेत: ${est.sandCft} cft · बजरी: ${est.aggregateCft} cft — 3D मकान नक्शा अपडेट हो गया है।`,
      ],
    };
  }

  // 6. DIMENSION MULTIPLICATION (e.g. "70 gaj x 30 gaj", "40 karam x 36 karam", "60 x 30", "220 by 198")
  const dims = q.match(
    /(\d+(?:\.\d+)?)\s*(गज़|गज|gaj|gaz|करम|karam|मीटर|meter|mtr|m|फुट|फीट|foot|feet|ft)?\s*(?:x|\*|by|गुणा|बाई)\s*(\d+(?:\.\d+)?)\s*(गज़|गज|gaj|gaz|करम|karam|मीटर|meter|mtr|m|फुट|फीट|foot|feet|ft)?/,
  );
  if (dims) {
    const n1 = Number(dims[1]);
    const uToken = dims[2] || dims[4] || 'ft';
    const n2 = Number(dims[3]);

    let plotUnit: PlotState['unit'] = 'ft';
    if (/गज़|गज|gaj|gaz/.test(uToken)) plotUnit = 'gaj';
    else if (/करम|karam/.test(uToken)) plotUnit = 'karam';
    else if (/मीटर|meter|mtr|^m$/.test(uToken)) plotUnit = 'm';

    const ft1 = linearToFeet(n1, uToken, karamFt);
    const ft2 = linearToFeet(n2, uToken, karamFt);
    const sqFt = ft1 * ft2;
    const area = computeAreaBreakdown(sqFt, marlaStd);
    const patwari = formatPatwariString(area);

    const isAgri = sqFt >= 12000 && !/(प्लॉट|प्लाट|plot|रूड़ी|rudi)/.test(q);
    if (isAgri) {
      return {
        folder: 'folderKhet',
        khetPatch: {
          action: 'measure',
          lengthFt: Math.round(ft1 * 100) / 100,
          widthFt: Math.round(ft2 * 100) / 100,
        },
        customMessage: `3D खेत अपडेट: ${ft1.toFixed(1)} × ${ft2.toFixed(1)} फुट`,
        instantHeadline: `${n1} × ${n2} ${linearUnitLabel(uToken)} = ${patwari} (${area.sqGaj.toLocaleString('en-IN', { maximumFractionDigits: 1 })} वर्ग गज़)`,
        instantBullets: [
          `फुट में साइज: ${ft1.toFixed(1)} ft × ${ft2.toFixed(1)} ft = ${Math.round(sqFt).toLocaleString('en-IN')} वर्ग फुट`,
          `एकड़ / किल्ला: ${area.acres.toFixed(4)} एकड़ · पक्का बीघा: ${area.puccaBigha.toFixed(2)} · हेक्टेयर: ${area.hectare.toFixed(4)} ha`,
          `सक्रिय मानक (${stdLabel}) के अनुसार 3D खेत मॉडल तुरंत अपडेट कर दिया गया है।`,
        ],
      };
    }

    return {
      folder: 'folderPlot',
      plotPatch: {
        shape: 'rect',
        unit: plotUnit,
        length: n1,
        width: n2,
      },
      customMessage: `3D प्लॉट अपडेट: ${n1} × ${n2} ${linearUnitLabel(uToken)}`,
      instantHeadline: `${n1} × ${n2} ${linearUnitLabel(uToken)} = ${area.sqGaj.toLocaleString('en-IN', { maximumFractionDigits: 2 })} वर्ग गज़ (${patwari})`,
      instantBullets: [
        `फुट में साइज: ${ft1.toFixed(1)} ft × ${ft2.toFixed(1)} ft = ${Math.round(sqFt).toLocaleString('en-IN')} वर्ग फुट`,
        `पटवारी हिसाब (${stdLabel}): ${area.marlasTotal.toFixed(2)} मरला (${area.kanalsTotal.toFixed(3)} कनाल)`,
        `परिमाप (बाउंड्री): ${(2 * (ft1 + ft2)).toFixed(1)} फुट — 3D प्लॉट व चारदीवारी व्यू अपडेट हो गया है।`,
      ],
    };
  }

  // 7. PLOT RATE & REGISTRY VALUATION (e.g. "200 gaj 18000 rate" or "150 gaj @ 25000")
  const rateValMatch = q.match(
    /(\d+(?:\.\d+)?)\s*(गज़|गज|gaj|gaz)\s*(?:@|at|भाव|rate|कीमत|₹|rs)?\s*(\d+(?:\.\d+)?)\s*(?:₹|rs|रुपये|rupay|rate|भाव|\/गज़|per)?/,
  );
  if (rateValMatch && Number(rateValMatch[3]) >= 500) {
    const gaj = Number(rateValMatch[1]);
    const rate = Number(rateValMatch[3]);
    const regF = computeRegistryEstimate(gaj, rate, 'female', true);
    const regM = computeRegistryEstimate(gaj, rate, 'male', true);
    const sideFt = Math.round(Math.sqrt(gaj * 9) * 10) / 10;

    return {
      folder: 'folderPlot',
      plotPatch: {
        shape: 'rect',
        unit: 'ft',
        length: sideFt,
        width: sideFt,
        ratePerGaj: rate,
      },
      customMessage: `${gaj} गज़ प्लॉट की कीमत व रजिस्ट्री हिसाब तैयार है।`,
      instantHeadline: `${gaj} गज़ × ₹${rate.toLocaleString('en-IN')}/गज़ = ${formatINR(regF.propertyValue)}`,
      instantBullets: [
        `शहरी महिला स्टाम्प ड्यूटी (5%): ${formatINR(regF.stampDuty)} + रजिस्ट्रेशन ${formatINR(regF.regFee)} = कुल ${formatINR(regF.totalCost)}`,
        `शहरी पुरुष स्टाम्प ड्यूटी (7%): ${formatINR(regM.stampDuty)} + रजिस्ट्रेशन ${formatINR(regM.regFee)} = कुल ${formatINR(regM.totalCost)}`,
      ],
    };
  }

  // 8. PURE LENGTH UNIT CONVERSION (e.g. "1 karam me kitne foot", "10 meter kitne foot", "1 gaj me kitne inch")
  const lenConvMatch = q.match(
    /^(\d+(?:\.\d+)?)\s*(करम|karam|मीटर|meter|mtr|m|गज़|गज|gaj|gaz|फुट|फीट|foot|feet|ft|इंच|inch|सेमी|सेंटीमीटर|cm)\b/,
  );
  const asksLengthUnit = /(फुट|फीट|foot|feet|ft|इंच|inch|सेमी|cm|मीटर|meter|करम|karam|गज़|गज|gaj)/.test(
    q.replace(lenConvMatch?.[0] ?? '', ''),
  );
  const mentionsAreaWord = /(वर्ग|sq|square|मरला|मरले|marla|कनाल|kanal|किल्ला|किल्ले|killa|एकड़|acre|बीघा|bigha|बिस्वा|biswa|कठ्ठा|कट्ठा|katha|धुर|dhur|डिसमिल|decimal|सेंट|cent|गुंठा|guntha|हेक्टेयर|hectare|सरसाही|sarsahi)/.test(
    q,
  );

  if (lenConvMatch && asksLengthUnit && !mentionsAreaWord) {
    const val = Number(lenConvMatch[1]);
    const uToken = lenConvMatch[2];
    const ft = linearToFeet(val, uToken, karamFt);

    return {
      folder: 'folderConverter',
      converterLengthFt: ft,
      customMessage: `लंबाई कन्वर्टर अपडेट: ${val} ${linearUnitLabel(uToken)} = ${ft.toFixed(3)} फुट`,
      instantHeadline: `${val} ${linearUnitLabel(uToken)} = ${ft.toFixed(3)} फुट · ${(ft * 12).toFixed(2)} इंच · ${(ft / 3.280839895).toFixed(3)} मीटर`,
      instantBullets: [
        `गज़ (Yard): ${(ft / 3).toFixed(3)} गज़ · करम (${karamFt} ft मानक): ${(ft / karamFt).toFixed(3)} करम`,
        `सेंटीमीटर (cm): ${(ft * 30.48).toFixed(2)} cm — सभी 6 लंबाई बॉक्स कन्वर्टर टैब में अपडेट हो गए हैं।`,
      ],
    };
  }

  // 8.5. ALL-INDIA STATE STANDARDS INSTANT Q&A (0ms Offline Knowledge Base!)
  // Handles Rajasthan/UP/MP Bigha/Biswa, Bihar/Jharkhand/WB Katha/Dhur, Odisha/MH/South Acre/Decimal/Cent/Guntha, Haryana/Punjab & HSVP
  const stateQA = parseStateStandardQA(q, marlaStd, stateId);
  if (stateQA) {
    return stateQA;
  }

  // 9. PURE AREA UNIT CONVERSION (e.g. "1 kanal me kitne gaj", "4 kanal 10 marle kitne gaj", "1 marla me kitne foot", "1 hectare kitne kille")
  const pureArea = extractTargetArea(q, marlaStd);
  if (pureArea && pureArea.sqFt > 0) {
    const area = computeAreaBreakdown(pureArea.sqFt, marlaStd);
    const patwari = formatPatwariString(area);
    const sarsahiCount = pureArea.sqFt / sarsahiSqFt;

    return {
      folder: 'folderConverter',
      converterAreaSqFt: pureArea.sqFt,
      customMessage: `यूनिट कन्वर्टर अपडेट: ${pureArea.label} = ${area.sqGaj.toFixed(2)} वर्ग गज़`,
      instantHeadline: `${pureArea.label} = ${area.sqGaj.toLocaleString('en-IN', { maximumFractionDigits: 2 })} वर्ग गज़ · ${area.sqFt.toLocaleString('en-IN', { maximumFractionDigits: 2 })} वर्ग फुट`,
      instantBullets: [
        `पटवारी हिसाब (${stdLabel}): ${patwari} (कुल ${area.marlasTotal.toFixed(2)} मरला · ${sarsahiCount.toFixed(1)} सरसाही)`,
        `एकड़/किल्ला: ${area.acres.toFixed(4)} · कनाल: ${area.kanalsTotal.toFixed(3)} · पक्का बीघा: ${area.puccaBigha.toFixed(3)} · हेक्टेयर: ${area.hectare.toFixed(5)}`,
        `सभी 9 क्षेत्रफल बॉक्स "5. यूनिट कन्वर्टर" टैब में तुरंत अपडेट कर दिए गए हैं।`,
      ],
    };
  }

  // 10. TAB NAVIGATION SHORTCUTS (0ms!)
  if (/(कन्वर्टर|यूनिट|converter|convert)/.test(q) && !/\?/.test(q)) {
    return {
      folder: 'folderConverter',
      customMessage: '5. यूनिट कन्वर्टर खोल दिया गया है।',
      instantHeadline: 'ऑल-यूनिट क्षेत्रफल व लंबाई कन्वर्टर सक्रिय',
      instantBullets: [
        'किसी भी एक बॉक्स में संख्या लिखते ही सभी 9 क्षेत्रफल और 6 लंबाई इकाइयां तुरंत बदल जाएंगी।',
      ],
    };
  }

  if (/(सैटेलाइट|satellite|मैप|map|फर्द|जमाबंदी|fard|jamabandi)/.test(q) && !/(कैसे|क्या|कितनी|नियम|rate|रेट|rule|how|what)/.test(q)) {
    return {
      folder: 'folderSatDocs',
      customMessage: 'सैटेलाइट मैप व फर्द / जमाबंदी फोल्डर खोल दिया गया है।',
      instantHeadline: 'सैटेलाइट मैप नाप व सरकारी फर्द पोर्टल सक्रिय',
      instantBullets: [
        'सैटेलाइट मैप पर खेत के कोनों पर टैप करके तुरंत एकड़, कनाल, मरला और गज़ में रकबा नापें।',
      ],
    };
  }

  // 11. PURE NUMERIC ARITHMETIC FALLBACK (e.g. "5445 / 50", "220 * 198", "43560 / 1800") — 0ms!
  const cleanExpr = q.replace(/\s+/g, '');
  if (/^\d+(?:\.\d+)?([+\-*/x]\d+(?:\.\d+)?)+$/.test(cleanExpr)) {
    const tokens = cleanExpr.replace(/x/g, '*').match(/(\d+(?:\.\d+)?|[+\-*/])/g);
    if (tokens && tokens.length >= 3) {
      // Safe deterministic arithmetic evaluator (mul/div first, then add/sub) — zero eval()
      const nums: number[] = [];
      const ops: string[] = [];
      for (const tok of tokens) {
        if (/^[+\-*/]$/.test(tok)) ops.push(tok);
        else nums.push(Number(tok));
      }
      if (nums.length === ops.length + 1) {
        let i = 0;
        while (i < ops.length) {
          if (ops[i] === '*' || ops[i] === '/') {
            const res = ops[i] === '*' ? nums[i] * nums[i + 1] : nums[i + 1] === 0 ? NaN : nums[i] / nums[i + 1];
            nums.splice(i, 2, res);
            ops.splice(i, 1);
          } else {
            i++;
          }
        }
        let total = nums[0];
        for (let j = 0; j < ops.length; j++) {
          total = ops[j] === '+' ? total + nums[j + 1] : total - nums[j + 1];
        }
        if (Number.isFinite(total)) {
          return {
            customMessage: `गणना परिणाम: ${Number(total.toFixed(4))}`,
            instantHeadline: `${rawQuery.trim()} = ${Number(total.toFixed(4)).toLocaleString('en-IN')}`,
            instantBullets: [
              `यदि यह वर्ग फुट है: ${(total / 9).toFixed(2)} वर्ग गज़ · ${(total / marlaStd).toFixed(2)} मरला`,
              `यदि यह फुट (लंबाई) है: ${(total / karamFt).toFixed(2)} करम · ${(total / 3).toFixed(2)} गज़`,
            ],
          };
        }
      }
    }
  }

  return null;
}

/**
 * Checks whether a query contains numbers/dimensions (used to prevent unnecessary API calls).
 */
export function hasNumbersOrDimensions(rawQuery: string): boolean {
  const q = normalizeQuery(rawQuery);
  return /\d/.test(q);
}

export function speakHindi(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'hi-IN';
    utter.rate = 0.96;
    utter.pitch = 1.0;
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function buildWhatsAppUrl(reportText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(reportText)}`;
}
