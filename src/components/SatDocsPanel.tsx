import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Boxes,
  CalendarDays,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Footprints,
  Layers,
  LocateFixed,
  MapPin,
  Printer,
  Ruler,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type {
  BatwaraHandoffPayload,
  BatwaraHandoffShare,
  LatLngPoint,
  MarlaStandard,
  SatMapLayer,
  SatMapState,
  SavedRecord,
} from '../types/bhumi';
import {
  computeAreaBreakdown,
  computeGeodesicPolygon,
  formatPatwariString,
} from '../utils/landMath';
import { getKaramFeet } from '../utils/batwaraMath';
import { INDIA_STATE_LIST, type IndiaStateId } from '../utils/indiaStandards';
import { FardOcrViewer } from './FardOcrViewer';

interface SatDocsPanelProps {
  satMap: SatMapState;
  marlaStd: MarlaStandard;
  savedRecords: SavedRecord[];
  gpsStatus: string | null;
  onJumpLocation: (center: LatLngPoint, zoom?: number) => void;
  onLocateGps: () => void;
  onUndoPoint: () => void;
  onClearPoints: () => void;
  onToggleLayer: (layer: SatMapLayer) => void;
  onSaveCurrent: (killaKhasraNo?: string) => void;
  onSaveCustomRecord?: (rec: Omit<SavedRecord, 'id' | 'timestamp'>) => void;
  onDeleteRecord: (id: string) => void;
  onSendTo3DBatwara?: (payload: BatwaraHandoffPayload) => void;
}

interface PortalEntry {
  state: IndiaStateId;
  name: string;
  url: string;
  aliases: string;
}

const PORTALS: PortalEntry[] = [
  { state: 'haryana_punjab', name: 'हरियाणा जमाबंदी / भू-नक्शा', url: 'https://jamabandi.nic.in/', aliases: 'Haryana Jamabandi Bhu Naksha' },
  { state: 'haryana_punjab', name: 'पंजाब जमाबंदी (PLRS)', url: 'https://jamabandi.punjab.gov.in/', aliases: 'Punjab PLRS land records' },
  { state: 'haryana_punjab', name: 'हिमाचल प्रदेश भू-अभिलेख', url: 'https://himbhulekh.hp.gov.in/', aliases: 'Himachal Bhulekh' },
  { state: 'haryana_punjab', name: 'जम्मू-कश्मीर भूमि अभिलेख', url: 'https://jklandrecords.nic.in/', aliases: 'J&K land records' },
  { state: 'rajasthan_up_uk', name: 'राजस्थान अपना खाता', url: 'https://apnakhata.rajasthan.gov.in/', aliases: 'Rajasthan Apna Khata' },
  { state: 'rajasthan_up_uk', name: 'उत्तर प्रदेश भूलेख', url: 'https://upbhulekh.gov.in/', aliases: 'Uttar Pradesh Bhulekh' },
  { state: 'rajasthan_up_uk', name: 'उत्तराखंड भूलेख', url: 'https://bhulekh.uk.gov.in/', aliases: 'Uttarakhand Bhulekh' },
  { state: 'mp_cg', name: 'मध्य प्रदेश भूलेख', url: 'https://mpbhulekh.gov.in/', aliases: 'Madhya Pradesh Bhulekh' },
  { state: 'mp_cg', name: 'छत्तीसगढ़ भू-अभिलेख', url: 'https://bhuabhilekh.cg.nic.in/', aliases: 'Chhattisgarh Bhu Abhilekh' },
  { state: 'bihar_jharkhand', name: 'बिहार भूमि', url: 'https://biharbhumi.bihar.gov.in/', aliases: 'Bihar Bhumi land records' },
  { state: 'bihar_jharkhand', name: 'झारखंड झारभूमि', url: 'https://jharbhoomi.jharkhand.gov.in/', aliases: 'Jharkhand JharBhoomi' },
  { state: 'west_bengal', name: 'पश्चिम बंगाल बांग्लारभूमि', url: 'https://banglarbhumi.gov.in/', aliases: 'West Bengal Banglarbhumi' },
  { state: 'odisha', name: 'ओडिशा भूलेख', url: 'https://bhulekh.ori.nic.in/', aliases: 'Odisha Bhulekh' },
  { state: 'assam_northeast', name: 'असम भूमि रिकॉर्ड (Dharitree)', url: 'https://revenueassam.nic.in/', aliases: 'Assam Dharitree land records' },
  { state: 'gujarat', name: 'गुजरात AnyRoR', url: 'https://anyror.gujarat.gov.in/', aliases: 'Gujarat AnyRoR' },
  { state: 'maharashtra_goa', name: 'महाराष्ट्र महाभूलेख', url: 'https://bhulekh.mahabhumi.gov.in/', aliases: 'Maharashtra Mahabhulekh' },
  { state: 'maharashtra_goa', name: 'गोवा भूमि रिकॉर्ड', url: 'https://goaonline.gov.in/', aliases: 'Goa land records' },
  { state: 'south_tn_kl', name: 'तमिलनाडु ई-सेवा / भूमि रिकॉर्ड', url: 'https://eservices.tn.gov.in/', aliases: 'Tamil Nadu land records' },
  { state: 'south_tn_kl', name: 'केरल ई-रेखा', url: 'https://erekha.kerala.gov.in/', aliases: 'Kerala e-Rekha' },
  { state: 'south_ap_ts_ka', name: 'आंध्र प्रदेश वेबलैंड', url: 'https://webland.ap.gov.in/', aliases: 'Andhra Pradesh Webland' },
  { state: 'south_ap_ts_ka', name: 'तेलंगाना भू-भारती', url: 'https://bhubharati.telangana.gov.in/', aliases: 'Telangana Bhu Bharati' },
  { state: 'south_ap_ts_ka', name: 'कर्नाटक भूमि अभिलेख', url: 'https://landrecords.karnataka.gov.in/', aliases: 'Karnataka land records' },
];

