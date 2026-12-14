import { useMemo, useState } from 'react';
import { I18N, fmtUzs } from '../data/chimganData';
import {
  calculateOrderSplit,
  getGatewayCheckoutInfo,
} from '../lib/payments';
import { downloadTicketPng } from '../lib/ticketExport';
import type { Lang, PassData, PaymentSettings } from '../types';
import { RealQrCode } from './RealQrCode';

interface QrPassModalProps {
  lang: Lang;
  pass: PassData | null;
  paymentSettings: PaymentSettings;
  onConfirmPayment: (qrToken: string) => Promise<void>;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const PAY_MODAL_COPY = {
  uz: {
    lockedBadge: 'TO‘LOV KUTILMOQDA · QR YOPIQ',
    lockedTitle: 'Chipta QR kodi to‘lov tasdiqlangach ochiladi',
    lockedCashDesc:
      'Kassada buyurtma raqamini ayting va naqd to‘lang. Kassir tasdiqlagan zahoti kirish QR kodingiz ochiladi.',
    lockedElecDesc:
      'Xavfsizlik qoidasi: to‘lov webhook orqali tasdiqlanmaguncha turniket QR kodi yopiq turadi.',
    openGateway: (m: string) => `${m} orqali to‘lash ↗`,
    confirmSandbox: '✓ To‘ladim — Webhookni tasdiqlash',
    confirmLiveHint: 'To‘lovni yakunlaganingizdan so‘ng status avtomatik yangilanadi (yoki test tasdiqlash):',
    confirming: 'Tasdiqlanmoqda...',
    splitTitle: 'To‘lov taqsimoti (Server 93% / 7%)',
    gross: 'Jami to‘lov (100%)',
    partner: 'Hamkor / Kurort ulushi (93%)',
    platform: 'Platforma xizmati (7%)',
    sandboxMode: 'SANDBOX TEST REJIMI',
    liveMode: 'LIVE GATEWAY',
    activeBoarding: '✓ FAOL KIRISH CHIPTASI — TURNIKETGA TUTING',
    usedBoarding: 'CHIPTA ISHLATILGAN',
    copyCard: 'Nusxalash',
    receiver: 'Qabul qiluvchi',
    txRef: 'Tranzaksiya',
  },
  en: {
    lockedBadge: 'AWAITING PAYMENT · QR LOCKED',
    lockedTitle: 'Boarding QR unlocks right after payment confirmation',
    lockedCashDesc:
      'Show your order ID at the cashier desk and pay cash. Your boarding QR activates right away.',
    lockedElecDesc:
      'Security policy: turnstile boarding QR stays locked until webhook confirmation.',
    openGateway: (m: string) => `Pay via ${m} ↗`,
    confirmSandbox: '✓ Paid — Confirm Webhook',
    confirmLiveHint: 'Status updates automatically after checkout completion (or manual test confirm):',
    confirming: 'Confirming...',
    splitTitle: 'Revenue Split (Server 93% / 7%)',
    gross: 'Gross Total (100%)',
    partner: 'Partner / Resort Net (93%)',
    platform: 'Platform Fee (7%)',
    sandboxMode: 'SANDBOX TEST MODE',
    liveMode: 'LIVE GATEWAY',
    activeBoarding: '✓ ACTIVE BOARDING PASS — SCAN AT TURNSTILE',
    usedBoarding: 'TICKET ALREADY USED',
    copyCard: 'Copy',
    receiver: 'Recipient',
    txRef: 'Transaction Ref',
  },
  ru: {
    lockedBadge: 'ОЖИДАЕТ ОПЛАТЫ · QR ЗАКРЫТ',
    lockedTitle: 'QR-код посадки откроется после подтверждения оплаты',
    lockedElecDesc:
      'Правило безопасности: турникетный QR-код закрыт, пока платёж не подтверждён.',
    lockedCashDesc:
      'Назовите код заказа на кассе и оплатите наличными — после подтверждения откроется QR-код.',
    openGateway: (m: string) => `Оплатить через ${m} ↗`,
    confirmSandbox: '✓ Оплатил — Подтвердить Webhook',
    confirmLiveHint: 'После оплаты статус обновится автоматически (или тестовое подтверждение):',
    confirming: 'Подтверждение...',
    splitTitle: 'Распределение платежа (Сервер 93% / 7%)',
    gross: 'Итого к оплате (100%)',
    partner: 'Доля партнёра / курорта (93%)',
    platform: 'Комиссия платформы (7%)',
    sandboxMode: 'ТЕСТОВЫЙ РЕЖИМ SANDBOX',
    liveMode: 'LIVE ШЛЮЗ',
    activeBoarding: '✓ АКТИВНЫЙ ПРОПУСК — ПОДНЕСИТЕ К ТУРНИКЕТУ',
    usedBoarding: 'БИЛЕТ УЖЕ ИСПОЛЬЗОВАН',
    copyCard: 'Копировать',
    receiver: 'Получатель',
    txRef: 'Транзакция',
  },
} as const;

export function QrPassModal({
  lang,
  pass,
  paymentSettings,
  onConfirmPayment,
  onClose,
  onToast,
}: QrPassModalProps) {
  const t = I18N[lang];
  const P = PAY_MODAL_COPY[lang];
  const [confirming, setConfirming] = useState(false);

  const gateway = useMemo(() => {
    if (!pass) return null;
    return getGatewayCheckoutInfo(
      pass.paymentMethod,
      pass.total,
      pass.id,
      paymentSettings
    );
  }, [pass, paymentSettings]);

  const split = useMemo(() => {
    if (!pass) return calculateOrderSplit(0);
    if (
      typeof pass.platformFeeUzs === 'number' &&
      typeof pass.partnerNetUzs === 'number'
    ) {
      return {
        grossAmount: pass.grossAmount ?? pass.total,
        platformFeeUzs: pass.platformFeeUzs,
        partnerNetUzs: pass.partnerNetUzs,
      };
    }
    return calculateOrderSplit(pass.total);
  }, [pass]);

  const isUnlocked = pass ? pass.status === 'paid' || pass.status === 'used' : false;
  const isPendingCash = pass?.status === 'pending' && pass.paymentMethod === 'Cash';

  const handleDownload = async () => {
    if (!pass || !isUnlocked) return;
    await downloadTicketPng(pass, lang);
    onToast(
      lang === 'en'
        ? 'Ticket PNG downloaded!'
        : lang === 'ru'
          ? 'Билет PNG скачан!'
          : 'Bilet PNG yuklab olindi!'
    );
  };

  const handleCopyCard = async () => {
    try {
      await navigator.clipboard.writeText(
        paymentSettings.cardNumber.replace(/\s+/g, '')
      );
      onToast('Karta raqami nusxalandi!');
    } catch {
      onToast(paymentSettings.cardNumber);
    }
  };

  const handleConfirm = async () => {
    if (!pass) return;
    setConfirming(true);
    try {
      await onConfirmPayment(pass.id);
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className={`modal${pass ? ' on' : ''}`}>
      {pass && (
        <div className="pass" role="dialog" aria-modal="true">
          <div className="px-6 py-4 bg-gradient-to-r from-[#62d6f5]/30 to-slate-900/90 border-b border-white/20 flex items-center justify-between gap-2">
            <div>
              <b className="tracking-wider text-white">CHIMGAN SKYWAY</b>
              <div className="text-xs text-white/80 mt-0.5">
                {pass.status === 'pending'
                  ? `${pass.paymentMethod} — Checkout`
                  : t.passTitle}
              </div>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                pass.status === 'paid'
                  ? 'bg-[#3ddc97]/25 text-[#3ddc97] border border-[#3ddc97]/40'
                  : pass.status === 'pending'
                    ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                    : 'bg-white/20 text-white'
              }`}
            >
              {pass.status}
            </span>
          </div>

          <div className="p-6 text-center">
            {isUnlocked ? (
              <>
                <div className="inline-flex p-2.5 rounded-2xl bg-white shadow-[0_0_32px_rgba(98,214,245,0.28)]">
                  <RealQrCode value={pass.id} size={196} />
                </div>
                <div
                  className={`mt-3 text-[11px] font-bold tracking-wider uppercase ${
                    pass.status === 'paid' ? 'text-[#3ddc97]' : 'text-white/60'
                  }`}
                >
                  {pass.status === 'paid' ? P.activeBoarding : P.usedBoarding}
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-amber-400/35 bg-slate-900/80 p-5 flex flex-col items-center gap-2.5">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-400/35 grid place-items-center text-2xl">
                  🔒
                </div>
                <span className="text-[10px] font-mono font-bold tracking-widest text-amber-300 uppercase">
                  {P.lockedBadge}
                </span>
                <div className="text-sm font-bold text-white leading-snug">
                  {P.lockedTitle}
                </div>
                <p className="text-xs text-white/70 leading-relaxed">
                  {isPendingCash ? P.lockedCashDesc : P.lockedElecDesc}
                </p>
              </div>
            )}

            <div className="font-extrabold font-mono tracking-widest text-lg text-white mt-3">
              {pass.id}
            </div>
            <div className="text-xs text-white/70">{pass.dateLabel}</div>
            {pass.paymentRef && (
              <div className="text-[11px] font-mono text-[#62d6f5] mt-1">
                {P.txRef}: {pass.paymentRef}
              </div>
            )}

            {/* Payment Checkout Details while status === 'pending' */}
            {pass.status === 'pending' && gateway && (
              <div className="mt-4 p-3.5 rounded-2xl bg-slate-900/75 border border-[#62d6f5]/35 text-left text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#62d6f5]">
                    {gateway.providerLabel}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                      gateway.mode === 'live'
                        ? 'bg-[#3ddc97]/20 text-[#3ddc97]'
                        : 'bg-white/10 text-white/75'
                    }`}
                  >
                    {gateway.mode === 'live' ? P.liveMode : P.sandboxMode}
                  </span>
                </div>

                {gateway.checkoutUrl && (
                  <a
                    href={gateway.checkoutUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-pri w-full text-xs text-center"
                  >
                    {P.openGateway(pass.paymentMethod)}
                  </a>
                )}

                {!isPendingCash && (
                  <div className="pt-1 border-t border-white/10 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <b className="font-mono text-sm text-white">
                        {paymentSettings.cardNumber}
                      </b>
                      <button
                        type="button"
                        onClick={() => void handleCopyCard()}
                        className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold"
                      >
                        {P.copyCard}
                      </button>
                    </div>
                    <div className="text-white/70">
                      {P.receiver}: <b>{paymentSettings.cardHolder}</b>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Transparent 100% / 93% / 7% Split Receipt */}
            <div className="mt-4 p-3 rounded-2xl bg-white/[0.04] border border-white/15 text-left text-xs space-y-1">
              <div className="text-[11px] font-bold text-white/80 mb-1">
                {P.splitTitle}
              </div>
              <div className="flex justify-between text-white/90">
                <span>{P.gross}</span>
                <b className="font-mono text-[#62d6f5]">{fmtUzs(split.grossAmount)}</b>
              </div>
              <div className="flex justify-between text-white/70">
                <span>{P.partner}</span>
                <span className="font-mono text-[#3ddc97]">{fmtUzs(split.partnerNetUzs)}</span>
              </div>
              <div className="flex justify-between text-white/70">
                <span>{P.platform}</span>
                <span className="font-mono text-white/85">{fmtUzs(split.platformFeeUzs)}</span>
              </div>
            </div>

            <ul className="text-left text-sm mt-3.5 pt-3 border-t border-dashed border-white/20 space-y-1">
              {pass.items.map((item) => (
                <li key={item.key} className="text-white/90">
                  {item.qty}× {item.name[lang]}
                  {item.detail ? ` (${item.detail})` : ''}
                </li>
              ))}
            </ul>

            <div className="flex flex-col gap-2.5 mt-4">
              {pass.status === 'pending' && (
                <>
                  {gateway?.mode === 'live' && !isPendingCash && (
                    <div className="text-[11px] text-white/60">
                      {P.confirmLiveHint}
                    </div>
                  )}
                  <button
                    type="button"
                    disabled={confirming}
                    onClick={() => void handleConfirm()}
                    className="btn btn-pri w-full text-xs"
                  >
                    {confirming ? P.confirming : P.confirmSandbox}
                  </button>
                </>
              )}

              <div className="flex items-center justify-between gap-2.5">
                {isUnlocked && (
                  <button
                    type="button"
                    className="btn btn-ghost flex-1 text-xs"
                    onClick={() => void handleDownload()}
                  >
                    {t.save}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost flex-1 text-xs"
                  onClick={onClose}
                >
                  {t.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
