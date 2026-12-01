import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import type { LatLngPoint, SatMapState } from '../types/bhumi';
import { computeGeodesicPolygon } from '../utils/landMath';
import { getKaramFeet } from '../utils/batwaraMath';

interface SatelliteMapProps {
  state: SatMapState;
  onAddPoint: (pt: LatLngPoint) => void;
  onMovePoint: (index: number, pt: LatLngPoint) => void;
  marlaStd?: 272.25 | 225;
}

export function SatelliteMap({ state, onAddPoint, onMovePoint, marlaStd = 272.25 }: SatelliteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const satTileRef = useRef<L.TileLayer | null>(null);
  const labelTileRef = useRef<L.TileLayer | null>(null);
  const streetTileRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const [isOnline, setIsOnline] = useState(() => typeof navigator !== 'undefined' ? navigator.onLine !== false : true);
  const [killaOverlay, setKillaOverlay] = useState(false);
  const onAddRef = useRef(onAddPoint);
  const onMoveRef = useRef(onMovePoint);
  onAddRef.current = onAddPoint;
  onMoveRef.current = onMovePoint;

  useEffect(() => {
    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => { window.removeEventListener('online', online); window.removeEventListener('offline', offline); };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const map = L.map(el, { center: [state.center.lat, state.center.lng], zoom: state.zoom, zoomControl: true });
    const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Esri World Imagery' });
    const labels = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, opacity: 0.85 });
    const street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' });
    const overlays = L.layerGroup().addTo(map);
    map.on('click', (e: L.LeafletMouseEvent) => onAddRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;
    satTileRef.current = sat;
    labelTileRef.current = labels;
    streetTileRef.current = street;
    overlayGroupRef.current = overlays;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => { window.clearTimeout(timer); map.remove(); mapRef.current = null; };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const sat = satTileRef.current;
    const labels = labelTileRef.current;
    const street = streetTileRef.current;
    if (!map || !sat || !labels || !street) return;
    if (!isOnline) {
      [sat, labels, street].forEach((layer) => { if (map.hasLayer(layer)) map.removeLayer(layer); });
      return;
    }
    if (state.mapLayer === 'satellite') {
      if (map.hasLayer(street)) map.removeLayer(street);
      if (!map.hasLayer(sat)) sat.addTo(map);
      if (!map.hasLayer(labels)) labels.addTo(map);
    } else {
      if (map.hasLayer(sat)) map.removeLayer(sat);
      if (map.hasLayer(labels)) map.removeLayer(labels);
      if (!map.hasLayer(street)) street.addTo(map);
    }
  }, [state.mapLayer, isOnline]);

  useEffect(() => {
    mapRef.current?.flyTo([state.center.lat, state.center.lng], state.zoom, { duration: 0.7 });
  }, [state.center.lat, state.center.lng, state.zoom]);

  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();
    const pts = state.points;
    const latlngs = pts.map((p) => [p.lat, p.lng] as [number, number]);
    if (pts.length >= 3) L.polygon(latlngs, { color: '#10b981', weight: 2.5, fillColor: '#10b981', fillOpacity: 0.28 }).addTo(group);
    else if (pts.length === 2) L.polyline(latlngs, { color: '#38bdf8', weight: 2.5, dashArray: '6 4' }).addTo(group);

    const { edgeLengthsFt } = computeGeodesicPolygon(pts);
    const edges = pts.length >= 3 ? pts.length : Math.max(0, pts.length - 1);
    for (let i = 0; i < edges; i++) {
      const a = pts[i]; const b = pts[(i + 1) % pts.length];
      const ft = edgeLengthsFt[i] ?? 0;
      const icon = L.divIcon({ className: '', html: `<div class="bhumi-edge-label">${(ft / getKaramFeet(marlaStd)).toFixed(2)} करम · ${ft.toFixed(1)} फुट</div>`, iconSize: [0, 0] });
      L.marker([(a.lat + b.lat) / 2, (a.lng + b.lng) / 2], { icon, interactive: false }).addTo(group);
    }
    pts.forEach((pt, index) => {
      const icon = L.divIcon({ className: '', html: `<div class="bhumi-vertex-pin">${index + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
      const marker = L.marker([pt.lat, pt.lng], { icon, draggable: true }).addTo(group);
      marker.on('dragend', () => { const position = marker.getLatLng(); onMoveRef.current(index, { lat: position.lat, lng: position.lng }); });
    });

    if (killaOverlay) {
      const center = state.center;
      const karam = getKaramFeet(marlaStd);
      const heightM = 36 * karam * 0.3048;
      const widthM = 40 * karam * 0.3048;
      const dLat = heightM / 111320;
      const dLng = widthM / (111320 * Math.max(0.1, Math.cos(center.lat * Math.PI / 180)));
      L.rectangle([[center.lat - dLat / 2, center.lng - dLng / 2], [center.lat + dLat / 2, center.lng + dLng / 2]], { color: '#f59e0b', weight: 2, dashArray: '8 6', fillOpacity: 0.06 }).addTo(group);
    }
  }, [state.points, state.center, killaOverlay, marlaStd]);

  return (
    <div className="relative w-full max-w-full h-[340px] sm:h-[400px] lg:h-[490px] rounded-xl overflow-hidden border border-slate-800 bg-[#050a12]">
      <div ref={containerRef} className="w-full h-full z-0" style={!isOnline ? { backgroundColor: '#050b14', backgroundImage: 'linear-gradient(to right, rgba(30,41,59,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(30,41,59,0.5) 1px, transparent 1px)', backgroundSize: '28px 28px' } : undefined} />
      <div className="pointer-events-none absolute inset-0 z-[400] flex items-center justify-center"><span className="text-white text-3xl font-black drop-shadow-[0_1px_4px_rgba(0,0,0,1)]" aria-hidden="true">+</span></div>
      <div className="absolute bottom-3 left-3 right-3 z-[500] flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => onAddRef.current(state.center)} className="rounded-lg bg-emerald-500 px-3 py-2 text-xs font-extrabold text-slate-950 shadow-lg">+ कोना लगाएं</button>
        <button type="button" onClick={() => setKillaOverlay((value) => !value)} className="rounded-lg bg-slate-950/90 border border-amber-400/70 px-3 py-2 text-xs font-bold text-amber-200 shadow-lg">{killaOverlay ? 'किल्ला खाका हटाएं' : '1 किल्ला खाका रखें (40×36 करम)'}</button>
      </div>
      <div className="pointer-events-none absolute top-3 left-14 right-3 sm:right-auto z-[400] bg-[#070c14]/92 border border-slate-700/80 rounded-lg px-3 py-1.5">
        <div className="text-xs font-bold text-emerald-400">{isOnline ? `सैटेलाइट नाप मोड · ${state.points.length} कोने चिन्हित` : `ऑफ़लाइन सर्वे ग्रिड · ${state.points.length} कोने`}</div>
        <div className="text-[11px] text-slate-300 mt-0.5">मानचित्र पर टैप करें, पिन खींचकर सही जगह करें · + बटन केंद्र पर कोना लगाएगा</div>
      </div>
    </div>
  );
}
