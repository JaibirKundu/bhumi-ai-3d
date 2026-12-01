import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  Globe2,
  Mic,
  MicOff,
  Send,
  Share2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type {
  BatwaraHandoffPayload,
  FolderId,
  KhetState,
  LatLngPoint,
  MakanState,
  MarlaStandard,
  PlotState,
  SatMapState,
  SavedRecord,
  SolutionSummary,
  Stage3DConfig,
} from './types/bhumi';
import {
  buildDefaultMultiCorner,
  computeAreaBreakdown,
  computeBoundaryWall,
  computeGeodesicPolygon,
  computePlotCutting,
  computeRegistryEstimate,
  formatINR,
  formatPatwariString,
  heronArea,
  solveMultiCorner,
  toFeet,
  unitLabelHi,
} from './utils/landMath';
import {
  buildPatwariParchiText,
  computeBatwaraPlan,
  formatCleanNum,
  getKaramFeet,
  getLayoutModeLabelHi,
} from './utils/batwaraMath';
import {
  DEFAULT_CHATURBHUJ,
  computeDetailedMakanEstimate,
  solveChaturbhuj,
} from './utils/patwariMathEngine';
import {
  buildWhatsAppUrl,
  hasNumbersOrDimensions,
  parseSmartQuery,
  speakHindi,
  stopSpeaking,
} from './utils/smartBrain';
import {
  INDIA_STATE_GROUPS,
  INDIA_STATE_STANDARDS,
  type IndiaStateId,
  formatAreaForState,
  isNonHaryanaRegionalState,
} from './utils/indiaStandards';
import {
  loadSafeRecords,
  safeNum,
  sanitizeKhetState,
  sanitizeMakanState,
  sanitizePlotState,
} from './utils/autoGuard';
import { loadLocalState, saveLocalState } from './utils/offlineManager';
import { usePWAInstall } from './hooks/usePWAInstall';
import { Stage3D } from './components/Stage3D';
import { SatelliteMap } from './components/SatelliteMap';
import { KhetPanel } from './components/KhetPanel';
import { PlotPanel } from './components/PlotPanel';
import { MakanPanel } from './components/MakanPanel';
import { SatDocsPanel } from './components/SatDocsPanel';
import { UnitConverterPanel } from './components/UnitConverterPanel';
import { GeminiAnswerCard, type GeminiAnswerState } from './components/GeminiAnswerCard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BatwaraBrotherCards } from './components/BatwaraBrotherCards';
import { DigitalCompass } from './components/DigitalCompass';

const STORAGE_KEY = 'bhumi_ai_saved_records_v1';
const WORKSPACE_STORAGE_KEY = 'bhumi_ai_workspace_v1';

interface SavedWorkspace {
  stateId?: IndiaStateId;
  marlaStd?: MarlaStandard;
  compassRotationDeg?: number;
  khet?: KhetState;
  plot?: PlotState;
  makan?: MakanState;
}

/**
 * 100% Offline 0ms Hindi Land Knowledge Responder (zero network requests).
 */
