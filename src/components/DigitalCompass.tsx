import { useEffect, useRef, useState } from 'react';
import { Compass, ChevronDown, ChevronUp, RotateCw, Smartphone } from 'lucide-react';
import { formatCleanNum, getCompassEdgeDirs } from '../utils/batwaraMath';

interface DigitalCompassProps {
  rotationDeg: number;
  onRotate90: () => void;
  karamFt: number;
  fieldLengthFt?: number;
  fieldWidthFt?: number;
}

interface OrientationEventWithWebkitHeading extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

interface DeviceOrientationEventIOS {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

const DIRECTIONS = [
  { label: 'उत्तर N', short: 'N', deg: 0 },
  { label: 'ईशान NE', short: 'NE', deg: 45 },
  { label: 'पूर्व E', short: 'E', deg: 90 },
  { label: 'आग्नेय SE', short: 'SE', deg: 135 },
  { label: 'दक्षिण S', short: 'S', deg: 180 },
  { label: 'नैऋत्य SW', short: 'SW', deg: 225 },
  { label: 'पश्चिम W', short: 'W', deg: 270 },
  { label: 'वायव्य NW', short: 'NW', deg: 315 },
];

const normalizeHeading = (heading: number) => ((heading % 360) + 360) % 360;

function getHeadingDirectionHi(deg: number): string {
  const norm = normalizeHeading(deg);
  if (norm >= 337.5 || norm < 22.5) return 'उत्तर (N)';
  if (norm < 67.5) return 'उत्तर-पूर्व (NE)';
  if (norm < 112.5) return 'पूर्व (E)';
  if (norm < 157.5) return 'दक्षिण-पूर्व (SE)';
  if (norm < 202.5) return 'दक्षिण (S)';
  if (norm < 247.5) return 'दक्षिण-पश्चिम (SW)';
  if (norm < 292.5) return 'पश्चिम (W)';
  return 'उत्तर-पश्चिम (NW)';
}

function circularBlend(previous: number | null, next: number, amount = 0.18) {
  if (previous === null) return next;
  const delta = ((next - previous + 540) % 360) - 180;
  return normalizeHeading(previous + delta * amount);
}

export function DigitalCompass({
  rotationDeg,
  onRotate90,
  karamFt,
  fieldLengthFt,
  fieldWidthFt,
}: DigitalCompassProps) {
  const [sensorActive, setSensorActive] = useState(false);
  const [sensorHeading, setSensorHeading] = useState<number | null>(null);
  const [sensorMsg, setSensorMsg] = useState<string | null>(null);
  const [sensorMissing, setSensorMissing] = useState(false);
  const [offsetDeg, setOffsetDeg] = useState(0);
  const [manualHeading, setManualHeading] = useState(rotationDeg);
  const [sunMode, setSunMode] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const dialRef = useRef<HTMLDivElement>(null);
  const absoluteEventSeen = useRef(false);

  useEffect(() => {
    setManualHeading(rotationDeg);
  }, [rotationDeg]);

  useEffect(() => {
    if (!sensorActive) return;

    let receivedHeading = false;
    let absoluteReceivedAt: number | null = null;
    let fallbackTimer: number;
    let absoluteFallbackTimer: number;

    const publishHeading = (heading: number) => {
      receivedHeading = true;
      setSensorMissing(false);
      setSensorMsg(null);
      setSensorHeading((previous) => circularBlend(previous, normalizeHeading(heading + offsetDeg)));
    };

    const handleAbsoluteOrientation = (event: Event) => {
      const ev = event as DeviceOrientationEvent;
      if (typeof ev.alpha !== 'number' || !Number.isFinite(ev.alpha)) return;
      absoluteEventSeen.current = true;
      absoluteReceivedAt = Date.now();
      // Absolute Android orientation is referenced to magnetic north.
      if (ev.absolute === true) {
        publishHeading((360 - ev.alpha) % 360);
      } else {
        // Some WebViews dispatch the absolute event name but omit the absolute flag.
        publishHeading((360 - ev.alpha) % 360);
      }
    };

    const handleRelativeOrientation = (event: Event) => {
      const ev = event as OrientationEventWithWebkitHeading;
      // Do not let a relative sample overwrite a reliable absolute Android sample.
      if (absoluteReceivedAt !== null && Date.now() - absoluteReceivedAt < 1500) return;
      const webkitHeading = ev.webkitCompassHeading;
      if (typeof webkitHeading === 'number' && Number.isFinite(webkitHeading)) {
        publishHeading(webkitHeading);
      } else if (typeof ev.alpha === 'number' && Number.isFinite(ev.alpha)) {
        publishHeading((360 - ev.alpha) % 360);
      }
    };

    // Register the Android magnetic-north event first; generic orientation is a fallback.
    window.addEventListener('deviceorientationabsolute', handleAbsoluteOrientation, true);
    window.addEventListener('deviceorientation', handleRelativeOrientation, true);

    absoluteFallbackTimer = window.setTimeout(() => {
      if (!absoluteEventSeen.current) {
        // Relative/iOS orientation may still work; it remains a lower-priority fallback.
        absoluteReceivedAt = null;
      }
    }, 500);

    fallbackTimer = window.setTimeout(() => {
      if (!receivedHeading) {
        setSensorMissing(true);
        setSensorMsg('ℹ️ इस फोन में कंपास सेंसर नहीं है — सूर्य / मैन्युअल मोड चालू');
      }
    }, 1500);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(absoluteFallbackTimer);
      window.removeEventListener('deviceorientationabsolute', handleAbsoluteOrientation, true);
      window.removeEventListener('deviceorientation', handleRelativeOrientation, true);
    };
  }, [sensorActive, offsetDeg]);

