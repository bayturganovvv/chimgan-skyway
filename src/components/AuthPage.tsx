import { useEffect, useState, type FormEvent } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import {
  checkRateLimit,
  evaluatePasswordStrength,
  hasDangerousChars,
  sanitizeText,
  validateBirthDate,
  validateEmail,
  validateOtpCode,
  validatePassword,
  validatePhone,
} from '../lib/validation';
import type {
  Lang,
  LiveWeather,
  NavSection,
  RentalCategory,
  UserProfile,
  UserRole,
} from '../types';
import { OtpCodeInput } from './OtpCodeInput';
import { WeatherWidget } from './WeatherWidget';

interface AuthPageProps {
  lang: Lang;
  user: UserProfile | null;
  weather: LiveWeather;
  onRefreshWeather?: () => void;
  onBack: () => void;
  onNavigate: (s: NavSection) => void;
  onToast: (msg: string) => void;
  onDemoLogin: (profile: UserProfile) => void;
}

type FieldErrorKey =
  | 'identifier'
  | 'password'
  | 'otp'
  | 'fullName'
  | 'phone'
  | 'birthDate'
  | 'email'
  | 'vendorBio';

type FieldErrors = Partial<Record<FieldErrorKey, string>>;

const VENDOR_CATEGORIES: Record<Lang, { value: RentalCategory; label: string }[]> = {
  uz: [
    { value: 'ski', label: 'Chang‘i prokati' },
    { value: 'snowboard', label: 'Snowboard prokati' },
    { value: 'clothing', label: 'Qishki kiyim va shlem' },
    { value: 'instructor', label: 'Instruktor xizmati' },
    { value: 'other', label: 'Boshqa tog‘ jihozlari' },
  ],
  en: [
    { value: 'ski', label: 'Ski gear rental' },
    { value: 'snowboard', label: 'Snowboard rental' },
    { value: 'clothing', label: 'Winter clothing & helmets' },
    { value: 'instructor', label: 'Instructor service' },
    { value: 'other', label: 'Other mountain gear' },
  ],
  ru: [
    { value: 'ski', label: 'Прокат лыж' },
    { value: 'snowboard', label: 'Прокат сноубордов' },
    { value: 'clothing', label: 'Зимняя одежда и шлемы' },
    { value: 'instructor', label: 'Услуги инструктора' },
    { value: 'other', label: 'Другое снаряжение' },
  ],
};

