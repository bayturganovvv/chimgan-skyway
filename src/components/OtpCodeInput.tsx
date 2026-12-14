import { useRef, type ClipboardEvent, type KeyboardEvent } from 'react';

interface OtpCodeInputProps {
  value: string;
  onChange: (next: string) => void;
  length?: number;
  disabled?: boolean;
  label?: string;
}

export function OtpCodeInput({
  value,
  onChange,
  length = 8,
  disabled = false,
  label,
}: OtpCodeInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  const focusIndex = (idx: number) => {
    const clamped = Math.max(0, Math.min(length - 1, idx));
    refs.current[clamped]?.focus();
    refs.current[clamped]?.select();
  };

  const updateAt = (idx: number, char: string) => {
    const clean = char.replace(/\D/g, '');
    if (!clean) {
      const next = digits.map((d, i) => (i === idx ? '' : d)).join('');
      onChange(next);
      return;
    }

    const arr = [...digits];
    let cursor = idx;
    for (const ch of clean) {
      if (cursor >= length) break;
      arr[cursor] = ch;
      cursor++;
    }
    onChange(arr.join(''));
    focusIndex(Math.min(length - 1, cursor));
  };

  const handleKeyDown = (idx: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[idx]) {
        const arr = [...digits];
        arr[idx] = '';
        onChange(arr.join(''));
      } else if (idx > 0) {
        const arr = [...digits];
        arr[idx - 1] = '';
        onChange(arr.join(''));
        focusIndex(idx - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      focusIndex(idx - 1);
      e.preventDefault();
    } else if (e.key === 'ArrowRight' && idx < length - 1) {
      focusIndex(idx + 1);
      e.preventDefault();
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, length);
    if (!pasted) return;
    e.preventDefault();
    onChange(pasted);
    focusIndex(Math.min(length - 1, pasted.length));
  };

  return (
    <div className="flex flex-col gap-2">
      {label && (
        <span className="text-xs font-medium text-white/80">{label}</span>
      )}
      <div
        className="grid grid-cols-8 gap-1 sm:gap-1.5"
        role="group"
        aria-label={label ?? `${length}-digit verification code`}
      >
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              refs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={idx === 0 ? length : 1}
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            name={idx === 0 ? 'one-time-code' : undefined}
            disabled={disabled}
            value={digit}
            aria-label={`Kod raqami ${idx + 1}`}
            onChange={(e) => updateAt(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            onPaste={handlePaste}
            className="w-full min-w-0 min-h-[48px] h-[50px] px-0 rounded-xl bg-slate-950/70 border border-white/25 focus:border-[#62d6f5] text-center font-mono text-base sm:text-lg font-bold text-[#62d6f5] outline-none transition-colors"
          />
        ))}
      </div>
    </div>
  );
}
