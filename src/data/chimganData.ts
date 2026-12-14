import type {
  LocalizedText,
  PaymentMethod,
  TicketItem,
  VendorRentalItem,
} from '../types';

export const L = (uz: string, en: string, ru: string): LocalizedText => ({ uz, en, ru });

export const RESTAURANT_PARTNER_URL =
  (import.meta.env.VITE_RESTAURANT_URL as string | undefined)?.trim() ||
  'https://chimgan-restaurant.example.com';

export const DEFAULT_TICKETS: TicketItem[] = [
  {
    id: 'std',
    slug: 'std',
    ico: '🚡',
    name: L('Standart', 'Standard', 'Стандарт'),
    desc: L(
      'Yuqoriga va pastga, umumiy kabina',
      'Round trip, shared cabin',
      'Туда и обратно, общая кабина'
    ),
    price: 180000,
    isActive: true,
  },
  {
    id: 'vip',
    slug: 'vip',
    ico: '💎',
    name: L('VIP kabina', 'VIP cabin', 'VIP кабина'),
    desc: L(
      'Shisha pol, alohida kabina, ustuvor chiqish',
      'Glass floor, private cabin, priority',
      'Стеклянный пол, отдельная кабина, приоритет'
    ),
    price: 450000,
    isActive: true,
  },
  {
    id: 'fam-budget',
    slug: 'fam-budget',
    ico: '🏡',
    name: L('Oilaviy byudjet', 'Family Budget', 'Семейный бюджет'),
    desc: L(
      '2 kattalar + 2 bola uchun tejamkor paket',
      'Budget-friendly pack for 2 adults + 2 kids',
      'Выгодный пакет для 2 взрослых + 2 детей'
    ),
    price: 480000,
    isActive: true,
  },
  {
    id: 'fam-pro',
    slug: 'fam-pro',
    ico: '👨‍👩‍👧‍👦',
    name: L('Oilaviy Premium', 'Family Premium', 'Семейный Премиум'),
    desc: L(
      '2 kattalar + 3 bola, navbatsiz VIP yo‘lak',
      '2 adults + 3 kids, fast-track lane',
      '2 взрослых + 3 детей, быстрый проход'
    ),
    price: 690000,
    isActive: true,
  },
];

export const DEFAULT_VENDOR_ITEMS: VendorRentalItem[] = [
  {
    id: 'demo-ski-1',
    vendorId: 'demo-vendor-1',
    vendorName: 'Chimgan Pro Ski',
    vendorPhone: '+998 90 555 11 22',
    title: L('Karving chang‘i to‘plami', 'Carving Ski Set', 'Карвинг лыжный комплект'),
    category: 'ski',
    price: 150000,
    sizes: ['S', 'M', 'L', 'XL'],
    imageUrl: 'https://images.unsplash.com/photo-1551524559-8af4e6624178?auto=format&fit=crop&w=600&q=75',
    isActive: true,
  },
  {
    id: 'demo-snb-1',
    vendorId: 'demo-vendor-1',
    vendorName: 'Chimgan Pro Ski',
    vendorPhone: '+998 90 555 11 22',
    title: L('All-Mountain Snowboard', 'All-Mountain Snowboard', 'Сноуборд All-Mountain'),
    category: 'snowboard',
    price: 170000,
    sizes: ['S', 'M', 'L', 'XL'],
    imageUrl: 'https://images.unsplash.com/photo-1522056615691-da7b8106c665?auto=format&fit=crop&w=600&q=75',
    isActive: true,
  },
  {
    id: 'demo-kit-1',
    vendorId: 'demo-vendor-2',
    vendorName: 'Alpine Gear Rent',
    vendorPhone: '+998 93 777 33 44',
    title: L('Qishki termo kurtka + shlem', 'Thermal Jacket + Helmet', 'Термо-куртка + шлем'),
    category: 'clothing',
    price: 85000,
    sizes: ['S', 'M', 'L', 'XL'],
    imageUrl: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=600&q=75',
    isActive: true,
  },
  {
    id: 'demo-ins-1',
    vendorId: 'demo-vendor-2',
    vendorName: 'Alpine Gear Rent',
    vendorPhone: '+998 93 777 33 44',
    title: L('Professional instruktor (1 soat)', 'Pro Ski Instructor (1h)', 'Профи инструктор (1 час)'),
    category: 'instructor',
    price: 350000,
    sizes: ['1h', '2h'],
    imageUrl: 'https://images.unsplash.com/photo-1605540436563-5bca919ae766?auto=format&fit=crop&w=600&q=75',
    isActive: true,
  },
];

