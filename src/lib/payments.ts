import type { PaymentMethod, PaymentSettings } from '../types';

export interface SplitBreakdown {
  grossAmount: number;
  platformFeeUzs: number;
  partnerNetUzs: number;
}

export interface GatewayCheckoutInfo {
  method: PaymentMethod;
  mode: 'sandbox' | 'live';
  configured: boolean;
  checkoutUrl: string | null;
  providerLabel: string;
}

const ENV_CLICK_SERVICE_ID =
  (import.meta.env.VITE_CLICK_SERVICE_ID as string | undefined)?.trim() || '';
const ENV_CLICK_MERCHANT_ID =
  (import.meta.env.VITE_CLICK_MERCHANT_ID as string | undefined)?.trim() || '';
const ENV_PAYME_MERCHANT_ID =
  (import.meta.env.VITE_PAYME_MERCHANT_ID as string | undefined)?.trim() || '';
const ENV_STRIPE_PUBLIC_KEY =
  (import.meta.env.VITE_STRIPE_PUBLIC_KEY as string | undefined)?.trim() || '';

/**
 * Authoritative 93% Partner / 7% Platform split calculator.
 * Mirrors PostgreSQL `validate_order_payload()` trigger rounding so client preview
 * and DB totals match down to 1 UZS.
 */
export function calculateOrderSplit(totalUzs: number): SplitBreakdown {
  const safeGross = Math.max(0, Math.round(totalUzs));
  const platformFeeUzs = Math.round(safeGross * 0.07);
  const partnerNetUzs = safeGross - platformFeeUzs;
  return {
    grossAmount: safeGross,
    platformFeeUzs,
    partnerNetUzs,
  };
}

export function buildClickCheckoutUrl(params: {
  serviceId: string;
  merchantId?: string;
  amountUzs: number;
  orderId: string;
  returnUrl?: string;
}): string {
  const q = new URLSearchParams({
    service_id: params.serviceId,
    amount: String(Math.round(params.amountUzs)),
    transaction_param: params.orderId,
  });
  if (params.merchantId) q.set('merchant_id', params.merchantId);
  if (params.returnUrl) q.set('return_url', params.returnUrl);
  return `https://my.click.uz/services/pay?${q.toString()}`;
}

export function buildPaymeCheckoutUrl(params: {
  merchantId: string;
  amountUzs: number;
  orderId: string;
  callbackUrl?: string;
}): string {
  // Payme accepts amount in tiyin (1 UZS = 100 tiyin)
  const amountTiyin = Math.round(params.amountUzs) * 100;
  const parts = [
    `m=${params.merchantId}`,
    `ac.order_id=${params.orderId}`,
    `a=${amountTiyin}`,
  ];
  if (params.callbackUrl) {
    parts.push(`c=${params.callbackUrl}`);
  }
  const encoded = btoa(parts.join(';'));
  return `https://checkout.paycom.uz/${encoded}`;
}

export function getGatewayCheckoutInfo(
  method: PaymentMethod,
  amountUzs: number,
  orderId: string,
  settings: PaymentSettings
): GatewayCheckoutInfo {
  const returnUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://chimgan-skyway.uz';

  const clickServiceId = settings.clickServiceId.trim() || ENV_CLICK_SERVICE_ID;
  const paymeMerchantId = settings.paymeMerchantId.trim() || ENV_PAYME_MERCHANT_ID;

  if (method === 'Click') {
    const live = Boolean(clickServiceId);
    return {
      method,
      mode: live ? 'live' : 'sandbox',
      configured: live,
      checkoutUrl: live
        ? buildClickCheckoutUrl({
            serviceId: clickServiceId,
            merchantId: ENV_CLICK_MERCHANT_ID || undefined,
            amountUzs,
            orderId,
            returnUrl,
          })
        : null,
      providerLabel: 'CLICK UP / Evolution API',
    };
  }

  if (method === 'Payme') {
    const live = Boolean(paymeMerchantId);
    return {
      method,
      mode: live ? 'live' : 'sandbox',
      configured: live,
      checkoutUrl: live
        ? buildPaymeCheckoutUrl({
            merchantId: paymeMerchantId,
            amountUzs,
            orderId,
            callbackUrl: returnUrl,
          })
        : null,
      providerLabel: 'Payme Merchant API (Paycom)',
    };
  }

  if (method === 'Visa / Mastercard') {
    const live = Boolean(ENV_STRIPE_PUBLIC_KEY);
    return {
      method,
      mode: live ? 'live' : 'sandbox',
      configured: live,
      checkoutUrl: null,
      providerLabel: live ? 'Visa / Mastercard (3DS Live)' : 'Visa / Mastercard (Sandbox)',
    };
  }

  if (method === 'Uzcard / Humo') {
    const live = Boolean(clickServiceId || paymeMerchantId);
    return {
      method,
      mode: live ? 'live' : 'sandbox',
      configured: live,
      checkoutUrl: null,
      providerLabel: 'Uzcard / Humo P2P & Merchant',
    };
  }

  return {
    method,
    mode: 'live',
    configured: true,
    checkoutUrl: null,
    providerLabel: 'Chimgan Kassa (Naqd)',
  };
}

export function generateGatewayTxRef(method: PaymentMethod): string {
  const prefix =
    method === 'Click'
      ? 'CLK'
      : method === 'Payme'
        ? 'PMY'
        : method === 'Uzcard / Humo'
          ? 'UZC'
          : method === 'Visa / Mastercard'
            ? 'VMC'
            : 'CSH';
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 6);
  return `${prefix}-${stamp}${rand}`;
}
