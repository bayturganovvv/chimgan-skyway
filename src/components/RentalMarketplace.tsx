import { useEffect, useMemo, useRef, useState } from 'react';
import { I18N, fmtUzs } from '../data/chimganData';
import { runSmartSearch } from '../lib/smartSearch';
import { sanitizeText } from '../lib/validation';
import type { CartItem, Lang, RentalCategory, VendorRentalItem } from '../types';

interface RentalMarketplaceProps {
  lang: Lang;
  items: VendorRentalItem[];
  cartCount?: number;
  cartTotal?: number;
  isAdminPreview?: boolean;
  onAddItem: (item: CartItem) => void;
  onOpenCart?: () => void;
}

const CATEGORIES: {
  id: 'all' | RentalCategory;
  label: Record<Lang, string>;
}[] = [
  { id: 'all', label: { uz: 'Barchasi', en: 'All', ru: 'Все' } },
  { id: 'ski', label: { uz: 'Chang‘i', en: 'Ski', ru: 'Лыжи' } },
  { id: 'snowboard', label: { uz: 'Snowboard', en: 'Snowboard', ru: 'Сноуборд' } },
  { id: 'clothing', label: { uz: 'Kiyim', en: 'Apparel', ru: 'Одежда' } },
  { id: 'instructor', label: { uz: 'Instruktor', en: 'Instructor', ru: 'Инструктор' } },
  { id: 'other', label: { uz: 'Boshqa', en: 'Other', ru: 'Другое' } },
];

const RENTAL_UI = {
  uz: {
    adminPreview:
      '👁 Admin ko‘rinishi: Foydalanuvchilarga prokat bozori shunday ko‘rinadi (Admin xarid qila olmaydi).',
    autoFix: 'Avto-tuzatish:',
    autoFixTail: 'bo‘yicha natijalar',
    keyFix: 'Klaviatura tuzatildi:',
    noDropMatch: 'Mos jihoz topilmadi — quyidagi mashhur jihozlardan tanlang:',
    noMainMatch: 'Balki quyidagi mashhur jihozlarni qidirayotgandirsiz:',
    adminBlocked: 'Admin sotib ololmaydi',
    clear: 'Tozalash',
    itemsInCart: (n: number) => `${n} ta jihoz/chipta`,
    openCart: 'Savat →',
  },
  en: {
    adminPreview:
      '👁 Admin preview: Shows how the rental marketplace looks to visitors (Admin cannot purchase).',
    autoFix: 'Auto-corrected:',
    autoFixTail: 'matches',
    keyFix: 'Layout corrected:',
    noDropMatch: 'No exact match — try these popular items:',
    noMainMatch: 'Maybe you were looking for these popular rentals:',
    adminBlocked: 'Admin cannot buy',
    clear: 'Clear',
    itemsInCart: (n: number) => `${n} item${n === 1 ? '' : 's'}`,
    openCart: 'Cart →',
  },
  ru: {
    adminPreview:
      '👁 Режим админа: предпросмотр проката для гостей (Админ не может покупать).',
    autoFix: 'Автоисправление:',
    autoFixTail: 'совпадений',
    keyFix: 'Раскладка исправлена:',
    noDropMatch: 'Ничего не найдено — выберите популярное снаряжение:',
    noMainMatch: 'Возможно, вы искали эти популярные позиции:',
    adminBlocked: 'Админ не покупает',
    clear: 'Очистить',
    itemsInCart: (n: number) => `${n} поз.`,
    openCart: 'Корзина →',
  },
} as const;