  const handleToggleSensor = async () => {
    if (sensorActive) {
      setSensorActive(false);
      setSensorHeading(null);
      setSensorMissing(false);
      setSensorMsg(null);
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorMissing(true);
      setSensorMsg('ℹ️ इस फोन में कंपास सेंसर नहीं है — सूर्य / मैन्युअल मोड चालू');
      return;
    }

    try {
      const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationEventIOS;
      if (typeof DOE.requestPermission === 'function') {
        const permission = await DOE.requestPermission();
        if (permission !== 'granted') {
          setSensorMsg('कंपास सेंसर अनुमति नहीं मिली — सूर्य / मैन्युअल मोड इस्तेमाल करें।');
          return;
        }
      }
      absoluteEventSeen.current = false;
      setSensorMissing(false);
      setSensorMsg('सेंसर खोज रहे हैं… फ़ोन को धीरे-धीरे घुमाएं।');
      setSensorActive(true);
    } catch {
      setSensorMissing(true);
      setSensorMsg('ℹ️ इस फोन में कंपास सेंसर नहीं है — सूर्य / मैन्युअल मोड चालू');
    }
  };

  const handleDialPointer = (event: React.PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const dx = event.clientX - (bounds.left + bounds.width / 2);
    const dy = event.clientY - (bounds.top + bounds.height / 2);
    // Dial's top is North (0°); clockwise touch movement selects compass bearing.
    setManualHeading(normalizeHeading((Math.atan2(dx, -dy) * 180) / Math.PI));
    setSunMode(false);
    if (event.type === 'pointerdown') event.currentTarget.setPointerCapture(event.pointerId);
  };

  const alignToSun = () => {
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    // Broad local-time approximation for India; it is not an astronomical sun-position fix.
    let approximateSunBearing: number;
    if (hour >= 6 && hour < 11) approximateSunBearing = 90;
    else if (hour >= 11 && hour < 14) approximateSunBearing = 180;
    else if (hour >= 14 && hour < 19) approximateSunBearing = 270;
    else {
      setSensorMsg('सूर्य दिशा का अनुमान अभी उपलब्ध नहीं है; दिन में सूर्य / मैन्युअल डायल आज़माएं।');
      return;
    }

    // User points the phone toward the sun, then locks the corresponding approximate bearing.
    setManualHeading(approximateSunBearing);
    setSensorHeading(null);
    setSensorActive(false);
    setSensorMissing(false);
    setSunMode(true);
    setSensorMsg(`सूर्य का अनुमानित रुख ${getHeadingDirectionHi(approximateSunBearing)} है — सटीक दिशा के लिए मैन्युअल डायल से मिलाएं।`);
  };

