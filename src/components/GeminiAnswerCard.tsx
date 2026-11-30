import { AlertCircle, ExternalLink, Globe, Loader2, Volume2, X, Zap } from 'lucide-react';

export interface GeminiSource {
  title: string;
  uri: string;
}

export interface GeminiAnswerState {
  status: 'idle' | 'loading' | 'success' | 'error';
  mode: 'instant' | 'gemini';
  query: string;
  answer: string;
  sources: GeminiSource[];
  searchQueries: string[];
  errorMessage?: string;
  localActionNote?: string | null;
}

interface GeminiAnswerCardProps {
  state: GeminiAnswerState;
  onClose: () => void;
  onSpeak: (text: string) => void;
}

function renderFormattedLine(line: string, idx: number) {
  const trimmed = line.trim();
  if (!trimmed) return null;

  const isBullet = /^[-*•]\s+/.test(trimmed) || /^\d+[.)]\s+/.test(trimmed);
  const cleanText = trimmed.replace(/^[-*•]\s+/, '');

  const segments = cleanText.split(/(\*\*[^*]+\*\*)/g);
  const rendered = segments.map((seg, sIdx) => {
    if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
      return (
        <strong key={sIdx} className="font-bold text-slate-50">
          {seg.slice(2, -2)}
        </strong>
      );
    }
    return <span key={sIdx}>{seg}</span>;
  });

  if (isBullet) {
    return (
      <li
        key={idx}
        className="flex items-start gap-2 text-xs sm:text-sm text-slate-200 leading-relaxed"
      >
        <span className="text-emerald-400 font-bold select-none mt-0.5">•</span>
        <span className="flex-1">{rendered}</span>
      </li>
    );
  }

  return (
    <p
      key={idx}
      className={
        idx === 0
          ? 'text-sm sm:text-base font-bold text-emerald-300 leading-snug'
          : 'text-xs sm:text-sm text-slate-200 leading-relaxed'
      }
    >
      {rendered}
    </p>
  );
}

export function GeminiAnswerCard({ state, onClose, onSpeak }: GeminiAnswerCardProps) {
  if (state.status === 'idle') return null;

  const lines = state.answer
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const bulletLines: Array<{ line: string; idx: number }> = [];
  const paraLines: Array<{ line: string; idx: number }> = [];

  lines.forEach((line, idx) => {
    if (/^[-*•]\s+/.test(line) || /^\d+[.)]\s+/.test(line)) {
      bulletLines.push({ line, idx });
    } else {
      paraLines.push({ line, idx });
    }
  });

  const isInstant = state.mode === 'instant';

  return (
    <section
      aria-live="polite"
      className={`bg-[#0f1724] rounded-xl p-4 space-y-3 border ${
        isInstant ? 'border-emerald-500/50' : 'border-sky-500/45'
      }`}
    >
      {/* Card Header */}
      <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          {isInstant ? (
            <Zap className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <Globe className="w-4 h-4 text-sky-400 shrink-0" />
          )}
          <div
            className={`text-xs font-bold truncate ${
              isInstant ? 'text-emerald-300' : 'text-sky-300'
            }`}
          >
            {isInstant ? 'त्वरित स्मार्ट गणना (0ms)' : 'Gemini + Google सत्यापित उत्तर'}
            <span className="text-slate-500 font-normal"> · {state.query}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {state.status === 'success' && state.answer && (
            <button
              type="button"
              onClick={() => onSpeak(state.answer.replace(/\*\*/g, ''))}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>सुनें</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="उत्तर कार्ड बंद करें"
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Local 3D/Tab sync confirmation line */}
      {state.localActionNote && (
        <div className="text-xs text-emerald-400 font-semibold">
          लाइव 3D अपडेट: {state.localActionNote}
        </div>
      )}

      {/* Loading State (only for non-numeric general knowledge Gemini queries) */}
      {state.status === 'loading' && (
        <div className="flex items-center gap-2.5 py-3 text-xs sm:text-sm text-slate-300">
          <Loader2 className="w-4 h-4 text-sky-400 animate-spin shrink-0" />
          <span>Google Search से ताज़ा जानकारी खोजी जा रही है…</span>
        </div>
      )}

      {/* Clean Hindi Error State (zero raw JSON) */}
      {state.status === 'error' && (
        <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-950/50 border border-red-800/70 text-xs sm:text-sm text-red-200">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{state.errorMessage || 'ऑनलाइन जानकारी लाने में समस्या आई।'}</span>
        </div>
      )}

      {/* Structured Hindi Answer */}
      {state.status === 'success' && (
        <div className="space-y-2.5">
          {paraLines.length > 0 && (
            <div className="space-y-1.5">
              {paraLines.map(({ line, idx }) => renderFormattedLine(line, idx))}
            </div>
          )}

          {bulletLines.length > 0 && (
            <ul className="space-y-1.5 pt-1">
              {bulletLines.map(({ line, idx }) => renderFormattedLine(line, idx))}
            </ul>
          )}

          {/* Google Search Grounding Sources */}
          {state.sources.length > 0 && (
            <div className="pt-3 mt-2 border-t border-slate-800">
              <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
                Google Search सत्यापित स्रोत:
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                {state.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300 underline underline-offset-4 max-w-[260px]"
                  >
                    <span className="truncate">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
