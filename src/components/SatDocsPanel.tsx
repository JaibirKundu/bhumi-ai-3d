import { useState } from 'react';
import { Check, Copy, ExternalLink, FileText, Layers, LocateFixed, Printer, Search, Share2, Trash2, Undo2, X } from 'lucide-react';
import type { LatLngPoint, MarlaStandard, SatMapState, SavedRecord } from '../types/bhumi';
import { computeAreaBreakdown, computeGeodesicPolygon, formatPatwariString } from '../utils/landMath';
import { getKaramFeet } from '../utils/batwaraMath';

interface SatDocsPanelProps {
  satMap: SatMapState;
  marlaStd: MarlaStandard;
  savedRecords: SavedRecord[];
  gpsStatus: string | null;
  onJumpLocation: (center: LatLngPoint, zoom?: number) => void;
  onLocateGps: () => void;
  onUndoPoint: () => void;
  onClearPoints: () => void;
  onToggleLayer: (layer: 'satellite' | 'street') => void;
  onSaveCurrent: (killaKhasraNo?: string) => void;
  onDeleteRecord: (id: string) => void;
}

const PLACES: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'रोहतक, हरियाणा', lat: 28.8955, lng: 76.6066 }, { name: 'हिसार, हरियाणा', lat: 29.1492, lng: 75.7217 },
  { name: 'करनाल, हरियाणा', lat: 29.6857, lng: 76.9905 }, { name: 'जींद, हरियाणा', lat: 29.3159, lng: 76.3149 },
  { name: 'पानीपत, हरियाणा', lat: 29.3909, lng: 76.9635 }, { name: 'सोनीपत, हरियाणा', lat: 28.9931, lng: 77.0151 },
  { name: 'गुरुग्राम, हरियाणा', lat: 28.4595, lng: 77.0266 }, { name: 'अंबाला, हरियाणा', lat: 30.3782, lng: 76.7767 },
  { name: 'चंडीगढ़, पंजाब', lat: 30.7333, lng: 76.7794 }, { name: 'लुधियाना, पंजाब', lat: 30.9010, lng: 75.8573 },
  { name: 'अमृतसर, पंजाब', lat: 31.6340, lng: 74.8723 }, { name: 'पटियाला, पंजाब', lat: 30.3398, lng: 76.3869 },
  { name: 'लखनऊ, उत्तर प्रदेश', lat: 26.8467, lng: 80.9462 }, { name: 'मेरठ, उत्तर प्रदेश', lat: 28.9845, lng: 77.7064 },
  { name: 'आगरा, उत्तर प्रदेश', lat: 27.1767, lng: 78.0081 }, { name: 'जयपुर, राजस्थान', lat: 26.9124, lng: 75.7873 },
  { name: 'बीकानेर, राजस्थान', lat: 28.0229, lng: 73.3119 }, { name: 'जोधपुर, राजस्थान', lat: 26.2389, lng: 73.0243 },
];
const PORTALS = [
  { name: 'हरियाणा जमाबंदी / फर्द', url: 'https://jamabandi.nic.in/' },
  { name: 'हरियाणा भू-नक्शा', url: 'https://jamabandi.nic.in/land%20records/BhuNaksha' },
  { name: 'पंजाब जमाबंदी (PLRS)', url: 'https://jamabandi.punjab.gov.in/' },
  { name: 'यूपी भूलेख', url: 'https://upbhulekh.gov.in/' },
  { name: 'राजस्थान अपना खाता', url: 'https://apnakhata.rajasthan.gov.in/' },
];
const shareText = (r: SavedRecord) => `भूमि-AI पटवारी नाप पर्ची\n${r.killaKhasraNo ? `खसरा / किल्ला नं.: ${r.killaKhasraNo}\n` : ''}${r.title}: ${r.headline}\n${r.reportText ?? ''}\n${r.timestamp}`;