  const displayAngle = normalizeHeading(
    sensorActive && sensorHeading !== null ? sensorHeading : manualHeading,
  );
  // Use the live/fine-tuned bearing for the compass and for Killa edge labels alike.
  const edgeDirs = getCompassEdgeDirs(displayAngle);
  const eastWestKilla = edgeDirs.isSwapped
    ? { ft: 198, karam: 36, gaj: 66 }
    : { ft: 220, karam: 40, gaj: 73.33 };
  const northSouthKilla = edgeDirs.isSwapped
    ? { ft: 220, karam: 40, gaj: 73.33 }
    : { ft: 198, karam: 36, gaj: 66 };

  if (!expanded) {
    return (
      <section className="w-full max-w-full overflow-hidden bg-[#0f1724] border border-slate-800 rounded-xl px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-expanded={false}
            className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
          >
            <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="text-[11px] sm:text-xs font-bold text-slate-100 truncate">
              दिशा-सूचक कंपास
            </span>
            <span className="font-mono text-[11px] font-bold text-emerald-400 whitespace-nowrap">
              {Math.round(displayAngle)}° {getHeadingDirectionHi(displayAngle)}
            </span>
            <span className="hidden md:inline text-[10px] text-slate-400 truncate">
              पूर्व-पश्चिम {eastWestKilla.ft} फुट · उत्तर-दक्षिण {northSouthKilla.ft} फुट
            </span>
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRotate90}
              title="किल्ला दिशा 90° घुमाएं"
              className="p-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/60 text-sky-200 transition-colors cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setExpanded(true)}
              aria-expanded={false}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 hover:border-emerald-400/70 text-[11px] font-bold text-slate-200 transition-colors cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
              <span>खोलें</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="w-full max-w-full overflow-hidden bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center rounded-full bg-[#070c14] border border-slate-700/90">
            <svg
              viewBox="0 0 80 80"
              className="w-12 h-12 transition-transform duration-150 ease-out"
              style={{ transform: `rotate(${-displayAngle}deg)` }}
              aria-label="दिशा-सूचक कंपास"
            >
              <circle cx="40" cy="40" r="36" fill="none" stroke="#1e293b" strokeWidth="1.5" />
              <circle cx="40" cy="40" r="28" fill="none" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
              <polygon points="40,14 45,40 40,35 35,40" fill="#ef4444" />
              <polygon points="40,66 45,40 40,45 35,40" fill="#94a3b8" />
              <circle cx="40" cy="40" r="3" fill="#f8fafc" />
              <text x="40" y="11" textAnchor="middle" fill="#34d399" fontSize="9.5" fontWeight="900">N</text>
              <text x="40" y="76" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="800">S</text>
              <text x="72" y="43" textAnchor="middle" fill="#fbbf24" fontSize="8.5" fontWeight="800">E</text>
              <text x="8" y="43" textAnchor="middle" fill="#38bdf8" fontSize="8.5" fontWeight="800">W</text>
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-slate-100">दिशा-सूचक कंपास व किल्ले की असली दिशा नाप</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums mt-0.5">
              <span className="text-emerald-400 font-bold">{Math.round(displayAngle)}° {getHeadingDirectionHi(displayAngle)}</span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300 font-sans">
                {sensorActive && sensorHeading !== null
                  ? 'लाइव चुंबकीय सेंसर सक्रिय'
                  : sunMode
                    ? 'सूर्य दिशा अनुमान (मैन्युअल मोड)'
                    : 'मैन्युअल कंपास दिशा'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleSensor}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${sensorActive ? 'bg-emerald-500 text-slate-950 border-emerald-400' : 'bg-[#070c14] text-slate-200 border-slate-700 hover:border-emerald-400/70'}`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>{sensorActive ? 'सेंसर बंद करें' : 'कंपास चालू करें (Live Sensor)'}</span>
          </button>
          <button
            type="button"
            onClick={onRotate90}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/60 text-sky-200 text-[11px] font-extrabold transition-colors cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5 shrink-0" />
            <span>किल्ला दिशा घुमाएं (Rotate 90°)</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded(false)}
            aria-expanded
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#070c14] border border-slate-700 hover:border-emerald-400/70 text-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5 shrink-0" />
            <span>छिपाएं</span>
          </button>
        </div>
      </div>

      {sensorMsg && (
        <div role="status" className={`text-[11px] rounded-md px-2.5 py-1.5 border ${sensorMissing ? 'text-amber-200 bg-amber-950/45 border-amber-700/60' : 'text-slate-200 bg-slate-900/70 border-slate-700'}`}>
          {sensorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-slate-900/60 border border-slate-800 px-2.5 py-2">
        <span className="text-[11px] font-bold text-amber-200">कैलिब्रेट (8 आकार में फोन घुमाएं)</span>
        <label className="flex min-w-[210px] flex-1 items-center gap-2 text-[10px] text-slate-300">
          <span>−</span>
          <input
            aria-label="कंपास ऑफ़सेट fine-tune"
            type="range"
            min="-30"
            max="30"
            step="1"
            value={offsetDeg}
            onChange={(event) => setOffsetDeg(Number(event.target.value))}
            className="h-1.5 flex-1 accent-emerald-400"
          />
          <span>+</span>
          <span className="w-12 text-right font-mono tabular-nums">{offsetDeg > 0 ? '+' : ''}{offsetDeg}°</span>
        </label>
        <span className="text-[10px] text-slate-500">स्थानीय चुंबकीय हस्तक्षेप के लिए ±30°</span>
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-lg border border-slate-800 bg-[#090f19] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-extrabold text-slate-100">सूर्य से दिशा पहचानें (Sun Compass — बिना सेंसर काम करे)</h3>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-400">सुबह ≈ पूर्व · दोपहर ≈ दक्षिण · शाम ≈ पश्चिम। फोन को सूर्य की तरफ़ करके मिलाएं। समय-आधारित अनुमान केवल मोटा संकेत है।</p>
            </div>
            <button type="button" onClick={alignToSun} className="shrink-0 rounded-lg border border-amber-500/50 bg-amber-500/10 px-2.5 py-2 text-[11px] font-bold text-amber-100 hover:bg-amber-500/20">
              सूरज की तरफ़ मिलाएं
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#090f19] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-extrabold text-slate-100">मैन्युअल कंपास — एक उंगली से घुमाएं</h3>
            <span className="text-[10px] text-slate-400">डायल पर touch / drag करें</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <div
              ref={dialRef}
              role="slider"
              aria-label="मैन्युअल दिशा डायल"
              aria-valuemin={0}
              aria-valuemax={359}
              aria-valuenow={Math.round(displayAngle)}
              tabIndex={0}
              onPointerDown={handleDialPointer}
              onPointerMove={(event) => { if (event.buttons > 0) handleDialPointer(event); }}
              onKeyDown={(event) => {
                if (event.key === 'ArrowLeft') setManualHeading((value) => normalizeHeading(value - 5));
                if (event.key === 'ArrowRight') setManualHeading((value) => normalizeHeading(value + 5));
              }}
              className="relative h-28 w-28 shrink-0 touch-none select-none rounded-full border border-slate-600 bg-slate-950 cursor-crosshair"
            >
              <div className="absolute inset-2 rounded-full border border-dashed border-slate-700" />
              <div className="absolute inset-0 transition-transform duration-150 ease-out" style={{ transform: `rotate(${-displayAngle}deg)` }}>
                <span className="absolute left-1/2 top-1 -translate-x-1/2 text-[10px] font-black text-emerald-300">N</span>
                <span className="absolute right-1 top-1/2 -translate-y-1/2 text-[9px] font-bold text-amber-300">E</span>
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10px] font-black text-slate-300">S</span>
                <span className="absolute left-1 top-1/2 -translate-y-1/2 text-[9px] font-bold text-sky-300">W</span>
                <span className="absolute left-1/2 top-1/2 h-10 w-0.5 -translate-x-1/2 -translate-y-full rounded bg-red-500 origin-bottom" />
              </div>
              <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
            </div>
            <div className="flex flex-1 flex-wrap gap-1">
              {DIRECTIONS.map((direction) => (
                <button
                  key={direction.short}
                  type="button"
                  onClick={() => { setManualHeading(direction.deg); setSunMode(false); }}
                  aria-pressed={Math.round(displayAngle / 45) % 8 === direction.deg / 45}
                  className={`rounded-md border px-2 py-1 text-[10px] font-bold transition-colors ${Math.round(displayAngle / 45) % 8 === direction.deg / 45 ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200' : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'}`}
                >{direction.label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-800/90 text-xs">
        <div className="bg-[#070c14] border border-sky-900/60 rounded-lg px-2.5 py-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-sky-300">
            <span>पूर्व से पश्चिम (East ↔ West)</span>
            <span className="text-[10px] font-mono text-slate-400">मुरब्बाबंदी मानक</span>
          </div>
          <div className="font-mono tabular-nums font-extrabold text-slate-100 mt-0.5 break-words">{eastWestKilla.ft} फुट <span className="text-sky-300">({eastWestKilla.karam} करम</span> / <span className="text-amber-300">{eastWestKilla.gaj} गज़)</span></div>
          {fieldLengthFt && fieldWidthFt && <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">सक्रिय खेत: {formatCleanNum(edgeDirs.isSwapped ? fieldWidthFt : fieldLengthFt, 1)} फुट ({formatCleanNum((edgeDirs.isSwapped ? fieldWidthFt : fieldLengthFt) / karamFt, 1)} करम)</div>}
        </div>
        <div className="bg-[#070c14] border border-emerald-900/60 rounded-lg px-2.5 py-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-emerald-300">
            <span>उत्तर से दक्षिण (North ↔ South)</span>
            <span className="text-[10px] font-mono text-slate-400">मुरब्बाबंदी मानक</span>
          </div>
          <div className="font-mono tabular-nums font-extrabold text-slate-100 mt-0.5 break-words">{northSouthKilla.ft} फुट <span className="text-emerald-300">({northSouthKilla.karam} करम</span> / <span className="text-amber-300">{northSouthKilla.gaj} गज़)</span></div>
          {fieldLengthFt && fieldWidthFt && <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">सक्रिय खेत: {formatCleanNum(edgeDirs.isSwapped ? fieldLengthFt : fieldWidthFt, 1)} फुट ({formatCleanNum((edgeDirs.isSwapped ? fieldLengthFt : fieldWidthFt) / karamFt, 1)} करम)</div>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-400">
        <span className="px-2 py-0.5 rounded bg-[#070c14] border border-slate-800">ऊपर: <strong className="text-emerald-300">{edgeDirs.top}</strong></span>
        <span className="px-2 py-0.5 rounded bg-[#070c14] border border-slate-800">नीचे: <strong className="text-slate-200">{edgeDirs.bottom}</strong></span>
        <span className="px-2 py-0.5 rounded bg-[#070c14] border border-slate-800">दाएं: <strong className="text-amber-300">{edgeDirs.right}</strong></span>
        <span className="px-2 py-0.5 rounded bg-[#070c14] border border-slate-800">बाएं: <strong className="text-sky-300">{edgeDirs.left}</strong></span>
      </div>
    </section>
  );
}
