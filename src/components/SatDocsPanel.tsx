import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Layers,
  LocateFixed,
  MapPin,
  Printer,
  Search,
  Share2,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type {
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
}

const PORTALS: Array<{ state: string; name: string; url: string; aliases: string }> = [
  { state: 'haryana_punjab', name: 'हरियाणा जमाबंदी / भू-नक्शा', url: 'https://jamabandi.nic.in/', aliases: 'Haryana Jamabandi Bhu Naksha' },
  { state: 'haryana_punjab', name: 'पंजाब जमाबंदी (PLRS)', url: 'https://jamabandi.punjab.gov.in/', aliases: 'Punjab PLRS land records' },
  { state: 'rajasthan_up_uk', name: 'राजस्थान अपना खाता', url: 'https://apnakhata.rajasthan.gov.in/', aliases: 'Rajasthan Apna Khata' },
  { state: 'rajasthan_up_uk', name: 'उत्तर प्रदेश भूलेख', url: 'https://upbhulekh.gov.in/', aliases: 'Uttar Pradesh Bhulekh' },
  { state: 'mp_cg', name: 'मध्य प्रदेश भूलेख', url: 'https://mpbhulekh.gov.in/', aliases: 'Madhya Pradesh Bhulekh' },
  { state: 'bihar_jharkhand', name: 'बिहार भूमि', url: 'https://biharbhumi.bihar.gov.in/', aliases: 'Bihar Bhumi land records' },
  { state: 'maharashtra_goa', name: 'महाराष्ट्र महाभूलेख', url: 'https://bhulekh.mahabhumi.gov.in/', aliases: 'Maharashtra Mahabhulekh' },
  { state: 'gujarat', name: 'गुजरात AnyRoR', url: 'https://anyror.gujarat.gov.in/', aliases: 'Gujarat AnyRoR' },
  { state: 'south_tn_kl', name: 'तमिलनाडु ई-सेवा / भूमि रिकॉर्ड', url: 'https://eservices.tn.gov.in/', aliases: 'Tamil Nadu land records' },
  { state: 'south_ap_ts_ka', name: 'तेलंगाना भूमि रिकॉर्ड', url: 'https://bhubharati.telangana.gov.in/', aliases: 'Telangana land records' },
  { state: 'odisha', name: 'ओडिशा भूलेख', url: 'https://bhulekh.ori.nic.in/', aliases: 'Odisha Bhulekh' },
  { state: 'assam_northeast', name: 'असम भूमि रिकॉर्ड (Dharitree)', url: 'https://revenueassam.nic.in/', aliases: 'Assam Dharitree land records' },
  { state: 'west_bengal', name: 'पश्चिम बंगाल भूमि रिकॉर्ड', url: 'https://banglarbhumi.gov.in/', aliases: 'West Bengal Banglarbhumi' },
];

const CYCLE_KEY = 'bhumi_satdocs_jamabandi_cycles_v1';
const STATE_KEY = 'bhumi_satdocs_locator_state_v1';
type CycleItem = { id: string; state: string; village: string; year: string; note: string; updatedAt: string };
const STATE_OPTIONS = INDIA_STATE_LIST.map((s) => ({ id: s.id, label: s.coveredStatesHi }));
const DEFAULT_STATE: IndiaStateId = 'haryana_punjab';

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