const AUTH_COPY = {
  uz: {
    back: '← Orqaga',
    loginBadge: 'Hisobga kirish oynasi',
    registerBadge: 'Ro‘yxatdan o‘tish oynasi',
    secureSupabase: '● Xavfsiz Supabase Auth',
    demoAuth: 'Demo Auth',
    brandTag: 'CHIMGAN SKYWAY · 3,309 m',
    brandHeadline: 'Tog‘ cho‘qqisiga yagona raqamli kalit',
    chipTemp: 'Cho‘qqi harorati',
    chipWind: 'Shamol',
    chipStatus: 'Kanatka',
    chipCable: 'Ochiq',
    chipOtp: 'SMTP / OAuth 2.0',
    tabLogin: 'Kirish',
    tabRegister: 'Ro‘yxatdan o‘tish',
    roleLoginTitle: '1. Kim sifatida kirasiz?',
    roleRegTitle: '1. Qaysi hisob turini ochasiz?',
    roleCustomer: 'Haridor',
    roleVendor: 'Sotuvchi',
    roleCustomerFree: 'Haridor (Bepul)',
    roleVendorPaid: 'Sotuvchi ($3.98/oy)',
    methodPass: 'Email + Parol',
    methodOtp: 'Gmail kod bilan kirish',
    emailOrUser: 'Email yoki Username *',
    passwordLabel: 'Parol *',
    forgotPass: 'Parolni unutdingizmi? Gmail kod bilan kiring →',
    otpInputLabel: 'Gmailga kelgan tasdiqlash kodi (6–8 xonali) *',
    otpHint: 'Xat ko‘rinmasa Spam / Promotions jildini tekshiring.',
    resend: 'Qayta kod yuborish',
    waitSec: (s: number) => `Qayta yuborish (${s}s)`,
    sendOtpBtn: 'Gmailga tasdiqlash kodi yuborish',
    signInBtn: 'Tizimga kirish',
    waitingBtn: 'Kutilmoqda...',
    verifyTitle: '✉️ Gmail manzilingizni tasdiqlang',
    verifySubmit: 'Kodni tasdiqlash va Kirish',
    checking: 'Tekshirilmoqda...',
    quickOauth: 'yoki tezkor kirish orqali davom eting',
    googleBtn: 'Google bilan kirish',
    linkedinBtn: 'LinkedIn bilan kirish',
    regFullName: 'Ism Familiya *',
    regPhone: 'Telefon raqami *',
    regBirth: 'Tug‘ilgan sana *',
    regEmail: 'Email (Gmail) *',
    regPass: 'Parol (Ideal himoya) *',
    pwSecurity: 'Parol xavfsizligi:',
    pwRuleLen: '8+ belgi',
    pwRuleUpper: 'Katta harf (A–Z)',
    pwRuleLower: 'Kichik harf (a–z)',
    pwRuleNum: 'Raqam (0–9)',
    pwRuleSym: 'Belgi (!@#$%)',
    pwForbidden: 'Taqiqlangan belgilar (< > \' " ` ; \\) ishlatmang.',
    vendorTitle: 'Sotuvchi arizasi (Pullik):',
    vendorCatLabel: 'Qaysi bo‘limda ishlaysiz?',
    vendorBioLabel: 'Nima prokat bermoqchisiz? *',
    vendorBioPh: 'Masalan: Chang‘i va snowboard to‘plamlari...',
    regSubmitVendor: 'Davom etish (Narx va tasdiqlash)',
    regSubmitCustomer: 'Ro‘yxatdan o‘tish',
    sending: 'Yuborilmoqda...',
  },
  en: {
    back: '← Back',
    loginBadge: 'Sign In',
    registerBadge: 'Create Account',
    secureSupabase: '● Secure Supabase Auth',
    demoAuth: 'Demo Auth',
    brandTag: 'CHIMGAN SKYWAY · 3,309 m',
    brandHeadline: 'One digital key to the mountain peak',
    chipTemp: 'Peak Temp',
    chipWind: 'Wind',
    chipStatus: 'Cable Car',
    chipCable: 'Open',
    chipOtp: 'SMTP / OAuth 2.0',
    tabLogin: 'Sign In',
    tabRegister: 'Register',
    roleLoginTitle: '1. Sign in as',
    roleRegTitle: '1. Account type',
    roleCustomer: 'Customer',
    roleVendor: 'Vendor',
    roleCustomerFree: 'Customer (Free)',
    roleVendorPaid: 'Vendor ($3.98/mo)',
    methodPass: 'Email + Password',
    methodOtp: 'Gmail OTP code',
    emailOrUser: 'Email or Username *',
    passwordLabel: 'Password *',
    forgotPass: 'Forgot password? Sign in with Gmail code →',
    otpInputLabel: 'Verification code from Gmail (6–8 digits) *',
    otpHint: 'If not in Inbox, check Spam / Promotions folder.',
    resend: 'Resend code',
    waitSec: (s: number) => `Resend (${s}s)`,
    sendOtpBtn: 'Send code to Gmail',
    signInBtn: 'Sign In',
    waitingBtn: 'Please wait...',
    verifyTitle: '✉️ Verify your Gmail address',
    verifySubmit: 'Verify Code & Sign In',
    checking: 'Verifying...',
    quickOauth: 'or continue quickly with',
    googleBtn: 'Continue with Google',
    linkedinBtn: 'Continue with LinkedIn',
    regFullName: 'Full Name *',
    regPhone: 'Phone Number *',
    regBirth: 'Birth Date *',
    regEmail: 'Email (Gmail) *',
    regPass: 'Password (Strong) *',
    pwSecurity: 'Password strength:',
    pwRuleLen: '8+ chars',
    pwRuleUpper: 'Uppercase (A–Z)',
    pwRuleLower: 'Lowercase (a–z)',
    pwRuleNum: 'Number (0–9)',
    pwRuleSym: 'Symbol (!@#$%)',
    pwForbidden: 'Do not use forbidden characters (< > \' " ` ; \\).',
    vendorTitle: 'Vendor Application (Paid):',
    vendorCatLabel: 'Category',
    vendorBioLabel: 'What gear will you rent out? *',
    vendorBioPh: 'E.g.: Carving skis and snowboard sets...',
    regSubmitVendor: 'Continue ($3.98/mo review)',
    regSubmitCustomer: 'Create Account',
    sending: 'Submitting...',
  },
  ru: {
    back: '← Назад',
    loginBadge: 'Вход в аккаунт',
    registerBadge: 'Регистрация',
    secureSupabase: '● Защита Supabase Auth',
    demoAuth: 'Demo Auth',
    brandTag: 'CHIMGAN SKYWAY · 3,309 м',
    brandHeadline: 'Единый цифровой ключ к вершине гор',
    chipTemp: 'Темп. вершины',
    chipWind: 'Ветер',
    chipStatus: 'Канатка',
    chipCable: 'Открыта',
    chipOtp: 'SMTP / OAuth 2.0',
    tabLogin: 'Вход',
    tabRegister: 'Регистрация',
    roleLoginTitle: '1. Войти как',
    roleRegTitle: '1. Тип аккаунта',
    roleCustomer: 'Покупатель',
    roleVendor: 'Продавец',
    roleCustomerFree: 'Покупатель (Бесплатно)',
    roleVendorPaid: 'Продавец ($3.98/мес)',
    methodPass: 'Email + Пароль',
    methodOtp: 'Код на Gmail',
    emailOrUser: 'Email или Логин *',
    passwordLabel: 'Пароль *',
    forgotPass: 'Забыли пароль? Войти по коду Gmail →',
    otpInputLabel: 'Код подтверждения из Gmail (6–8 цифр) *',
    otpHint: 'Если письма нет во Входящих, проверьте Спам.',
    resend: 'Отправить повторно',
    waitSec: (s: number) => `Повторно (${s}с)`,
    sendOtpBtn: 'Отправить код на Gmail',
    signInBtn: 'Войти',
    waitingBtn: 'Подождите...',
    verifyTitle: '✉️ Подтвердите ваш Gmail',
    verifySubmit: 'Подтвердить код и войти',
    checking: 'Проверка...',
    quickOauth: 'или войдите через',
    googleBtn: 'Войти через Google',
    linkedinBtn: 'Войти через LinkedIn',
    regFullName: 'Имя и Фамилия *',
    regPhone: 'Номер телефона *',
    regBirth: 'Дата рождения *',
    regEmail: 'Email (Gmail) *',
    regPass: 'Пароль (Надёжный) *',
    pwSecurity: 'Надёжность пароля:',
    pwRuleLen: '8+ символов',
    pwRuleUpper: 'Заглавная (A–Z)',
    pwRuleLower: 'Строчная (a–z)',
    pwRuleNum: 'Цифра (0–9)',
    pwRuleSym: 'Символ (!@#$%)',
    pwForbidden: 'Запрещены символы (< > \' " ` ; \\).',
    vendorTitle: 'Заявка продавца (Платно):',
    vendorCatLabel: 'Категория проката',
    vendorBioLabel: 'Что будете сдавать в прокат? *',
    vendorBioPh: 'Например: горные лыжи и сноуборды...',
    regSubmitVendor: 'Продолжить ($3.98/мес)',
    regSubmitCustomer: 'Зарегистрироваться',
    sending: 'Отправка...',
  },
} as const;

function withTimeout<T>(promise: Promise<T>, ms = 12000): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      window.setTimeout(
        () => reject(new Error('Server javob bermadi. Qayta urinib ko‘ring.')),
        ms
      )
    ),
  ]);
}

function InlineFieldError({ msg }: { msg?: string }) {
  if (!msg) return null;
  return (
    <span className="text-[11px] font-medium text-rose-300 mt-0.5 block">
      {msg}
    </span>
  );
}

