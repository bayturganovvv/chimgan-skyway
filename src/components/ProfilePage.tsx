import { useState, type ChangeEvent, type FormEvent } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  checkRateLimit,
  evaluatePasswordStrength,
  sanitizeText,
  validateBirthDate,
  validateEmail,
  validateOtpCode,
  validatePassword,
  validatePhone,
  validateSafeImageUrl,
} from '../lib/validation';
import type { Lang, NavSection, PassData, UserProfile } from '../types';
import { OtpCodeInput } from './OtpCodeInput';
import { TicketCard } from './TicketCard';

interface ProfilePageProps {
  lang: Lang;
  user: UserProfile;
  orders: PassData[];
  currentGeo: { lat: number; lng: number; updatedAt: string } | null;
  onBack: () => void;
  onNavigate: (s: NavSection) => void;
  onViewPass: (pass: PassData) => void;
  onUpdateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  onShareGeolocation: (lat: number, lng: number) => Promise<void>;
  onSignOut: () => Promise<void>;
  onToast: (msg: string) => void;
}

const PROFILE_UI = {
  uz: {
    title: 'Mening Profilim',
    sub: 'Shaxsiy kabinet — profil rasmi, ma’lumotlar, xavfsizlik va chiptalaringiz.',
    backHome: '← Bosh sahifaga qaytish',
    roleAdmin: 'Administrator',
    roleVendor: 'Sotuvchi (Vendor)',
    roleCustomer: 'Haridor (Mijoz)',
    noPhone: 'Telefon kiritilmagan',
    noBirth: 'Sana kiritilmagan',
    goAdmin: 'Admin Panelga o‘tish',
    goVendor: 'Sotuvchi Paneliga o‘tish',
    myTicketsBtn: (n: number) => `Mening chiptalarim (${n})`,
    signOut: 'Hisobdan chiqish',
    tabInfo: '👤 Shaxsiy ma’lumot & Rasm',
    tabSec: '🔐 Email & Parol',
    tabGeo: '📍 Geolokatsiya',
    tabTickets: (n: number) => `🎫 Chiptalarim (${n})`,
    photoTitle: '📷 Profil rasmini o‘zgartirish',
    photoSub: 'Rasmingiz akkountdan chiqib qayta kirganingizda ham saqlanib qoladi.',
    chooseFile: 'Fayldan rasm tanlash',
    uploading: 'Yuklanmoqda...',
    urlPh: 'Yoki rasm URL manzilini kiriting (https://...)',
    saveUrl: 'URL Saqlash',
    deleteAvatar: 'O‘chirish',
    infoTitle: '👤 Shaxsiy ma’lumotlar va Telefon raqami',
    infoSub: 'Ism-familiya, telefon raqamingiz va tug‘ilgan sanangizni yangilang.',
    fullNameLbl: 'Ism Familiya *',
    phoneLbl: 'Telefon raqami *',
    birthLbl: 'Tug‘ilgan sana',
    saveInfo: 'Ma’lumotlarni saqlash',
    saving: 'Saqlanmoqda...',
    geoTitle: '📍 Jonli Geolokatsiya va Xavfsizlik',
    geoDesc: 'Prokat jihozlari va tog‘dagi xavfsizlik uchun joylashuvingizni faollashtiring.',
    geoActive: (lat: string, lng: string, at: string) =>
      `Faol koordinatalar: ${lat}, ${lng} (Yangilandi: ${at})`,
    viewMap: 'Xaritada ko‘rish ↗',
    updateGeo: '📍 Geolokatsiyani yangilash',
    detecting: 'Aniqlanmoqda...',
    emptyTickets: 'Hozircha sotib olingan chiptalaringiz yo‘q.',
  },
  en: {
    title: 'My Profile',
    sub: 'Personal cabinet — avatar photo, details, security, and tickets.',
    backHome: '← Back to Home',
    roleAdmin: 'Administrator',
    roleVendor: 'Vendor Partner',
    roleCustomer: 'Customer',
    noPhone: 'Phone not set',
    noBirth: 'Birth date not set',
    goAdmin: 'Open Admin Panel',
    goVendor: 'Open Vendor Portal',
    myTicketsBtn: (n: number) => `My Tickets (${n})`,
    signOut: 'Sign Out',
    tabInfo: '👤 Personal Info & Photo',
    tabSec: '🔐 Email & Password',
    tabGeo: '📍 Geolocation',
    tabTickets: (n: number) => `🎫 My Tickets (${n})`,
    photoTitle: '📷 Change Profile Photo',
    photoSub: 'Your avatar stays saved across sign-outs and sessions.',
    chooseFile: 'Upload Photo File',
    uploading: 'Uploading...',
    urlPh: 'Or paste an image URL (https://...)',
    saveUrl: 'Save URL',
    deleteAvatar: 'Remove',
    infoTitle: '👤 Personal Information & Phone',
    infoSub: 'Keep your full name, phone number, and birth date up to date.',
    fullNameLbl: 'Full Name *',
    phoneLbl: 'Phone Number *',
    birthLbl: 'Birth Date',
    saveInfo: 'Save Details',
    saving: 'Saving...',
    geoTitle: '📍 Live Geolocation & Safety',
    geoDesc: 'Enable coordinates for equipment rental safety on the mountain.',
    geoActive: (lat: string, lng: string, at: string) =>
      `Active coordinates: ${lat}, ${lng} (Updated: ${at})`,
    viewMap: 'View on Map ↗',
    updateGeo: '📍 Update Geolocation',
    detecting: 'Detecting...',
    emptyTickets: 'You have no purchased tickets yet.',
  },
  ru: {
    title: 'Мой Профиль',
    sub: 'Личный кабинет — фото профиля, данные, безопасность и билеты.',
    backHome: '← На главную',
    roleAdmin: 'Администратор',
    roleVendor: 'Продавец (Vendor)',
    roleCustomer: 'Покупатель',
    noPhone: 'Телефон не указан',
    noBirth: 'Дата не указана',
    goAdmin: 'Открыть Админ-панель',
    goVendor: 'Кабинет продавца',
    myTicketsBtn: (n: number) => `Мои билеты (${n})`,
    signOut: 'Выйти из аккаунта',
    tabInfo: '👤 Личные данные и фото',
    tabSec: '🔐 Email и пароль',
    tabGeo: '📍 Геолокация',
    tabTickets: (n: number) => `🎫 Мои билеты (${n})`,
    photoTitle: '📷 Изменить фото профиля',
    photoSub: 'Фото сохраняется даже после выхода из аккаунта.',
    chooseFile: 'Выбрать фото',
    uploading: 'Загрузка...',
    urlPh: 'Или вставьте URL фото (https://...)',
    saveUrl: 'Сохранить URL',
    deleteAvatar: 'Удалить',
    infoTitle: '👤 Личные данные и телефон',
    infoSub: 'Обновите ваше имя, телефон и дату рождения.',
    fullNameLbl: 'Имя и фамилия *',
    phoneLbl: 'Номер телефона *',
    birthLbl: 'Дата рождения',
    saveInfo: 'Сохранить данные',
    saving: 'Сохранение...',
    geoTitle: '📍 Живая геолокация и безопасность',
    geoDesc: 'Включите геолокацию для безопасности аренды снаряжения в горах.',
    geoActive: (lat: string, lng: string, at: string) =>
      `Активные координаты: ${lat}, ${lng} (Обновлено: ${at})`,
    viewMap: 'Открыть на карте ↗',
    updateGeo: '📍 Обновить геолокацию',
    detecting: 'Определение...',
    emptyTickets: 'У вас пока нет купленных билетов.',
  },
} as const;

