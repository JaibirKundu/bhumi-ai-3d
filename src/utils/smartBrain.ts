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
  SQFT_PER_PUCCA_BIGHA,
} from './landMath';
import { computeBatwaraPlan, formatCleanNum } from './batwaraMath';
import { computeLandArithmetic, solveChaturbhuj, type LandRecordKMS } from './patwariMathEngine';

const SQFT_PER_BISWA = 1361.25;
const SQFT_PER_BISWANSI = 68.0625;
const SQFT_PER_DHUR = 68.06;
const SQFT_PER_CHATAK = 45;
const SQFT_PER_LESSA = 144;
const SQFT_PER_DECIMAL = 435.6;
const SQFT_PER_GUNTHA = 1089;
const SQFT_PER_VAAR = 9;
const SQFT_PER_GROUND = 2400;
const SQFT_PER_ANKANAM = 72;
const SQFT_PER_KUNCHAM = 4356;
const SQFT_PER_KACHHA_BIGHA_RJ = 17424;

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
  if (/(hsvp|huda|gmada|puda|हुडा|एचएसवीपी|गमाडा|शहरी\s*मरला|urban\s*marla)/.test(q)) {
    return 'haryana_hsvp';
  }
  if (/(gujarat|gujrat|गुजरात|daman|diu|dadra|nagar\s*haveli|दमन|दीव|vigha|वीघा|vaar|वार)/.test(q)) {
    return 'gujarat';
  }
  if (/(maharashtra|महाराष्ट्र|\bgoa\b|गोवा|mumbai|pune)/.test(q)) {
    return 'maharashtra_goa';
  }
  if (/(tamil\s*nadu|tamilnadu|तमिलनाडु|\btn\b|chennai|kerala|केरल|puducherry|pondicherry|पुडुचेरी|lakshadweep|लक्षद्वीप|ground|ग्राउंड)/.test(q)) {
    return 'south_tn_kl';
  }
  if (/(andhra|आंध्र|telangana|तेलंगाना|karnataka|कर्नाटक|hyderabad|bengaluru|bangalore|ankanam|अंकनम्|अंकनम|kuncham|कुंचम)/.test(q)) {
    return 'south_ap_ts_ka';
  }
  if (/(west\s*bengal|bengal|बंगाल|\bwb\b|kolkata|andaman|nicobar|अंडमान|chatak|छटाक)/.test(q)) {
    return 'west_bengal';
  }
  if (/(assam|असम|tripura|त्रिपुरा|manipur|मणिपुर|meghalaya|मेघालय|nagaland|नागालैंड|mizoram|मिज़ोरम|मिजोरम|arunachal|अरुणाचल|sikkim|सिक्किम|north\s*east|northeast|पूर्वोत्तर|lessa|लेस्सा)/.test(q)) {
    return 'assam_northeast';
  }
  if (/(odisha|orissa|ओडिशा|उड़ीसा|bhubaneswar)/.test(q)) {
    return 'odisha';
  }
  if (/(madhya\s*pradesh|मध्य\s*प्रदेश|\bmp\b|एमपी|chhattisgarh|छत्तीसगढ़|\bcg\b)/.test(q)) {
    return 'mp_cg';
  }
  if (/(bihar|बिहार|jharkhand|झारखंड|patna|ranchi|dhur|धुर)/.test(q)) {
    return 'bihar_jharkhand';
  }
  if (/(rajasthan|राजस्थान|uttar\s*pradesh|उत्तर\s*प्रदेश|\bup\b|यूपी|uttarakhand|उत्तराखंड|\buk\b|delhi|दिल्ली|biswa|बिस्वा|biswansi|बिस्वांसी|kachha\s*bigha|kachcha\s*bigha|कच्चा\s*बीघा)/.test(q)) {
    return 'rajasthan_up_uk';
  }
  if (/(haryana|हरियाणा|punjab|पंजाब|himachal|हिमाचल|\bhp\b|jammu|जम्मू|kashmir|कश्मीर|j&k|ladakh|लद्दाख|chandigarh|चंडीगढ़|patwari|पटवारी)/.test(q)) {
    return 'haryana_punjab';
  }
  if (/(south\s*india|दक्षिण\s*भारत)/.test(q)) {
    return 'south_tn_kl';
  }
  return null;
}

/**
 * Extracts total target area in sq ft respecting active state's exact Bigha / Katha / Marla sizes.
 */
