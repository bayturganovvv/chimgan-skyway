import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { PAY_METHODS, fmtUzs } from '../data/chimganData';
import { calculateOrderSplit } from '../lib/payments';
import {
  generateSafeQrToken,
  sanitizeText,
  validateSafeImageUrl,
} from '../lib/validation';
import type {
  Lang,
  PassData,
  PaymentMethod,
  PaymentSettings,
  RentalCategory,
  UserProfile,
  VendorPaymentRecord,
  VendorRentalItem,
} from '../types';
import { RealQrCode } from './RealQrCode';

interface VendorPortalProps {
  lang: Lang;
  user: UserProfile;
  items: VendorRentalItem[];
  orders: PassData[];
  payments: VendorPaymentRecord[];
  paymentSettings: PaymentSettings;
  onBack: () => void;
  onVerifyActivationCode: (code: string) => boolean;
  onSubmitVendorPayment: (method: PaymentMethod, qrRef: string) => Promise<void>;
  onConfirmQrPayment: (qrRef: string) => Promise<void>;
  onAddRentalItem: (
    item: Omit<VendorRentalItem, 'id' | 'vendorId' | 'vendorName' | 'vendorPhone'>
  ) => Promise<void>;
  onDeleteRentalItem: (id: string) => Promise<void>;
  onToast: (msg: string) => void;
}

const CATEGORIES: { value: RentalCategory; label: string }[] = [
  { value: 'ski', label: 'Chang‘i to‘plami' },
  { value: 'snowboard', label: 'Snowboard' },
  { value: 'clothing', label: 'Qishki kiyim' },
  { value: 'instructor', label: 'Instruktor' },
  { value: 'other', label: 'Boshqa' },
];

const SIZES = ['S', 'M', 'L', 'XL'] as const;

