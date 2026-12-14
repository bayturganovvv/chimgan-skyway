import type { CartItem, Lang, LocalizedText, PassData } from '../types';

const L = (uz: string, en: string, ru: string): LocalizedText => ({ uz, en, ru });

export interface CableSystemSpec {
  id: 'C1' | 'C7' | 'C8';
  code: string;
  kind: LocalizedText;
  seatsPerUnit?: number;
  cabinsCount?: number;
  capacityPph?: number;
  speedMs?: number;
  intervalSec?: number;
  ropeLengthM?: number;
  verticalDropM?: number;
  rideMinutes?: number;
  lowerStationElevationM?: number;
  notes: LocalizedText;
}

export interface AttractionSpec {
  id: string;
  ico: string;
  name: LocalizedText;
  desc: LocalizedText;
}

export const PROJECT_STATUS = {
  underConstruction: true,
  /** Admin paneldan rasmiy ochilish sanasi kiritilmaguncha null turadi */
  officialOpeningDate: null as string | null,
  hasSnowmakingSystem: true,
  g1LowerStationElevationM: 1686,
  peakAltitudeM: 3309,
  hourlySlotCapacityDefault: 2009, // Gondola C1 (2,009.2 pph)
} as const;

export const CABLE_SYSTEMS: CableSystemSpec[] = [
  {
    id: 'C1',
    code: 'Asosiy Gondola (C1)',
    kind: L('10 o‘rinli yopiq kabina', '10-seat Enclosed Gondola', '10-местная закрытая гондола'),
    seatsPerUnit: 10,
    cabinsCount: 60,
    capacityPph: 2009.2,
    speedMs: 6.0,
    intervalSec: 17.92,
    ropeLengthM: 2882,
    verticalDropM: 858,
    rideMinutes: 8,
    lowerStationElevationM: 1686,
    notes: L(
      'Pastki bosh bekatdan (G1 · 1,686 m) cho‘qqigacha ko‘taradi — vodiyda ko‘rinish maydonchasi va «qimmatbaho tosh» shaklidagi me’moriy tomga ega.',
      'Climbs from the Lower Base Station (G1 · 1,686 m) — featuring a valley observation deck and signature gem-shaped roof.',
      'Поднимает от нижней станции (G1 · 1 686 м) — со смотровой площадкой в долине и крышей в форме драгоценного камня.'
    ),
  },
  {
    id: 'C7',
    code: 'Kreslo yo‘li №1 (C7)',
    kind: L('4 o‘rinli ochiq kreslo ko‘targich', '4-seat Open Chairlift', '4-местный открытый подъёмник'),
    seatsPerUnit: 4,
    capacityPph: 1500,
    ropeLengthM: 1055,
    verticalDropM: 308.69,
    notes: L(
      'Tog‘ yonbag‘ri bo‘ylab sayr va chang‘i uchish uchun — uzunligi 1,055 m, balandlikka ko‘tarilishi 308.69 m.',
      'Panoramic 4-seat mountain slope chairlift — 1,055 m line length with 308.69 m vertical rise.',
      'Панорамный 4-местный подъёмник — длина трассы 1 055 м, подъём на 308,69 м.'
    ),
  },
  {
    id: 'C8',
    code: 'Kreslo yo‘li №2 (C8)',
    kind: L('Qo‘shimcha kreslo ko‘targich', 'Secondary Slope Chairlift', 'Дополнительный подъёмник'),
    notes: L(
      'Yuqori qiyalik va chang‘i trassalarini bog‘lovchi qulay kresloli yo‘nalish.',
      'Connecting chairlift serving upper alpine runs and scenic slopes.',
      'Дополнительная линия кресельного подъёмника для верхних горных трасс.'
    ),
  },
];

