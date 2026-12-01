import { useEffect, useRef, useState } from 'react';
import { formatCleanNum, sanitizeNumericString } from '../utils/batwaraMath';

export interface NumericInputProps {
  id?: string;
  value: number;
  onChangeValue: (num: number) => void;
  allowDecimal?: boolean;
  maxDecimals?: number;
  min?: number;
  max?: number;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  /**
   * When true, clearing the box to "" immediately emits 0 to parent math state
   * while keeping the input visually empty ("").
   * When false, clearing the box to "" leaves parent math state safe while keeping
   * the input visually empty ("") until the user types a digit.
   */
  emitZeroOnEmpty?: boolean;
  /** Optional custom formatter when external value updates */
  formatValue?: (val: number) => string;
  /** Optional key (e.g. unit switch / preset counter) that forces display sync from prop */
  syncKey?: string | number;
}

/**
 * Free-editing numeric input that NEVER snaps back to 0, 5, 6, 30, or any fallback
 * when the user presses Backspace all the way to "".
 */
export function NumericInput({
  id,
  value,
  onChangeValue,
  allowDecimal = true,
  maxDecimals = 2,
  min = 0,
  max = 1_000_000_000,
  placeholder,
  className,
  ariaLabel,
  emitZeroOnEmpty = false,
  formatValue,
  syncKey,
}: NumericInputProps) {
  const formatDisplay = (v: number) =>
    formatValue ? formatValue(v) : formatCleanNum(v, maxDecimals);

  const [text, setText] = useState<string>(() => formatDisplay(value));

  const focusedRef = useRef(false);
  const userClearedRef = useRef(false);
  const lastEmittedRef = useRef<number | null>(null);
  const prevValueRef = useRef<number>(value);
  const prevSyncKeyRef = useRef<string | number | undefined>(syncKey);

  // Sync external prop updates (e.g. presets, unit toggle, voice command, another converter box)
  // WITHOUT ever overwriting what the user is actively typing or backspacing to "".
  useEffect(() => {
    const syncChanged = syncKey !== prevSyncKeyRef.current;
    prevSyncKeyRef.current = syncKey;

    if (syncChanged) {
      prevValueRef.current = value;
      userClearedRef.current = false;
      lastEmittedRef.current = null;
      if (!focusedRef.current) {
        setText(formatDisplay(value));
      }
      return;
    }

    if (value !== prevValueRef.current) {
      prevValueRef.current = value;
      if (focusedRef.current) {
        // User is actively typing/backspacing inside this box — never overwrite!
        return;
      }
      if (userClearedRef.current && lastEmittedRef.current === value) {
        // Parent merely echoed back 0 after user cleared the box — keep it ""!
        return;
      }
      userClearedRef.current = false;
      setText(formatDisplay(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, syncKey]);

  const handleFocus = () => {
    focusedRef.current = true;
  };

  const handleChange = (raw: string) => {
    const clean = sanitizeNumericString(raw, allowDecimal);
    setText(clean);

    if (clean === '' || clean === '.') {
      userClearedRef.current = true;
      if (emitZeroOnEmpty) {
        lastEmittedRef.current = 0;
        onChangeValue(0);
      }
      return;
    }

    userClearedRef.current = false;
    const parsed = Number(clean);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(min, Math.min(max, parsed));
      lastEmittedRef.current = clamped;
      onChangeValue(clamped);
    }
  };

  const handleBlur = () => {
    focusedRef.current = false;
    // CRITICAL: If user cleared the box to "", keep it "" — NEVER snap back to 0, 5, 6, 30!
    if (text === '' || text === '.') {
      setText('');
      userClearedRef.current = true;
      return;
    }
    // Clean up trailing decimal dot on blur (e.g. "12." -> "12")
    if (text.endsWith('.')) {
      setText(text.slice(0, -1));
    }
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={text}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onChange={(e) => handleChange(e.target.value)}
      className={className}
    />
  );
}
