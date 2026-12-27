import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

export interface OtpCodeInputProps {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
  length?: number;
  ariaLabelPrefix?: string;
}

export function OtpCodeInput({
  value,
  onChange,
  disabled = false,
  length = 4,
  ariaLabelPrefix = 'Digit kode',
}: OtpCodeInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, idx) => value[idx] ?? '');

  const focusAt = (idx: number) => {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    inputsRef.current[clamped]?.focus();
    inputsRef.current[clamped]?.select();
  };

  const handleDigitChange = (idx: number, raw: string) => {
    const onlyDigits = raw.replace(/\D/g, '');
    if (!onlyDigits) {
      const next = [...digits];
      next[idx] = '';
      onChange(next.join(''));
      return;
    }

    const next = [...digits];
    let cursor = idx;
    for (const ch of onlyDigits) {
      if (cursor >= length) break;
      next[cursor] = ch;
      cursor += 1;
    }
    onChange(next.join('').slice(0, length));
    if (cursor < length) {
      focusAt(cursor);
    } else {
      inputsRef.current[length - 1]?.blur();
    }
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const next = [...digits];
        next[idx] = '';
        onChange(next.join(''));
      } else if (idx > 0) {
        e.preventDefault();
        const next = [...digits];
        next[idx - 1] = '';
        onChange(next.join(''));
        focusAt(idx - 1);
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      focusAt(idx - 1);
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      e.preventDefault();
      focusAt(idx + 1);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    if (pasted.length < length) {
      focusAt(pasted.length);
    } else {
      inputsRef.current[length - 1]?.blur();
    }
  };

  return (
    <div className="flex items-center gap-1.5" role="group" aria-label="Input kode presensi">
      {digits.map((digit, idx) => (
        <input
          key={idx}
          ref={(el) => {
            inputsRef.current[idx] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={length}
          value={digit}
          disabled={disabled}
          onChange={(e) => handleDigitChange(idx, e.target.value)}
          onKeyDown={(e) => handleKeyDown(idx, e)}
          onPaste={handlePaste}
          aria-label={`${ariaLabelPrefix} ${idx + 1}`}
          className={`h-11 w-10 rounded-xl border text-center text-lg font-extrabold transition-all focus:outline-none focus:ring-2 focus:ring-navy/15 disabled:opacity-50 ${
            digit
              ? 'border-navy bg-navy-soft/40 text-navy'
              : 'border-slate-200 bg-slate-50/70 text-slate-900 focus:border-navy focus:bg-white'
          }`}
        />
      ))}
    </div>
  );
}

export default OtpCodeInput;