export const ATTRACTIONS: AttractionSpec[] = [
  {
    id: 'funcoaster',
    ico: '🎢',
    name: L('Relsli chana (Funcoaster)', 'Alpine Rail Coaster (Funcoaster)', 'Рельсовые сани (Funcoaster)'),
    desc: L(
      'Tog‘ yonbag‘ri bo‘ylab xavfsiz boshqariladigan tezlikli relsli chana attraksioni.',
      'Controlled-speed alpine rail coaster winding along the mountain slope.',
      'Скоростные рельсовые сани по горному склону с индивидуальным тормозом.'
    ),
  },
  {
    id: 'zipline-2',
    ico: '🦅',
    name: L('Zipline №2', 'Zipline №2', 'Зиплайн №2'),
    desc: L(
      'Vodiy uzra yuqori balandlikda tezkor uchish liniyasi.',
      'High-altitude zipline flight over the Chimgan valley.',
      'Скоростной высокогорный спуск на тросе над долиной Чимгана.'
    ),
  },
  {
    id: 'summer-tubing',
    ico: '🛞',
    name: L('Yozgi tyubing', 'Summer Tubing', 'Летний тюбинг'),
    desc: L(
      'Qor bo‘lmagan mavsumda ham ishlaydigan maxsus sirpanish trassasi.',
      'All-season synthetic tubing track operating even without snow.',
      'Специальная трасса для катания на тюбах даже в летний сезон.'
    ),
  },
  {
    id: 'snowmaking',
    ico: '❄️',
    name: L('Qor ishlab chiqarish tizimi', 'Automated Snowmaking System', 'Система оснежения'),
    desc: L(
      'Qishki mavsum davomida barqaror qor qoplamini ta’minlovchi muhandislik tizimi.',
      'Engineered snowmaking infrastructure ensuring reliable winter snow cover.',
      'Инженерная система искусственного оснежения для надёжного зимнего сезона.'
    ),
  },
];

export const PROJECT_COPY: Record<
  Lang,
  {
    constructionBadge: string;
    constructionTitle: string;
    constructionDesc: string;
    notifyPlaceholder: string;
    notifyBtn: string;
    notifyDone: string;
    droneBadge: string;
    droneTitle: string;
    droneDesc: string;
    dronePlaying: string;
    dronePaused: string;
    specsTitle: string;
    specsSub: string;
    attractionsTitle: string;
    g1Title: string;
    g1Desc: string;
  }
> = {
  uz: {
    constructionBadge: 'TEZ ORADA · QURILISH BOSQICHIDA',
    constructionTitle: 'Chimgan Skyway — Rasmiy ochilishga tayyorlanmoqda',
    constructionDesc:
      'Loyiha hozirda qurilish bosqichida. Chipta narxlari va aniq ochilish sanasi faqat Admin tomonidan rasmiy tasdiqdan so‘ng e’lon qilinadi.',
    notifyPlaceholder: 'Emailingizni qoldiring (name@gmail.com)',
    notifyBtn: 'Ochilishdan xabar olish',
    notifyDone: '✓ Ro‘yxatga olindi! Ochilish e’lon qilinishi bilan xabar beramiz.',
    droneBadge: 'DRON PARVOZI · ASOSIY YO‘NALISH',
    droneTitle: 'Chimyon vodiysi va 10 kishilik Gondola (C1)',
    droneDesc:
      'Pastki bekatdan (1,686 m) 858 m balandlikka ko‘tariluvchi 2,882 m zamonaviy osma yo‘l — sayohat vaqti atigi ≈ 8 daqiqa.',
    dronePlaying: '● Dron video ijro etilmoqda',
    dronePaused: '⏸ Ko‘rinishdan tashqarida pauza',
    specsTitle: 'Osma Yo‘llar va Bekatlar Haqida',
    specsSub:
      'Rasmiy qurilish loyihasiga asoslangan aniq texnik ko‘rsatkichlar — barcha raqamlar real.',
    attractionsTitle: '4 Mavsum Attraksionlari va Qor Tizimi',
    g1Title: 'Pastki Asosiy Bekat (G1 · 1,686 m)',
    g1Desc:
      'Vodiyda ko‘rinish maydonchasi va «qimmatbaho tosh» shaklidagi me’moriy tomga ega kirish terminali.',
  },
  en: {
    constructionBadge: 'COMING SOON · UNDER CONSTRUCTION',
    constructionTitle: 'Chimgan Skyway — Preparing for Official Launch',
    constructionDesc:
      'The resort project is currently under construction. Ticket prices and official opening dates will be published solely by Administration upon completion.',
    notifyPlaceholder: 'Enter your email (name@gmail.com)',
    notifyBtn: 'Notify me on launch',
    notifyDone: '✓ Subscribed! We will notify you as soon as opening is announced.',
    droneBadge: 'DRONE FLIGHT · MAIN GONDOLA',
    droneTitle: 'Chimgan Valley & 10-Seat Gondola (C1)',
    droneDesc:
      '2,882 m modern ropeway rising 858 m from the Lower Station (1,686 m) in roughly 8 minutes.',
    dronePlaying: '● Drone video playing',
    dronePaused: '⏸ Paused outside viewport',
    specsTitle: 'Ropeways & Stations Overview',
    specsSub: 'Verified parameters from the official construction brief — zero guesswork.',
    attractionsTitle: 'All-Season Attractions & Snowmaking',
    g1Title: 'Lower Base Station (G1 · 1,686 m)',
    g1Desc:
      'Valley entrance terminal featuring a panoramic observation deck and signature gem-shaped roof.',
  },
  ru: {
    constructionBadge: 'СКОРО · ИДЁТ СТРОИТЕЛЬСТВО',
    constructionTitle: 'Chimgan Skyway — Подготовка к официальному открытию',
    constructionDesc:
      'Проект находится в стадии строительства. Точная дата открытия и цены билетов публикуются только администрацией после ввода в эксплуатацию.',
    notifyPlaceholder: 'Введите ваш email (name@gmail.com)',
    notifyBtn: 'Уведомить об открытии',
    notifyDone: '✓ Вы в списке! Сообщим сразу после объявления даты открытия.',
    droneBadge: 'ДРОН-ОБЗОР · ГЛАВНЫЙ МАРШРУТ',
    droneTitle: 'Долина Чимгана и 10-местная Гондола (C1)',
    droneDesc:
      'Современная канатная дорога 2 882 м с подъёмом 858 м от нижней станции (1 686 м), время пути ≈ 8 минут.',
    dronePlaying: '● Видео воспроизводится',
    dronePaused: '⏸ Пауза вне экрана',
    specsTitle: 'Канатные дороги и станции',
    specsSub: 'Реальные параметры из строительной сводки — понятным языком для гостей.',
    attractionsTitle: 'Всесезонные аттракционы и оснежение',
    g1Title: 'Нижняя главная станция (G1 · 1 686 м)',
    g1Desc:
      'Входной терминал в долине со смотровой площадкой и крышей в форме драгоценного камня.',
  },
};