type ProfileTab = 'info' | 'security' | 'geo' | 'tickets';

function withTimeout<T>(promise: Promise<T>, ms = 12000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      window.setTimeout(() => reject(new Error('Server javob bermadi.')), ms)
    ),
  ]);
}

export function ProfilePage({
  lang,
  user,
  orders,
  currentGeo,
  onBack,
  onNavigate,
  onViewPass,
  onUpdateProfile,
  onShareGeolocation,
  onSignOut,
  onToast,
}: ProfilePageProps) {
  const U = PROFILE_UI[lang];
  const [activeTab, setActiveTab] = useState<ProfileTab>('info');

  // 1. Personal details & avatar
  const [fullName, setFullName] = useState(user.fullName || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [birthDate, setBirthDate] = useState(user.birthDate || '');
  const [avatarUrlInput, setAvatarUrlInput] = useState(user.avatarUrl || '');
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [savingInfo, setSavingInfo] = useState(false);

  // 2. Email & Password
  const [newEmail, setNewEmail] = useState(user.email || '');
  const [savingEmail, setSavingEmail] = useState(false);
  const [emailNotice, setEmailNotice] = useState<string | null>(null);
  const [pwStep, setPwStep] = useState<'idle' | 'code_sent'>('idle');
  const [pwCode, setPwCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [savingPw, setSavingPw] = useState(false);
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  // 3. Geo & errors
  const [geoLoading, setGeoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const initials = (user.fullName || user.email || 'CS').slice(0, 2).toUpperCase();
  const roleLabel =
    user.role === 'admin'
      ? U.roleAdmin
      : user.role === 'vendor'
        ? U.roleVendor
        : U.roleCustomer;

  const handleAvatarFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3_500_000) {
      setError('Rasm hajmi 3.5 MB dan kichik bo‘lishi kerak.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const compressed = canvas.toDataURL('image/jpeg', 0.85);
        setSavingAvatar(true);
        try {
          setAvatarUrlInput(compressed);
          await onUpdateProfile({ avatarUrl: compressed });
          onToast('Profil rasmi saqlandi!');
        } finally {
          setSavingAvatar(false);
        }
      };
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAvatarUrl = async () => {
    setError(null);
    if (!validateSafeImageUrl(avatarUrlInput)) {
      setError('Rasm havolasi noto‘g‘ri yoki xavfsiz emas.');
      return;
    }
    setSavingAvatar(true);
    try {
      await onUpdateProfile({ avatarUrl: avatarUrlInput.trim() });
      onToast('Profil rasmi yangilandi!');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleSavePersonalInfo = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = sanitizeText(fullName, 80);
    if (cleanName.length < 2) {
      setError('Ism familiyangizni to‘liq kiriting.');
      return;
    }
    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.ok) {
      setError(phoneCheck.error ?? 'Telefon raqami noto‘g‘ri.');
      return;
    }
    if (birthDate) {
      const birthCheck = validateBirthDate(birthDate);
      if (!birthCheck.ok) {
        setError(birthCheck.error ?? 'Tug‘ilgan sana noto‘g‘ri.');
        return;
      }
    }

    setSavingInfo(true);
    try {
      await onUpdateProfile({
        fullName: cleanName,
        phone: phoneCheck.value,
        birthDate,
      });
      onToast('Shaxsiy ma’lumotlar saqlandi!');
    } finally {
      setSavingInfo(false);
    }
  };

  const handleChangeEmail = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmailNotice(null);

    const emailCheck = validateEmail(newEmail);
    if (!emailCheck.ok) {
      setError(emailCheck.error ?? 'Email manzili noto‘g‘ri.');
      return;
    }
    if (emailCheck.value === user.email.toLowerCase()) {
      setError('Yangi email hozirgi email bilan bir xil.');
      return;
    }

    setSavingEmail(true);
    try {
      if (supabase && isSupabaseConfigured && user.id !== 'admin-bayturganov') {
        const { error: updErr } = await withTimeout(
          supabase.auth.updateUser({ email: emailCheck.value })
        );
        if (updErr) {
          setError(updErr.message);
          return;
        }
        setEmailNotice(
          `${emailCheck.value} manziliga tasdiqlash xati yuborildi. Tasdiqlaganingizdan so‘ng kuchga kiradi.`
        );
      }
      await onUpdateProfile({ email: emailCheck.value });
      onToast('Email yangilandi!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Email almashtirishda xatolik.');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSendPasswordResetCode = async () => {
    setError(null);
    setPwError(null);
    setPwMessage(null);
    if (!checkRateLimit('pw-otp', 3, 20000)) {
      const msg = 'Iltimos, 20 soniya kuting.';
      setPwError(msg);
      return;
    }

    if (!supabase || !isSupabaseConfigured || !user.email) {
      if (import.meta.env.DEV) {
        setPwStep('code_sent');
        setPwMessage('DEV rejim: Supabase ulanmagan.');
      } else {
        setPwError('Email tasdiqlash uchun Supabase sozlanmagan.');
      }
      return;
    }

    setSavingPw(true);
    try {
      const { error: otpErr } = await withTimeout(
        supabase.auth.signInWithOtp({
          email: user.email,
          options: { shouldCreateUser: false },
        })
      );
      if (otpErr) throw otpErr;
      setPwStep('code_sent');
      setPwCode('');
      setPwMessage(
        `${user.email} manziliga tasdiqlash kodi yuborildi (Inbox va Spam jildini tekshiring).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kod yuborishda xatolik.';
      setPwError(
        msg.toLowerCase().includes('rate limit')
          ? 'Email yuborish limiti vaqtincha tugagan. 60 soniyadan keyin qayta urinib ko‘ring.'
          : msg
      );
    } finally {
      setSavingPw(false);
    }
  };

  const pwStrength = evaluatePasswordStrength(newPassword);

  const handleConfirmPasswordChange = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPwError(null);
    setPwMessage(null);

    const otpCheck = validateOtpCode(pwCode);
    if (!otpCheck.ok) {
      const msg = 'Tasdiqlash kodi kiritilmagan yoki noto‘g‘ri! Gmailga kelgan 6–8 xonali kodni kiriting.';
      setPwError(msg);
      onToast(msg);
      return;
    }

    const passCheck = validatePassword(newPassword);
    if (!passCheck.ok) {
      const msg = passCheck.error ?? 'Parol noto‘g‘ri.';
      setPwError(msg);
      onToast(msg);
      return;
    }
    if (!pwStrength.isIdeal) {
      const msg =
        'Parol Ideal (5/5) bo‘lishi kerak: kamida 8 belgi, katta/kichik harf, raqam va maxsus belgi (!@#$%).';
      setPwError(msg);
      onToast(msg);
      return;
    }
    if (newPassword !== confirmPassword) {
      const msg = 'Yangi parollar bir-biriga mos kelmadi.';
      setPwError(msg);
      onToast(msg);
      return;
    }

    setSavingPw(true);
    try {
      if (supabase && isSupabaseConfigured) {
        const { error: verErr } = await withTimeout(
          supabase.auth.verifyOtp({
            email: user.email,
            token: otpCheck.value,
            type: 'email',
          })
        );
        if (verErr) {
          const low = verErr.message.toLowerCase();
          if (low.includes('token') || low.includes('expired') || low.includes('invalid')) {
            throw new Error('Kod xato yoki muddati tugagan! Gmailga kelgan kodni qayta tekshiring.');
          }
          throw verErr;
        }

        const { error: updErr } = await withTimeout(
          supabase.auth.updateUser({ password: newPassword })
        );
        if (updErr) {
          if (updErr.message.toLowerCase().includes('different')) {
            throw new Error('Yangi parol avvalgi paroldan farqli bo‘lishi kerak.');
          }
          throw updErr;
        }
      } else if (!import.meta.env.DEV) {
        setPwError('Supabase Auth sozlanmagan.');
        return;
      }

      setPwStep('idle');
      setPwCode('');
      setNewPassword('');
      setConfirmPassword('');
      setPwMessage('Parolingiz muvaffaqiyatli yangilandi!');
      onToast('Parolingiz Gmail tasdig‘i bilan muvaffaqiyatli yangilandi!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Parolni yangilashda xatolik.';
      setPwError(msg);
      onToast(msg);
    } finally {
      setSavingPw(false);
    }
  };

  const handleEnableGeolocation = () => {
    if (!navigator.geolocation) {
      onToast('Brauzer geolokatsiyani qo‘llab-quvvatlamaydi.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await onShareGeolocation(pos.coords.latitude, pos.coords.longitude);
        setGeoLoading(false);
        onToast('Geolokatsiya 100% yangilandi!');
      },
      (err) => {
        setGeoLoading(false);
        onToast(
          err.code === 1
            ? 'Brauzer sozlamalaridan Location ruxsatini yoqing.'
            : 'Geolokatsiyani aniqlab bo‘lmadi.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <section className="wrap py-8 sm:py-10">
      <div className="w-full flex flex-col gap-6">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2>{U.title}</h2>
            <p className="sub mb-0">{U.sub}</p>
          </div>
          <button type="button" className="btn btn-ghost text-xs" onClick={onBack}>
            {U.backHome}
          </button>
        </div>

        {/* Profile Overview Banner */}
        <div className="glass p-5 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName || user.email}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl object-cover shrink-0 shadow-lg border border-white/35"
              />
            ) : (
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#62d6f5] to-violet-500 text-white font-extrabold text-xl sm:text-2xl flex items-center justify-center shrink-0 shadow-lg border border-white/30">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-lg sm:text-2xl font-extrabold text-white truncate">
                  {user.fullName || user.email}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-[#62d6f5]/25 text-[#62d6f5] border border-[#62d6f5]/45">
                  {roleLabel}
                </span>
              </div>
              <div className="text-xs sm:text-sm text-white/80 mt-1 truncate">{user.email}</div>
              <div className="text-xs text-white/65 mt-1 font-mono">
                📞 {user.phone || U.noPhone} · 🎂 {user.birthDate || U.noBirth}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              className="btn btn-pri text-xs sm:text-sm"
              onClick={() =>
                onNavigate(
                  user.role === 'admin'
                    ? 'admin-portal'
                    : user.role === 'vendor'
                      ? 'vendor-portal'
                      : 'my-tickets'
                )
              }
            >
              {user.role === 'admin'
                ? U.goAdmin
                : user.role === 'vendor'
                  ? U.goVendor
                  : U.myTicketsBtn(orders.length)}
            </button>
            <button
              type="button"
              className="btn btn-ghost text-xs sm:text-sm text-rose-300 border-rose-400/40"
              onClick={() => void onSignOut()}
            >
              {U.signOut}
            </button>
          </div>
        </div>

        {/* Clean Organized Sub-Tabs */}
        <div className="tabs glass no-scrollbar text-xs sm:text-sm" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className={activeTab === 'info' ? 'on' : ''}
            onClick={() => {
              setActiveTab('info');
              setError(null);
            }}
          >
            {U.tabInfo}
          </button>
          <button
            type="button"
            className={activeTab === 'security' ? 'on' : ''}
            onClick={() => {
              setActiveTab('security');
              setError(null);
            }}
          >
            {U.tabSec}
          </button>
          <button
            type="button"
            className={activeTab === 'geo' ? 'on' : ''}
            onClick={() => {
              setActiveTab('geo');
              setError(null);
            }}
          >
            {U.tabGeo}
          </button>
          {user.role !== 'admin' && (
            <button
              type="button"
              className={activeTab === 'tickets' ? 'on' : ''}
              onClick={() => {
                setActiveTab('tickets');
                setError(null);
              }}
            >
              {U.tabTickets(orders.length)}
            </button>
          )}
        </div>

        {error && (
          <div className="p-4 rounded-2xl bg-rose-500/20 border border-rose-400/40 text-sm text-rose-100">
            {error}
          </div>
        )}

        {/* TAB 1: PERSONAL INFO & PROFILE PHOTO */}
        {activeTab === 'info' && (
          <div className="flex flex-col gap-6">
            <div className="glass p-5 sm:p-8 flex flex-col gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-white">{U.photoTitle}</h3>
                <p className="text-xs sm:text-sm text-white/75 mt-1">{U.photoSub}</p>
              </div>
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
                <label className="btn btn-pri text-xs cursor-pointer" style={{ padding: '12px 18px' }}>
                  📷 {savingAvatar ? U.uploading : U.chooseFile}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarFile}
                  />
                </label>
                <input
                  type="url"
                  value={avatarUrlInput.startsWith('data:') ? '' : avatarUrlInput}
                  onChange={(e) => setAvatarUrlInput(e.target.value)}
                  placeholder={U.urlPh}
                  className="flex-1 min-w-0 min-h-[46px] bg-slate-900/60 border border-white/25 rounded-xl px-4 text-base sm:text-xs text-white"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSaveAvatarUrl()}
                    disabled={savingAvatar}
                    className="btn btn-ghost text-xs flex-1 sm:flex-none"
                    style={{ padding: '10px 16px' }}
                  >
                    {U.saveUrl}
                  </button>
                  {user.avatarUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarUrlInput('');
                        void onUpdateProfile({ avatarUrl: '' });
                      }}
                      className="btn btn-ghost text-xs text-rose-300"
                      style={{ padding: '10px 14px' }}
                    >
                      {U.deleteAvatar}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <form
              onSubmit={handleSavePersonalInfo}
              className="glass p-5 sm:p-8 flex flex-col gap-5"
            >
              <div>
                <h3 className="text-lg font-extrabold text-white">{U.infoTitle}</h3>
                <p className="text-xs sm:text-sm text-white/75 mt-1">{U.infoSub}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <label className="field">
                  <span>{U.fullNameLbl}</span>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Azizbek Karimov"
                    className="min-h-[46px] bg-slate-900/60 border border-white/25 rounded-xl px-4 text-base sm:text-sm text-white"
                  />
                </label>
                <label className="field">
                  <span>{U.phoneLbl}</span>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="min-h-[46px] bg-slate-900/60 border border-white/25 rounded-xl px-4 text-base sm:text-sm text-white"
                  />
                </label>
                <label className="field">
                  <span>{U.birthLbl}</span>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="min-h-[46px] px-4 text-base sm:text-sm"
                  />
                </label>
              </div>

              <div>
                <button type="submit" className="btn btn-pri" disabled={savingInfo}>
                  {savingInfo ? U.saving : U.saveInfo}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2: EMAIL & PASSWORD */}
        {activeTab === 'security' && (
          <div className="flex flex-col gap-6">
            <form
              onSubmit={handleChangeEmail}
              className="glass p-6 sm:p-8 flex flex-col gap-4"
            >
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  ✉️ Email manzilini almashtirish
                </h3>
                <p className="text-xs sm:text-sm text-white/75 mt-1">
                  Joriy email: <b>{user.email}</b>
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end">
                <label className="field flex-1">
                  <span>Yangi Email (Gmail) *</span>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="yangi@gmail.com"
                    className="px-4 py-3"
                  />
                </label>
                <button type="submit" className="btn btn-pri" disabled={savingEmail}>
                  {savingEmail ? 'Saqlanmoqda...' : 'Emailni almashtirish'}
                </button>
              </div>
              {emailNotice && (
                <div className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-xs text-emerald-100">
                  {emailNotice}
                </div>
              )}
            </form>

            <div className="glass p-6 sm:p-8 flex flex-col gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  🔐 Parolni almashtirish
                </h3>
                <p className="text-xs sm:text-sm text-white/75 mt-1">
                  Parolni almashtirish uchun avval <b>{user.email}</b> manziliga kod yuborib tasdiqlash shart.
                </p>
              </div>

              {pwStep === 'idle' ? (
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    className="btn btn-pri"
                    disabled={savingPw}
                    onClick={() => void handleSendPasswordResetCode()}
                  >
                    {savingPw ? 'Yuborilmoqda...' : 'Gmailga tasdiqlash kodi yuborish'}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleConfirmPasswordChange}
                  className="flex flex-col gap-4"
                >
                  <OtpCodeInput
                    label="Gmailga kelgan tasdiqlash kodi (shart) *"
                    value={pwCode}
                    onChange={setPwCode}
                    disabled={savingPw}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="field">
                      <span>Yangi parol *</span>
                      <div className="relative flex items-center">
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Kamida 8 belgi (A-z, 0-9, !@#)"
                          className="w-full min-h-[48px] pr-10 bg-slate-900/60 border border-white/25 rounded-xl px-4 text-base text-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          className="absolute right-3 text-xs text-white/75"
                        >
                          {showPass ? '🙈' : '👁'}
                        </button>
                      </div>
                    </label>
                    <label className="field">
                      <span>Parolni tasdiqlang *</span>
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Qayta kiriting"
                        className="min-h-[48px] bg-slate-900/60 border border-white/25 rounded-xl px-4 text-base text-white"
                      />
                    </label>
                  </div>

                  {/* Live Password Strength */}
                  <div className="p-3 rounded-xl bg-slate-950/55 border border-white/15 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/70">Yangi parol xavfsizligi:</span>
                      <b className={pwStrength.colorClass}>{pwStrength.label}</b>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 h-1.5">
                      {[1, 2, 3, 4, 5].map((step) => (
                        <div
                          key={step}
                          className={`rounded-full transition-all duration-200 ${
                            pwStrength.score >= step && pwStrength.checks.noForbidden
                              ? pwStrength.barColor
                              : 'bg-white/15'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] pt-0.5">
                      {[
                        { ok: pwStrength.checks.minLength, text: '8+ belgi' },
                        { ok: pwStrength.checks.hasUpper, text: 'Katta harf (A–Z)' },
                        { ok: pwStrength.checks.hasLower, text: 'Kichik harf (a–z)' },
                        { ok: pwStrength.checks.hasNumber, text: 'Raqam (0–9)' },
                        { ok: pwStrength.checks.hasSymbol, text: 'Maxsus belgi (!@#$%)' },
                      ].map((rule) => (
                        <span
                          key={rule.text}
                          className={`px-2 py-0.5 rounded-full border ${
                            rule.ok
                              ? 'bg-[#3ddc97]/15 border-[#3ddc97]/40 text-[#3ddc97]'
                              : 'bg-white/5 border-white/15 text-white/55'
                          }`}
                        >
                          {rule.ok ? '✓' : '○'} {rule.text}
                        </span>
                      ))}
                    </div>
                  </div>

                  {pwError && (
                    <div className="p-3.5 rounded-xl bg-rose-500/20 border border-rose-400/45 text-xs sm:text-sm text-rose-100 font-medium">
                      ❌ {pwError}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-3">
                    <button type="submit" className="btn btn-pri" disabled={savingPw}>
                      {savingPw ? 'Tekshirilmoqda...' : 'Yangi parolni saqlash'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost text-xs"
                      disabled={savingPw}
                      onClick={() => void handleSendPasswordResetCode()}
                    >
                      Kodni qayta yuborish
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost text-xs"
                      onClick={() => {
                        setPwStep('idle');
                        setPwCode('');
                        setPwError(null);
                        setError(null);
                      }}
                    >
                      Bekor qilish
                    </button>
                  </div>
                </form>
              )}

              {pwError && pwStep === 'idle' && (
                <div className="p-3.5 rounded-xl bg-rose-500/20 border border-rose-400/45 text-xs sm:text-sm text-rose-100 font-medium">
                  ❌ {pwError}
                </div>
              )}

              {pwMessage && (
                <div className="p-3.5 rounded-xl bg-emerald-500/20 border border-emerald-400/35 text-xs text-emerald-100">
                  {pwMessage}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: GEOLOCATION */}
        {activeTab === 'geo' && (
          <div className="glass p-5 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-extrabold text-white">{U.geoTitle}</h3>
              {currentGeo ? (
                <p className="text-sm text-[#3ddc97] font-mono mt-1">
                  {U.geoActive(
                    currentGeo.lat.toFixed(5),
                    currentGeo.lng.toFixed(5),
                    currentGeo.updatedAt
                  )}
                </p>
              ) : (
                <p className="text-xs sm:text-sm text-white/75 mt-1">{U.geoDesc}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5">
              {currentGeo && (
                <a
                  href={`https://maps.google.com/?q=${currentGeo.lat},${currentGeo.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost text-xs"
                >
                  {U.viewMap}
                </a>
              )}
              <button
                type="button"
                onClick={handleEnableGeolocation}
                disabled={geoLoading}
                className="btn btn-pri text-xs"
              >
                {geoLoading ? U.detecting : U.updateGeo}
              </button>
            </div>
          </div>
        )}

        {/* TAB 4: MY PURCHASED TICKETS RIGHT INSIDE PROFILE */}
        {activeTab === 'tickets' && user.role !== 'admin' && (
          <div className="flex flex-col gap-4">
            {orders.length === 0 ? (
              <div className="glass p-6 text-sm text-white/80">{U.emptyTickets}</div>
            ) : (
              <div className="cards-grid">
                {orders.map((pass) => (
                  <TicketCard
                    key={pass.id}
                    lang={lang}
                    pass={pass}
                    onViewPass={onViewPass}
                    onToast={onToast}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