const CYCLE_KEY = 'bhumi_satdocs_jamabandi_cycles_v1';
const SHARE_KEY = 'bhumi_satdocs_shareholders_v1';
const STATE_KEY = 'bhumi_satdocs_locator_state_v1';
type CycleItem = { id: string; state: string; village: string; year: string; note: string; updatedAt: string };
type ShareItem = { name: string; fraction: string };
const STATE_OPTIONS = INDIA_STATE_LIST.map((s) => ({ id: s.id, label: s.coveredStatesHi }));
const DEFAULT_STATE: IndiaStateId = 'haryana_punjab';
const DEFAULT_SHARES: ShareItem[] = [
  { name: 'खातेदार 1', fraction: '1/4' },
  { name: 'खातेदार 2', fraction: '3/16' },
];

const MURABBA_COLS = 5;
const KILLA_KARAM_W = 40;
const KILLA_KARAM_H = 36;
const MURABBA_WIDTH_KARAM = MURABBA_COLS * KILLA_KARAM_W;
const MURABBA_HEIGHT_KARAM = MURABBA_COLS * KILLA_KARAM_H;

function readJson<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
function buildParchiShareText(rec: SavedRecord): string {
  return ['📜 भूमि-AI पटवारी नाप पर्ची', rec.killaKhasraNo ? `खसरा / किल्ला: ${rec.killaKhasraNo}` : '', `विषय: ${rec.title}`, `परिणाम: ${rec.headline}`, rec.reportText ?? '', `दिनांक: ${rec.timestamp}`].filter(Boolean).join('\n');
}
function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href; link.download = name; link.click();
  URL.revokeObjectURL(href);
}
function boustrophedonKilla(row: number, col: number): number {
  const pos = row % 2 === 0 ? col : MURABBA_COLS - 1 - col;
  return row * MURABBA_COLS + pos + 1;
}
function killaCell(n: number): { row: number; col: number } {
  const row = Math.floor((n - 1) / MURABBA_COLS);
  const pos = (n - 1) % MURABBA_COLS;
  const col = row % 2 === 0 ? pos : MURABBA_COLS - 1 - pos;
  return { row, col };
}
function killaAt(row: number, col: number): number | null {
  if (row < 0 || row >= MURABBA_COLS || col < 0 || col >= MURABBA_COLS) return null;
  return boustrophedonKilla(row, col);
}
function parseShareFraction(fraction: string): { numerator: number; denominator: number; percent: number } | null {
  const [n, d] = fraction.split('/').map(Number);
  if (!Number.isFinite(n) || !Number.isFinite(d) || n <= 0 || d <= 0) return null;
  return { numerator: n, denominator: d, percent: (n / d) * 100 };
}

