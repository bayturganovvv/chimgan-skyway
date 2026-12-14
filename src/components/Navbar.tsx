import { I18N } from '../data/chimganData';
import type { Lang, LiveWeather, NavSection, UserProfile } from '../types';

interface NavbarProps {
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  activeSection: NavSection;
  canGoBack: boolean;
  onBack: () => void;
  onSelectSection: (s: NavSection) => void;
  cartCount: number;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  user: UserProfile | null;
  weather: LiveWeather;
}

const LANGS: Lang[] = ['uz', 'en', 'ru'];

export function Navbar({
  lang,
  onLangChange,
  activeSection,
  canGoBack,
  onBack,
  onSelectSection,
  cartCount,
  onOpenCart,
  onOpenAuth,
  user,
  weather,
}: NavbarProps) {
  const t = I18N[lang];
  const isAdmin = user?.role === 'admin';

  const navBtnClass = (active: boolean, variant: 'default' | 'primary' | 'vendor' | 'admin' = 'default') => {
    const base =
      'flex-1 xl:flex-none shrink-0 text-center px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs md:text-sm font-semibold whitespace-nowrap transition-all';
    if (variant === 'primary') {
      return `${base} ${active ? 'bg-[#62d6f5] text-slate-950 shadow' : 'text-white/85 hover:bg-white/15'}`;
    }
    if (variant === 'vendor') {
      return `${base} ${
        active
          ? 'bg-violet-400 text-slate-950 shadow'
          : 'bg-violet-500/25 border border-violet-300/40 text-white hover:bg-violet-500/40'
      }`;
    }
    if (variant === 'admin') {
      return `${base} ${
        active
          ? 'bg-emerald-400 text-slate-950 shadow'
          : 'bg-emerald-500/25 border border-emerald-300/40 text-white hover:bg-emerald-500/40'
      }`;
    }
    return `${base} ${active ? 'bg-white text-slate-950 shadow' : 'text-white/85 hover:bg-white/15'}`;
  };

  return (
    <header className="site-header">
      <div className="wrap">
        <div className="nav flex-wrap xl:flex-nowrap">
          <div className="order-1 flex items-center gap-2">
            {canGoBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Orqaga"
                title="Orqaga"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 border border-white/25 text-white shrink-0"
              >
                ← <span className="hidden sm:inline">Orqaga</span>
              </button>
            )}
            {/* Logo */}
            <button
              type="button"
              className="logo"
              onClick={() =>
                onSelectSection(isAdmin ? 'admin-portal' : 'overview')
              }
            >
              <svg
                viewBox="0 0 32 32"
                fill="none"
                stroke="#62d6f5"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M2 26 12 10l6 9 4-6 8 13z" />
              </svg>
              <span>{t.brand}</span>
            </button>
          </div>

          {/* Navigation: edge-to-edge full width row on mobile/tablet, centered on wide desktop */}
          <nav className="order-3 xl:order-2 basis-full xl:basis-auto w-full xl:w-auto flex items-center justify-between xl:justify-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar max-w-full py-1.5 border-t border-white/10 xl:border-t-0 xl:py-0">
            {!isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => onSelectSection('tickets')}
                  className={navBtnClass(activeSection === 'tickets', 'primary')}
                >
                  {t.navTickets}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSection('overview')}
                  className={navBtnClass(activeSection === 'overview')}
                >
                  {t.navOverview}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSection('rental')}
                  className={navBtnClass(activeSection === 'rental')}
                >
                  {t.navRental}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectSection('restaurant')}
                  className={navBtnClass(activeSection === 'restaurant')}
                >
                  {t.navRestaurant}
                </button>
              </>
            )}

            {user && !isAdmin && (
              <button
                type="button"
                onClick={() => onSelectSection('my-tickets')}
                className={navBtnClass(activeSection === 'my-tickets')}
              >
                {t.navMyTickets}
              </button>
            )}

            {user?.role === 'vendor' && (
              <button
                type="button"
                onClick={() => onSelectSection('vendor-portal')}
                className={navBtnClass(activeSection === 'vendor-portal', 'vendor')}
              >
                {t.navVendor}
              </button>
            )}

            {isAdmin && (
              <button
                type="button"
                onClick={() => onSelectSection('admin-portal')}
                className={navBtnClass(activeSection === 'admin-portal', 'admin')}
              >
                {t.navAdmin}
              </button>
            )}
          </nav>

          {/* Controls: Language, Profile/Login, Cart (above nav links on wrapped views, right on desktop) */}
          <div className="nav-r order-2 xl:order-3">
            <div className="lang" role="group" aria-label="Language">
              {LANGS.map((l) => (
                <button
                  key={l}
                  type="button"
                  className={l === lang ? 'on' : ''}
                  onClick={() => onLangChange(l)}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={
                user
                  ? 'cartbtn'
                  : 'px-3.5 py-2 rounded-full text-xs font-bold bg-white/15 border border-white/30 hover:bg-white/25 transition-colors'
              }
              onClick={onOpenAuth}
              aria-label={t.authBtn}
              title={user ? `${user.fullName || user.email} (${user.role})` : t.authBtn}
            >
              {user ? (
                <>
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={user.fullName || user.email}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <svg
                      width="19"
                      height="19"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  )}
                  <span
                    className="badge"
                    style={{
                      minWidth: 10,
                      width: 10,
                      height: 10,
                      top: 0,
                      right: 0,
                      padding: 0,
                      background: 'var(--ok)',
                    }}
                  />
                </>
              ) : (
                <span>{t.authBtn}</span>
              )}
            </button>

            {user && user.role !== 'admin' && (
              <button
                type="button"
                className="cartbtn"
                onClick={onOpenCart}
                aria-label={t.cart}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M3 4h2l2.4 11h10.2L20 7H6" />
                  <circle cx="9" cy="20" r="1.4" />
                  <circle cx="17" cy="20" r="1.4" />
                </svg>
                <span className="badge">{cartCount}</span>
              </button>
            )}
          </div>
        </div>

        {/* Live Telemetry Bar */}
        <div className="tele">
          <div>
            {t.altitude}
            <b>3,309 m</b>
          </div>
          <div>
            {t.temp}
            <b>
              {weather.tempC}°C · {weather.condition[lang]}
            </b>
          </div>
          <div>
            {t.wind}
            <b>{weather.windKmh} km/h</b>
          </div>
          <div>
            {t.humidity}
            <b>{weather.humidity}%</b>
          </div>
          <div>
            {t.cableCar}
            <b>
              <span className="dot" />
              {t.cableActive}
            </b>
          </div>
        </div>
      </div>
    </header>
  );
}
