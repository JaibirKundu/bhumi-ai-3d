import type { IndiaStateId } from './indiaStandards';
import { INDIA_STATE_STANDARDS } from './indiaStandards';

const WORD_FIXES: Array<[RegExp, string]> = [
  [/\b(?:matla|marke|marle|marlas)\b/gi, 'marla'],
  [/\b(?:kanaal|kenal|kanals)\b/gi, 'kanal'],
  [/\b(?:kila|kille)\b/gi, 'killa'],
];

/** Correct common speech-to-text spellings without altering unrelated words. */
export function correctFuzzyLandQuery(query: string): string {
  let corrected = query.trim();
  for (const [pattern, replacement] of WORD_FIXES) corrected = corrected.replace(pattern, replacement);
  corrected = corrected.replace(/\b(?:ek|i)\s+(?=(?:killa|kanal|marla|acre|bigha)\b)/gi, '1 ');
  corrected = corrected.replace(/\b(?:ek|i)\b(?=\s*(?:killa|kanal|marla|acre|bigha)\b)/gi, '1');
  return corrected.replace(/\s+/g, ' ').trim();
}

const STATE_MATCHES: Array<[RegExp, IndiaStateId]> = [
  [/\b(?:haryana|punjab|himachal|jammu|kashmir|ladakh|chandigarh)\b|हरियाणा|पंजाब|हिमाचल|जम्मू|कश्मीर|लद्दाख/, 'haryana_punjab'],
  [/\b(?:hsvp|huda|gmada|puda)\b/, 'haryana_hsvp'],
  [/\b(?:rajasthan|uttar pradesh|uttarakhand|delhi)\b|राजस्थान|उत्तर प्रदेश|उत्तराखंड|दिल्ली|\bup\b/, 'rajasthan_up_uk'],
  [/\b(?:madhya pradesh|chhattisgarh)\b|मध्य प्रदेश|छत्तीसगढ़|\bmp\b|\bcg\b/, 'mp_cg'],
  [/\b(?:bihar|jharkhand)\b|बिहार|झारखंड/, 'bihar_jharkhand'],
  [/\b(?:west bengal|bengal)\b|पश्चिम बंगाल/, 'west_bengal'],
  [/\b(?:assam|tripura|manipur|meghalaya|nagaland|mizoram|arunachal)\b|असम|त्रिपुरा|मणिपुर|मेघालय|नागालैंड|मिज़ोरम|अरुणाचल/, 'assam_northeast'],
  [/\b(?:gujarat|daman|diu)\b|गुजरात|दमन|दीव/, 'gujarat'],
  [/\b(?:maharashtra|goa)\b|महाराष्ट्र|गोवा/, 'maharashtra_goa'],
  [/\b(?:tamil nadu|kerala|puducherry|pondicherry)\b|तमिलनाडु|केरल|पुडुचेरी/, 'south_tn_kl'],
  [/\b(?:andhra|telangana|karnataka)\b|आंध्र|तेलंगाना|कर्नाटक/, 'south_ap_ts_ka'],
];

export function detectFuzzyQueryState(query: string): IndiaStateId {
  const normalized = query.toLowerCase();
  return STATE_MATCHES.find(([pattern]) => pattern.test(normalized))?.[1] ?? 'haryana_punjab';
}

export interface FuzzyLandQueryDetails {
  correctedQuery: string;
  answer?: string;
  areaSqFt: number;
  lengthFt?: number;
  widthFt?: number;
  karamFt: number;
  stateId: IndiaStateId;
  unitLabel: string;
  illustrative: boolean;
}

const LENGTH_UNIT = 'ft|foot|feet|फुट|करम|karam|gaj|gaz|गज|गज़|मीटर|meter';

function toFeet(value: number, unit: string | undefined, karamFt: number): number {
  if (unit && /करम|karam/i.test(unit)) return value * karamFt;
  if (unit && /gaj|gaz|गज|गज़/i.test(unit)) return value * 3;
  if (unit && /मीटर|meter/i.test(unit)) return value * 3.280839895;
  return value;
}

