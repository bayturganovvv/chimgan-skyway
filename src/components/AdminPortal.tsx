import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { fmtUzs } from '../data/chimganData';
import {
  triggerHapticVerdict,
  type TurnstileVerdict,
} from '../lib/turnstile';
import {
  generateActivationCode,
  sanitizeText,
  validateSafeImageUrl,
} from '../lib/validation';
import { AdminAnalytics } from './AdminAnalytics';
import { LandingSection } from './LandingSection';
import { RentalMarketplace } from './RentalMarketplace';
import { RestaurantSection } from './RestaurantSection';
import { TicketsSection } from './TicketsSection';
import type {
  Lang,
  LiveWeather,
  OrderStatus,
  PassData,
  PaymentSettings,
  TicketItem,
  UserProfile,
  VendorPaymentRecord,
  VendorRentalItem,
} from '../types';

interface AdminPortalProps {
  lang: Lang;
  orders: PassData[];
  users: UserProfile[];
  tickets: TicketItem[];
  rentalItems: VendorRentalItem[];
  weather: LiveWeather;
  ticketsPageBg: string;
  officialOpeningDate: string | null;
  slotCapacity: number;
  paymentSettings: PaymentSettings;
  vendorPayments: VendorPaymentRecord[];
  onBack: () => void;
  onRefresh: () => void;
  onVerifyTicket: (qrTokenRaw: string) => Promise<TurnstileVerdict>;
  onUpdateOrderStatus: (qrToken: string, status: OrderStatus) => Promise<void>;
  onAddTicketType: (ticket: Omit<TicketItem, 'id'>) => Promise<void>;
  onUpdateTicketPrice: (id: string, price: number) => Promise<void>;
  onUpdateTicketIcon: (id: string, iconImage: string) => Promise<void>;
  onUpdateTicketBg: (id: string, bgImage: string) => Promise<void>;
  onUpdateTicketsPageBg: (bgImage: string) => void;
  onUpdateOpeningSettings: (openingDate: string | null, capacity: number) => void;
  onUpdatePaymentSettings: (settings: PaymentSettings) => void;
  onDeleteTicketType: (id: string) => Promise<void>;
  onApproveVendor: (vendorId: string, code: string) => Promise<void>;
  onBlockVendor: (vendorId: string) => Promise<void>;
  onUnblockVendorReset: (vendorId: string) => Promise<void>;
  onAllowCashPayment: (paymentId: string, vendorId: string) => Promise<void>;
  onToast: (msg: string) => void;
}

type AdminTab =
  | 'analytics'
  | 'scanner'
  | 'tickets'
  | 'payments'
  | 'vendors'
  | 'users'
  | 'preview';