export function SatDocsPanel({ satMap, marlaStd, savedRecords, gpsStatus, onJumpLocation, onLocateGps, onUndoPoint, onClearPoints, onToggleLayer, onSaveCurrent, onDeleteRecord }: SatDocsPanelProps) {
  const [khasraDraft, setKhasraDraft] = useState('');
  const [search, setSearch] = useState('');
  const [searchStatus, setSearchStatus] = useState('');
  const [gpsTimedOut, setGpsTimedOut] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<SavedRecord | null>(null);
  const geo = computeGeodesicPolygon(satMap.points);
  const breakdown = computeAreaBreakdown(geo.sqFt, marlaStd);
  const karamFt = getKaramFeet(marlaStd);
  const searchPlace = async () => {
    const q = search.trim();
    if (!q) return;
    const local = PLACES.find((place) => place.name.toLowerCase().includes(q.toLowerCase()) || q.toLowerCase().includes(place.name.split(',')[0].toLowerCase()));
    if (local) { onJumpLocation({ lat: local.lat, lng: local.lng }, 15); setSearchStatus(`ऑफ़लाइन स्थान मिला: ${local.name}`); return; }
    if (/^\d{6}$/.test(q)) { setSearchStatus('पिनकोड के लिए इंटरनेट पर OpenStreetMap खोज रहे हैं…'); }
    try {
      const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&country=India&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('search');
      const results = await response.json() as Array<{ lat: string; lon: string; display_name: string }>;
      if (!results.length) throw new Error('not found');
      const result = results[0];
      const lat = Number(result.lat); const lng = Number(result.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error('invalid location');
      onJumpLocation({ lat, lng }, 16); setSearchStatus(`स्थान मिला: ${result.display_name}`);
    } catch {
      const fallback = PLACES.find((place) => place.name.toLowerCase().includes(q.toLowerCase().split(/[ ,]+/)[0]));
      if (fallback) { onJumpLocation({ lat: fallback.lat, lng: fallback.lng }, 15); setSearchStatus(`नेटवर्क अनुपलब्ध; निकटतम ऑफ़लाइन स्थान: ${fallback.name}`); }
      else setSearchStatus('स्थान ऑनलाइन नहीं मिला; ऑफ़लाइन सूची में शहर/जिला चुनें।');
    }
  };
  const locateWithTimeout = () => {
    setGpsTimedOut(false);
    onLocateGps();
    window.setTimeout(() => setGpsTimedOut(true), 6000);
  };
  const handleCopy = async (record: SavedRecord) => {
    try { await navigator.clipboard.writeText(shareText(record)); setCopiedId(record.id); window.setTimeout(() => setCopiedId(null), 2000); } catch { setCopiedId(null); }
  };

  return <div className="space-y-4 w-full max-w-full overflow-x-hidden min-w-0">
    <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 w-full max-w-full overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-800"><h3 className="text-sm font-bold text-slate-100">पर्ची व रिकॉर्ड (ऑफ़लाइन सेव: {savedRecords.length})</h3><span className="text-[10px] text-emerald-400">🟢 लोकल स्टोरेज सुरक्षित</span></div>
      <div className="flex flex-col sm:flex-row gap-2"><input value={khasraDraft} onChange={(e) => setKhasraDraft(e.target.value)} placeholder="खसरा / किल्ला नंबर या नाम" className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-xs text-slate-100" /><button type="button" onClick={() => { onSaveCurrent(khasraDraft.trim() || undefined); setKhasraDraft(''); }} className="px-3 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold">वर्तमान नाप सेव करें</button></div>
      <div className="space-y-2 max-h-72 overflow-y-auto mt-3">{savedRecords.map((record) => <article key={record.id} className="p-2.5 rounded-lg bg-[#070c14] border border-slate-800"><div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="text-xs font-bold text-emerald-300 break-words">{record.killaKhasraNo ? `${record.killaKhasraNo} · ` : ''}{record.headline}</div><div className="text-[11px] text-slate-400 break-words">{record.title} · {record.timestamp}</div></div><button type="button" onClick={() => onDeleteRecord(record.id)} aria-label="हटाएं" className="text-slate-400"><Trash2 className="w-4 h-4" /></button></div><div className="flex flex-wrap gap-2 mt-2"><button type="button" onClick={() => setPrintRecord(record)} className="text-[11px] text-sky-300"><Printer className="inline w-3 h-3 mr-1" />प्रिंट / PDF</button><a className="text-[11px] text-emerald-300" href={`https://wa.me/?text=${encodeURIComponent(shareText(record))}`} target="_blank" rel="noopener noreferrer"><Share2 className="inline w-3 h-3 mr-1" />WhatsApp</a><button type="button" onClick={() => void handleCopy(record)} className="text-[11px] text-slate-200">{copiedId === record.id ? <Check className="inline w-3 h-3 mr-1" /> : <Copy className="inline w-3 h-3 mr-1" />}कॉपी</button></div></article>)}{savedRecords.length === 0 && <p className="text-xs text-slate-400">अभी कोई नाप पर्ची सेव नहीं है।</p>}</div>
    </section>

    <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 w-full max-w-full overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800"><h2 className="text-sm font-bold text-sky-400">सैटेलाइट मैप कंट्रोल व नाप</h2><div className="flex gap-1"><button type="button" onClick={() => onToggleLayer('satellite')} className={`px-2 py-1 rounded text-[11px] font-bold ${satMap.mapLayer === 'satellite' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'}`}>सैटेलाइट</button><button type="button" onClick={() => onToggleLayer('street')} className={`px-2 py-1 rounded text-[11px] font-bold ${satMap.mapLayer === 'street' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'}`}>सड़क मैप</button></div></div>
      <form className="flex gap-2 mb-3 min-w-0" onSubmit={(e) => { e.preventDefault(); void searchPlace(); }}><div className="flex gap-2 flex-1 min-w-0"><Search className="w-4 h-4 text-sky-400 shrink-0 mt-2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="गांव / शहर / पिनकोड खोजें" className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-xs text-slate-100" /></div><button type="submit" className="px-3 py-2 rounded-lg bg-sky-500 text-slate-950 text-xs font-bold">खोजें</button></form>
      {searchStatus && <p className="text-[11px] text-sky-300 mb-2 break-words">{searchStatus}</p>}
      <div className="grid grid-cols-3 gap-2 mb-3"><button type="button" onClick={locateWithTimeout} className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold"><LocateFixed className="w-3.5 h-3.5" />GPS लोकेशन</button><button type="button" onClick={onUndoPoint} disabled={!satMap.points.length} className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-slate-800 text-slate-100 text-xs font-bold disabled:opacity-40"><Undo2 className="w-3.5 h-3.5" />पीछे हटें</button><button type="button" onClick={onClearPoints} disabled={!satMap.points.length} className="flex items-center justify-center gap-1 px-2 py-2 rounded-lg bg-red-950 text-red-100 text-xs font-bold disabled:opacity-40"><Trash2 className="w-3.5 h-3.5" />साफ़ करें</button></div>
      {gpsStatus && <div className="mb-2 text-xs text-sky-300 bg-[#070c14] rounded-lg px-3 py-2">{gpsStatus}</div>}
      {gpsTimedOut && (gpsStatus?.includes('खोजी') || gpsStatus?.includes('ढूंढ')) && <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-amber-200">GPS में देर हो रही है। <button type="button" onClick={locateWithTimeout} className="rounded bg-amber-400 px-2 py-1 font-bold text-slate-950">मेरा स्थान रीसेट करें</button></div>}
      <div className="mb-3"><div className="text-xs font-semibold text-slate-400 mb-1.5">जिला / ऑफ़लाइन स्थान पर जाएं</div><div className="flex flex-wrap gap-1.5">{PLACES.map((place) => <button key={place.name} type="button" onClick={() => onJumpLocation({ lat: place.lat, lng: place.lng }, 15)} className="px-2 py-1 rounded-md bg-[#070c14] border border-slate-700 text-xs text-slate-200">{place.name.split(',')[0]}</button>)}</div></div>
      <div className="pt-3 border-t border-slate-800 overflow-x-auto"><table className="w-full text-xs"><tbody className="divide-y divide-slate-800"><tr><td className="py-1.5 text-slate-400">चिन्हित कोने</td><td className="py-1.5 text-right text-slate-100">{satMap.points.length} बिंदु</td></tr><tr><td className="py-1.5 text-slate-400">सैटेलाइट रकबा</td><td className="py-1.5 text-right font-bold text-emerald-400">{satMap.points.length >= 3 ? formatPatwariString(breakdown) : 'कम से कम 3 कोने चुनें'}</td></tr><tr><td className="py-1.5 text-slate-400">एकड़ · वर्ग गज़</td><td className="py-1.5 text-right text-slate-100">{breakdown.acres.toFixed(4)} · {breakdown.sqGaj.toFixed(1)}</td></tr><tr><td className="py-1.5 text-slate-400">परिमाप</td><td className="py-1.5 text-right text-sky-300">{geo.perimeterFt.toFixed(1)} फुट · {(geo.perimeterFt / karamFt).toFixed(1)} करम</td></tr></tbody></table></div>
    </section>
    <section className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 w-full max-w-full overflow-hidden"><h3 className="text-xs font-bold text-amber-400 mb-2"><Layers className="inline w-3.5 h-3.5 mr-1" />सरकारी फर्द / जमाबंदी व भू-नक्शा पोर्टल</h3>{PORTALS.map((portal) => <a key={portal.url} href={portal.url} target="_blank" rel="noopener noreferrer" className="flex justify-between gap-2 py-2 border-t border-slate-800 text-xs text-slate-100">{portal.name}<ExternalLink className="w-3 h-3 shrink-0 text-slate-400" /></a>)}</section>
    {printRecord && <div className="fixed inset-0 z-[1000] bg-slate-950/85 flex items-center justify-center p-3"><div className="bg-white text-slate-900 rounded-xl max-w-lg w-full max-h-[90vh] overflow-auto p-4"><div className="flex justify-between items-center"><strong><FileText className="inline w-4 h-4 mr-1" />भूमि-AI पटवारी नाप पर्ची</strong><button type="button" onClick={() => setPrintRecord(null)} aria-label="बंद करें"><X className="w-4 h-4" /></button></div><p className="text-xs mt-2">1 मरला = {marlaStd} ft² · 1 करम = {karamFt} ft</p><p className="font-bold mt-3">{printRecord.headline}</p><pre className="whitespace-pre-wrap text-xs mt-3">{printRecord.reportText}</pre><button type="button" onClick={() => window.print()} className="mt-3 rounded bg-emerald-600 px-4 py-2 text-white">प्रिंट / PDF सेव करें</button></div></div>}
  </div>;
}
