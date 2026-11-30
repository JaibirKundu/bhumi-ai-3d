import { ExternalLink, Layers, LocateFixed, Trash2, Undo2 } from 'lucide-react';
import type { LatLngPoint, MarlaStandard, SatMapState, SavedRecord } from '../types/bhumi';
import {
  computeAreaBreakdown,
  computeGeodesicPolygon,
  formatPatwariString,
} from '../utils/landMath';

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
  onSaveCurrent: () => void;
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
  onDeleteRecord,
}: SatDocsPanelProps) {
  const geo = computeGeodesicPolygon(satMap.points);
  const breakdown = computeAreaBreakdown(geo.sqFt, marlaStd);

  return (
    <div className="space-y-4">
      {/* Satellite Controls & District Quick Jump */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">सैटेलाइट मैप कंट्रोल व नाप</h2>
          <div className="flex items-center gap-1 p-0.5 bg-[#070c14] rounded-md border border-slate-800">
            <button
              type="button"
              onClick={() => onToggleLayer('satellite')}
              className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                satMap.mapLayer === 'satellite'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              सैटेलाइट
            </button>
            <button
              type="button"
              onClick={() => onToggleLayer('street')}
              className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                satMap.mapLayer === 'street'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              सड़क मैप
            </button>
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
                  {geo.perimeterFt.toFixed(1)} फुट ({(geo.perimeterFt / 5.5).toFixed(1)} करम)
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Jamabandi / Fard Portals */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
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

      {/* Saved Patwari Measurement History */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-800">
          <h3 className="text-xs font-bold text-slate-200">
            सेव की गई नाप पर्ची ({savedRecords.length})
          </h3>
          <button
            type="button"
            onClick={onSaveCurrent}
            className="px-2.5 py-1 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            + वर्तमान नाप सेव करें
          </button>
        </div>

        {savedRecords.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            अभी कोई नाप सेव नहीं है। किसी भी खेत, प्लॉट या सैटेलाइट नाप को रिकॉर्ड में रखने के लिए ऊपर बटन दबाएं।
          </p>
        ) : (
          <div className="divide-y divide-slate-800/80 max-h-52 overflow-y-auto">
            {savedRecords.map((rec) => (
              <div key={rec.id} className="py-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-300 truncate">{rec.headline}</div>
                  <div className="text-[11px] text-slate-400 truncate mt-0.5">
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
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
