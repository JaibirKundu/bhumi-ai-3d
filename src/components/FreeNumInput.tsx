import { useEffect, useRef, useState } from 'react';
import { formatCleanNum, sanitizeNumericString } from '../utils/batwaraMath';

export interface FreeNumInputProps {
  value: number;
  onChangeValue: (num: number) => void;
  allowDecimal?: boolean;
  maxDecimals?: number;
  min?: number;
  max?: number;
  /** Value passed to onChangeValue when user clears the field to "" (if omitted, parent is not overwritten with a snap-back min) */
  emptyValue?: number;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  id?: string;
  disabled?: boolean;
  readOnly?: boolean;
}

/**
 * Unstuck numeric input:
 * - Pressing Backspace clears the box ALL THE WAY to "" without ever snapping back to 5, 6, 30, or 0.
 * - Keeps raw string state while typing/cleared and parses safely only for math updates.
 * - Automatically syncs when an external preset or unit switch changes `value`.
 */
export function FreeNumInput({
  value,
  onChangeValue,
  allowDecimal = true,
  maxDecimals = 4,
  min = 0,
  max = 100_000_000,
  emptyValue,
  placeholder,
  className,
  ariaLabel,
  id,
  disabled = false,
  readOnly = false,
}: FreeNumInputProps) {
  const formatDisplay = (v: number) => {
    if (!Number.isFinite(v)) return '';
    return formatCleanNum(v, maxDecimals);
  };

  const [focused, setFocused] = useState(false);
  const [userCleared, setUserCleared] = useState(false);
  const [draft, setDraft] = useState<string>(() => formatDisplay(value));
  const lastEmittedRef = useRef<number | null>(null);
  const prevValueRef = useRef<number>(value);

  // Sync display whenever parent value changes externally (e.g., preset click, unit toggle, reset)
  useEffect(() => {
    const prev = prevValueRef.current;
    prevValueRef.current = value;

    const changedExternally =
      Math.abs(value - prev) > 1e-9 &&
      (lastEmittedRef.current === null || Math.abs(value - lastEmittedRef.current) > 1e-6);

    if (changedExternally) {
      setUserCleared(false);
      if (!focused) {
        setDraft(formatDisplay(value));
      } else {
        setDraft(formatDisplay(value));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const displayVal = focused
    ? draft
    : userCleared
      ? ''
      : formatDisplay(value);

  const handleFocus = () => {
    if (disabled || readOnly) return;
    setDraft(userCleared ? '' : formatDisplay(value));
    setFocused(true);
  };

  const handleChange = (raw: string) => {
    if (disabled || readOnly) return;

    // Allow clearing completely to ""
    if (raw === '') {
      setDraft('');
      setUserCleared(true);
      if (emptyValue !== undefined) {
        lastEmittedRef.current = emptyValue;
        onChangeValue(emptyValue);
      }
      return;
    }

    const clean = sanitizeNumericString(raw, allowDecimal);
    setDraft(clean);

    if (clean === '' || clean === '.') {
      setUserCleared(clean === '');
      if (emptyValue !== undefined) {
        lastEmittedRef.current = emptyValue;
        onChangeValue(emptyValue);
      }
      return;
    }

    const parsed = parseFloat(clean);
    if (Number.isFinite(parsed)) {
      setUserCleared(false);
      // Do NOT clamp downward while typing intermediate digits (e.g., typing "1" on the way to "15"),
      // only respect upper bound and non-negative safety.
      const safeParsed = Math.max(0, Math.min(max, parsed));
      lastEmittedRef.current = safeParsed;
      onChangeValue(safeParsed);
    }
  };

  const handleBlur = () => {
    setFocused(false);
    if (draft === '' || draft === '.') {
      setUserCleared(true);
      setDraft('');
      if (emptyValue !== undefined) {
        lastEmittedRef.current = emptyValue;
        onChangeValue(emptyValue);
      }
      return;
    }
    const parsed = parseFloat(draft);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(min, Math.min(max, parsed));
      setUserCleared(false);
      lastEmittedRef.current = clamped;
      if (Math.abs(clamped - parsed) > 1e-9) {
        onChangeValue(clamped);
      }
      setDraft(formatDisplay(clamped));
    } else {
      setUserCleared(true);
      setDraft('');
    }
  };

  return (
    <input
      id={id}
      type="text"
      inputMode={allowDecimal ? 'decimal' : 'numeric'}
      aria-label={ariaLabel}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly}
      value={displayVal}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onChange={(e) => handleChange(e.target.value)}
      className={className}
    />
  );
}