export function AdminPortal({
  lang,
  orders,
  users,
  tickets,
  rentalItems,
  weather,
  ticketsPageBg,
  officialOpeningDate,
  slotCapacity,
  paymentSettings,
  vendorPayments,
  onBack,
  onRefresh,
  onVerifyTicket,
  onUpdateOrderStatus,
  onAddTicketType,
  onUpdateTicketPrice,
  onUpdateTicketIcon,
  onUpdateTicketBg,
  onUpdateTicketsPageBg,
  onUpdateOpeningSettings,
  onUpdatePaymentSettings,
  onDeleteTicketType,
  onApproveVendor,
  onBlockVendor,
  onUnblockVendorReset,
  onAllowCashPayment,
  onToast,
}: AdminPortalProps) {
  const [tab, setTab] = useState<AdminTab>('analytics');
  const [previewSection, setPreviewSection] = useState<
    'overview' | 'tickets' | 'rental' | 'restaurant'
  >('tickets');

  // QR Scanner state
  const [scanInput, setScanInput] = useState('');
  const [scannedOrder, setScannedOrder] = useState<PassData | null>(null);
  const [scanVerdict, setScanVerdict] = useState<TurnstileVerdict | null>(null);
  const [scanningBusy, setScanningBusy] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pollRef = useRef<number | null>(null);

  // Add Ticket Tier & Launch Schedule state
  const [tName, setTName] = useState('');
  const [tDesc, setTDesc] = useState('');
  const [tIconImage, setTIconImage] = useState('');
  const [tPrice, setTPrice] = useState('0');
  const [tBgImage, setTBgImage] = useState('');
  const [pageBgInput, setPageBgInput] = useState(ticketsPageBg);
  const [openingInput, setOpeningInput] = useState(officialOpeningDate ?? '');
  const [capacityInput, setCapacityInput] = useState(String(slotCapacity));

  // Payment & Linked Card settings state
  const [cardNumber, setCardNumber] = useState(paymentSettings.cardNumber);
  const [cardHolder, setCardHolder] = useState(paymentSettings.cardHolder);
  const [clickServiceId, setClickServiceId] = useState(paymentSettings.clickServiceId);
  const [paymeMerchantId, setPaymeMerchantId] = useState(paymentSettings.paymeMerchantId);

  const readCompressedImage = (
    file: File,
    maxWidth: number,
    onDone: (dataUrl: string) => void
  ) => {
    if (file.size > 4_000_000) {
      onToast('Rasm hajmi 4 MB dan kichik bo‘lsin.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onDone(canvas.toDataURL('image/jpeg', 0.82));
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const vendors = useMemo(
    () => users.filter((u) => u.role === 'vendor'),
    [users]
  );

  const handleStopCamera = () => {
    if (pollRef.current !== null) {
      window.clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (videoRef.current?.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((tr) => tr.stop());
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
      }
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const handleLookupQr = async (tokenRaw: string) => {
    if (scanningBusy) return;
    setScanningBusy(true);
    try {
      const verdict = await onVerifyTicket(tokenRaw);
      triggerHapticVerdict(verdict.verdict);
      setScanVerdict(verdict);
      if (verdict.order) {
        setScannedOrder(verdict.order);
      } else {
        const clean = tokenRaw.trim().toUpperCase();
        setScannedOrder(orders.find((o) => o.id.toUpperCase() === clean) ?? null);
      }
    } finally {
      setScanningBusy(false);
    }
  };

  const handleStartCameraScan = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      onToast('Kamera bu qurilmada mavjud emas. Kodni qo‘lda kiriting.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Fast 250ms BarcodeDetector scan for <0.5s cashier verification
      const WinWithBarcode = window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
        };
      };
      if (WinWithBarcode.BarcodeDetector && videoRef.current) {
        const detector = new WinWithBarcode.BarcodeDetector({ formats: ['qr_code'] });
        pollRef.current = window.setInterval(async () => {
          if (!videoRef.current) {
            handleStopCamera();
            return;
          }
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              const raw = codes[0].rawValue;
              setScanInput(raw);
              handleStopCamera();
              await handleLookupQr(raw);
            }
          } catch {
            // ignore frame error
          }
        }, 250);
      }
    } catch {
      onToast('Kamera ruxsati berilmadi.');
    }
  };

  const handleCreateTicketType = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizeText(tName, 60);
    const cleanDesc = sanitizeText(tDesc, 120);
    const numPrice = Number(tPrice || 0);
    if (cleanName.length < 2 || !Number.isFinite(numPrice) || (numPrice !== 0 && numPrice < 1000)) {
      onToast('Chipta nomi va narxini kiriting (0 = Tez orada, yoki >= 1000 UZS).');
      return;
    }
    const slug = `${cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')}-${Date.now().toString(36).slice(-4)}`;

    if (!validateSafeImageUrl(tBgImage) || !validateSafeImageUrl(tIconImage)) {
      onToast('Rasm havolasi xavfsiz emas.');
      return;
    }

    await onAddTicketType({
      slug,
      ico: '🎫',
      iconImage: tIconImage.trim() || undefined,
      name: { uz: cleanName, en: cleanName, ru: cleanName },
      desc: { uz: cleanDesc, en: cleanDesc, ru: cleanDesc },
      price: numPrice,
      bgImage: tBgImage.trim() || undefined,
      isActive: true,
    });
    setTName('');
    setTDesc('');
    setTIconImage('');
    setTBgImage('');
    onToast('Yangi chipta turi qo‘shildi!');
  };

  const navItems: {
    id: AdminTab;
    ico: string;
    label: string;
    shortLabel: string;
    badge?: number;
  }[] = [
    { id: 'analytics', ico: '📊', label: 'Analitika (93% / 7%)', shortLabel: 'Analitika' },
    { id: 'scanner', ico: '📷', label: 'Kassir QR Skaner', shortLabel: 'QR' },
    { id: 'tickets', ico: '🎫', label: 'Chiptalar & Slot', shortLabel: 'Chipta', badge: tickets.length },
    { id: 'payments', ico: '💳', label: 'To‘lov & Karta', shortLabel: 'To‘lov' },
    { id: 'vendors', ico: '🏪', label: 'Sotuvchilar', shortLabel: 'Sotuvchi', badge: vendors.length },
    { id: 'users', ico: '👥', label: 'Foydalanuvchilar', shortLabel: 'Userlar', badge: users.length },
    { id: 'preview', ico: '👁', label: 'User Ko‘rinishi', shortLabel: 'Preview' },
  ];

  return (
    <div className="wrap pt-6 pb-28 lg:pb-10 flex flex-col gap-6">
      <div className="rounded-[22px] border border-white/15 bg-slate-950/90 p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/25 text-white shrink-0"
          >
            ← Orqaga
          </button>
          <div>
            <span className="text-[11px] font-mono font-bold uppercase tracking-widest text-[#3ddc97]">
              Admin Boshqaruv Markazi · #070B14
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
              Chimgan Skyway Admin
            </h1>
          </div>
        </div>
        <button type="button" className="btn btn-ghost text-xs" onClick={onRefresh}>
          ↻ Ma’lumotlarni yangilash
        </button>
      </div>

      {/* Desktop Left Sidebar + Main Workspace */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          aria-label="Admin sidebar"
          className="hidden lg:flex lg:flex-col gap-1.5 w-64 shrink-0 sticky top-20 rounded-[22px] border border-white/15 bg-slate-950/90 p-3"
        >
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full px-3.5 py-2.5 rounded-2xl text-xs font-semibold flex items-center justify-between gap-2 transition-all text-left ${
                  active
                    ? 'bg-[#62d6f5] text-slate-950 font-bold shadow'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span>{item.ico}</span>
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                      active
                        ? 'bg-slate-950/20 text-slate-950'
                        : 'bg-white/10 text-white/75'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="flex-1 min-w-0 w-full flex flex-col gap-6">
          {/* 1. ANALYTICS TAB */}
          {tab === 'analytics' && (
            <AdminAnalytics lang={lang} orders={orders} users={users} />
          )}

          {/* 2. QR SCANNER TAB (0.5s Turnstile + Fullscreen Green/Red Verdict) */}
          {tab === 'scanner' && (
            <div className="rounded-[22px] border border-white/20 bg-slate-950/85 p-5 sm:p-6 max-w-2xl flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-lg font-extrabold text-white">
                    Kassa va Turniket QR Skaneri (0.5s)
                  </h3>
                  <p className="text-xs text-white/70 mt-0.5">
                    Atomik <code className="font-mono text-[#62d6f5]">verifyAndConsumeTicket</code> — birinchi paid skanerda yashil (TASDIQLANDI), qayta yoki to‘lanmaganda qizil (XATO).
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-[#62d6f5]/15 text-[#62d6f5] border border-[#62d6f5]/35">
                  СКУД API TAYYOR
                </span>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleLookupQr(scanInput);
                }}
                className="flex gap-2 flex-wrap"
              >
                <input
                  type="text"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  placeholder="CHS-XXXXXX"
                  className="flex-1 min-w-[180px] min-h-[48px] bg-slate-900/75 border border-white/25 rounded-xl px-4 font-mono text-base uppercase text-white"
                />
                <button
                  type="submit"
                  disabled={scanningBusy}
                  className="btn btn-pri min-h-[48px]"
                >
                  {scanningBusy ? '...' : 'Tekshirish (O‘tkazish)'}
                </button>
                {!cameraActive ? (
                  <button
                    type="button"
                    className="btn btn-ghost min-h-[48px]"
                    onClick={() => void handleStartCameraScan()}
                  >
                    📷 Kamera skaner
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost min-h-[48px] text-rose-300"
                    onClick={handleStopCamera}
                  >
                    Kamerani yopish
                  </button>
                )}
              </form>

              {cameraActive && (
                <video
                  ref={videoRef}
                  className="w-full max-h-64 rounded-2xl border border-[#62d6f5]/45 object-cover"
                  playsInline
                  muted
                />
              )}

              {orders.length > 0 && (
                <div className="pt-2 border-t border-white/10">
                  <div className="text-[11px] font-mono text-white/60 mb-2">
                    Oxirgi chiptalar (tezkor tanlash):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {orders.slice(0, 6).map((ord) => (
                      <button
                        key={ord.id}
                        type="button"
                        onClick={() => {
                          setScanInput(ord.id);
                          void handleLookupQr(ord.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors ${
                          ord.status === 'paid'
                            ? 'bg-[#3ddc97]/15 border-[#3ddc97]/40 text-[#3ddc97]'
                            : ord.status === 'used'
                              ? 'bg-white/5 border-white/20 text-white/60'
                              : 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                        }`}
                      >
                        {ord.id} ({ord.status})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {scannedOrder && (
                <div className="p-4 rounded-2xl bg-slate-900/75 border border-white/20 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <b className="text-lg font-mono tracking-wider text-white">
                      {scannedOrder.id}
                    </b>
                    <span className="px-3 py-1 rounded-full text-xs font-mono font-bold uppercase bg-white/15">
                      {scannedOrder.status}
                    </span>
                  </div>
                  <small className="font-mono text-white/75">{scannedOrder.dateLabel}</small>
                  <ul className="text-sm space-y-1 my-1">
                    {scannedOrder.items.map((it) => (
                      <li key={it.key}>
                        {it.qty}× {it.name[lang]}
                      </li>
                    ))}
                  </ul>
                  <b className="font-mono text-[#62d6f5]">{fmtUzs(scannedOrder.total)}</b>

                  {scannedOrder.status === 'pending' && (
                    <div className="flex gap-2 mt-2 flex-wrap">
                      <button
                        type="button"
                        className="btn btn-pri text-xs"
                        onClick={() => void onUpdateOrderStatus(scannedOrder.id, 'paid')}
                      >
                        💵 Kassada naqd to‘lovni tasdiqlash (PAID)
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

      {/* 2B. PAYMENT & LINKED CARD SETTINGS TAB */}
      {tab === 'payments' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onUpdatePaymentSettings({
              cardNumber: sanitizeText(cardNumber, 32),
              cardHolder: sanitizeText(cardHolder, 60),
              clickServiceId: sanitizeText(clickServiceId, 40),
              paymeMerchantId: sanitizeText(paymeMerchantId, 40),
            });
            onToast('Karta va to‘lov sozlamalari saqlandi!');
          }}
          className="glass p-6 max-w-2xl flex flex-col gap-4"
        >
          <h3>💳 QR To‘lovga Karta va Merchant ulash</h3>
          <p className="text-xs text-white/75">
            Foydalanuvchilar Click, Payme, Uzcard/Humo yoki Visa/Mastercard orqali to‘laganda QR kod va to‘lov oynasida shu karta va merchant ma’lumotlari chiqadi.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="field">
              <span>Ulangan Karta raqami (Uzcard / Humo / Visa) *</span>
              <input
                type="text"
                required
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                placeholder="8600 0000 0000 0000"
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2.5 font-mono"
              />
            </label>
            <label className="field">
              <span>Karta egasi (Ism Familiya) *</span>
              <input
                type="text"
                required
                value={cardHolder}
                onChange={(e) => setCardHolder(e.target.value)}
                placeholder="CHIMGAN SKYWAY MCHJ"
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2.5"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="field">
              <span>Click Service ID (ixtiyoriy)</span>
              <input
                type="text"
                value={clickServiceId}
                onChange={(e) => setClickServiceId(e.target.value)}
                placeholder="Masalan: 34512"
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2.5 font-mono"
              />
            </label>
            <label className="field">
              <span>Payme Merchant ID (ixtiyoriy)</span>
              <input
                type="text"
                value={paymeMerchantId}
                onChange={(e) => setPaymeMerchantId(e.target.value)}
                placeholder="Masalan: 65a1b2c3d4e5f6..."
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2.5 font-mono"
              />
            </label>
          </div>

          <button type="submit" className="btn btn-pri w-fit">
            Sozlamalarni saqlash
          </button>
        </form>
      )}

      {/* 3. TICKET TYPES & BACKGROUND MANAGEMENT TAB */}
      {tab === 'tickets' && (
        <div className="flex flex-col gap-6">
          {/* Official Opening Date & C1 Slot Capacity Control */}
          <div className="glass p-6 flex flex-col gap-3">
            <h3>🗓 Rasmiy ochilish sanasi va Kanat slot sig‘imi</h3>
            <p className="text-xs text-white/75">
              Ochilish sanasi bo‘sh qolsa saytda <b>&quot;Tez orada / Ochilishdan xabar olish&quot;</b> ko‘rsatiladi. Soatlik slot sig‘imi Gondola C1 (2,009.2 kishi/soat) ga asoslangan.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <label className="field">
                <span>Rasmiy ochilish sanasi (ixtiyoriy)</span>
                <input
                  type="date"
                  value={openingInput}
                  onChange={(e) => setOpeningInput(e.target.value)}
                />
              </label>
              <label className="field">
                <span>1 soatlik o‘rin sig‘imi (kishi/soat)</span>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={capacityInput}
                  onChange={(e) => setCapacityInput(e.target.value)}
                  className="bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2.5 font-mono text-white"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-pri text-xs flex-1"
                  onClick={() => {
                    const cap = Math.max(1, Number(capacityInput) || 2009);
                    onUpdateOpeningSettings(openingInput.trim() || null, cap);
                    onToast('Ochilish sanasi va sig‘im saqlandi!');
                  }}
                >
                  Saqlash
                </button>
                {openingInput && (
                  <button
                    type="button"
                    className="btn btn-ghost text-xs"
                    onClick={() => {
                      setOpeningInput('');
                      onUpdateOpeningSettings(null, Math.max(1, Number(capacityInput) || 2009));
                      onToast('Sana tozalandi ("Tez orada" rejimi).');
                    }}
                  >
                    Tez orada
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Tickets Page Overall Background */}
          <div className="glass p-6 flex flex-col gap-3">
            <h3>🖼 Chiptalar sahifasi (Tickets Page) umumiy foni</h3>
            <p className="text-xs text-white/75">
              Chipta sotib olish bo‘limining orqa foniga istalgan rasmni yuklang yoki havola bering.
            </p>
            <div className="flex flex-wrap gap-3 items-center">
              <label className="btn btn-ghost text-xs cursor-pointer" style={{ padding: '9px 16px' }}>
                📷 Rasm yuklash
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      readCompressedImage(f, 1280, (url) => {
                        setPageBgInput(url);
                        onUpdateTicketsPageBg(url);
                        onToast('Chiptalar sahifasi foni yangilandi!');
                      });
                    }
                  }}
                />
              </label>
              <input
                type="url"
                value={pageBgInput.startsWith('data:') ? '' : pageBgInput}
                onChange={(e) => setPageBgInput(e.target.value)}
                placeholder="https://... (fon rasmi havolasi)"
                className="flex-1 min-w-[200px] bg-slate-900/60 border border-white/25 rounded-xl px-3.5 py-2 text-xs text-white"
              />
              <button
                type="button"
                className="btn btn-pri text-xs"
                style={{ padding: '9px 18px' }}
                onClick={() => {
                  if (!validateSafeImageUrl(pageBgInput)) {
                    onToast('Havola xavfsiz emas.');
                    return;
                  }
                  onUpdateTicketsPageBg(pageBgInput.trim());
                  onToast('Chiptalar sahifasi foni saqlandi!');
                }}
              >
                Saqlash
              </button>
              {ticketsPageBg && (
                <button
                  type="button"
                  className="btn btn-ghost text-xs text-rose-300"
                  style={{ padding: '9px 14px' }}
                  onClick={() => {
                    setPageBgInput('');
                    onUpdateTicketsPageBg('');
                    onToast('Umumiy fon tozalandi.');
                  }}
                >
                  Tozalash
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleCreateTicketType} className="glass p-6 flex flex-col gap-4">
            <h3>Yangi chipta turi qo‘shish (masalan: Oilaviy byudjet)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="Nomi (Oilaviy byudjet)"
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3 py-2.5"
              />
              <input
                type="text"
                value={tDesc}
                onChange={(e) => setTDesc(e.target.value)}
                placeholder="Tavsifi"
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3 py-2.5"
              />
              <input
                type="number"
                min={0}
                value={tPrice}
                onChange={(e) => setTPrice(e.target.value)}
                placeholder="Narxi (0 = Tez orada)"
                className="bg-slate-900/60 border border-white/25 rounded-xl px-3 py-2.5 font-mono"
              />
              <label className="btn btn-ghost text-xs cursor-pointer flex items-center justify-center gap-2" style={{ padding: '8px 12px' }}>
                {tIconImage ? (
                  <img
                    src={tIconImage}
                    alt="Icon"
                    className="w-6 h-6 rounded-md object-cover"
                  />
                ) : (
                  '📷'
                )}
                <span>{tIconImage ? 'Chipta rasmi ✓' : 'Chipta rasmi (stiker o‘rniga)'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const f = e.target.files?.[0];
                    if (f) readCompressedImage(f, 256, setTIconImage);
                  }}
                />
              </label>
              <label className="btn btn-ghost text-xs cursor-pointer" style={{ padding: '10px 12px' }}>
                🖼 {tBgImage ? 'Rasm tanlandi ✓' : 'Karta foni'}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const f = e.target.files?.[0];
                    if (f) readCompressedImage(f, 720, setTBgImage);
                  }}
                />
              </label>
            </div>
            <input
              type="url"
              value={tBgImage.startsWith('data:') ? '' : tBgImage}
              onChange={(e) => setTBgImage(e.target.value)}
              placeholder="Yoki karta fon rasmi URL (ixtiyoriy: https://...)"
              className="bg-slate-900/60 border border-white/25 rounded-xl px-3 py-2 text-xs text-white"
            />
            <button type="submit" className="btn btn-pri w-fit">
              + Chipta turi qo‘shish
            </button>
          </form>

          <div className="cards-grid">
            {tickets.map((tk) => (
              <div
                key={tk.id}
                className="glass card overflow-hidden"
                style={
                  tk.bgImage
                    ? {
                        backgroundImage: `linear-gradient(180deg, rgba(10,15,28,0.35), rgba(10,15,28,0.85)), url(${tk.bgImage})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                      }
                    : undefined
                }
              >
                <div className="ico overflow-hidden p-0">
                  {tk.iconImage ? (
                    <img
                      src={tk.iconImage}
                      alt={tk.name[lang]}
                      className="w-full h-full object-cover rounded-[14px]"
                    />
                  ) : (
                    tk.ico
                  )}
                </div>
                <h3>{tk.name[lang]}</h3>
                <small>{tk.desc[lang]}</small>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    defaultValue={tk.price}
                    onBlur={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val) && val >= 0 && val !== tk.price) {
                        void onUpdateTicketPrice(tk.id, val);
                        onToast('Chipta narxi yangilandi!');
                      }
                    }}
                    className="w-36 bg-slate-900/70 border border-white/25 rounded-xl px-3 py-1.5 font-mono text-sm text-[#62d6f5]"
                  />
                  <span className="text-xs text-white/70 font-mono">
                    {tk.price > 0 ? 'UZS' : 'Tez orada'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2 mt-auto pt-2">
                  <label className="btn btn-ghost text-xs cursor-pointer flex-1" style={{ padding: '8px 10px' }}>
                    📷 Ikonka rasmi
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          readCompressedImage(f, 256, (url) => {
                            void onUpdateTicketIcon(tk.id, url);
                            onToast('Chipta ikonkasi rasmi yangilandi!');
                          });
                        }
                      }}
                    />
                  </label>
                  <label className="btn btn-ghost text-xs cursor-pointer flex-1" style={{ padding: '8px 10px' }}>
                    🖼 Fon qo‘shish
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e: ChangeEvent<HTMLInputElement>) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          readCompressedImage(f, 720, (url) => {
                            void onUpdateTicketBg(tk.id, url);
                            onToast('Chipta karta foni yangilandi!');
                          });
                        }
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost text-xs text-rose-300"
                    style={{ padding: '8px 12px' }}
                    onClick={() => void onDeleteTicketType(tk.id)}
                  >
                    O‘chirish
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. VENDORS MANAGEMENT TAB */}
      {tab === 'vendors' && (
        <div className="flex flex-col gap-5">
          {vendorPayments.filter((p) => p.status === 'cash_pending').length > 0 && (
            <div className="glass p-5 border-amber-300/40">
              <h3 className="text-amber-200 mb-3">
                💵 Naqd to‘lov tasdiqlash so‘rovlari ($3.98 / oy)
              </h3>
              <div className="flex flex-col gap-2">
                {vendorPayments
                  .filter((p) => p.status === 'cash_pending')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-white/10"
                    >
                      <div className="text-sm">
                        <b>{p.vendorEmail || p.vendorId}</b> — $3.98 (Naqd)
                      </div>
                      <button
                        type="button"
                        className="btn btn-pri text-xs"
                        onClick={() => void onAllowCashPayment(p.id, p.vendorId)}
                      >
                        ✓ Naqd to‘ladi (Allow)
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <div className="cards-grid">
            {vendors.map((v) => (
              <div key={v.id} className="glass card">
                <div className="row">
                  <h3>{v.fullName || v.email}</h3>
                  <span className="text-xs uppercase px-2.5 py-0.5 rounded-full bg-white/15">
                    {v.vendorStatus}
                  </span>
                </div>
                <small>{v.email}</small>
                <small className="text-[#62d6f5]">
                  Bo‘lim: {v.vendorCategory || '—'}
                </small>
                <p className="text-xs text-white/85">{v.vendorBio || 'Tavsif yo‘q'}</p>

                {v.phone && (
                  <a
                    href={`tel:${v.phone}`}
                    className="btn btn-ghost text-xs py-2 w-full"
                  >
                    📞 Qo‘ng‘iroq qilish: {v.phone}
                  </a>
                )}

                {v.activationCode && (
                  <div className="text-xs text-[#3ddc97]">
                    Maxsus kod: <b>{v.activationCode}</b> ·{' '}
                    {v.subscriptionPaid ? 'To‘langan ✓' : 'To‘lov kutilmoqda'}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 mt-auto pt-2">
                  {v.vendorStatus === 'pending' && (
                    <button
                      type="button"
                      className="btn btn-pri text-xs flex-1"
                      onClick={() =>
                        void onApproveVendor(v.id, generateActivationCode())
                      }
                    >
                      ✓ Ruxsat va Kod berish
                    </button>
                  )}

                  {v.vendorStatus !== 'blocked' ? (
                    <button
                      type="button"
                      className="btn btn-ghost text-xs text-rose-300 border-rose-400/40 flex-1"
                      onClick={() => void onBlockVendor(v.id)}
                    >
                      ⛔ Bloklash
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-pri text-xs flex-1"
                      onClick={() => void onUnblockVendorReset(v.id)}
                    >
                      🔓 Blokdan ochish (Yangi sotuvchidek)
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. USERS DIRECTORY TAB */}
      {tab === 'users' && (
        <div className="glass p-5 overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse min-w-[640px]">
            <thead>
              <tr className="border-b border-white/20 text-white/70 text-xs">
                <th className="py-2.5 px-3">Ism</th>
                <th className="py-2.5 px-3">Email</th>
                <th className="py-2.5 px-3">Telefon</th>
                <th className="py-2.5 px-3">Tug‘ilgan sana</th>
                <th className="py-2.5 px-3">Rol</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-white/10">
                  <td className="py-2.5 px-3 font-semibold">{u.fullName || '—'}</td>
                  <td className="py-2.5 px-3">{u.email}</td>
                  <td className="py-2.5 px-3">{u.phone || '—'}</td>
                  <td className="py-2.5 px-3">{u.birthDate || '—'}</td>
                  <td className="py-2.5 px-3 uppercase text-xs text-[#62d6f5]">
                    {u.role}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. USER-VIEW RECTANGLE BOX (All user sections neatly inside one rectangular frame) */}
      {tab === 'preview' && (
        <div className="rounded-3xl border border-white/25 bg-slate-950/85 overflow-hidden shadow-2xl">
          <div className="px-4 sm:px-6 py-3.5 border-b border-white/15 bg-slate-900/90 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-bold text-white/85">
              👁 Sayt bo‘limlari (User ko‘zi bilan ko‘rish)
            </div>
            <div className="flex gap-1.5 overflow-x-auto">
              {(
                [
                  { id: 'overview', label: 'Bosh sahifa' },
                  { id: 'tickets', label: 'Chipta' },
                  { id: 'rental', label: 'Prokat' },
                  { id: 'restaurant', label: 'Restoran' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPreviewSection(item.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                    previewSection === item.id
                      ? 'bg-[#62d6f5] text-slate-950'
                      : 'bg-white/10 text-white/80 hover:bg-white/20'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="p-2 sm:p-4 max-h-[75vh] overflow-y-auto">
            {previewSection === 'overview' && (
              <LandingSection
                lang={lang}
                weather={weather}
                tickets={tickets}
                onNavigate={(sec) => {
                  if (
                    sec === 'overview' ||
                    sec === 'tickets' ||
                    sec === 'rental' ||
                    sec === 'restaurant'
                  ) {
                    setPreviewSection(sec);
                  }
                }}
              />
            )}
            {previewSection === 'tickets' && (
              <TicketsSection
                lang={lang}
                tickets={tickets}
                orders={orders}
                officialOpeningDate={officialOpeningDate}
                slotCapacity={slotCapacity}
                pageBgUrl={ticketsPageBg}
                isAdminPreview
                onAddItem={() => {}}
              />
            )}
            {previewSection === 'rental' && (
              <RentalMarketplace
                lang={lang}
                items={rentalItems}
                isAdminPreview
                onAddItem={() => {}}
              />
            )}
            {previewSection === 'restaurant' && <RestaurantSection lang={lang} />}
          </div>
        </div>
      )}
        </div>
      </div>

      {/* Mobile Fixed Bottom Tab-Bar */}
      <nav
        aria-label="Admin mobile navigation"
        className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-[#070b14]/95 border-t border-white/20 px-1 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-around gap-0.5"
      >
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 py-1.5 px-1 rounded-xl flex flex-col items-center gap-0.5 transition-colors ${
                active ? 'bg-[#62d6f5]/20 text-[#62d6f5]' : 'text-white/70'
              }`}
            >
              <span className="text-base leading-none">{item.ico}</span>
              <span className="text-[10px] font-semibold truncate max-w-full">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Full-Screen Cashier / Turnstile Verdict Overlay (Green = GRANTED, Red = DENIED) */}
      {scanVerdict && (
        <div
          role="alertdialog"
          aria-modal="true"
          className={`fixed inset-0 z-[80] flex flex-col items-center justify-center p-6 text-center ${
            scanVerdict.verdict === 'GRANTED'
              ? 'bg-emerald-700/95'
              : 'bg-rose-700/95'
          }`}
        >
          <div className="w-full max-w-md rounded-[28px] bg-slate-950/70 border border-white/30 p-7 sm:p-8 shadow-2xl flex flex-col items-center gap-3.5">
            <div
              className={`w-20 h-20 rounded-full grid place-items-center text-4xl font-extrabold border-2 ${
                scanVerdict.verdict === 'GRANTED'
                  ? 'bg-emerald-500/25 border-emerald-300 text-emerald-200'
                  : 'bg-rose-500/25 border-rose-300 text-rose-200'
              }`}
            >
              {scanVerdict.verdict === 'GRANTED' ? '✓' : '✕'}
            </div>

            <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              {scanVerdict.title}
            </div>
            <p className="text-sm text-white/90">{scanVerdict.subtitle}</p>

            <div className="w-full rounded-2xl bg-slate-950/60 border border-white/20 p-4 text-xs font-mono space-y-1">
              <div className="text-base font-extrabold text-[#62d6f5] tracking-widest">
                {scanVerdict.qrToken}
              </div>
              <div className="text-white/70">
                Vaqt: {scanVerdict.scannedAt} · Kod: {scanVerdict.reason}
              </div>
              {scanVerdict.order && (
                <>
                  <div className="text-white/85 pt-1">
                    {scanVerdict.order.dateLabel}
                  </div>
                  <div className="text-[#3ddc97] font-bold">
                    {fmtUzs(scanVerdict.order.total)}
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5 w-full pt-2">
              {scanVerdict.reason === 'NOT_PAID' && scanVerdict.order && (
                <button
                  type="button"
                  onClick={async () => {
                    await onUpdateOrderStatus(scanVerdict.order!.id, 'paid');
                    setScanVerdict(null);
                  }}
                  className="btn btn-pri flex-1 text-xs"
                >
                  💵 Naqd to‘lovni tasdiqlash (PAID)
                </button>
              )}
              <button
                type="button"
                onClick={() => setScanVerdict(null)}
                className="btn btn-ghost flex-1 text-xs bg-white/15 text-white border-white/40"
              >
                Keyingi QR skanerlash →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
