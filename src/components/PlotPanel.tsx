import type { LengthUnit, MarlaStandard, PlotState } from '../types/bhumi';
import {
  computeAreaBreakdown,
  computeBoundaryWall,
  computeRegistryEstimate,
  formatINR,
  formatPatwariString,
  heronArea,
  toFeet,
  unitLabelHi,
} from '../utils/landMath';
import { getKaramFeet } from '../utils/batwaraMath';
import { MultiUnitStrip } from './MultiUnitStrip';

interface PlotPanelProps {
  plot: PlotState;
  marlaStd: MarlaStandard;
  onChange: (next: PlotState) => void;
}

export function PlotPanel({ plot, marlaStd, onChange }: PlotPanelProps) {
  const update = (patch: Partial<PlotState>) => onChange({ ...plot, ...patch });

  // Convert inputs to feet
  const lenFt = toFeet(plot.length, plot.unit);
  const widFt = toFeet(plot.width, plot.unit);
  const nFt = toFeet(plot.north, plot.unit);
  const sFt = toFeet(plot.south, plot.unit);
  const eFt = toFeet(plot.east, plot.unit);
  const wFt = toFeet(plot.west, plot.unit);
  const dFt = toFeet(plot.diagonal, plot.unit);

  let sqFt = 0;
  let perimeterFt = 0;
  let exactDiagUsed = false;

  if (plot.shape === 'rect') {
    sqFt = lenFt * widFt;
    perimeterFt = 2 * (lenFt + widFt);
  } else {
    perimeterFt = nFt + sFt + eFt + wFt;
    if (dFt > 0) {
      const t1 = heronArea(nFt, wFt, dFt);
      const t2 = heronArea(sFt, eFt, dFt);
      if (t1.valid && t2.valid) {
        sqFt = t1.area + t2.area;
        exactDiagUsed = true;
      } else {
        sqFt = ((nFt + sFt) / 2) * ((eFt + wFt) / 2);
      }
    } else {
      sqFt = ((nFt + sFt) / 2) * ((eFt + wFt) / 2);
    }
  }

  const area = computeAreaBreakdown(sqFt, marlaStd);
  const registry = computeRegistryEstimate(
    area.sqGaj,
    plot.ratePerGaj,
    plot.buyerType,
    plot.isUrban,
  );
  const wall = computeBoundaryWall(perimeterFt, plot.wallHeightFt, plot.wallThicknessIn);
  const uLabel = unitLabelHi(plot.unit);
  const karamFt = getKaramFeet(marlaStd);

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden min-w-0">
      {/* Plot & Rudi Dimensions */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3 sm:p-4 w-full max-w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-800">
          <h2 className="text-sm font-bold text-sky-400">प्लॉट / रूड़ी नाप (सीधा व टेढ़ा)</h2>
          <div className="flex items-center gap-1 p-0.5 bg-[#070c14] rounded-md border border-slate-800">
            {(['rect', 'rudi'] as const).map((shape) => (
              <button
                key={shape}
                type="button"
                onClick={() => update({ shape })}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  plot.shape === shape
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {shape === 'rect' ? 'सीधा प्लॉट' : 'टेढ़ी रूड़ी (4 भुजा)'}
              </button>
            ))}
          </div>
        </div>

        {/* Unit Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-semibold text-slate-400">नाप की इकाई:</span>
          <div className="flex flex-wrap items-center gap-1">
            {(['ft', 'gaj', 'karam', 'm'] as LengthUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => update({ unit: u })}
                className={`px-2.5 py-1 rounded-md text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  plot.unit === u
                    ? 'bg-sky-500 text-slate-950'
                    : 'bg-[#070c14] border border-slate-700 text-slate-300 hover:border-slate-500'
                }`}
              >
                {unitLabelHi(u)}
              </button>
            ))}
          </div>
        </div>

        {plot.shape === 'rect' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="min-w-0 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-400">
                लंबाई / फ्रंट ({uLabel})
              </label>
              <input
                type="number"
                min={1}
                value={plot.length || ''}
                onChange={(e) => update({ length: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
              <MultiUnitStrip feet={lenFt} karamFt={karamFt} compact />
            </div>
            <div className="min-w-0 space-y-1.5">
              <label className="block text-xs font-semibold text-slate-400">
                चौड़ाई / गहराई ({uLabel})
              </label>
              <input
                type="number"
                min={1}
                value={plot.width || ''}
                onChange={(e) => update({ width: Math.max(0, Number(e.target.value)) })}
                className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
              <MultiUnitStrip feet={widFt} karamFt={karamFt} compact />
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="min-w-0 space-y-1">
                <label className="block text-xs font-semibold text-slate-400">
                  उत्तर भुजा ({uLabel})
                </label>
                <input
                  type="number"
                  min={1}
                  value={plot.north || ''}
                  onChange={(e) => update({ north: Math.max(0, Number(e.target.value)) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={nFt} karamFt={karamFt} compact />
              </div>
              <div className="min-w-0 space-y-1">
                <label className="block text-xs font-semibold text-slate-400">
                  दक्षिण भुजा ({uLabel})
                </label>
                <input
                  type="number"
                  min={1}
                  value={plot.south || ''}
                  onChange={(e) => update({ south: Math.max(0, Number(e.target.value)) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={sFt} karamFt={karamFt} compact />
              </div>
              <div className="min-w-0 space-y-1">
                <label className="block text-xs font-semibold text-slate-400">
                  पूर्व भुजा ({uLabel})
                </label>
                <input
                  type="number"
                  min={1}
                  value={plot.east || ''}
                  onChange={(e) => update({ east: Math.max(0, Number(e.target.value)) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={eFt} karamFt={karamFt} compact />
              </div>
              <div className="min-w-0 space-y-1">
                <label className="block text-xs font-semibold text-slate-400">
                  पश्चिम भुजा ({uLabel})
                </label>
                <input
                  type="number"
                  min={1}
                  value={plot.west || ''}
                  onChange={(e) => update({ west: Math.max(0, Number(e.target.value)) })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
                />
                <MultiUnitStrip feet={wFt} karamFt={karamFt} compact />
              </div>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-sky-400">
                तिरछी नाप / विकर्ण ({uLabel}) — सटीक हेरोन नाप के लिए (वैकल्पिक, 0 = औसत विधि)
              </label>
              <input
                type="number"
                min={0}
                value={plot.diagonal}
                onChange={(e) => update({ diagonal: Math.max(0, Number(e.target.value)) })}
                className="w-full px-2.5 py-2 rounded-lg bg-[#070c14] border border-sky-800/70 text-sm font-mono font-bold text-sky-100 focus:border-sky-400 focus:outline-none"
              />
              {dFt > 0 && <MultiUnitStrip feet={dFt} karamFt={karamFt} compact />}
              <div className="text-[11px] text-slate-400 mt-1">
                सक्रिय विधि:{' '}
                <span className="text-emerald-400 font-semibold">
                  {exactDiagUsed ? 'सटीक विकर्ण (हेरोन त्रिकोण)' : 'पटवारी औसत भुजा विधि'}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="mt-3 pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-400">कुल क्षेत्रफल</span>
          <span className="font-mono tabular-nums font-bold text-emerald-400">
            {area.sqGaj.toFixed(2)} गज़ · {formatPatwariString(area)}
          </span>
        </div>
      </div>

      {/* Valuation & Stamp Duty / Registry */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800">
          <h3 className="text-xs font-bold text-amber-400">कीमत व रजिस्ट्री खर्च (हरियाणा दरें)</h3>
          <button
            type="button"
            onClick={() => update({ isUrban: !plot.isUrban })}
            className="text-xs font-semibold text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
          >
            {plot.isUrban ? 'शहरी क्षेत्र (बदलें)' : 'ग्रामीण क्षेत्र (बदलें)'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              भाव (₹ प्रति वर्ग गज़)
            </label>
            <input
              type="number"
              min={0}
              step={500}
              value={plot.ratePerGaj || ''}
              onChange={(e) => update({ ratePerGaj: Math.max(0, Number(e.target.value)) })}
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">खरीदार श्रेणी</label>
            <select
              value={plot.buyerType}
              onChange={(e) =>
                update({ buyerType: e.target.value as PlotState['buyerType'] })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-bold text-slate-100 focus:border-amber-500 focus:outline-none"
            >
              <option value="female">महिला ({plot.isUrban ? '5%' : '3%'})</option>
              <option value="joint">संयुक्त ({plot.isUrban ? '6%' : '4%'})</option>
              <option value="male">पुरुष ({plot.isUrban ? '7%' : '5%'})</option>
            </select>
          </div>
        </div>

        <table className="w-full text-xs">
          <tbody className="divide-y divide-slate-800/80">
            <tr>
              <td className="py-1.5 text-slate-400">प्लॉट की कुल कीमत</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-bold text-slate-100">
                {formatINR(registry.propertyValue)}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-400">स्टाम्प ड्यूटी ({registry.stampPct}%)</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-bold text-amber-400">
                {formatINR(registry.stampDuty)}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-400">रजिस्ट्रेशन शुल्क</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-semibold text-slate-200">
                {formatINR(registry.regFee)}
              </td>
            </tr>
            <tr>
              <td className="py-1.5 text-slate-200 font-semibold">कुल खर्च (रजिस्ट्री सहित)</td>
              <td className="py-1.5 text-right font-mono tabular-nums font-bold text-emerald-400">
                {formatINR(registry.totalCost)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Boundary Wall & Bricks Estimator */}
      <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-4">
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-800">
          <h3 className="text-xs font-bold text-sky-400">चारदीवारी (बाउंड्री वॉल) व ईंट हिसाब</h3>
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={plot.showWall3D}
              onChange={(e) => update({ showWall3D: e.target.checked })}
              className="accent-emerald-500 w-4 h-4 rounded"
            />
            <span>3D में दीवार दिखाएं</span>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-3">
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">
              दीवार ऊंचाई (फुट)
            </label>
            <input
              type="number"
              min={3}
              max={12}
              value={plot.wallHeightFt}
              onChange={(e) =>
                update({ wallHeightFt: Math.max(2, Math.min(14, Number(e.target.value) || 6)) })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-400 mb-1">दीवार मोटाई</label>
            <select
              value={plot.wallThicknessIn}
              onChange={(e) =>
                update({ wallThicknessIn: Number(e.target.value) === 9 ? 9 : 4.5 })
              }
              className="w-full px-3 py-2 rounded-lg bg-[#070c14] border border-slate-700 text-sm font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
            >
              <option value={9}>9 इंच (पक्की बाहरी दीवार)</option>
              <option value={4.5}>4.5 इंच (आधी ईंट दीवार)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800 text-xs">
          <div>
            <div className="text-slate-400">कुल ईंटें</div>
            <div className="font-mono tabular-nums font-bold text-slate-100 mt-0.5">
              {wall.totalBricks.toLocaleString('en-IN')}
            </div>
          </div>
          <div>
            <div className="text-slate-400">सीमेंट कट्टे</div>
            <div className="font-mono tabular-nums font-bold text-slate-100 mt-0.5">
              {wall.cementBags} बैग
            </div>
          </div>
          <div>
            <div className="text-slate-400">रेत</div>
            <div className="font-mono tabular-nums font-bold text-slate-100 mt-0.5">
              {wall.sandCft} cft
            </div>
          </div>
          <div>
            <div className="text-slate-400">अनुमानित खर्च</div>
            <div className="font-mono tabular-nums font-bold text-emerald-400 mt-0.5">
              {formatINR(wall.estimatedCost)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
