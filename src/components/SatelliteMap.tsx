import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type {
  BatwaraHandoffPayload,
  LatLngPoint,
  MarlaStandard,
  SatMapLayer,
  SatMapState,
} from '../types/bhumi';
import { computeAreaBreakdown, computeGeodesicPolygon, formatPatwariString } from '../utils/landMath';
import { getKaramFeet } from '../utils/batwaraMath';

interface SatelliteMapProps {
  state: SatMapState;
  marlaStd: MarlaStandard;
  onAddPoint: (pt: LatLngPoint) => void;
  onMovePoint: (index: number, pt: LatLngPoint) => void;
  onToggleLayer?: (layer: SatMapLayer) => void;
  onSendTo3DBatwara?: (payload: BatwaraHandoffPayload) => void;
  onClearPoints?: () => void;
}

const LAYER_OPTIONS: Array<{ id: SatMapLayer; label: string }> = [
  { id: 'google_hybrid', label: 'ताज़ा Google HD' },
  { id: 'esri_hd', label: 'Esri HD' },
  { id: 'street', label: 'सड़क नक्शा' },
];

const MURABBA_COLS = 5;
const MURABBA_ROWS = 5;
const KILLA_KARAM_W = 40;
const KILLA_KARAM_H = 36;
const METERS_PER_DEG_LAT = 111_320;

function boustrophedonKilla(row: number, col: number): number {
  const pos = row % 2 === 0 ? col : MURABBA_COLS - 1 - col;
  return row * MURABBA_COLS + pos + 1;
}

