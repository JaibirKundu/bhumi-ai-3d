import { useEffect, useState } from 'react';
import { Compass, RotateCw, Smartphone } from 'lucide-react';
import { formatCleanNum, getCompassEdgeDirs } from '../utils/batwaraMath';

interface DigitalCompassProps {
  rotationDeg: number;
  onRotate90: () => void;
  karamFt: number;
  fieldLengthFt?: number;
  fieldWidthFt?: number;
}

function getHeadingDirectionHi(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  if (norm >= 337.5 || norm < 22.5) return 'उत्तर (N)';
  if (norm < 67.5) return 'उत्तर-पूर्व (NE)';
  if (norm < 112.5) return 'पूर्व (E)';
  if (norm < 157.5) return 'दक्षिण-पूर्व (SE)';
  if (norm < 202.5) return 'दक्षिण (S)';
  if (norm < 247.5) return 'दक्षिण-पश्चिम (SW)';
  if (norm < 292.5) return 'पश्चिम (W)';
  return 'उत्तर-पश्चिम (NW)';
}

interface DeviceOrientationEventIOS {
  requestPermission?: () => Promise<'granted' | 'denied'>;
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

  useEffect(() => {
    if (!sensorActive) return;
    let receivedEvent = false;

    const handleOrientation = (ev: DeviceOrientationEvent) => {
      const webkitHeading = (ev as unknown as { webkitCompassHeading?: number })
        .webkitCompassHeading;
      let heading: number | null = null;
      if (typeof webkitHeading === 'number' && Number.isFinite(webkitHeading)) {
        heading = webkitHeading;
      } else if (typeof ev.alpha === 'number' && Number.isFinite(ev.alpha)) {
        heading = (360 - ev.alpha) % 360;
      }
      if (heading !== null) {
        receivedEvent = true;
        setSensorHeading(Math.round(((heading % 360) + 360) % 360));
        setSensorMsg(null);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', handleOrientation, true);

    const fallbackTimer = window.setTimeout(() => {
      if (!receivedEvent) {
        setSensorMsg('इस डिवाइस में लाइव कंपास सेंसर नहीं मिला — "किल्ला दिशा घुमाएं (Rotate 90°)" का उपयोग करें।');
      }
    }, 1800);

    return () => {
      window.clearTimeout(fallbackTimer);
      window.removeEventListener(
        'deviceorientationabsolute',
        handleOrientation as EventListener,
        true,
      );
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, [sensorActive]);

  const handleToggleSensor = async () => {
    if (sensorActive) {
      setSensorActive(false);
      setSensorHeading(null);
      setSensorMsg(null);
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSensorMsg('इस ब्राउज़र/डिवाइस में लाइव सेंसर उपलब्ध नहीं है — मैनुअल 90° रोटेट बटन उपयोग करें।');
      return;
    }

    try {
      const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationEventIOS;
      if (typeof DOE.requestPermission === 'function') {
        const perm = await DOE.requestPermission();
        if (perm !== 'granted') {
          setSensorMsg('कंपास सेंसर अनुमति अस्वीकृत हुई — मैनुअल 90° रोटेट बटन उपयोग करें।');
          return;
        }
      }
      setSensorMsg('सेंसर जुड़ रहा है… फ़ोन को सीधा पकड़ें');
      setSensorActive(true);
    } catch {
      setSensorMsg('लाइव सेंसर शुरू नहीं हो सका — मैनुअल 90° रोटेट बटन उपयोग करें।');
    }
  };

  const displayAngle = sensorActive && sensorHeading !== null ? sensorHeading : rotationDeg;
  const edgeDirs = getCompassEdgeDirs(rotationDeg);

  // Authentic Haryana/Punjab Murabba-bandi Killa directional dimensions (dynamically swap on 90° rotate!)
  const eastWestKilla = edgeDirs.isSwapped
    ? { ft: 198, karam: 36, gaj: 66 }
    : { ft: 220, karam: 40, gaj: 73.33 };
  const northSouthKilla = edgeDirs.isSwapped
    ? { ft: 220, karam: 40, gaj: 73.33 }
    : { ft: 198, karam: 36, gaj: 66 };

  return (
    <section className="w-full max-w-full overflow-hidden bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-3.5 space-y-2.5">
      {/* Top Row: Live Dial + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {/* Interactive N-S-E-W SVG Compass Rose */}
          <div className="relative w-14 h-14 shrink-0 flex items-center justify-center rounded-full bg-[#070c14] border border-slate-700/90">
            <svg
              viewBox="0 0 80 80"
              className="w-12 h-12 transition-transform duration-300"
              style={{ transform: `rotate(${-displayAngle}deg)` }}
              aria-label="दिशा-सूचक कंपास"
            >
              <circle cx="40" cy="40" r="36" fill="none" stroke="#1e293b" strokeWidth="1.5" />
              <circle cx="40" cy="40" r="28" fill="none" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
              {/* North Needle (Red/Emerald) */}
              <polygon points="40,14 45,40 40,35 35,40" fill="#ef4444" />
              {/* South Needle */}
              <polygon points="40,66 45,40 40,45 35,40" fill="#94a3b8" />
              <circle cx="40" cy="40" r="3" fill="#f8fafc" />
              <text x="40" y="11" textAnchor="middle" fill="#34d399" fontSize="9.5" fontWeight="900">
                N
              </text>
              <text x="40" y="76" textAnchor="middle" fill="#94a3b8" fontSize="8.5" fontWeight="800">
                S
              </text>
              <text x="72" y="43" textAnchor="middle" fill="#fbbf24" fontSize="8.5" fontWeight="800">
                E
              </text>
              <text x="8" y="43" textAnchor="middle" fill="#38bdf8" fontSize="8.5" fontWeight="800">
                W
              </text>
            </svg>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Compass className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="text-xs sm:text-sm font-extrabold text-slate-100">
                दिशा-सूचक कंपास व किल्ले की असली दिशा नाप
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums mt-0.5">
              <span className="text-emerald-400 font-bold">
                {displayAngle}° {getHeadingDirectionHi(displayAngle)}
              </span>
              <span className="text-slate-600">·</span>
              <span className="text-slate-300 font-sans">
                {sensorActive && sensorHeading !== null
                  ? 'लाइव फ़ोन सेंसर सक्रिय'
                  : edgeDirs.isSwapped
                    ? 'किल्ला 90° घुमाया गया (उत्तर-दक्षिण लंबा)'
                    : 'मानक मुरब्बाबंदी दिशा (पूर्व-पश्चिम लंबा)'}
              </span>
            </div>
          </div>
        </div>

        {/* Controls: Live Sensor Toggle + Manual 90° Rotate Button */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleSensor}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
              sensorActive
                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                : 'bg-[#070c14] text-slate-200 border-slate-700 hover:border-emerald-400/70'
            }`}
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
        </div>
      </div>

      {sensorMsg && (
        <div className="text-[11px] text-amber-300 bg-amber-950/35 border border-amber-800/50 rounded-md px-2.5 py-1.5">
          {sensorMsg}
        </div>
      )}

      {/* Authentic Haryana/Punjab Murabba-bandi Killa Directional Reference Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-800/90 text-xs">
        <div className="bg-[#070c14] border border-sky-900/60 rounded-lg px-2.5 py-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-sky-300">
            <span>पूर्व से पश्चिम (East ↔ West)</span>
            <span className="text-[10px] font-mono text-slate-400">मुरब्बाबंदी मानक</span>
          </div>
          <div className="font-mono tabular-nums font-extrabold text-slate-100 mt-0.5 break-words">
            {eastWestKilla.ft} फुट{' '}
            <span className="text-sky-300">({eastWestKilla.karam} करम</span> /{' '}
            <span className="text-amber-300">{eastWestKilla.gaj} गज़)</span>
          </div>
          {fieldLengthFt && fieldWidthFt && (
            <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
              सक्रिय खेत:{' '}
              {formatCleanNum(edgeDirs.isSwapped ? fieldWidthFt : fieldLengthFt, 1)} फुट (
              {formatCleanNum((edgeDirs.isSwapped ? fieldWidthFt : fieldLengthFt) / karamFt, 1)} करम)
            </div>
          )}
        </div>

        <div className="bg-[#070c14] border border-emerald-900/60 rounded-lg px-2.5 py-2 min-w-0">
          <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-emerald-300">
            <span>उत्तर से दक्षिण (North ↔ South)</span>
            <span className="text-[10px] font-mono text-slate-400">मुरब्बाबंदी मानक</span>
          </div>
          <div className="font-mono tabular-nums font-extrabold text-slate-100 mt-0.5 break-words">
            {northSouthKilla.ft} फुट{' '}
            <span className="text-emerald-300">({northSouthKilla.karam} करम</span> /{' '}
            <span className="text-amber-300">{northSouthKilla.gaj} गज़)</span>
          </div>
          {fieldLengthFt && fieldWidthFt && (
            <div className="text-[10px] font-mono tabular-nums text-slate-400 mt-0.5">
              सक्रिय खेत:{' '}
              {formatCleanNum(edgeDirs.isSwapped ? fieldLengthFt : fieldWidthFt, 1)} फुट (
              {formatCleanNum((edgeDirs.isSwapped ? fieldLengthFt : fieldWidthFt) / karamFt, 1)} करम)
            </div>
          )}
        </div>
      </div>

      {/* 4-Side Edge Quick Legend */}
      <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-400">
        <span className="px-2 py-0.5 rounded bg-[#070c14] border border-slate-800">
          ऊपर: <strong className="text-emerald-300">{edgeDirs.top}</strong>
        </span>
        <span className="px-2 py-0.5 rounded bg-[#070c14] border border-slate-800">
          नीचे: <strong className="text-slate-200">{edgeDirs.bottom}</strong>
        </span>
        <span className="px-2 py-0.5 rounded bg-[#070c14] border border-slate-800">
          दाएं: <strong className="text-amber-300">{edgeDirs.right}</strong>
        </span>
        <span className="px-2 py-0.5 rounded bg-[#070c14] border border-slate-800">
          बाएं: <strong className="text-sky-300">{edgeDirs.left}</strong>
        </span>
      </div>
    </section>
  );
}
