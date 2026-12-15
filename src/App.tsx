import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPortal } from './components/AdminPortal';
import { AuthPage } from './components/AuthPage';
import { CartDrawer } from './components/CartDrawer';
import { LandingSection } from './components/LandingSection';
import { MyTicketsSection } from './components/MyTicketsSection';
import { Navbar } from './components/Navbar';
import { ProfilePage } from './components/ProfilePage';
import { QrPassModal } from './components/QrPassModal';
import { RentalMarketplace } from './components/RentalMarketplace';
import { RestaurantSection } from './components/RestaurantSection';
import { TicketsSection } from './components/TicketsSection';
import { VendorPortal } from './components/VendorPortal';
import {
  DEFAULT_TICKETS,
  DEFAULT_VENDOR_ITEMS,
  I18N,
} from './data/chimganData';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  checkRateLimit,
  generateSafeQrToken,
  isValidUuid,
  sanitizeText,
  validateDateString,
  validateQrToken,
} from './lib/validation';
import { fetchChimganWeather, getInitialWeather } from './lib/weather';
import { C1_HOURLY_SLOT_CAPACITY } from './lib/projectData';
import {
  calculateOrderSplit,
  generateGatewayTxRef,
  getGatewayCheckoutInfo,
} from './lib/payments';
import { verifyAndConsumeTicket, type TurnstileVerdict } from './lib/turnstile';
import type {
  CartItem,
  Lang,
  LiveWeather,
  NavSection,
  OrderStatus,
  PassData,
  PaymentMethod,
  PaymentSettings,
  TicketItem,
  UserProfile,
  VendorPaymentRecord,
  VendorRentalItem,
} from './types';

