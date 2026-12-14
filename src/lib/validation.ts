/**
 * Strict validation, sanitization & lightweight client rate-limiter
 * to block special characters, XSS, SQL injection, and request bursts.
 */

const DANGEROUS_CHARS_RE = /[<>"'`;\\]/;
const SQLI_XSS_PATTERN_RE =
  /(<script|<\/script|javascript:|onerror=|onload=|--|\/\*|\*\/|\b(UNION|SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|EXEC)\b)/i;
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const PHONE_RE = /^\+?[0-9\s()-]{9,20}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TOKEN_RE = /^[A-Za-z0-9-]{6,64}$/;
const OTP_RE = /^[0-9]{6,8}$/;
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function hasDangerousChars(value: string): boolean {
  return DANGEROUS_CHARS_RE.test(value) || SQLI_XSS_PATTERN_RE.test(value);
}

export function sanitizeText(value: string, maxLen = 160): string {
  return value
    .replace(/[<>"'`;\\]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function validateEmail(email: string): { ok: boolean; value: string; error?: string } {
  const cleaned = email.trim();
  if (!cleaned || hasDangerousChars(cleaned) || !EMAIL_RE.test(cleaned)) {
    return {
      ok: false,
      value: cleaned,
      error: 'Email noto‘g‘ri yoki ruxsat etilmagan maxsus belgilar mavjud.',
    };
  }
  return { ok: true, value: cleaned.toLowerCase() };
}

export function validatePhone(phone: string): { ok: boolean; value: string; error?: string } {
  const cleaned = phone.trim();
  if (!cleaned || hasDangerousChars(cleaned) || !PHONE_RE.test(cleaned)) {
    return {
      ok: false,
      value: cleaned,
      error: 'Telefon raqamini to‘g‘ri kiriting (masalan: +998 90 123 45 67).',
    };
  }
  return { ok: true, value: cleaned };
}

export function validateBirthDate(dateStr: string): { ok: boolean; value: string; error?: string } {
  const cleaned = dateStr.trim();
  if (!DATE_RE.test(cleaned) || hasDangerousChars(cleaned)) {
    return { ok: false, value: '', error: 'Tug‘ilgan sanani kiriting.' };
  }
  const year = Number(cleaned.slice(0, 4));
  const currentYear = new Date().getFullYear();
  if (year < 1920 || year > currentYear - 5) {
    return { ok: false, value: '', error: 'Tug‘ilgan sana noto‘g‘ri.' };
  }
  return { ok: true, value: cleaned };
}

export interface PasswordStrengthResult {
  score: number; // 0..5
  label: string;
  colorClass: string;
  barColor: string;
  isIdeal: boolean;
  checks: {
    minLength: boolean;
    hasUpper: boolean;
    hasLower: boolean;
    hasNumber: boolean;
    hasSymbol: boolean;
    noForbidden: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9\s<>'"`;\\]/.test(password);
  const noForbidden = !/[<>'"`;\\]/.test(password);

  const score = [minLength, hasUpper, hasLower, hasNumber, hasSymbol].filter(Boolean).length;

  let label = 'Juda kuchsiz';
  let colorClass = 'text-rose-300';
  let barColor = 'bg-rose-500';

  if (score === 2) {
    label = 'Kuchsiz';
    colorClass = 'text-orange-300';
    barColor = 'bg-orange-400';
  } else if (score === 3) {
    label = 'O‘rtacha';
    colorClass = 'text-amber-300';
    barColor = 'bg-amber-400';
  } else if (score === 4) {
    label = 'Kuchli';
    colorClass = 'text-[#62d6f5]';
    barColor = 'bg-[#62d6f5]';
  } else if (score === 5 && noForbidden) {
    label = 'Ideal (100% xavfsiz)';
    colorClass = 'text-[#3ddc97]';
    barColor = 'bg-[#3ddc97]';
  }

  return {
    score,
    label,
    colorClass,
    barColor,
    isIdeal: score === 5 && noForbidden,
    checks: { minLength, hasUpper, hasLower, hasNumber, hasSymbol, noForbidden },
  };
}

export function validatePassword(password: string): { ok: boolean; error?: string } {
  if (password.length < 6 || password.length > 72) {
    return { ok: false, error: 'Parol 6 dan 72 belgigacha bo‘lishi kerak.' };
  }
  if (/[<>'"`;\\]/.test(password)) {
    return {
      ok: false,
      error: 'Parolda ruxsat etilmagan maxsus belgilar (< > \' " ` ; \\) ishlatilmasin.',
    };
  }
  return { ok: true };
}

export function validateOtpCode(code: string): { ok: boolean; value: string; error?: string } {
  const cleaned = code.trim();
  if (!OTP_RE.test(cleaned)) {
    return { ok: false, value: cleaned, error: 'Emailga kelgan 6-8 xonali kodni kiriting.' };
  }
  return { ok: true, value: cleaned };
}

export function validateDateString(dateStr: string): { ok: boolean; value: string } {
  const cleaned = dateStr.trim();
  if (!DATE_RE.test(cleaned) || hasDangerousChars(cleaned)) {
    return { ok: false, value: new Date().toISOString().slice(0, 10) };
  }
  return { ok: true, value: cleaned };
}

export function validateQrToken(token: string): boolean {
  return TOKEN_RE.test(token) && !hasDangerousChars(token);
}

export function validateSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('data:image/')) {
    return !SQLI_XSS_PATTERN_RE.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && !hasDangerousChars(trimmed);
  } catch {
    return false;
  }
}

export function generateSafeQrToken(prefix = 'CHS'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let suffix = '';
  for (let i = 0; i < bytes.length; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `${prefix}-${suffix}`;
}

export function generateActivationCode(): string {
  return generateSafeQrToken('VND');
}

// Client-side rate limiter against spam/flood bursts
const actionTimestamps = new Map<string, number[]>();

export function checkRateLimit(actionKey: string, maxRequests = 8, windowMs = 10000): boolean {
  const now = Date.now();
  const list = (actionTimestamps.get(actionKey) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= maxRequests) {
    return false;
  }
  list.push(now);
  actionTimestamps.set(actionKey, list);
  return true;
}
