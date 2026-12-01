import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  scopeLabel?: string;
  onReset?: () => void;
  compact?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  recoveryCount: number;
}

/**
 * Self-Healing Error Boundary (Auto-Healer):
 * Catches unexpected runtime/WebGL errors, silently attempts auto-recovery once,
 * and falls back to a crisp Hindi recovery panel without ever exposing raw error stacks.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  private timer: number | null = null;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, recoveryCount: 0 };
  }

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, _info: ErrorInfo) {
    const msg = error?.message || '';
    const isStaleBundleHookError =
      /Invalid hook call|reading 'useMemo'|reading 'useState'|reading 'useEffect'|reading 'useRef'/i.test(
        msg,
      );

    if (isStaleBundleHookError && typeof window !== 'undefined') {
      const guardKey = 'bhumi_sw_healed_v3';
      try {
        if (!sessionStorage.getItem(guardKey)) {
          sessionStorage.setItem(guardKey, '1');
          void this.purgeCachesAndReload();
          return;
        }
      } catch {
        // ignore storage errors
      }
    }

    // Automatic self-healing retry once on transient WebGL/DOM glitch
    if (this.state.recoveryCount < 1) {
      this.timer = window.setTimeout(() => {
        this.props.onReset?.();
        this.setState((prev) => ({
          hasError: false,
          recoveryCount: prev.recoveryCount + 1,
        }));
      }, 350);
    }
  }

  private async purgeCachesAndReload() {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // ignore cleanup errors
    }
    window.location.reload();
  }

  componentWillUnmount() {
    if (this.timer !== null) {
      window.clearTimeout(this.timer);
    }
  }

  handleManualRecover = () => {
    if (this.state.recoveryCount >= 1) {
      void this.purgeCachesAndReload();
      return;
    }
    this.props.onReset?.();
    this.setState({ hasError: false, recoveryCount: 0 });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const label = this.props.scopeLabel || 'दृश्य';

    if (this.props.compact) {
      return (
        <div className="w-full h-[320px] sm:h-[380px] lg:h-[490px] rounded-xl border border-slate-800 bg-[#0f1724] flex flex-col items-center justify-center p-6 text-center space-y-3">
          <ShieldCheck className="w-9 h-9 text-emerald-400" />
          <div className="text-sm font-bold text-slate-100">
            {label} सुरक्षित मोड में रीस्टोर हो गया है
          </div>
          <p className="text-xs text-slate-400 max-w-sm">
            अमान्य इनपुट या ग्राफिक्स रुकावट से बचाव के लिए व्यू को सुरक्षित रूप से रीसेट किया गया है।
          </p>
          <button
            type="button"
            onClick={this.handleManualRecover}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>दोबारा लोड करें</span>
          </button>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-[#070c14] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0f1724] border border-slate-800 rounded-xl p-6 text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-emerald-400 mx-auto" />
          <h1 className="text-base font-bold text-slate-100">
            Bhumi-AI 3D ऑटो-गार्ड सक्रिय
          </h1>
          <p className="text-xs text-slate-400 leading-relaxed">
            किसी तकनीकी रुकावट के कारण सिस्टम को सुरक्षित स्थिति में लाया गया है। नीचे क्लिक करके तुरंत
            सामान्य रूप से काम जारी रखें।
          </p>
          <button
            type="button"
            onClick={this.handleManualRecover}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            <span>ऐप तुरंत रीस्टोर करें</span>
          </button>
        </div>
      </div>
    );
  }
}
