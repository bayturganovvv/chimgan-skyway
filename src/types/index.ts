export type Lang = 'uz' | 'en' | 'ru';

export type LocalizedText = Record<Lang, string>;

export type UserRole = 'customer' | 'vendor' | 'admin';

export type VendorStatus = 'none' | 'pending' | 'approved' | 'blocked';

export type RentalCategory = 'ski' | 'snowboard' | 'clothing' | 'instructor' | 'other';

export type NavSection =
  | 'overview'
  | 'tickets'
  | 'rental'
  | 'restaurant'
  | 'my-tickets'
  | 'profile'
  | 'auth'
  | 'vendor-portal'
  | 'admin-portal';

export type PaymentMethod =
  | 'Click'
  | 'Payme'
  | 'Uzcard / Humo'
  | 'Visa / Mastercard'
  | 'Cash';

export type OrderStatus = 'pending' | 'paid' | 'used' | 'cancelled';

export interface TicketItem {
  id: string;
  slug: string;
  ico: string;
  iconImage?: string;
  name: LocalizedText;
  desc: LocalizedText;
  price: number;
  bgImage?: string;
  isActive: boolean;
}

export interface VendorRentalItem {
  id: string;
  vendorId: string;
  vendorName?: string;
  vendorPhone?: string;
  title: LocalizedText;
  category: RentalCategory;
  price: number;
  sizes: string[];
  imageUrl: string;
  isActive: boolean;
}

export interface CartItem {
  key: string;
  name: LocalizedText;
  detail?: string;
  price: number;
  qty: number;
  vendorId?: string;
  isRental?: boolean;
}

export interface PassData {
  id: string;
  dateLabel: string;
  visitDate: string;
  paymentMethod: PaymentMethod;
  items: CartItem[];
  total: number;
  grossAmount?: number;
  platformFeeUzs?: number;
  partnerNetUzs?: number;
  gatewayMode?: 'sandbox' | 'live';
  paymentRef?: string;
  paidAt?: string;
  status: OrderStatus;
  savedToDb: boolean;
  customerLat?: number;
  customerLng?: number;
  locationUpdatedAt?: string;
  rentalExpiresAt?: string;
  customerName?: string;
  customerPhone?: string;
  vendorId?: string;
  createdAt?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  birthDate: string;
  avatarUrl?: string;
  role: UserRole;
  vendorStatus: VendorStatus;
  vendorCategory: string;
  vendorBio: string;
  activationCode?: string;
  subscriptionPaid: boolean;
  subscriptionExpiresAt?: string;
  createdAt?: string;
}

export interface VendorPaymentRecord {
  id: string;
  vendorId: string;
  vendorEmail?: string;
  amountUsd: number;
  paymentMethod: PaymentMethod;
  qrRef: string;
  status: 'pending' | 'paid' | 'cash_pending' | 'approved' | 'rejected';
  createdAt: string;
}

export type WeatherConditionKind =
  | 'clear'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm';

export interface DailyForecastItem {
  date: string;
  dayLabel: LocalizedText;
  tempMaxC: number;
  tempMinC: number;
  wmoCode: number;
  kind: WeatherConditionKind;
  windMaxMps?: number;
  precipProb?: number;
  isBestDay?: boolean;
}

export interface LiveWeather {
  tempC: number;
  feelsLikeC: number;
  windKmh: number;
  windMps: number;
  condition: LocalizedText;
  kind: WeatherConditionKind;
  isDay: boolean;
  humidity: number;
  updatedAt: string;
  source: 'open-meteo' | 'cached' | 'fallback';
  daily: DailyForecastItem[];
  bestDayIndex: number;
  baseTempC?: number;
  tashkentTempC?: number;
}

export interface PaymentSettings {
  cardNumber: string;
  cardHolder: string;
  clickServiceId: string;
  paymeMerchantId: string;
}
