import { useState } from 'react';
import { I18N, fmtUzs } from '../data/chimganData';
import { downloadTicketPng } from '../lib/ticketExport';
import type { Lang, PassData } from '../types';
import { RealQrCode } from './RealQrCode';

interface TicketCardProps {
  lang: Lang;
  pass: PassData;
  onViewPass: (pass: PassData) => void;
  onToast?: (msg: string) => void;
}

const TICKET_UI = {
  uz: {
    pendingBadge: 'To‘lov kutilmoqda 🔒',
    paidBadge: 'Faol bilet · QR ✓',
    usedBadge: 'Ishlatilgan',
    cancelledBadge: 'Bekor qilingan',
    lockedStub: 'QR kod to‘lovdan so‘ng ochiladi',
    finishPay: 'To‘lovni yakunlash →',
    openFull: 'Kattalashtirish',
    savePng: '⬇ PNG yuklab olish',
    savedPng: 'Bilet PNG yuklab olindi!',
  },
  en: {
    pendingBadge: 'Awaiting payment 🔒',
    paidBadge: 'Active pass · QR ✓',
    usedBadge: 'Used',
    cancelledBadge: 'Cancelled',
    lockedStub: 'QR unlocks after payment',
    finishPay: 'Complete payment →',
    openFull: 'Enlarge QR',
    savePng: '⬇ Download PNG',
    savedPng: 'Ticket PNG downloaded!',
  },
  ru: {
    pendingBadge: 'Ожидает оплаты 🔒',
    paidBadge: 'Активный билет · QR ✓',
    usedBadge: 'Использован',
    cancelledBadge: 'Отменён',
    lockedStub: 'QR откроется после оплаты',
    finishPay: 'Оплатить заказ →',
    openFull: 'Открыть QR',
    savePng: '⬇ Скачать PNG',
    savedPng: 'Билет PNG скачан!',
  },
} as const;

export function TicketCard({ lang, pass, onViewPass, onToast }: TicketCardProps) {
  const t = I18N[lang];
  const U = TICKET_UI[lang];
  const [downloading, setDownloading] = useState(false);

  const isPending = pass.status === 'pending';
  const isPaid = pass.status === 'paid';
  const isUnlocked = isPaid || pass.status === 'used';

  const statusLabel = isPending
    ? U.pendingBadge
    : isPaid
      ? U.paidBadge
      : pass.status === 'used'
        ? U.usedBadge
        : U.cancelledBadge;

  const handlePngDownload = async () => {
    if (!isUnlocked || downloading) return;
    setDownloading(true);
    try {
      await downloadTicketPng(pass, lang);
      onToast?.(U.savedPng);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article className="rounded-[22px] border border-white/20 bg-slate-950/65 shadow-xl flex flex-col overflow-hidden">
      {/* Top Boarding Pass Info */}
      <div className="p-5 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-[#62d6f5] font-bold">
            CHIMGAN SKYWAY
          </span>
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
              isPaid
                ? 'bg-[#3ddc97]/20 border-[#3ddc97]/40 text-[#3ddc97]'
                : isPending
                  ? 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                  : 'bg-white/15 border-white/25 text-white/75'
            }`}
          >
            {statusLabel}
          </span>
        </div>

        <b className="text-lg font-mono tracking-wider text-white">{pass.id}</b>
        <small className="text-xs font-mono text-white/75">{pass.dateLabel}</small>

        {pass.items.length > 0 && (
          <ul className="text-xs text-white/80 space-y-0.5 pt-1">
            {pass.items.slice(0, 3).map((item) => (
              <li key={item.key} className="truncate">
                • {item.qty}× {item.name[lang]}
              </li>
            ))}
          </ul>
        )}

        {pass.customerLat !== undefined && pass.customerLng !== undefined && (
          <small className="text-[11px] text-[#3ddc97] font-mono">
            📍 {pass.customerLat.toFixed(4)}, {pass.customerLng.toFixed(4)}
          </small>
        )}

        <div className="text-lg font-extrabold font-mono text-[#62d6f5] pt-1">
          {fmtUzs(pass.total)}
        </div>
      </div>

      {/* Perforated Ticket Tear-Line ("Tishli chiziq") with Side Notches */}
      <div className="relative flex items-center px-3">
        <span
          aria-hidden="true"
          className="-ml-5 w-5 h-5 rounded-full bg-[#070b14] border-r border-white/25 shrink-0"
        />
        <div className="flex-1 border-t-2 border-dashed border-white/25 mx-1" />
        <span
          aria-hidden="true"
          className="-mr-5 w-5 h-5 rounded-full bg-[#070b14] border-l border-white/25 shrink-0"
        />
      </div>

      {/* Bottom QR Stub + PNG Download */}
      <div className="p-4 sm:p-5 bg-white/[0.03] flex flex-col gap-3 mt-auto">
        {isUnlocked ? (
          <>
            <div className="flex items-center gap-3.5">
              <div className="p-1.5 rounded-xl bg-white shrink-0 shadow">
                <RealQrCode value={pass.id} size={84} />
              </div>
              <div className="flex-1 min-w-0 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => onViewPass(pass)}
                  className="btn btn-pri !py-2 !px-3 text-xs w-full"
                >
                  {U.openFull}
                </button>
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handlePngDownload()}
                  className="btn btn-ghost !py-2 !px-3 text-xs font-mono w-full"
                >
                  {downloading ? '...' : U.savePng}
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-2.5">
            <div className="text-xs text-amber-200/90 flex items-center gap-2">
              <span>🔒</span>
              <span>{U.lockedStub}</span>
            </div>
            <button
              type="button"
              className="btn btn-pri !py-2.5 text-xs w-full"
              onClick={() => onViewPass(pass)}
            >
              {isPending ? U.finishPay : t.viewQr}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
