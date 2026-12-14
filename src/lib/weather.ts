import type {
  DailyForecastItem,
  LiveWeather,
  LocalizedText,
  WeatherConditionKind,
} from '../types';

const CHIMGAN_LAT = 41.525;
const CHIMGAN_LON = 70.015;
const BASE_LAT = 41.535;
const BASE_LON = 70.005;
const TASHKENT_LAT = 41.2995;
const TASHKENT_LON = 69.2401;

const WEATHER_CACHE_KEY = 'skyway_weather_cache_v3';

const WEEKDAYS_UZ = ['YA', 'DU', 'SE', 'CH', 'PA', 'JU', 'SH'];
const WEEKDAYS_EN = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const WEEKDAYS_RU = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];

function classifyWmo(code: number): {
  kind: WeatherConditionKind;
  condition: LocalizedText;
} {
  if (code === 0) {
    return {
      kind: 'clear',
      condition: { uz: 'Ochiq osmon', en: 'Clear sky', ru: 'Ясно' },
    };
  }
  if (code === 1 || code === 2) {
    return {
      kind: 'partly-cloudy',
      condition: { uz: 'Biroz bulutli', en: 'Partly cloudy', ru: 'Переменная облачность' },
    };
  }
  if (code === 3) {
    return {
      kind: 'cloudy',
      condition: { uz: 'Bulutli', en: 'Cloudy', ru: 'Облачно' },
    };
  }
  if (code === 45 || code === 48) {
    return {
      kind: 'fog',
      condition: { uz: 'Tumanli', en: 'Foggy', ru: 'Туман' },
    };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return {
      kind: 'snow',
      condition: {
        uz: code >= 75 || code >= 85 ? 'Kuchli qor' : 'Qor yog‘moqda',
        en: code >= 75 || code >= 85 ? 'Heavy snow' : 'Snowfall',
        ru: code >= 75 || code >= 85 ? 'Сильный снег' : 'Снегопад',
      },
    };
  }
  if (code >= 95) {
    return {
      kind: 'storm',
      condition: { uz: 'Momaqaldiroq', en: 'Thunderstorm', ru: 'Гроза' },
    };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return {
      kind: 'rain',
      condition: { uz: 'Yog‘ingarchilik', en: 'Rain / Sleet', ru: 'Осадки' },
    };
  }
  return {
    kind: 'partly-cloudy',
    condition: { uz: 'Tog‘ havosi', en: 'Alpine weather', ru: 'Горная погода' },
  };
}

function getDayLabel(dateStr: string, idx: number): LocalizedText {
  if (idx === 0) {
    return { uz: 'BU', en: 'TD', ru: 'СЕ' };
  }
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const dow = dt.getUTCDay();
  return {
    uz: WEEKDAYS_UZ[dow] ?? 'KU',
    en: WEEKDAYS_EN[dow] ?? 'DY',
    ru: WEEKDAYS_RU[dow] ?? 'ДН',
  };
}

function scoreComfortDay(item: DailyForecastItem): number {
  let score = 100;
  if (item.kind === 'clear') score += 25;
  else if (item.kind === 'partly-cloudy') score += 15;
  else if (item.kind === 'cloudy') score += 0;
  else if (item.kind === 'fog') score -= 25;
  else if (item.kind === 'rain') score -= 35;
  else if (item.kind === 'storm') score -= 60;
  else if (item.kind === 'snow') score -= 10;

  if (typeof item.windMaxMps === 'number') {
    score -= Math.min(40, item.windMaxMps * 3);
  }
  if (typeof item.precipProb === 'number') {
    score -= Math.round(item.precipProb * 0.4);
  }
  if (item.tempMaxC < -12) score -= 10;
  return score;
}

function markBestDay(items: DailyForecastItem[]): {
  daily: DailyForecastItem[];
  bestDayIndex: number;
} {
  if (items.length === 0) return { daily: items, bestDayIndex: 0 };
  let bestIdx = 0;
  let bestScore = -Infinity;
  items.forEach((d, idx) => {
    const s = scoreComfortDay(d);
    if (s > bestScore) {
      bestScore = s;
      bestIdx = idx;
    }
  });
  return {
    bestDayIndex: bestIdx,
    daily: items.map((d, idx) => ({ ...d, isBestDay: idx === bestIdx })),
  };
}

function buildFallbackDaily(): { daily: DailyForecastItem[]; bestDayIndex: number } {
  const out: DailyForecastItem[] = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const kind: WeatherConditionKind =
      i === 1 ? 'snow' : i === 2 || i === 5 ? 'clear' : 'partly-cloudy';
    out.push({
      date: iso,
      dayLabel: getDayLabel(iso, i),
      tempMaxC: -1 + (i % 3),
      tempMinC: -8 + (i % 3),
      wmoCode: kind === 'clear' ? 0 : kind === 'snow' ? 71 : 2,
      kind,
      windMaxMps: kind === 'clear' ? 2.4 : 4.2,
      precipProb: kind === 'snow' ? 65 : kind === 'clear' ? 5 : 20,
    });
  }
  return markBestDay(out);
}