export function RentalMarketplace({
  lang,
  items,
  cartCount = 0,
  cartTotal = 0,
  isAdminPreview = false,
  onAddItem,
  onOpenCart,
}: RentalMarketplaceProps) {
  const t = I18N[lang];
  const U = RENTAL_UI[lang];
  const [search, setSearch] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [category, setCategory] = useState<'all' | RentalCategory>('all');
  const [selectedSizes, setSelectedSizes] = useState<Record<string, string>>({});
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  // 150ms debounce for smooth typing on mobile & desktop
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(sanitizeText(search, 64));
    }, 150);
    return () => window.clearTimeout(timer);
  }, [search]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        searchBoxRef.current &&
        !searchBoxRef.current.contains(e.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const searchResult = useMemo(
    () => runSmartSearch(items, debouncedQuery, category, lang),
    [items, debouncedQuery, category, lang]
  );

  const autocompleteResult = useMemo(
    () => runSmartSearch(items, sanitizeText(search, 64), 'all', lang),
    [items, search, lang]
  );

  const popularFallback = useMemo(
    () => items.filter((i) => i.isActive).slice(0, 4),
    [items]
  );

  const handleAdd = (item: VendorRentalItem) => {
    if (isAdminPreview) return;
    const sz = selectedSizes[item.id] || item.sizes[0] || 'M';
    onAddItem({
      key: `r-${item.id}-${sz}`,
      name: item.title,
      detail: `${t.size}: ${sz}${item.vendorName ? ` · ${item.vendorName}` : ''}`,
      price: item.price,
      qty: 1,
      vendorId: item.vendorId,
      isRental: true,
    });
  };

  const renderRentalCard = (item: VendorRentalItem) => {
    const sz = selectedSizes[item.id] || item.sizes[0] || 'M';
    return (
      <div
        key={item.id}
        className="card glass overflow-hidden !p-3 sm:!p-5 !gap-2 sm:!gap-2.5"
      >
        {item.imageUrl && (
          <img
            src={item.imageUrl}
            alt={item.title[lang]}
            loading="lazy"
            className="w-full h-28 sm:h-40 object-cover rounded-xl border border-white/15"
          />
        )}
        <div className="min-w-0">
          <h3 className="!text-xs sm:!text-base leading-snug line-clamp-2">
            {item.title[lang]}
          </h3>
          {item.vendorName && (
            <small className="block mt-0.5 text-[11px] text-[#62d6f5] truncate">
              {item.vendorName}
            </small>
          )}
        </div>
        <div className="price font-mono !text-sm sm:!text-lg text-[#62d6f5]">
          {fmtUzs(item.price)}
        </div>

        {item.sizes.length > 0 && (
          <div>
            <small className="block mb-1 text-[10px] sm:text-xs text-white/70">
              {t.size}
            </small>
            <div className="sizes">
              {item.sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={s === sz ? 'on' : ''}
                  onClick={() =>
                    setSelectedSizes((prev) => ({ ...prev, [item.id]: s }))
                  }
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          className="btn btn-pri mt-auto !py-2.5 !px-3 text-xs sm:text-sm"
          disabled={isAdminPreview}
          style={{ opacity: isAdminPreview ? 0.5 : 1 }}
          onClick={() => handleAdd(item)}
        >
          {isAdminPreview ? U.adminBlocked : `${t.addCart} (${sz})`}
        </button>
      </div>
    );
  };

  return (
    <section id="rental" className={cartCount > 0 && !isAdminPreview ? 'pb-24' : ''}>
      <div className="wrap">
        {isAdminPreview && (
          <div className="mb-5 p-3.5 rounded-2xl bg-amber-500/20 border border-amber-300/40 text-xs sm:text-sm text-amber-100 font-semibold">
            {U.adminPreview}
          </div>
        )}

        {/* SMART SEARCH BAR + CATEGORY PILLS */}
        <div
          ref={searchBoxRef}
          className="relative z-20 glass p-3.5 sm:p-4 mb-6 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between"
        >
          <div className="relative flex-1">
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
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[44px] bg-transparent py-2 text-base sm:text-sm text-white placeholder:text-white/55 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setDebouncedQuery('');
                    setDropdownOpen(false);
                  }}
                  aria-label={U.clear}
                  className="text-xs text-white/65 hover:text-white px-1.5"
                >
                  ✕
                </button>
              )}
            </div>

            {/* LIVE AUTOCOMPLETE DROPDOWN */}
            {dropdownOpen && search.trim().length >= 1 && (
              <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl bg-slate-950/95 border border-white/30 shadow-[0_24px_60px_rgba(0,0,0,0.75)] overflow-hidden z-40">
                {autocompleteResult.correctedQuery && (
                  <div className="px-4 py-2 bg-[#62d6f5]/15 border-b border-white/15 text-xs text-[#62d6f5]">
                    {U.autoFix} <b>"{autocompleteResult.correctedQuery}"</b> {U.autoFixTail}
                  </div>
                )}

                {autocompleteResult.items.length > 0 ? (
                  <div className="max-h-72 overflow-y-auto divide-y divide-white/10">
                    {autocompleteResult.items.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setSearch(item.title[lang]);
                          setDebouncedQuery(item.title[lang]);
                          setCategory('all');
                          setDropdownOpen(false);
                        }}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left hover:bg-white/10 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {item.imageUrl && (
                            <img
                              src={item.imageUrl}
                              alt={item.title[lang]}
                              className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white/20"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white truncate">
                              {item.title[lang]}
                            </div>
                            <div className="text-[11px] text-white/65 truncate">
                              {CATEGORIES.find((c) => c.id === item.category)?.label[lang] ??
                                item.category}
                              {item.vendorName ? ` · ${item.vendorName}` : ''}
                            </div>
                          </div>
                        </div>
                        <b className="text-xs sm:text-sm font-mono text-[#62d6f5] shrink-0">
                          {fmtUzs(item.price)}
                        </b>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 text-xs text-white/70">
                    {U.noDropMatch}
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {popularFallback.map((pop) => (
                        <button
                          key={pop.id}
                          type="button"
                          onClick={() => {
                            setSearch(pop.title[lang]);
                            setDebouncedQuery(pop.title[lang]);
                            setDropdownOpen(false);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white"
                        >
                          {pop.title[lang]}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5 md:pb-0">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition-all ${
                  category === cat.id
                    ? 'bg-[#62d6f5] text-slate-950 border-[#62d6f5]'
                    : 'bg-white/10 text-white/85 border-white/20 hover:bg-white/20'
                }`}
              >
                {cat.label[lang]}
              </button>
            ))}
          </div>
        </div>

        {/* SECTION TITLE + SUBTITLE */}
        <div className="mb-5">
          <h2>{t.rentalTitle}</h2>
          <p className="sub mb-0">{t.rentalSub}</p>
          {searchResult.correctedQuery && (
            <div className="inline-block mt-2 px-3 py-1 rounded-full bg-[#62d6f5]/20 border border-[#62d6f5]/40 text-xs text-[#62d6f5]">
              {U.keyFix} <b>{searchResult.correctedQuery}</b>
            </div>
          )}
        </div>

        {searchResult.items.length === 0 ? (
          <div className="flex flex-col gap-4">
            <div className="glass card">
              <p className="text-sm text-white/85">
                {t.noRentalFound} {U.noMainMatch}
              </p>
            </div>
            <div className="cards-grid rental-grid">
              {popularFallback.map(renderRentalCard)}
            </div>
          </div>
        ) : (
          <div className="cards-grid rental-grid">
            {searchResult.items.map(renderRentalCard)}
          </div>
        )}
      </div>

      {/* Floating Bottom Cart Chip (mobile & desktop quick checkout access) */}
      {cartCount > 0 && !isAdminPreview && onOpenCart && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[min(460px,calc(100%-24px))]">
          <button
            type="button"
            onClick={onOpenCart}
            className="w-full rounded-full bg-slate-950/95 border border-[#62d6f5]/60 px-4 py-3 shadow-[0_16px_44px_rgba(0,0,0,0.65)] flex items-center justify-between gap-3 hover:border-[#62d6f5] transition-colors"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-full bg-[#62d6f5] text-slate-950 font-mono font-extrabold text-xs grid place-items-center">
                {cartCount}
              </span>
              <span className="text-xs sm:text-sm font-bold text-white">
                {U.itemsInCart(cartCount)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <b className="font-mono text-xs sm:text-sm text-[#62d6f5]">
                {fmtUzs(cartTotal)}
              </b>
              <span className="px-3 py-1 rounded-full bg-[#62d6f5] text-slate-950 text-xs font-extrabold">
                {U.openCart}
              </span>
            </div>
          </button>
        </div>
      )}
    </section>
  );
}
