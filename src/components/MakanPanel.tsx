import { useState } from 'react';
import type { HouseQuality, MakanState, MarlaStandard } from '../types/bhumi';
import { formatINR } from '../utils/landMath';
import { computeDetailedMakanEstimate, formatCleanNum, getKaramFeet } from '../utils/patwariMathEngine';
import { MultiUnitStrip } from './MultiUnitStrip';
import { NumericInput } from './NumericInput';

interface MakanPanelProps {
  makan: MakanState;
  marlaStd?: MarlaStandard;
  onChange: (next: MakanState) => void;
}

type RoomKind = 'bed' | 'hall' | 'kitchen' | 'bath' | 'baramda' | 'kotha' | 'store' | 'open';

interface RoomSpec {
  id: string;
  label: string;
  kind: RoomKind;
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

interface RoomPreset {
  id: string;
  label: string;
  rooms: RoomSpec[];
  patch: Partial<MakanState>;
}

const ROOM_PRESETS: RoomPreset[] = [
  {
    id: '1bhk',
    label: '1BHK',
    patch: { plotLengthFt: 40, plotWidthFt: 30, floors: 1, coveragePct: 70, frontSetbackFt: 5, rearSetbackFt: 0, sideSetbackFt: 0, galiDeductionFt: 0 },
    rooms: [
      { id: 'hall', label: 'हॉल', kind: 'hall', x: 0, y: 0, w: 58, h: 55, color: '#38bdf8' },
      { id: 'bed', label: 'बेडरूम', kind: 'bed', x: 58, y: 0, w: 42, h: 55, color: '#10b981' },
      { id: 'kitchen', label: 'रसोई', kind: 'kitchen', x: 0, y: 55, w: 38, h: 45, color: '#f59e0b' },
      { id: 'bath', label: 'बाथ', kind: 'bath', x: 38, y: 55, w: 24, h: 45, color: '#a78bfa' },
      { id: 'baramda', label: 'बरामदा', kind: 'baramda', x: 62, y: 55, w: 38, h: 45, color: '#94a3b8' },
    ],
  },
  {
    id: '2bhk',
    label: '2BHK',
    patch: { plotLengthFt: 50, plotWidthFt: 30, floors: 2, coveragePct: 70, frontSetbackFt: 8, rearSetbackFt: 0, sideSetbackFt: 0, galiDeductionFt: 0 },
    rooms: [
      { id: 'bed1', label: 'बेड 1', kind: 'bed', x: 0, y: 0, w: 42, h: 50, color: '#10b981' },
      { id: 'bed2', label: 'बेड 2', kind: 'bed', x: 42, y: 0, w: 42, h: 50, color: '#34d399' },
      { id: 'bath1', label: 'बाथ 1', kind: 'bath', x: 84, y: 0, w: 16, h: 50, color: '#a78bfa' },
      { id: 'hall', label: 'हॉल', kind: 'hall', x: 0, y: 50, w: 46, h: 50, color: '#38bdf8' },
      { id: 'kitchen', label: 'रसोई', kind: 'kitchen', x: 46, y: 50, w: 24, h: 50, color: '#f59e0b' },
      { id: 'bath2', label: 'बाथ 2', kind: 'bath', x: 70, y: 50, w: 14, h: 50, color: '#c084fc' },
      { id: 'baramda', label: 'बरामदा', kind: 'baramda', x: 84, y: 50, w: 16, h: 50, color: '#94a3b8' },
    ],
  },
  {
    id: '3bhk',
    label: '3BHK',
    patch: { plotLengthFt: 60, plotWidthFt: 35, floors: 2, coveragePct: 75, frontSetbackFt: 10, rearSetbackFt: 0, sideSetbackFt: 0, galiDeductionFt: 0 },
    rooms: [
      { id: 'bed1', label: 'बेड 1', kind: 'bed', x: 0, y: 0, w: 32, h: 45, color: '#10b981' },
      { id: 'bed2', label: 'बेड 2', kind: 'bed', x: 32, y: 0, w: 32, h: 45, color: '#34d399' },
      { id: 'bed3', label: 'बेड 3', kind: 'bed', x: 64, y: 0, w: 36, h: 45, color: '#2dd4bf' },
      { id: 'hall', label: 'हॉल', kind: 'hall', x: 0, y: 45, w: 44, h: 55, color: '#38bdf8' },
      { id: 'kitchen', label: 'रसोई', kind: 'kitchen', x: 44, y: 45, w: 24, h: 55, color: '#f59e0b' },
      { id: 'bath1', label: 'बाथ 1', kind: 'bath', x: 68, y: 45, w: 16, h: 27, color: '#a78bfa' },
      { id: 'bath2', label: 'बाथ 2', kind: 'bath', x: 84, y: 45, w: 16, h: 27, color: '#c084fc' },
      { id: 'baramda', label: 'बरामदा', kind: 'baramda', x: 68, y: 72, w: 32, h: 28, color: '#94a3b8' },
    ],
  },
  {
    id: 'khet_kotha',
    label: 'खेत कोठा + बरामदा',
    patch: { plotLengthFt: 30, plotWidthFt: 20, floors: 1, coveragePct: 100, frontSetbackFt: 0, rearSetbackFt: 0, sideSetbackFt: 0, galiDeductionFt: 0 },
    rooms: [
      { id: 'kotha', label: 'कोठा', kind: 'kotha', x: 0, y: 0, w: 55, h: 60, color: '#f59e0b' },
      { id: 'baramda', label: 'बरामदा', kind: 'baramda', x: 55, y: 0, w: 45, h: 35, color: '#94a3b8' },
      { id: 'kitchen', label: 'रसोई', kind: 'kitchen', x: 55, y: 35, w: 25, h: 30, color: '#fb923c' },
      { id: 'bath', label: 'बाथ', kind: 'bath', x: 80, y: 35, w: 20, h: 30, color: '#a78bfa' },
      { id: 'store', label: 'भंडार', kind: 'store', x: 0, y: 60, w: 55, h: 40, color: '#22d3ee' },
      { id: 'open', label: 'खुला आंगन', kind: 'open', x: 55, y: 65, w: 45, h: 35, color: '#64748b' },
    ],
  },
];

const MAKAN_PRESETS: Array<{
  id: string;
  label: string;
  patch: Partial<MakanState>;
}> = [
  {
    id: 'khet_kamra',
    label: 'खेत कमरा (12×15 ft - 100%)',
    patch: {
      plotLengthFt: 15,
      plotWidthFt: 12,
      floors: 1,
      coveragePct: 100,
      frontSetbackFt: 0,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
    },
  },
  {
    id: 'plot_100gaj',
    label: '100 गज़ (30×30 ft)',
    patch: {
      plotLengthFt: 30,
      plotWidthFt: 30,
      floors: 2,
      coveragePct: 80,
      frontSetbackFt: 5,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
    },
  },
  {
    id: 'plot_150gaj',
    label: '150 गज़ (30×45 ft)',
    patch: {
      plotLengthFt: 45,
      plotWidthFt: 30,
      floors: 2,
      coveragePct: 75,
      frontSetbackFt: 8,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
    },
  },
  {
    id: 'plot_200gaj',
    label: '200 गज़ (30×60 ft)',
    patch: {
      plotLengthFt: 60,
      plotWidthFt: 30,
      floors: 2,
      coveragePct: 75,
      frontSetbackFt: 10,
      rearSetbackFt: 0,
      sideSetbackFt: 0,
      galiDeductionFt: 0,
    },
  },
];

export function MakanPanel({ makan, marlaStd = 272.25, onChange }: MakanPanelProps) {
  const [presetRev, setPresetRev] = useState(0);
  const [roomPresetId, setRoomPresetId] = useState('2bhk');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>('hall');
  const [boqRates, setBoqRates] = useState({
    bricks: 8,
    cement: 400,
    sand: 45,
    aggregate: 55,
    steel: 70,
    tiles: 90,
    paint: 35,
    labor: 350,
  });
  const update = (patch: Partial<MakanState>) => onChange({ ...makan, ...patch });
  const karamFt = getKaramFeet(marlaStd);

  const rearSetbackFt = makan.rearSetbackFt ?? 0;
  const sideSetbackFt = makan.sideSetbackFt ?? 0;
  const galiDeductionFt = makan.galiDeductionFt ?? 0;

  const est = computeDetailedMakanEstimate(
    makan.plotLengthFt,
    makan.plotWidthFt,
    makan.floors,
    makan.coveragePct,
    makan.quality,
    makan.frontSetbackFt,
    rearSetbackFt,
    sideSetbackFt,
    galiDeductionFt,
  );

  const activeRoomPreset = ROOM_PRESETS.find((p) => p.id === roomPresetId) ?? ROOM_PRESETS[1];
  const selectedRoom = activeRoomPreset.rooms.find((r) => r.id === selectedRoomId) ?? activeRoomPreset.rooms[0];
  const roomWft = Math.max(1, (makan.plotWidthFt * selectedRoom.w) / 100);
  const roomHft = Math.max(1, (makan.plotLengthFt * selectedRoom.h) / 100);
  const roomAreaSqFt = roomWft * roomHft;

  const sandTrolleys = est.sandCft / 100;
  const steelQuintal = est.steelKg / 100;
  const tilesSqFt = Math.ceil(est.totalBuiltUpSqFt * 1.15);
  const paintSqFt = Math.ceil(est.totalBuiltUpSqFt * 3.2);

  const boqRows: Array<{
    key: keyof typeof boqRates;
    label: string;
    qty: number;
    unit: string;
    note: string;
  }> = [
    { key: 'bricks', label: 'ईंटें (Bricks)', qty: est.bricks, unit: 'ईंट', note: '9.5 ईंट / ft²' },
    { key: 'cement', label: 'सीमेंट (Cement)', qty: est.cementBags, unit: '50 kg बैग', note: '0.42 बैग / ft²' },
    { key: 'sand', label: 'रेत (Sand)', qty: est.sandCft, unit: 'cft', note: `≈ ${sandTrolleys.toFixed(1)} ट्रॉली (100 cft)` },
    { key: 'aggregate', label: 'बजरी / रोड़ी (Aggregate)', qty: est.aggregateCft, unit: 'cft', note: '1.35 cft / ft²' },
    { key: 'steel', label: 'सरिया (Steel TMT)', qty: est.steelKg, unit: 'kg', note: `≈ ${steelQuintal.toFixed(2)} क्विंटल (1 क्विंटल = 100 kg)` },
    { key: 'tiles', label: 'टाइल्स (Tiles)', qty: tilesSqFt, unit: 'ft²', note: 'फर्श + स्कर्टिंग 1.15×' },
    { key: 'paint', label: 'पेंट / पुट्टी (Paint)', qty: paintSqFt, unit: 'ft²', note: 'दीवार + छत 3.2×' },
    { key: 'labor', label: 'लेबर व फिनिशिंग (Labour)', qty: est.totalBuiltUpSqFt, unit: 'ft²', note: 'मिस्त्री, बढ़ई, प्लंबर, इलेक्ट्रिक' },
  ];

  const boqTotal = boqRows.reduce((sum, row) => sum + row.qty * boqRates[row.key], 0);

  const updateBoqRate = (key: keyof typeof boqRates, val: number) => {
    setBoqRates((prev) => ({ ...prev, [key]: Math.max(0, val) }));
  };

  const applyPreset = (patch: Partial<MakanState>) => {
    update(patch);
    setPresetRev((r) => r + 1);
  };

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden min-w-0">
      {/* 3D House Configuration */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">3D मकान नक्शा व निर्माण बजट</h2>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            {(est.grossPlotSqFt / 9).toFixed(1)} गज़ प्लॉट · शुद्ध {est.floorAreaSqFt} ft²/मंजिल
          </span>
        </div>

        {/* Quick Makan Presets (including 100% coverage Khet Kamra with frontSetback = 0) */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3 text-xs">
          <span className="text-slate-400 font-semibold">तुरंत चुनें:</span>
          {MAKAN_PRESETS.map((preset) => {
            const isActive =
              makan.plotLengthFt === preset.patch.plotLengthFt &&
              makan.plotWidthFt === preset.patch.plotWidthFt &&
              makan.coveragePct === preset.patch.coveragePct &&
              makan.frontSetbackFt === preset.patch.frontSetbackFt;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset.patch)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                  isActive
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#070c14] border-slate-700 text-slate-200 hover:border-slate-500'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Multi-room presets + interactive 3D-style wall/room plan */}
        <div className="mb-3 rounded-xl border border-slate-800 bg-[#070c14] p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
            <span className="text-[11px] font-bold text-slate-300">रूम लेआउट प्रीसेट (1BHK / 2BHK / 3BHK / खेत कोठा)</span>
            <div className="flex flex-wrap gap-1">
              {ROOM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setRoomPresetId(preset.id);
                    setSelectedRoomId(preset.rooms[0].id);
                    applyPreset(preset.patch);
                  }}
                  className={`px-2 py-1 rounded-md text-[10px] font-extrabold border transition-colors cursor-pointer ${
                    roomPresetId === preset.id
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#0f1724] border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px] gap-2 items-start">
            <div className="rounded-lg border border-slate-800 bg-[#060d17] p-1 overflow-hidden">
              <svg
                viewBox="-6 -8 112 116"
                className="w-full h-auto"
                style={{ transform: 'rotateX(12deg) rotateZ(-1.5deg)', transformOrigin: 'center' }}
                role="img"
                aria-label="3D रूम लेआउट"
              >
                <defs>
                  <filter id="roomShadow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0.6" dy="1" stdDeviation="0.6" floodColor="#000" floodOpacity="0.55" />
                  </filter>
                </defs>
                <rect x="0" y="0" width="100" height="100" fill="#0b1b2b" stroke="#475569" strokeWidth="1.8" rx="1.5" filter="url(#roomShadow)" />
                {activeRoomPreset.rooms.map((room) => {
                  const active = room.id === selectedRoom.id;
                  return (
                    <g key={room.id} className="cursor-pointer" onClick={() => setSelectedRoomId(room.id)}>
                      <rect
                        x={room.x + 0.7}
                        y={room.y + 0.7}
                        width={Math.max(0.5, room.w - 1.4)}
                        height={Math.max(0.5, room.h - 1.4)}
                        fill={room.color}
                        fillOpacity={active ? 0.55 : 0.26}
                        stroke={active ? '#f8fafc' : '#0f172a'}
                        strokeWidth={active ? 1.4 : 1}
                        rx="0.6"
                      />
                      <text
                        x={room.x + room.w / 2}
                        y={room.y + room.h / 2 + 0.8}
                        textAnchor="middle"
                        fill={active ? '#ffffff' : '#cbd5e1'}
                        fontSize={Math.min(3.1, Math.max(2.1, room.w / 7))}
                        fontWeight="800"
                      >
                        {room.label}
                      </text>
                    </g>
                  );
                })}
                <text x="4" y="7" fill="#7dd3fc" fontSize="3" fontWeight="800">उत्तर ↑</text>
                <text x="96" y="98" textAnchor="end" fill="#64748b" fontSize="2.5" fontFamily="ui-monospace, monospace">
                  {formatCleanNum(makan.plotWidthFt, 0)} × {formatCleanNum(makan.plotLengthFt, 0)} ft
                </text>
              </svg>
            </div>

            <div className="space-y-1.5">
              <div className="rounded-lg border border-slate-800 bg-[#0f1724] p-2">
                <div className="text-[10px] text-slate-400">चयनित कमरा</div>
                <div className="text-xs font-extrabold text-white">{selectedRoom.label}</div>
                <div className="text-[10px] font-mono text-emerald-300 mt-0.5">
                  {formatCleanNum(roomWft, 1)} × {formatCleanNum(roomHft, 1)} ft
                </div>
                <div className="text-[10px] font-mono text-sky-300">
                  {Math.round(roomAreaSqFt).toLocaleString('en-IN')} ft² · {(roomAreaSqFt / 9).toFixed(1)} गज़
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[9px]">
                {activeRoomPreset.rooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoomId(room.id)}
                    className={`text-left px-1.5 py-1 rounded border transition-colors cursor-pointer ${
                      room.id === selectedRoom.id
                        ? 'border-white/60 bg-slate-800 text-white'
                        : 'border-slate-800 bg-[#0f1724] text-slate-300'
                    }`}
                  >
                    <span className="inline-block w-1.5 h-1.5 rounded-sm mr-1" style={{ backgroundColor: room.color }} />
                    {room.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          <div className="min-w-0 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400">
              प्लॉट गहराई / लंबाई (फुट)
            </label>
            <NumericInput
              ariaLabel="प्लॉट गहराई या लंबाई (फुट)"
              value={makan.plotLengthFt}
              min={6}
              max={300}
              syncKey={presetRev}
              onChangeValue={(val) => update({ plotLengthFt: Math.max(6, val) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            <MultiUnitStrip feet={makan.plotLengthFt} karamFt={karamFt} compact />
          </div>
          <div className="min-w-0 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-400">
              प्लॉट फ्रंट / चौड़ाई (फुट)
            </label>
            <NumericInput
              ariaLabel="प्लॉट फ्रंट या चौड़ाई (फुट)"
              value={makan.plotWidthFt}
              min={6}
              max={300}
              syncKey={presetRev}
              onChangeValue={(val) => update({ plotWidthFt: Math.max(6, val) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
            <MultiUnitStrip feet={makan.plotWidthFt} karamFt={karamFt} compact />
          </div>
        </div>

        {/* Floors Selector */}
        <div className="mb-3">
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            मंजिल की संख्या (3D लाइव अपडेट)
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {[1, 2, 3, 4].map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => update({ floors: f })}
                className={`py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  makan.floors === f
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-[#070c14] border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {f} मंजिल
              </button>
            ))}
          </div>
        </div>

        {/* Coverage, Setbacks & Gali Deduction */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3 pt-2 border-t border-slate-800/80">
          <div className="min-w-0">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400 font-semibold">अधिकतम कवर्ड एरिया</span>
              <span className="font-mono font-bold text-emerald-400">{makan.coveragePct}%</span>
            </div>
            <input
              type="range"
              min={55}
              max={100}
              step={5}
              value={makan.coveragePct}
              onChange={(e) => update({ coveragePct: Number(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-400 font-semibold">फ्रंट आंगन (सेटबैक)</span>
              <span className="font-mono font-bold text-sky-400">{makan.frontSetbackFt} ft</span>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={1}
              value={makan.frontSetbackFt}
              onChange={(e) => update({ frontSetbackFt: Number(e.target.value) })}
              className="w-full accent-sky-500 cursor-pointer"
            />
            {makan.frontSetbackFt > 0 && (
              <MultiUnitStrip feet={makan.frontSetbackFt} karamFt={karamFt} compact />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3">
          <div className="min-w-0 space-y-1">
            <label className="block text-[11px] font-semibold text-amber-300">
              गली कटौती (फुट)
            </label>
            <NumericInput
              ariaLabel="गली कटौती (फुट)"
              value={galiDeductionFt}
              min={0}
              max={25}
              emitZeroOnEmpty
              syncKey={presetRev}
              onChangeValue={(val) => update({ galiDeductionFt: Math.max(0, Math.min(25, val)) })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-amber-200 focus:border-amber-400 focus:outline-none"
            />
            {galiDeductionFt > 0 && (
              <MultiUnitStrip feet={galiDeductionFt} karamFt={karamFt} compact />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <label className="block text-[11px] font-semibold text-slate-400">
              पीछे सेटबैक (फुट)
            </label>
            <NumericInput
              ariaLabel="पीछे सेटबैक (फुट)"
              value={rearSetbackFt}
              min={0}
              max={15}
              emitZeroOnEmpty
              syncKey={presetRev}
              onChangeValue={(val) => update({ rearSetbackFt: Math.max(0, Math.min(15, val)) })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
            />
            {rearSetbackFt > 0 && (
              <MultiUnitStrip feet={rearSetbackFt} karamFt={karamFt} compact />
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <label className="block text-[11px] font-semibold text-slate-400">
              साइड सेटबैक (फुट)
            </label>
            <NumericInput
              ariaLabel="साइड सेटबैक (फुट)"
              value={sideSetbackFt}
              min={0}
              max={15}
              emitZeroOnEmpty
              syncKey={presetRev}
              onChangeValue={(val) => update({ sideSetbackFt: Math.max(0, Math.min(15, val)) })}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-sky-400 focus:outline-none"
            />
            {sideSetbackFt > 0 && (
              <MultiUnitStrip feet={sideSetbackFt} karamFt={karamFt} compact />
            )}
          </div>
        </div>

        {/* Construction Quality Tier */}
        <div className="mb-3">
          <label className="block text-xs font-semibold text-slate-400 mb-1.5">
            निर्माण श्रेणी (मटेरियल + लेबर रेट)
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'standard', label: 'साधारण', rate: '₹1,450/ft²' },
                { id: 'medium', label: 'मीडियम', rate: '₹1,850/ft²' },
                { id: 'luxury', label: 'लग्ज़री', rate: '₹2,400/ft²' },
              ] as Array<{ id: HouseQuality; label: string; rate: string }>
            ).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => update({ quality: q.id })}
                className={`p-2 rounded-lg text-center transition-colors cursor-pointer ${
                  makan.quality === q.id
                    ? 'bg-emerald-500/20 border border-emerald-500 text-emerald-300'
                    : 'bg-[#070c14] border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                <div className="text-xs font-bold">{q.label}</div>
                <div className="text-[10px] font-mono opacity-80 mt-0.5">{q.rate}</div>
              </button>
            ))}
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-2 border-t border-slate-800">
          <input
            type="checkbox"
            checked={makan.hasMumty}
            onChange={(e) => update({ hasMumty: e.target.checked })}
            className="accent-emerald-500 w-4 h-4 rounded"
          />
          <span>छत पर सीढ़ी ममटी व पानी की टंकी शामिल करें</span>
        </label>
      </div>

      {/* Floor-wise Covered Area Breakdown */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-800">
          <h3 className="text-xs font-bold text-emerald-400">
            मंजिल-वार कवर्ड एरिया तालिका (Floor-wise Breakdown)
          </h3>
          <span className="text-[11px] font-mono tabular-nums text-slate-400">
            खुला / सेटबैक: {est.setbackOpenSqFt.toLocaleString('en-IN')} ft²
            {est.galiDeductionSqFt > 0
              ? ` · गली कटौती: ${Math.round(est.galiDeductionSqFt)} ft²`
              : ''}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[11px] text-slate-400 border-b border-slate-800">
                <th className="py-1.5 text-left font-semibold">मंजिल</th>
                <th className="py-1.5 text-right font-semibold">कवर्ड (ft²)</th>
                <th className="py-1.5 text-right font-semibold">वर्ग गज़</th>
                <th className="py-1.5 text-right font-semibold">लागत</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {est.floorRows.map((row) => (
                <tr key={row.floorIndex}>
                  <td className="py-1.5 text-slate-200 font-medium">{row.labelHi}</td>
                  <td className="py-1.5 text-right font-mono tabular-nums text-slate-100">
                    {row.coveredSqFt.toLocaleString('en-IN')}
                  </td>
                  <td className="py-1.5 text-right font-mono tabular-nums text-sky-300">
                    {row.coveredGaj.toFixed(1)}
                  </td>
                  <td className="py-1.5 text-right font-mono tabular-nums font-bold text-emerald-400">
                    {formatINR(row.estimatedCost)}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#070c14]/70 font-bold">
                <td className="py-2 text-slate-100">कुल ({makan.floors} मंजिल)</td>
                <td className="py-2 text-right font-mono tabular-nums text-white">
                  {est.totalBuiltUpSqFt.toLocaleString('en-IN')} ft²
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-sky-300">
                  {(est.totalBuiltUpSqFt / 9).toFixed(1)} गज़
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-emerald-400">
                  {formatINR(est.totalCost)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Civil Engineering Material & Cost Table */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-800">
          <h3 className="text-xs font-bold text-amber-400">मकान निर्माण सामग्री व बजट विवरण</h3>
          <span className="text-xs font-mono tabular-nums font-bold text-emerald-400">
            {formatINR(est.totalCost)}
          </span>
        </div>

        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-800/80">
            <tr>
              <td className="py-2 text-slate-400">कुल निर्मित क्षेत्र (Built-up Area)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {est.totalBuiltUpSqFt.toLocaleString('en-IN')} ft² ({makan.floors} ×{' '}
                {est.floorAreaSqFt} ft²)
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">सीमेंट (50 kg बैग)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {est.cementBags.toLocaleString('en-IN')} कट्टे
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">सरिया / स्टील (TMT)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {est.steelKg.toLocaleString('en-IN')} kg ({est.steelTons.toFixed(2)} टन)
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">ईंटें (अव्वल लाल ईंट)</td>
              <td className="py-2 text-right font-mono tabular-nums font-bold text-slate-100">
                {est.bricks.toLocaleString('en-IN')} ईंट
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">रेत (Sand) · बजरी / रोड़ी</td>
              <td className="py-2 text-right font-mono tabular-nums font-semibold text-slate-200">
                {est.sandCft.toLocaleString('en-IN')} · {est.aggregateCft.toLocaleString('en-IN')}{' '}
                cft
              </td>
            </tr>
            <tr>
              <td className="py-2 text-slate-400">मटेरियल अनुमान · लेबर व फिनिशिंग</td>
              <td className="py-2 text-right font-mono tabular-nums font-semibold text-amber-300">
                {formatINR(est.materialCost)} · {formatINR(est.laborAndFinishing)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Editable-rate detailed BOQ (Bricks, Cement, Sand, Aggregate, Steel, Tiles, Paint, Labour) */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2 border-b border-slate-800">
          <div>
            <h3 className="text-xs font-bold text-amber-400">विस्तृत BOQ · मटेरियल व लेबर (दरें संपादित करें)</h3>
            <p className="text-[10px] text-slate-400 mt-0.5">
              ईंट, सीमेंट, रेत/ट्रॉली, बजरी, सरिया (kg/क्विंटल), टाइल्स, पेंट व लेबर — हर दर बदलते ही कुल तुरंत अपडेट
            </p>
          </div>
          <span className="text-sm font-mono tabular-nums font-extrabold text-emerald-400">
            {formatINR(boqTotal)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-[11px]">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-1.5 text-left font-semibold">मद (Item)</th>
                <th className="py-1.5 text-right font-semibold">मात्रा</th>
                <th className="py-1.5 text-right font-semibold">दर (₹)</th>
                <th className="py-1.5 text-right font-semibold">राशि</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {boqRows.map((row) => (
                <tr key={row.key} className="hover:bg-slate-800/20">
                  <td className="py-1.5 pr-2">
                    <div className="font-bold text-slate-200">{row.label}</div>
                    <div className="text-[9.5px] text-slate-500">{row.note}</div>
                  </td>
                  <td className="py-1.5 text-right font-mono tabular-nums text-slate-100">
                    {Math.round(row.qty).toLocaleString('en-IN')}
                    <span className="text-[9.5px] text-slate-500"> {row.unit}</span>
                  </td>
                  <td className="py-1.5 pl-2">
                    <NumericInput
                      ariaLabel={`${row.label} दर`}
                      value={boqRates[row.key]}
                      allowDecimal={false}
                      maxDecimals={0}
                      min={0}
                      max={1_000_000}
                      emitZeroOnEmpty
                      onChangeValue={(val) => updateBoqRate(row.key, val)}
                      className="w-20 ml-auto px-2 py-1 rounded-md bg-[#070c14] border border-slate-700 text-xs font-mono font-bold text-amber-200 text-right focus:border-amber-400 focus:outline-none"
                    />
                  </td>
                  <td className="py-1.5 text-right font-mono tabular-nums font-bold text-emerald-300">
                    {formatINR(row.qty * boqRates[row.key])}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#070c14]/80 font-bold">
                <td className="py-2 text-slate-100">कुल BOQ (मटेरियल + लेबर)</td>
                <td className="py-2 text-right text-[10px] text-slate-400">
                  {est.totalBuiltUpSqFt.toLocaleString('en-IN')} ft²
                </td>
                <td className="py-2 text-right text-[10px] text-slate-400">
                  ₹ {Math.round(boqTotal / Math.max(1, est.totalBuiltUpSqFt)).toLocaleString('en-IN')}/ft²
                </td>
                <td className="py-2 text-right font-mono tabular-nums text-emerald-400">
                  {formatINR(boqTotal)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-2 pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[10px]">
          <span className="text-slate-400">
            ऑल-इन बजट (श्रेणी दर {formatINR(est.ratePerSqFt)}/ft²):{' '}
            <span className="font-mono font-bold text-slate-200">{formatINR(est.totalCost)}</span>
          </span>
          <span className={boqTotal > est.totalCost ? 'text-amber-300' : 'text-emerald-300'}>
            अंतर: {boqTotal > est.totalCost ? '+' : boqTotal < est.totalCost ? '−' : ''}
            {formatINR(Math.abs(boqTotal - est.totalCost))} (BOQ बनाम ऑल-इन)
          </span>
        </div>
      </div>
    </div>
  );
}