export function getInitialWeather(): LiveWeather {
  try {
    const raw = localStorage.getItem(WEATHER_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LiveWeather;
      if (
        typeof parsed?.tempC === 'number' &&
        Array.isArray(parsed?.daily) &&
        parsed.daily.length >= 7
      ) {
        return { ...parsed, source: 'cached' };
      }
    }
  } catch {
    // ignore cache error
  }
  const fb = buildFallbackDaily();
  return {
    tempC: -4,
    feelsLikeC: -7,
    windKmh: 12,
    windMps: 3.3,
    condition: { uz: 'Qorli / Ochiq', en: 'Alpine crisp', ru: 'Горная свежесть' },
    kind: 'partly-cloudy',
    isDay: true,
    humidity: 68,
    updatedAt: '--:--',
    source: 'fallback',
    daily: fb.daily,
    bestDayIndex: fb.bestDayIndex,
    baseTempC: 3,
    tashkentTempC: 9,
  };
}

async function fetchJsonWithTimeout(url: string, ms = 6500): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchChimganWeather(): Promise<LiveWeather> {
  const peakUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${CHIMGAN_LAT}&longitude=${CHIMGAN_LON}` +
    `&elevation=3309` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max,precipitation_probability_max` +
    `&forecast_days=7&timezone=Asia%2FTashkent`;

  const baseUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${BASE_LAT}&longitude=${BASE_LON}` +
    `&elevation=1686&current=temperature_2m&timezone=Asia%2FTashkent`;

  const tashkentUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${TASHKENT_LAT}&longitude=${TASHKENT_LON}` +
    `&current=temperature_2m&timezone=Asia%2FTashkent`;

  const [peakJson, baseJson, tashkentJson] = await Promise.all([
    fetchJsonWithTimeout(peakUrl),
    fetchJsonWithTimeout(baseUrl),
    fetchJsonWithTimeout(tashkentUrl),
  ]);

  const cur = peakJson?.current as Record<string, unknown> | undefined;
  if (!cur || typeof cur.temperature_2m !== 'number') {
    return getInitialWeather();
  }

  const wmoCode = Number(cur.weather_code ?? 0);
  const { kind, condition } = classifyWmo(wmoCode);
  const windKmh = Math.round(Number(cur.wind_speed_10m ?? 10));
  const windMps = Math.round((windKmh / 3.6) * 10) / 10;

  const dailyRaw = peakJson?.daily as
    | {
        time?: string[];
        weather_code?: number[];
        temperature_2m_max?: number[];
        temperature_2m_min?: number[];
        wind_speed_10m_max?: number[];
        precipitation_probability_max?: number[];
      }
    | undefined;

  const rawDays: DailyForecastItem[] =
    Array.isArray(dailyRaw?.time) && dailyRaw.time.length > 0
      ? dailyRaw.time.slice(0, 7).map((date, idx) => {
          const code = Number(dailyRaw.weather_code?.[idx] ?? wmoCode);
          const windMaxKmh = Number(dailyRaw.wind_speed_10m_max?.[idx] ?? windKmh);
          return {
            date,
            dayLabel: getDayLabel(date, idx),
            tempMaxC: Math.round(
              Number(dailyRaw.temperature_2m_max?.[idx] ?? cur.temperature_2m)
            ),
            tempMinC: Math.round(
              Number(dailyRaw.temperature_2m_min?.[idx] ?? cur.temperature_2m)
            ),
            wmoCode: code,
            kind: classifyWmo(code).kind,
            windMaxMps: Math.round((windMaxKmh / 3.6) * 10) / 10,
            precipProb:
              typeof dailyRaw.precipitation_probability_max?.[idx] === 'number'
                ? Math.round(dailyRaw.precipitation_probability_max[idx])
                : undefined,
          };
        })
      : buildFallbackDaily().daily;

  const { daily, bestDayIndex } = markBestDay(rawDays);

  const baseCur = baseJson?.current as Record<string, unknown> | undefined;
  const tashCur = tashkentJson?.current as Record<string, unknown> | undefined;

  const result: LiveWeather = {
    tempC: Math.round(Number(cur.temperature_2m)),
    feelsLikeC: Math.round(Number(cur.apparent_temperature ?? cur.temperature_2m)),
    windKmh,
    windMps,
    condition,
    kind,
    isDay: cur.is_day === undefined ? true : Number(cur.is_day) === 1,
    humidity: Math.round(Number(cur.relative_humidity_2m ?? 65)),
    updatedAt: new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Tashkent',
    }),
    source: 'open-meteo',
    daily,
    bestDayIndex,
    baseTempC:
      typeof baseCur?.temperature_2m === 'number'
        ? Math.round(baseCur.temperature_2m)
        : undefined,
    tashkentTempC:
      typeof tashCur?.temperature_2m === 'number'
        ? Math.round(tashCur.temperature_2m)
        : undefined,
  };

  try {
    localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(result));
  } catch {
    // ignore storage quota errors
  }

  return result;
}

export const CHIMGAN_LOCATION = {
  lat: CHIMGAN_LAT,
  lng: CHIMGAN_LON,
  altitude: '3,309 m',
  g1Altitude: '1,686 m',
  region: {
    uz: 'Bo‘stonliq tumani, Toshkent viloyati, O‘zbekiston',
    en: 'Bostanliq District, Tashkent Region, Uzbekistan',
    ru: 'Бостанлыкский район, Ташкентская область, Узбекистан',
  },
  mapsUrl: `https://maps.google.com/?q=${CHIMGAN_LAT},${CHIMGAN_LON}`,
};
