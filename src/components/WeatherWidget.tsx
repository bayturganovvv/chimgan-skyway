import { CHIMGAN_LOCATION } from '../lib/weather';
import type { Lang, LiveWeather, WeatherConditionKind } from '../types';

interface WeatherWidgetProps {
  lang: Lang;
  weather: LiveWeather;
  variant?: 'hero' | 'compact';
  openingLabel?: string;
  onRefreshWeather?: () => void;
}

export function WeatherIllustration({
  kind,
  isDay = true,
  size = 64,
}: {
  kind: WeatherConditionKind;
  isDay?: boolean;
  size?: number;
}) {
  if (kind === 'clear') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        {isDay ? (
          <>
            <circle cx="32" cy="32" r="14" fill="url(#sunGrad)" />
            <g stroke="#fbbf24" strokeWidth="3" strokeLinecap="round">
              <line x1="32" y1="7" x2="32" y2="12" />
              <line x1="32" y1="52" x2="32" y2="57" />
              <line x1="7" y1="32" x2="12" y2="32" />
              <line x1="52" y1="32" x2="57" y2="32" />
              <line x1="14.3" y1="14.3" x2="18" y2="18" />
              <line x1="46" y1="46" x2="49.7" y2="49.7" />
              <line x1="49.7" y1="14.3" x2="46" y2="18" />
              <line x1="18" y1="46" x2="14.3" y2="49.7" />
            </g>
          </>
        ) : (
          <path d="M41 16a16 16 0 1 0 11 27.5A14 14 0 0 1 41 16z" fill="#93c5fd" />
        )}
        <defs>
          <linearGradient id="sunGrad" x1="18" y1="18" x2="46" y2="46">
            <stop stopColor="#fde047" />
            <stop offset="1" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
      </svg>
    );
  }

  if (kind === 'snow') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M20 40h25a10 10 0 0 0 1.4-19.9A13 13 0 0 0 21 22a9 9 0 0 0-1 18z"
          fill="#e2e8f0"
        />
        <g fill="#62d6f5">
          <circle cx="22" cy="48" r="2.6" />
          <circle cx="32" cy="52" r="2.6" />
          <circle cx="42" cy="48" r="2.6" />
          <circle cx="27" cy="56" r="2" />
          <circle cx="37" cy="56" r="2" />
        </g>
      </svg>
    );
  }

  if (kind === 'rain' || kind === 'storm') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M20 39h25a10 10 0 0 0 1.4-19.9A13 13 0 0 0 21 21a9 9 0 0 0-1 18z"
          fill="#cbd5e1"
        />
        <g stroke="#62d6f5" strokeWidth="3" strokeLinecap="round">
          <line x1="23" y1="45" x2="20" y2="53" />
          <line x1="33" y1="45" x2="30" y2="53" />
          <line x1="43" y1="45" x2="40" y2="53" />
        </g>
      </svg>
    );
  }

  if (kind === 'cloudy' || kind === 'fog') {
    return (
      <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
        <path
          d="M18 44h28a10 10 0 0 0 1.4-19.9A13 13 0 0 0 22 25a9.5 9.5 0 0 0-4 19z"
          fill="#e2e8f0"
        />
        {kind === 'fog' && (
          <g stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round">
            <line x1="18" y1="50" x2="46" y2="50" />
            <line x1="22" y1="55" x2="42" y2="55" />
          </g>
        )}
      </svg>
    );
  }

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="42" cy="24" r="11" fill="url(#pcSun)" />
      <path
        d="M17 46h27a9.5 9.5 0 0 0 1.2-18.9A12 12 0 0 0 22 29a8.5 8.5 0 0 0-5 17z"
        fill="#f8fafc"
      />
      <defs>
        <linearGradient id="pcSun" x1="31" y1="13" x2="53" y2="35">
          <stop stopColor="#fde047" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
      </defs>
    </svg>
  );
}

const LABELS = {
  uz: {
    regionTag: 'CHIMYON · 1,686 M → 3,309 M',
    feelsLike: 'His qilinishi',
    humidity: 'namlik',
    cableOpen: 'Katta kabina: 2,009 kishi/soat',
    baseStation: 'Pastki bekat (1,686 m)',
    tashkent: 'Toshkent shahri',
    live: 'Live (1 daq)',
    cached: 'Saqlangan',
    forecastPill: '7 kunlik prognoz',
    bestDay: 'Qulay',
    map: 'Xarita',
    launchStatus: 'Ochilish holati',
  },
  en: {
    regionTag: 'CHIMGAN · 1,686 M → 3,309 M',
    feelsLike: 'Feels like',
    humidity: 'humidity',
    cableOpen: 'Gondola: 2,009 pax/h',
    baseStation: 'Lower Station (1,686 m)',
    tashkent: 'Tashkent',
    live: 'Live (1m)',
    cached: 'Cached',
    forecastPill: '7-day forecast',
    bestDay: 'Best',
    map: 'Map',
    launchStatus: 'Launch status',
  },
  ru: {
    regionTag: 'ЧИМГАН · 1 686 М → 3 309 М',
    feelsLike: 'Ощущается',
    humidity: 'влажность',
    cableOpen: 'Гондола: 2 009 чел/ч',
    baseStation: 'Нижняя станция (1 686 м)',
    tashkent: 'Ташкент',
    live: 'Live (1 мин)',
    cached: 'Кэш',
    forecastPill: 'Прогноз 7 дней',
    bestDay: 'Лучший',
    map: 'Карта',
    launchStatus: 'Статус запуска',
  },
} as const;