function answerGeneralLandQueryOffline(
  rawQuery: string,
  marlaStd: MarlaStandard,
  stateId: IndiaStateId,
): { answer: string; note: string } {
  const q = rawQuery.toLowerCase();
  const stateStd = INDIA_STATE_STANDARDS[stateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;

  if (/(stamp|registry|रजिस्ट्री|स्टाम्प|स्टांप|collector|कलेक्टर|circle\s*rate|सर्किल\s*रेट)/.test(q)) {
    return {
      note: '0ms ऑफ़लाइन रजिस्ट्री व स्टाम्प नियम',
      answer: [
        'हरियाणा रजिस्ट्री व स्टाम्प ड्यूटी मानक दरें (ऑफ़लाइन गाइड):',
        '- शहरी क्षेत्र (Urban / Municipal): पुरुष 7%, संयुक्त (Joint) 6%, महिला 5% स्टाम्प ड्यूटी।',
        '- ग्रामीण क्षेत्र (Rural / Village): पुरुष 5%, संयुक्त 4%, महिला 3% स्टाम्प ड्यूटी।',
        '- कलेक्टर रेट (Circle Rate) तहसील व गांव के अनुसार तय होता है — सटीक रजिस्ट्री खर्च निकालने के लिए "2. प्लॉट / रूड़ी" टैब में भाव (₹/गज़) डालें।',
      ].join('\n'),
    };
  }

  if (/(murabba|मुरब्बा|killa|किल्ला|दिशा|direction|east|west|north|south|पूर्व|पश्चिम|उत्तर|दक्षिण|karam|करम)/.test(q)) {
    return {
      note: '0ms ऑफ़लाइन मुरब्बाबंदी मानक',
      answer: [
        'हरियाणा / पंजाब मुरब्बाबंदी में 1 मानक किल्ले की असली दिशा व नाप:',
        '- पूर्व से पश्चिम (East ↔ West): 220 फुट = 40 करम = 73.33 गज़ = 67.06 मीटर।',
        '- उत्तर से दक्षिण (North ↔ South): 198 फुट = 36 करम = 66 गज़ = 60.35 मीटर।',
        '- कुल रकबा: 43,560 वर्ग फुट = 4,840 वर्ग गज़ = 8 कनाल = 160 मरला = 1,440 सरसाही।',
        '- 1 करम = 5.5 फुट (66 इंच = 1.676 मीटर) · 1 मुरब्बा = 25 किल्ले (25 एकड़)।',
      ].join('\n'),
    };
  }

  if (/(batwara|bantwara|बंटवारा|रास्ता|rasta|खाल|khal|तकसीम|taqseem|हिस्सा)/.test(q)) {
    return {
      note: '0ms ऑफ़लाइन पंचायत बंटवारा गाइड',
      answer: [
        'खेत बंटवारा (तकसीम) व रास्ता-खाल के पटवारी नियम:',
        '- सबसे पहले पूरे खेत के कुल रकबे से साझा रास्ता (आमतौर पर 2 करम = 11 फुट या 3 करम = 16.5 फुट) व पानी खाल (½ या 1 करम) घटाया जाता है।',
        '- बचे हुए शुद्ध रकबे को सभी भाइयों के हिस्से (बराबर, अनुपात, या कनाल-मरला) के अनुसार बांटा जाता है ताकि हर भाई को सीधा रास्ता व खाल मिले।',
        '- तुरंत नक्शा व पर्ची बनाने के लिए "1. खेत → बंटवारा" टैब चुनें।',
      ].join('\n'),
    };
  }

  if (/(fard|फर्द|jamabandi|जमाबंदी|khasra|खसरा|khewat|खेवट|intkal|इंतकाल|girdawari|गिरदावरी|patwari|पटवारी)/.test(q)) {
    return {
      note: '0ms ऑफ़लाइन राजस्व रिकॉर्ड शब्दावली',
      answer: [
        'जमीन के प्रमुख पटवारी दस्तावेज़ (ऑफ़लाइन जानकारी):',
        '- जमाबंदी / फर्द (Jamabandi): मालिकाना हक, खेवट नंबर, खतौनी और कुल रकबे (कनाल-मरला) का मुख्य रिकॉर्ड।',
        '- खसरा / किल्ला नंबर: खेत के एक निश्चित टुकड़े (जैसे 12//4) की पहचान संख्या।',
        '- गिरदावरी: हर छह महीने (रबी/खरीफ) में फसल व काश्तकार की एंट्री · इंतकाल (Mutation): खरीद/बंटवारे के बाद नाम चढ़ाना।',
      ].join('\n'),
    };
  }

  if (/(makan|मकान|house|construction|निर्माण|brick|ईंट|cement|सीमेंट|sariya|सरिया|wall|दीवार|plot|प्लॉट|rudi|रूड़ी|bigha|बीघा|kanal|कनाल|marla|मरला|acre|एकड़|land|जमीन|खेत|khet|gaj|गज|foot|फुट|meter|मीटर)/.test(q)) {
    return {
      note: `0ms ऑफ़लाइन मानक (${stateStd.shortLabelHi})`,
      answer: [
        `सक्रिय राज्य मानक: ${stateStd.labelHi} (1 मरला = ${marlaStd} वर्ग फुट · 1 करम = ${getKaramFeet(marlaStd)} फुट)।`,
        '- सीधे नाप के लिए लिखें: "220 x 198 foot" या "40 karam x 36 karam"।',
        '- प्लॉट कटिंग के लिए लिखें: "1 kille me 200 gaj ke kitne plot katenge"।',
        '- राज्य इकाई जानने के लिए लिखें: "Rajasthan me 1 bigha kitne gaj ka hota hai" या "Odisha me 1 acre me kitne decimal"।',
      ].join('\n'),
    };
  }

  return {
    note: 'ऑफ़लाइन भूमि सहायक',
    answer:
      'मैं केवल ज़मीन की नाप, खेत बंटवारा, प्लॉट, रूड़ी, मकान निर्माण, रजिस्ट्री और भारतीय भूमि इकाइयों से जुड़े सवालों के जवाब देता हूँ।',
  };
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const FOLDERS: Array<{ id: FolderId; label: string; shortLabel: string }> = [
  { id: 'folderKhet', label: '1. खेत', shortLabel: 'खेत' },
  { id: 'folderPlot', label: '2. प्लॉट / रूड़ी', shortLabel: 'प्लॉट' },
  { id: 'folderMakan', label: '3. मकान', shortLabel: 'मकान' },
  { id: 'folderSatDocs', label: '4. मैप / फर्द', shortLabel: 'मैप/फर्द' },
  { id: 'folderConverter', label: '5. यूनिट कन्वर्टर', shortLabel: 'कन्वर्टर' },
];

export default function App() {
  const savedWorkspace = useMemo(
    () => loadLocalState<SavedWorkspace>(WORKSPACE_STORAGE_KEY, {}),
    [],
  );

  const [stateId, setStateId] = useState<IndiaStateId>(
    savedWorkspace.stateId && savedWorkspace.stateId in INDIA_STATE_STANDARDS
      ? savedWorkspace.stateId
      : 'haryana_punjab',
  );
  const [marlaStd, setMarlaStd] = useState<MarlaStandard>(
    savedWorkspace.marlaStd === 225 ? 225 : 272.25,
  );
  const [compassRotationDeg, setCompassRotationDeg] = useState<number>(() => {
    const raw = savedWorkspace.compassRotationDeg ?? 0;
    return [0, 90, 180, 270].includes(raw) ? raw : 0;
  });
  const [activeFolder, setActiveFolder] = useState<FolderId>('folderKhet');
  const [smartQuery, setSmartQuery] = useState('');
  const [queryNotice, setQueryNotice] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [iosInstallOpen, setIosInstallOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);
  const [geminiState, setGeminiState] = useState<GeminiAnswerState>({
    status: 'idle',
    mode: 'instant',
    query: '',
    answer: '',
    sources: [],
    searchQueries: [],
  });

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Folder 1: Khet State (Defaults to exact 1 Haryana Killa: 220 x 198 ft)
  const [khet, setKhet] = useState<KhetState>(() => {
    const base: KhetState = {
      lengthFt: 220,
      widthFt: 198,
      action: 'measure',
      roadFt: 20,
      khalFt: 0,
      plotGaj: 200,
      shares: 2,
      dimUnit: 'ft',
      roadUnit: 'ft',
      khalUnit: 'ft',
      sideRoadEnabled: false,
      sideRoadFt: 11,
      sideRoadUnit: 'karam',
      batwaraCutDir: 'deduct_width',
      batwaraLayoutMode: 'front_parallel',
      khalPosition: 'parallel_with_road',
      batwaraSplitMode: 'equal',
      customRatios: [1, 1],
      brotherNames: ['', ''],
      killaKhasraNo: '',
      chaturbhuj: { ...DEFAULT_CHATURBHUJ },
      multiCorner: buildDefaultMultiCorner(5),
    };
    return savedWorkspace.khet ? sanitizeKhetState({ ...base, ...savedWorkspace.khet }) : base;
  });

  // Folder 2: Plot & Rudi State
  const [plot, setPlot] = useState<PlotState>(() => {
    const base: PlotState = {
      shape: 'rect',
      unit: 'ft',
      length: 60,
      width: 30,
      north: 62,
      south: 58,
      east: 32,
      west: 28,
      diagonal: 0,
      setbackGaliFt: 0,
      ratePerGaj: 18000,
      buyerType: 'female',
      isUrban: true,
      wallHeightFt: 6,
      wallThicknessIn: 9,
      showWall3D: true,
    };
    return savedWorkspace.plot ? sanitizePlotState({ ...base, ...savedWorkspace.plot }) : base;
  });

  // Folder 3: Makan State
  const [makan, setMakan] = useState<MakanState>(() => {
    const base: MakanState = {
      plotLengthFt: 50,
      plotWidthFt: 30,
      floors: 2,
      coveragePct: 75,
      quality: 'medium',
      frontSetbackFt: 8,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
      hasMumty: true,
    };
    return savedWorkspace.makan ? sanitizeMakanState({ ...base, ...savedWorkspace.makan }) : base;
  });

  // Folder 4: Satellite Map State (Default: Rohtak, Haryana agricultural belt)
  const [satMap, setSatMap] = useState<SatMapState>({
    points: [
      { lat: 28.8964, lng: 76.6056 },
      { lat: 28.8964, lng: 76.6064 },
      { lat: 28.8957, lng: 76.6064 },
      { lat: 28.8957, lng: 76.6056 },
    ],
    mapLayer: 'google_hybrid',
    center: { lat: 28.89605, lng: 76.606 },
    zoom: 17,
  });

  // Folder 5: Bi-directional All-Units Converter State (Default: 1 Marla & 1 Karam)
  const [converterAreaSqFt, setConverterAreaSqFt] = useState<number>(272.25);
  const [converterLengthFt, setConverterLengthFt] = useState<number>(5.5);

  // Persistent local saved Patwari history (Auto-Guard safe loader)
  const [savedRecords, setSavedRecords] = useState<SavedRecord[]>(() =>
    loadSafeRecords(STORAGE_KEY),
  );

  // Persist complete offline workspace automatically in localStorage
  useEffect(() => {
    saveLocalState<SavedWorkspace>(WORKSPACE_STORAGE_KEY, {
      stateId,
      marlaStd,
      compassRotationDeg,
      khet,
      plot,
      makan,
    });
  }, [stateId, marlaStd, compassRotationDeg, khet, plot, makan]);

  // Synchronized State Preset <-> Village/HSVP Marla toggle
  const handleSelectState = (nextStateId: IndiaStateId) => {
    const std = INDIA_STATE_STANDARDS[nextStateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;
    setStateId(std.id);
    setMarlaStd(std.marlaStd);
  };

  const handleSelectMarlaStd = (nextStd: MarlaStandard) => {
    setMarlaStd(nextStd);
    if (nextStd === 225) {
      setStateId('haryana_hsvp');
    } else if (stateId === 'haryana_hsvp') {
      setStateId('haryana_punjab');
    }
  };

  // Self-Healing Sanitized Setters (auto-correct negative / zero / NaN / Infinity)
  const handleKhetChange = (next: KhetState) => setKhet(sanitizeKhetState(next));
  const handlePlotChange = (next: PlotState) => setPlot(sanitizePlotState(next));
  const handleMakanChange = (next: MakanState) => setMakan(sanitizeMakanState(next));
  const handleConverterAreaChange = (sqFt: number) =>
    setConverterAreaSqFt(safeNum(sqFt, 0, 0, 1_000_000_000));
  const handleConverterLengthChange = (ft: number) =>
    setConverterLengthFt(safeNum(ft, 0, 0, 10_000_000));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(savedRecords));
    } catch {
      // ignore storage quota errors
    }
  }, [savedRecords]);

  // Derived computations for 3D Stage and Solution Banner
  const mcResult = useMemo(() => solveMultiCorner(khet.multiCorner), [khet.multiCorner]);
  const chaturbhujResult = useMemo(
    () => solveChaturbhuj(khet.chaturbhuj, marlaStd),
    [khet.chaturbhuj, marlaStd],
  );

  const khetCutting = useMemo(
    () =>
      computePlotCutting(
        khet.lengthFt,
        khet.widthFt,
        khet.action === 'measure' ? 0 : khet.roadFt,
        khet.action === 'measure' ? 0 : khet.khalFt,
        khet.plotGaj,
      ),
    [khet.lengthFt, khet.widthFt, khet.action, khet.roadFt, khet.khalFt, khet.plotGaj],
  );

  const batwaraPlan = useMemo(
    () => computeBatwaraPlan(khet, marlaStd),
    [khet, marlaStd],
  );

  const plotComputedFt = useMemo(() => {
    const karamFt = getKaramFeet(marlaStd);
    const lengthFt = toFeet(plot.length, plot.unit, karamFt);
    const widthFt = toFeet(plot.width, plot.unit, karamFt);
    const northFt = toFeet(plot.north, plot.unit, karamFt);
    const southFt = toFeet(plot.south, plot.unit, karamFt);
    const eastFt = toFeet(plot.east, plot.unit, karamFt);
    const westFt = toFeet(plot.west, plot.unit, karamFt);
    const diagFt = toFeet(plot.diagonal, plot.unit, karamFt);

    let grossSqFt = 0;
    let perimeterFt = 0;
    let frontSpanFt = widthFt;
    if (plot.shape === 'rect') {
      grossSqFt = lengthFt * widthFt;
      perimeterFt = 2 * (lengthFt + widthFt);
      frontSpanFt = widthFt;
    } else {
      perimeterFt = northFt + southFt + eastFt + westFt;
      frontSpanFt = (northFt + southFt) / 2;
      if (diagFt > 0) {
        const t1 = heronArea(northFt, westFt, diagFt);
        const t2 = heronArea(southFt, eastFt, diagFt);
        grossSqFt =
          t1.valid && t2.valid
            ? t1.area + t2.area
            : ((northFt + southFt) / 2) * ((eastFt + westFt) / 2);
      } else {
        grossSqFt = ((northFt + southFt) / 2) * ((eastFt + westFt) / 2);
      }
    }
    const setbackGaliFt = Math.max(0, plot.setbackGaliFt ?? 0);
    const galiDeductionSqFt = Math.min(grossSqFt, setbackGaliFt * Math.max(0, frontSpanFt));
    const sqFt = Math.max(0, grossSqFt - galiDeductionSqFt);
    return {
      lengthFt,
      widthFt,
      northFt,
      southFt,
      eastFt,
      westFt,
      grossSqFt,
      galiDeductionSqFt,
      sqFt,
      perimeterFt,
    };
  }, [plot, marlaStd]);

  // Master Solution Banner & Report Summary
  const solution: SolutionSummary = useMemo(() => {
    const activeStateStd = INDIA_STATE_STANDARDS[stateId] ?? INDIA_STATE_STANDARDS.haryana_punjab;
    const isRegionalState = isNonHaryanaRegionalState(stateId);
    const stdName = isRegionalState
      ? activeStateStd.shortLabelHi
      : marlaStd === 272.25
        ? 'गांव / पटवारी (272.25 ft²)'
        : 'शहरी / HSVP (225 ft²)';
    const regionalTag = (sqFt: number) =>
      isRegionalState ? ` · ${activeStateStd.shortLabelHi}: ${formatAreaForState(sqFt, stateId)}` : '';

    if (activeFolder === 'folderKhet') {
      if (khet.action === 'chaturbhuj') {
        const area = chaturbhujResult.breakdown;
        const patwari = formatPatwariString(area);
        const displayArea = isRegionalState ? formatAreaForState(area.sqFt, stateId) : patwari;
        const modeTitle = chaturbhujResult.mode === 'triangle' ? 'त्रिभुज (3 भुजा)' : 'चतुर्भुज (4 भुजा)';
        const headline = chaturbhujResult.valid
          ? `${modeTitle} रकबा: ${displayArea}`
          : 'भुजाओं की नाप जांचें';
        const subline = chaturbhujResult.valid
          ? `${chaturbhujResult.methodLabelHi} · ${area.sqGaj.toFixed(2)} वर्ग गज़ · ${area.acres.toFixed(4)} एकड़ · परिमाप ${formatCleanNum(chaturbhujResult.perimeterFt, 1)} फुट`
          : chaturbhujResult.errorMessage || 'अमान्य भुजाएं';
        const speechText = chaturbhujResult.valid
          ? `${modeTitle} खेत का सटीक रकबा ${displayArea}, यानी ${area.sqGaj.toFixed(1)} वर्ग गज है।`
          : 'कृपया खेत की भुजाओं की सही नाप भरें।';

        return {
          headline,
          subline,
          speechText,
          area,
          extraMetrics: [
            { label: 'कुल एकड़', value: `${area.acres.toFixed(4)} एकड़`, accent: 'emerald' },
            { label: 'वर्ग गज़', value: `${area.sqGaj.toFixed(2)} गज़`, accent: 'sky' },
            {
              label: 'परिमाप',
              value: `${formatCleanNum(chaturbhujResult.perimeterFt, 1)} ft`,
              accent: 'amber',
            },
          ],
          shareReportText: `🧠 Bhumi-AI 3D पटवारी रिपोर्ट (${stdName})\nमोड: ${modeTitle} (${chaturbhujResult.methodLabelHi})\nउत्तर: ${formatCleanNum(chaturbhujResult.northFt, 1)} ft | दक्षिण: ${formatCleanNum(chaturbhujResult.southFt, 1)} ft | पूर्व: ${formatCleanNum(chaturbhujResult.eastFt, 1)} ft | पश्चिम: ${formatCleanNum(chaturbhujResult.westFt, 1)} ft\nकुल रकबा: ${displayArea}${regionalTag(area.sqFt)}\nएकड़: ${area.acres.toFixed(4)} | वर्ग गज़: ${area.sqGaj.toFixed(2)} | वर्ग फुट: ${Math.round(area.sqFt)}\nपरिमाप: ${formatCleanNum(chaturbhujResult.perimeterFt, 1)} फुट`,
        };
      }

      if (khet.action === 'multi_corner') {
        const area = computeAreaBreakdown(mcResult.totalSqFt, marlaStd);
        const patwari = formatPatwariString(area);
        const displayArea = isRegionalState ? formatAreaForState(area.sqFt, stateId) : patwari;
        const headline = mcResult.valid
          ? `${khet.multiCorner.corners} कोने खेत: ${displayArea}`
          : 'भुजाओं की नाप जांचें';
        const subline = mcResult.valid
          ? `कुल रकबा ${area.acres.toFixed(3)} एकड़ · ${area.sqGaj.toFixed(1)} वर्ग गज़ · परिमाप ${mcResult.perimeterFt.toFixed(1)} फुट`
          : mcResult.errorMessage || 'अमान्य त्रिकोण भुजाएं';
        const speechText = mcResult.valid
          ? `${khet.multiCorner.corners} कोनों के खेत का कुल रकबा ${displayArea}, यानी ${area.sqGaj.toFixed(0)} वर्ग गज है।`
          : 'कृपया खेत की भुजाओं और विकर्ण की सही नाप भरें।';

        return {
          headline,
          subline,
          speechText,
          area,
          extraMetrics: [
            { label: 'कुल एकड़', value: `${area.acres.toFixed(3)} एकड़`, accent: 'emerald' },
            { label: 'वर्ग गज़', value: `${area.sqGaj.toFixed(1)} गज़`, accent: 'sky' },
            { label: 'परिमाप', value: `${mcResult.perimeterFt.toFixed(1)} ft`, accent: 'amber' },
          ],
          shareReportText: `🧠 Bhumi-AI 3D पटवारी रिपोर्ट (${stdName})\nमोड: ${khet.multiCorner.corners} कोने टेढ़ा खेत (हेरोन विधि)\nकुल रकबा: ${displayArea}${regionalTag(area.sqFt)}\nएकड़: ${area.acres.toFixed(4)} | वर्ग गज़: ${area.sqGaj.toFixed(1)} | वर्ग फुट: ${Math.round(area.sqFt)}\nबाउंड्री परिमाप: ${mcResult.perimeterFt.toFixed(1)} फुट`,
        };
      }

      if (khet.action === 'cut_plots') {
        const area = computeAreaBreakdown(khetCutting.netSqFt, marlaStd);
        const headline = `कुल ${khetCutting.totalPlots} प्लॉट कटेंगे (${khet.plotGaj} गज़ के)`;
        const subline = `${khet.roadFt} फुट गली (${(khetCutting.roadSqFt / 9).toFixed(0)} गज़) व ${khet.khalFt} फुट खाल घटाकर · शुद्ध रकबा ${isRegionalState ? formatAreaForState(area.sqFt, stateId) : `${area.sqGaj.toFixed(0)} गज़`} · शेष ${khetCutting.leftoverGaj.toFixed(1)} गज़`;
        const speechText = `इस खेत में ${khet.roadFt} फुट की गली काटकर ${khet.plotGaj} गज के कुल ${khetCutting.totalPlots} प्लॉट कटेंगे, और ${khetCutting.leftoverGaj.toFixed(0)} गज जमीन शेष बचेगी।`;

        return {
          headline,
          subline,
          speechText,
          area,
          extraMetrics: [
            { label: 'कटने वाले प्लॉट', value: `${khetCutting.totalPlots} प्लॉट`, accent: 'emerald' },
            { label: 'गली / रास्ता रकबा', value: `${(khetCutting.roadSqFt / 9).toFixed(0)} गज़`, accent: 'amber' },
            { label: 'शुद्ध प्लॉट रकबा', value: `${area.sqGaj.toFixed(0)} गज़`, accent: 'sky' },
          ],
          shareReportText: `🧠 Bhumi-AI 3D प्लॉट कटिंग रिपोर्ट (${stdName})\nखेत साइज: ${khet.lengthFt} × ${khet.widthFt} फुट\nगली: ${khet.roadFt} फुट | खाल: ${khet.khalFt} फुट\nप्लॉट साइज: ${khet.plotGaj} वर्ग गज़\nकुल प्लॉट: ${khetCutting.totalPlots} प्लॉट\nशेष जमीन: ${khetCutting.leftoverGaj.toFixed(1)} वर्ग गज़`,
        };
      }

      if (khet.action === 'bantwara') {
        const plan = batwaraPlan;
        const netArea = computeAreaBreakdown(plan.netSqFt, marlaStd);
        const isCustom = plan.splitMode !== 'equal';
        const firstBrother = plan.brothers[0];
        const shareArea = firstBrother?.breakdown ?? computeAreaBreakdown(plan.netSqFt / plan.shares, marlaStd);
        const sharePatwari = formatPatwariString(shareArea);
        const shareLocal = isRegionalState
          ? formatAreaForState(shareArea.sqFt, stateId)
          : sharePatwari;
        const dirLabel = getLayoutModeLabelHi(plan.layoutMode);
        const roadKaram = plan.roadFt / plan.karamFt;

        const headline = isCustom
          ? `कस्टम बंटवारा (${plan.shares} भाई): शुद्ध ${isRegionalState ? formatAreaForState(netArea.sqFt, stateId) : formatPatwariString(netArea)}`
          : `प्रति हिस्सा (${plan.shares} भाई): ${shareLocal}`;

        const sideTag =
          plan.sideRoadEnabled && plan.sideRoadFt > 0
            ? ` + साइड गली (${formatCleanNum(plan.sideRoadFt, 1)} ft)`
            : '';

        const subline = isCustom
          ? `${dirLabel} · रास्ता ${formatCleanNum(plan.roadFt, 1)} ft (${formatCleanNum(roadKaram, 1)} करम)${sideTag} · ${firstBrother?.label ?? 'हिस्सा 1'}: ${shareArea.sqGaj.toFixed(1)} गज़ (${firstBrother?.sharePct.toFixed(1)}%)`
          : `रास्ता (${formatCleanNum(plan.roadFt, 1)} ft / ${formatCleanNum(roadKaram, 1)} करम)${sideTag} व खाल (${formatCleanNum(plan.khalFt, 1)} ft) घटाकर प्रति हिस्सा ${shareArea.sqGaj.toFixed(2)} वर्ग गज़ · कुल शुद्ध रकबा ${isRegionalState ? formatAreaForState(netArea.sqFt, stateId) : formatPatwariString(netArea)}`;

        const speechText = isCustom
          ? `${formatCleanNum(plan.roadFt, 1)} फुट रास्ता घटाकर ${plan.shares} भाइयों का कस्टम बंटवारा तैयार है। कुल शुद्ध जमीन ${netArea.sqGaj.toFixed(0)} वर्ग गज है।`
          : `${formatCleanNum(plan.roadFt, 1)} फुट रास्ता घटाकर ${plan.shares} भाइयों के बंटवारे में हर हिस्से में ${shareLocal}, यानी ${shareArea.sqGaj.toFixed(0)} वर्ग गज जमीन आएगी।`;

        return {
          headline,
          subline,
          speechText,
          area: netArea,
          extraMetrics: [
            {
              label: isCustom ? `${firstBrother?.label ?? 'हिस्सा 1'} (${firstBrother?.sharePct.toFixed(0)}%)` : `1 हिस्सेदार (${plan.shares} में से)`,
              value: `${shareArea.sqGaj.toFixed(2)} गज़`,
              accent: 'emerald',
            },
            {
              label: 'कुल रास्ता + खाल कटौती',
              value: `${(plan.totalDeductionSqFt / 9).toFixed(2)} गज़`,
              accent: 'amber',
            },
            { label: 'कुल शुद्ध रकबा', value: `${netArea.acres.toFixed(3)} एकड़`, accent: 'sky' },
          ],
          shareReportText: buildPatwariParchiText(plan, khet, marlaStd),
        };
      }

      // Straight Measure
      const sqFt = khet.lengthFt * khet.widthFt;
      const area = computeAreaBreakdown(sqFt, marlaStd);
      const patwari = formatPatwariString(area);
      const localHeadlineArea = isRegionalState ? formatAreaForState(sqFt, stateId) : patwari;
      const headline = `कुल खेत रकबा: ${localHeadlineArea}`;
      const subline = `${khet.lengthFt} × ${khet.widthFt} फुट = ${area.sqGaj.toLocaleString('en-IN', { maximumFractionDigits: 1 })} वर्ग गज़ · ${area.acres.toFixed(3)} एकड़ · ${isRegionalState ? patwari : `${area.puccaBigha.toFixed(2)} पक्का बीघा`}`;
      const speechText = `इस खेत का कुल क्षेत्रफल ${localHeadlineArea}, यानी ${area.sqGaj.toFixed(0)} वर्ग गज और ${area.acres.toFixed(2)} एकड़ है।`;

      return {
        headline,
        subline,
        speechText,
        area,
        extraMetrics: [
          { label: 'एकड़ / किल्ला', value: `${area.acres.toFixed(3)} एकड़`, accent: 'emerald' },
          { label: 'वर्ग गज़', value: `${area.sqGaj.toFixed(1)} गज़`, accent: 'sky' },
          { label: 'वर्ग फुट', value: `${Math.round(area.sqFt).toLocaleString('en-IN')} ft²`, accent: 'amber' },
        ],
        shareReportText: `🧠 Bhumi-AI 3D खेत नाप रिपोर्ट (${stdName})\nसाइज: ${khet.lengthFt} × ${khet.widthFt} फुट\nक्षेत्रीय रकबा: ${localHeadlineArea}${regionalTag(sqFt)}\nपटवारी रकबा: ${patwari}\nएकड़: ${area.acres.toFixed(4)} | वर्ग गज़: ${area.sqGaj.toFixed(1)} | वर्ग फुट: ${Math.round(area.sqFt)}`,
      };
    }

    if (activeFolder === 'folderPlot') {
      const area = computeAreaBreakdown(plotComputedFt.sqFt, marlaStd);
      const reg = computeRegistryEstimate(
        area.sqGaj,
        plot.ratePerGaj,
        plot.buyerType,
        plot.isUrban,
      );
      const wall = computeBoundaryWall(
        plotComputedFt.perimeterFt,
        plot.wallHeightFt,
        plot.wallThicknessIn,
      );
      const patwari = formatPatwariString(area);
      const localPlotArea = isRegionalState ? formatAreaForState(area.sqFt, stateId) : patwari;
      const headline = isRegionalState
        ? `प्लॉट रकबा (${activeStateStd.shortLabelHi}): ${localPlotArea}`
        : `प्लॉट रकबा: ${area.sqGaj.toFixed(2)} वर्ग गज़ (${patwari})`;
      const subline = `${Math.round(area.sqFt).toLocaleString('en-IN')} ft² (${area.sqGaj.toFixed(1)} गज़) · अनुमानित कीमत ${formatINR(reg.propertyValue)} · रजिस्ट्री ${formatINR(reg.stampDuty + reg.regFee)} · ईंटें ${wall.totalBricks.toLocaleString('en-IN')}`;
      const speechText = `यह प्लॉट ${localPlotArea}, यानी ${area.sqGaj.toFixed(1)} वर्ग गज का है। इसकी अनुमानित कीमत ${formatINR(reg.propertyValue)} है।`;

      return {
        headline,
        subline,
        speechText,
        area,
        extraMetrics: [
          {
            label: isRegionalState ? `${activeStateStd.shortLabelHi} मानक` : 'वर्ग गज़',
            value: isRegionalState ? localPlotArea : `${area.sqGaj.toFixed(1)} गज़`,
            accent: 'emerald',
          },
          { label: 'कुल कीमत + रजिस्ट्री', value: formatINR(reg.totalCost), accent: 'amber' },
          { label: 'चारदीवारी खर्च', value: formatINR(wall.estimatedCost), accent: 'sky' },
        ],
        shareReportText: `🧠 Bhumi-AI 3D प्लॉट/रूड़ी रिपोर्ट (${stdName})\nआकार: ${plot.shape === 'rect' ? `${plot.length} × ${plot.width} ${unitLabelHi(plot.unit)}` : `उत्तर ${plot.north}, दक्षिण ${plot.south}, पूर्व ${plot.east}, पश्चिम ${plot.west} ${unitLabelHi(plot.unit)}`}\nकुल क्षेत्रफल: ${localPlotArea} (${area.sqGaj.toFixed(2)} गज़ / ${Math.round(area.sqFt)} ft²)\nभाव: ₹${plot.ratePerGaj}/गज़ | कुल कीमत: ${formatINR(reg.propertyValue)}\nस्टाम्प ड्यूटी (${reg.stampPct}%): ${formatINR(reg.stampDuty)}\nचारदीवारी (${plot.wallHeightFt} ft): ${wall.totalBricks} ईंटें, ${wall.cementBags} सीमेंट बैग`,
      };
    }

    if (activeFolder === 'folderMakan') {
      const est = computeDetailedMakanEstimate(
        makan.plotLengthFt,
        makan.plotWidthFt,
        makan.floors,
        makan.coveragePct,
        makan.quality,
        makan.frontSetbackFt,
        makan.rearSetbackFt ?? 0,
        makan.sideSetbackFt ?? 0,
        makan.galiDeductionFt ?? 0,
      );
      const area = computeAreaBreakdown(est.grossPlotSqFt, marlaStd);
      const headline = `${makan.floors} मंजिल मकान बजट: ${formatINR(est.totalCost)}`;
      const subline = `कुल निर्माण ${est.totalBuiltUpSqFt.toLocaleString('en-IN')} ft² (${makan.floors} × ${est.floorAreaSqFt} ft²) · ${est.cementBags} सीमेंट कट्टे · ${est.steelTons.toFixed(2)} टन सरिया · ${est.bricks.toLocaleString('en-IN')} ईंटें`;
      const speechText = `${makan.plotWidthFt} बाई ${makan.plotLengthFt} फुट प्लॉट पर ${makan.floors} मंजिल मकान का कुल निर्माण क्षेत्र ${est.totalBuiltUpSqFt} वर्ग फुट और अनुमानित खर्च ${formatINR(est.totalCost)} होगा।`;

      return {
        headline,
        subline,
        speechText,
        area,
        extraMetrics: [
          { label: 'कुल बजट', value: formatINR(est.totalCost), accent: 'emerald' },
          { label: 'सीमेंट · सरिया', value: `${est.cementBags} बैग · ${est.steelTons.toFixed(1)}T`, accent: 'sky' },
          { label: 'कुल ईंटें', value: `${est.bricks.toLocaleString('en-IN')}`, accent: 'amber' },
        ],
        shareReportText: `🧠 Bhumi-AI 3D मकान निर्माण रिपोर्ट\nप्लॉट: ${makan.plotWidthFt} × ${makan.plotLengthFt} फुट (${area.sqGaj.toFixed(1)} गज़)\nमंजिल: ${makan.floors} | प्रति मंजिल कवर्ड: ${est.floorAreaSqFt} ft²\nकुल बिल्ट-अप: ${est.totalBuiltUpSqFt} ft²\nअनुमानित खर्च: ${formatINR(est.totalCost)}\nसीमेंट: ${est.cementBags} बैग | सरिया: ${est.steelKg} kg | ईंटें: ${est.bricks} | रेत: ${est.sandCft} cft | बजरी: ${est.aggregateCft} cft`,
      };
    }

    if (activeFolder === 'folderConverter') {
      const area = computeAreaBreakdown(converterAreaSqFt, marlaStd);
      const patwari = formatPatwariString(area);
      const karamDiv = marlaStd === 272.25 ? 5.5 : 5.0;
      const karamLen = converterLengthFt / karamDiv;
      const gajLen = converterLengthFt / 3;
      const meterLen = converterLengthFt / 3.280839895;

      const headline = `कन्वर्टर रकबा: ${isRegionalState ? formatAreaForState(area.sqFt, stateId) : `${area.marlasTotal.toFixed(2)} मरला`} (${area.sqGaj.toFixed(2)} वर्ग गज़)`;
      const subline = `पटवारी हिसाब: ${patwari} · ${Math.round(area.sqFt).toLocaleString('en-IN')} ft² | लंबाई: ${converterLengthFt.toFixed(2)} ft = ${karamLen.toFixed(2)} करम = ${meterLen.toFixed(2)} मी.`;
      const speechText = `कन्वर्टर में वर्तमान क्षेत्रफल ${isRegionalState ? formatAreaForState(area.sqFt, stateId) : patwari}, यानी ${area.sqGaj.toFixed(1)} वर्ग गज और ${area.sqFt.toFixed(0)} वर्ग फुट है।`;

      return {
        headline,
        subline,
        speechText,
        area,
        extraMetrics: [
          { label: 'कनाल · मरला', value: `${area.kanalsTotal.toFixed(2)} · ${area.marlasTotal.toFixed(2)}`, accent: 'emerald' },
          { label: 'वर्ग गज़ · वर्ग फुट', value: `${area.sqGaj.toFixed(1)} · ${Math.round(area.sqFt)}`, accent: 'sky' },
          { label: 'लंबाई (करम · गज़)', value: `${karamLen.toFixed(2)} करम · ${gajLen.toFixed(2)} गज़`, accent: 'amber' },
        ],
        shareReportText: `🧠 Bhumi-AI 3D यूनिट कन्वर्टर रिपोर्ट (${stdName})\n--- क्षेत्रफल (Area) ---\nवर्ग फुट: ${area.sqFt.toFixed(2)} ft²\nवर्ग गज़: ${area.sqGaj.toFixed(2)} गज़\nसरसाही: ${(area.sqFt / (marlaStd / 9)).toFixed(2)} | मरला: ${area.marlasTotal.toFixed(3)} | कनाल: ${area.kanalsTotal.toFixed(4)}\nएकड़/किल्ला: ${area.acres.toFixed(4)} | हेक्टेयर: ${area.hectare.toFixed(5)}${regionalTag(area.sqFt)}\n--- लंबाई (Length) ---\nफुट: ${converterLengthFt.toFixed(2)} ft | गज़: ${gajLen.toFixed(2)} | करम (${karamDiv} ft): ${karamLen.toFixed(2)} | मीटर: ${meterLen.toFixed(3)} m`,
      };
    }

    // Folder 4: Satellite Map
    const geo = computeGeodesicPolygon(satMap.points);
    const area = computeAreaBreakdown(geo.sqFt, marlaStd);
    const patwari = formatPatwariString(area);
    const headline =
      satMap.points.length >= 3
        ? `सैटेलाइट नाप: ${isRegionalState ? formatAreaForState(area.sqFt, stateId) : patwari}`
        : 'मैप पर कम से कम 3 कोने चुनें';
    const subline =
      satMap.points.length >= 3
        ? `${area.acres.toFixed(4)} एकड़ · ${area.sqGaj.toFixed(1)} वर्ग गज़ · परिमाप ${geo.perimeterFt.toFixed(1)} फुट (${satMap.points.length} कोने)`
        : 'अपने खेत के चारों कोनों पर सैटेलाइट मैप में क्लिक करें, रकबा अपने आप निकल आएगा।';
    const speechText =
      satMap.points.length >= 3
        ? `सैटेलाइट मैप के अनुसार इस चिन्हित जमीन का कुल क्षेत्रफल ${patwari}, यानी ${area.sqGaj.toFixed(0)} वर्ग गज है।`
        : 'कृपया सैटेलाइट मैप पर कम से कम तीन कोने चिन्हित करें।';

    return {
      headline,
      subline,
      speechText,
      area,
      extraMetrics: [
        { label: 'एकड़ / किल्ला', value: `${area.acres.toFixed(4)} एकड़`, accent: 'emerald' },
        { label: 'वर्ग गज़', value: `${area.sqGaj.toFixed(1)} गज़`, accent: 'sky' },
        { label: 'परिमाप', value: `${geo.perimeterFt.toFixed(1)} ft`, accent: 'amber' },
      ],
      shareReportText: `🧠 Bhumi-AI 3D सैटेलाइट मैप नाप रिपोर्ट (${stdName})\nचिन्हित कोने: ${satMap.points.length}\nपटवारी रकबा: ${patwari}${regionalTag(area.sqFt)}\nएकड़: ${area.acres.toFixed(4)} | वर्ग गज़: ${area.sqGaj.toFixed(1)} | वर्ग फुट: ${Math.round(area.sqFt)}\nबाउंड्री परिमाप: ${geo.perimeterFt.toFixed(1)} फुट`,
    };
  }, [activeFolder, batwaraPlan, chaturbhujResult, converterAreaSqFt, converterLengthFt, khet, khetCutting, makan, marlaStd, mcResult, plot, plotComputedFt, satMap.points, stateId]);

  // Build 3D Stage configuration object (with live State Local Unit readout in HUD)
  const stage3DConfig: Stage3DConfig = useMemo(() => {
    const isRegional = isNonHaryanaRegionalState(stateId);
    const khetSqFt =
      khet.action === 'multi_corner'
        ? mcResult.totalSqFt
        : khet.action === 'chaturbhuj'
          ? chaturbhujResult.sqFt
          : khet.lengthFt * khet.widthFt;
    let hudTitle = 'खेत 3D मोड सक्रिय';
    let hudDims = `${khet.lengthFt} ft × ${khet.widthFt} ft${isRegional ? ` · ${formatAreaForState(khetSqFt, stateId)}` : ''}`;

    if (activeFolder === 'folderKhet') {
      if (khet.action === 'chaturbhuj') {
        hudTitle =
          chaturbhujResult.mode === 'triangle'
            ? 'त्रिभुज खेत (3 भुजा) 3D'
            : 'चतुर्भुज खेत (4 भुजा) 3D';
        hudDims = `परिमाप ${formatCleanNum(chaturbhujResult.perimeterFt, 1)} ft · ${chaturbhujResult.breakdown.sqGaj.toFixed(1)} गज़`;
      } else if (khet.action === 'multi_corner') {
        hudTitle = `टेढ़ा खेत (${khet.multiCorner.corners} कोने) 3D`;
        hudDims = `परिमाप ${mcResult.perimeterFt.toFixed(0)} ft${isRegional ? ` · ${formatAreaForState(mcResult.totalSqFt, stateId)}` : ` · ${mcResult.triangles.length} त्रिकोण`}`;
      } else if (khet.action === 'bantwara') {
        const modeShort =
          khet.batwaraLayoutMode === 'center_spine'
            ? 'बीच से रास्ता+खाल'
            : khet.batwaraLayoutMode === 'l_access'
              ? 'L-Access'
              : 'सीधा फ्रंट';
        hudTitle = `पंचायत बंटवारा (${khet.shares} हिस्से · ${modeShort}) 3D`;
        hudDims = `${formatCleanNum(khet.lengthFt, 1)}×${formatCleanNum(khet.widthFt, 1)} ft · रास्ता ${formatCleanNum(khet.roadFt, 1)} ft · खाल ${formatCleanNum(khet.khalFt, 1)} ft`;
      } else if (khet.action === 'cut_plots') {
        hudTitle = `प्लॉट कटिंग (${khetCutting.totalPlots} प्लॉट) 3D`;
        hudDims = `${khet.plotGaj} गज़/प्लॉट · गली ${khet.roadFt} ft`;
      }
    } else if (activeFolder === 'folderPlot') {
      hudTitle = plot.shape === 'rudi' ? 'टेढ़ी रूड़ी (4 भुजा) 3D' : 'प्लॉट व चारदीवारी 3D';
      const plotDimBase =
        plot.shape === 'rect'
          ? `${plotComputedFt.lengthFt.toFixed(1)} × ${plotComputedFt.widthFt.toFixed(1)} ft`
          : `N:${plotComputedFt.northFt.toFixed(0)} S:${plotComputedFt.southFt.toFixed(0)} E:${plotComputedFt.eastFt.toFixed(0)} W:${plotComputedFt.westFt.toFixed(0)} ft`;
      hudDims = isRegional
        ? `${plotDimBase} · ${formatAreaForState(plotComputedFt.sqFt, stateId)}`
        : plotDimBase;
    } else if (activeFolder === 'folderMakan') {
      hudTitle = `मकान 3D मॉडल (${makan.floors} मंजिल)`;
      hudDims = `प्लॉट ${makan.plotWidthFt} × ${makan.plotLengthFt} ft · कवर्ड ${makan.coveragePct}%`;
    }

    return {
      folder: activeFolder,
      marlaStd,
      khet,
      plot,
      makan,
      multiCornerPoints:
        khet.action === 'chaturbhuj' ? chaturbhujResult.points : mcResult.points,
      plotComputedFt: {
        lengthFt: plotComputedFt.lengthFt,
        widthFt: plotComputedFt.widthFt,
        northFt: plotComputedFt.northFt,
        southFt: plotComputedFt.southFt,
        eastFt: plotComputedFt.eastFt,
        westFt: plotComputedFt.westFt,
      },
      khetPlotGrid: {
        totalPlots: khetCutting.totalPlots,
        cols: khetCutting.cols,
        rows: khetCutting.rows,
        plotWidthFt: khetCutting.plotWidthFt,
        plotDepthFt: khetCutting.plotDepthFt,
      },
      compassRotationDeg,
      hudTitle,
      hudDims,
    };
  }, [activeFolder, chaturbhujResult, compassRotationDeg, khet, khetCutting, makan, marlaStd, mcResult, plot, plotComputedFt, stateId]);

  // 100% OFFLINE 0ms Smart Command Execution (Zero external API/network blocking!)
  const handleRunQuery = (overrideQuery?: string, fromVoice = false) => {
    const text = (overrideQuery ?? smartQuery).trim();
    if (!text) return;
    if (overrideQuery !== undefined) setSmartQuery(overrideQuery);

    setQueryNotice(null);

    // 1. 0ms Local JavaScript Smart Parser + Offline All-India State Standards Q&A
    const patch = parseSmartQuery(text, marlaStd, stateId);
    if (patch) {
      if (patch.stateId) handleSelectState(patch.stateId);
      if (patch.folder) setActiveFolder(patch.folder);
      if (patch.khetPatch) setKhet((prev) => sanitizeKhetState({ ...prev, ...patch.khetPatch }));
      if (patch.plotPatch) setPlot((prev) => sanitizePlotState({ ...prev, ...patch.plotPatch }));
      if (patch.makanPatch) setMakan((prev) => sanitizeMakanState({ ...prev, ...patch.makanPatch }));
      if (typeof patch.converterAreaSqFt === 'number') {
        handleConverterAreaChange(patch.converterAreaSqFt);
      }
      if (typeof patch.converterLengthFt === 'number') {
        handleConverterLengthChange(patch.converterLengthFt);
      }

      const formattedAnswer = [
        patch.instantHeadline,
        ...patch.instantBullets.map((b) => `- ${b}`),
      ].join('\n');

      setGeminiState({
        status: 'success',
        mode: 'instant',
        query: text,
        answer: formattedAnswer,
        sources: [],
        searchQueries: [],
        localActionNote: patch.customMessage,
      });

      if (fromVoice) {
        speakHindi(patch.speechText || patch.instantHeadline);
      }
      return;
    }

    // 2. Unrecognized numeric query -> instant local format examples (0ms)
    if (hasNumbersOrDimensions(text)) {
      const guide = [
        'इस संख्या/नाप को सीधे इन आसान तरीकों से पूछें:',
        '- राज्य मानक के लिए: "Rajasthan me 1 bigha kitne gaj ka hota hai" या "Odisha me 1 acre me kitne decimal"',
        '- उल्टी नाप के लिए: "50 foot ki lambhai hai to 1 kanal me chodai kitni hogi"',
        '- प्लॉट कटिंग के लिए: "1 kille me 200 gaj ke kitne plot katenge"',
        '- सीधे क्षेत्रफल के लिए: "70 gaj x 30 gaj" या "40 karam x 36 karam"',
      ].join('\n');
      setGeminiState({
        status: 'success',
        mode: 'instant',
        query: text,
        answer: guide,
        sources: [],
        searchQueries: [],
        localActionNote: '0ms ऑफ़लाइन गाइड',
      });
      return;
    }

    // 3. General land/property query -> 100% Offline Built-in Hindi Knowledge Base (0ms, zero fetch)
    const offlineResp = answerGeneralLandQueryOffline(text, marlaStd, stateId);
    setGeminiState({
      status: 'success',
      mode: 'instant',
      query: text,
      answer: offlineResp.answer,
      sources: [],
      searchQueries: [],
      localActionNote: offlineResp.note,
    });
    if (fromVoice) {
      speakHindi(offlineResp.answer.replace(/[*#•\-]/g, ' ').slice(0, 260));
    }
  };

  // Voice Recognition (Hindi hi-IN)
  const handleToggleVoice = async () => {
    if (listening) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore stop errors
      }
      setListening(false);
      return;
    }

    // Ask the OS/browser for the microphone first so Android shows its native permission dialog.
    if (!navigator.mediaDevices?.getUserMedia) {
      setQueryNotice('🎤 कीबोर्ड के माइक से बोलें');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
    } catch {
      setQueryNotice('🎤 कीबोर्ड के माइक से बोलें');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setQueryNotice('🎤 कीबोर्ड के माइक से बोलें');
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = 'hi-IN';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const spoken = ev.results?.[0]?.[0]?.transcript || '';
        if (spoken) {
          setSmartQuery(spoken);
          handleRunQuery(spoken, true);
        }
        setListening(false);
      };
      rec.onerror = () => {
        setListening(false);
        setQueryNotice('🎤 कीबोर्ड के माइक से बोलें');
      };
      rec.onend = () => setListening(false);

      recognitionRef.current = rec;
      setListening(true);
      setQueryNotice('सुन रहे हैं… बोलिए जैसे "Rajasthan me 1 bigha kitne gaj ka hota hai"');
      rec.start();
    } catch {
      setListening(false);
      setQueryNotice('🎤 कीबोर्ड के माइक से बोलें');
    }
  };

  // Hindi TTS Audio Answer
  const handleToggleSpeak = () => {
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    const ok = speakHindi(solution.speechText);
    if (ok) {
      setSpeaking(true);
      window.setTimeout(() => setSpeaking(false), 7500);
    } else {
      setQueryNotice('इस डिवाइस पर आवाज़ (TTS) उपलब्ध नहीं है।');
    }
  };

  // Copy Report
  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(solution.shareReportText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  // Save current measurement to Patwari History (with optional Killa/Khasra No. & Full Report Text)
  const handleSaveCurrent = (killaKhasraNo?: string) => {
    const folderNames: Record<FolderId, string> = {
      folderKhet:
        khet.action === 'bantwara'
          ? 'खेत बंटवारा'
          : khet.action === 'chaturbhuj'
            ? 'चतुर्भुज खेत'
            : 'खेत नाप',
      folderPlot: 'प्लॉट/रूड़ी',
      folderMakan: 'मकान बजट',
      folderSatDocs: 'सैटेलाइट मैप',
      folderConverter: 'यूनिट कन्वर्टर',
    };
    const resolvedKhasra = killaKhasraNo || khet.killaKhasraNo?.trim() || undefined;
    const newRec: SavedRecord = {
      id: `${Date.now()}`,
      title: folderNames[activeFolder],
      folder: activeFolder,
      timestamp: new Date().toLocaleString('hi-IN', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      }),
      headline: solution.headline,
      subline: solution.subline,
      sqFt: solution.area.sqFt,
      sqGaj: solution.area.sqGaj,
      marlaStd,
      killaKhasraNo: resolvedKhasra,
      reportText: solution.shareReportText,
    };
    setSavedRecords((prev) => [newRec, ...prev].slice(0, 35));
    setQueryNotice('नाप पर्ची ऑफ़लाइन सेव हो गई — "4. मैप / फर्द" टैब से प्रिंट या WhatsApp शेयर करें।');
  };

  // Satellite GPS Location
  const handleLocateGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsStatus('इस डिवाइस पर GPS उपलब्ध नहीं है। ऊपर से अपना जिला चुनें।');
      return;
    }
    setGpsStatus('आपकी GPS लोकेशन खोजी जा रही है…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt: LatLngPoint = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        setSatMap((prev) => ({ ...prev, center: pt, zoom: 18 }));
        setGpsStatus(
          `लोकेशन मिल गई (${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)}) — अब खेत के कोनों पर टैप करें।`,
        );
      },
      () => {
        setGpsStatus('GPS अनुमति अस्वीकृत हुई — आप सीधे जिला चुनकर सैटेलाइट पर नाप सकते हैं।');
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const handleRotateCompass90 = () => {
    setCompassRotationDeg((prev) => (prev + 90) % 360);
  };

  const handleSendTo3DBatwara = (payload: BatwaraHandoffPayload) => {
    const areaSqFt = Math.max(1, payload.areaSqFt);
    let lengthFt = payload.lengthFt ?? 0;
    let widthFt = payload.widthFt ?? 0;
    if (!(lengthFt > 0 && widthFt > 0)) {
      const side = Math.sqrt(areaSqFt);
      lengthFt = side;
      widthFt = side;
    } else if (Math.abs(lengthFt * widthFt - areaSqFt) / areaSqFt > 0.08) {
      // Keep the measured area exact when only a bounding box was available.
      widthFt = areaSqFt / Math.max(1, lengthFt);
    }

    const shares = payload.shares.length > 0
      ? payload.shares
      : [{ name: 'हिस्सेदार 1', numerator: 1, denominator: 1, percent: 100 }];
    const shareCount = Math.max(1, Math.min(50, shares.length));
    const picked = shares.slice(0, shareCount);
    const ratios = picked.map((s) => Math.max(0.0001, Number.isFinite(s.percent) && s.percent > 0 ? s.percent : 1));
    const names = picked.map((s, i) => s.name?.trim() || `हिस्सेदार ${i + 1}`);

    setKhet((prev) => ({
      ...prev,
      lengthFt: Number(lengthFt.toFixed(2)),
      widthFt: Number(widthFt.toFixed(2)),
      action: 'bantwara',
      dimUnit: 'ft',
      shares: shareCount,
      batwaraSplitMode: shareCount > 1 ? 'custom_ratio' : 'equal',
      customRatios: shareCount > 1 ? ratios : undefined,
      brotherNames: names,
      killaKhasraNo: payload.killaKhasraNo ?? prev.killaKhasraNo,
    }));
    try {
      localStorage.setItem('bhumi_3d_batwara_handoff_v1', JSON.stringify(payload));
    } catch {
      // storage may be unavailable in private mode
    }
    setActiveFolder('folderKhet');
    setQueryNotice(
      `📤 ${payload.source} का प्लॉट 3D बंटवारे में भेज दिया — ${formatPatwariString(computeAreaBreakdown(areaSqFt, marlaStd))} · ${shareCount} हिस्सेदार`,
    );
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden bg-[#070c14] text-slate-100 flex flex-col">
      {/* TOP BAR WITH 100% OFFLINE READY BADGE */}
      <header className="sticky top-0 z-50 w-full max-w-full bg-[#070c14]/95 border-b border-slate-800/90">
        <div className="max-w-[1360px] mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Brand wordmark + Green Offline-Ready Status Badge */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveFolder('folderKhet');
              }}
              className="text-base sm:text-lg font-extrabold tracking-tight text-emerald-400 whitespace-nowrap shrink-0"
            >
              Bhumi-AI 3D
            </a>
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-950/80 border border-emerald-500/60 text-emerald-300 text-[10.5px] sm:text-[11px] font-bold leading-tight"
              title="सभी कैलकुलेटर, 3D नक्शा, कंपास और भारतीय मानक बिना इंटरनेट 0ms में चलते हैं"
            >
              🟢 100% ऑफलाइन तैयार (बिना नेट चलेगा)
            </span>
          </div>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-semibold">
            {FOLDERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setActiveFolder(f.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeFolder === f.id
                    ? 'border-emerald-400 text-emerald-300'
                    : 'border-transparent text-slate-400 hover:text-slate-100'
                }`}
              >
                {f.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Optional PWA Install + Primary Share CTA */}
          <div className="flex items-center gap-2 shrink-0">
            {!isInstalled && (isInstallable || isIOS) && (
              <button
                type="button"
                onClick={() => {
                  if (isInstallable) {
                    void install();
                  } else if (isIOS) {
                    setIosInstallOpen(true);
                  }
                }}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">इंस्टॉल ऐप</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              className="flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>रिपोर्ट शेयर</span>
            </button>
          </div>
        </div>
      </header>

      {/* MAIN WORKSPACE CONTAINER */}
      <main
        id="top"
        className="flex-1 max-w-[1360px] w-full mx-auto px-3 sm:px-6 py-3 sm:py-4 space-y-4 overflow-x-hidden"
      >
        {/* WORKSPACE TOOLBAR: Smart AI Command Bar + All-India State Selector + Patwari/HSVP Toggle */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-center w-full max-w-full">
          {/* Smart Hindi Command Bar */}
          <div className="xl:col-span-6 flex items-center gap-1.5 sm:gap-2 bg-[#0f1724] border border-emerald-500/45 rounded-xl p-1.5 min-w-0 w-full max-w-full">
            <input
              type="text"
              value={smartQuery}
              onChange={(e) => setSmartQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleRunQuery();
              }}
              placeholder="बोलें या लिखें: '2 किल्ला में 2 करम रास्ता 4 भाई' या 'पूर्व 40 करम पश्चिम 38...'"
              className="flex-1 min-w-0 bg-transparent px-2 sm:px-2.5 py-1.5 text-xs sm:text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleToggleVoice}
              title="बोलकर पूछें (हिन्दी वॉइस)"
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                listening
                  ? 'bg-red-500 text-white'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{listening ? 'सुन रहे…' : 'बोलें'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleRunQuery()}
              className="flex items-center gap-1 sm:gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>हल करें</span>
            </button>
          </div>

          {/* All-India State Standards Dropdown + Rural/Patwari vs Urban/HSVP Toggle */}
          <div className="xl:col-span-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0 w-full max-w-full">
            {/* State Selector Dropdown (All Indian States & UTs grouped by 7 Regions) */}
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#0f1724] border border-slate-800 rounded-xl sm:w-[270px] min-w-0 shrink-0">
              <Globe2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <select
                aria-label="राज्य भूमि मानक चुनें (सभी भारतीय राज्य व UT)"
                value={stateId}
                onChange={(e) => handleSelectState(e.target.value as IndiaStateId)}
                className="w-full min-w-0 bg-transparent text-xs font-bold text-slate-100 focus:outline-none cursor-pointer truncate"
              >
                {INDIA_STATE_GROUPS.map((grp) => (
                  <optgroup
                    key={grp.groupLabelHi}
                    label={grp.groupLabelHi}
                    className="bg-[#09111c] text-emerald-300 font-bold"
                  >
                    {grp.states.map((st) => (
                      <option
                        key={st.id}
                        value={st.id}
                        className="bg-[#0f1724] text-slate-100 font-normal"
                      >
                        {st.labelHi}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            {/* Rural/Patwari vs Urban/HSVP Standard Segmented Control */}
            <div className="flex-1 min-w-0 flex items-center gap-1 p-1 bg-[#0f1724] border border-slate-800 rounded-xl">
              <button
                type="button"
                onClick={() => handleSelectMarlaStd(272.25)}
                className={`flex-1 py-2 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors truncate cursor-pointer ${
                  marlaStd === 272.25
                    ? 'bg-slate-100 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                गांव / पटवारी (272.25 ft²)
              </button>
              <button
                type="button"
                onClick={() => handleSelectMarlaStd(225)}
                className={`flex-1 py-2 px-1.5 sm:px-2 rounded-lg text-[11px] sm:text-xs font-bold transition-colors truncate cursor-pointer ${
                  marlaStd === 225
                    ? 'bg-slate-100 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                शहरी / HSVP (225 ft²)
              </button>
            </div>
          </div>
        </section>

        {/* Query Notice */}
        {queryNotice && (
          <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
            <div className="text-emerald-300 font-medium flex items-center gap-2">
              <span>{queryNotice}</span>
              <button
                type="button"
                onClick={() => setQueryNotice(null)}
                className="text-slate-500 hover:text-slate-300 cursor-pointer"
                aria-label="संदेश बंद करें"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* INSTANT 0ms / GEMINI + GOOGLE SEARCH VERIFIED ANSWER CARD (Right below search bar) */}
        <GeminiAnswerCard
          state={geminiState}
          onClose={() =>
            setGeminiState({
              status: 'idle',
              mode: 'instant',
              query: '',
              answer: '',
              sources: [],
              searchQueries: [],
            })
          }
          onSpeak={(text) => {
            speakHindi(text);
          }}
        />

        {/* Mobile/Tablet 5-Folder Tabs (shown below lg breakpoint) */}
        <div className="grid grid-cols-5 gap-1 lg:hidden w-full max-w-full">
          {FOLDERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveFolder(f.id)}
              className={`py-2.5 px-1 rounded-lg text-[11px] font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer truncate ${
                activeFolder === f.id
                  ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                  : 'bg-[#0f1724] border-slate-800 text-slate-400'
              }`}
            >
              {f.shortLabel}
            </button>
          ))}
        </div>

        {/* FOLDER 5: DEDICATED FULL-WIDTH ALL-UNITS BI-DIRECTIONAL CONVERTER */}
        {activeFolder === 'folderConverter' ? (
          <section className="space-y-4">
            {/* INSTANT SOLUTION BANNER */}
            <div className="bg-[#0f1724] border border-emerald-500/50 rounded-xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-lg sm:text-xl font-extrabold text-emerald-400 tracking-tight leading-snug">
                    {solution.headline}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                    {solution.subline}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      speaking
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    {speaking ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>{speaking ? 'रोकें' : 'सुनें'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveCurrent()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>सेव</span>
                  </button>
                </div>
              </div>
            </div>

            <UnitConverterPanel
              marlaStd={marlaStd}
              stateId={stateId}
              areaSqFt={converterAreaSqFt}
              lengthFt={converterLengthFt}
              onAreaChange={handleConverterAreaChange}
              onLengthChange={handleConverterLengthChange}
            />
          </section>
        ) : (
        /* PRIMARY 2-COLUMN DESKTOP LAYOUT: 3D/MAP ANCHOR (LEFT) + ACTIVE FOLDER WORKSPACE (RIGHT) */
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start w-full max-w-full">
          {/* LEFT ANCHOR: Live Digital Compass + 3D Stage OR Satellite Map + Instant Solution Banner */}
          <div className="lg:col-span-7 space-y-4 min-w-0 w-full max-w-full">
            {activeFolder !== 'folderSatDocs' && (
              <DigitalCompass
                rotationDeg={compassRotationDeg}
                onRotate90={handleRotateCompass90}
                karamFt={getKaramFeet(marlaStd)}
                fieldLengthFt={
                  activeFolder === 'folderKhet'
                    ? khet.lengthFt
                    : activeFolder === 'folderPlot'
                      ? plotComputedFt.lengthFt
                      : makan.plotLengthFt
                }
                fieldWidthFt={
                  activeFolder === 'folderKhet'
                    ? khet.widthFt
                    : activeFolder === 'folderPlot'
                      ? plotComputedFt.widthFt
                      : makan.plotWidthFt
                }
              />
            )}

            {activeFolder === 'folderSatDocs' ? (
              <ErrorBoundary compact scopeLabel="सैटेलाइट मैप">
                <SatelliteMap
                  state={satMap}
                  marlaStd={marlaStd}
                  onSendTo3DBatwara={handleSendTo3DBatwara}
                  onClearPoints={() => setSatMap((prev) => ({ ...prev, points: [] }))}
                  onAddPoint={(pt) =>
                    setSatMap((prev) => ({ ...prev, points: [...prev.points, pt] }))
                  }
                  onMovePoint={(index, pt) =>
                    setSatMap((prev) => {
                      const next = [...prev.points];
                      next[index] = pt;
                      return { ...prev, points: next };
                    })
                  }
                  onToggleLayer={(mapLayer) => setSatMap((prev) => ({ ...prev, mapLayer }))}
                />
              </ErrorBoundary>
            ) : (
              <ErrorBoundary
                compact
                scopeLabel="3D नक्शा व्यू"
                onReset={() => {
                  setKhet((prev) => sanitizeKhetState(prev));
                  setPlot((prev) => sanitizePlotState(prev));
                  setMakan((prev) => sanitizeMakanState(prev));
                }}
              >
                <Stage3D config={stage3DConfig} />
              </ErrorBoundary>
            )}

            {/* INSTANT SOLUTION BANNER */}
            <div className="bg-[#0f1724] border border-emerald-500/50 rounded-xl p-3.5 sm:p-4 w-full max-w-full overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-base sm:text-xl font-extrabold text-emerald-400 tracking-tight leading-snug break-words">
                    {solution.headline}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed break-words">
                    {solution.subline}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      speaking
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                    }`}
                  >
                    {speaking ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                    <span>{speaking ? 'रोकें' : 'सुनें'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveCurrent()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>सेव</span>
                  </button>
                </div>
              </div>

              {/* 3 High-Contrast Tabular KPI Readouts */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 mt-4 pt-3 border-t border-slate-800">
                {solution.extraMetrics.map((m) => (
                  <div key={m.label} className="min-w-0">
                    <div className="text-[11px] font-medium text-slate-400">{m.label}</div>
                    <div
                      className={`text-sm sm:text-base font-mono tabular-nums font-extrabold mt-0.5 break-words ${
                        m.accent === 'emerald'
                          ? 'text-emerald-400'
                          : m.accent === 'amber'
                            ? 'text-amber-400'
                            : 'text-sky-400'
                      }`}
                    >
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* INDIVIDUAL BROTHER PLOT CARDS (प्रत्येक भाई का पूरा हिसाब) — Right below main Batwara summary card */}
            {activeFolder === 'folderKhet' && khet.action === 'bantwara' && (
              <BatwaraBrotherCards plan={batwaraPlan} marlaStd={marlaStd} />
            )}
          </div>

          {/* RIGHT WORKSPACE: Strictly 1 Active Folder Panel */}
          <div className="lg:col-span-5 min-w-0 w-full max-w-full">
            {activeFolder === 'folderKhet' && (
              <KhetPanel
                khet={khet}
                marlaStd={marlaStd}
                compassRotationDeg={compassRotationDeg}
                onChange={handleKhetChange}
              />
            )}
            {activeFolder === 'folderPlot' && (
              <PlotPanel plot={plot} marlaStd={marlaStd} onChange={handlePlotChange} />
            )}
            {activeFolder === 'folderMakan' && (
              <MakanPanel makan={makan} marlaStd={marlaStd} onChange={handleMakanChange} />
            )}
            {activeFolder === 'folderSatDocs' && (
              <SatDocsPanel
                satMap={satMap}
                marlaStd={marlaStd}
                savedRecords={savedRecords}
                gpsStatus={gpsStatus}
                onJumpLocation={(center, zoom = 16) =>
                  setSatMap((prev) => ({ ...prev, center, zoom }))
                }
                onLocateGps={handleLocateGps}
                onUndoPoint={() =>
                  setSatMap((prev) => ({ ...prev, points: prev.points.slice(0, -1) }))
                }
                onClearPoints={() => setSatMap((prev) => ({ ...prev, points: [] }))}
                onToggleLayer={(mapLayer) => setSatMap((prev) => ({ ...prev, mapLayer }))}
                onSaveCurrent={handleSaveCurrent}
                onSendTo3DBatwara={handleSendTo3DBatwara}
                onSaveCustomRecord={(rec) => {
                  const newRec: SavedRecord = {
                    ...rec,
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    timestamp: new Date().toLocaleString('hi-IN', {
                      day: '2-digit',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit',
                    }),
                  };
                  setSavedRecords((prev) => [newRec, ...prev].slice(0, 40));
                }}
                onDeleteRecord={(id) =>
                  setSavedRecords((prev) => prev.filter((r) => r.id !== id))
                }
              />
            )}
          </div>
        </section>
        )}
      </main>

      {/* CLEAN PATWARI REPORT & WHATSAPP SHARE MODAL */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-[1000] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-md bg-[#0f1724] border border-slate-700 rounded-xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-emerald-400">
                पटवारी नाप रिपोर्ट व WhatsApp शेयर
              </h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <pre className="whitespace-pre-wrap text-xs font-mono leading-relaxed bg-[#070c14] border border-slate-800 rounded-lg p-3.5 text-slate-200 max-h-60 overflow-y-auto">
              {solution.shareReportText}
            </pre>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleCopyReport}
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>कॉपी हो गया</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>रिपोर्ट कॉपी करें</span>
                  </>
                )}
              </button>

              <a
                href={buildWhatsAppUrl(solution.shareReportText)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>WhatsApp पर भेजें</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* iOS Safari Home-Screen Install Instructions Modal */}
      {iosInstallOpen && (
        <div
          className="fixed inset-0 z-[1000] bg-black/75 flex items-center justify-center p-4"
          onClick={() => setIosInstallOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-[#0f1724] border border-slate-700 rounded-xl p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <h3 className="text-sm font-bold text-emerald-400">
                iPhone / iPad पर ऑफ़लाइन ऐप इंस्टॉल करें
              </h3>
              <button
                type="button"
                onClick={() => setIosInstallOpen(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ol className="list-decimal list-inside space-y-2 text-xs text-slate-200 leading-relaxed">
              <li>नीचे Safari बार में <strong>Share (↑)</strong> आइकन पर टैप करें।</li>
              <li>नीचे स्क्रॉल करके <strong>"Add to Home Screen"</strong> चुनें।</li>
              <li>ऊपर दाईं ओर <strong>"Add"</strong> दबाएं — ऐप बिना इंटरनेट के भी चलेगा।</li>
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}