export function SatDocsPanel({
  satMap, marlaStd, savedRecords, gpsStatus, onJumpLocation, onLocateGps,
  onUndoPoint, onClearPoints, onToggleLayer, onSaveCurrent, onSaveCustomRecord, onDeleteRecord,
  onSendTo3DBatwara,
}: SatDocsPanelProps) {
  const [khasraDraft, setKhasraDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedState, setSelectedState] = useState<IndiaStateId>(() => {
    const stored = readJson<IndiaStateId>(STATE_KEY, DEFAULT_STATE);
    return STATE_OPTIONS.some((s) => s.id === stored) ? stored : DEFAULT_STATE;
  });
  const [selectedKilla, setSelectedKilla] = useState(13);
  const [stoneLocked, setStoneLocked] = useState(false);
  const [stoneStatus, setStoneStatus] = useState('');
  const [offsetKaram, setOffsetKaram] = useState('0');
  const [cycles, setCycles] = useState<CycleItem[]>(() => readJson<CycleItem[]>(CYCLE_KEY, []));
  const [cycleVillage, setCycleVillage] = useState('');
  const [cycleYear, setCycleYear] = useState('2026-27');
  const [cycleNote, setCycleNote] = useState('');
  const [shareholders, setShareholders] = useState<ShareItem[]>(() => {
    const stored = readJson<ShareItem[]>(SHARE_KEY, DEFAULT_SHARES);
    const valid = Array.isArray(stored) && stored.length > 0
      && stored.every((s) => typeof s?.name === 'string' && typeof s?.fraction === 'string');
    return valid ? stored : DEFAULT_SHARES;
  });
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
  const scannerRef = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const geo = computeGeodesicPolygon(satMap.points);
  const breakdown = computeAreaBreakdown(geo.sqFt, marlaStd);
  const karamFt = getKaramFeet(marlaStd);
  const stateLabel = STATE_OPTIONS.find((s) => s.id === selectedState)?.label ?? 'भारत';
  const portals = useMemo(
    () => PORTALS.filter((p) => p.state === selectedState || (selectedState === 'haryana_hsvp' && p.state === 'haryana_punjab')),
    [selectedState],
  );
  const googleOfficialSearch = `https://www.google.com/search?q=${encodeURIComponent(`${stateLabel} land records site:gov.in OR site:nic.in`)}`;
  const regionKind = selectedState === 'haryana_punjab' || selectedState === 'haryana_hsvp'
    ? 'north' : selectedState === 'rajasthan_up_uk' ? 'rajasthan'
      : ['mp_cg', 'bihar_jharkhand'].includes(selectedState) ? 'khasra'
        : ['maharashtra_goa', 'gujarat', 'south_tn_kl', 'south_ap_ts_ka'].includes(selectedState) ? 'survey' : 'khasra';
  const gridTitle = regionKind === 'north' ? '5×5 बोउस्ट्रोफेडॉन · 25 किल्ला मुरब्बा' : regionKind === 'rajasthan' ? '25-बिघा मुरब्बा · राजस्थान' : regionKind === 'survey' ? 'स्टेट-वाइज सर्वे ग्रिड' : 'गाटा / खसरा ग्रिड';
  const gridDims = regionKind === 'north' ? '40×36 करम · 220×198 ft' : regionKind === 'rajasthan' ? 'नाममात्र 165×165 ft · स्थानीय माप सत्यापित करें' : 'खसरा / सर्वे आकार स्थानीय रिकॉर्ड के अनुसार';

  const cell = killaCell(selectedKilla);
  const northKilla = killaAt(cell.row - 1, cell.col);
  const southKilla = killaAt(cell.row + 1, cell.col);
  const eastKilla = killaAt(cell.row, cell.col + 1);
  const westKilla = killaAt(cell.row, cell.col - 1);

  // Centre of the selected killa measured from the NW burji in karam.
  const xKaram = (cell.col + 0.5) * KILLA_KARAM_W;
  const yKaram = (cell.row + 0.5) * KILLA_KARAM_H;
  const dxKaram = Math.min(xKaram, MURABBA_WIDTH_KARAM - xKaram);
  const dyKaram = Math.min(yKaram, MURABBA_HEIGHT_KARAM - yKaram);
  const straightKaram = Math.hypot(dxKaram, dyKaram);
  const burjiDir = `${yKaram < MURABBA_HEIGHT_KARAM / 2 ? 'उत्तर' : 'दक्षिण'}-${xKaram < MURABBA_WIDTH_KARAM / 2 ? 'पश्चिम' : 'पूर्व'}`;

  const plotDims = useMemo(() => {
    if (satMap.points.length < 2) return null;
    const lats = satMap.points.map((p) => p.lat);
    const lngs = satMap.points.map((p) => p.lng);
    const meanLat = lats.reduce((a, b) => a + b, 0) / lats.length;
    const mPerDegLng = 111_320 * Math.cos((meanLat * Math.PI) / 180) || 1;
    return {
      lengthFt: (Math.max(...lngs) - Math.min(...lngs)) * mPerDegLng * 3.28084,
      widthFt: (Math.max(...lats) - Math.min(...lats)) * 111_320 * 3.28084,
    };
  }, [satMap.points]);

  const saveCycles = (next: CycleItem[]) => { setCycles(next); try { localStorage.setItem(CYCLE_KEY, JSON.stringify(next)); } catch { /* storage may be unavailable */ } };
  const saveShareholders = (next: ShareItem[]) => { setShareholders(next); try { localStorage.setItem(SHARE_KEY, JSON.stringify(next)); } catch { /* storage may be unavailable */ } };
  const changeState = (id: string) => {
    if (!STATE_OPTIONS.some((s) => s.id === id)) return;
    setSelectedState(id as IndiaStateId);
    try { localStorage.setItem(STATE_KEY, JSON.stringify(id)); } catch { /* storage may be unavailable */ }
  };
  const lockStone = () => {
    if (!navigator.geolocation) { setStoneStatus('इस डिवाइस में GPS उपलब्ध नहीं है।'); return; }
    setStoneLocked(true); setStoneStatus('GPS सटीकता प्राप्त हो रही है…');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        onJumpLocation(point, 19);
        setStoneStatus(
          `पत्थर लॉक · ±${Math.round(position.coords.accuracy)} m · ${point.lat.toFixed(6)}, ${point.lng.toFixed(6)} · निकटतम ${burjiDir} बुर्जी से ${straightKaram.toFixed(1)} करम (${(straightKaram * karamFt).toFixed(1)} ft)`,
        );
      },
      () => setStoneStatus('GPS नहीं मिला। अनुमति/लोकेशन चालू करें; ऑफ़लाइन मैनुअल ग्रिड उपलब्ध है।'),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 10000 },
    );
  };
  const addCycle = () => {
    if (!cycleVillage.trim()) return;
    saveCycles([{ id: `${Date.now()}`, state: stateLabel, village: cycleVillage.trim(), year: cycleYear.trim() || '2026-27', note: cycleNote.trim(), updatedAt: new Date().toISOString() }, ...cycles]);
    setCycleVillage(''); setCycleNote('');
  };
  const vaultImport = (file?: File) => {
    if (!file) return;
    void file.text().then((text) => {
      const parsed: unknown = JSON.parse(text);
      if (Array.isArray(parsed)) {
        if (!parsed.every((item) => item && typeof item.id === 'string' && typeof item.year === 'string')) throw new Error('Invalid backup');
        saveCycles(parsed as CycleItem[]);
        return;
      }
      if (parsed && typeof parsed === 'object') {
        const vault = parsed as { cycles?: unknown; shareholders?: unknown };
        if (Array.isArray(vault.cycles)) {
          if (!vault.cycles.every((item) => item && typeof item === 'object' && typeof (item as CycleItem).id === 'string')) throw new Error('Invalid cycles');
          saveCycles(vault.cycles as CycleItem[]);
        }
        if (Array.isArray(vault.shareholders)) {
          const list = (vault.shareholders as Array<Partial<ShareItem>>)
            .filter((s) => typeof s?.name === 'string' && typeof s?.fraction === 'string')
            .map((s) => ({ name: s.name as string, fraction: s.fraction as string }));
          if (list.length > 0) saveShareholders(list);
        }
        return;
      }
      throw new Error('Invalid backup');
    }).catch(() => window.alert('बैकअप JSON पढ़ा नहीं जा सका। सही Bhumi-AI वॉल्ट JSON चुनें।'));
  };
  const handoffShares = (): BatwaraHandoffShare[] => {
    const list = shareholders.flatMap((s, i) => {
      const parsed = parseShareFraction(s.fraction);
      if (!parsed) return [];
      return [{ name: s.name.trim() || `हिस्सेदार ${i + 1}`, ...parsed }];
    });
    return list.length > 0 ? list : [{ name: 'हिस्सेदार 1', numerator: 1, denominator: 1, percent: 100 }];
  };
  const sendPlotTo3D = () => {
    if (!onSendTo3DBatwara || breakdown.sqFt <= 0) return;
    onSendTo3DBatwara({
      source: 'GeoStack Satellite',
      areaSqFt: breakdown.sqFt,
      lengthFt: plotDims?.lengthFt,
      widthFt: plotDims?.widthFt,
      shares: handoffShares(),
      killaKhasraNo: `किल्ला ${selectedKilla}`,
      note: `${satMap.points.length} कोने · ${formatPatwariString(breakdown)}`,
      points: satMap.points,
    });
  };
  const exportBatwara = () => {
    const shares = handoffShares().map((s) => ({
      name: s.name,
      fraction: `${s.numerator}/${s.denominator}`,
      percent: Number(s.percent.toFixed(4)),
    }));
    downloadJson('bhumi-3d-batwara-handoff.json', {
      format: 'bhumi-batwara-handoff-v2',
      source: 'SatDocs GeoStack',
      state: stateLabel,
      selectedKilla,
      measuredAreaSqFt: geo.sqFt,
      measuredPatwari: formatPatwariString(breakdown),
      sideLengthsFt: geo.edgeLengthsFt,
      sideLengthsKaram: geo.edgeLengthsFt.map((ft) => Number((ft / karamFt).toFixed(2))),
      plotPoints: satMap.points,
      shareholders: shares,
      createdAt: new Date().toISOString(),
    });
  };
  const shareTotal = shareholders.reduce((sum, s) => sum + (parseShareFraction(s.fraction)?.percent ?? 0) / 100, 0);
  const vaultLastUpdated = cycles.reduce((latest, item) => (item.updatedAt > latest ? item.updatedAt : latest), '');

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden min-w-0">
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-800">
          <div className="flex items-center gap-1.5"><FileText className="w-4 h-4 text-emerald-400" /><h3 className="text-xs sm:text-sm font-bold text-slate-100">पर्ची व रिकॉर्ड (ऑफ़लाइन सेव: {savedRecords.length})</h3></div>
          <span className="text-[10px] font-mono text-emerald-400">🟢 लोकल स्टोरेज सुरक्षित</span>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 mb-3">
          <input value={khasraDraft} onChange={(e) => setKhasraDraft(e.target.value)} placeholder="खसरा / किल्ला नंबर या नाम" className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-xs text-slate-100" />
          <button type="button" onClick={() => { onSaveCurrent(khasraDraft.trim() || undefined); setKhasraDraft(''); }} className="px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-extrabold">+ वर्तमान नाप सेव करें</button>
        </div>
        {savedRecords.length === 0 ? <p className="text-xs text-slate-400 py-2">अभी कोई नाप पर्ची सेव नहीं है। माप सेव करके ऑफ़लाइन रिकॉर्ड रखें।</p> : <div className="space-y-2 max-h-72 overflow-y-auto">
          {savedRecords.map((rec) => <div key={rec.id} className="p-2.5 rounded-lg bg-[#070c14] border border-slate-800">
            <div className="flex justify-between gap-2"><div className="min-w-0"><div className="text-xs font-bold text-emerald-300 break-words">{rec.killaKhasraNo ? `${rec.killaKhasraNo} · ` : ''}{rec.headline}</div><div className="text-[11px] text-slate-400">{rec.title} · {rec.timestamp}</div></div><button type="button" onClick={() => onDeleteRecord(rec.id)} aria-label="हटाएं" className="text-slate-500 hover:text-red-400"><Trash2 className="w-4 h-4" /></button></div>
            <div className="flex flex-wrap gap-2 mt-2"><button type="button" onClick={() => window.print()} className="text-[11px] text-sky-300"><Printer className="inline w-3 h-3 mr-1" />प्रिंट</button><a href={`https://wa.me/?text=${encodeURIComponent(buildParchiShareText(rec))}`} target="_blank" rel="noopener noreferrer" className="text-[11px] text-emerald-300"><Share2 className="inline w-3 h-3 mr-1" />WhatsApp</a><button type="button" onClick={async () => { try { await navigator.clipboard.writeText(buildParchiShareText(rec)); setCopiedId(rec.id); } catch { /* clipboard unavailable */ } }} className="text-[11px] text-slate-200">{copiedId === rec.id ? <><Check className="inline w-3 h-3" /> कॉपी हुआ</> : <><Copy className="inline w-3 h-3" /> कॉपी</>}</button></div>
          </div>)}
        </div>}
      </div>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2 border-b border-slate-800 pb-2"><h2 className="text-sm font-bold text-sky-400">सैटेलाइट मैप कंट्रोल व नाप</h2><div className="flex gap-1 p-1 bg-[#070c14] rounded-md">{([{ id: 'google_hybrid', label: 'Google HD' }, { id: 'esri_hd', label: 'Esri HD' }, { id: 'street', label: 'OSM सड़क' }] as Array<{ id: SatMapLayer; label: string }>).map((opt) => <button key={opt.id} type="button" onClick={() => onToggleLayer(opt.id)} className={`px-2 py-1 rounded text-[11px] font-bold ${satMap.mapLayer === opt.id ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'}`}>{opt.label}</button>)}</div></div>
        <div className="grid grid-cols-3 gap-2"><button type="button" onClick={onLocateGps} className="flex justify-center gap-1 px-2 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"><LocateFixed className="w-4 h-4" />GPS लोकेशन</button><button type="button" onClick={onUndoPoint} disabled={!satMap.points.length} className="flex justify-center gap-1 px-2 py-2 rounded-lg bg-slate-800 text-xs disabled:opacity-40"><Undo2 className="w-4 h-4" />पीछे</button><button type="button" onClick={onClearPoints} disabled={!satMap.points.length} className="flex justify-center gap-1 px-2 py-2 rounded-lg bg-red-950 text-red-100 text-xs disabled:opacity-40"><Trash2 className="w-4 h-4" />साफ़ करें</button></div>
        {gpsStatus && <p className="text-xs text-sky-300">{gpsStatus}</p>}
        <div className="flex flex-wrap gap-1.5">{[{ name: 'रोहतक', lat: 28.8955, lng: 76.6066 }, { name: 'हिसार', lat: 29.1492, lng: 75.7217 }, { name: 'करनाल', lat: 29.6857, lng: 76.9905 }, { name: 'जींद', lat: 29.3159, lng: 76.3149 }, { name: 'पानीपत', lat: 29.3909, lng: 76.9635 }, { name: 'सोनीपत', lat: 28.9931, lng: 77.0151 }, { name: 'गुरुग्राम', lat: 28.4595, lng: 77.0266 }, { name: 'अंबाला', lat: 30.3782, lng: 76.7767 }].map((d) => <button key={d.name} type="button" onClick={() => onJumpLocation({ lat: d.lat, lng: d.lng }, 16)} className="px-2.5 py-1 rounded bg-[#070c14] border border-slate-700 text-xs">{d.name}</button>)}</div>
        <table className="w-full text-xs border-t border-slate-800"><tbody><tr><td className="py-1.5 text-slate-400">चिन्हित कोने</td><td className="text-right">{satMap.points.length}</td></tr><tr><td className="py-1.5 text-slate-400">कुल क्षेत्र (KMS)</td><td className="text-right text-emerald-300">{satMap.points.length >= 3 ? formatPatwariString(breakdown) : '3 कोने चुनें'}</td></tr><tr><td className="py-1.5 text-slate-400">एकड़ · वर्ग गज़</td><td className="text-right">{breakdown.acres.toFixed(4)} · {breakdown.sqGaj.toFixed(1)}</td></tr><tr><td className="py-1.5 text-slate-400">परिमाप</td><td className="text-right">{geo.perimeterFt.toFixed(1)} ft · {(geo.perimeterFt / karamFt).toFixed(1)} करम</td></tr></tbody></table>
        {geo.edgeLengthsFt.length > 0 && (
          <div className="rounded-lg bg-[#070c14] border border-slate-800 p-2">
            <div className="flex items-center gap-1 text-[11px] font-bold text-sky-300 mb-1"><Ruler className="w-3.5 h-3.5" />भुजा नाप (करम & फुट)</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {geo.edgeLengthsFt.slice(0, 12).map((ft, i) => (
                <div key={`edge-${i}`} className="rounded bg-[#0f1724] px-2 py-1 text-[10px] font-mono text-slate-200">
                  भुजा {i + 1}: {ft.toFixed(1)} ft · {(ft / karamFt).toFixed(2)} करम
                </div>
              ))}
            </div>
          </div>
        )}
        <div className="rounded-lg border border-emerald-700/60 bg-emerald-950/25 p-2 text-[11px] text-emerald-200 flex items-start gap-1.5">
          <Footprints className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>पैदल मेड़ नाप: ऊपर नक्शे में <strong>“पैदल मेड़ नाप (Live GPS)”</strong> दबाकर मेड़ पर चलें — हर 2.5 मीटर पर कोना जुड़ता है और रकबा तुरंत KMS · एकड़ · वर्ग गज़ में दिखता है।</span>
        </div>
        <button type="button" onClick={sendPlotTo3D} disabled={!onSendTo3DBatwara || breakdown.sqFt <= 0} className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-500 px-3 py-2.5 text-xs font-extrabold text-white disabled:opacity-40"><Boxes className="w-4 h-4" />📤 यह प्लॉट 3D बंटवारे में भेजें ({satMap.points.length} कोने)</button>
      </section>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2"><div><h3 className="text-sm font-bold text-violet-300">GeoStack · 3D स्टोन लाइन (मुरब्बा पत्थर / बुर्जी)</h3><div className="text-[11px] text-slate-400">{gridTitle} · {gridDims}</div></div><select aria-label="लोकेटर राज्य चुनें" value={selectedState} onChange={(e) => changeState(e.target.value)} className="max-w-full rounded bg-[#070c14] border border-slate-700 px-2 py-1 text-xs text-white">{STATE_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
        <div className="overflow-hidden rounded-xl border border-slate-700 bg-[#07111c] p-2" style={{ perspective: '900px' }}><svg viewBox="0 0 320 250" role="img" aria-label={`${stateLabel} cadastral grid`} className="block w-full max-h-[280px]" style={{ transform: 'rotateX(8deg) rotateZ(-2deg)', transformOrigin: 'center', backfaceVisibility: 'hidden' }}>
          <defs><linearGradient id="geo-field" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#123d39" /><stop offset="1" stopColor="#0d2935" /></linearGradient></defs><rect x="28" y="18" width="264" height="210" rx="8" fill="url(#geo-field)" stroke="#34d399" strokeWidth="2" />
          {Array.from({ length: 25 }, (_, i) => { const row = Math.floor(i / 5); const order = row % 2 === 0 ? i % 5 : 4 - (i % 5); const n = row * 5 + order + 1; const x = 28 + order * 52.8; const y = 18 + row * 42; const chosen = n === selectedKilla; return <g key={n} onClick={() => setSelectedKilla(n)} className="cursor-pointer"><rect x={x} y={y} width="52.8" height="42" fill={chosen ? '#f59e0b55' : 'transparent'} stroke="#5eead466" strokeWidth="1" /><text x={x + 26.4} y={y + 23} textAnchor="middle" fill={chosen ? '#fde68a' : '#cbd5e1'} fontSize="10">{n}</text></g>; })}
          <line x1={28 + (cell.col + 0.5) * 52.8} y1={18 + (cell.row + 0.5) * 42} x2={xKaram < MURABBA_WIDTH_KARAM / 2 ? 28 : 292} y2={yKaram < MURABBA_HEIGHT_KARAM / 2 ? 18 : 228} stroke="#fb7185" strokeWidth="1.4" strokeDasharray="4 3" />
          {[[28, 18, 'NW'], [292, 18, 'NE'], [292, 228, 'SE'], [28, 228, 'SW']].map(([cx, cy, label]) => <g key={String(label)}><circle cx={Number(cx)} cy={Number(cy)} r="4.5" fill="#fb7185" stroke="#fff" strokeWidth="1" /><text x={Number(cx) + (Number(cx) < 160 ? 7 : -7)} y={Number(cy) + (Number(cy) < 120 ? -6 : 13)} textAnchor={Number(cx) < 160 ? 'start' : 'end'} fill="#fda4af" fontSize="7">बुर्जी {label}</text></g>)}
          <text x="160" y="11" fill="#e2e8f0" textAnchor="middle" fontSize="9">उत्तर ↑</text><text x="160" y="244" fill="#94a3b8" textAnchor="middle" fontSize="8">किल्ला लाइन · लाल बुर्जी/कोने के पत्थर · निशानदेही दूरी</text>
        </svg></div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
          <div className="rounded bg-[#070c14] p-2"><span className="text-slate-500">उत्तर पड़ोसी</span><div className="text-slate-100">{northKilla ? `किल्ला ${northKilla}` : 'मुरब्बा सीमा'}</div></div>
          <div className="rounded bg-[#070c14] p-2"><span className="text-slate-500">दक्षिण पड़ोसी</span><div className="text-slate-100">{southKilla ? `किल्ला ${southKilla}` : 'मुरब्बा सीमा'}</div></div>
          <div className="rounded bg-[#070c14] p-2"><span className="text-slate-500">पूर्व पड़ोसी</span><div className="text-slate-100">{eastKilla ? `किल्ला ${eastKilla}` : 'मुरब्बा सीमा'}</div></div>
          <div className="rounded bg-[#070c14] p-2"><span className="text-slate-500">पश्चिम पड़ोसी</span><div className="text-slate-100">{westKilla ? `किल्ला ${westKilla}` : 'मुरब्बा सीमा'}</div></div>
        </div>
        <div className="rounded-lg bg-[#070c14] border border-rose-800/60 p-2.5 text-[11px] text-rose-100">
          <div className="font-bold text-rose-300">निकटतम बुर्जी से निशानदेही ऑफसेट · किल्ला #{selectedKilla} ({burjiDir} बुर्जी)</div>
          <div className="mt-1 grid grid-cols-1 sm:grid-cols-3 gap-1.5 font-mono">
            <span>पूर्व-पश्चिम: {dxKaram.toFixed(1)} करम · {(dxKaram * karamFt).toFixed(1)} ft</span>
            <span>उत्तर-दक्षिण: {dyKaram.toFixed(1)} करम · {(dyKaram * karamFt).toFixed(1)} ft</span>
            <span className="text-amber-300">सीधी दूरी: {straightKaram.toFixed(2)} करम · {(straightKaram * karamFt).toFixed(1)} ft</span>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-2"><label className="text-[11px] text-slate-300">पत्थर से निशानदेही नाप<input value={offsetKaram} onChange={(e) => setOffsetKaram(e.target.value)} inputMode="decimal" className="mt-1 block w-28 rounded bg-[#070c14] border border-slate-700 px-2 py-1 text-white" /></label><div className="text-[11px] text-slate-400">{(Number(offsetKaram || 0) * karamFt).toFixed(2)} ft ({karamFt} ft/करम)</div><button type="button" onClick={() => { setStoneLocked((v) => !v); if (!stoneLocked) lockStone(); }} className="ml-auto flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-2 text-xs font-bold text-slate-950"><MapPin className="w-3.5 h-3.5" />{stoneLocked ? 'पत्थर अनलॉक' : '📍 पत्थर लॉक करें (Offline GPS Stone Finder)'}</button></div>
        {stoneStatus && <div className="text-[11px] text-sky-300">{stoneStatus}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button type="button" onClick={sendPlotTo3D} disabled={!onSendTo3DBatwara || breakdown.sqFt <= 0} className="flex items-center justify-center gap-2 rounded-lg bg-violet-500 px-3 py-2 text-xs font-extrabold text-white disabled:opacity-40"><ArrowRight className="w-4 h-4" />प्लॉट 3D बंटवारे में भेजें</button>
          <button type="button" onClick={exportBatwara} className="flex items-center justify-center gap-2 rounded-lg bg-slate-700 px-3 py-2 text-xs font-extrabold text-white"><Download className="w-4 h-4" />GeoStack handoff JSON</button>
        </div>
        <p className="text-[10px] text-slate-500">यह ग्रिड दिशा-सूचक/योजना सहायक है, आधिकारिक कैडस्ट्रल नक्शा या कानूनी निशानदेही नहीं। वास्तविक सीमाएं राजस्व अभिलेख/अधिकृत सर्वेयर से मिलाएं।</p>
      </section>

      <div ref={scannerRef}><FardOcrViewer marlaStd={marlaStd} onSaveRecord={onSaveCustomRecord} onSendAllToBatwara={onSendTo3DBatwara} /></div>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2"><h3 className="text-xs font-bold text-amber-400">सरकारी फर्द / जमाबंदी व भू-नक्शा पोर्टल</h3><span className="flex items-center gap-1 text-[10px] font-bold text-emerald-300"><ShieldCheck className="w-3.5 h-3.5" />Zero-Dead-Link · .gov.in</span></div>
        <p className="text-[11px] text-slate-400">राज्य के आधिकारिक पोर्टल; हर लिंक के साथ बैकअप सरकारी खोज उपलब्ध है। सरकारी URL समय के साथ बदल सकते हैं।</p>
        <div className="divide-y divide-slate-800">
          {portals.map((portal) => (
            <div key={`${portal.state}-${portal.url}`} className="flex items-center justify-between gap-3 py-2.5 group">
              <a href={portal.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-slate-100 group-hover:text-emerald-300">{portal.name}</span>
                <span className="text-[11px] text-slate-400">{new URL(portal.url).hostname}</span>
              </a>
              <a href={`https://www.google.com/search?q=${encodeURIComponent(`${portal.aliases} official land records`)}`} target="_blank" rel="noopener noreferrer" aria-label={`${portal.name} बैकअप खोज`} className="shrink-0 rounded border border-slate-700 px-1.5 py-1 text-[10px] font-bold text-slate-300 hover:border-emerald-400 hover:text-emerald-300">🔎 बैकअप</a>
              <ExternalLink className="w-4 h-4 text-slate-500 shrink-0" />
            </div>
          ))}
        </div>
        <a href={googleOfficialSearch} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (offline || !navigator.onLine) { e.preventDefault(); scannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }} className="flex justify-center items-center gap-2 rounded-lg bg-amber-500 px-3 py-2.5 text-center text-xs font-extrabold text-slate-950">🔍 लाइव नया सरकारी पोर्टल खोजें (.gov.in) <Search className="w-4 h-4" /></a>
        {(offline || typeof navigator !== 'undefined' && !navigator.onLine) && <button type="button" onClick={() => scannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="w-full rounded-lg border border-sky-700 bg-sky-950/60 p-2 text-xs text-sky-200">ऑफ़लाइन हैं — ऑफ़लाइन Fard Scanner पर जाएं</button>}
      </section>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2"><div className="flex items-center gap-2"><CalendarDays className="w-4 h-4 text-sky-400" /><h3 className="text-sm font-bold text-sky-300">5-Year Jamabandi Record Vault · 5-साला रिकॉर्ड तिजोरी</h3></div><span className="text-[10px] font-mono text-slate-400">{cycles.length} रिकॉर्ड{vaultLastUpdated ? ` · अंतिम ${new Date(vaultLastUpdated).toLocaleDateString('hi-IN')}` : ''}</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2"><input value={cycleVillage} onChange={(e) => setCycleVillage(e.target.value)} placeholder="गांव / तहसील" className="rounded bg-[#070c14] border border-slate-700 px-2 py-2 text-xs text-white" /><input value={cycleYear} onChange={(e) => setCycleYear(e.target.value)} placeholder="2026-27" className="rounded bg-[#070c14] border border-slate-700 px-2 py-2 text-xs text-white" /><input value={cycleNote} onChange={(e) => setCycleNote(e.target.value)} placeholder="खेवट / नोट (वैकल्पिक)" className="rounded bg-[#070c14] border border-slate-700 px-2 py-2 text-xs text-white" /></div>
        <button type="button" onClick={addCycle} className="rounded bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950">+ चक्र रिकॉर्ड सेव करें</button>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => downloadJson('bhumi-jamabandi-vault.json', { format: 'bhumi-jamabandi-vault-v2', version: 2, exportedAt: new Date().toISOString(), state: stateLabel, cycles, shareholders, measuredAreaSqFt: geo.sqFt, measuredPatwari: formatPatwariString(breakdown), plotPoints: satMap.points })} className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1.5 text-xs"><Download className="w-3.5 h-3.5" />पूरा वॉल्ट JSON निर्यात</button>
          <button type="button" onClick={() => importRef.current?.click()} className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1.5 text-xs"><Upload className="w-3.5 h-3.5" />JSON आयात</button>
          <input ref={importRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { vaultImport(e.target.files?.[0]); e.currentTarget.value = ''; }} />
        </div>
        {cycles.length === 0 ? <p className="text-xs text-slate-400">अभी वॉल्ट खाली है — गांव, वर्ष और नोट जोड़कर 5-साला जमाबंदी रिकॉर्ड सुरक्षित रखें।</p> : cycles.map((item) => <div key={item.id} className="flex items-start justify-between gap-2 rounded bg-[#070c14] p-2 text-xs"><div><strong className="text-slate-100">{item.village}</strong><span className="text-sky-300"> · {item.year}</span><div className="text-[10px] text-slate-400">{item.state}{item.note ? ` · ${item.note}` : ''} · अपडेट {new Date(item.updatedAt).toLocaleDateString('hi-IN')}</div></div><button type="button" onClick={() => saveCycles(cycles.filter((cycle) => cycle.id !== item.id))} aria-label="चक्र हटाएं" className="text-red-300"><X className="w-4 h-4" /></button></div>)}
      </section>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex justify-between items-center gap-2"><h3 className="text-sm font-bold text-amber-300">खातेदार व हिस्सा · 3D Batwara शेयर</h3><span className="text-[11px] text-slate-400">योग: {(shareTotal * 100).toFixed(2)}%</span></div>
        {shareholders.map((share, index) => <div key={index} className="grid grid-cols-[1fr_92px_auto] gap-2"><input aria-label="खातेदार नाम" value={share.name} onChange={(e) => saveShareholders(shareholders.map((x, i) => i === index ? { ...x, name: e.target.value } : x))} className="min-w-0 rounded bg-[#070c14] border border-slate-700 px-2 py-1.5 text-xs text-white" /><input aria-label="हिस्सा fraction" value={share.fraction} onChange={(e) => saveShareholders(shareholders.map((x, i) => i === index ? { ...x, fraction: e.target.value } : x))} placeholder="1/4" className="rounded bg-[#070c14] border border-slate-700 px-2 py-1.5 text-xs text-white" /><button type="button" onClick={() => saveShareholders(shareholders.filter((_, i) => i !== index))} aria-label="खातेदार हटाएं" className="text-red-300"><Trash2 className="w-4 h-4" /></button></div>)}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => saveShareholders([...shareholders, { name: `खातेदार ${shareholders.length + 1}`, fraction: '1/4' }])} className="rounded bg-slate-800 px-2.5 py-1.5 text-xs">+ खातेदार जोड़ें</button>
          <button type="button" onClick={sendPlotTo3D} disabled={!onSendTo3DBatwara || breakdown.sqFt <= 0} className="rounded bg-emerald-500 px-2.5 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40">सभी हिस्से 3D बंटवारे में भेजें</button>
          <button type="button" onClick={exportBatwara} className="rounded bg-slate-800 px-2.5 py-1.5 text-xs">JSON डाउनलोड</button>
        </div>
        <p className="text-[10px] text-slate-500">क्षेत्रफल मौजूदा माप और चुने हुए भिन्न से निकाला जाता है; 3D बंटवारे में भेजने पर Khet प्लानर में हिस्से और भुजा नाप स्वतः भर जाते हैं।</p>
      </section>
    </div>
  );
}
