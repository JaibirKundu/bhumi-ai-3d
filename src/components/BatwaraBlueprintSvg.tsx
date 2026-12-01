import type { Ref } from 'react';
import type { BatwaraChauhaddi } from '../types/bhumi';
import type { BatwaraPlanResult, LabeledRect2D } from '../utils/batwaraMath';
import { formatCleanNum, getCompassEdgeDirs } from '../utils/batwaraMath';

interface BatwaraBlueprintSvgProps {
  plan: BatwaraPlanResult;
  theme?: 'dark' | 'light';
  killaKhasraNo?: string;
  chauhaddi?: BatwaraChauhaddi;
  compassRotationDeg?: number;
  selectedIdx?: number;
  hoveredIdx?: number | null;
  onSelectBrother?: (idx: number) => void;
  onHoverBrother?: (idx: number | null) => void;
  svgRef?: Ref<SVGSVGElement>;
}

const SVG_W = 640;
const SVG_H = 440;
const PAD_LEFT = 72;
const PAD_RIGHT = 38;
const PAD_TOP = 60;
const PAD_BOTTOM = 42;

export function BatwaraBlueprintSvg({
  plan,
  theme = 'dark',
  killaKhasraNo,
  chauhaddi,
  compassRotationDeg = 0,
  selectedIdx = 0,
  hoveredIdx = null,
  onSelectBrother,
  onHoverBrother,
  svgRef,
}: BatwaraBlueprintSvgProps) {
  const isLight = theme === 'light';
  const patternPrefix = isLight ? 'bp-light' : 'bp-dark';
  const edgeDirs = getCompassEdgeDirs(compassRotationDeg);

  const drawMaxW = SVG_W - PAD_LEFT - PAD_RIGHT;
  const drawMaxH = SVG_H - PAD_TOP - PAD_BOTTOM;

  const scale = Math.min(
    drawMaxW / Math.max(1, plan.fieldLengthFt),
    drawMaxH / Math.max(1, plan.fieldWidthFt),
  );

  const fieldPxW = plan.fieldLengthFt * scale;
  const fieldPxH = plan.fieldWidthFt * scale;
  const originX = PAD_LEFT + (drawMaxW - fieldPxW) / 2;
  const originY = PAD_TOP + (drawMaxH - fieldPxH) / 2;

  const toPxX = (ftX: number) => originX + ftX * scale;
  const toPxY = (ftY: number) => originY + ftY * scale;

  const totalLenKaram = plan.fieldLengthFt / plan.karamFt;
  const totalWidKaram = plan.fieldWidthFt / plan.karamFt;

  // Theme tokens
  const bgCanvas = isLight ? '#f8fafc' : '#070d18';
  const gridStroke = isLight ? '#cbd5e1' : '#1e293b';
  const outerFill = isLight ? '#ffffff' : '#0b1322';
  const outerStroke = isLight ? '#1e293b' : '#64748b';
  const dimLenColor = isLight ? '#0369a1' : '#38bdf8';
  const dimWidColor = isLight ? '#047857' : '#34d399';
  const dimBoxFill = isLight ? '#ffffff' : '#0c1526';
  const dimBoxText = isLight ? '#0f172a' : '#e0f2fe';
  const dimWidBoxFill = isLight ? '#ffffff' : '#0b1817';
  const dimWidBoxText = isLight ? '#064e3b' : '#d1fae5';
  const roadFill = isLight ? '#64748b' : '#334155';
  const roadStroke = isLight ? '#334155' : '#94a3b8';
  const plotTextMain = isLight ? '#0f172a' : '#ffffff';
  const plotTextSub = isLight ? '#1e293b' : '#e2e8f0';
  const plotTextArea = isLight ? '#7c2d12' : '#fef08a';
  const plotTextFront = isLight ? '#0369a1' : '#7dd3fc';
  const footerText = isLight ? '#334155' : '#94a3b8';

  const hasParallelKhal = plan.khalFt > 0 && plan.khalPosition === 'parallel_with_road';

  const renderRoadStrip = (rect: LabeledRect2D) => {
    const rx = toPxX(rect.x);
    const ry = toPxY(rect.y);
    const rw = Math.max(5, rect.widthFt * scale);
    const rh = Math.max(5, rect.heightFt * scale);
    const isVertical = rect.orientation === 'vertical';
    const labelCenterX = isVertical ? rx + rw / 2 : rx + rw * (hasParallelKhal ? 0.31 : 0.5);
    const labelCenterY = isVertical ? ry + rh * (hasParallelKhal ? 0.31 : 0.5) : ry + rh / 2;

    return (
      <g key={rect.id}>
        <rect
          x={rx}
          y={ry}
          width={rw}
          height={rh}
          fill={roadFill}
          stroke={roadStroke}
          strokeWidth="1.2"
        />
        {isVertical ? (
          <>
            <line
              x1={rx + rw / 2}
              y1={ry + 4}
              x2={rx + rw / 2}
              y2={ry + rh - 4}
              stroke="#fbbf24"
              strokeWidth="1.4"
              strokeDasharray="6 5"
              strokeOpacity="0.95"
            />
            {rh > 48 && (
              <g transform={`translate(${labelCenterX}, ${labelCenterY}) rotate(-90)`}>
                <rect
                  x="-64"
                  y="-9"
                  width="128"
                  height="18"
                  rx="3"
                  fill="#0f172a"
                  fillOpacity="0.94"
                  stroke="#f59e0b"
                  strokeWidth="0.7"
                />
                <text
                  x="0"
                  y="3.5"
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {rect.label}
                </text>
              </g>
            )}
          </>
        ) : (
          <>
            <line
              x1={rx + 6}
              y1={ry + rh / 2}
              x2={rx + rw - 6}
              y2={ry + rh / 2}
              stroke="#fbbf24"
              strokeWidth="1.4"
              strokeDasharray="7 5"
              strokeOpacity="0.95"
            />
            {rw > 64 && (
              <g transform={`translate(${labelCenterX}, ${labelCenterY})`}>
                <rect
                  x="-74"
                  y="-9"
                  width="148"
                  height="18"
                  rx="3"
                  fill="#0f172a"
                  fillOpacity="0.94"
                  stroke="#f59e0b"
                  strokeWidth="0.7"
                />
                <text
                  x="0"
                  y="3.5"
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {rect.label}
                </text>
              </g>
            )}
          </>
        )}
      </g>
    );
  };

  const renderKhalStrip = (rect: LabeledRect2D) => {
    const kx = toPxX(rect.x);
    const ky = toPxY(rect.y);
    const isVertical = rect.orientation === 'vertical';
    const rawW = rect.widthFt * scale;
    const rawH = rect.heightFt * scale;
    // Guarantee at least 4.5px crisp blue channel visibility even for narrow 1.5ft parallel khals
    const kw = isVertical ? Math.max(4.5, rawW) : Math.max(2, rawW);
    const kh = !isVertical ? Math.max(4.5, rawH) : Math.max(2, rawH);
    const showBadge = rect.id !== 'khal-spine-bottom';
    const badgeLabel =
      rect.id === 'khal-spine-top'
        ? `खाल ${formatCleanNum(plan.khalFt, 1)} ft (${formatCleanNum(plan.khalFt / plan.karamFt, 1)} करम)`
        : rect.label;
    const labelCenterX = isVertical ? kx + kw / 2 : kx + kw * (hasParallelKhal ? 0.72 : 0.5);
    const labelCenterY = isVertical ? ky + kh * (hasParallelKhal ? 0.72 : 0.5) : ky + kh / 2;

    return (
      <g key={rect.id}>
        <rect
          x={kx}
          y={ky}
          width={kw}
          height={kh}
          fill="#0284c7"
          stroke="#38bdf8"
          strokeWidth="1"
        />
        <rect x={kx} y={ky} width={kw} height={kh} fill={`url(#${patternPrefix}-water)`} />
        {showBadge && isVertical && kh > 54 && (
          <g transform={`translate(${labelCenterX}, ${labelCenterY}) rotate(-90)`}>
            <rect
              x="-52"
              y="-8"
              width="104"
              height="16"
              rx="3"
              fill="#082f49"
              fillOpacity="0.95"
              stroke="#38bdf8"
              strokeWidth="0.7"
            />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fill="#e0f2fe"
              fontSize="8.4"
              fontWeight="700"
              fontFamily="monospace"
            >
              {badgeLabel}
            </text>
          </g>
        )}
        {showBadge && !isVertical && kw > 64 && (
          <g transform={`translate(${labelCenterX}, ${labelCenterY})`}>
            <rect
              x="-54"
              y="-8"
              width="108"
              height="16"
              rx="3"
              fill="#082f49"
              fillOpacity="0.95"
              stroke="#38bdf8"
              strokeWidth="0.7"
            />
            <text
              x="0"
              y="3"
              textAnchor="middle"
              fill="#e0f2fe"
              fontSize="8.4"
              fontWeight="700"
              fontFamily="monospace"
            >
              {badgeLabel}
            </text>
          </g>
        )}
      </g>
    );
  };

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      className={`w-full h-auto block select-none rounded-lg border ${
        isLight ? 'border-slate-300 bg-slate-50' : 'border-slate-800/80 bg-[#070d18]'
      }`}
      role="img"
      aria-label="खेत बंटवारा 2D पटवारी नक्शा"
    >
      <defs>
        <pattern
          id={`${patternPrefix}-grid`}
          width="24"
          height="24"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 24 0 L 0 0 0 24"
            fill="none"
            stroke={gridStroke}
            strokeWidth="0.6"
            strokeOpacity={isLight ? '0.6' : '0.45'}
          />
        </pattern>
        <pattern
          id={`${patternPrefix}-water`}
          width="12"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <path
            d="M 0 6 Q 3 3 6 6 T 12 6"
            fill="none"
            stroke="#7dd3fc"
            strokeWidth="0.95"
            strokeOpacity="0.7"
          />
        </pattern>
      </defs>

      {/* Blueprint Grid Canvas */}
      <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={bgCanvas} />
      <rect x="0" y="0" width={SVG_W} height={SVG_H} fill={`url(#${patternPrefix}-grid)`} />

      {/* Optional Killa / Khasra Title Stamp (top-left) */}
      {killaKhasraNo?.trim() && (
        <text
          x="14"
          y="19"
          fill={isLight ? '#0f172a' : '#e2e8f0'}
          fontSize="10.5"
          fontWeight="700"
          fontFamily="monospace"
        >
          खसरा/किल्ला: {killaKhasraNo.trim().slice(0, 42)}
        </text>
      )}

      {/* Live Rotatable North Compass Rose (top-right) */}
      <g transform={`translate(${SVG_W - 28}, 26)`}>
        <circle
          cx="0"
          cy="0"
          r="14"
          fill={isLight ? '#ffffff' : '#0f172a'}
          stroke={isLight ? '#64748b' : '#334155'}
          strokeWidth="1.1"
        />
        <g transform={`rotate(${-compassRotationDeg})`}>
          <path d="M 0 -9 L 3.8 0 L 0 -2.5 L -3.8 0 Z" fill="#ef4444" />
          <path d="M 0 9 L 3 0 L 0 2.5 L -3 0 Z" fill="#64748b" />
        </g>
        <text
          x="0"
          y="-16"
          textAnchor="middle"
          fill={isLight ? '#0f172a' : '#34d399'}
          fontSize="8.2"
          fontWeight="800"
          fontFamily="monospace"
        >
          {edgeDirs.top}
        </text>
      </g>

      {/* Top Outer Length Dimension Callout + Cardinal Direction */}
      <g>
        <line
          x1={originX}
          y1={originY - 19}
          x2={originX + fieldPxW}
          y2={originY - 19}
          stroke={dimLenColor}
          strokeWidth="1.25"
        />
        <line
          x1={originX}
          y1={originY - 25}
          x2={originX}
          y2={originY - 6}
          stroke={dimLenColor}
          strokeWidth="1"
          strokeOpacity="0.7"
        />
        <line
          x1={originX + fieldPxW}
          y1={originY - 25}
          x2={originX + fieldPxW}
          y2={originY - 6}
          stroke={dimLenColor}
          strokeWidth="1"
          strokeOpacity="0.7"
        />
        <rect
          x={originX + fieldPxW / 2 - 134}
          y={originY - 32}
          width="268"
          height="20"
          rx="4"
          fill={dimBoxFill}
          stroke={dimLenColor}
          strokeWidth="0.9"
          strokeOpacity="0.6"
        />
        <text
          x={originX + fieldPxW / 2}
          y={originY - 18.5}
          textAnchor="middle"
          fill={dimBoxText}
          fontSize="9.8"
          fontWeight="700"
          fontFamily="monospace"
        >
          {edgeDirs.horizAxisHi}: {formatCleanNum(plan.fieldLengthFt, 1)} ft ({formatCleanNum(totalLenKaram, 1)} करम)
        </text>
      </g>

      {/* Left Outer Width Dimension Callout + Cardinal Direction */}
      <g>
        <line
          x1={originX - 19}
          y1={originY}
          x2={originX - 19}
          y2={originY + fieldPxH}
          stroke={dimWidColor}
          strokeWidth="1.25"
        />
        <line
          x1={originX - 25}
          y1={originY}
          x2={originX - 6}
          y2={originY}
          stroke={dimWidColor}
          strokeWidth="1"
          strokeOpacity="0.7"
        />
        <line
          x1={originX - 25}
          y1={originY + fieldPxH}
          x2={originX - 6}
          y2={originY + fieldPxH}
          stroke={dimWidColor}
          strokeWidth="1"
          strokeOpacity="0.7"
        />
        <g transform={`translate(${originX - 36}, ${originY + fieldPxH / 2}) rotate(-90)`}>
          <rect
            x="-126"
            y="-10"
            width="252"
            height="20"
            rx="4"
            fill={dimWidBoxFill}
            stroke={dimWidColor}
            strokeWidth="0.9"
            strokeOpacity="0.6"
          />
          <text
            x="0"
            y="3.5"
            textAnchor="middle"
            fill={dimWidBoxText}
            fontSize="9.8"
            fontWeight="700"
            fontFamily="monospace"
          >
            {edgeDirs.vertAxisHi}: {formatCleanNum(plan.fieldWidthFt, 1)} ft ({formatCleanNum(totalWidKaram, 1)} करम)
          </text>
        </g>
      </g>

      {/* Dynamic 4-Side Compass Edge Markers (plus optional Chauhaddi) */}
      <text
        x={originX + fieldPxW / 2}
        y={originY - 37}
        textAnchor="middle"
        fill={isLight ? '#047857' : '#34d399'}
        fontSize="8.8"
        fontWeight="700"
      >
        {edgeDirs.top}{chauhaddi?.north ? ` · ${chauhaddi.north.slice(0, 22)}` : ''}
      </text>
      <text
        x={originX + fieldPxW / 2}
        y={originY + fieldPxH + 14}
        textAnchor="middle"
        fill={footerText}
        fontSize="8.8"
        fontWeight="700"
      >
        {edgeDirs.bottom}{chauhaddi?.south ? ` · ${chauhaddi.south.slice(0, 22)}` : ''}
      </text>
      <g transform={`translate(${originX + fieldPxW + 15}, ${originY + fieldPxH / 2}) rotate(90)`}>
        <text textAnchor="middle" fill={isLight ? '#b45309' : '#fbbf24'} fontSize="8.8" fontWeight="700">
          {edgeDirs.right}{chauhaddi?.east ? ` · ${chauhaddi.east.slice(0, 18)}` : ''}
        </text>
      </g>

      {/* Outer Field Frame */}
      <rect
        x={originX}
        y={originY}
        width={fieldPxW}
        height={fieldPxH}
        fill={outerFill}
        stroke={outerStroke}
        strokeWidth="2"
      />

      {/* All Road Strips (Main Road, Center Spine, L-Access Leg, Side Road) */}
      {plan.roadRects.map(renderRoadStrip)}

      {/* All Water Khal Channels (Parallel Road-Side, Dual Spine, L-Access, or Boundary) */}
      {plan.khalRects.map(renderKhalStrip)}

      {/* Color-Coded Interactive Brother Plots */}
      {plan.brothers.map((b) => {
        const bx = toPxX(b.x);
        const by = toPxY(b.y);
        const bw = Math.max(2, b.spanXFt * scale);
        const bh = Math.max(2, b.spanYFt * scale);
        const isSelected = !isLight && b.index === selectedIdx;
        const isHovered = !isLight && b.index === hoveredIdx;
        const cx = bx + bw / 2;
        const cy = by + bh / 2;

        const lenKaram = formatCleanNum(b.spanXFt / plan.karamFt, 1);
        const widKaram = formatCleanNum(b.spanYFt / plan.karamFt, 1);
        const lenFt = formatCleanNum(b.spanXFt, 1);
        const widFt = formatCleanNum(b.spanYFt, 1);

        const showRichText = bw >= 94 && bh >= 66;
        const showFullText = !showRichText && bw >= 66 && bh >= 48;
        const showMediumText = !showRichText && !showFullText && bw >= 38 && bh >= 30;
        const showCompactNum =
          !showRichText && !showFullText && !showMediumText && bw >= 16 && bh >= 16;
        const shortName = b.label.length > 14 ? `${b.label.slice(0, 13)}…` : b.label;

        return (
          <g
            key={b.index}
            className={onSelectBrother ? 'cursor-pointer' : undefined}
            onClick={onSelectBrother ? () => onSelectBrother(b.index) : undefined}
            onMouseEnter={onHoverBrother ? () => onHoverBrother(b.index) : undefined}
            onMouseLeave={onHoverBrother ? () => onHoverBrother(null) : undefined}
          >
            <rect
              x={bx + 0.8}
              y={by + 0.8}
              width={Math.max(1, bw - 1.6)}
              height={Math.max(1, bh - 1.6)}
              fill={b.colorHex}
              fillOpacity={
                isLight ? 0.2 : isSelected ? 0.42 : isHovered ? 0.34 : 0.22
              }
              stroke={isSelected ? '#ffffff' : b.colorHex}
              strokeWidth={isSelected ? 2.4 : isLight ? 1.6 : 1.4}
            />

            {showRichText && (
              <g pointerEvents="none">
                <text
                  x={cx}
                  y={cy - 18}
                  textAnchor="middle"
                  fill={plotTextMain}
                  fontSize={bw > 136 ? '12' : '10.6'}
                  fontWeight="800"
                >
                  {shortName}
                </text>
                <text
                  x={cx}
                  y={cy - 3}
                  textAnchor="middle"
                  fill={plotTextFront}
                  fontSize="9.2"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {lenKaram} × {widKaram} करम
                </text>
                <text
                  x={cx}
                  y={cy + 10}
                  textAnchor="middle"
                  fill={plotTextSub}
                  fontSize="8.8"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {lenFt} × {widFt} ft
                </text>
                <text
                  x={cx}
                  y={cy + 24}
                  textAnchor="middle"
                  fill={plotTextArea}
                  fontSize="10.2"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {b.compactKms}
                </text>
              </g>
            )}

            {showFullText && (
              <g pointerEvents="none">
                <text
                  x={cx}
                  y={cy - 12}
                  textAnchor="middle"
                  fill={plotTextMain}
                  fontSize="10"
                  fontWeight="800"
                >
                  {shortName}
                </text>
                <text
                  x={cx}
                  y={cy + 2}
                  textAnchor="middle"
                  fill={plotTextFront}
                  fontSize="8.2"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {lenKaram}×{widKaram} करम
                </text>
                <text
                  x={cx}
                  y={cy + 15}
                  textAnchor="middle"
                  fill={plotTextArea}
                  fontSize="9.2"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {b.compactKms}
                </text>
              </g>
            )}

            {showMediumText && (
              <g pointerEvents="none">
                <text
                  x={cx}
                  y={cy - 3}
                  textAnchor="middle"
                  fill={plotTextMain}
                  fontSize="9"
                  fontWeight="800"
                >
                  {b.label.length <= 7 ? b.label : `#${b.index + 1}`}
                </text>
                <text
                  x={cx}
                  y={cy + 10}
                  textAnchor="middle"
                  fill={plotTextArea}
                  fontSize="8.4"
                  fontWeight="800"
                  fontFamily="monospace"
                >
                  {b.compactKms}
                </text>
              </g>
            )}

            {showCompactNum && (
              <text
                x={cx}
                y={cy + 3.5}
                textAnchor="middle"
                fill={plotTextMain}
                fontSize="8.5"
                fontWeight="800"
                fontFamily="monospace"
                pointerEvents="none"
              >
                {b.index + 1}
              </text>
            )}
          </g>
        );
      })}

      {/* Legend + Net Summary Footer */}
      <g transform={`translate(${originX}, ${SVG_H - 11})`}>
        <rect x="0" y="-8" width="9" height="9" fill={roadFill} stroke={roadStroke} strokeWidth="0.7" />
        <text x="13" y="0" fill={footerText} fontSize="8.8" fontWeight="600" fontFamily="monospace">
          रास्ता
        </text>
        <rect x="48" y="-8" width="9" height="9" fill="#0284c7" stroke="#38bdf8" strokeWidth="0.7" />
        <text x="61" y="0" fill={footerText} fontSize="8.8" fontWeight="600" fontFamily="monospace">
          पानी खाल
        </text>
        <text x="118" y="0" fill={footerText} fontSize="8.8" fontWeight="600" fontFamily="monospace">
          · शुद्ध: {(plan.netSqFt / 9).toFixed(1)} गज़ · कटौती: {(plan.totalDeductionSqFt / 9).toFixed(1)} गज़ · योग: {plan.conservationPct.toFixed(1)}%
        </text>
      </g>
    </svg>
  );
}
