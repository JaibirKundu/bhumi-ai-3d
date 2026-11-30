import type { MarlaStandard } from '../types/bhumi';

export type IndiaStateId =
  | 'haryana_punjab'
  | 'haryana_hsvp'
  | 'rajasthan_up_mp'
  | 'bihar_jharkhand_wb'
  | 'odisha_mh_south';

export interface StateUnitSpec {
  id: string;
  nameHi: string;
  nameEn: string;
  sqFt: number;
  noteHi: string;
}

export interface IndiaStateStandard {
  id: IndiaStateId;
  labelHi: string;
  shortLabelHi: string;
  regionAliases: string[];
  marlaStd: MarlaStandard;
  primarySummaryHi: string;
  units: StateUnitSpec[];
  formatLocalArea: (sqFt: number) => string;
}

function safeSqFt(sqFt: number): number {
  return Number.isFinite(sqFt) && sqFt > 0 ? sqFt : 0;
}

export const INDIA_STATE_STANDARDS: Record<IndiaStateId, IndiaStateStandard> = {
  haryana_punjab: {
    id: 'haryana_punjab',
    labelHi: 'हरियाणा / पंजाब (पटवारी · 272.25 ft²)',
    shortLabelHi: 'हरियाणा / पंजाब',
    regionAliases: ['haryana', 'punjab', 'हरियाणा', 'पंजाब', 'patwari', 'पटवारी', 'gaon', 'गांव', 'ग्रामीण'],
    marlaStd: 272.25,
    primarySummaryHi: '1 किल्ला = 8 कनाल = 160 मरला (272.25 ft²/मरला) = 4,840 गज़',
    units: [
      { id: 'killa', nameHi: 'किल्ला / एकड़', nameEn: 'Killa / Acre', sqFt: 43560, noteHi: '8 कनाल = 4,840 वर्ग गज़' },
      { id: 'kanal', nameHi: 'कनाल', nameEn: 'Kanal', sqFt: 5445, noteHi: '20 मरला = 605 वर्ग गज़' },
      { id: 'marla', nameHi: 'मरला', nameEn: 'Marla', sqFt: 272.25, noteHi: '9 सरसाही = 30.25 वर्ग गज़' },
      { id: 'sarsahi', nameHi: 'सरसाही', nameEn: 'Sarsahi', sqFt: 30.25, noteHi: '1 वर्ग करम (5.5 × 5.5 ft)' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const totalSarsahi = Math.round((sqFt / 272.25) * 9);
      const killa = Math.floor(totalSarsahi / 1440);
      const rem1 = totalSarsahi % 1440;
      const kanal = Math.floor(rem1 / 180);
      const rem2 = rem1 % 180;
      const marla = Math.floor(rem2 / 9);
      const sarsahi = rem2 % 9;
      const parts: string[] = [];
      if (killa > 0) parts.push(`${killa} किल्ला`);
      if (kanal > 0) parts.push(`${kanal} कनाल`);
      if (marla > 0) parts.push(`${marla} मरला`);
      if (sarsahi > 0 || parts.length === 0) parts.push(`${sarsahi} सरसाही`);
      return parts.join(', ');
    },
  },

  haryana_hsvp: {
    id: 'haryana_hsvp',
    labelHi: 'हरियाणा HSVP (शहरी · 225 ft²)',
    shortLabelHi: 'HSVP शहरी',
    regionAliases: ['hsvp', 'huda', 'urban', 'शहरी', 'हुडा', 'एचएसवीपी'],
    marlaStd: 225,
    primarySummaryHi: '1 शहरी मरला = 225 ft² (25 गज़) · 1 कनाल = 20 मरला = 4,500 ft² (500 गज़)',
    units: [
      { id: 'acre', nameHi: 'एकड़', nameEn: 'Acre', sqFt: 43560, noteHi: '4,840 वर्ग गज़' },
      { id: 'kanal', nameHi: 'शहरी कनाल', nameEn: 'Urban Kanal', sqFt: 4500, noteHi: '20 मरला = 500 वर्ग गज़' },
      { id: 'marla', nameHi: 'शहरी मरला', nameEn: 'HSVP Marla', sqFt: 225, noteHi: '9 सरसाही = 25 वर्ग गज़' },
      { id: 'sarsahi', nameHi: 'शहरी सरसाही', nameEn: 'Urban Sarsahi', sqFt: 25, noteHi: '5 × 5 फुट' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const totalSarsahi = Math.round((sqFt / 225) * 9);
      const kanal = Math.floor(totalSarsahi / 180);
      const rem = totalSarsahi % 180;
      const marla = Math.floor(rem / 9);
      const sarsahi = rem % 9;
      const parts: string[] = [];
      if (kanal > 0) parts.push(`${kanal} कनाल`);
      if (marla > 0) parts.push(`${marla} मरला`);
      if (sarsahi > 0 || parts.length === 0) parts.push(`${sarsahi} सरसाही`);
      return parts.join(', ');
    },
  },

  rajasthan_up_mp: {
    id: 'rajasthan_up_mp',
    labelHi: 'राजस्थान / यूपी / एमपी (पक्का बीघा · 27,225 ft²)',
    shortLabelHi: 'राजस्थान / यूपी / एमपी',
    regionAliases: [
      'rajasthan',
      'up',
      'uttar pradesh',
      'mp',
      'madhya pradesh',
      'राजस्थान',
      'यूपी',
      'उत्तर प्रदेश',
      'एमपी',
      'मध्य प्रदेश',
      'biswa',
      'बिस्वा',
      'biswansi',
      'बिस्वांसी',
    ],
    marlaStd: 272.25,
    primarySummaryHi: '1 पक्का बीघा = 27,225 ft² (3,025 गज़) = 20 बिस्वा · 1 बिस्वा = 20 बिस्वांसी',
    units: [
      { id: 'bigha', nameHi: 'पक्का बीघा', nameEn: 'Pukka Bigha', sqFt: 27225, noteHi: '3,025 वर्ग गज़ = 20 बिस्वा' },
      { id: 'biswa', nameHi: 'बिस्वा', nameEn: 'Biswa', sqFt: 1361.25, noteHi: '151.25 वर्ग गज़ = 20 बिस्वांसी' },
      { id: 'biswansi', nameHi: 'बिस्वांसी', nameEn: 'Biswansi', sqFt: 68.0625, noteHi: '7.5625 वर्ग गज़' },
      { id: 'kachcha_bigha', nameHi: 'कच्चा बीघा', nameEn: 'Kachcha Bigha', sqFt: 9075, noteHi: '1,008.33 वर्ग गज़ (⅓ पक्का बीघा)' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const totalBiswansi = Math.round(sqFt / 68.0625);
      const bigha = Math.floor(totalBiswansi / 400);
      const rem = totalBiswansi % 400;
      const biswa = Math.floor(rem / 20);
      const biswansi = rem % 20;
      const parts: string[] = [];
      if (bigha > 0) parts.push(`${bigha} बीघा`);
      if (biswa > 0) parts.push(`${biswa} बिस्वा`);
      if (biswansi > 0 || parts.length === 0) parts.push(`${biswansi} बिस्वांसी`);
      return parts.join(', ');
    },
  },

  bihar_jharkhand_wb: {
    id: 'bihar_jharkhand_wb',
    labelHi: 'बिहार / झारखंड / प. बंगाल (कठ्ठा · 1,361.25 ft²)',
    shortLabelHi: 'बिहार / झारखंड / WB',
    regionAliases: [
      'bihar',
      'jharkhand',
      'west bengal',
      'bengal',
      'wb',
      'बिहार',
      'झारखंड',
      'बंगाल',
      'पश्चिम बंगाल',
      'katha',
      'kattha',
      'कठ्ठा',
      'कट्ठा',
      'dhur',
      'धुर',
    ],
    marlaStd: 272.25,
    primarySummaryHi: '1 बीघा = 20 कठ्ठा (27,225 ft²) · 1 कठ्ठा = 1,361.25 ft² (20 धुर) · 1 धुर = 68.06 ft²',
    units: [
      { id: 'bigha', nameHi: 'बीघा', nameEn: 'Bigha', sqFt: 27225, noteHi: '20 कठ्ठा = 3,025 वर्ग गज़' },
      { id: 'katha', nameHi: 'कठ्ठा', nameEn: 'Katha', sqFt: 1361.25, noteHi: '20 धुर = 151.25 वर्ग गज़' },
      { id: 'dhur', nameHi: 'धुर', nameEn: 'Dhur', sqFt: 68.0625, noteHi: '7.5625 वर्ग गज़' },
      { id: 'decimal', nameHi: 'डिसमिल', nameEn: 'Decimal', sqFt: 435.6, noteHi: '48.4 वर्ग गज़' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const totalDhur = Math.round(sqFt / 68.0625);
      const bigha = Math.floor(totalDhur / 400);
      const rem = totalDhur % 400;
      const katha = Math.floor(rem / 20);
      const dhur = rem % 20;
      const parts: string[] = [];
      if (bigha > 0) parts.push(`${bigha} बीघा`);
      if (katha > 0) parts.push(`${katha} कठ्ठा`);
      if (dhur > 0 || parts.length === 0) parts.push(`${dhur} धुर`);
      return parts.join(', ');
    },
  },

  odisha_mh_south: {
    id: 'odisha_mh_south',
    labelHi: 'ओडिशा / महाराष्ट्र / दक्षिण (एकड़ · डिसमिल · गुंठा)',
    shortLabelHi: 'ओडिशा / महाराष्ट्र / दक्षिण',
    regionAliases: [
      'odisha',
      'orissa',
      'maharashtra',
      'south',
      'south india',
      'tamil nadu',
      'karnataka',
      'kerala',
      'andhra',
      'telangana',
      'gujarat',
      'ओडिशा',
      'उड़ीसा',
      'महाराष्ट्र',
      'दक्षिण',
      'दक्षिण भारत',
      'decimal',
      'डिसमिल',
      'डेसीमल',
      'cent',
      'सेंट',
      'guntha',
      'guntha',
      'गुंठा',
      'गुंठे',
    ],
    marlaStd: 272.25,
    primarySummaryHi: '1 एकड़ = 43,560 ft² = 100 डिसमिल/सेंट (435.6 ft²) = 40 गुंठा (1,089 ft²)',
    units: [
      { id: 'acre', nameHi: 'एकड़', nameEn: 'Acre', sqFt: 43560, noteHi: '100 डिसमिल = 40 गुंठा = 4,840 गज़' },
      { id: 'guntha', nameHi: 'गुंठा', nameEn: 'Guntha', sqFt: 1089, noteHi: '121 वर्ग गज़ = 2.5 डिसमिल' },
      { id: 'decimal', nameHi: 'डिसमिल / सेंट', nameEn: 'Decimal / Cent', sqFt: 435.6, noteHi: '48.4 वर्ग गज़ (1/100 एकड़)' },
      { id: 'ground', nameHi: 'ग्राउंड (दक्षिण)', nameEn: 'Ground', sqFt: 2400, noteHi: '266.67 वर्ग गज़ = 5.51 सेंट' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const acres = Math.floor(sqFt / 43560);
      const remSqFt = sqFt - acres * 43560;
      const decimals = remSqFt / 435.6;
      const gunthas = sqFt / 1089;
      if (acres > 0) {
        return `${acres} एकड़, ${decimals.toFixed(1)} डिसमिल (${gunthas.toFixed(1)} गुंठा)`;
      }
      return `${decimals.toFixed(2)} डिसमिल/सेंट · ${gunthas.toFixed(2)} गुंठा`;
    },
  },
};

export const INDIA_STATE_LIST: IndiaStateStandard[] = [
  INDIA_STATE_STANDARDS.haryana_punjab,
  INDIA_STATE_STANDARDS.haryana_hsvp,
  INDIA_STATE_STANDARDS.rajasthan_up_mp,
  INDIA_STATE_STANDARDS.bihar_jharkhand_wb,
  INDIA_STATE_STANDARDS.odisha_mh_south,
];

export function formatAreaForState(sqFt: number, stateId: IndiaStateId): string {
  const std = INDIA_STATE_STANDARDS[stateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;
  return std.formatLocalArea(sqFt);
}
