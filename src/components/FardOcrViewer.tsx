import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Boxes,
  Camera,
  Check,
  Copy,
  FileSearch,
  Image as ImageIcon,
  Maximize2,
  RotateCcw,
  RotateCw,
  ScanText,
  Sparkles,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { BatwaraHandoffPayload, MarlaStandard, SavedRecord } from '../types/bhumi';
import { formatPatwariString } from '../utils/landMath';
import { formatCleanNum } from '../utils/patwariMathEngine';
import {
  type ParsedFardData,
  computeFardHissa,
  parseFardOcrText,
} from '../utils/fardParser';
import { NumericInput } from './NumericInput';

interface FardOcrViewerProps {
  marlaStd: MarlaStandard;
  onSaveRecord?: (rec: Omit<SavedRecord, 'id' | 'timestamp'>) => void;
  onSendAllToBatwara?: (payload: BatwaraHandoffPayload) => void;
}

const ZOOM_PRESETS = [1, 2, 4, 6, 8];

const AREA_PRESETS: Array<{ label: string; killa: number; kanal: number; marla: number }> = [
  { label: '1 किल्ला (8-0)', killa: 1, kanal: 0, marla: 0 },
  { label: '2 किल्ला (16-0)', killa: 2, kanal: 0, marla: 0 },
  { label: '4 कनाल (4-0)', killa: 0, kanal: 4, marla: 0 },
  { label: '1 कनाल (1-0)', killa: 0, kanal: 1, marla: 0 },
];

const SHARE_PRESETS: Array<{ label: string; num: number; den: number }> = [
  { label: '1/2', num: 1, den: 2 },
  { label: '1/3', num: 1, den: 3 },
  { label: '1/4', num: 1, den: 4 },
  { label: '1/6', num: 1, den: 6 },
  { label: '1/8', num: 1, den: 8 },
  { label: '3/16', num: 3, den: 16 },
];

function clampZoom(z: number): number {
  return Math.max(1, Math.min(8, Number(z.toFixed(2))));
}

/** Total value of a Kanal-Marla-Sarsahi record expressed in sarsahi units. */
function kmsUnits(rec: { killa: number; kanal: number; marla: number; sarsahi: number }): number {
  return rec.killa * 8 * 20 * 9 + rec.kanal * 20 * 9 + rec.marla * 9 + rec.sarsahi;
}

