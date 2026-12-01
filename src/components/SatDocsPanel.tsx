import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  LocateFixed,
  Printer,
  Share2,
  Trash2,
  Undo2,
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

const DISTRICTS: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'रोहतक', lat: 28.8955, lng: 76.6066 },
  { name: 'हिसार', lat: 29.1492, lng: 75.7217 },
  { name: 'करनाल', lat: 29.6857, lng: 76.9905 },
  { name: 'जींद', lat: 29.3159, lng: 76.3149 },
  { name: 'पानीपत', lat: 29.3909, lng: 76.9635 },
  { name: 'सोनीपत', lat: 28.9931, lng: 77.0151 },
  { name: 'गुरुग्राम', lat: 28.4595, lng: 77.0266 },
  { name: 'अंबाला', lat: 30.3782, lng: 76.7767 },
];

const OFFICIAL_PORTALS = [
  {
    name: 'हरियाणा जमाबंदी / फर्द',
    sub: 'jamabandi.nic.in — खेवट, खतौनी व नकल फर्द',
    url: 'https://jamabandi.nic.in/',
  },
  {
    name: 'हरियाणा भू-नक्शा (Bhu-Naksha)',
    sub: 'हरियाणा मुरब्बा व किल्ला नक्शा',
    url: 'https://jamabandi.nic.in/land%20records/BhuNaksha',
  },
  {
    name: 'पंजाब जमाबंदी (PLRS)',
    sub: 'jamabandi.punjab.gov.in',
    url: 'https://jamabandi.punjab.gov.in/',
  },
  {
    name: 'यूपी भूलेख (UP Bhulekh)',
    sub: 'upbhulekh.gov.in — खतौनी नकल',
    url: 'https://upbhulekh.gov.in/',
  },
  {
    name: 'राजस्थान अपना खाता',
    sub: 'apnakhata.rajasthan.gov.in',
    url: 'https://apnakhata.rajasthan.gov.in/',
  },
];

function buildParchiShareText(rec: SavedRecord): string {
  const lines = [
    '📜 *भूमि-AI पटवारी नाप पर्ची*',
    rec.killaKhasraNo ? `🏷️ खसरा / किल्ला नं.: ${rec.killaKhasraNo}` : null,
    `📌 विषय: ${rec.title}`,
    `✅ मुख्य परिणाम: ${rec.headline}`,
    rec.reportText ? `\n${rec.reportText}` : null,
    `🕒 दिनांक / समय: ${rec.timestamp}`,
  ].filter(Boolean);
  return lines.join('\n');
}

