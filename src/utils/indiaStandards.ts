import type { MarlaStandard } from '../types/bhumi';

export type IndiaStateId =
  | 'haryana_punjab'
  | 'haryana_hsvp'
  | 'rajasthan_up_uk'
  | 'mp_cg'
  | 'bihar_jharkhand'
  | 'west_bengal'
  | 'odisha'
  | 'assam_northeast'
  | 'gujarat'
  | 'maharashtra_goa'
  | 'south_tn_kl'
  | 'south_ap_ts_ka';

export interface StateUnitSpec {
  id: string;
  nameHi: string;
  nameEn: string;
  sqFt: number;
  noteHi: string;
}

export interface IndiaStateStandard {
  id: IndiaStateId;
  regionGroupHi: string;
  labelHi: string;
  shortLabelHi: string;
  coveredStatesHi: string;
  marlaStd: MarlaStandard;
  bighaSqFt: number;
  kachchaBighaSqFt?: number;
  kathaSqFt?: number;
  primarySummaryHi: string;
  units: StateUnitSpec[];
  formatLocalArea: (sqFt: number) => string;
}

function safeSqFt(sqFt: number): number {
  return Number.isFinite(sqFt) && sqFt > 0 ? sqFt : 0;
}

export const INDIA_STATE_STANDARDS: Record<IndiaStateId, IndiaStateStandard> = {
  // 1. NORTH INDIA: Haryana, Punjab, Himachal Pradesh, J&K, Ladakh, Chandigarh
  haryana_punjab: {
    id: 'haryana_punjab',
    regionGroupHi: '1. उत्तर भारत (हरियाणा, पंजाब, हिमाचल, J&K, लद्दाख)',
    labelHi: 'हरियाणा / पंजाब / हिमाचल / J&K (पटवारी · 272.25 ft²)',
    shortLabelHi: 'हरियाणा / पंजाब / हिमाचल / J&K',
    coveredStatesHi: 'हरियाणा, पंजाब, हिमाचल प्रदेश, जम्मू-कश्मीर, लद्दाख, चंडीगढ़',
    marlaStd: 272.25,
    bighaSqFt: 27225,
    primarySummaryHi: '1 किल्ला/एकड़ = 8 कनाल (5,445 ft²) = 160 मरला (272.25 ft²) = 1,440 सरसाही (30.25 ft²)',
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
    regionGroupHi: '1. उत्तर भारत (हरियाणा, पंजाब, हिमाचल, J&K, लद्दाख)',
    labelHi: 'शहरी HSVP / GMADA / दिल्ली शहरी (मरला · 225 ft²)',
    shortLabelHi: 'HSVP / GMADA शहरी',
    coveredStatesHi: 'हरियाणा HSVP, पंजाब GMADA/PUDA, चंडीगढ़ व दिल्ली शहरी सेक्टर',
    marlaStd: 225,
    bighaSqFt: 27225,
    primarySummaryHi: '1 शहरी मरला = 225 ft² (25 गज़) · 1 कनाल = 20 मरला = 4,500 ft² (500 गज़)',
    units: [
      { id: 'acre', nameHi: 'एकड़', nameEn: 'Acre', sqFt: 43560, noteHi: '4,840 वर्ग गज़' },
      { id: 'kanal', nameHi: 'शहरी कनाल', nameEn: 'Urban Kanal', sqFt: 4500, noteHi: '20 मरला = 500 वर्ग गज़' },
      { id: 'marla', nameHi: 'शहरी मरला', nameEn: 'HSVP/GMADA Marla', sqFt: 225, noteHi: '9 सरसाही = 25 वर्ग गज़' },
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

  // 2. RAJASTHAN, UTTAR PRADESH & UTTARAKHAND
  rajasthan_up_uk: {
    id: 'rajasthan_up_uk',
    regionGroupHi: '2. राजस्थान, उत्तर प्रदेश, उत्तराखंड व दिल्ली ग्रामीण',
    labelHi: 'राजस्थान / यूपी / उत्तराखंड (पक्का बीघा · 27,225 ft²)',
    shortLabelHi: 'राजस्थान / यूपी / उत्तराखंड',
    coveredStatesHi: 'राजस्थान, उत्तर प्रदेश, उत्तराखंड, दिल्ली ग्रामीण',
    marlaStd: 272.25,
    bighaSqFt: 27225,
    kachchaBighaSqFt: 17424,
    primarySummaryHi: '1 पक्का बीघा = 27,225 ft² (3,025 गज़) = 20 बिस्वा · कच्चा बीघा = 17,424 ft² · 1 बिस्वा = 1,361.25 ft²',
    units: [
      { id: 'bigha', nameHi: 'पक्का बीघा', nameEn: 'Pukka Bigha', sqFt: 27225, noteHi: '3,025 वर्ग गज़ = 20 बिस्वा' },
      { id: 'kachcha_bigha', nameHi: 'कच्चा बीघा', nameEn: 'Kachha Bigha', sqFt: 17424, noteHi: '1,936 वर्ग गज़' },
      { id: 'biswa', nameHi: 'बिस्वा', nameEn: 'Biswa', sqFt: 1361.25, noteHi: '151.25 वर्ग गज़ = 20 बिस्वांसी' },
      { id: 'biswansi', nameHi: 'बिस्वांसी', nameEn: 'Biswansi', sqFt: 68.0625, noteHi: '68.06 ft² (7.56 गज़)' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const totalBiswansi = Math.round(sqFt / 68.0625);
      const bigha = Math.floor(totalBiswansi / 400);
      const rem = totalBiswansi % 400;
      const biswa = Math.floor(rem / 20);
      const biswansi = rem % 20;
      const parts: string[] = [];
      if (bigha > 0) parts.push(`${bigha} पक्का बीघा`);
      if (biswa > 0) parts.push(`${biswa} बिस्वा`);
      if (biswansi > 0 || parts.length === 0) parts.push(`${biswansi} बिस्वांसी`);
      return parts.join(', ');
    },
  },

  // 3. MADHYA PRADESH & CHHATTISGARH
  mp_cg: {
    id: 'mp_cg',
    regionGroupHi: '3. मध्य भारत (मध्य प्रदेश व छत्तीसगढ़)',
    labelHi: 'मध्य प्रदेश / छत्तीसगढ़ (MP बीघा · 12,000 ft² · कठ्ठा · 600 ft²)',
    shortLabelHi: 'मध्य प्रदेश / छत्तीसगढ़',
    coveredStatesHi: 'मध्य प्रदेश, छत्तीसगढ़',
    marlaStd: 272.25,
    bighaSqFt: 12000,
    kathaSqFt: 600,
    primarySummaryHi: '1 MP बीघा = 12,000 ft² (20 कठ्ठा) · 1 कठ्ठा = 600 ft² · 1 डिसमिल = 435.6 ft²',
    units: [
      { id: 'bigha', nameHi: 'MP बीघा', nameEn: 'MP Bigha', sqFt: 12000, noteHi: '20 कठ्ठा = 1,333.33 गज़' },
      { id: 'katha', nameHi: 'MP कठ्ठा', nameEn: 'Katha (MP/CG)', sqFt: 600, noteHi: '66.67 वर्ग गज़' },
      { id: 'decimal', nameHi: 'डिसमिल / डेसीमल', nameEn: 'Dismil / Decimal', sqFt: 435.6, noteHi: '48.4 वर्ग गज़ (1/100 एकड़)' },
      { id: 'acre', nameHi: 'एकड़', nameEn: 'Acre', sqFt: 43560, noteHi: '3.63 MP बीघा = 100 डिसमिल' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const bigha = Math.floor(sqFt / 12000);
      const remAfterBigha = sqFt - bigha * 12000;
      const katha = remAfterBigha / 600;
      const dismil = sqFt / 435.6;
      if (bigha > 0) {
        return `${bigha} बीघा, ${katha.toFixed(1)} कठ्ठा (${dismil.toFixed(1)} डिसमिल)`;
      }
      return `${katha.toFixed(2)} कठ्ठा · ${dismil.toFixed(2)} डिसमिल`;
    },
  },

  // 4. BIHAR, JHARKHAND & WEST BENGAL
  bihar_jharkhand: {
    id: 'bihar_jharkhand',
    regionGroupHi: '4. पूर्वी भारत (बिहार, झारखंड व पश्चिम बंगाल)',
    labelHi: 'बिहार / झारखंड (बीघा · 27,220 ft² · कठ्ठा · 1,361.25 ft²)',
    shortLabelHi: 'बिहार / झारखंड',
    coveredStatesHi: 'बिहार, झारखंड',
    marlaStd: 272.25,
    bighaSqFt: 27220,
    kathaSqFt: 1361.25,
    primarySummaryHi: '1 बिहार बीघा = 27,220 ft² (20 कठ्ठा) · 1 कठ्ठा = 1,361.25 ft² (20 धुर) · 1 धुर = 68.06 ft²',
    units: [
      { id: 'bigha', nameHi: 'बिहार बीघा', nameEn: 'Bihar Bigha', sqFt: 27220, noteHi: '20 कठ्ठा = 3,024.44 गज़' },
      { id: 'katha', nameHi: 'कठ्ठा (बिहार)', nameEn: 'Katha (Bihar)', sqFt: 1361.25, noteHi: '20 धुर = 151.25 गज़' },
      { id: 'dhur', nameHi: 'धुर', nameEn: 'Dhur', sqFt: 68.06, noteHi: '68.06 ft² (7.56 गज़)' },
      { id: 'decimal', nameHi: 'डिसमिल', nameEn: 'Decimal', sqFt: 435.6, noteHi: '48.4 वर्ग गज़' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const totalDhur = Math.round(sqFt / 68.06);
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

  west_bengal: {
    id: 'west_bengal',
    regionGroupHi: '4. पूर्वी भारत (बिहार, झारखंड व पश्चिम बंगाल)',
    labelHi: 'पश्चिम बंगाल / अंडमान (WB बीघा · 14,400 ft² · कठ्ठा · 720 ft²)',
    shortLabelHi: 'पश्चिम बंगाल',
    coveredStatesHi: 'पश्चिम बंगाल, अंडमान और निकोबार द्वीप समूह',
    marlaStd: 272.25,
    bighaSqFt: 14400,
    kathaSqFt: 720,
    primarySummaryHi: '1 WB बीघा = 14,400 ft² (20 कठ्ठा) · 1 कठ्ठा = 720 ft² (16 छटाक) · 1 छटाक = 45 ft²',
    units: [
      { id: 'bigha', nameHi: 'बंगाल बीघा', nameEn: 'WB Bigha', sqFt: 14400, noteHi: '20 कठ्ठा = 1,600 वर्ग गज़' },
      { id: 'katha', nameHi: 'कठ्ठा (WB)', nameEn: 'Katha (WB)', sqFt: 720, noteHi: '16 छटाक = 80 वर्ग गज़' },
      { id: 'chatak', nameHi: 'छटाक', nameEn: 'Chatak', sqFt: 45, noteHi: '5 वर्ग गज़' },
      { id: 'decimal', nameHi: 'डिसमिल', nameEn: 'Decimal', sqFt: 435.6, noteHi: '48.4 वर्ग गज़' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const totalChatak = Math.round(sqFt / 45);
      const bigha = Math.floor(totalChatak / 320);
      const rem = totalChatak % 320;
      const katha = Math.floor(rem / 16);
      const chatak = rem % 16;
      const parts: string[] = [];
      if (bigha > 0) parts.push(`${bigha} बीघा`);
      if (katha > 0) parts.push(`${katha} कठ्ठा`);
      if (chatak > 0 || parts.length === 0) parts.push(`${chatak} छटाक`);
      return parts.join(', ');
    },
  },

  // 5. ODISHA, ASSAM & NORTH-EAST STATES
  odisha: {
    id: 'odisha',
    regionGroupHi: '5. ओडिशा, असम व पूर्वोत्तर राज्य (North-East)',
    labelHi: 'ओडिशा (एकड़ · 43,560 ft² · डिसमिल · 435.6 ft² · गुंठा · 1,089 ft²)',
    shortLabelHi: 'ओडिशा',
    coveredStatesHi: 'ओडिशा',
    marlaStd: 272.25,
    bighaSqFt: 27225,
    primarySummaryHi: '1 एकड़ = 43,560 ft² = 100 डिसमिल (435.6 ft²) = 40 गुंठा (1,089 ft²)',
    units: [
      { id: 'acre', nameHi: 'एकड़', nameEn: 'Acre', sqFt: 43560, noteHi: '100 डिसमिल = 40 गुंठा' },
      { id: 'decimal', nameHi: 'डिसमिल / डेसीमल', nameEn: 'Decimal / Dismil', sqFt: 435.6, noteHi: '48.4 वर्ग गज़' },
      { id: 'guntha', nameHi: 'गुंठा', nameEn: 'Guntha', sqFt: 1089, noteHi: '121 गज़ = 2.5 डिसमिल' },
      { id: 'hectare', nameHi: 'हेक्टेयर', nameEn: 'Hectare', sqFt: 107639.1, noteHi: '2.471 एकड़ = 247.1 डिसमिल' },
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
      return `${decimals.toFixed(2)} डिसमिल · ${gunthas.toFixed(2)} गुंठा`;
    },
  },

  assam_northeast: {
    id: 'assam_northeast',
    regionGroupHi: '5. ओडिशा, असम व पूर्वोत्तर राज्य (North-East)',
    labelHi: 'असम व पूर्वोत्तर (असम बीघा · 14,400 ft² · लेस्सा · 144 ft²)',
    shortLabelHi: 'असम व पूर्वोत्तर (NE)',
    coveredStatesHi: 'असम, त्रिपुरा, मणिपुर, मेघालय, नागालैंड, मिज़ोरम, अरुणाचल प्रदेश, सिक्किम',
    marlaStd: 272.25,
    bighaSqFt: 14400,
    kathaSqFt: 2880,
    primarySummaryHi: '1 असम बीघा = 14,400 ft² (5 कठ्ठा / 100 लेस्सा) · 1 लेस्सा = 144 ft² · 1 डिसमिल = 435.6 ft²',
    units: [
      { id: 'bigha', nameHi: 'असम बीघा', nameEn: 'Assam Bigha', sqFt: 14400, noteHi: '5 कठ्ठा = 100 लेस्सा (1,600 गज़)' },
      { id: 'katha', nameHi: 'असम कठ्ठा', nameEn: 'Assam Katha', sqFt: 2880, noteHi: '20 लेस्सा = 320 वर्ग गज़' },
      { id: 'lessa', nameHi: 'लेस्सा', nameEn: 'Lessa', sqFt: 144, noteHi: '12 × 12 फुट (16 वर्ग गज़)' },
      { id: 'decimal', nameHi: 'डिसमिल', nameEn: 'Decimal / Dismil', sqFt: 435.6, noteHi: '48.4 वर्ग गज़' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const totalLessa = Math.round(sqFt / 144);
      const bigha = Math.floor(totalLessa / 100);
      const rem = totalLessa % 100;
      const katha = Math.floor(rem / 20);
      const lessa = rem % 20;
      const parts: string[] = [];
      if (bigha > 0) parts.push(`${bigha} बीघा`);
      if (katha > 0) parts.push(`${katha} कठ्ठा`);
      if (lessa > 0 || parts.length === 0) parts.push(`${lessa} लेस्सा`);
      return parts.join(', ');
    },
  },

  // 6. GUJARAT, MAHARASHTRA & GOA
  gujarat: {
    id: 'gujarat',
    regionGroupHi: '6. पश्चिम भारत (गुजरात, महाराष्ट्र व गोवा)',
    labelHi: 'गुजरात / दमन-दीव (वीघा · 17,424 ft² · गुंठा · 1,089 ft² · वार · 9 ft²)',
    shortLabelHi: 'गुजरात',
    coveredStatesHi: 'गुजरात, दादरा और नगर हवेली, दमन और दीव',
    marlaStd: 272.25,
    bighaSqFt: 17424,
    primarySummaryHi: '1 गुजरात वीघा = 17,424 ft² (1,936 वार = 16 गुंठा) · 1 गुंठा = 1,089 ft² · 1 वार = 9 ft²',
    units: [
      { id: 'vigha', nameHi: 'वीघा (गुजरात)', nameEn: 'Vigha / Bigha', sqFt: 17424, noteHi: '16 गुंठा = 1,936 वार' },
      { id: 'guntha', nameHi: 'गुंठा', nameEn: 'Guntha', sqFt: 1089, noteHi: '121 वार (33 × 33 ft)' },
      { id: 'vaar', nameHi: 'वार (वर्ग गज़)', nameEn: 'Vaar (Sq.Yd)', sqFt: 9, noteHi: '3 × 3 फुट' },
      { id: 'acre', nameHi: 'एकड़', nameEn: 'Acre', sqFt: 43560, noteHi: '2.5 वीघा = 40 गुंठा' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const vigha = Math.floor(sqFt / 17424);
      const remSqFt = sqFt - vigha * 17424;
      const guntha = remSqFt / 1089;
      const vaar = sqFt / 9;
      if (vigha > 0) {
        return `${vigha} वीघा, ${guntha.toFixed(1)} गुंठा (${vaar.toFixed(0)} वार)`;
      }
      return `${guntha.toFixed(2)} गुंठा · ${vaar.toFixed(1)} वार`;
    },
  },

  maharashtra_goa: {
    id: 'maharashtra_goa',
    regionGroupHi: '6. पश्चिम भारत (गुजरात, महाराष्ट्र व गोवा)',
    labelHi: 'महाराष्ट्र / गोवा (बीघा · 27,225 ft² · गुंठा · 1,089 ft² · वार · 9 ft²)',
    shortLabelHi: 'महाराष्ट्र / गोवा',
    coveredStatesHi: 'महाराष्ट्र, गोवा',
    marlaStd: 272.25,
    bighaSqFt: 27225,
    primarySummaryHi: '1 महाराष्ट्र बीघा = 27,225 ft² (25 गुंठा) · 1 एकड़ = 40 गुंठा · 1 गुंठा = 1,089 ft² · 1 वार = 9 ft²',
    units: [
      { id: 'bigha', nameHi: 'बीघा (महाराष्ट्र)', nameEn: 'MH Bigha', sqFt: 27225, noteHi: '25 गुंठा = 3,025 वार' },
      { id: 'guntha', nameHi: 'गुंठा', nameEn: 'Guntha', sqFt: 1089, noteHi: '121 वर्ग गज़ / वार' },
      { id: 'acre', nameHi: 'एकड़', nameEn: 'Acre', sqFt: 43560, noteHi: '40 गुंठा = 1.6 बीघा' },
      { id: 'vaar', nameHi: 'वार', nameEn: 'Vaar', sqFt: 9, noteHi: '1 वर्ग गज़ = 9 ft²' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const acres = Math.floor(sqFt / 43560);
      const remSqFt = sqFt - acres * 43560;
      const guntha = remSqFt / 1089;
      const bigha = sqFt / 27225;
      if (acres > 0) {
        return `${acres} एकड़, ${guntha.toFixed(1)} गुंठा (${bigha.toFixed(2)} बीघा)`;
      }
      return `${guntha.toFixed(2)} गुंठा · ${bigha.toFixed(2)} बीघा`;
    },
  },

  // 7. SOUTH INDIA: Tamil Nadu, Karnataka, Kerala, Andhra Pradesh, Telangana, Puducherry, Lakshadweep
  south_tn_kl: {
    id: 'south_tn_kl',
    regionGroupHi: '7. दक्षिण भारत (TN, कर्नाटक, केरल, आंध्र, तेलंगाना, पुडुचेरी)',
    labelHi: 'तमिलनाडु / केरल / पुडुचेरी (ग्राउंड · 2,400 ft² · सेंट · 435.6 ft²)',
    shortLabelHi: 'तमिलनाडु / केरल',
    coveredStatesHi: 'तमिलनाडु, केरल, पुडुचेरी, लक्षद्वीप',
    marlaStd: 272.25,
    bighaSqFt: 27225,
    primarySummaryHi: '1 ग्राउंड = 2,400 ft² (5.51 सेंट) · 1 सेंट = 435.6 ft² · 1 एकड़ = 100 सेंट = 18.15 ग्राउंड',
    units: [
      { id: 'ground', nameHi: 'ग्राउंड', nameEn: 'Ground', sqFt: 2400, noteHi: '266.67 गज़ = 5.51 सेंट' },
      { id: 'cent', nameHi: 'सेंट', nameEn: 'Cent', sqFt: 435.6, noteHi: '48.4 वर्ग गज़ (1/100 एकड़)' },
      { id: 'acre', nameHi: 'एकड़', nameEn: 'Acre', sqFt: 43560, noteHi: '100 सेंट = 18.15 ग्राउंड' },
      { id: 'ankanam', nameHi: 'अंकनम्', nameEn: 'Ankanam', sqFt: 72, noteHi: '8 वर्ग गज़' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const grounds = sqFt / 2400;
      const cents = sqFt / 435.6;
      if (sqFt >= 43560) {
        const acres = Math.floor(sqFt / 43560);
        const remCents = (sqFt - acres * 43560) / 435.6;
        return `${acres} एकड़, ${remCents.toFixed(1)} सेंट (${grounds.toFixed(1)} ग्राउंड)`;
      }
      return `${grounds.toFixed(2)} ग्राउंड · ${cents.toFixed(2)} सेंट`;
    },
  },

  south_ap_ts_ka: {
    id: 'south_ap_ts_ka',
    regionGroupHi: '7. दक्षिण भारत (TN, कर्नाटक, केरल, आंध्र, तेलंगाना, पुडुचेरी)',
    labelHi: 'आंध्र / तेलंगाना / कर्नाटक (अंकनम् · 72 ft² · गुंठा · 1,089 · कुंचम · 4,356)',
    shortLabelHi: 'आंध्र / तेलंगाना / कर्नाटक',
    coveredStatesHi: 'आंध्र प्रदेश, तेलंगाना, कर्नाटक',
    marlaStd: 272.25,
    bighaSqFt: 27225,
    primarySummaryHi: '1 कुंचम = 4,356 ft² (10 सेंट) · 1 गुंठा = 1,089 ft² · 1 सेंट = 435.6 ft² · 1 अंकनम् = 72 ft²',
    units: [
      { id: 'kuncham', nameHi: 'कुंचम', nameEn: 'Kuncham', sqFt: 4356, noteHi: '10 सेंट = 484 वर्ग गज़' },
      { id: 'guntha', nameHi: 'गुंठा', nameEn: 'Guntha', sqFt: 1089, noteHi: '121 वर्ग गज़ (40 गुंठा = 1 एकड़)' },
      { id: 'cent', nameHi: 'सेंट', nameEn: 'Cent', sqFt: 435.6, noteHi: '48.4 वर्ग गज़' },
      { id: 'ankanam', nameHi: 'अंकनम्', nameEn: 'Ankanam', sqFt: 72, noteHi: '8 वर्ग गज़ (605 अंकनम् = 1 एकड़)' },
    ],
    formatLocalArea(rawSqFt: number): string {
      const sqFt = safeSqFt(rawSqFt);
      const gunthas = sqFt / 1089;
      const cents = sqFt / 435.6;
      const ankanams = sqFt / 72;
      if (sqFt >= 4356) {
        const kuncham = sqFt / 4356;
        return `${kuncham.toFixed(2)} कुंचम · ${gunthas.toFixed(1)} गुंठा (${cents.toFixed(1)} सेंट)`;
      }
      return `${gunthas.toFixed(2)} गुंठा · ${cents.toFixed(2)} सेंट (${ankanams.toFixed(1)} अंकनम्)`;
    },
  },
};

export interface IndiaStateGroup {
  groupLabelHi: string;
  states: IndiaStateStandard[];
}

export const INDIA_STATE_GROUPS: IndiaStateGroup[] = [
  {
    groupLabelHi: '1. उत्तर भारत (हरियाणा, पंजाब, हिमाचल, J&K, लद्दाख)',
    states: [INDIA_STATE_STANDARDS.haryana_punjab, INDIA_STATE_STANDARDS.haryana_hsvp],
  },
  {
    groupLabelHi: '2. राजस्थान, उत्तर प्रदेश, उत्तराखंड व दिल्ली',
    states: [INDIA_STATE_STANDARDS.rajasthan_up_uk],
  },
  {
    groupLabelHi: '3. मध्य प्रदेश व छत्तीसगढ़',
    states: [INDIA_STATE_STANDARDS.mp_cg],
  },
  {
    groupLabelHi: '4. बिहार, झारखंड व पश्चिम बंगाल',
    states: [INDIA_STATE_STANDARDS.bihar_jharkhand, INDIA_STATE_STANDARDS.west_bengal],
  },
  {
    groupLabelHi: '5. ओडिशा, असम व पूर्वोत्तर राज्य (North-East)',
    states: [INDIA_STATE_STANDARDS.odisha, INDIA_STATE_STANDARDS.assam_northeast],
  },
  {
    groupLabelHi: '6. गुजरात, महाराष्ट्र व गोवा',
    states: [INDIA_STATE_STANDARDS.gujarat, INDIA_STATE_STANDARDS.maharashtra_goa],
  },
  {
    groupLabelHi: '7. दक्षिण भारत (TN, कर्नाटक, केरल, आंध्र, तेलंगाना)',
    states: [INDIA_STATE_STANDARDS.south_tn_kl, INDIA_STATE_STANDARDS.south_ap_ts_ka],
  },
];

export const INDIA_STATE_LIST: IndiaStateStandard[] = INDIA_STATE_GROUPS.flatMap((g) => g.states);

export function isNonHaryanaRegionalState(stateId: IndiaStateId): boolean {
  return stateId !== 'haryana_punjab' && stateId !== 'haryana_hsvp';
}

export function formatAreaForState(sqFt: number, stateId: IndiaStateId): string {
  const std = INDIA_STATE_STANDARDS[stateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;
  return std.formatLocalArea(sqFt);
}