export const RESTAURANT_GALLERY = [
  {
    title: L('3,309 m Panoramik Zal', '3,309 m Panoramic Hall', 'Панорамный зал 3 309 м'),
    desc: L(
      'Tog‘ cho‘qqilariga qaragan shisha devorli zamonaviy restoran.',
      'Floor-to-ceiling alpine windows overlooking the Chimgan ridge.',
      'Панорамные окна с видом на вершины Чимгана.'
    ),
    img: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=700&q=75',
  },
  {
    title: L('Milliy va Alp Taomlari', 'National & Alpine Cuisine', 'Национальная и альпийская кухня'),
    desc: L(
      'Issiq choyxona palovi, shashlik, raclette va qaynoq shokolad.',
      'Authentic Uzbek plov, chargrilled shashlik, Swiss raclette & hot cocoa.',
      'Чайханский плов, шашлык, альпийский раклет и горячий шоколад.'
    ),
    img: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=700&q=75',
  },
  {
    title: L('Ochiq Qishki Terrasa', 'Open Mountain Terrace', 'Открытая горная терраса'),
    desc: L(
      'Toza tog‘ havosida issiq ichimliklar bilan hordiq chiqaring.',
      'Warm fire-pit lounge at the summit station.',
      'Уютная терраса с видом на канатную дорогу.'
    ),
    img: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=700&q=75',
  },
];

export const PAY_METHODS: Exclude<PaymentMethod, 'Cash'>[] = [
  'Click',
  'Payme',
  'Uzcard / Humo',
  'Visa / Mastercard',
];