export function SatDocsPanel({
  satMap,
  marlaStd,
  savedRecords,
  gpsStatus,
  onJumpLocation,
  onLocateGps,
  onUndoPoint,
  onClearPoints,
  onToggleLayer,
  onSaveCurrent,
  onSaveCustomRecord,
  onDeleteRecord,
}: SatDocsPanelProps) {
  const [khasraDraft, setKhasraDraft] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [printRecord, setPrintRecord] = useState<SavedRecord | null>(null);

  const geo = computeGeodesicPolygon(satMap.points);
  const breakdown = computeAreaBreakdown(geo.sqFt, marlaStd);
  const karamFt = getKaramFeet(marlaStd);

  const handleSave = () => {
    onSaveCurrent(khasraDraft.trim() || undefined);
    setKhasraDraft('');
  };

  const handleCopy = async (rec: SavedRecord) => {
    const text = buildParchiShareText(rec);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(rec.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === rec.id ? null : prev)), 2000);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden min-w-0">
      {/* Saved Patwari Measurement History & Offline Parchi Center */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
            <h3 className="text-xs sm:text-sm font-bold text-slate-100">
              पर्ची व रिकॉर्ड (ऑफ़लाइन सेव: {savedRecords.length})
            </h3>
          </div>
          <span className="text-[10px] font-mono text-emerald-400">
            🟢 लोकल स्टोरेज सुरक्षित
          </span>
        </div>

        {/* Save Current Calculation with Optional Killa/Khasra No. */}
        <div className="flex flex-col sm:flex-row gap-2 mb-3">
          <input
            type="text"
            value={khasraDraft}
            onChange={(e) => setKhasraDraft(e.target.value)}
            placeholder="खसरा / किल्ला नंबर या नाम (जैसे: मुरब्बा 14 / किल्ला 8)"
            className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSave}
            className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            + वर्तमान नाप सेव करें
          </button>
        </div>

        {savedRecords.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            अभी कोई नाप पर्ची सेव नहीं है। ऊपर खसरा/किल्ला नंबर डालकर किसी भी खेत, बंटवारा, प्लॉट या मकान का रिकॉर्ड ऑफ़लाइन सेव करें।
          </p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
            {savedRecords.map((rec) => {
              const waHref = `https://wa.me/?text=${encodeURIComponent(buildParchiShareText(rec))}`;
              return (
                <div
                  key={rec.id}
                  className="p-2.5 rounded-lg bg-[#070c14] border border-slate-800 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {rec.killaKhasraNo && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-bold text-amber-300">
                            {rec.killaKhasraNo}
                          </span>
                        )}
                        {rec.autoSaved && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-medium text-slate-400">
                            ऑटो-सेव
                          </span>
                        )}
                        <span className="text-xs font-bold text-emerald-300 break-words">
                          {rec.headline}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 break-words">
                        {rec.title} · {rec.timestamp}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(rec.id)}
                      title="हटाएं"
                      className="p-1 text-slate-500 hover:text-red-400 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* 1-Tap Actions: Print / PDF, WhatsApp, Copy */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => setPrintRecord(rec)}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-[11px] font-bold text-sky-300 transition-colors cursor-pointer"
                    >
                      <Printer className="w-3 h-3" />
                      <span>प्रिंट / PDF पर्ची</span>
                    </button>
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-[11px] font-bold text-emerald-300 transition-colors"
                    >
                      <Share2 className="w-3 h-3" />
                      <span>WhatsApp</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy(rec)}
                      className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 transition-colors cursor-pointer"
                    >
                      {copiedId === rec.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-300">कॉपी हुआ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>कॉपी</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Satellite Controls & District Quick Jump */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">सैटेलाइट मैप कंट्रोल व नाप</h2>
          <div className="flex items-center gap-1 p-0.5 bg-[#070c14] rounded-md border border-slate-800">
            {(
              [
                { id: 'google_hybrid', label: 'ताज़ा Google HD' },
                { id: 'esri_hd', label: 'Esri HD' },
                { id: 'street', label: 'सड़क नक्शा' },
              ] as Array<{ id: SatMapLayer; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onToggleLayer(opt.id)}
                className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  satMap.mapLayer === opt.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-3 gap-2 mb-3">
          <button
            type="button"
            onClick={onLocateGps}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>GPS लोकेशन</span>
          </button>
          <button
            type="button"
            onClick={onUndoPoint}
            disabled={satMap.points.length === 0}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-100 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>पीछे हटें</span>
          </button>
          <button
            type="button"
            onClick={onClearPoints}
            disabled={satMap.points.length === 0}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-red-950/70 hover:bg-red-900/70 border border-red-800/60 disabled:opacity-40 text-red-200 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>साफ़ करें</span>
          </button>
        </div>

        {gpsStatus && (
          <div className="mb-3 text-xs text-sky-300 bg-[#070c14] border border-slate-800 rounded-lg px-3 py-2">
            {gpsStatus}
          </div>
        )}

        {/* Quick District Presets */}
        <div className="mb-3">
          <div className="text-xs font-semibold text-slate-400 mb-1.5">
            जिला / क्षेत्र पर सीधे जाएं:
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DISTRICTS.map((d) => (
              <button
                key={d.name}
                type="button"
                onClick={() => onJumpLocation({ lat: d.lat, lng: d.lng }, 16)}
                className="px-2.5 py-1 rounded-md bg-[#070c14] border border-slate-700 hover:border-emerald-500 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {d.name}
              </button>
            ))}
          </div>
        </div>

        {/* Measured Polygon Table */}
        <div className="pt-3 border-t border-slate-800">
          <table className="w-full text-xs">
            <tbody className="divide-y divide-slate-800/80">
              <tr>
                <td className="py-1.5 text-slate-400">चिन्हित कोने (Vertices)</td>
                <td className="py-1.5 text-right font-mono tabular-nums font-bold text-slate-100">
                  {satMap.points.length} बिंदु
                </td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-400">सैटेलाइट रकबा (पटवारी)</td>
                <td className="py-1.5 text-right font-bold text-emerald-400">
                  {satMap.points.length >= 3 ? formatPatwariString(breakdown) : 'कम से कम 3 कोने चुनें'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-400">एकड़ · वर्ग गज़</td>
                <td className="py-1.5 text-right font-mono tabular-nums font-bold text-slate-100">
                  {breakdown.acres.toFixed(4)} एकड़ · {breakdown.sqGaj.toFixed(1)} गज़
                </td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-400">बाउंड्री लंबाई (परिमाप)</td>
                <td className="py-1.5 text-right font-mono tabular-nums font-semibold text-sky-400">
                  {geo.perimeterFt.toFixed(1)} फुट ({(geo.perimeterFt / karamFt).toFixed(1)} करम)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Camera / Gallery Fard 1x–8x Ultra-Zoom Viewer + Offline OCR + Instant Hissa Calculator */}
      <FardOcrViewer marlaStd={marlaStd} onSaveRecord={onSaveCustomRecord} />

      {/* Official Jamabandi / Fard Portals */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-800">
          <h3 className="text-xs font-bold text-amber-400">सरकारी फर्द / जमाबंदी व भू-नक्शा पोर्टल</h3>
          <Layers className="w-3.5 h-3.5 text-slate-400" />
        </div>
        <div className="divide-y divide-slate-800/80">
          {OFFICIAL_PORTALS.map((portal) => (
            <a
              key={portal.url}
              href={portal.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-3 py-2.5 group hover:text-emerald-300 transition-colors"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-100 group-hover:text-emerald-300 truncate">
                  {portal.name}
                </div>
                <div className="text-[11px] text-slate-400 truncate">{portal.sub}</div>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-emerald-400 shrink-0" />
            </a>
          ))}
        </div>
      </div>

      {/* In-App Printable Patwari Parchi Preview Modal (Zero window.open) */}
      {printRecord && (
        <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div className="patwari-print-sheet bg-white text-slate-900 rounded-xl max-w-lg w-full shadow-2xl border border-slate-300 overflow-hidden">
            <div className="no-print flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Printer className="w-4 h-4 text-emerald-400" />
                <span>पटवारी नाप पर्ची — प्रिंट / PDF प्रीव्यू</span>
              </div>
              <button
                type="button"
                onClick={() => setPrintRecord(null)}
                className="p-1 rounded hover:bg-slate-800 text-slate-300 cursor-pointer"
                aria-label="बंद करें"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm">
              <div className="border-b-2 border-slate-900 pb-2.5 flex items-start justify-between gap-2">
                <div>
                  <div className="text-lg font-extrabold tracking-tight text-slate-950">
                    भूमि-AI पटवारी नाप पर्ची
                  </div>
                  <div className="text-xs text-slate-600">
                    सटीक क्षेत्रीय मानक: 1 मरला = {marlaStd} ft² · 1 करम = {karamFt} ft
                  </div>
                </div>
                <div className="text-right text-xs font-mono text-slate-600">
                  {printRecord.timestamp}
                </div>
              </div>

              {printRecord.killaKhasraNo && (
                <div className="px-3 py-1.5 rounded bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900">
                  खसरा / किल्ला नंबर: {printRecord.killaKhasraNo}
                </div>
              )}

              <div>
                <div className="text-xs font-semibold text-slate-500">विषय / मोड</div>
                <div className="text-sm font-bold text-slate-900">{printRecord.title}</div>
              </div>

              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-300">
                <div className="text-[11px] font-bold text-emerald-800">मुख्य नाप परिणाम</div>
                <div className="text-base font-extrabold text-slate-950 mt-0.5">
                  {printRecord.headline}
                </div>
              </div>

              {printRecord.reportText && (
                <pre className="whitespace-pre-wrap font-mono text-xs bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800 leading-relaxed">
                  {printRecord.reportText}
                </pre>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                <span>हस्ताक्षर (किसान / गवाह): ________________</span>
                <span>100% ऑफ़लाइन सत्यापित गणना</span>
              </div>
            </div>

            <div className="no-print px-4 py-3 bg-slate-100 border-t border-slate-200 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setPrintRecord(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-300 hover:bg-slate-400 text-slate-900 text-xs font-bold cursor-pointer"
              >
                बंद करें
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>प्रिंट / PDF सेव करें</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