function extractTargetArea(
  q: string,
  marlaStd: MarlaStandard,
  stateId: IndiaStateId = 'haryana_punjab',
): { sqFt: number; label: string; isAgri: boolean } | null {
  const std = INDIA_STATE_STANDARDS[stateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;
  const kanalSqFt = marlaStd * 20;
  const sarsahiSqFt = marlaStd / 9;
  const stateBighaSqFt = std.bighaSqFt || SQFT_PER_PUCCA_BIGHA;
  const stateKathaSqFt = std.kathaSqFt || 1361.25;

  const killaM = q.match(/(\d+(?:\.\d+)?)\s*(किल्ले|किल्ला|एकड़|एकड|acre|acres|killa|kille)\b/);
  const kanalM = q.match(/(\d+(?:\.\d+)?)\s*(कनाल|kanal|kanals)\b/);
  const marlaM = q.match(/(\d+(?:\.\d+)?)\s*(मरले|मरला|marla|marle|marlas)\b/);
  const sarsahiM = q.match(/(\d+(?:\.\d+)?)\s*(सरसाही|sarsahi)\b/);
  const vighaM = q.match(/(\d+(?:\.\d+)?)\s*(वीघा|vigha|vighe)\b/);
  const bighaM = q.match(
    /(\d+(?:\.\d+)?)\s*(कच्चा\s*बीघा|kachcha\s*bigha|kachha\s*bigha|पक्का\s*बीघा|pukka\s*bigha|pucca\s*bigha|बीघा|bigha|bighe)\b/,
  );
  const biswaM = q.match(/(\d+(?:\.\d+)?)\s*(बिस्वा|biswa|biswas)\b/);
  const biswansiM = q.match(/(\d+(?:\.\d+)?)\s*(बिस्वांसी|biswansi)\b/);
  const kathaM = q.match(/(\d+(?:\.\d+)?)\s*(कठ्ठा|कट्ठा|katha|kattha|kathas)\b/);
  const dhurM = q.match(/(\d+(?:\.\d+)?)\s*(धुर|dhur|dhurs)\b/);
  const chatakM = q.match(/(\d+(?:\.\d+)?)\s*(छटाक|chatak|chataks)\b/);
  const lessaM = q.match(/(\d+(?:\.\d+)?)\s*(लेस्सा|lessa|lessas)\b/);
  const decimalM = q.match(/(\d+(?:\.\d+)?)\s*(डिसमिल|डेसीमल|dismil|decimal|decimals|सेंट|cent|cents)\b/);
  const gunthaM = q.match(/(\d+(?:\.\d+)?)\s*(गुंठा|गुंठे|guntha|gunthas|gunta)\b/);
  const vaarM = q.match(/(\d+(?:\.\d+)?)\s*(वार|vaar|vaars)\b/);
  const groundM = q.match(/(\d+(?:\.\d+)?)\s*(ग्राउंड|ground|grounds)\b/);
  const ankanamM = q.match(/(\d+(?:\.\d+)?)\s*(अंकनम्|अंकनम|ankanam|ankanams)\b/);
  const kunchamM = q.match(/(\d+(?:\.\d+)?)\s*(कुंचम|kuncham|kunchams)\b/);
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
  if (vighaM) {
    const v = Number(vighaM[1]);
    total += v * 17424;
    parts.push(`${v} वीघा`);
    isAgri = true;
  }
  if (bighaM) {
    const v = Number(bighaM[1]);
    const isKachcha = /कच्चा|kachcha|kachha/.test(bighaM[2]);
    const isExplicitPukka = /पक्का|pukka|pucca/.test(bighaM[2]);
    const bighaSize = isKachcha
      ? std.kachchaBighaSqFt ?? SQFT_PER_KACHHA_BIGHA_RJ
      : isExplicitPukka
        ? SQFT_PER_PUCCA_BIGHA
        : stateBighaSqFt;
    total += v * bighaSize;
    parts.push(`${v} ${isKachcha ? 'कच्चा बीघा' : isExplicitPukka ? 'पक्का बीघा' : 'बीघा'}`);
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
    total += v * stateKathaSqFt;
    parts.push(`${v} कठ्ठा`);
  }
  if (dhurM) {
    const v = Number(dhurM[1]);
    total += v * SQFT_PER_DHUR;
    parts.push(`${v} धुर`);
  }
  if (chatakM) {
    const v = Number(chatakM[1]);
    total += v * SQFT_PER_CHATAK;
    parts.push(`${v} छटाक`);
  }
  if (lessaM) {
    const v = Number(lessaM[1]);
    total += v * SQFT_PER_LESSA;
    parts.push(`${v} लेस्सा`);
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
  if (vaarM) {
    const v = Number(vaarM[1]);
    total += v * SQFT_PER_VAAR;
    parts.push(`${v} वार`);
  }
  if (groundM) {
    const v = Number(groundM[1]);
    total += v * SQFT_PER_GROUND;
    parts.push(`${v} ग्राउंड`);
  }
  if (ankanamM) {
    const v = Number(ankanamM[1]);
    total += v * SQFT_PER_ANKANAM;
    parts.push(`${v} अंकनम्`);
  }
  if (kunchamM) {
    const v = Number(kunchamM[1]);
    total += v * SQFT_PER_KUNCHAM;
    parts.push(`${v} कुंचम`);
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
 * Computes crisp physical 3D rectangle dimensions (L × W ft) for any queried area in sq ft.
 */
function build3DDimsForArea(sqFt: number): { lengthFt: number; widthFt: number } {
  // Exact iconic Indian plot/field dimensions
  if (Math.abs(sqFt - 2400) < 1) return { lengthFt: 60, widthFt: 40 }; // 1 TN Ground
  if (Math.abs(sqFt - 17424) < 1) return { lengthFt: 132, widthFt: 132 }; // 1 Gujarat Vigha / Kachha Bigha
  if (Math.abs(sqFt - 27225) < 1) return { lengthFt: 165, widthFt: 165 }; // 1 Pukka Bigha
  if (Math.abs(sqFt - 27220) < 1) return { lengthFt: 165, widthFt: 164.97 }; // 1 Bihar Bigha
  if (Math.abs(sqFt - 14400) < 1) return { lengthFt: 120, widthFt: 120 }; // 1 WB / Assam Bigha
  if (Math.abs(sqFt - 12000) < 1) return { lengthFt: 120, widthFt: 100 }; // 1 MP Bigha
  if (Math.abs(sqFt - 43560) < 1) return { lengthFt: 220, widthFt: 198 }; // 1 Acre / Killa
  if (Math.abs(sqFt - 4356) < 1) return { lengthFt: 66, widthFt: 66 }; // 1 Kuncham
  if (Math.abs(sqFt - 1089) < 1) return { lengthFt: 33, widthFt: 33 }; // 1 Guntha
  if (Math.abs(sqFt - 720) < 1) return { lengthFt: 36, widthFt: 20 }; // 1 WB Katha
  if (Math.abs(sqFt - 600) < 1) return { lengthFt: 30, widthFt: 20 }; // 1 MP Katha
  if (Math.abs(sqFt - 144) < 1) return { lengthFt: 12, widthFt: 12 }; // 1 Lessa
  if (Math.abs(sqFt - 72) < 1) return { lengthFt: 9, widthFt: 8 }; // 1 Ankanam
  if (Math.abs(sqFt - 45) < 1) return { lengthFt: 9, widthFt: 5 }; // 1 Chatak

  const side = Math.sqrt(Math.max(9, sqFt));
  const lengthFt = Math.round(side * 1.15 * 100) / 100;
  const widthFt = Math.round((sqFt / lengthFt) * 100) / 100;
  return { lengthFt, widthFt };
}

/**
 * 0ms All-India State Standards Instant Q&A Engine covering ALL Indian States & UTs.
 * Resolves state-specific land unit questions offline in 0ms, switches state preset,
 * speaks Hindi answer on voice queries, AND updates the 3D plot/khet output into local units!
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
    /(वीघा|vigha|vighe|बीघा|bigha|bighe|बिस्वा|biswa|बिस्वांसी|biswansi|कठ्ठा|कट्ठा|katha|kattha|धुर|dhur|छटाक|chatak|लेस्सा|lessa|डिसमिल|डेसीमल|dismil|decimal|सेंट|cent|गुंठा|गुंठे|guntha|gunta|वार|vaar|ग्राउंड|ground|अंकनम्|अंकनम|ankanam|कुंचम|kuncham)/.test(
      q,
    );
  const mentionsStandardUnit =
    /(एकड़|एकड|acre|किल्ला|किल्ले|killa|कनाल|kanal|मरला|मरले|marla|सरसाही|sarsahi|गज़|गज|gaj|फुट|foot|ft|हेक्टेयर|hectare|मानक|unit|इकाई|इकाइयां|जमीन|ज़मीन|land)/.test(
      q,
    );

  // Must mention either a state + land unit, or any regional Indian unit
  if (!mentionsRegionalUnit && !(detectedState && mentionsStandardUnit)) {
    return null;
  }

  const targetStateId: IndiaStateId = detectedState ?? (
    /(वीघा|vigha|vighe|वार|vaar)/.test(q)
      ? 'gujarat'
      : /(छटाक|chatak)/.test(q)
        ? 'west_bengal'
        : /(लेस्सा|lessa)/.test(q)
          ? 'assam_northeast'
          : /(अंकनम्|अंकनम|ankanam|कुंचम|kuncham)/.test(q)
            ? 'south_ap_ts_ka'
            : /(ग्राउंड|ground)/.test(q)
              ? 'south_tn_kl'
              : /(धुर|dhur|कठ्ठा|कट्ठा|katha|kattha)/.test(q)
                ? 'bihar_jharkhand'
                : /(डिसमिल|डेसीमल|dismil|decimal|सेंट|cent|गुंठा|गुंठे|guntha|gunta)/.test(q)
                  ? 'odisha'
                  : /(बिस्वा|biswa|बिस्वांसी|biswansi|बीघा|bigha|bighe)/.test(q)
                    ? 'rajasthan_up_uk'
                    : currentStateId
  );

  const std = INDIA_STATE_STANDARDS[targetStateId];
  const effectiveMarlaStd = std.marlaStd ?? currentMarlaStd;

  // Try extracting an explicit numeric area; if omitted (e.g. "Gujarat vigha kitne foot"), infer 1 unit
  let areaInfo = extractTargetArea(q, effectiveMarlaStd, targetStateId);
  if (!areaInfo) {
    if (/(वीघा|vigha)/.test(q)) {
      areaInfo = { sqFt: 17424, label: '1 वीघा', isAgri: true };
    } else if (/(कच्चा\s*बीघा|kachcha\s*bigha|kachha\s*bigha)/.test(q)) {
      areaInfo = {
        sqFt: std.kachchaBighaSqFt ?? SQFT_PER_KACHHA_BIGHA_RJ,
        label: '1 कच्चा बीघा',
        isAgri: true,
      };
    } else if (/(बीघा|bigha)/.test(q)) {
      areaInfo = { sqFt: std.bighaSqFt, label: '1 बीघा', isAgri: true };
    } else if (/(बिस्वांसी|biswansi)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_BISWANSI, label: '1 बिस्वांसी', isAgri: false };
    } else if (/(बिस्वा|biswa)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_BISWA, label: '1 बिस्वा', isAgri: false };
    } else if (/(कठ्ठा|कट्ठा|katha|kattha)/.test(q)) {
      areaInfo = { sqFt: std.kathaSqFt ?? 1361.25, label: '1 कठ्ठा', isAgri: false };
    } else if (/(धुर|dhur)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_DHUR, label: '1 धुर', isAgri: false };
    } else if (/(छटाक|chatak)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_CHATAK, label: '1 छटाक', isAgri: false };
    } else if (/(लेस्सा|lessa)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_LESSA, label: '1 लेस्सा', isAgri: false };
    } else if (/(कुंचम|kuncham)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_KUNCHAM, label: '1 कुंचम', isAgri: false };
    } else if (/(अंकनम्|अंकनम|ankanam)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_ANKANAM, label: '1 अंकनम्', isAgri: false };
    } else if (/(ग्राउंड|ground)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_GROUND, label: '1 ग्राउंड', isAgri: false };
    } else if (/(गुंठा|गुंठे|guntha|gunta)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_GUNTHA, label: '1 गुंठा', isAgri: false };
    } else if (/(वार|vaar)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_VAAR, label: '1 वार', isAgri: false };
    } else if (/(डिसमिल|डेसीमल|dismil|decimal|सेंट|cent)/.test(q)) {
      areaInfo = { sqFt: SQFT_PER_DECIMAL, label: '1 डिसमिल/सेंट', isAgri: false };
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
      customMessage: `राज्य मानक बदला गया: ${std.shortLabelHi} (3D आउटपुट स्थानीय इकाइयों में)`,
      instantHeadline: `${std.shortLabelHi} भूमि मानक: ${std.primarySummaryHi}`,
      instantBullets: [
        `शामिल राज्य / UT: ${std.coveredStatesHi}`,
        ...std.units.map(
          (u) => `${u.nameHi} (${u.nameEn}): ${u.sqFt.toLocaleString('en-IN')} ft² — ${u.noteHi}`,
        ),
      ],
      speechText: `${std.shortLabelHi} के भूमि मानक के अनुसार, ${std.primarySummaryHi}`,
    };
  }

  const sqFt = areaInfo.sqFt;
  const sqGaj = sqFt / SQFT_PER_GAJ;
  const acres = sqFt / SQFT_PER_ACRE;
  const areaBreak = computeAreaBreakdown(sqFt, effectiveMarlaStd);
  const localBreakdown = formatAreaForState(sqFt, targetStateId);
  const dims3D = build3DDimsForArea(sqFt);

  const fmt = (n: number, dec = 2) =>
    Number(n.toFixed(dec)).toLocaleString('en-IN', { maximumFractionDigits: dec });

  const stateUnitLines = std.units.map((u) => `${u.nameHi}: ${fmt(sqFt / u.sqFt, 2)}`).join(' · ');

  let headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(sqFt, 2)} वर्ग फुट (${fmt(sqGaj, 2)} वर्ग गज़)`;
  let speechText = `${std.shortLabelHi} में ${areaInfo.label} बराबर ${fmt(sqFt, 0)} वर्ग फुट, यानी ${fmt(sqGaj, 1)} वर्ग गज होता है।`;

  if (targetStateId === 'gujarat') {
    headline = `गुजरात: ${areaInfo.label} = ${fmt(sqFt, 0)} वर्ग फुट · ${fmt(sqFt / SQFT_PER_VAAR, 2)} वार · ${fmt(sqFt / SQFT_PER_GUNTHA, 2)} गुंठा`;
    speechText = `गुजरात में ${areaInfo.label}, ${fmt(sqFt, 0)} वर्ग फुट, यानी ${fmt(sqFt / SQFT_PER_VAAR, 0)} वार और ${fmt(sqFt / SQFT_PER_GUNTHA, 2)} गुंठा का होता है।`;
  } else if (targetStateId === 'south_tn_kl') {
    headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(sqFt, 0)} वर्ग फुट · ${fmt(sqFt / SQFT_PER_DECIMAL, 2)} सेंट · ${fmt(sqFt / SQFT_PER_GROUND, 2)} ग्राउंड`;
    speechText = `${std.shortLabelHi} में ${areaInfo.label}, ${fmt(sqFt, 0)} वर्ग फुट, यानी ${fmt(sqFt / SQFT_PER_DECIMAL, 2)} सेंट और ${fmt(sqGaj, 1)} वर्ग गज होता है।`;
  } else if (targetStateId === 'south_ap_ts_ka') {
    headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(sqFt, 0)} वर्ग फुट · ${fmt(sqFt / SQFT_PER_GUNTHA, 2)} गुंठा · ${fmt(sqFt / SQFT_PER_ANKANAM, 2)} अंकनम्`;
    speechText = `${std.shortLabelHi} में ${areaInfo.label}, ${fmt(sqFt, 0)} वर्ग फुट, ${fmt(sqFt / SQFT_PER_DECIMAL, 2)} सेंट और ${fmt(sqFt / SQFT_PER_ANKANAM, 1)} अंकनम का होता है।`;
  } else if (targetStateId === 'odisha') {
    headline = `ओडिशा: ${areaInfo.label} = ${fmt(sqFt / SQFT_PER_DECIMAL, 2)} डिसमिल · ${fmt(sqFt / SQFT_PER_GUNTHA, 2)} गुंठा (${fmt(sqFt, 0)} ft²)`;
    speechText = `ओडिशा में ${areaInfo.label} में ${fmt(sqFt / SQFT_PER_DECIMAL, 2)} डिसमिल, ${fmt(sqFt / SQFT_PER_GUNTHA, 2)} गुंठा और ${fmt(sqFt, 0)} वर्ग फुट होते हैं।`;
  } else if (targetStateId === 'assam_northeast') {
    headline = `${std.shortLabelHi}: ${areaInfo.label} = ${fmt(sqFt, 0)} वर्ग फुट · ${fmt(sqFt / SQFT_PER_LESSA, 1)} लेस्सा · ${fmt(sqFt / 14400, 3)} असम बीघा`;
    speechText = `असम और पूर्वोत्तर राज्यों में ${areaInfo.label}, ${fmt(sqFt, 0)} वर्ग फुट और ${fmt(sqFt / SQFT_PER_LESSA, 0)} लेस्सा का होता है।`;
  } else if (targetStateId === 'mp_cg') {
    headline = `मध्य प्रदेश / छत्तीसगढ़: ${areaInfo.label} = ${fmt(sqFt, 0)} वर्ग फुट · ${fmt(sqFt / 600, 2)} कठ्ठा · ${fmt(sqFt / SQFT_PER_DECIMAL, 2)} डिसमिल`;
    speechText = `मध्य प्रदेश और छत्तीसगढ़ में ${areaInfo.label}, ${fmt(sqFt, 0)} वर्ग फुट, ${fmt(sqFt / 600, 1)} कठ्ठा और ${fmt(sqFt / SQFT_PER_DECIMAL, 2)} डिसमिल का होता है।`;
  } else if (targetStateId === 'west_bengal') {
    headline = `पश्चिम बंगाल: ${areaInfo.label} = ${fmt(sqFt, 0)} वर्ग फुट · ${fmt(sqFt / 720, 2)} WB कठ्ठा · ${fmt(sqFt / SQFT_PER_CHATAK, 1)} छटाक`;
    speechText = `पश्चिम बंगाल में ${areaInfo.label}, ${fmt(sqFt, 0)} वर्ग फुट, ${fmt(sqFt / 720, 2)} कठ्ठा और ${fmt(sqFt / SQFT_PER_CHATAK, 0)} छटाक का होता है।`;
  } else if (targetStateId === 'bihar_jharkhand') {
    headline = `बिहार / झारखंड: ${areaInfo.label} = ${fmt(sqFt, 2)} वर्ग फुट · ${fmt(sqFt / 1361.25, 2)} कठ्ठा · ${fmt(sqFt / SQFT_PER_DHUR, 1)} धुर`;
    speechText = `बिहार और झारखंड में ${areaInfo.label}, ${fmt(sqFt, 0)} वर्ग फुट, ${fmt(sqFt / 1361.25, 2)} कठ्ठा और ${fmt(sqFt / SQFT_PER_DHUR, 1)} धुर का होता है।`;
  } else if (targetStateId === 'rajasthan_up_uk') {
    headline = `राजस्थान / यूपी / उत्तराखंड: ${areaInfo.label} = ${fmt(sqGaj, 2)} वर्ग गज़ (${fmt(sqFt, 0)} ft²) · ${fmt(sqFt / SQFT_PER_BISWA, 2)} बिस्वा`;
    speechText = `राजस्थान, यूपी और उत्तराखंड में ${areaInfo.label}, ${fmt(sqGaj, 0)} वर्ग गज, ${fmt(sqFt, 0)} वर्ग फुट और ${fmt(sqFt / SQFT_PER_BISWA, 2)} बिस्वा का होता है।`;
  } else if (targetStateId === 'maharashtra_goa') {
    headline = `महाराष्ट्र / गोवा: ${areaInfo.label} = ${fmt(sqFt, 0)} वर्ग फुट · ${fmt(sqFt / SQFT_PER_GUNTHA, 2)} गुंठा · ${fmt(sqGaj, 2)} वार`;
    speechText = `महाराष्ट्र और गोवा में ${areaInfo.label}, ${fmt(sqFt, 0)} वर्ग फुट और ${fmt(sqFt / SQFT_PER_GUNTHA, 2)} गुंठा का होता है।`;
  }

  const bullets = [
    `${std.shortLabelHi} इकाइयाँ: ${stateUnitLines}`,
    `सटीक मानक: ${fmt(sqFt, 2)} वर्ग फुट · ${fmt(sqGaj, 2)} वर्ग गज़ · ${fmt(acres, 4)} एकड़ · ${fmt(areaBreak.hectare, 4)} हेक्टेयर (${localBreakdown})`,
    `3D नक्शा (${dims3D.lengthFt} × ${dims3D.widthFt} ft) व राज्य मानक स्वचालित रूप से "${std.shortLabelHi}" पर सेट हो गए हैं।`,
  ];

  // Automatically sync 3D Khet or 3D Plot view to visualize the queried state unit
  const isFieldSized = sqFt >= 9000;

  return {
    stateId: targetStateId,
    folder: isFieldSized ? 'folderKhet' : 'folderPlot',
    ...(isFieldSized
      ? {
          khetPatch: {
            action: 'measure' as const,
            lengthFt: dims3D.lengthFt,
            widthFt: dims3D.widthFt,
          },
        }
      : {
          plotPatch: {
            shape: 'rect' as const,
            unit: 'ft' as const,
            length: dims3D.lengthFt,
            width: dims3D.widthFt,
          },
        }),
    converterAreaSqFt: sqFt,
    customMessage: `0ms राज्य मानक (${std.shortLabelHi}) + 3D नक्शा स्थानीय इकाइयों में अपडेट`,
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

  // 0.5. DIRECTIONAL 4-SIDED CHATURBHUJ COMMAND
  // e.g. "पूर्व 40 करम पश्चिम 38 करम उत्तर 36 करम दक्षिण 36 करम का रकबा बताओ"
  const eastDirM = q.match(/(?:पूर्व|purv|purab|east)\s*[:=-]?\s*(\d+(?:\.\d+)?)\s*(करम|karam|फुट|फीट|foot|feet|ft|गज़|गज|gaj|gaz)?/);
  const westDirM = q.match(/(?:पश्चिम|paschim|pashchim|west)\s*[:=-]?\s*(\d+(?:\.\d+)?)\s*(करम|karam|फुट|फीट|foot|feet|ft|गज़|गज|gaj|gaz)?/);
  const northDirM = q.match(/(?:उत्तर|uttar|north)\s*[:=-]?\s*(\d+(?:\.\d+)?)\s*(करम|karam|फुट|फीट|foot|feet|ft|गज़|गज|gaj|gaz)?/);
  const southDirM = q.match(/(?:दक्षिण|dakshin|south)\s*[:=-]?\s*(\d+(?:\.\d+)?)\s*(करम|karam|फुट|फीट|foot|feet|ft|गज़|गज|gaj|gaz)?/);

  if (eastDirM && westDirM && northDirM && southDirM) {
    const unitToken = eastDirM[2] || westDirM[2] || northDirM[2] || southDirM[2] || (/(करम|karam)/.test(q) ? 'karam' : /(गज़|गज|gaj)/.test(q) ? 'gaj' : 'ft');
    const unit: 'ft' | 'karam' | 'gaj' = /(करम|karam)/.test(unitToken)
      ? 'karam'
      : /(गज़|गज|gaj|gaz)/.test(unitToken)
        ? 'gaj'
        : 'ft';
    const diagDirM = q.match(/(?:कर्ण|विकर्ण|तिरछी|diagonal|karn)\s*[:=-]?\s*(\d+(?:\.\d+)?)/);
    const chCfg = {
      mode: 'quad' as const,
      unit,
      east: Number(eastDirM[1]),
      west: Number(westDirM[1]),
      north: Number(northDirM[1]),
      south: Number(southDirM[1]),
      diagonal: diagDirM ? Number(diagDirM[1]) : 0,
    };
    const chRes = solveChaturbhuj(chCfg, marlaStd);
    const patwari = formatPatwariString(chRes.breakdown);
    const uHi = unit === 'karam' ? 'करम' : unit === 'gaj' ? 'गज़' : 'फुट';
    return {
      folder: 'folderKhet',
      khetPatch: {
        action: 'chaturbhuj',
        chaturbhuj: chCfg,
      },
      customMessage: `चतुर्भुज (4 भुजा) 2D/3D नक्शा तैयार: ${patwari}`,
      instantHeadline: `चतुर्भुज रकबा: ${patwari} (${chRes.breakdown.sqGaj.toFixed(2)} वर्ग गज़)`,
      instantBullets: [
        `भुजाएं (${uHi}): पूर्व ${chCfg.east}, पश्चिम ${chCfg.west}, उत्तर ${chCfg.north}, दक्षिण ${chCfg.south}`,
        `विधि: ${chRes.methodLabelHi} · कुल क्षेत्रफल: ${Math.round(chRes.sqFt).toLocaleString('en-IN')} ft² (${chRes.breakdown.acres.toFixed(4)} एकड़)`,
        `परिमाप (बाउंड्री): ${formatCleanNum(chRes.perimeterFt, 1)} फुट (${formatCleanNum(chRes.perimeterFt / karamFt, 2)} करम) — 2D CAD व 3D नक्शा अपडेट हो गया है।`,
      ],
      speechText: `पूर्व ${chCfg.east}, पश्चिम ${chCfg.west}, उत्तर ${chCfg.north} और दक्षिण ${chCfg.south} ${uHi} वाले चतुर्भुज खेत का सटीक रकबा ${patwari}, यानी ${chRes.breakdown.sqGaj.toFixed(1)} वर्ग गज है।`,
    };
  }

  // 0.6. KANAL-MARLA-SARSAHI ADD / SUBTRACT ARITHMETIC
  // e.g. "3 कनाल 14 मरला 6 सरसाही + 2 कनाल 8 मरला 5 सरसाही"
  const kmsSplitMatch = q.match(/^(.+?)\s*(\+|\-|जोड़|जोड़ें|plus|घटा|घटाएं|minus)\s*(.+)$/);
  if (
    kmsSplitMatch &&
    /(कनाल|kanal|मरला|मरले|marla|सरसाही|sarsahi)/.test(kmsSplitMatch[1]) &&
    /(कनाल|kanal|मरला|मरले|marla|सरसाही|sarsahi)/.test(kmsSplitMatch[3])
  ) {
    const parseKmsSide = (seg: string): LandRecordKMS => ({
      killa: Number(seg.match(/(\d+(?:\.\d+)?)\s*(किल्ला|किल्ले|एकड़|killa|acre)/)?.[1] || 0),
      kanal: Number(seg.match(/(\d+(?:\.\d+)?)\s*(कनाल|kanal)/)?.[1] || 0),
      marla: Number(seg.match(/(\d+(?:\.\d+)?)\s*(मरला|मरले|marla)/)?.[1] || 0),
      sarsahi: Number(seg.match(/(\d+(?:\.\d+)?)\s*(सरसाही|sarsahi)/)?.[1] || 0),
    });
    const op: 'add' | 'subtract' = /(\-|घटा|minus)/.test(kmsSplitMatch[2]) ? 'subtract' : 'add';
    const recA = parseKmsSide(kmsSplitMatch[1]);
    const recB = parseKmsSide(kmsSplitMatch[3]);
    const arith = computeLandArithmetic(recA, recB, op, marlaStd);
    const signStr = arith.isNegative ? '− ' : '';
    return {
      folder: 'folderConverter',
      converterAreaSqFt: arith.absSqFt,
      customMessage: `पटवारी जोड़-घटाव: ${signStr}${arith.kanalMarlaSarsahiOnly}`,
      instantHeadline: `परिणाम: ${signStr}${arith.kanalMarlaSarsahiOnly} (${(arith.absSqFt / 9).toFixed(2)} वर्ग गज़)`,
      instantBullets: [
        `पटवारी हिसाब (${stdLabel}): ${signStr}${arith.patwariLabel}`,
        `कुल वर्ग फुट: ${Math.round(arith.absSqFt).toLocaleString('en-IN')} ft² · एकड़: ${arith.breakdown.acres.toFixed(4)} · पक्का बीघा: ${arith.breakdown.puccaBigha.toFixed(3)}`,
        `9 सरसाही = 1 मरला और 20 मरला = 1 कनाल के सटीक कैरी-ओवर नियम से गणना की गई है।`,
      ],
      speechText: `जमीन के हिसाब का सटीक उत्तर ${arith.kanalMarlaSarsahiOnly}, यानी ${(arith.absSqFt / 9).toFixed(1)} वर्ग गज है।`,
    };
  }

  // 0.7. FRACTIONAL KILLA SHORTCUTS (when NOT a Batwara/Plot-Cutting query)
  const isBatwaraIntent = /(बंटवारा|बटवारा|बांटो|बाँटो|bantwara|batwara|banto|भाई|भाइयों|bhai|हिस्से|हिससे|hisse|share)/.test(q);
  const isPlotIntent = /(प्लॉट|प्लाट|plot|plots|colony|कॉलोनी)/.test(q);
  if (!isBatwaraIntent && !isPlotIntent && /(किल्ला|किल्ले|एकड़|killa|acre)/.test(q)) {
    const fracPresets: Array<{ rx: RegExp; label: string; lKaram: number; wKaram: number }> = [
      { rx: /(पौना|pauna|3\/4)/, label: 'पौना किल्ला (6 कनाल)', lKaram: 30, wKaram: 36 },
      { rx: /(आधा|aadha|adha|1\/2)/, label: 'आधा किल्ला (4 कनाल)', lKaram: 20, wKaram: 36 },
      { rx: /(सवा|sawa|sava)/, label: 'सवा किल्ला (10 कनाल)', lKaram: 50, wKaram: 36 },
      { rx: /(डेढ़|डेढ|dedh)/, label: 'डेढ़ किल्ला (12 कनाल)', lKaram: 60, wKaram: 36 },
      { rx: /(ढाई|dhai)/, label: 'ढाई किल्ला (20 कनाल)', lKaram: 100, wKaram: 36 },
    ];
    const matchedFrac = fracPresets.find((p) => p.rx.test(q));
    if (matchedFrac) {
      const lengthFt = Number((matchedFrac.lKaram * karamFt).toFixed(2));
      const widthFt = Number((matchedFrac.wKaram * karamFt).toFixed(2));
      const sqFt = lengthFt * widthFt;
      const area = computeAreaBreakdown(sqFt, marlaStd);
      const patwari = formatPatwariString(area);
      return {
        folder: 'folderKhet',
        khetPatch: {
          action: 'measure',
          lengthFt,
          widthFt,
        },
        customMessage: `${matchedFrac.label} 3D खेत लोड किया गया (${lengthFt} × ${widthFt} ft)।`,
        instantHeadline: `${matchedFrac.label} = ${area.sqGaj.toLocaleString('en-IN', { maximumFractionDigits: 1 })} वर्ग गज़ (${Math.round(sqFt).toLocaleString('en-IN')} ft²)`,
        instantBullets: [
          `मानक आकार: ${lengthFt} × ${widthFt} फुट (${matchedFrac.lKaram} × ${matchedFrac.wKaram} करम)`,
          `पटवारी रकबा: ${patwari} · ${area.acres.toFixed(2)} एकड़ · ${area.puccaBigha.toFixed(2)} पक्का बीघा`,
        ],
        speechText: `${matchedFrac.label} बराबर ${area.sqGaj.toFixed(0)} वर्ग गज, यानी ${lengthFt} बाई ${widthFt} फुट होता है।`,
      };
    }
  }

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
    const targetArea = extractTargetArea(withoutKnown, marlaStd, stateId);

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
  // e.g. "2 किल्ला में 2 करम का रास्ता छोड़कर 4 भाइयों में बांटो"
  if (/(बंटवारा|बटवारा|बांटो|बाँटो|bantwara|batwara|banto|भाई|भाइयों|bhai|हिस्से|हिससे|hisse|share)/.test(q)) {
    const shareMatch = q.match(/(\d+)\s*(भाई|भाइयों|भाइयो|bhai|हिस्से|हिस्सा|hisse|share|shares|brother)/);
    const roadMatch = q.match(
      /(\d+(?:\.\d+)?)\s*(करम|karam|गज़|गज|gaj|gaz|फुट|फीट|foot|feet|ft)?\s*(?:का|की|के|ka|ki|ke)?\s*(रास्ता|गली|road|rasta|gali)/,
    );
    const khalMatch = q.match(
      /(\d+(?:\.\d+)?)\s*(करम|karam|गज़|गज|gaj|gaz|फुट|फीट|foot|feet|ft)?\s*(?:का|की|के|ka|ki|ke)?\s*(खाल|khal)/,
    );
    const dimMatch = q.match(/(\d+(?:\.\d+)?)\s*(?:x|\*|by|गुणा|बाई)\s*(\d+(?:\.\d+)?)/);

    const shares = shareMatch ? Math.max(2, Math.min(50, Number(shareMatch[1]))) : 2;
    const roadUnitRaw = roadMatch?.[2] ?? 'ft';
    const roadUnit: 'karam' | 'gaj' | 'ft' = /(करम|karam)/.test(roadUnitRaw)
      ? 'karam'
      : /(गज़|गज|gaj|gaz)/.test(roadUnitRaw)
        ? 'gaj'
        : 'ft';
    const roadFt = roadMatch ? linearToFeet(Number(roadMatch[1]), roadUnitRaw, karamFt) : 11;

    const khalUnitRaw = khalMatch?.[2] ?? 'karam';
    const khalUnit: 'karam' | 'gaj' | 'ft' = /(करम|karam)/.test(khalUnitRaw)
      ? 'karam'
      : /(गज़|गज|gaj|gaz)/.test(khalUnitRaw)
        ? 'gaj'
        : 'ft';
    const khalFt = khalMatch ? linearToFeet(Number(khalMatch[1]), khalUnitRaw, karamFt) : 0;

    let lengthFt = 220;
    let widthFt = 198;
    if (dimMatch) {
      lengthFt = Number(dimMatch[1]);
      widthFt = Number(dimMatch[2]);
    } else if (/(पौना|pauna)/.test(q) && /(किल्ला|किल्ले|एकड़|killa|acre)/.test(q)) {
      lengthFt = Number((30 * karamFt).toFixed(2));
      widthFt = Number((36 * karamFt).toFixed(2));
    } else if (/(आधा|aadha|adha)/.test(q) && /(किल्ला|किल्ले|एकड़|killa|acre)/.test(q)) {
      lengthFt = Number((20 * karamFt).toFixed(2));
      widthFt = Number((36 * karamFt).toFixed(2));
    } else if (/(सवा|sawa|sava)/.test(q) && /(किल्ला|किल्ले|एकड़|killa|acre)/.test(q)) {
      lengthFt = Number((50 * karamFt).toFixed(2));
      widthFt = Number((36 * karamFt).toFixed(2));
    } else if (/(डेढ़|डेढ|dedh)/.test(q) && /(किल्ला|किल्ले|एकड़|killa|acre)/.test(q)) {
      lengthFt = Number((60 * karamFt).toFixed(2));
      widthFt = Number((36 * karamFt).toFixed(2));
    } else {
      const areaM = extractTargetArea(q, marlaStd, stateId);
      if (areaM && areaM.sqFt > 0) {
        widthFt = Number((36 * karamFt).toFixed(2));
        lengthFt = Number((areaM.sqFt / widthFt).toFixed(2));
      }
    }

    const batwaraLayoutMode = shares >= 3 ? ('center_spine' as const) : ('front_parallel' as const);
    const batwaraCutDir = shares >= 3 ? ('center_road' as const) : ('deduct_width' as const);

    const previewKhet: KhetState = {
      lengthFt,
      widthFt,
      action: 'bantwara',
      roadFt,
      khalFt,
      plotGaj: 200,
      shares,
      dimUnit: 'ft',
      roadUnit,
      khalUnit,
      sideRoadEnabled: false,
      sideRoadFt: 11,
      sideRoadUnit: 'karam',
      batwaraCutDir,
      batwaraLayoutMode,
      khalPosition: 'parallel_with_road',
      batwaraSplitMode: 'equal',
      multiCorner: buildDefaultMultiCorner(5),
    };
    const plan = computeBatwaraPlan(previewKhet, marlaStd);
    const firstB = plan.brothers[0];
    const shareArea = firstB?.breakdown ?? computeAreaBreakdown(plan.netSqFt / shares, marlaStd);

    return {
      folder: 'folderKhet',
      khetPatch: {
        action: 'bantwara',
        lengthFt,
        widthFt,
        roadFt,
        khalFt,
        roadUnit,
        khalUnit,
        shares,
        batwaraLayoutMode,
        batwaraCutDir,
        khalPosition: 'parallel_with_road',
        batwaraSplitMode: 'equal',
      },
      customMessage: `${shares} भाइयों का स्मार्ट पंचायत बंटवारा तैयार (${formatCleanNum(roadFt, 1)} ft रास्ता घटाकर)।`,
      instantHeadline: `${shares} भाइयों का बंटवारा: प्रति हिस्सा ${formatPatwariString(shareArea)}`,
      instantBullets: [
        `खेत साइज: ${formatCleanNum(lengthFt, 1)} × ${formatCleanNum(widthFt, 1)} फुट · रास्ता: ${formatCleanNum(roadFt, 1)} फुट (${formatCleanNum(roadFt / karamFt, 2)} करम) · खाल: ${formatCleanNum(khalFt, 1)} फुट`,
        `रास्ता + खाल कटौती: ${(plan.totalDeductionSqFt / 9).toFixed(2)} वर्ग गज़ · कुल शुद्ध रकबा: ${(plan.netSqFt / 9).toFixed(2)} वर्ग गज़`,
        `प्रत्येक भाई को मिलेगा: ${shareArea.sqGaj.toFixed(2)} वर्ग गज़ (${Math.round(shareArea.sqFt).toLocaleString('en-IN')} ft²) — सभी भाइयों को सीधा रास्ता मिलेगा।`,
      ],
      speechText: `${formatCleanNum(roadFt, 1)} फुट रास्ता छोड़कर ${shares} भाइयों में हर हिस्से को ${formatPatwariString(shareArea)}, यानी ${shareArea.sqGaj.toFixed(1)} वर्ग गज जमीन मिलेगी।`,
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
  const mentionsAreaWord = /(वर्ग|sq|square|मरला|मरले|marla|कनाल|kanal|किल्ला|किल्ले|killa|एकड़|acre|वीघा|vigha|बीघा|bigha|बिस्वा|biswa|कठ्ठा|कट्ठा|katha|धुर|dhur|छटाक|chatak|लेस्सा|lessa|डिसमिल|dismil|decimal|सेंट|cent|गुंठा|guntha|वार|vaar|ग्राउंड|ground|अंकनम्|अंकनम|ankanam|कुंचम|kuncham|हेक्टेयर|hectare|सरसाही|sarsahi)/.test(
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
  const stateQA = parseStateStandardQA(q, marlaStd, stateId);
  if (stateQA) {
    return stateQA;
  }

  // 9. PURE AREA UNIT CONVERSION (e.g. "1 kanal me kitne gaj", "4 kanal 10 marle kitne gaj", "1 marla me kitne foot", "1 hectare kitne kille")
  const pureArea = extractTargetArea(q, marlaStd, stateId);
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
        `सभी 12 क्षेत्रफल बॉक्स "5. यूनिट कन्वर्टर" टैब में तुरंत अपडेट कर दिए गए हैं।`,
      ],
      speechText: `${pureArea.label} बराबर ${area.sqGaj.toFixed(2)} वर्ग गज, यानी ${Math.round(area.sqFt)} वर्ग फुट होता है।`,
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