export const I18N = {
  uz: {
    brand: 'CHIMGAN SKYWAY',
    navOverview: 'Bosh sahifa',
    navTickets: 'Chipta',
    navRental: 'Prokat',
    navRestaurant: 'Restoran',
    navMyTickets: 'Mening chiptalarim',
    navVendor: 'Sotuvchi paneli',
    navAdmin: 'Admin panel',
    liveBadge: 'Jonli ob-havo va joylashuv',
    altitude: 'Balandlik',
    temp: 'Harorat',
    wind: 'Shamol',
    humidity: 'Namlik',
    cableCar: 'Kanatka',
    cableActive: 'Ochiq',
    locationTitle: 'Joylashuv (Bo‘stonliq, Chimyon)',
    openMap: 'Xaritada ochish',
    heroTitle: 'Chimgan Skyway — Tog‘ cho‘qqisiga raqamli sayohat',
    heroDesc:
      'Gondola C1 (10 o‘rinli, 60 kabina, 2,882 m), Quyi stansiya G1 (1,686 m), C7/C8 kreslo ko‘targichlar hamda Funcoaster & Zipline №2 yagona QR ekotizimi.',
    ctaBuyTicket: 'Chipta bo‘limi',
    ctaExplore: 'Batafsil ma’lumot',
    guideTitle: 'Saytdan qanday foydalaniladi?',
    guideCards: [
      {
        ico: '🚡',
        title: '1. Onlayn Chipta & Slot',
        desc: 'Sana va soat bo‘yicha kanatka sig‘imiga mos onlayn navbat va QR chipta oling.',
      },
      {
        ico: '⛷',
        title: '2. Ishonchli Prokat',
        desc: 'Admin tekshiruvidan o‘tgan sotuvchilardan chang‘i, snowboard va kiyimlarni qidirib toping.',
      },
      {
        ico: '🍽',
        title: '3. Tog‘ Restorani',
        desc: 'Chimyon majmuasidagi hamkor restoran menyusi va suratlari bilan tanishib, saytiga o‘ting.',
      },
      {
        ico: '▦',
        title: '4. Yagona QR Ruxsatnoma',
        desc: 'To‘lov tasdiqlangach QR chipta ochiladi — kassada 0.5s skaner qilinadi va darhol o‘tasiz.',
      },
    ],
    mountainInfoTitle: 'Tog‘ va Osma Yo‘l Haqida Haqiqiy Ma’lumot',
    mountainFacts: [
      { k: 'Quyi stansiya G1', v: '1,686 m (ko‘rinish maydonchasi)' },
      { k: 'Gondola C1 uzunligi', v: '2,882 m (Δ 858 m · ≈ 8 daq)' },
      { k: 'C1 kabinalar va sig‘im', v: '10 o‘rin · 60 kabina · 2,009.2/soat' },
      { k: 'C7 & Attraksionlar', v: 'C7 (1,500/soat), C8, Funcoaster, Zipline №2' },
    ],
    ticketsTitle: 'Onlayn Chiptalar (Mahalliy va Xalqaro)',
    ticketsSub:
      'Oilaviy byudjet va VIP tariflarni tanlang. Visa / Mastercard, Click, Payme va Uzcard/Humo qabul qilinadi.',
    date: 'Tashrif sanasi',
    qty: 'Chipta soni',
    total: 'Jami',
    addCart: 'Savatga qo‘shish',
    rentalTitle: 'Prokat Bozor (Tasdiqlangan Sotuvchilar)',
    rentalSub:
      'Sotuvchilar qo‘shgan chang‘i, snowboard, qishki kiyim va instruktorlarni qidiring.',
    searchPlaceholder: 'Qidirish (masalan: chang‘i, snowboard, kurtka)...',
    allCategories: 'Barchasi',
    size: 'O‘lcham',
    noRentalFound: 'Qidiruv bo‘yicha jihoz topilmadi.',
    restaurantTitle: 'Cho‘qqi Restorani (3,309 m)',
    restaurantSub:
      'Hamkor restoranimiz rasmlari va muhiti bilan tanishing. Buyurtma va stol band qilish uchun hamkor saytga o‘ting.',
    restaurantCta: 'Restoran saytiga o‘tish ↗',
    myTicketsTitle: 'Mening QR Chiptalarim',
    myTicketsSub:
      'Sotib olingan barcha chiptalaringiz va xavfsizlik geolokatsiyasi.',
    shareGeo: 'Geolokatsiyani yangilash (Prokat xavfsizligi)',
    geoShared: 'Geolokatsiya yangilandi',
    viewQr: 'QR kodni ochish',
    noTickets: 'Hozircha chiptalaringiz yo‘q.',
    cart: 'Savat',
    emptyCart: 'Savat bo‘sh.',
    remove: 'O‘chirish',
    checkout: 'To‘lash va QR olish',
    payDemo: 'To‘lash (Demo QR)',
    addedToast: 'Savatga qo‘shildi',
    authBtn: 'Kirish / Ro‘yxatdan o‘tish',
    save: 'PNG yuklab olish',
    close: 'Yopish',
    passTitle: 'Raqamli QR Ruxsatnoma',
  },
  en: {
    brand: 'CHIMGAN SKYWAY',
    navOverview: 'Home',
    navTickets: 'Tickets',
    navRental: 'Rental',
    navRestaurant: 'Restaurant',
    navMyTickets: 'My Tickets',
    navVendor: 'Vendor Portal',
    navAdmin: 'Admin Panel',
    liveBadge: 'Live Weather & Location',
    altitude: 'Altitude',
    temp: 'Temperature',
    wind: 'Wind',
    humidity: 'Humidity',
    cableCar: 'Cable Car',
    cableActive: 'Active',
    locationTitle: 'Location (Bostanliq, Chimgan)',
    openMap: 'Open in Maps',
    heroTitle: 'Chimgan Skyway — Digital Gateway to the Peak',
    heroDesc:
      '10-seat Gondola C1 (60 cabins, 2,882 m), Lower Station G1 (1,686 m), C7/C8 chairlifts, Funcoaster & Zipline #2 — unified digital resort platform.',
    ctaBuyTicket: 'Tickets',
    ctaExplore: 'Explore Specs',
    guideTitle: 'How the Platform Works',
    guideCards: [
      {
        ico: '🚡',
        title: '1. Online Tickets & Slots',
        desc: 'Reserve date & time-slot capacity tickets with dynamic QR confirmation.',
      },
      {
        ico: '⛷',
        title: '2. Verified Rentals',
        desc: 'Search skis, snowboards, and winter kits offered by Admin-approved vendors.',
      },
      {
        ico: '🍽',
        title: '3. Mountain Restaurant',
        desc: 'Preview our partner alpine restaurant gallery and jump directly to their booking site.',
      },
      {
        ico: '▦',
        title: '4. Dynamic QR Pass',
        desc: 'Verified by gate scanners in 0.5s after confirmed payment.',
      },
    ],
    mountainInfoTitle: 'Verified Engineering & Mountain Specs',
    mountainFacts: [
      { k: 'Lower Station G1', v: '1,686 m (gem-roof deck)' },
      { k: 'Gondola C1 Line', v: '2,882 m (Δ 858 m · ≈ 8 min)' },
      { k: 'C1 Cabins & Flow', v: '10-seat · 60 cabins · 2,009.2 pph' },
      { k: 'C7 & Attractions', v: 'C7 (1,500 pph), C8, Funcoaster, Zipline #2' },
    ],
    ticketsTitle: 'Online Tickets (Local & International)',
    ticketsSub:
      'Choose Family Budget or VIP tiers. Visa / Mastercard, Click, Payme & Uzcard/Humo accepted.',
    date: 'Visit Date',
    qty: 'Quantity',
    total: 'Total',
    addCart: 'Add to Cart',
    rentalTitle: 'Rental Marketplace (Approved Vendors)',
    rentalSub:
      'Search skis, snowboards, winter gear, and instructors added by verified vendors.',
    searchPlaceholder: 'Search (e.g. ski, snowboard, jacket)...',
    allCategories: 'All',
    size: 'Size',
    noRentalFound: 'No matching rental gear found.',
    restaurantTitle: 'Summit Restaurant (3,309 m)',
    restaurantSub:
      'Explore photos of our partner summit restaurant and open their dedicated website to book.',
    restaurantCta: 'Visit Restaurant Website ↗',
    myTicketsTitle: 'My QR Tickets',
    myTicketsSub: 'All purchased passes and rental safety geolocation.',
    shareGeo: 'Update Geolocation (Rental Safety)',
    geoShared: 'Geolocation updated',
    viewQr: 'Open QR Pass',
    noTickets: 'You have no tickets yet.',
    cart: 'Cart',
    emptyCart: 'Your cart is empty.',
    remove: 'Remove',
    checkout: 'Pay & Generate QR',
    payDemo: 'Pay (Demo QR)',
    addedToast: 'Added to cart',
    authBtn: 'Sign in / Register',
    save: 'Download PNG',
    close: 'Close',
    passTitle: 'Digital QR Pass',
  },
  ru: {
    brand: 'CHIMGAN SKYWAY',
    navOverview: 'Главная',
    navTickets: 'Билеты',
    navRental: 'Прокат',
    navRestaurant: 'Ресторан',
    navMyTickets: 'Мои билеты',
    navVendor: 'Кабинет продавца',
    navAdmin: 'Админ панель',
    liveBadge: 'Погода и локация онлайн',
    altitude: 'Высота',
    temp: 'Температура',
    wind: 'Ветер',
    humidity: 'Влажность',
    cableCar: 'Канатка',
    cableActive: 'Работает',
    locationTitle: 'Локация (Бостанлык, Чимган)',
    openMap: 'Открыть карту',
    heroTitle: 'Chimgan Skyway — Цифровой путь к вершине',
    heroDesc:
      '10-местная гондола C1 (60 кабин, 2 882 м), нижняя станция G1 (1 686 м), кресельные подъёмники C7/C8, Funcoaster и Зиплайн №2 в одной системе.',
    ctaBuyTicket: 'Билеты',
    ctaExplore: 'Подробнее',
    guideTitle: 'Как работает платформа',
    guideCards: [
      {
        ico: '🚡',
        title: '1. Онлайн-билеты и слоты',
        desc: 'Выбор даты и времени под реальную пропускную способность канатки.',
      },
      {
        ico: '⛷',
        title: '2. Проверенный прокат',
        desc: 'Поиск лыж, сноубордов и экипировки от продавцов, одобренных админом.',
      },
      {
        ico: '🍽',
        title: '3. Горный ресторан',
        desc: 'Галерея партнёрского ресторана в Чимгане и прямой переход на сайт.',
      },
      {
        ico: '▦',
        title: '4. Единый QR-пропуск',
        desc: 'После подтверждения оплаты сканируется на турникете за 0,5 с.',
      },
    ],
    mountainInfoTitle: 'Точные параметры горы и канатной дороги',
    mountainFacts: [
      { k: 'Нижняя станция G1', v: '1 686 м (смотровая площадка)' },
      { k: 'Длина Гондолы C1', v: '2 882 м (Δ 858 м · ≈ 8 мин)' },
      { k: 'Кабины и поток C1', v: '10 мест · 60 кабин · 2 009,2 чел/ч' },
      { k: 'C7 и аттракционы', v: 'C7 (1 500 чел/ч), C8, Funcoaster, Зиплайн №2' },
    ],
    ticketsTitle: 'Онлайн-билеты',
    ticketsSub:
      'Тарифы Семейный бюджет и VIP. Принимаются Visa / Mastercard, Click, Payme и Uzcard/Humo.',
    date: 'Дата визита',
    qty: 'Количество',
    total: 'Итого',
    addCart: 'В корзину',
    rentalTitle: 'Маркетплейс проката',
    rentalSub:
      'Ищите лыжи, сноуборды, одежду и инструкторов от проверенных продавцов.',
    searchPlaceholder: 'Поиск (лыжи, сноуборд, куртка)...',
    allCategories: 'Все',
    size: 'Размер',
    noRentalFound: 'Снаряжение по запросу не найдено.',
    restaurantTitle: 'Ресторан на вершине (3 309 м)',
    restaurantSub:
      'Посмотрите фото партнёрского ресторана и перейдите на его сайт.',
    restaurantCta: 'Перейти на сайт ресторана ↗',
    myTicketsTitle: 'Мои QR-билеты',
    myTicketsSub: 'Все ваши купленные билеты и геолокация безопасности.',
    shareGeo: 'Обновить геолокацию (безопасность проката)',
    geoShared: 'Геолокация обновлена',
    viewQr: 'Открыть QR',
    noTickets: 'У вас пока нет билетов.',
    cart: 'Корзина',
    emptyCart: 'Корзина пуста.',
    remove: 'Удалить',
    checkout: 'Оплатить и получить QR',
    payDemo: 'Оплатить (Демо QR)',
    addedToast: 'Добавлено в корзину',
    authBtn: 'Войти / Регистрация',
    save: 'Скачать PNG',
    close: 'Закрыть',
    passTitle: 'Цифровой QR-пропуск',
  },
} as const;

export const fmtUzs = (n: number): string =>
  `${n.toLocaleString('ru-RU').replace(/\u00a0/g, ' ')} UZS`;