export function AuthPage({
  lang,
  weather,
  onRefreshWeather,
  onBack,
  onNavigate,
  onToast,
  onDemoLogin,
}: AuthPageProps) {
  const L = AUTH_COPY[lang];
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [loginRole, setLoginRole] = useState<Exclude<UserRole, 'admin'>>('customer');
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Auth fields
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  // Registration fields
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [regRole, setRegRole] = useState<Exclude<UserRole, 'admin'>>('customer');
  const [vendorCategory, setVendorCategory] = useState<RentalCategory>('ski');
  const [vendorBio, setVendorBio] = useState('');
  const [confirmVendorPaid, setConfirmVendorPaid] = useState(false);
  const [signupOtpPending, setSignupOtpPending] = useState(false);
  const [signupOtpCode, setSignupOtpCode] = useState('');

  const [oauthEnabled, setOauthEnabled] = useState<{
    google: boolean;
    linkedin_oidc: boolean;
  } | null>(null);

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const passStrength = evaluatePasswordStrength(password);

  const clearFieldError = (key: FieldErrorKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = window.setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [otpCooldown]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
    const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
    if (!url || !key) return;

    fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.external) {
          setOauthEnabled({
            google: Boolean(data.external.google),
            linkedin_oidc: Boolean(
              data.external.linkedin_oidc || data.external.linkedin
            ),
          });
        }
      })
      .catch(() => {});
  }, []);

  // DEV-only quick sandbox login (excluded from production builds, zero hardcoded passwords)
  const handleDevRoleSwitch = (role: UserRole) => {
    if (!import.meta.env.DEV) return;
    if (role === 'admin') {
      onDemoLogin({
        id: 'admin-bayturganov',
        email: 'bayturganov@chimgan.uz',
        fullName: 'Bayturganov (DEV Admin)',
        phone: '+998 90 100 00 01',
        birthDate: '1995-01-09',
        role: 'admin',
        vendorStatus: 'none',
        vendorCategory: '',
        vendorBio: '',
        subscriptionPaid: true,
      });
      onToast('DEV Admin rejimiga kirildi');
      onNavigate('admin-portal');
      return;
    }
    if (role === 'vendor') {
      onDemoLogin({
        id: 'demo-vendor-1',
        email: 'vendor@chimgan.uz',
        fullName: 'Chimgan Pro Ski (DEV)',
        phone: '+998 90 555 11 22',
        birthDate: '1995-08-20',
        role: 'vendor',
        vendorStatus: 'approved',
        vendorCategory: 'ski',
        vendorBio: 'Chang‘i va snowboard prokat beraman',
        activationCode: 'VND-778899',
        subscriptionPaid: true,
      });
      onToast('DEV Sotuvchi rejimiga kirildi');
      onNavigate('vendor-portal');
      return;
    }
    onDemoLogin({
      id: 'demo-customer-1',
      email: 'user@chimgan.uz',
      fullName: 'Azizbek Haridor (DEV)',
      phone: '+998 90 123 45 67',
      birthDate: '1999-05-15',
      role: 'customer',
      vendorStatus: 'none',
      vendorCategory: '',
      vendorBio: '',
      subscriptionPaid: false,
    });
    onToast('DEV Haridor rejimiga kirildi');
    onNavigate('tickets');
  };

  const handleOAuth = async (provider: 'google' | 'linkedin_oidc') => {
    setError(null);
    setFieldErrors({});
    if (!checkRateLimit('oauth', 5, 10000)) {
      setError('Juda ko‘p urinish. Biroz kuting.');
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      if (import.meta.env.DEV) {
        handleDevRoleSwitch('customer');
      } else {
        setError('Supabase Auth sozlanmagan.');
      }
      return;
    }

    if (oauthEnabled && !oauthEnabled[provider]) {
      setError(
        `${
          provider === 'google' ? 'Google' : 'LinkedIn'
        } OAuth hali Supabase Dashboard → Authentication → Providers bo‘limida ulanmagan (2-bosqich). Hozircha Email + Parol yoki Gmail OTP orqali kiring.`
      );
      return;
    }

    setLoading(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: window.location.origin,
          ...(provider === 'google'
            ? { queryParams: { prompt: 'select_account' } }
            : {}),
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OAuth xatoligi');
      setLoading(false);
    }
  };

  const handleSendOtp = async (overrideEmail?: string) => {
    setError(null);
    setFieldErrors({});
    if (otpCooldown > 0) {
      setFieldErrors({ otp: `Qayta yuborish uchun ${otpCooldown} soniya kuting.` });
      return;
    }
    if (!checkRateLimit('otp-send', 4, 15000)) {
      setError('Kod yuborish limiti. 15 soniya kuting.');
      return;
    }

    const emailCheck = validateEmail(overrideEmail ?? loginIdentifier);
    if (!emailCheck.ok) {
      setFieldErrors({ identifier: emailCheck.error ?? 'Email noto‘g‘ri' });
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      if (import.meta.env.DEV) {
        setOtpSent(true);
        setOtpCooldown(30);
        onToast('DEV rejim: Supabase ulanmagan');
      } else {
        setError('Supabase Auth sozlanmagan.');
      }
      return;
    }

    setLoading(true);
    try {
      const { error: otpErr } = await withTimeout(
        supabase.auth.signInWithOtp({
          email: emailCheck.value,
          options: { shouldCreateUser: true },
        })
      );
      if (otpErr) throw otpErr;
      setOtpSent(true);
      setOtpCode('');
      setOtpCooldown(60);
      onToast(
        `${emailCheck.value} ga tasdiqlash kodi yuborildi! (Inbox va Spam jildini tekshiring)`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Kod yuborishda xatolik.';
      if (msg.toLowerCase().includes('rate limit')) {
        setError(
          'Email yuborish limiti tugagan. Supabase Dashboard → Authentication → SMTP Settings da Custom SMTP ulanganini tekshiring.'
        );
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    if (!checkRateLimit('login', 8, 10000)) {
      setError('Juda ko‘p urinish.');
      return;
    }

    const cleanId = loginIdentifier.trim();
    const lowerId = cleanId.toLowerCase();
    if (!cleanId || hasDangerousChars(cleanId)) {
      setFieldErrors({
        identifier: 'Login yoki emailda ruxsat etilmagan belgilar mavjud.',
      });
      return;
    }

    // OTP Email Login (Custom SMTP -> Supabase OTP)
    if (loginMethod === 'otp') {
      const emailCheck = validateEmail(cleanId);
      if (!emailCheck.ok) {
        setFieldErrors({ identifier: emailCheck.error ?? 'Email noto‘g‘ri' });
        return;
      }
      if (!otpSent) {
        await handleSendOtp();
        return;
      }
      const otpCheck = validateOtpCode(otpCode);
      if (!otpCheck.ok) {
        setFieldErrors({
          otp: otpCheck.error ?? 'Tasdiqlash kodini to‘liq kiriting',
        });
        return;
      }

      if (!supabase || !isSupabaseConfigured) {
        setError('Supabase OTP tekshiruvi uchun Supabase ulanishi zarur.');
        return;
      }

      setLoading(true);
      try {
        const { error: verifyErr } = await withTimeout(
          supabase.auth.verifyOtp({
            email: emailCheck.value,
            token: otpCheck.value,
            type: 'email',
          })
        );
        if (verifyErr) throw verifyErr;
        onToast(`Xush kelibsiz, ${emailCheck.value}!`);
        onNavigate(loginRole === 'vendor' ? 'vendor-portal' : 'tickets');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Kod tasdiqlanmadi';
        setFieldErrors({
          otp: msg.toLowerCase().includes('token') || msg.toLowerCase().includes('expired')
            ? 'Kod noto‘g‘ri yoki muddati tugagan. Qayta tekshiring.'
            : msg,
        });
      } finally {
        setLoading(false);
      }
      return;
    }

    // Password Login (resolve short admin username to its email, verified strictly on Supabase)
    const resolvedId =
      lowerId === 'bayturganov' ? 'bayturganov@chimgan.uz' : cleanId;

    const emailCheck = validateEmail(resolvedId);
    if (!emailCheck.ok) {
      setFieldErrors({ identifier: 'To‘g‘ri Email manzilingizni kiriting.' });
      return;
    }
    const passCheck = validatePassword(password);
    if (!passCheck.ok) {
      setFieldErrors({ password: passCheck.error ?? 'Parol noto‘g‘ri' });
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setError('Supabase ulanmagan. Pastdagi DEV test tugmalaridan foydalaning.');
      return;
    }

    setLoading(true);
    try {
      const { data: signInData, error: authErr } = await withTimeout(
        supabase.auth.signInWithPassword({
          email: emailCheck.value,
          password,
        })
      );
      if (authErr) throw authErr;

      // Read authoritative role from Supabase profiles table (RLS verified)
      let actualRole: UserRole = 'customer';
      if (signInData.user) {
        const { data: prof } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', signInData.user.id)
          .maybeSingle();
        if (
          prof?.role === 'admin' ||
          prof?.role === 'vendor' ||
          prof?.role === 'customer'
        ) {
          actualRole = prof.role;
        }
      }

      onToast(`Kirildi: ${emailCheck.value}`);
      onNavigate(
        actualRole === 'admin'
          ? 'admin-portal'
          : actualRole === 'vendor'
            ? 'vendor-portal'
            : 'tickets'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Email yoki parol noto‘g‘ri';
      if (msg.toLowerCase().includes('email not confirmed')) {
        setError(
          'Emailingiz hali tasdiqlanmagan. Gmailingizga yuborilgan tasdiqlash kodini kiriting.'
        );
      } else if (msg.toLowerCase().includes('invalid login credentials')) {
        setFieldErrors({ password: 'Email yoki parol noto‘g‘ri.' });
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const executeRegister = async () => {
    setError(null);
    const emailCheck = validateEmail(email);
    const phoneCheck = validatePhone(phone);
    const birthCheck = validateBirthDate(birthDate);
    const cleanName = sanitizeText(fullName, 80);
    const cleanBio = sanitizeText(vendorBio, 300);

    const newProfile: UserProfile = {
      id: `user-${Date.now()}`,
      email: emailCheck.value,
      fullName: cleanName,
      phone: phoneCheck.value,
      birthDate: birthCheck.value,
      role: regRole,
      vendorStatus: regRole === 'vendor' ? 'pending' : 'none',
      vendorCategory: regRole === 'vendor' ? vendorCategory : '',
      vendorBio: regRole === 'vendor' ? cleanBio : '',
      subscriptionPaid: false,
    };

    if (supabase && isSupabaseConfigured) {
      setLoading(true);
      try {
        const { data: signUpData, error: signUpErr } = await withTimeout(
          supabase.auth.signUp({
            email: emailCheck.value,
            password,
            options: {
              data: {
                full_name: cleanName,
                phone: phoneCheck.value,
                birth_date: birthCheck.value,
                role: regRole,
                vendor_category: regRole === 'vendor' ? vendorCategory : '',
                vendor_bio: regRole === 'vendor' ? cleanBio : '',
              },
            },
          })
        );
        if (signUpErr) throw signUpErr;

        if (signUpData.user) {
          newProfile.id = signUpData.user.id;
          try {
            await withTimeout(
              Promise.resolve(
                supabase.from('profiles').upsert({
                  id: signUpData.user.id,
                  email: emailCheck.value,
                  full_name: cleanName,
                  phone: phoneCheck.value,
                  birth_date: birthCheck.value,
                  role: regRole,
                  vendor_status: regRole === 'vendor' ? 'pending' : 'none',
                  vendor_category: regRole === 'vendor' ? vendorCategory : '',
                  vendor_bio: regRole === 'vendor' ? cleanBio : '',
                  subscription_paid: false,
                })
              ),
              4000
            );
          } catch {
            // ignore if schema migration still pending or slow
          }
        }

        if (!signUpData.session) {
          setConfirmVendorPaid(false);
          setSignupOtpPending(true);
          setSignupOtpCode('');
          setOtpCooldown(60);
          onToast(
            `${emailCheck.value} manziliga tasdiqlash kodi yuborildi. Gmailni tekshiring!`
          );
          return;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Ro‘yxatdan o‘tish xatosi';
        if (msg.toLowerCase().includes('already registered')) {
          setFieldErrors({
            email: 'Bu email allaqachon ro‘yxatdan o‘tgan. Kirish bo‘limidan kiring.',
          });
        } else if (msg.toLowerCase().includes('rate limit')) {
          setError(
            'Email yuborish limiti tugagan. Supabase Dashboard → Authentication → SMTP Settings da Custom SMTP sozlanganini tekshiring.'
          );
        } else {
          setError(msg);
        }
        return;
      } finally {
        setLoading(false);
      }
    }

    onDemoLogin(newProfile);
    setConfirmVendorPaid(false);
    onToast(
      regRole === 'vendor'
        ? 'Sotuvchi arizangiz Adminga yuborildi!'
        : 'Ro‘yxatdan o‘tish muvaffaqiyatli!'
    );
    onNavigate(regRole === 'vendor' ? 'vendor-portal' : 'tickets');
  };

  const handleVerifySignupOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    const emailCheck = validateEmail(email);
    const otpCheck = validateOtpCode(signupOtpCode);
    if (!emailCheck.ok) {
      setError(emailCheck.error ?? 'Email noto‘g‘ri');
      return;
    }
    if (!otpCheck.ok) {
      setFieldErrors({ otp: otpCheck.error ?? 'Tasdiqlash kodini to‘liq kiriting' });
      return;
    }
    if (!supabase || !isSupabaseConfigured) return;

    setLoading(true);
    try {
      const { error: verErr } = await withTimeout(
        supabase.auth.verifyOtp({
          email: emailCheck.value,
          token: otpCheck.value,
          type: 'signup',
        })
      );
      if (verErr) throw verErr;
      setSignupOtpPending(false);
      onToast('Email tasdiqlandi! Tizimga xush kelibsiz.');
      onNavigate(regRole === 'vendor' ? 'vendor-portal' : 'tickets');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Tasdiqlash kodi noto‘g‘ri yoki muddati tugagan.';
      setFieldErrors({
        otp:
          msg.toLowerCase().includes('token') || msg.toLowerCase().includes('expired')
            ? 'Kod noto‘g‘ri yoki muddati tugagan.'
            : msg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleResendSignupOtp = async () => {
    if (!supabase || !isSupabaseConfigured || otpCooldown > 0) return;
    setError(null);
    setFieldErrors({});
    setLoading(true);
    try {
      const { error: resendErr } = await withTimeout(
        supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase() })
      );
      if (resendErr) throw resendErr;
      setOtpCooldown(60);
      onToast('Tasdiqlash kodi qayta yuborildi! Inbox va Spam jildini tekshiring.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Qayta yuborib bo‘lmadi');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const nextErrors: FieldErrors = {};
    if (!checkRateLimit('register', 5, 15000)) {
      setError('Juda ko‘p urinish.');
      return;
    }

    const cleanName = sanitizeText(fullName, 80);
    if (cleanName.length < 2) {
      nextErrors.fullName = 'Ism familiyangizni to‘liq kiriting.';
    }

    const phoneCheck = validatePhone(phone);
    if (!phoneCheck.ok) {
      nextErrors.phone = phoneCheck.error ?? 'Telefon noto‘g‘ri';
    }

    const birthCheck = validateBirthDate(birthDate);
    if (!birthCheck.ok) {
      nextErrors.birthDate = birthCheck.error ?? 'Tug‘ilgan sana noto‘g‘ri';
    }

    const emailCheck = validateEmail(email);
    if (!emailCheck.ok) {
      nextErrors.email = emailCheck.error ?? 'Email noto‘g‘ri';
    }

    const passCheck = validatePassword(password);
    if (!passCheck.ok) {
      nextErrors.password = passCheck.error ?? 'Parol noto‘g‘ri';
    } else if (!passStrength.isIdeal) {
      nextErrors.password =
        'Parol Ideal (5/5) bo‘lishi kerak: 8+ belgi, katta/kichik harf, raqam va belgi (!@#$%).';
    }

    const cleanBio = sanitizeText(vendorBio, 300);
    if (regRole === 'vendor' && cleanBio.length < 5) {
      nextErrors.vendorBio = 'Sotuvchi sifatida nima prokat berishingizni yozing.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }
    setFieldErrors({});

    if (regRole === 'vendor' && !confirmVendorPaid) {
      setConfirmVendorPaid(true);
      return;
    }

    await executeRegister();
  };

  return (
    <>
      {/* Full-Screen Background Blur ONLY on Register tab (Immutable Rule) */}
      {tab === 'register' && (
        <div
          className="fixed inset-0 z-0 backdrop-blur-2xl bg-slate-950/65 pointer-events-none transition-all duration-300"
          aria-hidden="true"
        />
      )}

      <section className="relative z-10 wrap pt-4 sm:pt-8 pb-0 sm:pb-10 min-h-[calc(100dvh-110px)] flex flex-col justify-between sm:justify-center">
        {/* Compact Top Bar with Back Button */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/25 text-white transition-colors"
          >
            {L.back}
          </button>
          <div className="flex items-center gap-2 text-xs">
            <span
              className={`px-2.5 py-1 rounded-full font-semibold border ${
                tab === 'register'
                  ? 'bg-violet-500/20 border-violet-300/40 text-violet-200'
                  : 'bg-[#62d6f5]/15 border-[#62d6f5]/35 text-[#62d6f5]'
              }`}
            >
              {tab === 'register' ? L.registerBadge : L.loginBadge}
            </span>
            <span className="hidden sm:inline text-white/65">
              {isSupabaseConfigured ? L.secureSupabase : L.demoAuth}
            </span>
          </div>
        </div>

        {/* Desktop: Left Brand+3 Live Chips & Weather | Right 440px Glass Card; Mobile: Bottom-Sheet Card (~75%) */}
        <div className="w-full flex flex-col lg:flex-row gap-6 lg:gap-8 items-stretch lg:items-start">
          {/* Left Column: Brand + 3 Live Telemetry Chips + Weather */}
          <div className="order-2 lg:order-1 flex-1 min-w-0 flex flex-col gap-4">
            <div className="glass p-5 flex flex-col gap-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#62d6f5]/15 text-[#62d6f5] border border-[#62d6f5]/40">
                  🏔 {L.brandTag}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-white/90 border border-white/20">
                  <span className="dot" />
                  {L.chipStatus}: {L.chipCable}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/10 text-white/80 border border-white/20">
                  🔒 {L.chipOtp}
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-white leading-tight">
                {L.brandHeadline}
              </h1>

              {/* 3 Live Telemetry Chips (JetBrains Mono numbers) */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-2.5 rounded-xl bg-slate-950/45 border border-white/15">
                  <div className="text-[11px] text-white/65">{L.chipTemp}</div>
                  <b className="text-sm font-mono text-[#62d6f5]">{weather.tempC}°C</b>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950/45 border border-white/15">
                  <div className="text-[11px] text-white/65">{L.chipWind}</div>
                  <b className="text-sm font-mono text-[#62d6f5]">{weather.windMps} m/s</b>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-950/45 border border-white/15">
                  <div className="text-[11px] text-white/65">{L.chipStatus}</div>
                  <b className="text-sm font-mono text-[#3ddc97]">{L.chipCable}</b>
                </div>
              </div>
            </div>

            <WeatherWidget
              lang={lang}
              weather={weather}
              variant="compact"
              onRefreshWeather={onRefreshWeather}
            />
          </div>

          {/* Right Auth Glass Card: 440px Desktop, ~75dvh Bottom-Sheet Mobile with Safe-Area */}
          <div className="order-1 lg:order-2 glass w-full lg:w-[440px] lg:shrink-0 min-h-[72dvh] sm:min-h-0 rounded-t-[28px] sm:rounded-[22px] p-5 sm:p-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
            {/* Mobile Bottom-Sheet Handle */}
            <div className="w-10 h-1 rounded-full bg-white/30 mx-auto -mt-1 mb-0.5 sm:hidden" />

            {/* Mode Tabs */}
            <div className="tabs glass" style={{ marginBottom: 0 }}>
              <button
                type="button"
                className={tab === 'login' ? 'on' : ''}
                onClick={() => {
                  setTab('login');
                  setLoading(false);
                  setError(null);
                  setFieldErrors({});
                  setConfirmVendorPaid(false);
                  setSignupOtpPending(false);
                }}
              >
                {L.tabLogin}
              </button>
              <button
                type="button"
                className={tab === 'register' ? 'on' : ''}
                onClick={() => {
                  setTab('register');
                  setLoading(false);
                  setError(null);
                  setFieldErrors({});
                  setConfirmVendorPaid(false);
                  setSignupOtpPending(false);
                }}
              >
                {L.tabRegister}
              </button>
            </div>

            {/* Top Role Selector (Admin hidden from regular tourists!) */}
            <div className="p-3 rounded-2xl bg-slate-950/50 border border-white/15 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white/90">
                  {tab === 'login' ? L.roleLoginTitle : L.roleRegTitle}
                </span>
                <span className="text-[#62d6f5] font-mono font-semibold">
                  {tab === 'register' && regRole === 'vendor' ? '$3.98 / oy' : ''}
                </span>
              </div>

              {tab === 'login' ? (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('customer');
                      setError(null);
                    }}
                    className={`min-h-[44px] px-2 rounded-xl border font-semibold transition-all ${
                      loginRole === 'customer'
                        ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white'
                        : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    👤 {L.roleCustomer}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginRole('vendor');
                      setError(null);
                    }}
                    className={`min-h-[44px] px-2 rounded-xl border font-semibold transition-all ${
                      loginRole === 'vendor'
                        ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white'
                        : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    🏪 {L.roleVendor}
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setRegRole('customer')}
                    className={`min-h-[44px] px-2.5 rounded-xl border font-semibold transition-all ${
                      regRole === 'customer'
                        ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white'
                        : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    👤 {L.roleCustomerFree}
                  </button>
                  <button
                    type="button"
                    onClick={() => setRegRole('vendor')}
                    className={`min-h-[44px] px-2.5 rounded-xl border font-semibold transition-all ${
                      regRole === 'vendor'
                        ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white'
                        : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10'
                    }`}
                  >
                    🏪 {L.roleVendorPaid}
                  </button>
                </div>
              )}
            </div>

            {tab === 'login' ? (
              <form onSubmit={handleLoginSubmit} noValidate className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('password');
                      setError(null);
                      setFieldErrors({});
                    }}
                    className={`min-h-[42px] px-2 rounded-xl border font-semibold ${
                      loginMethod === 'password'
                        ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white'
                        : 'border-white/20 text-white/75'
                    }`}
                  >
                    {L.methodPass}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginMethod('otp');
                      setError(null);
                      setFieldErrors({});
                    }}
                    className={`min-h-[42px] px-2 rounded-xl border font-semibold ${
                      loginMethod === 'otp'
                        ? 'border-[#62d6f5] bg-[#62d6f5]/20 text-white'
                        : 'border-white/20 text-white/75'
                    }`}
                  >
                    {L.methodOtp}
                  </button>
                </div>

                <div>
                  <label className="field">
                    <span>{L.emailOrUser}</span>
                    <input
                      type={loginMethod === 'otp' ? 'email' : 'text'}
                      required
                      value={loginIdentifier}
                      onChange={(e) => {
                        setLoginIdentifier(e.target.value);
                        clearFieldError('identifier');
                      }}
                      placeholder="name@gmail.com"
                      className={`min-h-[50px] bg-slate-900/60 border rounded-xl px-4 text-base text-white ${
                        fieldErrors.identifier ? 'border-rose-400' : 'border-white/25'
                      }`}
                    />
                  </label>
                  <InlineFieldError msg={fieldErrors.identifier} />
                </div>

                {loginMethod === 'otp' ? (
                  otpSent && (
                    <div className="flex flex-col gap-2">
                      <OtpCodeInput
                        label={L.otpInputLabel}
                        value={otpCode}
                        onChange={(v) => {
                          setOtpCode(v);
                          clearFieldError('otp');
                        }}
                        disabled={loading}
                      />
                      <InlineFieldError msg={fieldErrors.otp} />
                      <div className="flex items-center justify-between gap-2 text-[11px] text-white/70">
                        <span>{L.otpHint}</span>
                        <button
                          type="button"
                          disabled={otpCooldown > 0 || loading}
                          onClick={() => void handleSendOtp()}
                          className="text-[#62d6f5] font-semibold hover:underline disabled:opacity-50 shrink-0"
                        >
                          {otpCooldown > 0 ? L.waitSec(otpCooldown) : L.resend}
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <div>
                    <label className="field">
                      <span>{L.passwordLabel}</span>
                      <div className="relative flex items-center">
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError('password');
                          }}
                          placeholder="••••••••"
                          className={`w-full min-h-[50px] pr-12 bg-slate-900/60 border rounded-xl px-4 text-base text-white ${
                            fieldErrors.password ? 'border-rose-400' : 'border-white/25'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label="Parolni ko‘rsatish"
                          className="absolute right-3 w-8 h-8 grid place-items-center text-sm text-white/75 hover:text-white"
                        >
                          {showPass ? '🙈' : '👁'}
                        </button>
                      </div>
                    </label>
                    <InlineFieldError msg={fieldErrors.password} />
                    <button
                      type="button"
                      onClick={() => {
                        setLoginMethod('otp');
                        setError(null);
                        setFieldErrors({});
                      }}
                      className="text-[11px] text-[#62d6f5] hover:underline mt-1.5 inline-block"
                    >
                      {L.forgotPass}
                    </button>
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/35 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-pri w-full min-h-[50px] text-base font-bold sticky bottom-2 z-10 sm:static shadow-xl"
                  disabled={loading}
                >
                  {loading
                    ? L.waitingBtn
                    : loginMethod === 'otp' && !otpSent
                      ? L.sendOtpBtn
                      : L.signInBtn}
                </button>
              </form>
            ) : signupOtpPending ? (
              <form
                onSubmit={handleVerifySignupOtp}
                noValidate
                className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/65 border border-[#62d6f5]/40 flex flex-col gap-3.5"
              >
                <h3 className="text-base font-extrabold text-white">{L.verifyTitle}</h3>
                <p className="text-xs text-white/80">
                  <b>{email}</b> — {L.otpHint}
                </p>

                <div>
                  <OtpCodeInput
                    label={L.otpInputLabel}
                    value={signupOtpCode}
                    onChange={(v) => {
                      setSignupOtpCode(v);
                      clearFieldError('otp');
                    }}
                    disabled={loading}
                  />
                  <InlineFieldError msg={fieldErrors.otp} />
                </div>

                <div className="flex items-center justify-between text-xs text-white/65">
                  <span>{L.otpHint}</span>
                  <button
                    type="button"
                    disabled={otpCooldown > 0 || loading}
                    onClick={() => void handleResendSignupOtp()}
                    className="text-[#62d6f5] font-semibold hover:underline disabled:opacity-50 shrink-0"
                  >
                    {otpCooldown > 0 ? L.waitSec(otpCooldown) : L.resend}
                  </button>
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/35 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <div className="flex gap-2.5 sticky bottom-2 z-10 sm:static">
                  <button
                    type="submit"
                    className="btn btn-pri flex-1 min-h-[48px] text-sm"
                    disabled={loading}
                  >
                    {loading ? L.checking : L.verifySubmit}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost min-h-[48px] text-xs px-4"
                    onClick={() => setSignupOtpPending(false)}
                  >
                    {L.back}
                  </button>
                </div>
              </form>
            ) : confirmVendorPaid ? (
              <div className="p-4 rounded-2xl bg-violet-500/15 border border-violet-300/40 flex flex-col gap-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-extrabold text-white">
                    💎 {L.roleVendorPaid}
                  </h3>
                  <span className="px-3 py-1 rounded-full bg-[#62d6f5] text-slate-950 font-mono font-extrabold text-xs">
                    $3.98 / oy
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-white/90">
                  Sotuvchi bo‘limidan foydalanish va prokat jihozlarini joylash{' '}
                  <b>oyiga $3.98</b> turadi. Arizangiz Adminga yuboriladi, tasdiqlangandan so‘ng to‘lov oynasi ochiladi.
                </p>
                <div className="p-3 rounded-xl bg-slate-900/55 border border-white/15 text-xs space-y-1">
                  <div><b>{L.regFullName}:</b> {fullName}</div>
                  <div><b>{L.regPhone}:</b> {phone}</div>
                  <div><b>{L.regEmail}:</b> {email}</div>
                  <div><b>{L.vendorCatLabel}:</b> {vendorCategory}</div>
                  <div><b>{L.vendorBioLabel}:</b> {vendorBio}</div>
                </div>
                {error && (
                  <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/35 text-xs text-rose-200">
                    {error}
                  </div>
                )}
                <div className="flex flex-wrap gap-2.5 sticky bottom-2 z-10 sm:static">
                  <button
                    type="button"
                    className="btn btn-pri flex-1 min-h-[48px]"
                    disabled={loading}
                    onClick={() => void executeRegister()}
                  >
                    {loading ? L.sending : '✓ Ha, aniq yuborish'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost min-h-[48px]"
                    disabled={loading}
                    onClick={() => setConfirmVendorPaid(false)}
                  >
                    {L.back}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleRegisterSubmit} noValidate className="flex flex-col gap-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="field">
                      <span>{L.regFullName}</span>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          clearFieldError('fullName');
                        }}
                        placeholder="Azizbek Karimov"
                        className={`min-h-[48px] bg-slate-900/60 border rounded-xl px-3.5 text-base text-white ${
                          fieldErrors.fullName ? 'border-rose-400' : 'border-white/25'
                        }`}
                      />
                    </label>
                    <InlineFieldError msg={fieldErrors.fullName} />
                  </div>
                  <div>
                    <label className="field">
                      <span>{L.regPhone}</span>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => {
                          setPhone(e.target.value);
                          clearFieldError('phone');
                        }}
                        placeholder="+998 90 123 45 67"
                        className={`min-h-[48px] bg-slate-900/60 border rounded-xl px-3.5 text-base text-white ${
                          fieldErrors.phone ? 'border-rose-400' : 'border-white/25'
                        }`}
                      />
                    </label>
                    <InlineFieldError msg={fieldErrors.phone} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="field">
                      <span>{L.regBirth}</span>
                      <input
                        type="date"
                        required
                        value={birthDate}
                        onChange={(e) => {
                          setBirthDate(e.target.value);
                          clearFieldError('birthDate');
                        }}
                        className={`min-h-[48px] text-base ${
                          fieldErrors.birthDate ? '!border-rose-400' : ''
                        }`}
                      />
                    </label>
                    <InlineFieldError msg={fieldErrors.birthDate} />
                  </div>
                  <div>
                    <label className="field">
                      <span>{L.regEmail}</span>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldError('email');
                        }}
                        placeholder="name@gmail.com"
                        className={`min-h-[48px] text-base ${
                          fieldErrors.email ? '!border-rose-400' : ''
                        }`}
                      />
                    </label>
                    <InlineFieldError msg={fieldErrors.email} />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  <div>
                    <label className="field">
                      <span>{L.regPass}</span>
                      <div className="relative flex items-center">
                        <input
                          type={showPass ? 'text' : 'password'}
                          required
                          minLength={8}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError('password');
                          }}
                          placeholder="Skyway@2026!"
                          className={`w-full min-h-[48px] pr-12 bg-slate-900/60 border rounded-xl px-3.5 text-base text-white ${
                            fieldErrors.password ? 'border-rose-400' : 'border-white/25'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          aria-label="Parolni ko‘rsatish"
                          className="absolute right-3 w-8 h-8 grid place-items-center text-sm text-white/75 hover:text-white"
                        >
                          {showPass ? '🙈' : '👁'}
                        </button>
                      </div>
                    </label>
                    <InlineFieldError msg={fieldErrors.password} />
                  </div>

                  {/* Real-Time Password Strength Meter */}
                  <div className="p-3 rounded-xl bg-slate-950/55 border border-white/15 flex flex-col gap-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/70">{L.pwSecurity}</span>
                      <b className={passStrength.colorClass}>{passStrength.label}</b>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 h-1.5">
                      {[1, 2, 3, 4, 5].map((step) => (
                        <div
                          key={step}
                          className={`rounded-full transition-all duration-200 ${
                            passStrength.score >= step && passStrength.checks.noForbidden
                              ? passStrength.barColor
                              : 'bg-white/15'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] pt-0.5">
                      {[
                        { ok: passStrength.checks.minLength, text: L.pwRuleLen },
                        { ok: passStrength.checks.hasUpper, text: L.pwRuleUpper },
                        { ok: passStrength.checks.hasLower, text: L.pwRuleLower },
                        { ok: passStrength.checks.hasNumber, text: L.pwRuleNum },
                        { ok: passStrength.checks.hasSymbol, text: L.pwRuleSym },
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
                    {!passStrength.checks.noForbidden && (
                      <div className="text-[11px] text-rose-300">{L.pwForbidden}</div>
                    )}
                  </div>
                </div>

                {regRole === 'vendor' && (
                  <div className="p-3.5 rounded-2xl bg-violet-500/15 border border-violet-300/30 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-violet-200">
                        {L.vendorTitle}
                      </span>
                      <span className="text-xs font-extrabold font-mono text-[#62d6f5]">
                        $3.98 / oy
                      </span>
                    </div>
                    <label className="field">
                      <span>{L.vendorCatLabel}</span>
                      <select
                        value={vendorCategory}
                        onChange={(e) =>
                          setVendorCategory(e.target.value as RentalCategory)
                        }
                        className="min-h-[48px] text-base"
                      >
                        {VENDOR_CATEGORIES[lang].map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <div>
                      <label className="field">
                        <span>{L.vendorBioLabel}</span>
                        <textarea
                          rows={2}
                          required
                          value={vendorBio}
                          onChange={(e) => {
                            setVendorBio(e.target.value);
                            clearFieldError('vendorBio');
                          }}
                          placeholder={L.vendorBioPh}
                          className={`min-h-[52px] bg-slate-900/60 border rounded-xl px-3.5 py-2.5 text-base text-white ${
                            fieldErrors.vendorBio ? 'border-rose-400' : 'border-white/25'
                          }`}
                        />
                      </label>
                      <InlineFieldError msg={fieldErrors.vendorBio} />
                    </div>
                  </div>
                )}

                {error && (
                  <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-400/35 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-pri w-full min-h-[50px] text-base font-bold sticky bottom-2 z-10 sm:static shadow-xl"
                  disabled={loading}
                >
                  {loading
                    ? L.sending
                    : regRole === 'vendor'
                      ? L.regSubmitVendor
                      : L.regSubmitCustomer}
                </button>
              </form>
            )}

            {/* OAuth Buttons (Google & LinkedIn OIDC) */}
            <div className="pt-3 border-t border-white/15 flex flex-col gap-2.5">
              <div className="text-[11px] text-center text-white/60">
                {L.quickOauth}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleOAuth('google')}
                  className="btn btn-ghost min-h-[48px] text-xs sm:text-sm py-2.5 w-full justify-between px-4"
                >
                  <span className="inline-flex items-center gap-2">
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 10.2v3.9h5.4c-.2 1.2-1.5 3.6-5.4 3.6-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-2H12z"
                      />
                    </svg>
                    <span>{L.googleBtn}</span>
                  </span>
                  {oauthEnabled && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        oauthEnabled.google ? 'bg-[#3ddc97]' : 'bg-amber-400/70'
                      }`}
                      title={oauthEnabled.google ? 'Ulangan' : 'Sozlanmagan'}
                    />
                  )}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleOAuth('linkedin_oidc')}
                  className="btn btn-ghost min-h-[48px] text-xs sm:text-sm py-2.5 w-full justify-between px-4"
                >
                  <span className="inline-flex items-center gap-2">
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#0A66C2"
                        d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z"
                      />
                    </svg>
                    <span>{L.linkedinBtn}</span>
                  </span>
                  {oauthEnabled && (
                    <span
                      className={`w-2 h-2 rounded-full ${
                        oauthEnabled.linkedin_oidc ? 'bg-[#3ddc97]' : 'bg-amber-400/70'
                      }`}
                      title={oauthEnabled.linkedin_oidc ? 'Ulangan' : 'Sozlanmagan'}
                    />
                  )}
                </button>
              </div>
            </div>

            {/* DEV-only quick sandbox switchers (never bundled into production builds) */}
            {import.meta.env.DEV && (
              <div className="pt-3 border-t border-dashed border-white/15 flex flex-col gap-2">
                <span className="text-[10px] uppercase tracking-wider text-white/50 text-center">
                  DEV Sandbox (faqat lokal test)
                </span>
                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleDevRoleSwitch('customer')}
                    className="py-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-white/80 font-semibold"
                  >
                    DEV Haridor
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDevRoleSwitch('vendor')}
                    className="py-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-white/80 font-semibold"
                  >
                    DEV Sotuvchi
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDevRoleSwitch('admin')}
                    className="py-2 rounded-lg bg-white/5 hover:bg-white/15 border border-white/15 text-white/80 font-semibold"
                  >
                    DEV Admin
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
