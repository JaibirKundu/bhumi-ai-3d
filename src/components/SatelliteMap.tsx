import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { LatLngPoint, SatMapLayer, SatMapState } from '../types/bhumi';
import { computeGeodesicPolygon } from '../utils/landMath';

interface SatelliteMapProps {
  state: SatMapState;
  onAddPoint: (pt: LatLngPoint) => void;
  onMovePoint: (index: number, pt: LatLngPoint) => void;
  onToggleLayer?: (layer: SatMapLayer) => void;
}

const LAYER_OPTIONS: Array<{ id: SatMapLayer; label: string }> = [
  { id: 'google_hybrid', label: 'ताज़ा Google HD' },
  { id: 'esri_hd', label: 'Esri HD' },
  { id: 'street', label: 'सड़क नक्शा' },
];

export function SatelliteMap({
  state,
  onAddPoint,
  onMovePoint,
  onToggleLayer,
}: SatelliteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const googleHybridTileRef = useRef<L.TileLayer | null>(null);
  const esriSatTileRef = useRef<L.TileLayer | null>(null);
  const esriLabelTileRef = useRef<L.TileLayer | null>(null);
  const streetTileRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true,
  );

  const onAddRef = useRef(onAddPoint);
  const onMoveRef = useRef(onMovePoint);
  onAddRef.current = onAddPoint;
  onMoveRef.current = onMovePoint;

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

    map.on('click', (e: L.LeafletMouseEvent) => {
      onAddRef.current({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    mapRef.current = map;
    googleHybridTileRef.current = googleHybridLayer;
    esriSatTileRef.current = esriSatLayer;
    esriLabelTileRef.current = esriLabelsLayer;
    streetTileRef.current = streetLayer;
    overlayGroupRef.current = overlayGroup;

    // Ensure proper size calculation inside flex/grid containers
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  // Draw polygon, draggable numbered markers, and edge lengths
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
        html: `<div class="bhumi-edge-label">${ft.toFixed(1)} ft</div>`,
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
  }, [state.points]);

  const activeLayerLabel =
    state.mapLayer === 'esri_hd'
      ? 'Esri HD'
      : state.mapLayer === 'street'
        ? 'सड़क नक्शा'
        : 'ताज़ा Google HD';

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
    </div>
  );
}