function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6_378_137;
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function SatelliteMap({
  state,
  marlaStd,
  onAddPoint,
  onMovePoint,
  onToggleLayer,
  onSendTo3DBatwara,
  onClearPoints,
}: SatelliteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const googleHybridTileRef = useRef<L.TileLayer | null>(null);
  const esriSatTileRef = useRef<L.TileLayer | null>(null);
  const esriLabelTileRef = useRef<L.TileLayer | null>(null);
  const streetTileRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const murabbaPaneRef = useRef<HTMLElement | null>(null);
  const murabbaGroupRef = useRef<L.LayerGroup | null>(null);
  const walkWatchRef = useRef<number | null>(null);
  const walkLastRef = useRef<LatLngPoint | null>(null);
  const walkCountRef = useRef(0);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );

  // 25-Killa Murabba overlay controls
  const [overlayOpen, setOverlayOpen] = useState(true);
  const [overlayEnabled, setOverlayEnabled] = useState(true);
  const [overlayOpacity, setOverlayOpacity] = useState(55);
  const [overlayRotation, setOverlayRotation] = useState(0);
  const [overlayAnchor, setOverlayAnchor] = useState<LatLngPoint>(state.center);
  const [anchorStatus, setAnchorStatus] = useState('');

  // Live GPS walk-boundary
  const [walking, setWalking] = useState(false);
  const [walkStatus, setWalkStatus] = useState('');

  const onAddRef = useRef(onAddPoint);
  const onMoveRef = useRef(onMovePoint);
  const onClearRef = useRef(onClearPoints);
  onAddRef.current = onAddPoint;
  onMoveRef.current = onMovePoint;
  onClearRef.current = onClearPoints;

  const karamFt = getKaramFeet(marlaStd);
  const geo = computeGeodesicPolygon(state.points);
  const breakdown = computeAreaBreakdown(geo.sqFt, marlaStd);

  // Track online/offline transitions cleanly
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Initialize Leaflet Map once with auto-updating Google Hybrid (default), Esri HD, and Street layers
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const map = L.map(el, {
      center: [state.center.lat, state.center.lng],
      zoom: state.zoom,
      maxZoom: 21,
      zoomControl: true,
    });

    const googleHybridLayer = L.tileLayer(
      'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
      {
        maxZoom: 21,
        maxNativeZoom: 20,
        updateWhenIdle: true,
        attribution: 'Google Hybrid HD',
      },
    );

    const esriSatLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 21,
        maxNativeZoom: 19,
        updateWhenIdle: true,
        attribution: 'Esri World Imagery',
      },
    );

    const esriLabelsLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 21,
        maxNativeZoom: 19,
        opacity: 0.85,
        updateWhenIdle: true,
      },
    );

    const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 21,
      maxNativeZoom: 19,
      updateWhenIdle: true,
      attribution: '&copy; OpenStreetMap',
    });

    const overlayGroup = L.layerGroup().addTo(map);
    const murabbaPane = map.createPane('bhumiMurabbaPane');
    murabbaPane.style.zIndex = '450';
    murabbaPane.style.pointerEvents = 'none';
    const murabbaGroup = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      onAddRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    mapRef.current = map;
    googleHybridTileRef.current = googleHybridLayer;
    esriSatTileRef.current = esriSatLayer;
    esriLabelTileRef.current = esriLabelsLayer;
    streetTileRef.current = streetLayer;
    overlayGroupRef.current = overlayGroup;
    murabbaPaneRef.current = murabbaPane;
    murabbaGroupRef.current = murabbaGroup;

    // Ensure proper size calculation inside flex/grid containers
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      murabbaPaneRef.current = null;
      murabbaGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the overlay anchored to the active map centre unless the user pinned it to GPS.
  useEffect(() => {
    setOverlayAnchor(state.center);
  }, [state.center.lat, state.center.lng]);

  // Switch tile layers cleanly ONLY when online (zero blocking tile fetches when offline)
  useEffect(() => {
    const map = mapRef.current;
    const googleLayer = googleHybridTileRef.current;
    const esriSat = esriSatTileRef.current;
    const esriLabels = esriLabelTileRef.current;
    const street = streetTileRef.current;

    if (!map || !googleLayer || !esriSat || !esriLabels || !street) return;

    const removeAll = () => {
      if (map.hasLayer(googleLayer)) map.removeLayer(googleLayer);
      if (map.hasLayer(esriSat)) map.removeLayer(esriSat);
      if (map.hasLayer(esriLabels)) map.removeLayer(esriLabels);
      if (map.hasLayer(street)) map.removeLayer(street);
    };

    if (!isOnline) {
      removeAll();
      return;
    }

    removeAll();

    if (state.mapLayer === 'esri_hd') {
      esriSat.addTo(map);
      esriLabels.addTo(map);
    } else if (state.mapLayer === 'street') {
      street.addTo(map);
    } else {
      // Default: auto-updating Google Hybrid HD
      googleLayer.addTo(map);
    }
  }, [state.mapLayer, isOnline]);

  // Fly to center when user selects district or GPS
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo([state.center.lat, state.center.lng], state.zoom, { duration: 0.7 });
  }, [state.center.lat, state.center.lng, state.zoom]);

  // Draw the 25-Killa Murabba grid (40×36 karam per killa) on its own opacity/rotation pane.
  useEffect(() => {
    const group = murabbaGroupRef.current;
    const pane = murabbaPaneRef.current;
    if (!group || !pane) return;

    pane.style.opacity = String(Math.max(0, Math.min(100, overlayOpacity)) / 100);
    group.clearLayers();
    if (!overlayEnabled) return;

    const karamM = karamFt * 0.3048;
    const totalW = MURABBA_COLS * KILLA_KARAM_W * karamM;
    const totalH = MURABBA_ROWS * KILLA_KARAM_H * karamM;
    const cellW = KILLA_KARAM_W * karamM;
    const cellH = KILLA_KARAM_H * karamM;
    const rotationRad = (overlayRotation * Math.PI) / 180;
    const mPerDegLng = METERS_PER_DEG_LAT * Math.cos((overlayAnchor.lat * Math.PI) / 180) || 1;

    const toLatLng = (xM: number, yM: number): [number, number] => {
      const xr = xM * Math.cos(rotationRad) - yM * Math.sin(rotationRad);
      const yr = xM * Math.sin(rotationRad) + yM * Math.cos(rotationRad);
      return [overlayAnchor.lat + yr / METERS_PER_DEG_LAT, overlayAnchor.lng + xr / mPerDegLng];
    };

    const outer: Array<[number, number]> = [
      toLatLng(-totalW / 2, -totalH / 2),
      toLatLng(totalW / 2, -totalH / 2),
      toLatLng(totalW / 2, totalH / 2),
      toLatLng(-totalW / 2, totalH / 2),
    ];

    L.polygon(outer, {
      pane: 'bhumiMurabbaPane',
      color: '#fbbf24',
      weight: 3,
      opacity: 0.95,
      fill: false,
      dashArray: '10 5',
    }).addTo(group);

    for (let row = 0; row < MURABBA_ROWS; row++) {
      for (let col = 0; col < MURABBA_COLS; col++) {
        const x0 = -totalW / 2 + col * cellW;
        const y0 = -totalH / 2 + row * cellH;
        const n = boustrophedonKilla(row, col);
        const cell: Array<[number, number]> = [
          toLatLng(x0, y0),
          toLatLng(x0 + cellW, y0),
          toLatLng(x0 + cellW, y0 + cellH),
          toLatLng(x0, y0 + cellH),
        ];
        L.polygon(cell, {
          pane: 'bhumiMurabbaPane',
          color: '#38bdf8',
          weight: 1,
          opacity: 0.8,
          fill: true,
          fillColor: n % 2 === 0 ? '#0ea5e9' : '#f59e0b',
          fillOpacity: 0.08,
        }).addTo(group);

        L.marker(toLatLng(x0 + cellW / 2, y0 + cellH / 2), {
          pane: 'bhumiMurabbaPane',
          interactive: false,
          icon: L.divIcon({
            className: '',
            html: `<div style="background:rgba(7,12,20,.74);border:1px solid rgba(251,191,36,.6);color:#fde68a;font:700 10px ui-monospace,monospace;padding:1px 4px;border-radius:4px">${n}</div>`,
            iconSize: [0, 0],
          }),
        }).addTo(group);
      }
    }

    // Corner stones (Burji) of the full 25-Killa Murabba.
    const burji: Array<{ pt: [number, number]; label: string }> = [
      { pt: outer[0], label: 'NW' },
      { pt: outer[1], label: 'NE' },
      { pt: outer[2], label: 'SE' },
      { pt: outer[3], label: 'SW' },
    ];
    burji.forEach(({ pt, label }) => {
      L.circleMarker(pt, {
        pane: 'bhumiMurabbaPane',
        radius: 6,
        color: '#f43f5e',
        weight: 2,
        fillColor: '#fb7185',
        fillOpacity: 0.95,
      }).addTo(group);
      L.marker(pt, {
        pane: 'bhumiMurabbaPane',
        interactive: false,
        icon: L.divIcon({
          className: '',
          html: `<div style="transform:translate(9px,-18px);background:rgba(244,63,94,.92);color:#fff;font:700 9px ui-monospace,monospace;padding:1px 4px;border-radius:4px;white-space:nowrap">बुर्जी ${label}</div>`,
          iconSize: [0, 0],
        }),
      }).addTo(group);
    });

    // Anchor crosshair
    L.circleMarker(toLatLng(0, 0), {
      pane: 'bhumiMurabbaPane',
      radius: 4,
      color: '#fbbf24',
      weight: 2,
      fillColor: '#fef3c7',
      fillOpacity: 1,
    }).addTo(group);
  }, [overlayEnabled, overlayOpacity, overlayRotation, overlayAnchor.lat, overlayAnchor.lng, karamFt]);

  // Draw polygon, draggable numbered markers, and edge lengths in feet + karam
  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    const pts = state.points;
    if (pts.length === 0) return;

    const latlngs = pts.map((p) => [p.lat, p.lng] as [number, number]);

    if (pts.length >= 3) {
      L.polygon(latlngs, {
        color: '#10b981',
        weight: 2.5,
        fillColor: '#10b981',
        fillOpacity: 0.28,
      }).addTo(group);
    } else if (pts.length === 2) {
      L.polyline(latlngs, {
        color: '#38bdf8',
        weight: 2.5,
        dashArray: '6 4',
      }).addTo(group);
    }

    const { edgeLengthsFt } = computeGeodesicPolygon(pts);
    const edgeCount = pts.length >= 3 ? pts.length : pts.length - 1;

    for (let i = 0; i < edgeCount; i++) {
      const p1 = pts[i];
      const p2 = pts[(i + 1) % pts.length];
      const midLat = (p1.lat + p2.lat) / 2;
      const midLng = (p1.lng + p2.lng) / 2;
      const ft = edgeLengthsFt[i] ?? 0;

      const labelIcon = L.divIcon({
        className: '',
        html: `<div class="bhumi-edge-label">${ft.toFixed(1)} ft · ${(ft / karamFt).toFixed(1)} करम</div>`,
        iconSize: [0, 0],
      });
      L.marker([midLat, midLng], { icon: labelIcon, interactive: false }).addTo(group);
    }

    pts.forEach((pt, idx) => {
      const icon = L.divIcon({
        className: '',
        html: `<div class="bhumi-vertex-pin">${idx + 1}</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });
      const marker = L.marker([pt.lat, pt.lng], {
        icon,
        draggable: true,
      }).addTo(group);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onMoveRef.current(idx, { lat: pos.lat, lng: pos.lng });
      });
    });
  }, [state.points, karamFt]);

  const stopWalk = () => {
    if (walkWatchRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(walkWatchRef.current);
    }
    walkWatchRef.current = null;
    setWalking(false);
  };

  const startWalk = () => {
    if (walking) {
      stopWalk();
      setWalkStatus('पैदल नाप रोक दी गई — क्षेत्रफल नीचे अपडेट है।');
      return;
    }
    if (!navigator.geolocation) {
      setWalkStatus('इस डिवाइस में GPS उपलब्ध नहीं है।');
      return;
    }
    if (state.points.length > 0 && !window.confirm('पैदल मेड़ नाप शुरू करें? पुराने चिन्हित कोने हट जाएंगे।')) return;
    onClearRef.current?.();
    walkLastRef.current = null;
    walkCountRef.current = 0;
    setWalking(true);
    setWalkStatus('GPS पैदल ट्रैकिंग शुरू — खेत की मेड़ पर चलें…');
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const pt: LatLngPoint = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const last = walkLastRef.current;
        const moved = last ? haversineMeters(last, pt) : Number.POSITIVE_INFINITY;
        if (!last || moved >= 2.5) {
          walkLastRef.current = pt;
          walkCountRef.current += 1;
          onAddRef.current(pt);
        }
        setWalkStatus(
          `±${Math.round(pos.coords.accuracy)} m · ${Number.isFinite(moved) ? `${moved.toFixed(1)} m चले` : 'पहला बिंदु'} · ${walkCountRef.current} बिंदु`,
        );
        if (walkCountRef.current >= 80) {
          stopWalk();
          setWalkStatus('80 बिंदु पूरे — पैदल नाप स्वतः बंद।');
        }
      },
      () => {
        setWalking(false);
        setWalkStatus('GPS अनुमति नहीं मिली — टैप से कोने चिन्हित करें।');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
    walkWatchRef.current = id;
  };

  const anchorToGps = () => {
    if (!navigator.geolocation) {
      setAnchorStatus('GPS उपलब्ध नहीं है।');
      return;
    }
    setAnchorStatus('GPS लोकेशन ली जा रही है…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pt: LatLngPoint = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setOverlayAnchor(pt);
        mapRef.current?.flyTo([pt.lat, pt.lng], Math.max(state.zoom, 18), { duration: 0.8 });
        setAnchorStatus(`GPS ±${Math.round(pos.coords.accuracy)} m पर मुरब्बा सेट`);
      },
      () => setAnchorStatus('GPS अनुमति नहीं मिली — नक्शा केंद्र पर ओवरले है।'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  useEffect(() => () => {
    if (walkWatchRef.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(walkWatchRef.current);
    }
  }, []);

  const activeLayerLabel =
    state.mapLayer === 'esri_hd'
      ? 'Esri HD'
      : state.mapLayer === 'street'
        ? 'सड़क नक्शा'
        : 'ताज़ा Google HD';

  const plotDims = (() => {
    if (state.points.length < 2) return null;
    const lats = state.points.map((p) => p.lat);
    const lngs = state.points.map((p) => p.lng);
    const meanLat = lats.reduce((a, b) => a + b, 0) / lats.length;
    const mPerDegLng = METERS_PER_DEG_LAT * Math.cos((meanLat * Math.PI) / 180) || 1;
    return {
      lengthFt: (Math.max(...lngs) - Math.min(...lngs)) * mPerDegLng * 3.28084,
      widthFt: (Math.max(...lats) - Math.min(...lats)) * METERS_PER_DEG_LAT * 3.28084,
    };
  })();

  const sendPlotTo3D = () => {
    if (!onSendTo3DBatwara || !plotDims || breakdown.sqFt <= 0) return;
    onSendTo3DBatwara({
      source: 'Satellite Map',
      areaSqFt: breakdown.sqFt,
      lengthFt: plotDims.lengthFt,
      widthFt: plotDims.widthFt,
      shares: [{ name: 'हिस्सेदार 1', numerator: 1, denominator: 1, percent: 100 }],
      note: `${state.points.length} कोने · ${formatPatwariString(breakdown)}`,
      points: state.points,
    });
  };

  return (
    <div className="relative w-full max-w-full h-[340px] sm:h-[400px] lg:h-[490px] rounded-xl overflow-hidden border border-slate-800 bg-[#050a12]">
      <div
        ref={containerRef}
        className="w-full h-full z-0"
        style={
          !isOnline
            ? {
                backgroundColor: '#050b14',
                backgroundImage:
                  'linear-gradient(to right, rgba(30,41,59,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,41,59,0.5) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }
            : undefined
        }
      />

      {/* Top HUD Overlay */}
      <div className="pointer-events-none absolute top-3 left-14 right-3 sm:right-auto z-[400] bg-[#070c14]/92 border border-slate-700/80 rounded-lg px-3 py-1.5">
        <div className="text-xs font-bold text-emerald-400">
          {isOnline
            ? `${activeLayerLabel} · ${state.points.length} कोने चिन्हित`
            : `ऑफ़लाइन सर्वे ग्रिड सक्रिय · ${state.points.length} कोने चिन्हित`}
        </div>
        <div className="text-[11px] text-slate-300 mt-0.5">
          {isOnline
            ? 'खेत के कोनों पर टैप करें · पिन को खींचकर सही जगह सेट करें'
            : 'बिना इंटरनेट भी टैप कर सटीक जियोडेसिक क्षेत्रफल नापें'}
        </div>
        {state.points.length >= 3 && (
          <div className="mt-1 pt-1 border-t border-slate-700/70 text-[11px] font-bold text-amber-300">
            {formatPatwariString(breakdown)} · {breakdown.acres.toFixed(4)} एकड़ ·{' '}
            {breakdown.sqGaj.toFixed(1)} वर्ग गज़
          </div>
        )}
      </div>

      {/* Floating 3-Layer Quick Switcher inside Map */}
      {onToggleLayer && (
        <div
          className="absolute bottom-3 left-3 z-[400] flex items-center gap-1 p-1 rounded-lg bg-[#070c14]/95 border border-slate-700/90 shadow-lg"
          onClick={(e) => e.stopPropagation()}
        >
          {LAYER_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onToggleLayer(opt.id)}
              className={`px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.mapLayer === opt.id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Live GPS walk-boundary toggle */}
      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 z-[400] flex flex-col items-center gap-1">
        {walkStatus && (
          <div className="max-w-[240px] text-center text-[10px] font-semibold text-sky-200 bg-[#070c14]/92 border border-sky-700/70 rounded-md px-2 py-1">
            {walkStatus}
          </div>
        )}
        <button
          type="button"
          onClick={startWalk}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold shadow-lg border transition-colors cursor-pointer ${
            walking
              ? 'bg-red-500 border-red-300 text-slate-950 animate-pulse'
              : 'bg-[#070c14]/95 border-emerald-500/80 text-emerald-200 hover:bg-emerald-500 hover:text-slate-950'
          }`}
        >
          🚶 {walking ? 'पैदल नाप रोकें' : 'पैदल मेड़ नाप (Live GPS Walk-Boundary)'}
        </button>
      </div>

      {/* Murabba overlay controls: opacity + rotation + GPS anchor */}
      <div className="absolute top-24 right-3 sm:top-3 z-[400] w-[230px] rounded-lg bg-[#070c14]/95 border border-amber-500/50 shadow-xl">
        <button
          type="button"
          onClick={() => setOverlayOpen((v) => !v)}
          aria-expanded={overlayOpen}
          className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-left cursor-pointer"
        >
          <span className="text-[11px] font-extrabold text-amber-300">25-किल्ला मुरब्बा ओवरले</span>
          <span className="text-[10px] font-mono text-slate-300">{overlayOpen ? '▾' : '▸'}</span>
        </button>
        {overlayOpen && (
          <div className="px-2.5 pb-2.5 space-y-2">
            <label className="flex items-center justify-between gap-2 text-[10px] font-bold text-slate-300">
              <span>ओवरले चालू</span>
              <input
                type="checkbox"
                checked={overlayEnabled}
                onChange={(e) => setOverlayEnabled(e.target.checked)}
                className="accent-amber-400"
              />
            </label>
            <label className="block text-[10px] font-bold text-slate-300">
              पारदर्शिता (Opacity): <span className="text-amber-300">{overlayOpacity}%</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                disabled={!overlayEnabled}
                aria-label="मुरब्बा ओवरले पारदर्शिता"
                className="mt-1 w-full accent-amber-400"
              />
            </label>
            <label className="block text-[10px] font-bold text-slate-300">
              घुमाव (Rotation): <span className="text-amber-300">{overlayRotation}°</span>
              <input
                type="range"
                min={0}
                max={360}
                step={5}
                value={overlayRotation}
                onChange={(e) => setOverlayRotation(Number(e.target.value))}
                disabled={!overlayEnabled}
                aria-label="मुरब्बा ओवरले घुमाव"
                className="mt-1 w-full accent-amber-400"
              />
            </label>
            <div className="text-[10px] text-slate-400 font-mono">
              5×5 किल्ला · 40×36 करम · {(MURABBA_COLS * KILLA_KARAM_W * karamFt).toFixed(0)}×
              {(MURABBA_ROWS * KILLA_KARAM_H * karamFt).toFixed(0)} ft
            </div>
            <button
              type="button"
              onClick={anchorToGps}
              className="w-full rounded-md bg-amber-500/20 border border-amber-500/70 px-2 py-1.5 text-[10px] font-extrabold text-amber-200 hover:bg-amber-500 hover:text-slate-950"
            >
              📍 GPS लोकेशन पर मुरब्बा सेट करें
            </button>
            {anchorStatus && <div className="text-[10px] text-sky-300">{anchorStatus}</div>}
            {onSendTo3DBatwara && (
              <button
                type="button"
                onClick={sendPlotTo3D}
                disabled={!plotDims || breakdown.sqFt <= 0}
                className="w-full rounded-md bg-violet-500 px-2 py-1.5 text-[10px] font-extrabold text-white disabled:opacity-40"
              >
                📤 यह प्लॉट 3D बंटवारे में भेजें
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