export function VendorPortal({
  lang,
  user,
  items,
  orders,
  payments,
  paymentSettings,
  onBack,
  onVerifyActivationCode,
  onSubmitVendorPayment,
  onConfirmQrPayment,
  onAddRentalItem,
  onDeleteRentalItem,
  onToast,
}: VendorPortalProps) {
  const [codeInput, setCodeInput] = useState(user.activationCode ?? '');
  const [codeUnlocked, setCodeUnlocked] = useState(
    () => user.vendorStatus === 'approved'
  );
  const [selectedPay, setSelectedPay] = useState<PaymentMethod>('Click');
  const [activePayQr, setActivePayQr] = useState<string>(() =>
    generateSafeQrToken('PAY')
  );
  const [checkingPay, setCheckingPay] = useState(false);

  useEffect(() => {
    if (user.activationCode && !codeInput) {
      setCodeInput(user.activationCode);
    }
    if (user.vendorStatus === 'approved') {
      setCodeUnlocked(true);
    }
  }, [user.activationCode, user.vendorStatus, codeInput]);

  // New Item form
  const [titleUz, setTitleUz] = useState('');
  const [category, setCategory] = useState<RentalCategory>('ski');
  const [price, setPrice] = useState('150000');
  const [sizes, setSizes] = useState<string[]>(['S', 'M', 'L', 'XL']);
  const [imageUrl, setImageUrl] = useState('');
  const [submittingItem, setSubmittingItem] = useState(false);

  const myItems = useMemo(
    () => items.filter((i) => i.vendorId === user.id),
    [items, user.id]
  );

  const myOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.vendorId === user.id ||
          o.items.some((it) => it.vendorId === user.id || it.isRental)
      ),
    [orders, user.id]
  );

  const pendingCashPayment = payments.find(
    (p) => p.vendorId === user.id && p.status === 'cash_pending'
  );

  // 1. BLOCKED SCREEN (Exclusive view)
  if (user.vendorStatus === 'blocked') {
    return (
      <div className="wrap py-12">
        <div className="mb-4">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/25 text-white"
          >
            ← Orqaga
          </button>
        </div>
        <div className="glass p-8 max-w-xl mx-auto text-center border-rose-400/50 bg-rose-950/50">
          <div className="text-5xl mb-4">⛔</div>
          <h2 className="text-rose-200">Hisobingiz bloklandi</h2>
          <p className="text-base text-white mt-3 font-semibold">
            Siz noqonuniy yoki foydasiz narsa prokat qilayotganingiz uchun bloklandingiz.
          </p>
          <p className="text-xs text-white/70 mt-3">
            Barcha prokat e’lonlaringiz qidiruvdan olib tashlandi. Admin blokdan ochgandan so‘ng yangi sotuvchi sifatida davom etishingiz mumkin.
          </p>
        </div>
      </div>
    );
  }

  // 2. PENDING OR APPROVED-BUT-UNPAID SCREEN (Code -> 1-Click Payment Window -> Unlock)
  if (user.vendorStatus === 'pending' || !user.subscriptionPaid) {
    const handleCheckCode = (e: FormEvent) => {
      e.preventDefault();
      if (user.vendorStatus === 'pending') {
        onToast('Arizangiz hali Admin tomonidan tasdiqlanmagan. Biroz kuting!');
        return;
      }
      if (onVerifyActivationCode(codeInput.trim())) {
        setCodeUnlocked(true);
        onToast('Kod tasdiqlandi! Endi $3.98 to‘lovni bittada amalga oshiring.');
      } else {
        onToast('Admin bergan maxsus kod noto‘g‘ri!');
      }
    };

    const handleSelectMethod = (method: PaymentMethod) => {
      setSelectedPay(method);
      if (method !== 'Cash') {
        setActivePayQr((prev) => prev || generateSafeQrToken('PAY'));
      }
    };

    const handleOneClickPay = async () => {
      setCheckingPay(true);
      try {
        const ref = activePayQr || generateSafeQrToken('PAY');
        setActivePayQr(ref);
        await onSubmitVendorPayment(selectedPay, ref);
        if (selectedPay === 'Cash') {
          onToast('Naqd to‘lov so‘rovi Adminga yuborildi! Admin tasdiqlashi bilan ochiladi.');
        } else {
          await onConfirmQrPayment(ref);
        }
      } catch (err) {
        onToast(
          err instanceof Error
            ? err.message
            : 'To‘lovni tasdiqlashda xatolik yuz berdi. Qayta urinib ko‘ring.'
        );
      } finally {
        setCheckingPay(false);
      }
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

    const qrValue =
      selectedPay === 'Click' && paymentSettings.clickServiceId
        ? `https://my.click.uz/services/pay?service_id=${encodeURIComponent(
            paymentSettings.clickServiceId
          )}&amount=51000&transaction_param=${encodeURIComponent(activePayQr)}`
        : selectedPay === 'Payme' && paymentSettings.paymeMerchantId
          ? `https://checkout.paycom.uz/${btoa(
              `m=${paymentSettings.paymeMerchantId};ac.order_id=${activePayQr};a=5100000`
            )}`
          : `CHIMGAN_VENDOR_SUB|${selectedPay}|CARD:${paymentSettings.cardNumber.replace(/\s+/g, '')}|$3.98|${activePayQr}`;

    return (
      <div className="wrap py-10">
        <div className="mb-4 max-w-2xl mx-auto">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/25 text-white"
          >
            ← Orqaga
          </button>
        </div>
        <div className="glass p-6 sm:p-8 max-w-2xl mx-auto flex flex-col gap-6 border-[#62d6f5]/40">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <span className="text-xs uppercase tracking-widest text-[#62d6f5] font-bold">
                {user.vendorStatus === 'pending'
                  ? '⏳ Ariza Adminga yuborildi'
                  : '✓ Admin tasdiqladi'}
              </span>
              <h2 className="mt-1">Sotuvchi Kabinetini Faollashtirish</h2>
            </div>
            <div className="px-4 py-2 rounded-2xl bg-gradient-to-r from-[#62d6f5]/30 to-violet-500/30 border border-white/30 text-right">
              <div className="text-xs text-white/80">1 oylik obuna</div>
              <div className="text-2xl font-extrabold text-white">$3.98</div>
            </div>
          </div>

          {user.vendorStatus === 'pending' && (
            <div className="p-4 rounded-2xl bg-white/10 border border-white/20 text-xs space-y-1.5">
              <div className="text-sm font-semibold text-white">
                Arizangiz Admin tekshiruvida. Admin ruxsat bergach darhol to‘lov oynasi ochiladi.
              </div>
              <div><b>Yo‘nalish:</b> {user.vendorCategory || 'Prokat'}</div>
              <div><b>Tavsif:</b> {user.vendorBio}</div>
              <div><b>Telefon:</b> {user.phone}</div>
            </div>
          )}

          {!codeUnlocked ? (
            <form onSubmit={handleCheckCode} className="flex flex-col gap-3">
              <label className="text-sm font-semibold text-white/90">
                Admin tomonidan taqdim etilgan kodni kiriting:
              </label>
              {user.vendorStatus === 'approved' && user.activationCode && (
                <div className="text-xs text-[#3ddc97]">
                  Admin tasdiqladi! Maxsus kodingiz: <b>{user.activationCode}</b>
                </div>
              )}
              <div className="flex gap-2 flex-wrap">
                <input
                  type="text"
                  required
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="VND-XXXXXX"
                  className="flex-1 bg-slate-900/60 border border-white/25 rounded-xl px-4 py-3 text-white font-bold tracking-wider uppercase"
                />
                <button type="submit" className="btn btn-pri">
                  Kodni tasdiqlash
                </button>
              </div>
            </form>
          ) : (
            <div className="flex flex-col gap-5">
              {user.activationCode && (
                <div className="p-3 rounded-xl bg-[#3ddc97]/15 border border-[#3ddc97]/40 text-xs flex items-center justify-between">
                  <span className="text-[#3ddc97] font-semibold">
                    ✓ Tasdiqlash kodi faol: <b>{user.activationCode}</b>
                  </span>
                  <span className="text-white/75">Bittada to‘lovga tayyor</span>
                </div>
              )}

              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900/70 to-indigo-950/60 border border-white/25">
                <div className="text-sm font-bold text-white mb-3">
                  1. To‘lov usulini tanlang ($3.98 / oy):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {[...PAY_METHODS, 'Cash' as PaymentMethod].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSelectMethod(m)}
                      className={`py-3 px-3 rounded-xl text-xs font-bold border transition-all ${
                        selectedPay === m
                          ? 'border-[#62d6f5] bg-[#62d6f5]/25 text-white'
                          : 'border-white/20 bg-white/5 text-white/80 hover:bg-white/15'
                      }`}
                    >
                      {m === 'Cash' ? '💵 Naqd pul' : m}
                    </button>
                  ))}
                </div>
              </div>

              {pendingCashPayment && selectedPay === 'Cash' && (
                <div className="p-4 rounded-2xl bg-amber-500/20 border border-amber-300/40 text-sm">
                  <b>💵 Naqd to‘lov kutilmoqda:</b> Admin kassada naqd pulni qabul qilib
                  <b> &quot;Allow&quot;</b> tugmasini bosishi bilan kabinetingiz ochiladi.
                </div>
              )}

              {selectedPay !== 'Cash' ? (
                <div className="p-5 rounded-2xl bg-white/10 border border-white/25 text-center flex flex-col items-center gap-3.5">
                  <div className="text-xs text-[#62d6f5] font-bold">
                    2. {selectedPay} orqali $3.98 to‘lash — QR kod yoki karta orqali:
                  </div>
                  <RealQrCode value={qrValue} size={172} />
                  <div className="w-full max-w-sm p-3 rounded-xl bg-slate-950/70 border border-white/15 text-left text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <b className="font-mono text-sm text-white">
                        {paymentSettings.cardNumber}
                      </b>
                      <button
                        type="button"
                        onClick={() => void handleCopyCard()}
                        className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold"
                      >
                        Nusxalash
                      </button>
                    </div>
                    <div className="text-white/70">
                      Qabul qiluvchi: <b>{paymentSettings.cardHolder}</b>
                    </div>
                    <div className="text-white/60 font-mono text-[11px]">
                      Ref: {activePayQr}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-pri w-full max-w-sm py-3.5"
                    disabled={checkingPay}
                    onClick={() => void handleOneClickPay()}
                  >
                    {checkingPay
                      ? 'To‘lov tekshirilmoqda...'
                      : '✓ $3.98 To‘lov qilish va Kabinetni ochish'}
                  </button>
                </div>
              ) : (
                <div className="p-5 rounded-2xl bg-amber-500/10 border border-amber-300/30 flex flex-col gap-3">
                  <p className="text-xs sm:text-sm text-white/85">
                    Naqd to‘lov tanlandi. So‘rov yuborilgandan so‘ng Admin kassada tasdiqlashi bilan Sotuvchi kabinetingiz ochiladi.
                  </p>
                  <button
                    type="button"
                    className="btn btn-pri w-full"
                    disabled={checkingPay}
                    onClick={() => void handleOneClickPay()}
                  >
                    {checkingPay
                      ? 'Yuborilmoqda...'
                      : '💵 Naqd to‘lov so‘rovini yuborish ($3.98)'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // 4. UNLOCKED VENDOR WORKSPACE
  const handleImageFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      onToast('Rasm hajmi 1.5 MB dan kichik bo‘lsin.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePublishItem = async (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = sanitizeText(titleUz, 80);
    const numPrice = Number(price);
    if (cleanTitle.length < 2 || !Number.isFinite(numPrice) || numPrice < 1000) {
      onToast('Nomi va narxni to‘g‘ri kiriting.');
      return;
    }
    if (!validateSafeImageUrl(imageUrl)) {
      onToast('Rasm havolasi xavfsiz emas.');
      return;
    }

    setSubmittingItem(true);
    try {
      await onAddRentalItem({
        title: { uz: cleanTitle, en: cleanTitle, ru: cleanTitle },
        category,
        price: numPrice,
        sizes,
        imageUrl:
          imageUrl.trim() ||
          'https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=600&q=75',
        isActive: true,
      });
      setTitleUz('');
      setImageUrl('');
      onToast('Mahsulot Prokat bozoriga qo‘shildi!');
    } finally {
      setSubmittingItem(false);
    }
  };

  const toggleSize = (sz: string) => {
    setSizes((prev) =>
      prev.includes(sz) ? prev.filter((s) => s !== sz) : [...prev, sz]
    );
  };

  return (
    <div className="wrap py-8 flex flex-col gap-8">
      {/* Header */}
      <div className="glass p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="mt-1 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/25 text-white shrink-0"
          >
            ← Orqaga
          </button>
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#3ddc97]">
              ● Faol Sotuvchi Kabineti ($3.98 / oy)
            </span>
            <h1 className="text-xl sm:text-3xl font-extrabold text-white mt-1">
              {user.fullName || user.email}
            </h1>
            <p className="text-xs text-white/75 mt-1">
              Jihozlar qo‘shing, mijozlar bronlari, to‘lov muddati va jonli geolokatsiyani kuzating.
            </p>
          </div>
        </div>
        <div className="flex gap-3 text-center">
          <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/20">
            <div className="text-xl font-extrabold">{myItems.length}</div>
            <div className="text-[11px] text-white/70">Jihozlar</div>
          </div>
          <div className="px-4 py-2 rounded-2xl bg-white/10 border border-white/20">
            <div className="text-xl font-extrabold text-[#62d6f5]">{myOrders.length}</div>
            <div className="text-[11px] text-white/70">Bronlar</div>
          </div>
        </div>
      </div>

      {/* Publish New Rental Item + Live Card Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handlePublishItem}
          className="glass p-6 lg:col-span-2 flex flex-col gap-4"
        >
          <h2 className="text-xl">Yangi prokat jihozi qo‘shish</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="field">
              <span>Jihoz nomi *</span>
              <input
                type="text"
                required
                value={titleUz}
                onChange={(e) => setTitleUz(e.target.value)}
                placeholder="Masalan: Salomon X-Max Chang‘i"
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2.5"
              />
            </label>
            <label className="field">
              <span>Kategoriya</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RentalCategory)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="field">
              <span>Narxi (UZS / kun) *</span>
              <input
                type="number"
                required
                min={1000}
                step={1000}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2.5"
              />
            </label>

            <div className="field">
              <span>Mavjud o‘lchamlar</span>
              <div className="sizes pt-1">
                {SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className={sizes.includes(s) ? 'on' : ''}
                    onClick={() => toggleSize(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="field">
              <span>Rasm yuklash (Fayldan)</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageFile}
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3 py-2 text-xs"
              />
            </label>
            <label className="field">
              <span>Yoki Rasm URL manzili</span>
              <input
                type="url"
                value={imageUrl.startsWith('data:') ? '' : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2.5"
              />
            </label>
          </div>

          <button type="submit" className="btn btn-pri w-fit" disabled={submittingItem}>
            {submittingItem ? 'Saqlanmoqda...' : '+ Saytga chiqarish'}
          </button>
        </form>

        {/* Live Preview Card */}
        <div className="glass p-6 flex flex-col gap-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[#62d6f5]">
            Mijozlarga qanday ko‘rinadi (Jonli ko‘rinish)
          </div>
          <div className="glass p-4 flex flex-col gap-2.5">
            <img
              src={
                imageUrl ||
                'https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=600&q=75'
              }
              alt="Preview"
              className="w-full h-36 object-cover rounded-xl border border-white/15"
            />
            <b className="text-white">{titleUz || 'Chang‘i to‘plami'}</b>
            <small className="text-[#62d6f5]">{user.fullName || 'Sizning do‘koningiz'}</small>
            <div className="price">{fmtUzs(Number(price) || 0)}</div>
            <div className="text-xs text-white/70">O‘lchamlar: {sizes.join(', ')}</div>
          </div>
        </div>
      </div>

      {/* My Published Items */}
      <div>
        <h2 className="text-xl mb-3">Mening jihozlarim ({myItems.length})</h2>
        <div className="cards-grid">
          {myItems.map((item) => (
            <div key={item.id} className="glass card">
              {item.imageUrl && (
                <img
                  src={item.imageUrl}
                  alt={item.title[lang]}
                  className="w-full h-32 object-cover rounded-xl"
                />
              )}
              <h3>{item.title[lang]}</h3>
              <div className="price">{fmtUzs(item.price)}</div>
              <small>O‘lchamlar: {item.sizes.join(', ')}</small>
              <button
                type="button"
                className="btn btn-ghost text-xs text-rose-300 border-rose-400/30 mt-auto"
                onClick={() => void onDeleteRentalItem(item.id)}
              >
                O‘chirish
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Bookings, Time-Remaining & Customer Live Geolocation */}
      <div>
        <h2 className="text-xl mb-3">
          Bronlar, To‘lovlar va Mijoz Geolokatsiyasi (Xavfsizlik)
        </h2>
        {myOrders.length === 0 ? (
          <div className="glass card">
            <small>Hozircha faol bronlar yo‘q.</small>
          </div>
        ) : (
          <div className="cards-grid">
            {myOrders.map((ord) => {
              const hasGeo =
                ord.customerLat !== undefined && ord.customerLng !== undefined;
              return (
                <div key={ord.id} className="glass card">
                  <div className="row">
                    <b>{ord.id}</b>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white/15">
                      {ord.status}
                    </span>
                  </div>
                  <small>{ord.dateLabel}</small>
                  {ord.customerName && (
                    <small className="text-white">
                      Mijoz: {ord.customerName} ({ord.customerPhone || '—'})
                    </small>
                  )}
                  <div className="price font-mono text-[#62d6f5]">{fmtUzs(ord.total)}</div>
                  <div className="text-[11px] font-mono text-[#3ddc97]">
                    Sizning ulushingiz (93%):{' '}
                    <b>
                      {fmtUzs(
                        ord.partnerNetUzs ?? calculateOrderSplit(ord.total).partnerNetUzs
                      )}
                    </b>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-900/60 border border-white/15 text-xs">
                    {hasGeo ? (
                      <div className="flex flex-col gap-1">
                        <span className="text-[#3ddc97] font-semibold">
                          📍 GPS faol: {ord.customerLat?.toFixed(4)},{' '}
                          {ord.customerLng?.toFixed(4)}
                        </span>
                        <a
                          href={`https://maps.google.com/?q=${ord.customerLat},${ord.customerLng}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[#62d6f5] underline"
                        >
                          Xaritada kuzatish ↗
                        </a>
                      </div>
                    ) : (
                      <span className="text-amber-200">
                        📍 Geolokatsiya kutilmoqda (mijoz QR ochganda yangilanadi)
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
