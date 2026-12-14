import {
  I18N,
  RESTAURANT_GALLERY,
  RESTAURANT_PARTNER_URL,
} from '../data/chimganData';
import type { Lang } from '../types';

interface RestaurantSectionProps {
  lang: Lang;
}

const RESTAURANT_META = {
  uz: {
    badge: '1,686 M – 3,309 M · TOG‘ OSHXONASI',
    facts: [
      { k: 'Joylashuv', v: 'Pastki bekat (1,686 m) va Cho‘qqi zal' },
      { k: 'Gondola yo‘l vaqti', v: '≈ 8 daqiqa (C1)' },
      { k: 'Menyu yo‘nalishi', v: 'Milliy & Alp taomlari' },
    ],
    partnerNote: 'Rasmiy hamkor menyusi va stol band qilish tez orada ishga tushadi.',
    partnerLive: 'Hamkor restoran rasmiy sahifasi ochiq',
    soonBtn: 'Tez orada ochiladi',
  },
  en: {
    badge: '1,686 M – 3,309 M · ALPINE DINING',
    facts: [
      { k: 'Location', v: 'Base Station (1,686 m) & Summit Hall' },
      { k: 'Gondola Ride', v: '≈ 8 minutes (C1)' },
      { k: 'Cuisine', v: 'Uzbek National & Alpine' },
    ],
    partnerNote: 'Partner menu & table reservations will open upon resort launch.',
    partnerLive: 'Official partner restaurant booking page',
    soonBtn: 'Opening Soon',
  },
  ru: {
    badge: '1 686 М – 3 309 М · ГОРНЫЙ РЕСТОРАН',
    facts: [
      { k: 'Расположение', v: 'Нижняя станция (1 686 м) и Панорамный зал' },
      { k: 'Время на гондоле', v: '≈ 8 минут (C1)' },
      { k: 'Кухня', v: 'Национальная и альпийская' },
    ],
    partnerNote: 'Меню партнёра и бронь столиков откроются вместе с запуском комплекса.',
    partnerLive: 'Официальная страница бронирования партнёра',
    soonBtn: 'Скоро открытие',
  },
} as const;

export function RestaurantSection({ lang }: RestaurantSectionProps) {
  const t = I18N[lang];
  const M = RESTAURANT_META[lang];
  const hasRealPartnerUrl = !RESTAURANT_PARTNER_URL.includes('example.com');

  return (
    <section id="restaurant">
      <div className="wrap">
        <div className="mb-6">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono font-bold bg-[#62d6f5]/15 text-[#62d6f5] border border-[#62d6f5]/35 mb-2.5">
            🍽 {M.badge}
          </span>
          <h2>{t.restaurantTitle}</h2>
          <p className="sub mb-0">{t.restaurantSub}</p>
        </div>

        <div className="cards-grid">
          {RESTAURANT_GALLERY.map((item) => (
            <div key={item.title.en} className="glass card overflow-hidden">
              <img
                src={item.img}
                alt={item.title[lang]}
                loading="lazy"
                className="w-full h-44 sm:h-48 object-cover rounded-xl border border-white/15"
              />
              <h3>{item.title[lang]}</h3>
              <small>{item.desc[lang]}</small>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
          {M.facts.map((fact) => (
            <div key={fact.k} className="glass p-4 flex flex-col gap-0.5">
              <span className="text-[11px] text-white/65">{fact.k}</span>
              <b className="text-sm font-mono text-[#62d6f5]">{fact.v}</b>
            </div>
          ))}
        </div>

        <div className="glass tix-bar mt-5">
          <div>
            <h3>{t.restaurantTitle}</h3>
            <small className="text-white/75">
              {hasRealPartnerUrl ? M.partnerLive : M.partnerNote}
            </small>
          </div>
          {hasRealPartnerUrl ? (
            <a
              href={RESTAURANT_PARTNER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-pri"
            >
              {t.restaurantCta}
            </a>
          ) : (
            <span className="px-4 py-2.5 rounded-full text-xs font-mono font-bold bg-white/10 border border-white/25 text-[#62d6f5]">
              ⏳ {M.soonBtn}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
