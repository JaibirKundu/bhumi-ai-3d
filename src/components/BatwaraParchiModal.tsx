import { useRef, useState } from 'react';
import { Check, Copy, Download, Printer, Send, X } from 'lucide-react';
import type { KhetState, MarlaStandard } from '../types/bhumi';
import type { BatwaraPlanResult } from '../utils/batwaraMath';
import {
  buildPatwariParchiText,
  formatCleanNum,
  getKhalPositionLabelHi,
  getLayoutModeLabelHi,
} from '../utils/batwaraMath';
import { computeAreaBreakdown, formatPatwariString } from '../utils/landMath';
import { buildWhatsAppUrl } from '../utils/smartBrain';
import { BatwaraBlueprintSvg } from './BatwaraBlueprintSvg';

interface BatwaraParchiModalProps {
  open: boolean;
  onClose: () => void;
  plan: BatwaraPlanResult;
  khet: KhetState;
  marlaStd: MarlaStandard;
}

export function BatwaraParchiModal({
  open,
  onClose,
  plan,
  khet,
  marlaStd,
}: BatwaraParchiModalProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  if (!open) return null;

  const parchiText = buildPatwariParchiText(plan, khet, marlaStd);
  const grossBreak = computeAreaBreakdown(plan.grossSqFt, marlaStd);
  const dedBreak = computeAreaBreakdown(plan.totalDeductionSqFt, marlaStd);
  const netBreak = computeAreaBreakdown(plan.netSqFt, marlaStd);
  const dateStr = new Date().toLocaleDateString('hi-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(parchiText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  /**
   * Renders the complete printable Patwari Parchi (Header + CAD Blueprint SVG +
   * Deductions + All Brothers Table) onto a crisp 1200px PNG and triggers download.
   */
  const handleDownloadPng = async () => {
    if (!svgRef.current || downloading) return;
    setDownloading(true);
    try {
      const svgXml = new XMLSerializer().serializeToString(svgRef.current);
      const svgBlob = new Blob([svgXml], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);

      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = svgUrl;
      });

      const W = 1200;
      const rowH = 38;
      const bpH = 740;
      const headerH = 148;
      const summaryH = 110;
      const tableHeaderH = 44;
      const tableH = tableHeaderH + plan.brothers.length * rowH + 24;
      const ch = khet.chauhaddi;
      const hasChauhaddi = Boolean(ch && (ch.north || ch.south || ch.east || ch.west));
      const footerH = hasChauhaddi ? 92 : 56;
      const H = headerH + bpH + summaryH + tableH + footerH;

      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(svgUrl);
        setDownloading(false);
        return;
      }

      // White architectural document canvas
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, W, H);

      // Header band
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, W, headerH);

      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('पटवारी बंटवारा पर्ची (Land Partition Blueprint)', 44, 52);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 18px "Plus Jakarta Sans", sans-serif';
      const metaLine = `दिनांक: ${dateStr}   ·   मानक: ${
        marlaStd === 272.25 ? 'गांव / पटवारी (1 करम = 5.5 ft · 272.25 ft²)' : 'शहरी / HSVP (1 करम = 5 ft · 225 ft²)'
      }`;
      ctx.fillText(metaLine, 44, 88);

      if (khet.killaKhasraNo?.trim()) {
        ctx.fillStyle = '#fde68a';
        ctx.font = 'bold 18px monospace';
        ctx.fillText(`खसरा / किल्ला नंबर: ${khet.killaKhasraNo.trim()}`, 44, 122);
      } else {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 16px monospace';
        ctx.fillText(
          `खेत नाप: ${formatCleanNum(plan.fieldLengthFt, 2)} × ${formatCleanNum(plan.fieldWidthFt, 2)} ft · ${getLayoutModeLabelHi(plan.layoutMode)}`,
          44,
          122,
        );
      }

      // Draw crisp SVG blueprint
      const bpPad = 40;
      ctx.drawImage(img, bpPad, headerH + 20, W - bpPad * 2, bpH - 36);
      URL.revokeObjectURL(svgUrl);

      // Summary strip (Gross, Deductions, Net)
      const sumY = headerH + bpH;
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(40, sumY, W - 80, summaryH - 14);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(40, sumY, W - 80, summaryH - 14);

      const colW = (W - 80) / 3;
      const summaryCols = [
        {
          title: 'कुल रकबा (Gross)',
          val: formatPatwariString(grossBreak),
          sub: `${grossBreak.sqGaj.toFixed(2)} गज़ · ${Math.round(plan.grossSqFt).toLocaleString('en-IN')} ft²`,
          color: '#0f172a',
        },
        {
          title: 'रास्ता + साइड गली + खाल कटौती',
          val: formatPatwariString(dedBreak),
          sub: `${(plan.totalDeductionSqFt / 9).toFixed(2)} गज़ · ${Math.round(plan.totalDeductionSqFt).toLocaleString('en-IN')} ft²`,
          color: '#b45309',
        },
        {
          title: `शुद्ध बंटवारा रकबा (योग ${plan.conservationPct.toFixed(1)}%)`,
          val: formatPatwariString(netBreak),
          sub: `${netBreak.sqGaj.toFixed(2)} गज़ · ${formatCleanNum(plan.usableLengthFt, 1)}×${formatCleanNum(plan.usableWidthFt, 1)} ft`,
          color: '#047857',
        },
      ];

      summaryCols.forEach((c, idx) => {
        const cx = 56 + idx * colW;
        ctx.fillStyle = '#64748b';
        ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(c.title, cx, sumY + 26);

        ctx.fillStyle = c.color;
        ctx.font = 'bold 19px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(c.val, cx, sumY + 54);

        ctx.fillStyle = '#475569';
        ctx.font = '600 14px monospace';
        ctx.fillText(c.sub, cx, sumY + 78);
      });

      // Brothers Table
      let curY = sumY + summaryH + 6;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(40, curY, W - 80, tableHeaderH);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('क्र.', 56, curY + 27);
      ctx.fillText('हिस्सेदार नाम', 110, curY + 27);
      ctx.fillText('हिस्सा %', 350, curY + 27);
      ctx.fillText('लंबाई × चौड़ाई (फुट व करम)', 460, curY + 27);
      ctx.fillText('कनाल · मरला · सरसाही', 770, curY + 27);
      ctx.fillText('वर्ग गज़', 1045, curY + 27);

      curY += tableHeaderH;
      plan.brothers.forEach((b, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
        ctx.fillRect(40, curY, W - 80, rowH);
        ctx.strokeStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(40, curY + rowH);
        ctx.lineTo(W - 40, curY + rowH);
        ctx.stroke();

        // Color swatch
        ctx.fillStyle = b.colorHex;
        ctx.fillRect(54, curY + 11, 14, 14);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 15px monospace';
        ctx.fillText(`${idx + 1}`, 76, curY + 24);

        ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(b.label.slice(0, 22), 110, curY + 24);

        ctx.fillStyle = '#047857';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(`${b.sharePct.toFixed(1)}%`, 350, curY + 24);

        ctx.fillStyle = '#1e293b';
        ctx.font = '600 14px monospace';
        ctx.fillText(
          `${formatCleanNum(b.spanXFt, 1)}×${formatCleanNum(b.spanYFt, 1)} ft (${formatCleanNum(b.spanXFt / plan.karamFt, 1)}×${formatCleanNum(b.spanYFt / plan.karamFt, 1)} क)`,
          460,
          curY + 24,
        );

        ctx.fillStyle = '#065f46';
        ctx.font = 'bold 14px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(b.patwariStr, 770, curY + 24);

        ctx.fillStyle = '#b45309';
        ctx.font = 'bold 15px monospace';
        ctx.fillText(`${b.sqGaj.toFixed(2)}`, 1045, curY + 24);

        curY += rowH;
      });

      // Chauhaddi + Footer
      curY += 22;
      if (hasChauhaddi && ch) {
        ctx.fillStyle = '#334155';
        ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          `चौहद्दी — उत्तर: ${ch.north || '-'}   ·   दक्षिण: ${ch.south || '-'}   ·   पूर्व: ${ch.east || '-'}   ·   पश्चिम: ${ch.west || '-'}`,
          44,
          curY,
        );
        curY += 32;
      }

      ctx.fillStyle = '#64748b';
      ctx.font = '600 13px monospace';
      ctx.fillText(
        `Bhumi-AI पटवारी बंटवारा पर्ची · 1 करम = ${plan.karamFt} ft · 1 सरसाही = ${(plan.karamFt * plan.karamFt).toFixed(2)} ft² · 1 मरला = ${marlaStd} ft²`,
        44,
        curY + 6,
      );

      const pngUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      link.href = pngUrl;
      link.download = `bhumi-batwara-parchi-${plan.shares}-shares.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Safe fallback: copy text if canvas export fails
      await handleCopy();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="पटवारी बंटवारा पर्ची"
    >
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white text-slate-900 rounded-xl border border-slate-300 shadow-2xl">
        {/* Top Modal Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-4 py-3 bg-slate-900 text-white border-b border-slate-700">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-emerald-400 truncate">
              पटवारी बंटवारा पर्ची व 2D नक्शा
            </h3>
            <p className="text-[11px] text-slate-300 truncate">
              दिनांक: {dateStr} · मानक: {marlaStd} ft² / मरला (1 करम = {plan.karamFt} ft)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer shrink-0"
            aria-label="बंद करें"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Printable Document Body */}
        <div className="p-4 sm:p-5 space-y-4">
          {/* Killa / Khasra & Cut Direction Meta */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 text-xs">
            <div className="font-bold text-slate-800">
              {khet.killaKhasraNo?.trim()
                ? `खसरा / किल्ला नंबर: ${khet.killaKhasraNo.trim()}`
                : `कुल खेत: ${formatCleanNum(plan.fieldLengthFt, 2)} × ${formatCleanNum(plan.fieldWidthFt, 2)} ft (${formatCleanNum(plan.fieldLengthFt / plan.karamFt, 2)} × ${formatCleanNum(plan.fieldWidthFt / plan.karamFt, 2)} करम)`}
            </div>
            <div className="text-slate-600 font-medium">
              {getLayoutModeLabelHi(plan.layoutMode)} · {getKhalPositionLabelHi(plan.khalPosition)}
            </div>
          </div>

          {/* Embedded High-Contrast Printable 2D CAD Blueprint */}
          <BatwaraBlueprintSvg
            svgRef={svgRef}
            plan={plan}
            theme="light"
            killaKhasraNo={khet.killaKhasraNo}
            chauhaddi={khet.chauhaddi}
          />

          {/* Strict Patwari Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-[11px] font-semibold text-slate-500">कुल रकबा (Gross)</div>
              <div className="font-bold text-slate-900 mt-0.5">{formatPatwariString(grossBreak)}</div>
              <div className="font-mono text-[11px] text-slate-600">
                {grossBreak.sqGaj.toFixed(2)} गज़ · {Math.round(plan.grossSqFt).toLocaleString('en-IN')} ft²
              </div>
            </div>
            <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
              <div className="text-[11px] font-semibold text-amber-800">
                रास्ता + साइड गली + खाल कटौती
              </div>
              <div className="font-bold text-amber-900 mt-0.5">{formatPatwariString(dedBreak)}</div>
              <div className="font-mono text-[11px] text-amber-800">
                {(plan.totalDeductionSqFt / 9).toFixed(2)} गज़ · {Math.round(plan.totalDeductionSqFt).toLocaleString('en-IN')} ft²
              </div>
            </div>
            <div className="p-3 rounded-lg bg-emerald-50/70 border border-emerald-200">
              <div className="text-[11px] font-semibold text-emerald-800">
                शुद्ध बंटवारा रकबा (योग {plan.conservationPct.toFixed(1)}%)
              </div>
              <div className="font-bold text-emerald-900 mt-0.5">{formatPatwariString(netBreak)}</div>
              <div className="font-mono text-[11px] text-emerald-800">
                {netBreak.sqGaj.toFixed(2)} गज़ · {formatCleanNum(plan.usableLengthFt, 1)}×
                {formatCleanNum(plan.usableWidthFt, 1)} ft
              </div>
            </div>
          </div>

          {/* Complete Brothers Table */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="py-2 px-2.5 font-semibold">हिस्सेदार</th>
                  <th className="py-2 px-2.5 font-semibold text-right">हिस्सा</th>
                  <th className="py-2 px-2.5 font-semibold">नाप (फुट व करम)</th>
                  <th className="py-2 px-2.5 font-semibold">कनाल · मरला · सरसाही</th>
                  <th className="py-2 px-2.5 font-semibold text-right">वर्ग गज़</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {plan.brothers.map((b) => (
                  <tr key={b.index} className="odd:bg-white even:bg-slate-50">
                    <td className="py-2 px-2.5 font-bold text-slate-900">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: b.colorHex }}
                        />
                        <div>
                          <div>{b.label}</div>
                          <div className="text-[10px] font-semibold text-emerald-700">
                            {b.accessBadgeText}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold text-emerald-700">
                      {b.sharePct.toFixed(1)}%
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-700 whitespace-nowrap">
                      {formatCleanNum(b.spanXFt, 1)}×{formatCleanNum(b.spanYFt, 1)} ft (
                      {formatCleanNum(b.spanXFt / plan.karamFt, 1)}×
                      {formatCleanNum(b.spanYFt / plan.karamFt, 1)} क)
                    </td>
                    <td className="py-2 px-2.5 font-bold text-slate-900">{b.patwariStr}</td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold text-amber-800">
                      {b.sqGaj.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Chauhaddi if entered */}
          {khet.chauhaddi &&
            (khet.chauhaddi.north ||
              khet.chauhaddi.south ||
              khet.chauhaddi.east ||
              khet.chauhaddi.west) && (
              <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span className="font-bold text-slate-900">चौहद्दी: </span>
                उत्तर: {khet.chauhaddi.north || '-'} · दक्षिण: {khet.chauhaddi.south || '-'} ·
                पूर्व: {khet.chauhaddi.east || '-'} · पश्चिम: {khet.chauhaddi.west || '-'}
              </div>
            )}
        </div>

        {/* Sticky Action Bar */}
        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-100 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPng}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloading ? 'बना रहा है...' : 'PNG पर्ची डाउनलोड'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>प्रिंट / PDF</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>कॉपी हो गया</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>पर्ची कॉपी</span>
                </>
              )}
            </button>

            <a
              href={buildWhatsAppUrl(parchiText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#16a34a] hover:bg-[#15803d] text-white text-xs font-bold transition-colors whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5" />
              <span>WhatsApp शेयर</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
