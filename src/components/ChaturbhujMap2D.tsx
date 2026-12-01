import type { MarlaStandard } from '../types/bhumi';
import {
  type ChaturbhujResult,
  formatCleanNum,
  formatPatwariString,
  getKaramFeet,
} from '../utils/patwariMathEngine';
import { getCompassEdgeDirs } from '../utils/batwaraMath';

interface ChaturbhujMap2DProps {
  result: ChaturbhujResult;
  marlaStd: MarlaStandard;
  compassRotationDeg?: number;
}

/**
 * Interactive CAD-style 2D Scaled Polygon Map for Irregular 4-Sided (Chaturbhuj) & 3-Sided Fields:
 * Shows true scaled shape, Compass Directions (N/S/E/W), all side lengths (ft + full करम),
 * dashed Diagonal / Karn, and exact interior corner angles in degrees.
 */
export function ChaturbhujMap2D({
  result,
  marlaStd,
  compassRotationDeg = 0,
}: ChaturbhujMap2DProps) {
  const karamFt = getKaramFeet(marlaStd);
  const edgeDirs = getCompassEdgeDirs(compassRotationDeg);

  const svgW = 540;
  const svgH = 340;
  const padX = 76;
  const padY = 58;

  const pts = result.points;
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);

  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const scale = Math.min((svgW - padX * 2) / spanX, (svgH - padY * 2) / spanY);

  const mapped = pts.map((p) => ({
    x: svgW / 2 + (p.x - (minX + maxX) / 2) * scale,
    y: svgH / 2 + (p.y - (minY + maxY) / 2) * scale,
  }));

  const polyPointsStr = mapped.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const sideInfos =
    result.mode === 'triangle'
      ? [
          {
            p1: mapped[0],
            p2: mapped[1],
            dir: 'उत्तर (N)',
            ft: result.northFt,
            color: '#34d399',
          },
          {
            p1: mapped[1],
            p2: mapped[2],
            dir: 'पूर्व (E)',
            ft: result.eastFt,
            color: '#fbbf24',
          },
          {
            p1: mapped[2],
            p2: mapped[0],
            dir: 'पश्चिम (W)',
            ft: result.westFt,
            color: '#38bdf8',
          },
        ]
      : [
          {
            p1: mapped[0],
            p2: mapped[1],
            dir: edgeDirs.top,
            ft: result.northFt,
            color: '#34d399',
          },
          {
            p1: mapped[1],
            p2: mapped[2],
            dir: edgeDirs.right,
            ft: result.eastFt,
            color: '#fbbf24',
          },
          {
            p1: mapped[2],
            p2: mapped[3],
            dir: edgeDirs.bottom,
            ft: result.southFt,
            color: '#cbd5e1',
          },
          {
            p1: mapped[3],
            p2: mapped[0],
            dir: edgeDirs.left,
            ft: result.westFt,
            color: '#38bdf8',
          },
        ];

  const cornerLabels =
    result.mode === 'triangle'
      ? [
          { pt: mapped[0], tag: 'A', deg: result.triangleAnglesDeg?.[0] ?? 60 },
          { pt: mapped[1], tag: 'B', deg: result.triangleAnglesDeg?.[1] ?? 60 },
          { pt: mapped[2], tag: 'C', deg: result.triangleAnglesDeg?.[2] ?? 60 },
        ]
      : [
          { pt: mapped[0], tag: 'NW', deg: result.anglesDeg.nw },
          { pt: mapped[1], tag: 'NE', deg: result.anglesDeg.ne },
          { pt: mapped[2], tag: 'SE', deg: result.anglesDeg.se },
          { pt: mapped[3], tag: 'SW', deg: result.anglesDeg.sw },
        ];

  // Center of polygon for label offsets
  const cx = mapped.reduce((a, p) => a + p.x, 0) / Math.max(1, mapped.length);
  const cy = mapped.reduce((a, p) => a + p.y, 0) / Math.max(1, mapped.length);

  return (
    <div className="w-full max-w-full overflow-hidden rounded-xl border border-slate-800 bg-[#060b14] p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold text-emerald-300">
          2D स्केल्ड सर्वे नक्शा (कोण व दिशा सहित)
        </span>
        <span className="text-[11px] font-mono text-sky-300">
          {result.methodLabelHi}
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block rounded-lg bg-[#050912] border border-slate-800/80"
        role="img"
        aria-label="अनियमित चतुर्भुज खेत का स्केल्ड 2D नक्शा"
      >
        <defs>
          <pattern id="chaturbhujGrid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#0f172a" strokeWidth="1" />
          </pattern>
        </defs>
        <rect x="0" y="0" width={svgW} height={svgH} fill="url(#chaturbhujGrid)" />

        {/* Rotating Mini Compass Rose (Top-Right) */}
        <g transform={`translate(${svgW - 34}, 32)`}>
          <circle cx="0" cy="0" r="18" fill="#070c14" stroke="#334155" strokeWidth="1" />
          <g transform={`rotate(${-compassRotationDeg})`}>
            <polygon points="0,-13 3.5,0 0,-2 -3.5,0" fill="#ef4444" />
            <polygon points="0,13 3.5,0 0,2 -3.5,0" fill="#64748b" />
            <text x="0" y="-14.5" textAnchor="middle" fill="#34d399" fontSize="8" fontWeight="900">
              N
            </text>
          </g>
        </g>

        {/* Field Polygon Fill */}
        <polygon
          points={polyPointsStr}
          fill="#10b981"
          fillOpacity="0.22"
          stroke="#10b981"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />

        {/* Diagonal (NW <-> SE) in Quad mode */}
        {result.mode === 'quad' && mapped.length === 4 && (
          <>
            <line
              x1={mapped[0].x}
              y1={mapped[0].y}
              x2={mapped[2].x}
              y2={mapped[2].y}
              stroke="#38bdf8"
              strokeWidth="1.6"
              strokeDasharray="6 4"
            />
            <g
              transform={`translate(${(mapped[0].x + mapped[2].x) / 2}, ${(mapped[0].y + mapped[2].y) / 2 - 8})`}
            >
              <rect x="-56" y="-10" width="112" height="19" rx="4" fill="#07101f" stroke="#0284c7" strokeWidth="0.8" />
              <text
                x="0"
                y="3"
                textAnchor="middle"
                fill="#7dd3fc"
                fontSize="9.5"
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
              >
                कर्ण: {formatCleanNum(result.diagonalFt, 1)}ft ({formatCleanNum(result.diagonalFt / karamFt, 1)} करम)
              </text>
            </g>
          </>
        )}

        {/* Center Area Summary Stamp */}
        <g transform={`translate(${cx}, ${cy + (result.mode === 'quad' ? 16 : 4)})`}>
          <rect x="-78" y="-14" width="156" height="30" rx="5" fill="#070c14" fillOpacity="0.88" stroke="#10b981" strokeWidth="0.9" />
          <text x="0" y="-1" textAnchor="middle" fill="#34d399" fontSize="10.5" fontWeight="900">
            {formatPatwariString(result.breakdown)}
          </text>
          <text
            x="0"
            y="11"
            textAnchor="middle"
            fill="#cbd5e1"
            fontSize="9"
            fontWeight="700"
            fontFamily="ui-monospace, monospace"
          >
            {result.breakdown.sqGaj.toFixed(1)} गज़ · {Math.round(result.sqFt).toLocaleString('en-IN')} ft²
          </text>
        </g>

        {/* Side Dimension Labels (Pushed slightly outside polygon edges) */}
        {sideInfos.map((edge, idx) => {
          if (!edge.p1 || !edge.p2) return null;
          const mx = (edge.p1.x + edge.p2.x) / 2;
          const my = (edge.p1.y + edge.p2.y) / 2;
          const dx = mx - cx;
          const dy = my - cy;
          const len = Math.hypot(dx, dy) || 1;
          const ox = mx + (dx / len) * 24;
          const oy = my + (dy / len) * 22;
          const clampedX = Math.max(62, Math.min(svgW - 62, ox));
          const clampedY = Math.max(18, Math.min(svgH - 12, oy));

          return (
            <g key={idx} transform={`translate(${clampedX}, ${clampedY})`}>
              <rect
                x="-58"
                y="-11"
                width="116"
                height="21"
                rx="4"
                fill="#070c14"
                fillOpacity="0.92"
                stroke="#1e293b"
                strokeWidth="0.9"
              />
              <text
                x="0"
                y="-1.5"
                textAnchor="middle"
                fill={edge.color}
                fontSize="8.5"
                fontWeight="800"
              >
                {edge.dir}
              </text>
              <text
                x="0"
                y="7.5"
                textAnchor="middle"
                fill="#f8fafc"
                fontSize="8.5"
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
              >
                {formatCleanNum(edge.ft, 1)}ft · {formatCleanNum(edge.ft / karamFt, 1)} करम
              </text>
            </g>
          );
        })}

        {/* Corner Vertices + Interior Angle Callouts */}
        {cornerLabels.map((c, idx) => {
          if (!c.pt) return null;
          const dx = c.pt.x - cx;
          const dy = c.pt.y - cy;
          const len = Math.hypot(dx, dy) || 1;
          const tx = c.pt.x - (dx / len) * 18;
          const ty = c.pt.y - (dy / len) * 16;

          return (
            <g key={idx}>
              <circle cx={c.pt.x} cy={c.pt.y} r="4.5" fill="#fbbf24" stroke="#050912" strokeWidth="1.5" />
              <text
                x={tx}
                y={ty + 3}
                textAnchor="middle"
                fill="#fde68a"
                fontSize="9"
                fontWeight="800"
                fontFamily="ui-monospace, monospace"
              >
                {c.deg.toFixed(1)}°
              </text>
            </g>
          );
        })}
      </svg>

      {/* Corner Angles & Brahmagupta vs Average Comparison Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-300">
        <span>
          {result.mode === 'quad'
            ? `कोने: NW ${result.anglesDeg.nw.toFixed(1)}° · NE ${result.anglesDeg.ne.toFixed(1)}° · SE ${result.anglesDeg.se.toFixed(1)}° · SW ${result.anglesDeg.sw.toFixed(1)}°`
            : `कोने: A ${(result.triangleAnglesDeg?.[0] ?? 0).toFixed(1)}° · B ${(result.triangleAnglesDeg?.[1] ?? 0).toFixed(1)}° · C ${(result.triangleAnglesDeg?.[2] ?? 0).toFixed(1)}°`}
        </span>
        {result.mode === 'quad' && (
          <span className="text-slate-400">
            औसत विधि: {(result.patwariAvgSqFt / 9).toFixed(1)} गज़ · ब्रह्मगुप्त: {(result.brahmaguptaSqFt / 9).toFixed(1)} गज़
          </span>
        )}
      </div>
    </div>
  );
}