/** Shared answer/model data for land queries, including an inferred second side when only one is supplied. */
export function getFuzzyLandQueryDetails(query: string): FuzzyLandQueryDetails {
  const correctedQuery = correctFuzzyLandQuery(query);
  const q = correctedQuery.toLowerCase();
  const stateId = detectFuzzyQueryState(q);
  const state = INDIA_STATE_STANDARDS[stateId];
  const karamFt = state.marlaStd === 225 ? 5 : 5.5;
  const killaQuestion = /\b1\s*killa\b/.test(q) && /\bkanal\b/.test(q) && /(?:kitne|how many|कितने|कितना|कितनी)/.test(q);

  if (killaQuestion) {
    const areaSqFt = 43_560;
    return {
      correctedQuery,
      answer: `1 किल्ला = 1 एकड़ = 43,560 वर्ग फुट = 4,840 वर्ग गज़।`,
      areaSqFt,
      lengthFt: 220,
      widthFt: 198,
      karamFt,
      stateId,
      unitLabel: '1 किल्ला',
      illustrative: false,
    };
  }

  const dimension = q.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${LENGTH_UNIT})?\\s*(?:x|×|\\*|by|बाई)\\s*(\\d+(?:\\.\\d+)?)\\s*(${LENGTH_UNIT})?`, 'i'));
  if (dimension) {
    const lengthFt = toFeet(Number(dimension[1]), dimension[2], karamFt);
    const widthFt = toFeet(Number(dimension[3]), dimension[4] || dimension[2], karamFt);
    return { correctedQuery, areaSqFt: lengthFt * widthFt, lengthFt, widthFt, karamFt, stateId, unitLabel: 'आयताकार नाप', illustrative: false };
  }

  const unitArea = q.match(/(\d+(?:\.\d+)?)\s*(किल्ला|एकड़|acre|kanal|कनाल|marla|मरला|sq\.?\s*ft|sqft|वर्ग फुट|gaj|gaz|गज|गज़|bigha|बीघा)\b?/i);
  if (unitArea) {
    const amount = Number(unitArea[1]);
    const unit = unitArea[2];
    const factors: Array<[RegExp, number]> = [
      [/किल्ला|एकड़|acre/i, 43_560], [/kanal|कनाल/i, state.marlaStd * 20], [/marla|मरला/i, state.marlaStd],
      [/sq\.?\s*ft|sqft|वर्ग फुट/i, 1], [/gaj|gaz|गज|गज़/i, 9], [/bigha|बीघा/i, state.bighaSqFt],
    ];
    const factor = factors.find(([pattern]) => pattern.test(unit))?.[1];
    if (factor) {
      const areaSqFt = amount * factor;
      // Explicitly solve a single supplied side against a separately stated area.
      const sideMatch = q.match(new RegExp(`(?:bhuja|side|length|width|भुजा|लंबाई|चौड़ाई)[^\\d]{0,24}(\\d+(?:\\.\\d+)?)\\s*(${LENGTH_UNIT})?`, 'i'))
        ?? q.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*(${LENGTH_UNIT})\\s*(?:की|ki)?\\s*(?:एक|1)?\\s*(?:भुजा|bhuja|side)`, 'i'));
      if (sideMatch) {
        const givenSideFt = toFeet(Number(sideMatch[1]), sideMatch[2], karamFt);
        if (givenSideFt > 0) {
          const missingSideFt = areaSqFt / givenSideFt;
          return {
            correctedQuery,
            areaSqFt,
            lengthFt: Math.max(givenSideFt, missingSideFt),
            widthFt: Math.min(givenSideFt, missingSideFt),
            karamFt,
            stateId,
            unitLabel: `${amount} ${unit}`,
            illustrative: false,
          };
        }
      }
      const side = Math.sqrt(areaSqFt);
      return { correctedQuery, areaSqFt, lengthFt: side, widthFt: side, karamFt, stateId, unitLabel: `${amount} ${unit}`, illustrative: false };
    }
  }

  return { correctedQuery, areaSqFt: 272.25, karamFt, stateId, unitLabel: 'उदाहरण: 1 मरला', illustrative: true };
}