export function App() {
  const [lang, setLang] = useState<Lang>('uz');
  const [section, setSection] = useState<NavSection>('overview');
  const [sectionHistory, setSectionHistory] = useState<NavSection[]>([]);

  const navigateTo = useCallback((next: NavSection) => {
    setSection((prev) => {
      if (prev !== next) {
        setSectionHistory((h) => [...h.slice(-15), prev]);
      }
      return next;
    });
  }, []);

  const goBack = useCallback(() => {
    setSectionHistory((h) => {
      if (h.length === 0) {
        setSection((prev) => (prev === 'overview' ? prev : 'overview'));
        return h;
      }
      const prev = h[h.length - 1];
      setSection(prev);
      return h.slice(0, -1);
    });
  }, []);
  const [weather, setWeather] = useState<LiveWeather>(() => getInitialWeather());
  const refreshWeather = useCallback(() => {
    void fetchChimganWeather().then(setWeather);
  }, []);

  const [tickets, setTickets] = useState<TicketItem[]>(() => {
    try {
      const saved = localStorage.getItem('skyway_tickets');
      if (saved) return JSON.parse(saved) as TicketItem[];
    } catch {
      // ignore
    }
    return DEFAULT_TICKETS;
  });
  const [ticketsPageBg, setTicketsPageBg] = useState<string>(() => {
    try {
      return localStorage.getItem('skyway_tickets_page_bg') || '';
    } catch {
      return '';
    }
  });
  const [officialOpeningDate, setOfficialOpeningDate] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('skyway_opening_date_v1');
      return saved || null;
    } catch {
      return null;
    }
  });
  const [slotCapacity, setSlotCapacity] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('skyway_slot_capacity_v1'));
      return Number.isFinite(saved) && saved >= 1 ? saved : C1_HOURLY_SLOT_CAPACITY;
    } catch {
      return C1_HOURLY_SLOT_CAPACITY;
    }
  });
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings>(() => {
    try {
      const saved = localStorage.getItem('skyway_payment_settings');
      if (saved) return JSON.parse(saved) as PaymentSettings;
    } catch {
      // ignore
    }
    return {
      cardNumber: '8600 1204 8899 4412',
      cardHolder: 'CHIMGAN SKYWAY MCHJ',
      clickServiceId: '',
      paymeMerchantId: '',
    };
  });
  const [rentalItems, setRentalItems] = useState<VendorRentalItem[]>(DEFAULT_VENDOR_ITEMS);
  const [users, setUsers] = useState<UserProfile[]>(() => {
    try {
      const saved = localStorage.getItem('skyway_users');
      if (saved) return JSON.parse(saved) as UserProfile[];
    } catch {
      // ignore
    }
    return [
      {
        id: 'admin-bayturganov',
        email: 'bayturganov@chimgan.uz',
        fullName: 'Bayturganov (Admin)',
        phone: '+998 90 100 00 01',
        birthDate: '1995-01-09',
        role: 'admin',
        vendorStatus: 'none',
        vendorCategory: '',
        vendorBio: '',
        subscriptionPaid: true,
      },
      {
        id: 'demo-customer-1',
        email: 'user@chimgan.uz',
        fullName: 'Azizbek Haridor',
        phone: '+998 90 123 45 67',
        birthDate: '1999-05-15',
        role: 'customer',
        vendorStatus: 'none',
        vendorCategory: '',
        vendorBio: '',
        subscriptionPaid: false,
      },
      {
        id: 'demo-vendor-1',
        email: 'vendor@chimgan.uz',
        fullName: 'Chimgan Pro Ski',
        phone: '+998 90 555 11 22',
        birthDate: '1995-08-20',
        role: 'vendor',
        vendorStatus: 'approved',
        vendorCategory: 'ski',
        vendorBio: 'Chang‘i va snowboard prokat beraman',
        activationCode: 'VND-778899',
        subscriptionPaid: true,
      },
      {
        id: 'demo-vendor-pending',
        email: 'newvendor@gmail.com',
        fullName: 'Sardor (Yangi Sotuvchi)',
        phone: '+998 93 444 55 66',
        birthDate: '1997-11-04',
        role: 'vendor',
        vendorStatus: 'pending',
        vendorCategory: 'clothing',
        vendorBio: 'Qishki kurtka va shlemlarni prokat beraman',
        subscriptionPaid: false,
      },
    ];
  });
  const [orders, setOrders] = useState<PassData[]>(() => {
    try {
      const saved = localStorage.getItem('skyway_orders');
      return saved ? (JSON.parse(saved) as PassData[]) : [];
    } catch {
      return [];
    }
  });
  const [vendorPayments, setVendorPayments] = useState<VendorPaymentRecord[]>(() => {
    try {
      const saved = localStorage.getItem('skyway_vendor_payments');
      return saved ? (JSON.parse(saved) as VendorPaymentRecord[]) : [];
    } catch {
      return [];
    }
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedPayMethod, setSelectedPayMethod] = useState<PaymentMethod>('Click');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activePass, setActivePass] = useState<PassData | null>(null);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('skyway_active_user_v1');
      return saved ? (JSON.parse(saved) as UserProfile) : null;
    } catch {
      return null;
    }
  });
  const [currentGeo, setCurrentGeo] = useState<{
    lat: number;
    lng: number;
    updatedAt: string;
  } | null>(null);

  const [toastMsg, setToastMsg] = useState('');
  const [toastOn, setToastOn] = useState(false);
  const toastTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastOn(true);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastOn(false), 2200);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem('skyway_tickets', JSON.stringify(tickets));
    } catch {
      // ignore
    }
  }, [tickets]);

  useEffect(() => {
    try {
      localStorage.setItem('skyway_tickets_page_bg', ticketsPageBg);
    } catch {
      // ignore
    }
  }, [ticketsPageBg]);

  useEffect(() => {
    try {
      localStorage.setItem('skyway_payment_settings', JSON.stringify(paymentSettings));
    } catch {
      // ignore
    }
  }, [paymentSettings]);

  useEffect(() => {
    try {
      localStorage.setItem('skyway_users', JSON.stringify(users));
    } catch {
      // ignore
    }
  }, [users]);

  useEffect(() => {
    try {
      localStorage.setItem('skyway_orders', JSON.stringify(orders));
    } catch {
      // ignore
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem('skyway_vendor_payments', JSON.stringify(vendorPayments));
    } catch {
      // ignore
    }
  }, [vendorPayments]);

  useEffect(() => {
    try {
      if (user) {
        localStorage.setItem('skyway_active_user_v1', JSON.stringify(user));
      } else {
        localStorage.removeItem('skyway_active_user_v1');
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    refreshWeather();
    const timer = window.setInterval(refreshWeather, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [refreshWeather]);

  // Leave Auth view automatically once authenticated (e.g., OAuth callback)
  useEffect(() => {
    if (user && section === 'auth') {
      setSection(
        user.role === 'admin'
          ? 'admin-portal'
          : user.role === 'vendor'
            ? 'vendor-portal'
            : 'tickets'
      );
    }
  }, [user, section]);

  const syncFromSupabase = useCallback(async (currentUser: UserProfile | null) => {
    if (!supabase || !isSupabaseConfigured) return;
    setLoadingOrders(true);
    try {
      const { data: tRows } = await supabase
        .from('ticket_types')
        .select('*')
        .order('price_uzs', { ascending: true });
      if (tRows && tRows.length > 0) {
        setTickets(
          tRows.map((r) => ({
            id: r.id as string,
            slug: r.slug as string,
            ico: r.ico as string,
            name: {
              uz: r.name_uz as string,
              en: r.name_en as string,
              ru: r.name_ru as string,
            },
            desc: {
              uz: r.desc_uz as string,
              en: r.desc_en as string,
              ru: r.desc_ru as string,
            },
            price: Number(r.price_uzs),
            iconImage: (r.icon_image as string | undefined) || undefined,
            bgImage: (r.bg_image as string | undefined) || undefined,
            isActive: Boolean(r.is_active),
          }))
        );
      }

      const { data: rRows } = await supabase
        .from('rental_items')
        .select('*')
        .order('created_at', { ascending: false });
      if (rRows && rRows.length > 0) {
        setRentalItems(
          rRows.map((r) => ({
            id: r.id as string,
            vendorId: r.vendor_id as string,
            title: {
              uz: r.title_uz as string,
              en: r.title_en as string,
              ru: r.title_ru as string,
            },
            category: r.category as VendorRentalItem['category'],
            price: Number(r.price_uzs),
            sizes: (r.sizes as string[]) ?? ['S', 'M', 'L', 'XL'],
            imageUrl: (r.image_url as string) ?? '',
            isActive: Boolean(r.is_active),
          }))
        );
      }

      if (!currentUser) return;

      const { data: oRows } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false });

      if (oRows && oRows.length > 0) {
        const dbMapped: PassData[] = oRows.map((o) => {
          const totalNum = Number(o.total_uzs);
          const fallbackSplit = calculateOrderSplit(totalNum);
          return {
            id: o.qr_token as string,
            dateLabel: `${o.visit_date} · ${o.payment_method}`,
            visitDate: o.visit_date as string,
            paymentMethod: o.payment_method as PaymentMethod,
            items: (o.items as CartItem[]) ?? [],
            total: totalNum,
            grossAmount:
              typeof o.gross_amount === 'number' && o.gross_amount > 0
                ? Number(o.gross_amount)
                : fallbackSplit.grossAmount,
            platformFeeUzs:
              typeof o.platform_fee_uzs === 'number' && o.platform_fee_uzs >= 0
                ? Number(o.platform_fee_uzs)
                : fallbackSplit.platformFeeUzs,
            partnerNetUzs:
              typeof o.partner_net_uzs === 'number' && o.partner_net_uzs >= 0
                ? Number(o.partner_net_uzs)
                : fallbackSplit.partnerNetUzs,
            gatewayMode:
              o.gateway_mode === 'live' ? 'live' : 'sandbox',
            paymentRef: (o.payment_provider_ref as string | undefined) ?? undefined,
            paidAt: (o.paid_at as string | undefined) ?? undefined,
            status: o.status as OrderStatus,
            savedToDb: true,
            customerLat:
              typeof o.customer_lat === 'number' ? o.customer_lat : undefined,
            customerLng:
              typeof o.customer_lng === 'number' ? o.customer_lng : undefined,
            locationUpdatedAt: (o.location_updated_at as string | undefined) ?? undefined,
            vendorId: (o.vendor_id as string | undefined) ?? undefined,
            createdAt: o.created_at as string,
          };
        });
        // Merge DB orders with any locally saved orders so tickets never disappear
        setOrders((prev) => {
          const dbIds = new Set(dbMapped.map((d) => d.id));
          const localOnly = prev.filter((p) => !dbIds.has(p.id));
          return [...dbMapped, ...localOnly];
        });
      }

      if (currentUser.role === 'admin') {
        const { data: pRows } = await supabase
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: false });
        if (pRows) {
          setUsers(
            pRows.map((p) => ({
              id: p.id as string,
              email: p.email as string,
              fullName: (p.full_name as string) ?? '',
              phone: (p.phone as string) ?? '',
              birthDate: (p.birth_date as string) ?? '',
              avatarUrl: (p.avatar_url as string | undefined) || undefined,
              role: p.role as UserProfile['role'],
              vendorStatus: p.vendor_status as UserProfile['vendorStatus'],
              vendorCategory: (p.vendor_category as string) ?? '',
              vendorBio: (p.vendor_bio as string) ?? '',
              activationCode: (p.activation_code as string | undefined) ?? undefined,
              subscriptionPaid: Boolean(p.subscription_paid),
              createdAt: p.created_at as string,
            }))
          );
        }

        const { data: vpRows } = await supabase
          .from('vendor_payments')
          .select('*')
          .order('created_at', { ascending: false });
        if (vpRows) {
          setVendorPayments(
            vpRows.map((vp) => ({
              id: vp.id as string,
              vendorId: vp.vendor_id as string,
              amountUsd: Number(vp.amount_usd),
              paymentMethod: vp.payment_method as PaymentMethod,
              qrRef: vp.qr_ref as string,
              status: vp.status as VendorPaymentRecord['status'],
              createdAt: vp.created_at as string,
            }))
          );
        }
      }
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;

    const loadSessionUser = async (
      uid: string,
      email: string,
      meta?: Record<string, unknown>
    ) => {
      const { data } = await supabase!
        .from('profiles')
        .select('*')
        .eq('id', uid)
        .maybeSingle();

      // Restore cached avatar / profile details saved per email across logouts
      let cached: Partial<UserProfile> = {};
      try {
        const raw = localStorage.getItem('skyway_profile_cache_v1');
        if (raw) {
          const map = JSON.parse(raw) as Record<string, Partial<UserProfile>>;
          cached = map[email.toLowerCase()] ?? {};
        }
      } catch {
        // ignore
      }

      const given = (meta?.given_name as string | undefined) || '';
      const family = (meta?.family_name as string | undefined) || '';
      const combinedName = `${given} ${family}`.trim();
      const metaName =
        (meta?.full_name as string | undefined) ||
        (meta?.name as string | undefined) ||
        combinedName ||
        '';
      const metaAvatar =
        (meta?.avatar_url as string | undefined) ||
        (meta?.picture as string | undefined) ||
        undefined;

      const profile: UserProfile = data
        ? {
            id: data.id as string,
            email: data.email as string,
            fullName:
              (data.full_name as string) || cached.fullName || metaName || '',
            phone: (data.phone as string) || cached.phone || '',
            birthDate: (data.birth_date as string) || cached.birthDate || '',
            avatarUrl:
              (data.avatar_url as string | undefined) ||
              cached.avatarUrl ||
              metaAvatar,
            role: data.role as UserProfile['role'],
            vendorStatus: data.vendor_status as UserProfile['vendorStatus'],
            vendorCategory: (data.vendor_category as string) ?? '',
            vendorBio: (data.vendor_bio as string) ?? '',
            activationCode: (data.activation_code as string | undefined) ?? undefined,
            subscriptionPaid: Boolean(data.subscription_paid),
          }
        : {
            id: uid,
            email,
            fullName: cached.fullName || metaName || '',
            phone: cached.phone || '',
            birthDate: cached.birthDate || '',
            avatarUrl: cached.avatarUrl || metaAvatar,
            role: 'customer',
            vendorStatus: 'none',
            vendorCategory: '',
            vendorBio: '',
            subscriptionPaid: false,
          };

      // Persist OAuth name/avatar into Supabase profile if missing
      if (data && ((!data.full_name && metaName) || (!data.avatar_url && metaAvatar))) {
        try {
          await supabase!
            .from('profiles')
            .update({
              full_name: (data.full_name as string) || metaName || '',
              avatar_url: (data.avatar_url as string) || metaAvatar || '',
            })
            .eq('id', uid);
        } catch {
          // ignore
        }
      }

      setUser(profile);
      void syncFromSupabase(profile);
    };

    // Detect OAuth redirect error parameters cleanly
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(
      window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
    );
    const oauthErrDesc =
      searchParams.get('error_description') || hashParams.get('error_description');
    if (oauthErrDesc) {
      showToast(decodeURIComponent(oauthErrDesc));
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    void syncFromSupabase(null);

    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      if (u) {
        void loadSessionUser(
          u.id,
          u.email ?? '',
          u.user_metadata as Record<string, unknown> | undefined
        );
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const u = session?.user;
      if (u) {
        void loadSessionUser(
          u.id,
          u.email ?? '',
          u.user_metadata as Record<string, unknown> | undefined
        );
      } else if (event === 'SIGNED_OUT') {
        setUser((prev) => (prev && isValidUuid(prev.id) ? null : prev));
      }
    });

    return () => sub.subscription.unsubscribe();
  }, [syncFromSupabase]);

  const handleShareGeolocation = useCallback(
    async (lat: number, lng: number) => {
      const updatedAt = new Date().toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
      });
      setCurrentGeo({ lat, lng, updatedAt });
      setOrders((prev) =>
        prev.map((o) => ({
          ...o,
          customerLat: lat,
          customerLng: lng,
          locationUpdatedAt: new Date().toISOString(),
        }))
      );
      if (supabase && isSupabaseConfigured && user && isValidUuid(user.id)) {
        try {
          await supabase
            .from('orders')
            .update({
              customer_lat: lat,
              customer_lng: lng,
              location_updated_at: new Date().toISOString(),
            })
            .eq('user_id', user.id);
        } catch {
          // ignore if orders.customer_lat migration hasn't been run yet
        }
      }
    },
    [user]
  );

  // Automatic geolocation watch when user is signed in (100% live coordinates)
  useEffect(() => {
    if (!user || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        void handleShareGeolocation(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        // Silent fallback until user explicitly enables Location permission
      },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [user, handleShareGeolocation]);

  const visibleRentalItems = useMemo(() => {
    const blockedOrUnpaid = new Set(
      users
        .filter(
          (u) =>
            u.role === 'vendor' &&
            (u.vendorStatus === 'blocked' || !u.subscriptionPaid)
        )
        .map((u) => u.id)
    );
    return rentalItems.filter((item) => !blockedOrUnpaid.has(item.vendorId));
  }, [rentalItems, users]);

  // Gate Cart behind login & block Admin from buying!
  const handleAddItem = (item: CartItem) => {
    if (!user) {
      showToast('Savatga qo‘shish uchun avval tizimga kiring!');
      setSection('auth');
      return;
    }
    if (user.role === 'admin') {
      showToast('Xavfsizlik: Admin chipta yoki mahsulot sotib ololmaydi.');
      return;
    }

    setCart((prev) => {
      const existing = prev.find((i) => i.key === item.key);
      if (existing) {
        return prev.map((i) =>
          i.key === item.key ? { ...i, qty: i.qty + item.qty } : i
        );
      }
      return [...prev, item];
    });
    showToast(I18N[lang].addedToast);
  };

  const handleCheckout = async () => {
    if (!user) {
      setDrawerOpen(false);
      setSection('auth');
      return;
    }
    if (user.role === 'admin') {
      showToast('Xavfsizlik: Admin buyurtma bera olmaydi.');
      setDrawerOpen(false);
      return;
    }
    if (cart.length === 0) return;
    if (!checkRateLimit('checkout', 5, 10000)) {
      showToast('Iltimos, biroz kuting.');
      return;
    }

    const token = generateSafeQrToken('CHS');
    if (!validateQrToken(token)) return;

    const firstTicket = cart.find((i) => i.key.startsWith('t-'));
    const rawDetail = firstTicket?.detail || new Date().toISOString().slice(0, 10);
    const rawDate = rawDetail.slice(0, 10);
    const visitDate = validateDateString(rawDate).value;
    const slotMatch = rawDetail.includes('·') ? rawDetail.split('·')[1]?.trim() : '';
    const paymentMethod = selectedPayMethod;
    const totalUzs = cart.reduce((acc, i) => acc + i.price * i.qty, 0);
    const split = calculateOrderSplit(totalUzs);
    const gatewayInfo = getGatewayCheckoutInfo(
      paymentMethod,
      totalUzs,
      token,
      paymentSettings
    );
    const txRef = generateGatewayTxRef(paymentMethod);
    const vendorId = cart.find((i) => i.vendorId)?.vendorId;

    let lat = currentGeo?.lat;
    let lng = currentGeo?.lng;
    if (lat === undefined && navigator.geolocation) {
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            lat = pos.coords.latitude;
            lng = pos.coords.longitude;
            resolve();
          },
          () => resolve(),
          { timeout: 3000 }
        );
      });
    }

    let savedToDb = false;
    if (supabase && isSupabaseConfigured && isValidUuid(user.id)) {
      setSubmitting(true);
      try {
        const sanitizedItems = cart.map((item) => ({
          key: sanitizeText(item.key, 64).replace(/[^A-Za-z0-9:_-]/g, ''),
          name: item.name,
          detail: item.detail ? sanitizeText(item.detail, 64) : undefined,
          price: item.price,
          qty: item.qty,
          vendorId: item.vendorId,
          isRental: item.isRental,
        }));

        const safeVendorUuid =
          vendorId && isValidUuid(vendorId) ? vendorId : null;

        const baseOrderPayload = {
          user_id: user.id,
          items: sanitizedItems,
          total_uzs: totalUzs,
          visit_date: visitDate,
          qr_token: token,
          payment_method: paymentMethod,
          status: 'pending',
        };

        let { error } = await supabase.from('orders').insert({
          ...baseOrderPayload,
          vendor_id: safeVendorUuid,
          customer_lat: lat ?? null,
          customer_lng: lng ?? null,
          location_updated_at: lat !== undefined ? new Date().toISOString() : null,
          gross_amount: split.grossAmount,
          platform_fee_uzs: split.platformFeeUzs,
          partner_net_uzs: split.partnerNetUzs,
          gateway_mode: gatewayInfo.mode,
          payment_provider_ref: txRef,
        });

        if (error && error.message.toLowerCase().includes('schema cache')) {
          const retry = await supabase.from('orders').insert(baseOrderPayload);
          error = retry.error;
        }

        if (error) {
          showToast(error.message);
          setSubmitting(false);
          return;
        }
        savedToDb = true;
      } finally {
        setSubmitting(false);
      }
    }

    const newPass: PassData = {
      id: token,
      dateLabel: slotMatch
        ? `${visitDate} (${slotMatch}) · ${paymentMethod}`
        : `${visitDate} · ${paymentMethod}`,
      visitDate,
      paymentMethod,
      items: cart,
      total: totalUzs,
      grossAmount: split.grossAmount,
      platformFeeUzs: split.platformFeeUzs,
      partnerNetUzs: split.partnerNetUzs,
      gatewayMode: gatewayInfo.mode,
      paymentRef: txRef,
      status: 'pending',
      savedToDb,
      customerLat: lat,
      customerLng: lng,
      customerName: user.fullName || user.email,
      customerPhone: user.phone,
      vendorId,
    };

    setOrders((prev) => [newPass, ...prev]);
    setActivePass(newPass);
    setDrawerOpen(false);
    setCart([]);
    showToast(
      paymentMethod === 'Cash'
        ? 'Buyurtma yaratildi — Kassada to‘lang va QR kodingizni oching!'
        : 'Buyurtma yaratildi — To‘lov tasdiqlangach kirish QR kodi ochiladi!'
    );
  };

  const handleConfirmOrderPayment = async (qrToken: string) => {
    const paidAt = new Date().toISOString();
    const targetOrder = orders.find((o) => o.id === qrToken) ?? activePass;
    const providerRef =
      targetOrder?.paymentRef ||
      generateGatewayTxRef(targetOrder?.paymentMethod ?? 'Click');
    const mode = targetOrder?.gatewayMode ?? 'sandbox';

    if (supabase && isSupabaseConfigured && user && isValidUuid(user.id)) {
      const { error: rpcErr } = await supabase.rpc('confirm_order_payment', {
        p_qr_token: qrToken,
        p_provider_ref: providerRef,
        p_gateway_mode: mode,
      });

      if (rpcErr) {
        await supabase
          .from('orders')
          .update({ status: 'paid' })
          .eq('qr_token', qrToken)
          .eq('status', 'pending');
      }
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === qrToken
          ? { ...o, status: 'paid', paymentRef: o.paymentRef ?? providerRef, paidAt }
          : o
      )
    );
    setActivePass((prev) =>
      prev && prev.id === qrToken
        ? { ...prev, status: 'paid', paymentRef: prev.paymentRef ?? providerRef, paidAt }
        : prev
    );
    showToast('To‘lov tasdiqlandi! Kirish QR kodi faollashtirildi.');
  };

  // Vendor actions
  const handleVerifyActivationCode = (code: string) => {
    if (!user) return false;
    return Boolean(
      user.activationCode &&
        user.activationCode.toUpperCase() === code.toUpperCase()
    );
  };

  const handleSubmitVendorPayment = async (
    method: PaymentMethod,
    qrRef: string
  ) => {
    if (!user) return;
    const status = method === 'Cash' ? 'cash_pending' : 'pending';
    const rec: VendorPaymentRecord = {
      id: `vp-${Date.now()}`,
      vendorId: user.id,
      vendorEmail: user.email,
      amountUsd: 3.98,
      paymentMethod: method,
      qrRef,
      status,
      createdAt: new Date().toISOString(),
    };
    setVendorPayments((prev) => [rec, ...prev]);

    if (supabase && isSupabaseConfigured && isValidUuid(user.id)) {
      try {
        await supabase.from('vendor_payments').insert({
          vendor_id: user.id,
          amount_usd: 3.98,
          payment_method: method,
          qr_ref: qrRef,
          status,
        });
      } catch {
        // local state already saved; avoid blocking vendor flow on network/RLS glitch
      }
    }
  };

  const handleConfirmQrPayment = async (qrRef: string) => {
    if (!user) return;
    setVendorPayments((prev) =>
      prev.map((p) => (p.qrRef === qrRef ? { ...p, status: 'paid' } : p))
    );
    setUser((u) =>
      u ? { ...u, vendorStatus: 'approved', subscriptionPaid: true } : u
    );
    setUsers((prev) =>
      prev.map((u) =>
        u.id === user.id
          ? { ...u, vendorStatus: 'approved', subscriptionPaid: true }
          : u
      )
    );
    if (supabase && isSupabaseConfigured && isValidUuid(user.id)) {
      try {
        await supabase
          .from('vendor_payments')
          .update({ status: 'paid' })
          .eq('qr_ref', qrRef);
        await supabase
          .from('profiles')
          .update({ subscription_paid: true })
          .eq('id', user.id);
      } catch {
        // local unlock still succeeds
      }
    }
    showToast('To‘lov tasdiqlandi! Sotuvchi kabineti ochildi.');
  };

  const handleAddRentalItem = async (
    item: Omit<VendorRentalItem, 'id' | 'vendorId' | 'vendorName' | 'vendorPhone'>
  ) => {
    if (!user) return;
    const newItem: VendorRentalItem = {
      ...item,
      id: `ri-${Date.now()}`,
      vendorId: user.id,
      vendorName: user.fullName || user.email,
      vendorPhone: user.phone,
    };
    setRentalItems((prev) => [newItem, ...prev]);

    if (supabase && isSupabaseConfigured && isValidUuid(user.id)) {
      try {
        await supabase.from('rental_items').insert({
          vendor_id: user.id,
          title_uz: item.title.uz,
          title_en: item.title.en,
          title_ru: item.title.ru,
          category: item.category,
          price_uzs: item.price,
          sizes: item.sizes,
          image_url: item.imageUrl,
          is_active: true,
        });
        void syncFromSupabase(user);
      } catch {
        // keep optimistic local item
      }
    }
  };

  const handleDeleteRentalItem = async (id: string) => {
    setRentalItems((prev) => prev.filter((i) => i.id !== id));
    if (supabase && isSupabaseConfigured && isValidUuid(id)) {
      try {
        await supabase.from('rental_items').delete().eq('id', id);
      } catch {
        // ignore
      }
    }
  };

  // Admin actions
  const handleVerifyAndConsumeTicket = async (
    qrTokenRaw: string
  ): Promise<TurnstileVerdict> => {
    const verdict = await verifyAndConsumeTicket({
      qrTokenRaw,
      orders,
      supabase,
      isSupabaseConfigured,
    });
    if (verdict.verdict === 'GRANTED') {
      setOrders((prev) =>
        prev.map((o) =>
          o.id.toUpperCase() === verdict.qrToken
            ? { ...o, status: 'used' }
            : o
        )
      );
      showToast(`✓ TASDIQLANDI: ${verdict.qrToken}`);
    } else {
      showToast(`✕ ${verdict.title}`);
    }
    return verdict;
  };

  const handleUpdateOrderStatus = async (qrToken: string, status: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === qrToken ? { ...o, status } : o))
    );
    if (supabase && isSupabaseConfigured) {
      await supabase.from('orders').update({ status }).eq('qr_token', qrToken);
    }
    showToast(`QR ${qrToken} holati: ${status}`);
  };

  const handleAddTicketType = async (tk: Omit<TicketItem, 'id'>) => {
    const newTk: TicketItem = { ...tk, id: `tk-${Date.now()}` };
    setTickets((prev) => [...prev, newTk]);
    if (supabase && isSupabaseConfigured) {
      const payload = {
        slug: tk.slug,
        ico: tk.ico,
        name_uz: tk.name.uz,
        name_en: tk.name.en,
        name_ru: tk.name.ru,
        desc_uz: tk.desc.uz,
        desc_en: tk.desc.en,
        desc_ru: tk.desc.ru,
        price_uzs: tk.price,
        is_active: true,
      };
      const { error } = await supabase.from('ticket_types').insert({
        ...payload,
        icon_image: tk.iconImage ?? '',
        bg_image: tk.bgImage ?? '',
      });
      if (error && error.message.toLowerCase().includes('schema cache')) {
        await supabase.from('ticket_types').insert(payload);
      }
      void syncFromSupabase(user);
    }
  };

  const handleUpdateTicketIcon = async (id: string, iconImage: string) => {
    setTickets((prev) =>
      prev.map((tk) => (tk.id === id ? { ...tk, iconImage } : tk))
    );
    if (supabase && isSupabaseConfigured) {
      try {
        await supabase
          .from('ticket_types')
          .update({ icon_image: iconImage })
          .eq('id', id);
      } catch {
        // ignore if icon_image column hasn't been added yet
      }
    }
  };

  const handleUpdateTicketBg = async (id: string, bgImage: string) => {
    setTickets((prev) =>
      prev.map((tk) => (tk.id === id ? { ...tk, bgImage } : tk))
    );
    if (supabase && isSupabaseConfigured) {
      try {
        await supabase
          .from('ticket_types')
          .update({ bg_image: bgImage })
          .eq('id', id);
      } catch {
        // ignore if bg_image column hasn't been added yet
      }
    }
  };

  const handleUpdateTicketsPageBg = (bgImage: string) => {
    setTicketsPageBg(bgImage);
  };

  const handleUpdateOpeningSettings = (
    openingDate: string | null,
    capacity: number
  ) => {
    setOfficialOpeningDate(openingDate);
    setSlotCapacity(capacity);
    try {
      if (openingDate) {
        localStorage.setItem('skyway_opening_date_v1', openingDate);
      } else {
        localStorage.removeItem('skyway_opening_date_v1');
      }
      localStorage.setItem('skyway_slot_capacity_v1', String(capacity));
    } catch {
      // ignore
    }
  };

  const handleUpdateTicketPrice = async (id: string, price: number) => {
    setTickets((prev) =>
      prev.map((tk) => (tk.id === id ? { ...tk, price } : tk))
    );
    if (supabase && isSupabaseConfigured && isValidUuid(id)) {
      try {
        await supabase
          .from('ticket_types')
          .update({ price_uzs: price })
          .eq('id', id);
      } catch {
        // ignore
      }
    }
  };

  const handleUpdateCartQty = (idx: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item, i) =>
          i === idx ? { ...item, qty: Math.min(20, item.qty + delta) } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const handleDeleteTicketType = async (id: string) => {
    setTickets((prev) => prev.filter((t) => t.id !== id));
    if (supabase && isSupabaseConfigured) {
      await supabase.from('ticket_types').delete().eq('id', id);
    }
  };

  const handleApproveVendor = async (vendorId: string, code: string) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === vendorId
          ? { ...u, vendorStatus: 'approved', activationCode: code }
          : u
      )
    );
    if (supabase && isSupabaseConfigured && isValidUuid(vendorId)) {
      try {
        await supabase
          .from('profiles')
          .update({ vendor_status: 'approved', activation_code: code })
          .eq('id', vendorId);
      } catch {
        // ignore
      }
    }
    showToast(`Sotuvchi tasdiqlandi! Maxsus kod: ${code}`);
  };

  const handleBlockVendor = async (vendorId: string) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === vendorId ? { ...u, vendorStatus: 'blocked' } : u))
    );
    if (supabase && isSupabaseConfigured && isValidUuid(vendorId)) {
      try {
        await supabase
          .from('profiles')
          .update({ vendor_status: 'blocked' })
          .eq('id', vendorId);
      } catch {
        // ignore
      }
    }
    showToast('Sotuvchi bloklandi va barcha e’lonlari yashirildi.');
  };

  const handleUnblockVendorReset = async (vendorId: string) => {
    setUsers((prev) =>
      prev.map((u) =>
        u.id === vendorId
          ? { ...u, vendorStatus: 'approved', subscriptionPaid: false }
          : u
      )
    );
    setRentalItems((prev) => prev.filter((item) => item.vendorId !== vendorId));

    if (supabase && isSupabaseConfigured && isValidUuid(vendorId)) {
      try {
        await supabase.from('rental_items').delete().eq('vendor_id', vendorId);
        await supabase
          .from('profiles')
          .update({ vendor_status: 'approved', subscription_paid: false })
          .eq('id', vendorId);
      } catch {
        // ignore
      }
    }
    showToast('Blokdan ochildi va yangi sotuvchi holatiga qaytarildi.');
  };

  const handleAllowCashPayment = async (paymentId: string, vendorId: string) => {
    setVendorPayments((prev) =>
      prev.map((p) => (p.id === paymentId ? { ...p, status: 'approved' } : p))
    );
    setUsers((prev) =>
      prev.map((u) =>
        u.id === vendorId
          ? { ...u, vendorStatus: 'approved', subscriptionPaid: true }
          : u
      )
    );
    if (supabase && isSupabaseConfigured) {
      try {
        if (isValidUuid(paymentId)) {
          await supabase
            .from('vendor_payments')
            .update({ status: 'approved' })
            .eq('id', paymentId);
        }
        if (isValidUuid(vendorId)) {
          await supabase
            .from('profiles')
            .update({ subscription_paid: true })
            .eq('id', vendorId);
        }
      } catch {
        // ignore
      }
    }
    showToast('Naqd to‘lov tasdiqlandi (Allow)!');
  };

  const handleDemoLogin = (profile: UserProfile) => {
    const existing = users.find(
      (u) => u.email.toLowerCase() === profile.email.toLowerCase()
    );
    let cached: Partial<UserProfile> = {};
    try {
      const raw = localStorage.getItem('skyway_profile_cache_v1');
      if (raw) {
        const map = JSON.parse(raw) as Record<string, Partial<UserProfile>>;
        cached = map[profile.email.toLowerCase()] ?? {};
      }
    } catch {
      // ignore
    }
    const base = existing ?? profile;
    const activeProfile: UserProfile = {
      ...base,
      fullName: base.fullName || cached.fullName || '',
      phone: base.phone || cached.phone || '',
      birthDate: base.birthDate || cached.birthDate || '',
      avatarUrl: base.avatarUrl || cached.avatarUrl,
    };
    setUser(activeProfile);
    if (!existing) {
      setUsers((prev) => [activeProfile, ...prev]);
    }
  };

  const handleDemoLogout = () => {
    setUser(null);
    setCart([]);
    if (
      section === 'vendor-portal' ||
      section === 'admin-portal' ||
      section === 'my-tickets' ||
      section === 'profile'
    ) {
      setSection('overview');
    }
  };

  const handleUpdateProfile = async (patch: Partial<UserProfile>) => {
    if (!user) return;
    const updated: UserProfile = { ...user, ...patch };
    setUser(updated);
    setUsers((prev) => prev.map((u) => (u.id === user.id ? updated : u)));

    // Persist avatar & personal details per email across logouts
    try {
      const raw = localStorage.getItem('skyway_profile_cache_v1');
      const map = raw
        ? (JSON.parse(raw) as Record<string, Partial<UserProfile>>)
        : {};
      map[updated.email.toLowerCase()] = {
        fullName: updated.fullName,
        phone: updated.phone,
        birthDate: updated.birthDate,
        avatarUrl: updated.avatarUrl,
      };
      localStorage.setItem('skyway_profile_cache_v1', JSON.stringify(map));
    } catch {
      // ignore
    }

    if (supabase && isSupabaseConfigured && isValidUuid(user.id)) {
      const basePatch = {
        full_name: updated.fullName,
        phone: updated.phone,
        birth_date: updated.birthDate || null,
        email: updated.email,
      };
      const { error } = await supabase
        .from('profiles')
        .update({
          ...basePatch,
          avatar_url: updated.avatarUrl ?? '',
        })
        .eq('id', user.id);

      if (error && error.message.toLowerCase().includes('schema cache')) {
        await supabase.from('profiles').update(basePatch).eq('id', user.id);
      }
    }
  };

  const handleSignOut = async () => {
    if (supabase && isSupabaseConfigured) {
      await supabase.auth.signOut();
    }
    handleDemoLogout();
    showToast('Tizimdan chiqildi');
  };

  const cartCount = cart.reduce((acc, i) => acc + i.qty, 0);
  const cartTotal = cart.reduce((acc, i) => acc + i.price * i.qty, 0);
  const isAdminSession = user?.role === 'admin';
  const isAdminView = section === 'admin-portal' && isAdminSession;
  const isVendorView = section === 'vendor-portal' && user?.role === 'vendor';
  const bgVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const video = bgVideoRef.current;
    if (!video || isAdminSession) return;
    video.defaultMuted = true;
    video.muted = true;
    void video.play().catch(() => {});
  }, [isVendorView, isAdminSession]);

  const canGoBack =
    sectionHistory.length > 0 ||
    (isAdminSession ? section !== 'admin-portal' : section !== 'overview');

  return (
    <>
      {isAdminSession ? (
        <div
          className="fixed inset-0 -z-10 bg-[#070b14]"
          aria-hidden="true"
        />
      ) : (
        <>
          <div className="bg-fallback" aria-hidden="true" />
          <video
            key={isVendorView ? 'vendor-video' : 'mountain-video'}
            ref={bgVideoRef}
            className="bg-video"
            autoPlay
            loop
            muted
            playsInline
            disablePictureInPicture
            preload="metadata"
            aria-hidden="true"
          >
            <source
              src={isVendorView ? '/vendor-bg.mp4' : '/hero-bg.mp4'}
              type="video/mp4"
            />
          </video>
          <div className="bg-scrim" aria-hidden="true" />
        </>
      )}

      <Navbar
        lang={lang}
        onLangChange={setLang}
        activeSection={section}
        canGoBack={canGoBack}
        onBack={goBack}
        onSelectSection={navigateTo}
        cartCount={cartCount}
        onOpenCart={() => setDrawerOpen(true)}
        onOpenAuth={() => navigateTo(user ? 'profile' : 'auth')}
        user={user}
        weather={weather}
      />

      <main>
        {section === 'overview' && (
          <LandingSection
            lang={lang}
            weather={weather}
            tickets={tickets}
            officialOpeningDate={officialOpeningDate}
            onNavigate={navigateTo}
            onRefreshWeather={refreshWeather}
          />
        )}
        {section === 'tickets' && (
          <TicketsSection
            lang={lang}
            tickets={tickets}
            orders={orders}
            cart={cart}
            cartCount={cartCount}
            cartTotal={cartTotal}
            officialOpeningDate={officialOpeningDate}
            slotCapacity={slotCapacity}
            pageBgUrl={ticketsPageBg}
            isAdminPreview={user?.role === 'admin'}
            onAddItem={handleAddItem}
            onOpenCart={() => setDrawerOpen(true)}
          />
        )}
        {section === 'rental' && (
          <RentalMarketplace
            lang={lang}
            items={visibleRentalItems}
            cartCount={cartCount}
            cartTotal={cartTotal}
            isAdminPreview={user?.role === 'admin'}
            onAddItem={handleAddItem}
            onOpenCart={() => setDrawerOpen(true)}
          />
        )}
        {section === 'restaurant' && <RestaurantSection lang={lang} />}
        {section === 'my-tickets' && user && (
          <MyTicketsSection
            lang={lang}
            passes={orders}
            loading={loadingOrders}
            onViewPass={setActivePass}
            onRefresh={() => void syncFromSupabase(user)}
            onShareGeolocation={handleShareGeolocation}
            onToast={showToast}
          />
        )}
        {section === 'profile' && user && (
          <ProfilePage
            lang={lang}
            user={user}
            orders={orders}
            currentGeo={currentGeo}
            onBack={goBack}
            onNavigate={navigateTo}
            onViewPass={setActivePass}
            onUpdateProfile={handleUpdateProfile}
            onShareGeolocation={handleShareGeolocation}
            onSignOut={handleSignOut}
            onToast={showToast}
          />
        )}
        {section === 'auth' && !user && (
          <AuthPage
            lang={lang}
            user={user}
            weather={weather}
            onRefreshWeather={refreshWeather}
            onBack={goBack}
            onNavigate={navigateTo}
            onToast={showToast}
            onDemoLogin={handleDemoLogin}
          />
        )}
        {isVendorView && user && (
          <VendorPortal
            lang={lang}
            user={user}
            items={rentalItems}
            orders={orders}
            payments={vendorPayments}
            paymentSettings={paymentSettings}
            onBack={goBack}
            onVerifyActivationCode={handleVerifyActivationCode}
            onSubmitVendorPayment={handleSubmitVendorPayment}
            onConfirmQrPayment={handleConfirmQrPayment}
            onAddRentalItem={handleAddRentalItem}
            onDeleteRentalItem={handleDeleteRentalItem}
            onToast={showToast}
          />
        )}
        {isAdminView && (
          <AdminPortal
            lang={lang}
            orders={orders}
            users={users}
            tickets={tickets}
            rentalItems={visibleRentalItems}
            weather={weather}
            ticketsPageBg={ticketsPageBg}
            officialOpeningDate={officialOpeningDate}
            slotCapacity={slotCapacity}
            paymentSettings={paymentSettings}
            vendorPayments={vendorPayments}
            onBack={goBack}
            onRefresh={() => void syncFromSupabase(user)}
            onVerifyTicket={handleVerifyAndConsumeTicket}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onAddTicketType={handleAddTicketType}
            onUpdateTicketPrice={handleUpdateTicketPrice}
            onUpdateTicketIcon={handleUpdateTicketIcon}
            onUpdateTicketBg={handleUpdateTicketBg}
            onUpdateTicketsPageBg={handleUpdateTicketsPageBg}
            onUpdateOpeningSettings={handleUpdateOpeningSettings}
            onUpdatePaymentSettings={setPaymentSettings}
            onDeleteTicketType={handleDeleteTicketType}
            onApproveVendor={handleApproveVendor}
            onBlockVendor={handleBlockVendor}
            onUnblockVendorReset={handleUnblockVendorReset}
            onAllowCashPayment={handleAllowCashPayment}
            onToast={showToast}
          />
        )}
      </main>

      <footer>
        © 2026 Chimgan Skyway ·{' '}
        {isSupabaseConfigured ? 'Supabase Live' : 'Demo Mode'}
      </footer>

      {user && user.role !== 'admin' && (
        <CartDrawer
          lang={lang}
          open={drawerOpen}
          cart={cart}
          selectedMethod={selectedPayMethod}
          submitting={submitting}
          onClose={() => setDrawerOpen(false)}
          onUpdateQty={handleUpdateCartQty}
          onRemoveItem={(idx) =>
            setCart((prev) => prev.filter((_, i) => i !== idx))
          }
          onSelectMethod={setSelectedPayMethod}
          onCheckout={() => void handleCheckout()}
        />
      )}

      <QrPassModal
        lang={lang}
        pass={activePass}
        paymentSettings={paymentSettings}
        onConfirmPayment={handleConfirmOrderPayment}
        onClose={() => setActivePass(null)}
        onToast={showToast}
      />

      <div className={`toast${toastOn ? ' on' : ''}`}>{toastMsg}</div>
    </>
  );
}

export default App;
