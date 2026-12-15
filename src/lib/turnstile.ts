import type { SupabaseClient } from '@supabase/supabase-js';
import { validateQrToken } from './validation';
import type { PassData } from '../types';

export type TurnstileReason =
  | 'OK'
  | 'ALREADY_USED'
  | 'NOT_PAID'
  | 'CANCELLED'
  | 'NOT_FOUND'
  | 'INVALID_FORMAT'
  | 'FORBIDDEN';

export interface TurnstileVerdict {
  verdict: 'GRANTED' | 'DENIED';
  reason: TurnstileReason;
  qrToken: string;
  title: string;
  subtitle: string;
  order?: PassData;
  scannedAt: string;
}

export function triggerHapticVerdict(verdict: 'GRANTED' | 'DENIED'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    navigator.vibrate(verdict === 'GRANTED' ? [70, 35, 110] : [220, 60, 220]);
  } catch {
    // ignore unsupported device vibration errors
  }
}

/**
 * Decoupled Turnstile (SKUD) & Cashier QR Verification API.
 * Atomically transitions `paid -> used` via Postgres RPC `verify_and_consume_ticket`
 * when available, and keeps local state consistent.
 */
export async function verifyAndConsumeTicket(params: {
  qrTokenRaw: string;
  orders: PassData[];
  supabase: SupabaseClient | null;
  isSupabaseConfigured: boolean;
}): Promise<TurnstileVerdict> {
  const token = params.qrTokenRaw.trim().toUpperCase();
  const scannedAt = new Date().toLocaleTimeString('uz-UZ', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  if (!validateQrToken(token)) {
    return {
      verdict: 'DENIED',
      reason: 'INVALID_FORMAT',
      qrToken: token || '—',
      title: 'XATO — NOTO‘G‘RI QR FORMAT',
      subtitle: 'Chipta kodi formati noto‘g‘ri (CHS-XXXXXX). Turniket yopiq.',
      scannedAt,
    };
  }

  const matchedOrder =
    params.orders.find((o) => o.id.toUpperCase() === token) ?? undefined;

  // 1. Authoritative Postgres atomic RPC (`UPDATE ... WHERE status='paid' RETURNING`)
  if (params.supabase && params.isSupabaseConfigured) {
    try {
      const { data, error } = await params.supabase.rpc(
        'verify_and_consume_ticket',
        { p_qr_token: token }
      );

      if (!error && data && typeof data === 'object') {
        const res = data as { ok?: boolean; reason?: string; status?: string };
        if (res.ok) {
          const updatedOrder: PassData | undefined = matchedOrder
            ? { ...matchedOrder, status: 'used' }
            : undefined;
          return {
            verdict: 'GRANTED',
            reason: 'OK',
            qrToken: token,
            title: 'TASDIQLANDI',
            subtitle: 'To‘lov tasdiqlangan · Turniket ochildi (PAID → USED)',
            order: updatedOrder,
            scannedAt,
          };
        }

        const r = res.reason ?? '';
        const st = res.status ?? '';
        if (r === 'FORBIDDEN') {
          return {
            verdict: 'DENIED',
            reason: 'FORBIDDEN',
            qrToken: token,
            title: 'RUXSAT YO‘Q',
            subtitle: 'Faqat Admin / Kassir hisobidan skanerlash mumkin.',
            order: matchedOrder,
            scannedAt,
          };
        }
        if (r === 'NOT_FOUND') {
          return {
            verdict: 'DENIED',
            reason: 'NOT_FOUND',
            qrToken: token,
            title: 'TOPILMADI — XATO',
            subtitle: 'Bunday QR chipta bazada mavjud emas.',
            scannedAt,
          };
        }
        if (st === 'used') {
          return {
            verdict: 'DENIED',
            reason: 'ALREADY_USED',
            qrToken: token,
            title: 'ISHLATILGAN — KIRISH MAN ETILADI',
            subtitle: 'Bu QR chipta avvalroq skaner qilingan (status: USED).',
            order: matchedOrder,
            scannedAt,
          };
        }
        if (st === 'cancelled') {
          return {
            verdict: 'DENIED',
            reason: 'CANCELLED',
            qrToken: token,
            title: 'BEKOR QILINGAN',
            subtitle: 'Buyurtma bekor qilingan — turniket yopiq.',
            order: matchedOrder,
            scannedAt,
          };
        }
        if (st === 'pending') {
          return {
            verdict: 'DENIED',
            reason: 'NOT_PAID',
            qrToken: token,
            title: 'TO‘LANMAGAN (PENDING)',
            subtitle: 'Chipta hali to‘lanmagan! Avval to‘lovni tasdiqlang.',
            order: matchedOrder,
            scannedAt,
          };
        }
      }
    } catch {
      // Fall through cleanly to local sandbox/offline verification below
    }
  }

  // 2. Local / Sandbox fallback when order exists only in local state
  if (!matchedOrder) {
    return {
      verdict: 'DENIED',
      reason: 'NOT_FOUND',
      qrToken: token,
      title: 'TOPILMADI — XATO',
      subtitle: 'Bunday QR chipta bazada mavjud emas.',
      scannedAt,
    };
  }

  if (matchedOrder.status === 'paid') {
    if (params.supabase && params.isSupabaseConfigured) {
      await params.supabase
        .from('orders')
        .update({ status: 'used' })
        .eq('qr_token', matchedOrder.id)
        .eq('status', 'paid');
    }
    return {
      verdict: 'GRANTED',
      reason: 'OK',
      qrToken: matchedOrder.id,
      title: 'TASDIQLANDI',
      subtitle: 'Chipta haqiqiy · Bir martalik kirish tasdiqlandi (PAID → USED)',
      order: { ...matchedOrder, status: 'used' },
      scannedAt,
    };
  }

  if (matchedOrder.status === 'used') {
    return {
      verdict: 'DENIED',
      reason: 'ALREADY_USED',
      qrToken: matchedOrder.id,
      title: 'ISHLATILGAN — XATO',
      subtitle: 'Bu QR chiptadan allaqachon foydalanilgan (USED).',
      order: matchedOrder,
      scannedAt,
    };
  }

  if (matchedOrder.status === 'cancelled') {
    return {
      verdict: 'DENIED',
      reason: 'CANCELLED',
      qrToken: matchedOrder.id,
      title: 'BEKOR QILINGAN',
      subtitle: 'Buyurtma bekor qilingan — kirish mumkin emas.',
      order: matchedOrder,
      scannedAt,
    };
  }

  return {
    verdict: 'DENIED',
    reason: 'NOT_PAID',
    qrToken: matchedOrder.id,
    title: 'TO‘LANMAGAN (PENDING)',
    subtitle: 'To‘lov kutilmoqda — to‘lanmaguncha o‘tkazilmaydi.',
    order: matchedOrder,
    scannedAt,
  };
}