export function FardOcrViewer({ marlaStd, onSaveRecord, onSendAllToBatwara }: FardOcrViewerProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  // Image & Ultra-Zoom Viewer State (1x–8x)
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [rotation, setRotation] = useState<number>(0);
  const [sharpMode, setSharpMode] = useState<boolean>(true);
  const [fullscreenOpen, setFullscreenOpen] = useState<boolean>(false);

  // Active pointers for smooth drag-to-pan and 2-finger pinch-to-zoom
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const panStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);

  // Offline Tesseract.js OCR State
  const [ocrLang, setOcrLang] = useState<'eng' | 'hin+eng'>('eng');
  const [ocrRunning, setOcrRunning] = useState<boolean>(false);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [ocrStatus, setOcrStatus] = useState<string>('');
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState<string>('');
  const [parsed, setParsed] = useState<ParsedFardData | null>(null);

  // Instant Hissa / Area Calculator State (free-editing NumericInput)
  const [khasraNote, setKhasraNote] = useState<string>('');
  const [totalKilla, setTotalKilla] = useState<number>(1);
  const [totalKanal, setTotalKanal] = useState<number>(0);
  const [totalMarla, setTotalMarla] = useState<number>(0);
  const [totalSarsahi, setTotalSarsahi] = useState<number>(0);
  const [shareNum, setShareNum] = useState<number>(1);
  const [shareDen, setShareDen] = useState<number>(4);
  const [calcSyncRev, setCalcSyncRev] = useState<number>(0);

  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [sentAllNotice, setSentAllNotice] = useState<boolean>(false);

  // Cleanup blob URL on unmount / change
  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  const clampPanForZoom = (nextX: number, nextY: number, z: number) => {
    if (z <= 1.01) return { x: 0, y: 0 };
    const box = viewportRef.current?.getBoundingClientRect();
    const maxX = box ? (box.width * (z - 1)) / 2 + 40 : 400 * z;
    const maxY = box ? (box.height * (z - 1)) / 2 + 40 : 300 * z;
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  };

  const applyZoom = (targetZoom: number) => {
    const z = clampZoom(targetZoom);
    setZoom(z);
    setPan((prev) => clampPanForZoom(prev.x, prev.y, z));
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
  };

  const handleFilePicked = (file: File | undefined) => {
    if (!file) return;
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    const nextUrl = URL.createObjectURL(file);
    setImageUrl(nextUrl);
    setImageName(file.name);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
    setOcrError(null);
    setOcrStatus('');
    setOcrProgress(0);
  };

  const handleClearImage = () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
    setImageUrl(null);
    setImageName('');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setRotation(0);
    setOcrError(null);
    setOcrStatus('');
    setOcrProgress(0);
    setFullscreenOpen(false);
  };

  // Pointer drag-to-pan + 2-finger pinch-to-zoom handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 1) {
      panStartRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
      pinchStartRef.current = null;
    } else if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = { dist: Math.max(1, dist), zoom };
      panStartRef.current = null;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const nextZoom = clampZoom(pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist));
      setZoom(nextZoom);
      setPan((prev) => clampPanForZoom(prev.x, prev.y, nextZoom));
      return;
    }

    if (pointersRef.current.size === 1 && panStartRef.current && zoom > 1) {
      const dx = e.clientX - panStartRef.current.x;
      const dy = e.clientY - panStartRef.current.y;
      setPan(clampPanForZoom(panStartRef.current.px + dx, panStartRef.current.py + dy, zoom));
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);
    if (pointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (pointersRef.current.size === 1) {
      const remaining = Array.from(pointersRef.current.values())[0];
      panStartRef.current = { x: remaining.x, y: remaining.y, px: pan.x, py: pan.y };
    } else {
      panStartRef.current = null;
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!imageUrl) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.45 : -0.45;
    applyZoom(zoom + delta);
  };

  // Build enhanced grayscale/contrast canvas for Tesseract OCR (either zoomed viewport or full image)
  const buildOcrCanvas = (mode: 'viewport' | 'full'): HTMLCanvasElement | null => {
    const img = imgRef.current;
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;

    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    const rot = ((rotation % 360) + 360) % 360;
    const swapped = rot === 90 || rot === 270;
    const rotW = swapped ? nh : nw;
    const rotH = swapped ? nw : nh;

    // 1. Render rotated full source image onto a temporary canvas
    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = rotW;
    fullCanvas.height = rotH;
    const fCtx = fullCanvas.getContext('2d');
    if (!fCtx) return null;

    fCtx.save();
    fCtx.translate(rotW / 2, rotH / 2);
    fCtx.rotate((rot * Math.PI) / 180);
    fCtx.drawImage(img, -nw / 2, -nh / 2, nw, nh);
    fCtx.restore();

    let sx = 0;
    let sy = 0;
    let sw = rotW;
    let sh = rotH;

    // 2. Map the exact visible viewport onto the rotated source using scale/panX/panY.
    if (mode === 'viewport' && viewportRef.current && zoom > 1.05) {
      const vpRect = viewportRef.current.getBoundingClientRect();
      // offsetWidth/Height are the untransformed layout box; getBoundingClientRect includes the CSS transform.
      const layoutW = img.offsetWidth;
      const layoutH = img.offsetHeight;
      if (layoutW > 0 && layoutH > 0) {
        // Layout px per rotated-canvas px, then scaled by the CSS zoom factor.
        const layoutPerSource = swapped ? layoutH / nh : layoutW / nw;
        const pxPerSource = layoutPerSource * zoom;
        // The flex-centered image keeps its layout center; pan shifts that center in viewport px.
        const centerX = vpRect.left + vpRect.width / 2 + pan.x;
        const centerY = vpRect.top + vpRect.height / 2 + pan.y;

        const x0 = Math.max(0, Math.min(rotW, (vpRect.left - centerX) / pxPerSource + rotW / 2));
        const x1 = Math.max(0, Math.min(rotW, (vpRect.right - centerX) / pxPerSource + rotW / 2));
        const y0 = Math.max(0, Math.min(rotH, (vpRect.top - centerY) / pxPerSource + rotH / 2));
        const y1 = Math.max(0, Math.min(rotH, (vpRect.bottom - centerY) / pxPerSource + rotH / 2));

        if (x1 - x0 > 1 && y1 - y0 > 1) {
          sx = Math.floor(x0);
          sy = Math.floor(y0);
          sw = Math.max(20, Math.ceil(x1) - sx);
          sh = Math.max(20, Math.ceil(y1) - sy);
          sw = Math.min(sw, rotW - sx);
          sh = Math.min(sh, rotH - sy);
        }
      }
    }

    // 3. Upscale the crop 3x so small Jamabandi digits stay crisp for Tesseract.
    const maxOut = 4200;
    let scale = mode === 'viewport' ? 3 : Math.min(2, 2400 / Math.max(sw, sh));
    if (Math.max(sw, sh) * scale > maxOut) scale = maxOut / Math.max(sw, sh);

    const outCanvas = document.createElement('canvas');
    outCanvas.width = Math.max(1, Math.round(sw * scale));
    outCanvas.height = Math.max(1, Math.round(sh * scale));
    const oCtx = outCanvas.getContext('2d');
    if (!oCtx) return null;

    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = 'high';
    oCtx.fillStyle = '#ffffff';
    oCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    oCtx.filter = sharpMode
      ? 'grayscale(100%) contrast(165%) brightness(107%)'
      : 'grayscale(100%) contrast(130%)';
    oCtx.drawImage(fullCanvas, sx, sy, sw, sh, 0, 0, outCanvas.width, outCanvas.height);

    return outCanvas;
  };

  const applyParsedResults = (data: ParsedFardData) => {
    setParsed(data);
    let updated = false;
    if (data.areas.length > 0) {
      // The biggest Kanal-Marla pair is the total Khewat area; the smaller pairs are parcels.
      const totalKms = data.areas.reduce((best, area) =>
        kmsUnits(area) > kmsUnits(best) ? area : best,
      );
      setTotalKilla(totalKms.killa);
      setTotalKanal(totalKms.kanal);
      setTotalMarla(totalKms.marla);
      setTotalSarsahi(totalKms.sarsahi);
      updated = true;
    }
    if (data.shares.length > 0) {
      const firstShare = data.shares[0];
      setShareNum(firstShare.numerator);
      setShareDen(firstShare.denominator);
      updated = true;
    }
    if (data.khasras.length > 0 && !khasraNote) {
      setKhasraNote(data.khasras[0]);
    }
    if (updated) {
      setCalcSyncRev((r) => r + 1);
    }
  };

  const runOfflineOcr = async (mode: 'viewport' | 'full') => {
    if (!imageUrl || ocrRunning) return;
    setOcrRunning(true);
    setOcrError(null);
    setOcrProgress(4);
    setOcrStatus('ऑफ़लाइन OCR इंजन तैयार हो रहा है...');

    let worker: Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>> | null = null;
    try {
      const canvas = buildOcrCanvas(mode);
      if (!canvas) {
        throw new Error('छवि अभी लोड नहीं हुई है। कृपया 1 सेकंड बाद पुनः प्रयास करें।');
      }

      const { createWorker } = await import('tesseract.js');
      worker = await createWorker(ocrLang, 1, {
        logger: (m) => {
          if (typeof m.progress === 'number') {
            setOcrProgress(Math.max(5, Math.min(100, Math.round(m.progress * 100))));
          }
          if (m.status === 'loading tesseract core') {
            setOcrStatus('Tesseract कोर लोड हो रहा है...');
          } else if (m.status === 'loading language traineddata') {
            setOcrStatus(
              ocrLang === 'hin+eng'
                ? 'हिंदी + अंक भाषा डेटा लोड/कैश हो रहा है...'
                : 'अंग्रेजी + अंक भाषा डेटा लोड/कैश हो रहा है...',
            );
          } else if (m.status === 'initializing api') {
            setOcrStatus('OCR इंजन सक्रिय हो रहा है...');
          } else if (m.status === 'recognizing text') {
            setOcrStatus(
              mode === 'viewport'
                ? 'ज़ूम किए गए हिस्से से रकबा व हिस्सा पढ़ा जा रहा है...'
                : 'पूरी फर्द से रकबा व हिस्सा पढ़ा जा रहा है...',
            );
          }
        },
      });

      const result = await worker.recognize(canvas);
      const rawText = (result.data.text || '').trim();
      setOcrText(rawText);
      setOcrProgress(100);

      if (!rawText) {
        setOcrStatus('कोई स्पष्ट अक्षर नहीं मिला — ज़ूम (4x–6x) करके सिर्फ़ संख्या वाला हिस्सा स्कैन करें।');
        setParsed(null);
      } else {
        const data = parseFardOcrText(rawText);
        applyParsedResults(data);
        setOcrStatus(
          `स्कैन पूरा हुआ · ${data.areas.length} रकबा और ${data.shares.length} हिस्सा भिन्न मिले`,
        );
      }
    } catch {
      setOcrError(
        'ऑफ़लाइन OCR डेटा अभी कैश में नहीं मिला या छवि धुंधली है। पहली बार इंटरनेट से भाषा डेटा अपने-आप कैश होता है — तब तक आप 8x ज़ूम करके नीचे सीधे रकबा व हिस्सा भर सकते हैं।',
      );
      setOcrStatus('');
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch {
          // ignore cleanup error
        }
      }
      setOcrRunning(false);
    }
  };

  const handleManualParseText = () => {
    if (!ocrText.trim()) return;
    const data = parseFardOcrText(ocrText);
    applyParsedResults(data);
    setOcrStatus(
      `टेक्स्ट से निकाला गया · ${data.areas.length} रकबा व ${data.shares.length} हिस्सा मिले`,
    );
  };

  // Instant live Hissa calculation
  const hissaResult = useMemo(
    () =>
      computeFardHissa(
        totalKilla,
        totalKanal,
        totalMarla,
        totalSarsahi,
        shareNum,
        shareDen,
        marlaStd,
        khasraNote,
      ),
    [totalKilla, totalKanal, totalMarla, totalSarsahi, shareNum, shareDen, marlaStd, khasraNote],
  );

  // Every detected भाग fraction applied to the largest Kanal-Marla (total Khewat) area.
  const shareRows = useMemo(() => {
    if (!parsed || parsed.shares.length === 0) return [];
    const hasTotal =
      kmsUnits({ killa: totalKilla, kanal: totalKanal, marla: totalMarla, sarsahi: totalSarsahi }) >
      0;
    if (!hasTotal) return [];
    return parsed.shares.map((share) => {
      const result = computeFardHissa(
        totalKilla,
        totalKanal,
        totalMarla,
        totalSarsahi,
        share.numerator,
        share.denominator,
        marlaStd,
      );
      return { share, result };
    });
  }, [parsed, totalKilla, totalKanal, totalMarla, totalSarsahi, marlaStd]);

  // Every detected Jamabandi parcel, valued in Kanal-Marla-Sarsahi and square yards.
  const areaRows = useMemo(() => {
    if (!parsed || parsed.areas.length === 0) return [];
    return parsed.areas.map((area) => {
      const result = computeFardHissa(area.killa, area.kanal, area.marla, area.sarsahi, 1, 1, marlaStd);
      return { area, sqFt: result.totalSqFt, breakdown: result.totalBreakdown };
    });
  }, [parsed, marlaStd]);

  const totalAreaLabel = useMemo(() => {
    if (areaRows.length === 0) return '';
    return areaRows.reduce((best, row) =>
      kmsUnits(row.area) > kmsUnits(best.area) ? row : best,
    ).area.label;
  }, [areaRows]);

  const handleSendAllToBatwara = () => {
    if (!onSendAllToBatwara || shareRows.length === 0 || hissaResult.totalSqFt <= 0) return;
    onSendAllToBatwara({
      source: 'Fard OCR',
      areaSqFt: hissaResult.totalSqFt,
      shares: shareRows.map(({ share }, index) => ({
        name: `हिस्सेदार ${index + 1}`,
        numerator: share.numerator,
        denominator: share.denominator,
        percent: (share.numerator / share.denominator) * 100,
      })),
      killaKhasraNo: khasraNote.trim() || undefined,
      note: `कुल खेवट ${formatPatwariString(hissaResult.totalBreakdown)}`,
    });
    setSentAllNotice(true);
    window.setTimeout(() => setSentAllNotice(false), 2400);
  };

  const handleCopyHissa = async () => {
    try {
      await navigator.clipboard.writeText(hissaResult.reportText);
      setCopiedReport(true);
      window.setTimeout(() => setCopiedReport(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveHissaParchi = () => {
    if (!onSaveRecord || hissaResult.shareSqFt <= 0) return;
    onSaveRecord({
      title: `फर्द हिस्सा (${formatCleanNum(shareNum, 2)}/${formatCleanNum(shareDen, 2)})`,
      folder: 'folderSatDocs',
      headline: formatPatwariString(hissaResult.shareBreakdown),
      subline: `कुल ${formatPatwariString(hissaResult.totalBreakdown)} का ${hissaResult.sharePct.toFixed(2)}% (${formatCleanNum(hissaResult.shareBreakdown.sqGaj, 1)} गज़)`,
      sqFt: hissaResult.shareSqFt,
      sqGaj: hissaResult.shareBreakdown.sqGaj,
      marlaStd,
      killaKhasraNo: khasraNote.trim() || undefined,
      reportText: hissaResult.reportText,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const renderViewerStage = (isModal: boolean) => (
    <div className="space-y-2.5">
      {/* Zoom Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {ZOOM_PRESETS.map((z) => (
            <button
              key={z}
              type="button"
              onClick={() => applyZoom(z)}
              className={`px-2 py-1 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                Math.abs(zoom - z) < 0.2
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-[#070c14] border border-slate-700 text-slate-200 hover:border-emerald-500'
              }`}
            >
              {z}x
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSharpMode((s) => !s)}
            title="धुंधली फर्द साफ़ दिखाएं"
            className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer border ${
              sharpMode
                ? 'bg-amber-500/20 border-amber-500/60 text-amber-200'
                : 'bg-[#070c14] border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>शार्प</span>
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            title="90° घुमाएं"
            className="p-1.5 rounded bg-[#070c14] border border-slate-700 text-slate-200 hover:border-sky-400 cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="रीसेट व्यू"
            className="p-1.5 rounded bg-[#070c14] border border-slate-700 text-slate-200 hover:border-sky-400 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          {!isModal && (
            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              title="बड़ी स्क्रीन में देखें"
              className="p-1.5 rounded bg-[#070c14] border border-slate-700 text-emerald-300 hover:border-emerald-400 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Smooth 1x–8x Zoom Slider */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => applyZoom(zoom - 0.5)}
          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          aria-label="ज़ूम कम करें"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <input
          type="range"
          min={1}
          max={8}
          step={0.1}
          value={zoom}
          onChange={(e) => applyZoom(Number(e.target.value))}
          className="flex-1 accent-emerald-500 cursor-pointer"
          aria-label="फर्द अल्ट्रा ज़ूम स्लाइडर (1x से 8x)"
        />
        <button
          type="button"
          onClick={() => applyZoom(zoom + 0.5)}
          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          aria-label="ज़ूम बढ़ाएं"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-400 w-10 text-right">
          {zoom.toFixed(1)}x
        </span>
      </div>

      {/* Interactive Pan + Pinch Zoom Canvas */}
      <div
        ref={!isModal ? viewportRef : undefined}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheelZoom}
        className={`relative w-full ${
          isModal ? 'h-[62vh]' : 'h-[260px] sm:h-[320px]'
        } rounded-xl overflow-hidden bg-[#04070d] border border-slate-700/90 touch-none select-none flex items-center justify-center ${
          zoom > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
        }`}
        onDoubleClick={() => applyZoom(zoom < 3 ? 4 : zoom < 6 ? 8 : 1)}
      >
        {imageUrl && (
          <img
            ref={!isModal ? imgRef : undefined}
            src={imageUrl}
            alt="फर्द / जमाबंदी दस्तावेज़"
            draggable={false}
            style={{
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom}) rotate(${rotation}deg)`,
              filter: sharpMode ? 'contrast(1.38) brightness(1.06)' : undefined,
            }}
            className="max-w-full max-h-full object-contain transition-transform duration-75 ease-out will-change-transform"
          />
        )}

        {/* Corner Zoom Hint Badge */}
        <div className="pointer-events-none absolute top-2 left-2 px-2 py-0.5 rounded bg-[#070c14]/90 border border-slate-700/80 text-[10px] font-mono text-emerald-300">
          {zoom.toFixed(1)}x अल्ट्रा-ज़ूम · {zoom > 1 ? 'खींचकर घुमाएं' : 'डबल-टैप या पिंच करें'}
        </div>
      </div>
    </div>
  );

  return (
    <div className="bg-[#0f1724] border border-slate-800 rounded-xl p-3.5 sm:p-4 w-full max-w-full overflow-hidden space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-1.5">
          <FileSearch className="w-4 h-4 text-emerald-400 shrink-0" />
          <h3 className="text-xs sm:text-sm font-bold text-emerald-400">
            फर्द / जमाबंदी 1x–8x अल्ट्रा-ज़ूम + ऑफ़लाइन OCR व हिस्सा कैलकुलेटर
          </h3>
        </div>
        <span className="text-[10px] font-mono text-sky-400 whitespace-nowrap">
          Tesseract.js ऑफ़लाइन OCR
        </span>
      </div>

      {/* Camera & Gallery Upload Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            handleFilePicked(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            handleFilePicked(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => cameraInputRef.current?.click()}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
        >
          <Camera className="w-4 h-4 shrink-0" />
          <span>कैमरा से फर्द खींचें</span>
        </button>
        <button
          type="button"
          onClick={() => galleryInputRef.current?.click()}
          className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/50 text-sky-200 text-xs font-extrabold transition-colors cursor-pointer"
        >
          <ImageIcon className="w-4 h-4 shrink-0" />
          <span>गैलरी से फर्द चुनें</span>
        </button>
      </div>

      {/* Loaded Image: 1x–8x Ultra-Zoom Viewer + Offline OCR Controls */}
      {imageUrl ? (
        <div className="space-y-3 p-3 rounded-xl bg-[#070c14] border border-slate-800">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="text-slate-300 truncate font-medium">
              दस्तावेज़: <strong className="text-slate-100">{imageName || 'फर्द फोटो'}</strong>
            </span>
            <button
              type="button"
              onClick={handleClearImage}
              className="flex items-center gap-1 text-red-400 hover:text-red-300 font-bold shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>हटाएं</span>
            </button>
          </div>

          {renderViewerStage(false)}

          {/* Offline Tesseract.js OCR Language & Scan Action Bar */}
          <div className="pt-2.5 border-t border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-300">OCR भाषा चुनें:</span>
              <div className="inline-flex p-0.5 rounded-lg bg-[#0f1724] border border-slate-700">
                <button
                  type="button"
                  onClick={() => setOcrLang('eng')}
                  className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    ocrLang === 'eng'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  अंक + English (तेज़)
                </button>
                <button
                  type="button"
                  onClick={() => setOcrLang('hin+eng')}
                  className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    ocrLang === 'hin+eng'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  हिंदी + अंक (फर्द)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={ocrRunning}
                onClick={() => runOfflineOcr('viewport')}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
              >
                <ScanText className="w-4 h-4 shrink-0" />
                <span>{zoom > 1.05 ? 'ज़ूम किया हिस्सा स्कैन करें (OCR)' : 'दिख रहा हिस्सा स्कैन (OCR)'}</span>
              </button>
              <button
                type="button"
                disabled={ocrRunning}
                onClick={() => runOfflineOcr('full')}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 border border-slate-700 text-slate-100 text-xs font-bold transition-colors cursor-pointer"
              >
                <FileSearch className="w-4 h-4 shrink-0" />
                <span>पूरी फर्द स्कैन करें (OCR)</span>
              </button>
            </div>

            {/* Live OCR Progress Bar */}
            {ocrRunning && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-sky-300 font-semibold">{ocrStatus}</span>
                  <span className="font-mono font-bold text-emerald-400">{ocrProgress}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-150"
                    style={{ width: `${ocrProgress}%` }}
                  />
                </div>
              </div>
            )}

            {!ocrRunning && ocrStatus && (
              <div className="text-[11px] text-emerald-300 bg-emerald-950/40 border border-emerald-800/50 rounded-lg px-2.5 py-1.5">
                {ocrStatus}
              </div>
            )}

            {ocrError && (
              <div className="text-[11px] text-amber-200 bg-amber-950/50 border border-amber-700/60 rounded-lg px-2.5 py-2">
                {ocrError}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="px-3 py-3 rounded-lg bg-[#070c14] border border-dashed border-slate-700 text-xs text-slate-400 text-center">
          जमाबंदी / फर्द की फोटो खींचें या गैलरी से चुनें — <strong>1x से 8x अल्ट्रा-ज़ूम</strong> से बारीक हिस्सा पढ़ें और <strong>ऑफ़लाइन OCR</strong> से सीधा रकबा व हिस्सा निकालें।
        </div>
      )}

      {/* Manual Jamabandi text entry — always available, works fully offline */}
      <div className="space-y-1.5 p-3 rounded-xl bg-[#070c14] border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-[11px] font-semibold text-slate-300">
            जमाबंदी / फर्द टेक्स्ट (OCR या मैनुअल पेस्ट)
          </label>
          <button
            type="button"
            onClick={handleManualParseText}
            disabled={!ocrText.trim()}
            className="px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-[11px] font-extrabold text-slate-950 cursor-pointer"
          >
            पटवारी तालिका बनाएं
          </button>
        </div>
        <textarea
          rows={3}
          value={ocrText}
          onChange={(e) => setOcrText(e.target.value)}
          placeholder="जैसे: खेवट 42 · रकबा 198-11 · 4-0 नहरी · 8-0 · भाग 640/4001 480/4001 200/4001 1/4"
          className="w-full px-2.5 py-2 rounded-lg bg-[#0f1724] border border-slate-700 text-xs font-mono text-slate-200 focus:border-emerald-500 focus:outline-none"
        />
      </div>

      {/* Detected Khasra / Khewat chips */}
      {parsed && parsed.khasras.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 p-3 rounded-xl bg-[#070c14] border border-slate-800">
          <span className="text-[11px] font-bold text-sky-400">खसरा/खेवट:</span>
          {parsed.khasras.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKhasraNote(k)}
              className="px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-[11px] font-semibold text-sky-200 cursor-pointer"
            >
              {k}
            </button>
          ))}
        </div>
      )}

      {/* 100-Level Patwari Jamabandi & Hissa Table */}
      {(areaRows.length > 0 || shareRows.length > 0) && (
        <div className="p-3 rounded-xl bg-[#070c14] border border-emerald-500/35 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div className="text-[11px] font-extrabold text-emerald-400">
              पटवारी जमाबंदी तालिका · 100-लेवल हिस्सा इंजन
            </div>
            <span className="text-[10px] font-mono text-slate-400">
              कुल खेवट: {formatPatwariString(hissaResult.totalBreakdown)} ·{' '}
              {formatCleanNum(hissaResult.totalBreakdown.sqGaj, 2)} गज़
            </span>
          </div>

          {areaRows.length > 0 && (
            <div>
              <div className="mb-1 text-[11px] font-bold text-sky-300">
                फर्द से मिला सभी रकबा (टैप कर कुल खेवट चुनें)
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full min-w-[360px] text-[11px]">
                  <thead className="bg-[#0f1724] text-slate-400">
                    <tr>
                      <th className="px-2 py-1.5 text-left font-semibold">रकबा</th>
                      <th className="px-2 py-1.5 text-left font-semibold">किल्ला-कनाल-मरला</th>
                      <th className="px-2 py-1.5 text-right font-semibold">वर्ग गज़</th>
                      <th className="px-2 py-1.5 text-right font-semibold">चुनें</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {areaRows.map(({ area, breakdown }) => {
                      const isTotal = area.label === totalAreaLabel;
                      return (
                        <tr key={area.label} className={isTotal ? 'bg-emerald-500/10' : ''}>
                          <td className="px-2 py-1.5 font-mono font-bold text-emerald-200">
                            {area.label.split(' (')[0]}
                            {isTotal && (
                              <span className="ml-1 rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-extrabold text-emerald-300">
                                कुल खेवट
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-1.5 text-slate-100">{formatPatwariString(breakdown)}</td>
                          <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                            {formatCleanNum(breakdown.sqGaj, 1)}
                          </td>
                          <td className="px-2 py-1.5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setTotalKilla(area.killa);
                                setTotalKanal(area.kanal);
                                setTotalMarla(area.marla);
                                setTotalSarsahi(area.sarsahi);
                                setCalcSyncRev((r) => r + 1);
                              }}
                              className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500 hover:text-slate-950"
                            >
                              चुनें
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {shareRows.length > 0 && (
            <div>
              <div className="mb-1 text-[11px] font-bold text-amber-300">
                भाग हिस्सेदार — कुल खेवट के विरुद्ध सटीक हिस्सा
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full min-w-[480px] text-[11px]">
                  <thead className="bg-[#0f1724] text-slate-400">
                    <tr>
                      <th className="px-2 py-1.5 text-left font-semibold">भाग</th>
                      <th className="px-2 py-1.5 text-right font-semibold">प्रतिशत</th>
                      <th className="px-2 py-1.5 text-left font-semibold">कनाल-मरला-सरसाही</th>
                      <th className="px-2 py-1.5 text-right font-semibold">वर्ग गज़</th>
                      <th className="px-2 py-1.5 text-right font-semibold">वर्ग फुट</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {shareRows.map(({ share, result }) => (
                      <tr
                        key={share.label}
                        onClick={() => {
                          setShareNum(share.numerator);
                          setShareDen(share.denominator);
                          setCalcSyncRev((r) => r + 1);
                        }}
                        className="cursor-pointer hover:bg-amber-500/10"
                      >
                        <td className="px-2 py-1.5 font-mono font-bold text-amber-300">
                          भाग {share.numerator}/{share.denominator}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                          {((share.numerator / share.denominator) * 100).toFixed(2)}%
                        </td>
                        <td className="px-2 py-1.5 font-bold text-slate-100">
                          {formatPatwariString(result.shareBreakdown)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-emerald-200">
                          {formatCleanNum(result.shareBreakdown.sqGaj, 2)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                          {formatCleanNum(result.shareSqFt, 0)}
                        </td>
                      </tr>
                    ))}
                    <tr className="bg-emerald-500/10 font-bold">
                      <td className="px-2 py-1.5 text-emerald-300">कुल खेवट</td>
                      <td className="px-2 py-1.5 text-right font-mono text-emerald-300">100%</td>
                      <td className="px-2 py-1.5 text-slate-100">
                        {formatPatwariString(hissaResult.totalBreakdown)}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono text-emerald-200">
                        {formatCleanNum(hissaResult.totalBreakdown.sqGaj, 2)}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono text-slate-300">
                        {formatCleanNum(hissaResult.totalSqFt, 0)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                onClick={handleSendAllToBatwara}
                disabled={!onSendAllToBatwara || hissaResult.totalSqFt <= 0}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-violet-500 px-3 py-2 text-xs font-extrabold text-white disabled:opacity-40"
              >
                <Boxes className="w-4 h-4" />
                {sentAllNotice ? '✅ सभी हिस्सेदार 3D बंटवारे में भेज दिए' : 'सभी हिस्सेदार 3D बंटवारे में भेजें'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* INSTANT HISSA & AREA CALCULATOR */}
      <div className="p-3 sm:p-3.5 rounded-xl bg-[#070c14] border border-emerald-500/35 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
          <div className="text-xs font-extrabold text-emerald-400">
            तुरंत फर्द हिस्सा व रकबा कैलकुलेटर (Instant Hissa Calculator)
          </div>
          <span className="text-[10px] font-mono text-slate-400">
            1 मरला = {marlaStd} ft²
          </span>
        </div>

        {/* Optional Khasra / Khewat Tag */}
        <input
          type="text"
          value={khasraNote}
          onChange={(e) => setKhasraNote(e.target.value)}
          placeholder="खेवट / खसरा / किल्ला नंबर (वैकल्पिक — जैसे: खेवट 42 · मुरब्बा 14//8)"
          className="w-full px-2.5 py-1.5 rounded-lg bg-[#0f1724] border border-slate-700 text-xs text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
        />

        {/* Total Fard Area Presets + Inputs */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-slate-300">
              1. कुल फर्द रकबा (Total Area):
            </span>
            <div className="flex flex-wrap gap-1">
              {AREA_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setTotalKilla(p.killa);
                    setTotalKanal(p.kanal);
                    setTotalMarla(p.marla);
                    setTotalSarsahi(0);
                    setCalcSyncRev((r) => r + 1);
                  }}
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                किल्ला / एकड़
              </label>
              <NumericInput
                ariaLabel="कुल किल्ला"
                value={totalKilla}
                min={0}
                max={10000}
                emitZeroOnEmpty
                syncKey={calcSyncRev}
                onChangeValue={setTotalKilla}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0f1724] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                कनाल (0–7+)
              </label>
              <NumericInput
                ariaLabel="कुल कनाल"
                value={totalKanal}
                min={0}
                max={50000}
                emitZeroOnEmpty
                syncKey={calcSyncRev}
                onChangeValue={setTotalKanal}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0f1724] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                मरला (0–19)
              </label>
              <NumericInput
                ariaLabel="कुल मरला"
                value={totalMarla}
                min={0}
                max={100000}
                emitZeroOnEmpty
                syncKey={calcSyncRev}
                onChangeValue={setTotalMarla}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0f1724] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                सरसाही (0–8)
              </label>
              <NumericInput
                ariaLabel="कुल सरसाही"
                value={totalSarsahi}
                min={0}
                max={1000}
                emitZeroOnEmpty
                syncKey={calcSyncRev}
                onChangeValue={setTotalSarsahi}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0f1724] border border-slate-700 text-xs font-mono font-bold text-slate-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Share Fraction (Hissa) Presets + Inputs */}
        <div className="space-y-2 pt-2 border-t border-slate-800/80">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-[11px] font-bold text-amber-300">
              2. फर्द हिस्सा भिन्न (Share Fraction — अंश / हर):
            </span>
            <div className="flex flex-wrap gap-1">
              {SHARE_PRESETS.map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  onClick={() => {
                    setShareNum(sp.num);
                    setShareDen(sp.den);
                    setCalcSyncRev((r) => r + 1);
                  }}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold cursor-pointer ${
                    shareNum === sp.num && shareDen === sp.den
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                अंश (आपका हिस्सा)
              </label>
              <NumericInput
                ariaLabel="हिस्सा अंश"
                value={shareNum}
                min={0}
                max={10_000_000}
                emitZeroOnEmpty
                syncKey={calcSyncRev}
                onChangeValue={setShareNum}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0f1724] border border-slate-700 text-sm font-mono font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
              />
            </div>
            <div className="pb-1.5 text-lg font-mono font-extrabold text-slate-500">/</div>
            <div>
              <label className="block text-[10px] font-semibold text-slate-400 mb-0.5">
                हर (कुल भाग)
              </label>
              <NumericInput
                ariaLabel="कुल हर"
                value={shareDen}
                min={0}
                max={10_000_000}
                emitZeroOnEmpty
                syncKey={calcSyncRev}
                onChangeValue={setShareDen}
                className="w-full px-2.5 py-1.5 rounded-lg bg-[#0f1724] border border-slate-700 text-sm font-mono font-bold text-sky-300 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {/* Instant Live Result Card */}
        <div className="p-3 rounded-lg bg-emerald-950/35 border border-emerald-500/40 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold text-emerald-300">
              प्राप्त हिस्सा रकबा ({hissaResult.sharePct.toFixed(2)}%)
            </span>
            <span className="text-[11px] font-mono font-bold text-amber-300">
              {formatCleanNum(shareNum, 2)} / {formatCleanNum(shareDen, 2)} भाग
            </span>
          </div>

          <div className="text-sm sm:text-base font-extrabold text-emerald-400 leading-snug">
            {formatPatwariString(hissaResult.shareBreakdown)}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-emerald-800/40 text-[11px]">
            <div>
              <div className="text-slate-400">वर्ग गज़ (Sq Yd)</div>
              <div className="font-mono font-bold text-slate-100">
                {formatCleanNum(hissaResult.shareBreakdown.sqGaj, 2)} गज़
              </div>
            </div>
            <div>
              <div className="text-slate-400">वर्ग फुट (ft²)</div>
              <div className="font-mono font-bold text-slate-100">
                {formatCleanNum(hissaResult.shareSqFt, 2)} ft²
              </div>
            </div>
            <div>
              <div className="text-slate-400">एकड़ · पक्का बीघा</div>
              <div className="font-mono font-bold text-sky-300">
                {hissaResult.shareBreakdown.acres.toFixed(4)} एकड़ · {hissaResult.shareBreakdown.puccaBigha.toFixed(3)} बीघा
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-300 pt-1.5 border-t border-emerald-800/40 flex flex-wrap items-center justify-between gap-1">
            <span>
              शेष बचा रकबा:{' '}
              <strong className="text-slate-100">
                {formatPatwariString(hissaResult.remainingBreakdown)}
              </strong>
            </span>
            <span className="font-mono text-slate-400">
              {hissaResult.shareBiswa.toFixed(2)} बिस्वा
            </span>
          </div>

          {/* Action Buttons: Copy & Save Parchi */}
          <div className="flex flex-wrap items-center gap-2 pt-1.5">
            <button
              type="button"
              onClick={handleCopyHissa}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-100 cursor-pointer"
            >
              {copiedReport ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">हिसाब कॉपी हुआ</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>हिसाब कॉपी करें</span>
                </>
              )}
            </button>

            {onSaveRecord && (
              <button
                type="button"
                onClick={handleSaveHissaParchi}
                disabled={hissaResult.shareSqFt <= 0}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 text-[11px] font-extrabold cursor-pointer"
              >
                {savedNotice ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>पर्ची सेव हो गई!</span>
                  </>
                ) : (
                  <>
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>फर्द पर्ची सेव करें</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Fullscreen 1x–8x Ultra-Zoom Modal */}
      {fullscreenOpen && imageUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5">
          <div className="w-full max-w-4xl bg-[#0f1724] border border-slate-700 rounded-xl p-3.5 sm:p-4 space-y-3 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
              <div className="text-xs sm:text-sm font-bold text-emerald-400">
                फर्द 1x–8x अल्ट्रा-ज़ूम व्यूअर — {imageName || 'दस्तावेज़'}
              </div>
              <button
                type="button"
                onClick={() => setFullscreenOpen(false)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                aria-label="बंद करें"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderViewerStage(true)}
          </div>
        </div>
      )}
    </div>
  );
}
