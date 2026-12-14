import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { I18N, fmtUzs } from '../data/chimganData';
import {
  C1_HOURLY_SLOT_CAPACITY,
  CHIMGAN_TIME_SLOTS,
  computeSlotAvailability,
} from '../lib/projectData';
import { runSmartTicketSearch } from '../lib/smartSearch';
import { sanitizeText, validateDateString, validateEmail } from '../lib/validation';
import type { CartItem, Lang, PassData, TicketItem } from '../types';

interface TicketsSectionProps {
  lang: Lang;
  tickets: TicketItem[];
  orders?: PassData[];
  cart?: CartItem[];
  cartCount?: number;
  cartTotal?: number;
  officialOpeningDate?: string | null;
  slotCapacity?: number;
  pageBgUrl?: string;
  isAdminPreview?: boolean;
  onAddItem: (item: CartItem) => void;
  onOpenCart?: () => void;
}

const WEEK_SHORT: Record<Lang, string[]> = {
  uz: ['YA', 'DU', 'SE', 'CH', 'PA', 'JU', 'SH'],
  en: ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'],
  ru: ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'],
};

const TICKETS_UI = {
  uz: {
    searchPh: 'Chipta qidirish (Standart, VIP, Oilaviy byudjet...)',
    autoFix: 'Avto-tuzatish:',
    noMatch: 'Mos chipta topilmadi.',
    adminBanner:
      '👁 Admin ko‘rinishi: Bu bo‘lim oddiy foydalanuvchilarga qanday ko‘rinishini ko‘rsatadi. Xavfsizlik uchun Admin chipta sotib ololmaydi.',
    soonBannerTitle: 'Tez orada — Ochilish sanasini Admin belgilaydi',
    soonBannerDesc:
      'Loyiha hozirda qurilish bosqichida. Rasmiy sana e’lon qilinishi bilan xabar olishingiz mumkin:',
    notifyBtn: 'Ochilishdan xabar olish',
    notifyDone: '✓ Ro‘yxatga olindi!',
    soonPrice: 'Tez orada',
    dateRibbonLabel: 'Tashrif sanasi (gorizontal tanlash)',
    slotLabel: 'Chiqish soati va bo‘sh o‘rinlar (Katta kabina · 2,009 kishi/soat)',
    seatsLeft: (n: number) => `${n} o‘rin`,
    soldOut: 'Sotilib bo‘ldi',
    adminBlocked: 'Admin sotib ololmaydi',
    floatingCart: (count: number) => `${count} ta chipta`,
    openCart: 'Savat →',
  },
  en: {
    searchPh: 'Search tickets (Standard, VIP, Family Budget...)',
    autoFix: 'Auto-corrected:',
    noMatch: 'No matching ticket found.',
    adminBanner:
      '👁 Admin preview: Shows how visitors see this section. Admin cannot purchase tickets.',
    soonBannerTitle: 'Coming Soon — Official opening date set by Admin',
    soonBannerDesc:
      'The resort is currently under construction. Leave your email to get notified on launch:',
    notifyBtn: 'Notify on launch',
    notifyDone: '✓ Subscribed!',
    soonPrice: 'Coming soon',
    dateRibbonLabel: 'Visit date (horizontal selector)',
    slotLabel: 'Ropeway departure hour & seats (10-seat Gondola · 2,009 pax/h)',
    seatsLeft: (n: number) => `${n} seats`,
    soldOut: 'Sold out',
    adminBlocked: 'Admin cannot buy',
    floatingCart: (count: number) => `${count} item${count === 1 ? '' : 's'}`,
    openCart: 'Cart →',
  },
  ru: {
    searchPh: 'Поиск билета (Стандарт, VIP, Семейный бюджет...)',
    autoFix: 'Автоисправление:',
    noMatch: 'Подходящие билеты не найдены.',
    adminBanner:
      '👁 Режим админа: предпросмотр для посетителей. Админ не может покупать билеты.',
    soonBannerTitle: 'Скоро — Точную дату открытия задаёт Админ',
    soonBannerDesc:
      'Проект находится в стадии строительства. Оставьте email, чтобы узнать о запуске первым:',
    notifyBtn: 'Уведомить об открытии',
    notifyDone: '✓ Вы в списке!',
    soonPrice: 'Скоро',
    dateRibbonLabel: 'Дата визита (горизонтальная лента)',
    slotLabel: 'Время отправления и места (Гондола 10 мест · 2 009 чел/ч)',
    seatsLeft: (n: number) => `${n} мест`,
    soldOut: 'Распродано',
    adminBlocked: 'Админ не покупает',
    floatingCart: (count: number) => `${count} бил.`,
    openCart: 'Корзина →',
  },
} as const;