export function formatCapacityPph(pph: number, lang: Lang): string {
  const num = pph.toLocaleString('en-US', { maximumFractionDigits: 1 });
  if (lang === 'en') return `${num} pax/h`;
  if (lang === 'ru') return `${num} чел/ч`;
  return `${num} kishi/soat`;
}

export const CHIMGAN_TIME_SLOTS = [
  '09:00–10:00',
  '10:00–11:00',
  '11:00–12:00',
  '12:00–13:00',
  '13:00–14:00',
  '14:00–15:00',
  '15:00–16:00',
  '16:00–17:00',
] as const;

export type TimeSlot = (typeof CHIMGAN_TIME_SLOTS)[number];

/** Gondola C1 bir yo'nalishda 2,009.2 kishi/soat -> soatlik slot sig'imi 2009 o'rin */
export const C1_HOURLY_SLOT_CAPACITY = 2009;

export interface SlotAvailability {
  slot: string;
  capacity: number;
  booked: number;
  remaining: number;
  soldOut: boolean;
}

export function computeSlotAvailability(
  date: string,
  slot: string,
  orders: PassData[],
  cart: CartItem[],
  capacity = C1_HOURLY_SLOT_CAPACITY
): SlotAvailability {
  let booked = 0;

  for (const ord of orders) {
    if (ord.status === 'cancelled' || ord.visitDate !== date) continue;
    for (const item of ord.items) {
      if (!item.key.startsWith('t-')) continue;
      const matchesSlot =
        !item.detail || item.detail.includes(slot) || item.detail === date;
      if (matchesSlot) booked += item.qty;
    }
  }

  for (const item of cart) {
    if (!item.key.startsWith('t-')) continue;
    if (item.detail && item.detail.startsWith(date) && item.detail.includes(slot)) {
      booked += item.qty;
    }
  }

  const remaining = Math.max(0, capacity - booked);
  return {
    slot,
    capacity,
    booked,
    remaining,
    soldOut: remaining === 0,
  };
}