export function SatDocsPanel({
  satMap, marlaStd, savedRecords, gpsStatus, onJumpLocation, onLocateGps,
  onUndoPoint, onClearPoints, onToggleLayer, onSaveCurrent, onSaveCustomRecord, onDeleteRecord,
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
  const [shareholders, setShareholders] = useState([{ name: 'खातेदार 1', fraction: '1/4' }, { name: 'खातेदार 2', fraction: '3/16' }]);
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine);
  const scannerRef = useRef<HTMLDivElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  const geo = computeGeodesicPolygon(satMap.points);
  const breakdown = computeAreaBreakdown(geo.sqFt, marlaStd);
  const karamFt = getKaramFeet(marlaStd);
  const stateLabel = STATE_OPTIONS.find((s) => s.id === selectedState)?.label ?? 'भारत';
  const portals = useMemo(() => PORTALS.filter((p) => p.state === selectedState || (selectedState === 'haryana_hsvp' && p.state === 'haryana_punjab')), [selectedState]);
  const googleOfficialSearch = `https://www.google.com/search?q=${encodeURIComponent(`${stateLabel} land records site:gov.in OR site:nic.in`)}`;
  const regionKind = selectedState === 'haryana_punjab' || selectedState === 'haryana_hsvp'
    ? 'north' : selectedState === 'rajasthan_up_uk' ? 'rajasthan'
      : ['mp_cg', 'bihar_jharkhand'].includes(selectedState) ? 'khasra'
        : ['maharashtra_goa', 'gujarat', 'south_tn_kl', 'south_ap_ts_ka'].includes(selectedState) ? 'survey' : 'khasra';
  const gridTitle = regionKind === 'north' ? '5×5 बोउस्ट्रोफेडॉन · 25 किल्ला मुरब्बा' : regionKind === 'rajasthan' ? '25-बिघा मुरब्बा · राजस्थान' : regionKind === 'survey' ? 'स्टेट-वाइज सर्वे ग्रिड' : 'गाटा / खसरा ग्रिड';
  const gridDims = regionKind === 'north' ? '40×36 करम · 220×198 ft' : regionKind === 'rajasthan' ? 'नाममात्र 165×165 ft · स्थानीय माप सत्यापित करें' : 'खसरा / सर्वे आकार स्थानीय रिकॉर्ड के अनुसार';
  const chosenPortal = portals[0];

  const saveCycles = (next: CycleItem[]) => { setCycles(next); try { localStorage.setItem(CYCLE_KEY, JSON.stringify(next)); } catch { /* storage may be unavailable */ } };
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
        setStoneStatus(`पत्थर लॉक · ±${Math.round(position.coords.accuracy)} m · ${point.lat.toFixed(6)}, ${point.lng.toFixed(6)}`);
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
  const cycleBackupImport = (file?: File) => {
    if (!file) return;
    void file.text().then((text) => {
      const parsed: unknown = JSON.parse(text);
      if (!Array.isArray(parsed) || !parsed.every((item) => item && typeof item.id === 'string' && typeof item.year === 'string')) throw new Error('Invalid backup');
      saveCycles(parsed as CycleItem[]);
    }).catch(() => window.alert('बैकअप JSON पढ़ा नहीं जा सका। सही Bhumi-AI बैकअप चुनें।'));
  };
  const exportBatwara = () => {
    const shares = shareholders.map((s) => {
      const [n, d] = s.fraction.split('/').map(Number);
      return { name: s.name, fraction: s.fraction, percent: Number.isFinite(n / d) && d > 0 ? (n / d) * 100 : 0 };
    });
    downloadJson('bhumi-3d-batwara-handoff.json', { format: 'bhumi-batwara-handoff-v1', source: 'SatDocs GeoStack', state: stateLabel, selectedKilla, measuredAreaSqFt: geo.sqFt, shareholders: shares, createdAt: new Date().toISOString() });
  };
  const shareTotal = shareholders.reduce((sum, s) => { const [n, d] = s.fraction.split('/').map(Number); return sum + (Number.isFinite(n) && Number.isFinite(d) && d > 0 ? n / d : 0); }, 0);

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
        <table className="w-full text-xs border-t border-slate-800"><tbody><tr><td className="py-1.5 text-slate-400">चिन्हित कोने</td><td className="text-right">{satMap.points.length}</td></tr><tr><td className="py-1.5 text-slate-400">कुल क्षेत्र</td><td className="text-right text-emerald-300">{satMap.points.length >= 3 ? formatPatwariString(breakdown) : '3 कोने चुनें'}</td></tr><tr><td className="py-1.5 text-slate-400">एकड़ · वर्ग गज़</td><td className="text-right">{breakdown.acres.toFixed(4)} · {breakdown.sqGaj.toFixed(1)}</td></tr><tr><td className="py-1.5 text-slate-400">परिमाप</td><td className="text-right">{geo.perimeterFt.toFixed(1)} ft · {(geo.perimeterFt / karamFt).toFixed(1)} करम</td></tr></tbody></table>
      </section>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2"><div><h3 className="text-sm font-bold text-violet-300">GeoStack · खेत / मुरब्बा लोकेटर</h3><div className="text-[11px] text-slate-400">{gridTitle} · {gridDims}</div></div><select aria-label="लोकेटर राज्य चुनें" value={selectedState} onChange={(e) => changeState(e.target.value)} className="max-w-full rounded bg-[#070c14] border border-slate-700 px-2 py-1 text-xs text-white">{STATE_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></div>
        <div className="overflow-hidden rounded-xl border border-slate-700 bg-[#07111c] p-2" style={{ perspective: '900px' }}><svg viewBox="0 0 320 250" role="img" aria-label={`${stateLabel} cadastral grid`} className="block w-full max-h-[280px]" style={{ transform: 'rotateX(8deg) rotateZ(-2deg)', transformOrigin: 'center', backfaceVisibility: 'hidden' }}>
          <defs><linearGradient id="geo-field" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#123d39" /><stop offset="1" stopColor="#0d2935" /></linearGradient></defs><rect x="28" y="18" width="264" height="210" rx="8" fill="url(#geo-field)" stroke="#34d399" strokeWidth="2" />
          {Array.from({ length: 25 }, (_, i) => { const row = Math.floor(i / 5); const order = row % 2 === 0 ? i % 5 : 4 - (i % 5); const n = row * 5 + order + 1; const x = 28 + order * 52.8; const y = 18 + row * 42; const chosen = n === selectedKilla; return <g key={n} onClick={() => setSelectedKilla(n)} className="cursor-pointer"><rect x={x} y={y} width="52.8" height="42" fill={chosen ? '#f59e0b55' : 'transparent'} stroke="#5eead466" strokeWidth="1" /><text x={x + 26.4} y={y + 23} textAnchor="middle" fill={chosen ? '#fde68a' : '#cbd5e1'} fontSize="10">{n}</text>{[0, 4].includes(order) && [0, 4].includes(row) && <circle cx={x + (order === 0 ? 4 : 48)} cy={y + (row === 0 ? 4 : 38)} r="3" fill="#fb7185" stroke="#fff" strokeWidth="1" />}</g>; })}
          <text x="160" y="11" fill="#e2e8f0" textAnchor="middle" fontSize="9">उत्तर ↑</text><text x="160" y="244" fill="#94a3b8" textAnchor="middle" fontSize="8">किल्ला लाइन · लाल बुर्जी/कोने के पत्थर</text>
        </svg></div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]"><div className="rounded bg-[#070c14] p-2"><span className="text-slate-500">उत्तर पड़ोसी</span><div className="text-slate-100">{selectedKilla > 5 ? `किल्ला ${selectedKilla - 5}` : 'सीमा'}</div></div><div className="rounded bg-[#070c14] p-2"><span className="text-slate-500">दक्षिण पड़ोसी</span><div className="text-slate-100">{selectedKilla <= 20 ? `किल्ला ${selectedKilla + 5}` : 'सीमा'}</div></div><div className="rounded bg-[#070c14] p-2"><span className="text-slate-500">पूर्व / पश्चिम</span><div className="text-slate-100">ग्रिड किनारा अनुसार</div></div><div className="rounded bg-[#070c14] p-2"><span className="text-slate-500">चुना खसरा</span><div className="text-amber-300">#{selectedKilla}</div></div></div>
        <div className="flex flex-wrap items-end gap-2"><label className="text-[11px] text-slate-300">पत्थर से निशानदेही नाप<input value={offsetKaram} onChange={(e) => setOffsetKaram(e.target.value)} inputMode="decimal" className="mt-1 block w-28 rounded bg-[#070c14] border border-slate-700 px-2 py-1 text-white" /></label><div className="text-[11px] text-slate-400">{(Number(offsetKaram || 0) * karamFt).toFixed(2)} ft ({karamFt} ft/करम)</div><button type="button" onClick={() => { setStoneLocked((v) => !v); if (!stoneLocked) lockStone(); }} className="ml-auto flex items-center gap-1 rounded bg-emerald-500 px-2.5 py-2 text-xs font-bold text-slate-950"><MapPin className="w-3.5 h-3.5" />{stoneLocked ? 'पत्थर अनलॉक' : '📍 पत्थर लॉक करें (Offline GPS Stone Finder)'}</button></div>
        {stoneStatus && <div className="text-[11px] text-sky-300">{stoneStatus}</div>}
        <button type="button" onClick={exportBatwara} className="flex w-full items-center justify-center gap-2 rounded-lg bg-violet-500 px-3 py-2 text-xs font-extrabold text-white"><ArrowRight className="w-4 h-4" />एक टैप: शेयर / GeoStack handoff JSON निर्यात करें</button>
        <p className="text-[10px] text-slate-500">यह ग्रिड दिशा-सूचक/योजना सहायक है, आधिकारिक कैडस्ट्रल नक्शा या कानूनी निशानदेही नहीं। वास्तविक सीमाएं राजस्व अभिलेख/अधिकृत सर्वेयर से मिलाएं।</p>
      </section>

      <div ref={scannerRef}><FardOcrViewer marlaStd={marlaStd} onSaveRecord={onSaveCustomRecord} /></div>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2"><h3 className="text-xs font-bold text-amber-400">सरकारी फर्द / जमाबंदी व भू-नक्शा पोर्टल</h3><Layers className="w-4 h-4 text-slate-400" /></div>
        <p className="text-[11px] text-slate-400">राज्य के आधिकारिक पोर्टल; सरकारी URL समय के साथ बदल सकते हैं। लिंक खुलने में समस्या हो तो सरकारी डोमेन खोजें।</p>
        <div className="divide-y divide-slate-800">{portals.map((portal) => <a key={portal.url} href={portal.url} target="_blank" rel="noopener noreferrer" className="flex justify-between gap-3 py-2.5 group"><span><span className="block text-xs font-bold text-slate-100 group-hover:text-emerald-300">{portal.name}</span><span className="text-[11px] text-slate-400">{new URL(portal.url).hostname}</span></span><ExternalLink className="w-4 h-4 text-slate-500" /></a>)}</div>
        <a href={googleOfficialSearch} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (offline || !navigator.onLine) { e.preventDefault(); scannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); } }} className="flex justify-center items-center gap-2 rounded-lg bg-amber-500 px-3 py-2.5 text-center text-xs font-extrabold text-slate-950">🔍 लाइव नया सरकारी पोर्टल खोजें (.gov.in) <Search className="w-4 h-4" /></a>
        {(offline || typeof navigator !== 'undefined' && !navigator.onLine) && <button type="button" onClick={() => scannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="w-full rounded-lg border border-sky-700 bg-sky-950/60 p-2 text-xs text-sky-200">ऑफ़लाइन हैं — ऑफ़लाइन Fard Scanner पर जाएं</button>}
      </section>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2"><CalendarDays className="w-4 h-4 text-sky-400" /><h3 className="text-sm font-bold text-sky-300">5-Year Jamabandi Cycle Tracker · 5-साला ऑटो-अपडेट</h3></div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2"><input value={cycleVillage} onChange={(e) => setCycleVillage(e.target.value)} placeholder="गांव / तहसील" className="rounded bg-[#070c14] border border-slate-700 px-2 py-2 text-xs text-white" /><input value={cycleYear} onChange={(e) => setCycleYear(e.target.value)} placeholder="2026-27" className="rounded bg-[#070c14] border border-slate-700 px-2 py-2 text-xs text-white" /><input value={cycleNote} onChange={(e) => setCycleNote(e.target.value)} placeholder="खेवट / नोट (वैकल्पिक)" className="rounded bg-[#070c14] border border-slate-700 px-2 py-2 text-xs text-white" /></div>
        <button type="button" onClick={addCycle} className="rounded bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950">+ चक्र रिकॉर्ड सेव करें</button>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => downloadJson('bhumi-jamabandi-backup.json', { version: 1, exportedAt: new Date().toISOString(), cycles })} className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1.5 text-xs"><Download className="w-3.5 h-3.5" />JSON बैकअप निर्यात</button><button type="button" onClick={() => importRef.current?.click()} className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1.5 text-xs"><Upload className="w-3.5 h-3.5" />JSON आयात</button><input ref={importRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => { cycleBackupImport(e.target.files?.[0]); e.currentTarget.value = ''; }} /></div>
        {cycles.map((item) => <div key={item.id} className="flex items-start justify-between gap-2 rounded bg-[#070c14] p-2 text-xs"><div><strong className="text-slate-100">{item.village}</strong><span className="text-sky-300"> · {item.year}</span><div className="text-[10px] text-slate-400">{item.state}{item.note ? ` · ${item.note}` : ''} · अपडेट {new Date(item.updatedAt).toLocaleDateString('hi-IN')}</div></div><button type="button" onClick={() => saveCycles(cycles.filter((cycle) => cycle.id !== item.id))} aria-label="चक्र हटाएं" className="text-red-300"><X className="w-4 h-4" /></button></div>)}
      </section>

      <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 space-y-3">
        <div className="flex justify-between items-center gap-2"><h3 className="text-sm font-bold text-amber-300">खातेदार व हिस्सा · 3D Batwara शेयर</h3><span className="text-[11px] text-slate-400">योग: {(shareTotal * 100).toFixed(2)}%</span></div>
        {shareholders.map((share, index) => <div key={index} className="grid grid-cols-[1fr_92px_auto] gap-2"><input aria-label="खातेदार नाम" value={share.name} onChange={(e) => setShareholders((all) => all.map((x, i) => i === index ? { ...x, name: e.target.value } : x))} className="min-w-0 rounded bg-[#070c14] border border-slate-700 px-2 py-1.5 text-xs text-white" /><input aria-label="हिस्सा fraction" value={share.fraction} onChange={(e) => setShareholders((all) => all.map((x, i) => i === index ? { ...x, fraction: e.target.value } : x))} placeholder="1/4" className="rounded bg-[#070c14] border border-slate-700 px-2 py-1.5 text-xs text-white" /><button type="button" onClick={() => setShareholders((all) => all.filter((_, i) => i !== index))} aria-label="खातेदार हटाएं" className="text-red-300"><Trash2 className="w-4 h-4" /></button></div>)}
        <div className="flex flex-wrap gap-2"><button type="button" onClick={() => setShareholders((all) => [...all, { name: `खातेदार ${all.length + 1}`, fraction: '1/4' }])} className="rounded bg-slate-800 px-2.5 py-1.5 text-xs">+ खातेदार जोड़ें</button><button type="button" onClick={exportBatwara} className="rounded bg-emerald-500 px-2.5 py-1.5 text-xs font-bold text-slate-950">सभी हिस्से 3D Batwara handoff निर्यात करें</button></div>
        <p className="text-[10px] text-slate-500">क्षेत्रफल मौजूदा माप और चुने हुए भिन्न से निकाला जाता है; यह शेयर निर्यात JSON के रूप में है और 3D Batwara में दर्ज करने के लिए handoff है।</p>
      </section>
    </div>
  );
}
