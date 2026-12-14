import { I18N, fmtUzs } from '../data/chimganData';
import type { CartItem, Lang, PaymentMethod } from '../types';

interface CartDrawerProps {
  lang: Lang;
  open: boolean;
  cart: CartItem[];
  selectedMethod: PaymentMethod;
  submitting: boolean;
  onClose: () => void;
  onUpdateQty?: (index: number, delta: number) => void;
  onRemoveItem: (index: number) => void;
  onSelectMethod: (method: PaymentMethod) => void;
  onCheckout: () => void;
}

const ALL_PAYMENT_OPTIONS: {
  id: PaymentMethod;
  label: Record<Lang, string>;
}[] = [
  { id: 'Click', label: { uz: 'Click (QR)', en: 'Click (QR)', ru: 'Click (QR)' } },
  { id: 'Payme', label: { uz: 'Payme (QR)', en: 'Payme (QR)', ru: 'Payme (QR)' } },
  {
    id: 'Uzcard / Humo',
    label: { uz: 'Uzcard / Humo', en: 'Uzcard / Humo', ru: 'Uzcard / Humo' },
  },
  {
    id: 'Visa / Mastercard',
    label: { uz: 'Visa / Mastercard', en: 'Visa / Mastercard', ru: 'Visa / Mastercard' },
  },
  {
    id: 'Cash',
    label: {
      uz: '💵 Naqd pul (Kassa)',
      en: '💵 Cash (Desk)',
      ru: '💵 Наличные (Касса)',
    },
  },
];

const CART_COPY = {
  uz: {
    chooseMethod: 'To‘lov usulini tanlang:',
    creating: 'Yaratilmoqda...',
    cashBtn: 'Buyurtma berish (Kassada naqd to‘lash)',
    qrBtn: 'To‘lovga o‘tish →',
  },
  en: {
    chooseMethod: 'Choose payment method:',
    creating: 'Creating order...',
    cashBtn: 'Place Order (Pay Cash at Desk)',
    qrBtn: 'Proceed to Payment →',
  },
  ru: {
    chooseMethod: 'Выберите способ оплаты:',
    creating: 'Создание заказа...',
    cashBtn: 'Оформить (Оплата наличными в кассе)',
    qrBtn: 'Перейти к оплате →',
  },
} as const;

export function CartDrawer({
  lang,
  open,
  cart,
  selectedMethod,
  submitting,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onSelectMethod,
  onCheckout,
}: CartDrawerProps) {
  const t = I18N[lang];
  const C = CART_COPY[lang];
  const total = cart.reduce((acc, item) => acc + item.price * item.qty, 0);

  return (
    <>
      <div className={`scrim${open ? ' on' : ''}`} onClick={onClose} />
      <aside className={`drawer${open ? ' on' : ''}`} aria-label={t.cart}>
        <div className="p-5 flex items-center justify-between border-b border-white/15">
          <h3 className="text-lg font-extrabold text-white">{t.cart}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-full grid place-items-center bg-white/10 hover:bg-white/20 text-white"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-2">
          {cart.length > 0 ? (
            cart.map((item, idx) => (
              <div
                key={item.key}
                className="flex items-start justify-between gap-3 py-3.5 border-b border-white/15 text-sm"
              >
                <div className="min-w-0">
                  <div className="font-semibold text-white">
                    {item.name[lang]} × <span className="font-mono text-[#62d6f5]">{item.qty}</span>
                  </div>
                  {item.detail && (
                    <div className="text-xs font-mono text-white/70 mt-0.5">
                      {item.detail}
                    </div>
                  )}
                  <div className="flex items-center gap-3 mt-2">
                    {onUpdateQty && (
                      <div className="inline-flex items-center rounded-full bg-white/10 border border-white/20 text-xs">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, -1)}
                          className="w-7 h-7 grid place-items-center hover:text-[#62d6f5]"
                          aria-label="-"
                        >
                          −
                        </button>
                        <span className="px-1.5 font-mono font-bold">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(idx, 1)}
                          className="w-7 h-7 grid place-items-center hover:text-[#62d6f5]"
                          aria-label="+"
                        >
                          +
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      className="text-xs text-rose-300 hover:text-rose-200"
                      onClick={() => onRemoveItem(idx)}
                    >
                      {t.remove}
                    </button>
                  </div>
                </div>
                <b className="font-mono text-[#62d6f5] shrink-0">
                  {fmtUzs(item.price * item.qty)}
                </b>
              </div>
            ))
          ) : (
            <p className="text-sm text-white/70 py-8">{t.emptyCart}</p>
          )}
        </div>

        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5 border-t border-white/15 bg-slate-950/60">
          <div className="text-xs font-bold text-white/80">{C.chooseMethod}</div>
          <div className="grid grid-cols-2 gap-2">
            {ALL_PAYMENT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onSelectMethod(opt.id)}
                className={`min-h-[42px] py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                  opt.id === 'Cash' ? 'col-span-2' : ''
                } ${
                  selectedMethod === opt.id
                    ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white'
                    : 'border-white/20 bg-white/5 text-white/80 hover:border-white/40'
                }`}
              >
                {opt.label[lang]}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-white/80">{t.total}</span>
            <b className="text-xl font-extrabold font-mono text-[#62d6f5]">
              {fmtUzs(total)}
            </b>
          </div>

          <button
            type="button"
            className="btn btn-pri w-full min-h-[48px]"
            disabled={cart.length === 0 || submitting}
            style={{ opacity: cart.length > 0 && !submitting ? 1 : 0.45 }}
            onClick={onCheckout}
          >
            {submitting
              ? C.creating
              : selectedMethod === 'Cash'
                ? C.cashBtn
                : C.qrBtn}
          </button>
        </div>
      </aside>
    </>
  );
}