export function TicketsSection({
  lang,
  tickets,
  orders = [],
  cart = [],
  cartCount = 0,
  cartTotal = 0,
  officialOpeningDate = null,
  slotCapacity = C1_HOURLY_SLOT_CAPACITY,
  pageBgUrl,
  isAdminPreview = false,
  onAddItem,
  onOpenCart,
}: TicketsSectionProps) {
  const t = I18N[lang];
  const U = TICKETS_UI[lang];
  const today = new Date().toISOString().slice(0, 10);
  const baseStartDate =
    officialOpeningDate && officialOpeningDate > today ? officialOpeningDate : today;

  const [search, setSearch] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement | null>(null);

  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyDone, setNotifyDone] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(sanitizeText(search, 64));
    }, 150);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const handleOut = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOut);
    return () => document.removeEventListener('mousedown', handleOut);
  }, []);

  const searchRes = useMemo(
    () => runSmartTicketSearch(tickets, debouncedQuery, lang),
    [tickets, debouncedQuery, lang]
  );

  const autoRes = useMemo(
    () => runSmartTicketSearch(tickets, sanitizeText(search, 64), lang),
    [tickets, search, lang]
  );

  const activeTickets = searchRes.items;
  const [selectedId, setSelectedId] = useState<string>(tickets[0]?.id ?? 'std');
  const [ticketDate, setTicketDate] = useState(baseStartDate);
  const [selectedSlot, setSelectedSlot] = useState<string>(CHIMGAN_TIME_SLOTS[1]);
  const [ticketQty, setTicketQty] = useState(1);

  useEffect(() => {
    if (officialOpeningDate && ticketDate < officialOpeningDate) {
      setTicketDate(officialOpeningDate);
    }
  }, [officialOpeningDate, ticketDate]);

  const dateRibbon = useMemo(() => {
    const [y, m, d] = baseStartDate.split('-').map(Number);
    const startUtc = Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0);
    return Array.from({ length: 14 }, (_, idx) => {
      const dt = new Date(startUtc + idx * 86400000);
      const iso = dt.toISOString().slice(0, 10);
      const dow = dt.getUTCDay();
      return {
        iso,
        dayNum: iso.slice(8, 10),
        monthNum: iso.slice(5, 7),
        dayLabel: idx === 0 && baseStartDate === today ? (lang === 'en' ? 'TD' : lang === 'ru' ? 'СЕ' : 'BU') : WEEK_SHORT[lang][dow],
      };
    });
  }, [baseStartDate, today, lang]);

  const slotStates = useMemo(
    () =>
      CHIMGAN_TIME_SLOTS.map((slot) =>
        computeSlotAvailability(ticketDate, slot, orders, cart, slotCapacity)
      ),
    [ticketDate, orders, cart, slotCapacity]
  );

  const activeSlotInfo =
    slotStates.find((s) => s.slot === selectedSlot) ?? slotStates[0];

  const activeTicket =
    activeTickets.find((x) => x.id === selectedId) ?? activeTickets[0];

  const maxQtyAllowed = Math.max(1, Math.min(20, activeSlotInfo?.remaining ?? 20));
  const clampedQty = Math.min(ticketQty, maxQtyAllowed);

  const handleNotifySubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateEmail(notifyEmail);
    if (!check.ok) return;
    try {
      const raw = localStorage.getItem('skyway_launch_waitlist_v1');
      const list = raw ? (JSON.parse(raw) as string[]) : [];
      if (!list.includes(check.value)) {
        list.push(check.value);
        localStorage.setItem('skyway_launch_waitlist_v1', JSON.stringify(list));
      }
    } catch {
      // ignore
    }
    setNotifyDone(true);
    setNotifyEmail('');
  };

  const handleAdd = () => {
    if (isAdminPreview || !activeTicket) return;
    if (activeTicket.price <= 0) return;
    if (activeSlotInfo?.soldOut) return;
    const safeDate = validateDateString(ticketDate).value;
    onAddItem({
      key: `t-${activeTicket.slug}-${safeDate}-${selectedSlot}`,
      name: activeTicket.name,
      detail: `${safeDate} · ${selectedSlot}`,
      price: activeTicket.price,
      qty: clampedQty,
    });
  };

  return (
    <section
      id="tickets"
      className={`relative ${cartCount > 0 && !isAdminPreview ? 'pb-24' : ''}`}
      style={
        pageBgUrl
          ? {
              backgroundImage: `linear-gradient(180deg, rgba(10,15,28,0.45), rgba(10,15,28,0.62)), url(${pageBgUrl})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              borderRadius: 24,
              margin: '16px auto',
              width: 'min(1280px, 100% - 28px)',
            }
          : undefined
      }
    >
      <div className="wrap">
        {isAdminPreview && (
          <div className="mb-5 p-3.5 rounded-2xl bg-amber-500/20 border border-amber-300/40 text-xs sm:text-sm text-amber-100 font-semibold">
            {U.adminBanner}
          </div>
        )}

        {/* Construction Status & Launch Notify Banner when Admin hasn't entered an official opening date */}
        {!officialOpeningDate && (
          <div className="mb-5 rounded-[22px] border border-[#62d6f5]/35 bg-slate-950/65 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#62d6f5]/15 text-[#62d6f5] border border-[#62d6f5]/35 mb-1">
                {U.soonPrice.toUpperCase()}
              </span>
              <div className="text-sm sm:text-base font-extrabold text-white">
                {U.soonBannerTitle}
              </div>
              <p className="text-xs text-white/75 mt-0.5">{U.soonBannerDesc}</p>
            </div>
            {notifyDone ? (
              <div className="px-4 py-2.5 rounded-xl bg-[#3ddc97]/15 border border-[#3ddc97]/40 text-xs font-bold text-[#3ddc97]">
                {U.notifyDone}
              </div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="flex gap-2 w-full lg:w-auto">
                <input
                  type="email"
                  required
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="flex-1 min-w-0 lg:w-56 min-h-[44px] bg-slate-900/70 border border-white/25 rounded-xl px-3.5 text-sm text-white"
                />
                <button
                  type="submit"
                  className="btn btn-pri min-h-[44px] px-4 text-xs font-bold whitespace-nowrap"
                >
                  🔔 {U.notifyBtn}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Smart Search Bar for Tickets */}
        <div ref={searchRef} className="relative z-20 glass p-3.5 mb-6">
          <div className="flex items-center bg-slate-950/65 border border-white/25 rounded-xl px-3.5 focus-within:border-[#62d6f5]">
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              className="text-[#62d6f5] shrink-0 mr-2.5"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              type="search"
              value={search}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => {
                setSearch(e.target.value);
                setDropdownOpen(true);
              }}
              placeholder={U.searchPh}
              className="w-full min-h-[44px] bg-transparent py-2 text-base text-white placeholder:text-white/55 focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDebouncedQuery('');
                  setDropdownOpen(false);
                }}
                className="text-xs text-white/65 hover:text-white px-2"
              >
                ✕
              </button>
            )}
          </div>

          {dropdownOpen && search.trim().length >= 1 && (
            <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl bg-slate-950/95 border border-white/30 shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden z-40">
              {autoRes.correctedQuery && (
                <div className="px-4 py-2 bg-[#62d6f5]/15 border-b border-white/15 text-xs text-[#62d6f5]">
                  {U.autoFix} <b>&quot;{autoRes.correctedQuery}&quot;</b>
                </div>
              )}
              {autoRes.items.length > 0 ? (
                <div className="divide-y divide-white/10">
                  {autoRes.items.slice(0, 5).map((tk) => (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(tk.id);
                        setSearch(tk.name[lang]);
                        setDebouncedQuery(tk.name[lang]);
                        setDropdownOpen(false);
                      }}
                      className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/10"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          {tk.name[lang]}
                        </div>
                        <div className="text-[11px] text-white/65 truncate">
                          {tk.desc[lang]}
                        </div>
                      </div>
                      <b className="text-xs font-mono text-[#62d6f5] shrink-0">
                        {tk.price > 0 ? fmtUzs(tk.price) : U.soonPrice}
                      </b>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-3.5 text-xs text-white/70">{U.noMatch}</div>
              )}
            </div>
          )}
        </div>

        <h2>{t.ticketsTitle}</h2>
        <p className="sub">{t.ticketsSub}</p>

        {/* Ticket Tiers Grid */}
        <div className="cards-grid">
          {activeTickets.map((x) => (
            <button
              key={x.id}
              type="button"
              className={`card glass tier relative overflow-hidden${
                activeTicket?.id === x.id ? ' on' : ''
              }`}
              style={
                x.bgImage
                  ? {
                      backgroundImage: `linear-gradient(180deg, rgba(10,15,28,0.32), rgba(10,15,28,0.82)), url(${x.bgImage})`,
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }
                  : undefined
              }
              onClick={() => setSelectedId(x.id)}
            >
              <div className="ico overflow-hidden p-0">
                {x.iconImage ? (
                  <img
                    src={x.iconImage}
                    alt={x.name[lang]}
                    className="w-full h-full object-cover rounded-[14px]"
                  />
                ) : (
                  x.ico
                )}
              </div>
              <h3>{x.name[lang]}</h3>
              <small>{x.desc[lang]}</small>
              <div className="price font-mono mt-auto">
                {x.price > 0 ? fmtUzs(x.price) : U.soonPrice}
              </div>
            </button>
          ))}
        </div>

        {/* Horizontal Date Ribbon + Hourly Capacity Slots + Quantity & Add */}
        {activeTicket && (
          <div className="mt-6 rounded-[24px] border border-white/20 bg-slate-950/65 p-5 sm:p-6 flex flex-col gap-5">
            {/* 1. Horizontal Date Ribbon + Custom Date */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <span className="text-xs font-bold text-white/85">
                  📅 {U.dateRibbonLabel}
                </span>
                <input
                  type="date"
                  value={ticketDate}
                  min={baseStartDate}
                  aria-label={t.date}
                  onChange={(e) => setTicketDate(e.target.value)}
                  className="text-xs font-mono py-1.5 px-3 rounded-xl bg-slate-900/75 border border-white/25 text-white"
                />
              </div>

              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                {dateRibbon.map((d) => {
                  const active = ticketDate === d.iso;
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => setTicketDate(d.iso)}
                      className={`min-w-[58px] py-2 px-2.5 rounded-2xl border flex flex-col items-center gap-0.5 transition-all shrink-0 ${
                        active
                          ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white shadow'
                          : 'border-white/15 bg-white/[0.04] text-white/75 hover:bg-white/10'
                      }`}
                    >
                      <span
                        className={`text-[10px] font-bold ${
                          active ? 'text-[#62d6f5]' : 'text-white/55'
                        }`}
                      >
                        {d.dayLabel}
                      </span>
                      <b className="text-base font-mono leading-tight">{d.dayNum}</b>
                      <span className="text-[10px] font-mono text-white/55">
                        {d.monthNum}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Hourly Time Slots Based on Gondola C1 Capacity (2,009.2 pax/h) */}
            <div className="flex flex-col gap-2.5 pt-3 border-t border-white/15">
              <span className="text-xs font-bold text-white/85">
                🚡 {U.slotLabel}
              </span>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 sm:grid sm:grid-cols-4">
                {slotStates.map((st) => {
                  const isSel = selectedSlot === st.slot;
                  return (
                    <button
                      key={st.slot}
                      type="button"
                      disabled={st.soldOut}
                      onClick={() => setSelectedSlot(st.slot)}
                      className={`min-w-[132px] sm:min-w-0 p-2.5 rounded-2xl border text-left transition-all shrink-0 ${
                        st.soldOut
                          ? 'border-rose-400/35 bg-rose-950/35 opacity-70 cursor-not-allowed'
                          : isSel
                            ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white'
                            : 'border-white/15 bg-white/[0.04] text-white/85 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-xs font-mono font-bold">{st.slot}</div>
                      <div
                        className={`text-[11px] font-mono font-semibold mt-0.5 ${
                          st.soldOut ? 'text-rose-300' : 'text-[#62d6f5]'
                        }`}
                      >
                        {st.soldOut ? U.soldOut : U.seatsLeft(st.remaining)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Quantity (±) + Total + Action */}
            <div className="flex flex-wrap items-end justify-between gap-4 pt-3 border-t border-white/15">
              <div className="field">
                <span>{t.qty}</span>
                <div className="qty">
                  <button
                    type="button"
                    aria-label="-"
                    onClick={() => setTicketQty((q) => Math.max(1, q - 1))}
                  >
                    −
                  </button>
                  <span className="font-mono">{clampedQty}</span>
                  <button
                    type="button"
                    aria-label="+"
                    disabled={activeSlotInfo?.soldOut}
                    onClick={() =>
                      setTicketQty((q) => Math.min(maxQtyAllowed, q + 1))
                    }
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <small style={{ color: 'var(--mute)' }}>{t.total}</small>
                <div className="total font-mono text-[#62d6f5]">
                  {activeTicket.price > 0
                    ? fmtUzs(activeTicket.price * clampedQty)
                    : U.soonPrice}
                </div>
              </div>

              {activeTicket.price <= 0 ? (
                <button
                  type="button"
                  className="btn btn-ghost min-h-[48px]"
                  onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                >
                  🔔 {U.notifyBtn}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-pri min-h-[48px]"
                  disabled={isAdminPreview || activeSlotInfo?.soldOut}
                  style={{
                    opacity: isAdminPreview || activeSlotInfo?.soldOut ? 0.5 : 1,
                  }}
                  onClick={handleAdd}
                >
                  {isAdminPreview
                    ? U.adminBlocked
                    : activeSlotInfo?.soldOut
                      ? U.soldOut
                      : t.addCart}
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4. Floating Bottom Cart Chip */}
      {cartCount > 0 && !isAdminPreview && onOpenCart && (
        <div className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-30 w-[min(420px,calc(100%-24px))]">
          <button
            type="button"
            onClick={onOpenCart}
            className="w-full px-4 py-3 rounded-full bg-slate-950/95 border border-[#62d6f5]/60 shadow-[0_14px_40px_rgba(0,0,0,0.65)] flex items-center justify-between gap-3 hover:border-[#62d6f5] transition-all"
          >
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
              <span className="w-6 h-6 rounded-full bg-[#62d6f5] text-slate-950 font-mono text-xs font-extrabold grid place-items-center">
                {cartCount}
              </span>
              {U.floatingCart(cartCount)}
            </span>
            <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-extrabold font-mono text-[#62d6f5]">
              {fmtUzs(cartTotal)}
              <span className="px-2.5 py-1 rounded-full bg-[#62d6f5] text-slate-950 font-sans text-xs font-bold">
                {U.openCart}
              </span>
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