export function WeatherWidget({
  lang,
  weather,
  variant = 'hero',
  openingLabel,
  onRefreshWeather,
}: WeatherWidgetProps) {
  const L = LABELS[lang];
  const isCompact = variant === 'compact';

  return (
    <aside
      className={`rounded-[22px] border border-white/25 bg-gradient-to-br from-[#0b1b32]/90 via-[#102544]/85 to-[#081224]/95 shadow-2xl overflow-hidden ${
        isCompact
          ? 'p-4 sm:p-5 w-full'
          : 'p-4 sm:p-6 w-full max-w-md mx-auto lg:mx-0 lg:justify-self-end'
      }`}
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#62d6f5]/15 text-[#62d6f5] border border-[#62d6f5]/35 font-mono">
            <span className="dot" />
            {weather.source === 'open-meteo' ? L.live : L.cached} · {weather.updatedAt}
          </span>
          <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-white/80 border border-white/15">
            {L.forecastPill}
          </span>
        </div>

        {onRefreshWeather && (
          <button
            type="button"
            onClick={onRefreshWeather}
            title="Yangilash"
            className="text-[11px] px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white border border-white/15 transition-colors"
          >
            ↻
          </button>
        )}
      </div>

      {/* Main Weather Card */}
      <div className="rounded-[20px] bg-white/[0.06] border border-white/15 p-4 sm:p-5 flex flex-col gap-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold tracking-[0.12em] text-white/75 uppercase font-mono">
              {L.regionTag}
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#62d6f5] flex-wrap">
              <span>{weather.condition[lang]}</span>
              <span className="text-white/40">•</span>
              <span className="text-[#3ddc97] font-mono">{L.cableOpen}</span>
            </div>
            <div className="text-5xl sm:text-[54px] font-extrabold font-mono tracking-tight text-[#62d6f5] leading-none mt-2.5">
              {weather.tempC}°
            </div>
          </div>

          <div className="shrink-0 -mt-1">
            <WeatherIllustration
              kind={weather.kind}
              isDay={weather.isDay}
              size={isCompact ? 56 : 68}
            />
          </div>
        </div>

        <div className="text-xs text-white/80">
          {L.feelsLike}{' '}
          <b className="text-white font-mono">{weather.feelsLikeC}°</b>
          <span className="mx-1.5 text-white/40">·</span>
          <b className="text-white font-mono">{weather.humidity}%</b> {L.humidity}
          <span className="mx-1.5 text-white/40">·</span>
          <b className="text-white font-mono">{weather.windMps} m/s</b>
        </div>

        {/* 7-Day Horizontal Forecast Strip with "Qulay kun" */}
        <div className="grid grid-cols-7 gap-1 pt-3 border-t border-white/15 text-center">
          {weather.daily.slice(0, 7).map((day, i) => (
            <div
              key={day.date}
              className={`min-w-0 rounded-xl py-1.5 px-0.5 flex flex-col items-center gap-1 ${
                day.isBestDay
                  ? 'bg-[#3ddc97]/15 border border-[#3ddc97]/50'
                  : i === 0
                    ? 'bg-[#62d6f5]/15 border border-[#62d6f5]/40'
                    : 'bg-white/[0.04]'
              }`}
            >
              <span
                className={`text-[10px] font-bold tracking-wider ${
                  day.isBestDay
                    ? 'text-[#3ddc97]'
                    : i === 0
                      ? 'text-[#62d6f5]'
                      : 'text-white/65'
                }`}
              >
                {day.dayLabel[lang]}
              </span>
              <WeatherIllustration kind={day.kind} isDay size={20} />
              <div className="text-xs font-extrabold font-mono text-white leading-tight">
                {day.tempMaxC}°
              </div>
              <div className="text-[10px] font-mono text-white/55 leading-tight">
                {day.tempMinC}°
              </div>
              {day.isBestDay && (
                <span className="text-[9px] font-bold text-[#3ddc97] leading-none">
                  ★ {L.bestDay}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Station & City Comparison Rows */}
        <div className="pt-2.5 border-t border-white/15 flex flex-col gap-1.5 text-xs">
          <div className="flex items-center justify-between text-white/80">
            <span>{L.baseStation}</span>
            <b className="text-white font-mono">
              {weather.baseTempC !== undefined ? `${weather.baseTempC}°` : '—'}
            </b>
          </div>
          <div className="flex items-center justify-between text-white/80">
            <span>{L.tashkent}</span>
            <b className="text-white font-mono">
              {weather.tashkentTempC !== undefined ? `${weather.tashkentTempC}°` : '—'}
            </b>
          </div>
        </div>
      </div>

      {/* Footer Info (GPS & Launch Status on Hero variant) */}
      {!isCompact && (
        <div className="mt-3.5 pt-3 border-t border-white/15 flex flex-col gap-2 text-xs">
          <div className="flex items-center justify-between gap-2 text-white/75">
            <span className="font-mono">
              📍 {CHIMGAN_LOCATION.lat}° N, {CHIMGAN_LOCATION.lng}° E
            </span>
            <a
              href={CHIMGAN_LOCATION.mapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#62d6f5] font-semibold hover:underline"
            >
              {L.map} ↗
            </a>
          </div>
          {openingLabel && (
            <div className="flex items-center justify-between pt-1">
              <span className="text-white/75">{L.launchStatus}</span>
              <b className="text-sm font-mono text-[#62d6f5]">{openingLabel}</b>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
