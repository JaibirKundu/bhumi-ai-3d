import { useRef, useState } from 'react';

export interface UniversalLand3DProps {
  areaSqFt?: number;
  lengthFt?: number;
  widthFt?: number;
  karamFt?: number;
  title?: string;
  mode?: 'plot' | 'rod';
}

function clean(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return '0';
  return Number(value.toFixed(digits)).toString();
}

/** Lightweight, offline-friendly CSS 3D plot / graduated Patwari rod. Drag to rotate. */
export function UniversalLand3D({
  areaSqFt = 272.25,
  lengthFt,
  widthFt,
  karamFt = 5.5,
  title = 'लाइव 3D नाप मॉडल',
  mode = 'plot',
}: UniversalLand3DProps) {
  const [rotation, setRotation] = useState({ x: 58, y: -34 });
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const hasDimensions = (lengthFt ?? 0) > 0 && (widthFt ?? 0) > 0;
  const rawL = hasDimensions ? lengthFt! : Math.sqrt(Math.max(1, areaSqFt) * 1.15);
  const rawW = hasDimensions ? widthFt! : Math.max(1, areaSqFt) / rawL;
  const l = Math.max(rawL, rawW);
  const w = Math.min(rawL, rawW);
  const rodLength = Math.max(0, lengthFt ?? 0);
  const sideLabel = (feet: number) => `${clean(feet / karamFt)} करम · ${clean(feet)} फुट · ${clean(feet / 3)} गज़`;
  const startDrag = (x: number, y: number) => { drag.current = { x, y, moved: false }; };
  const moveDrag = (x: number, y: number) => {
    if (!drag.current) return;
    const dx = x - drag.current.x;
    const dy = y - drag.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 1) drag.current.moved = true;
    setRotation((prev) => ({ x: Math.max(12, Math.min(78, prev.x - dy * 0.45)), y: prev.y + dx * 0.55 }));
    drag.current = { x, y, moved: drag.current.moved };
  };

  return (
    <section className="w-full rounded-xl border border-emerald-500/30 bg-[#08121b] p-3 sm:p-4" aria-label={title}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="text-xs font-extrabold text-emerald-300">{mode === 'rod' ? '3D गट्ठा / फीता पैमाना' : title}</div>
        <div className="text-[10px] text-slate-500">घुमाने के लिए खींचें</div>
      </div>
      {mode === 'rod' ? (
        <div
          className="relative flex h-28 touch-none items-center overflow-hidden rounded-lg border border-slate-800 bg-[linear-gradient(180deg,#0b1722,#101d28)] px-4"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); startDrag(e.clientX, e.clientY); }}
          onPointerMove={(e) => moveDrag(e.clientX, e.clientY)}
          onPointerUp={() => { drag.current = null; }}
          style={{ perspective: 700 }}
        >
          <div className="relative h-10 w-full rounded-md border border-amber-300/60 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700 shadow-[0_8px_24px_rgba(245,158,11,.2)] transition-transform duration-100" style={{ transform: `rotateX(${rotation.x - 35}deg) rotateY(${rotation.y * 0.12}deg)` }}>
            <div className="absolute inset-x-0 top-0 h-5" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 9px, #422006 10px 11px, transparent 12px 19px, #422006 20px 22px, transparent 23px 39px, #422006 40px 42px)' }} />
            <div className="absolute inset-x-2 top-5 flex justify-between text-[9px] font-black text-amber-950"><span>0</span><span>1 ft</span><span>2 ft</span><span>3 ft</span></div>
          </div>
          <div className="pointer-events-none absolute bottom-1 left-3 right-3 flex justify-between text-[10px] font-mono text-sky-200">
            <span>{clean(rodLength)} फुट</span><span>{clean(rodLength * 12)} इंच</span><span>{clean(rodLength / karamFt)} करम</span><span>{clean(rodLength / 3)} गज़</span>
          </div>
          <div className="pointer-events-none absolute right-3 top-2 text-[9px] text-slate-400">{clean(rodLength / 3.280839895)} मी · {clean(rodLength * 30.48)} सेमी</div>
        </div>
      ) : (
        <div
          className="relative flex h-52 touch-none items-center justify-center overflow-hidden rounded-lg border border-slate-800 bg-[radial-gradient(ellipse_at_50%_80%,#183326,#0b1722_66%)]"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); startDrag(e.clientX, e.clientY); }}
          onPointerMove={(e) => moveDrag(e.clientX, e.clientY)}
          onPointerUp={() => { drag.current = null; }}
          style={{ perspective: 800 }}
        >
          <div className="absolute right-4 top-3 flex flex-col items-center text-emerald-300"><span className="text-xl leading-none">↑</span><span className="text-[10px] font-black">उत्तर N</span></div>
          <div className="relative h-28 w-[min(60%,300px)] transition-transform duration-100" style={{ transformStyle: 'preserve-3d', transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)` }}>
            <div className="absolute inset-0 rounded-sm border-2 border-emerald-200/90 bg-gradient-to-br from-emerald-400/80 via-emerald-700/80 to-green-950/90 shadow-[0_0_24px_rgba(16,185,129,.25)]" />
            <div className="absolute inset-0 grid grid-cols-6 grid-rows-4 opacity-20" style={{ transform: 'translateZ(1px)' }}>{Array.from({ length: 24 }, (_, i) => <span key={i} className="border border-emerald-100" />)}</div>
            {[[0,0],[100,0],[0,100],[100,100]].map(([x,y]) => <span key={`${x}-${y}`} className="absolute z-10 h-3 w-3 rounded-full border border-white bg-amber-300 shadow-[0_0_12px_4px_rgba(250,204,21,.75)]" style={{ left: `${x}%`, top: `${y}%`, transform: 'translate(-50%,-50%) translateZ(8px)' }} />)}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded bg-slate-950/80 px-2 py-1 text-center text-[10px] font-bold text-white" style={{ transform: 'translate(-50%,-50%) translateZ(12px)' }}>{clean(areaSqFt, 1)} ft²</div>
          </div>
          <div className="pointer-events-none absolute bottom-2 left-2 right-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[9px] font-mono text-sky-100 sm:text-[10px]">
            <span>उत्तर: {sideLabel(l)}</span><span className="text-right">दक्षिण: {sideLabel(l)}</span>
            <span>पश्चिम: {sideLabel(w)}</span><span className="text-right">पूर्व: {sideLabel(w)}</span>
          </div>
        </div>
      )}
    </section>
  );
}
