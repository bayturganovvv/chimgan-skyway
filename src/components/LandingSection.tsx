import { useEffect, useRef, useState, type FormEvent } from 'react';
import { I18N } from '../data/chimganData';
import {
  ATTRACTIONS,
  CABLE_SYSTEMS,
  PROJECT_COPY,
  PROJECT_STATUS,
  formatCapacityPph,
} from '../lib/projectData';
import { validateEmail } from '../lib/validation';
import type { Lang, LiveWeather, NavSection, TicketItem } from '../types';
import { WeatherIllustration, WeatherWidget } from './WeatherWidget';

interface LandingSectionProps {
  lang: Lang;
  weather: LiveWeather;
  tickets: TicketItem[];
  officialOpeningDate?: string | null;
  onNavigate: (section: NavSection) => void;
  onRefreshWeather?: () => void;
}

const WEEK_LABELS = {
  uz: {
    title: '7 kunlik Chimyon ob-havosi va Qulay kun tavsiyasi',
    bestBadge: '★ Qulay kun',
    bestSummary: (day: string, max: number, min: number, wind?: number) =>
      `Eng qulay kun: ${day} (${max}° / ${min}°${wind !== undefined ? ` · shamol ${wind} m/s` : ''}) — osma yo‘l va sayohat uchun ideal sharoit.`,
    soonLabel: 'Tez orada',
    dropTime: 'Ko‘tarilish / Vaqt',
    lowerG1: 'Pastki bekat (G1)',
    cabinsInt: 'Kabinalar / Oraliq',
    length: 'Yo‘l uzunligi',
    drop: 'Ko‘tarilish balandligi',
    capacity: 'Kabina / Kreslo sig‘imi',
    speedInt: 'Tezlik / Oraliq',
    seats: 'o‘rin',
  },
  en: {
    title: '7-Day Chimgan Weather & Best Day Recommendation',
    bestBadge: '★ Best day',
    bestSummary: (day: string, max: number, min: number, wind?: number) =>
      `Best day to visit: ${day} (${max}° / ${min}°${wind !== undefined ? ` · wind ${wind} m/s` : ''}) — optimal alpine conditions.`,
    soonLabel: 'Coming soon',
    dropTime: 'Vertical / Ride time',
    lowerG1: 'Lower station (G1)',
    cabinsInt: 'Cabins / Interval',
    length: 'Rope length',
    drop: 'Vertical climb',
    capacity: 'Cabin / Chair seats',
    speedInt: 'Speed / Interval',
    seats: 'seats',
  },
  ru: {
    title: 'Прогноз на 7 дней в Чимгане и лучший день',
    bestBadge: '★ Лучший день',
    bestSummary: (day: string, max: number, min: number, wind?: number) =>
      `Лучший день для поездки: ${day} (${max}° / ${min}°${wind !== undefined ? ` · ветер ${wind} м/с` : ''}) — комфортные условия.`,
    soonLabel: 'Скоро',
    dropTime: 'Подъём / Время',
    lowerG1: 'Нижняя станция (G1)',
    cabinsInt: 'Кабины / Интервал',
    length: 'Длина дороги',
    drop: 'Высота подъёма',
    capacity: 'Мест в кабине',
    speedInt: 'Скорость / Интервал',
    seats: 'мест',
  },
} as const;

export function LandingSection({
  lang,
  weather,
  tickets: _tickets,
  officialOpeningDate = PROJECT_STATUS.officialOpeningDate,
  onNavigate,
  onRefreshWeather,
}: LandingSectionProps) {
  const t = I18N[lang];
  const P = PROJECT_COPY[lang];
  const W = WEEK_LABELS[lang];

  // Scroll-activated Drone Video Showcase (IntersectionObserver: plays ONLY while visible)
  const droneSectionRef = useRef<HTMLDivElement | null>(null);
  const droneVideoRef = useRef<HTMLVideoElement | null>(null);
  const [droneVisible, setDroneVisible] = useState(false);

  // Launch notification waitlist (shown cleanly while project is under construction & no date set)
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistDone, setWaitlistDone] = useState(false);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);

  useEffect(() => {
    const el = droneSectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setDroneVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        const visible = Boolean(entry?.isIntersecting);
        setDroneVisible(visible);
        const video = droneVideoRef.current;
        if (video) {
          if (visible) {
            void video.play().catch(() => {});
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleNotifySubmit = (e: FormEvent) => {
    e.preventDefault();
    setWaitlistError(null);
    const check = validateEmail(waitlistEmail);
    if (!check.ok) {
      setWaitlistError(check.error ?? 'Email noto‘g‘ri');
      return;
    }
    try {
      const raw = localStorage.getItem('skyway_launch_waitlist_v1');
      const list = raw ? (JSON.parse(raw) as string[]) : [];
      if (!list.includes(check.value)) {
        list.push(check.value);
        localStorage.setItem('skyway_launch_waitlist_v1', JSON.stringify(list));
      }
    } catch {
      // ignore storage errors
    }
    setWaitlistDone(true);
    setWaitlistEmail('');
  };

  const bestDay = weather.daily[weather.bestDayIndex] ?? weather.daily[0];
  const openingStatusText = officialOpeningDate ?? W.soonLabel;

  return (
    <div className="wrap py-8 sm:py-12 flex flex-col gap-10">
      {/* 1. First-Time Hero + Live Weather Card */}
      <div className="hero-g">
        <div>
          <span className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-semibold bg-white/15 border border-white/25 mb-4">
            <span className="dot" />
            {PROJECT_STATUS.underConstruction && !officialOpeningDate
              ? P.constructionBadge
              : `${t.liveBadge} · ${weather.updatedAt}`}
          </span>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold leading-tight tracking-tight text-white">
            {t.heroTitle}
          </h1>
          <p className="text-sm sm:text-lg text-white/85 mt-4 max-w-2xl">
            {t.heroDesc}
          </p>
          <div className="cta mt-6">
            <button
              type="button"
              className="btn btn-pri"
              onClick={() => onNavigate('tickets')}
            >
              {t.ctaBuyTicket}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onNavigate('rental')}
            >
              {t.navRental}
            </button>
          </div>
        </div>

        {/* Real-Time Weather Card (Dark Mountain + Ice style) */}
        <WeatherWidget
          lang={lang}
          weather={weather}
          variant="hero"
          openingLabel={openingStatusText}
          onRefreshWeather={onRefreshWeather}
        />
      </div>

      {/* 2. Construction Launch Notice ("Tez orada / Ochilishdan xabar olish" — no fake launch date) */}
      {PROJECT_STATUS.underConstruction && !officialOpeningDate && (
        <div className="rounded-[22px] border border-[#62d6f5]/35 bg-slate-950/60 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-xl">
            <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono bg-[#62d6f5]/15 text-[#62d6f5] border border-[#62d6f5]/35 mb-2">
              {P.constructionBadge}
            </span>
            <h3 className="text-lg sm:text-xl font-extrabold text-white">
              {P.constructionTitle}
            </h3>
            <p className="text-xs sm:text-sm text-white/75 mt-1">{P.constructionDesc}</p>
          </div>

          {waitlistDone ? (
            <div className="px-4 py-3 rounded-2xl bg-[#3ddc97]/15 border border-[#3ddc97]/40 text-xs sm:text-sm text-[#3ddc97] font-semibold">
              {P.notifyDone}
            </div>
          ) : (
            <form
              onSubmit={handleNotifySubmit}
              className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto lg:min-w-[380px]"
            >
              <div className="flex-1">
                <input
                  type="email"
                  required
                  value={waitlistEmail}
                  onChange={(e) => {
                    setWaitlistEmail(e.target.value);
                    setWaitlistError(null);
                  }}
                  placeholder={P.notifyPlaceholder}
                  className="w-full min-h-[48px] bg-slate-900/70 border border-white/25 rounded-xl px-4 text-base text-white"
                />
                {waitlistError && (
                  <span className="text-[11px] text-rose-300 mt-1 block">
                    {waitlistError}
                  </span>
                )}
              </div>
              <button
                type="submit"
                className="btn btn-pri min-h-[48px] whitespace-nowrap px-5 text-sm font-bold"
              >
                🔔 {P.notifyBtn}
              </button>
            </form>
          )}
        </div>
      )}

      {/* 3. 7-Day Horizontal Weather Forecast Cards + "Qulay kun" Recommendation */}
      <div className="rounded-[24px] border border-white/20 bg-slate-950/50 p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-extrabold text-white mb-0">
            {W.title}
          </h2>
          {bestDay && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#3ddc97]/15 text-[#3ddc97] border border-[#3ddc97]/40">
              {W.bestBadge} · {bestDay.dayLabel[lang]} ({bestDay.date.slice(5)})
            </span>
          )}
        </div>

        <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1 lg:grid lg:grid-cols-7">
          {weather.daily.slice(0, 7).map((day, idx) => (
            <div
              key={day.date}
              className={`min-w-[116px] lg:min-w-0 rounded-[20px] p-3.5 border flex flex-col items-center gap-1.5 text-center transition-colors ${
                day.isBestDay
                  ? 'bg-[#3ddc97]/15 border-[#3ddc97]/55'
                  : idx === 0
                    ? 'bg-[#62d6f5]/15 border-[#62d6f5]/45'
                    : 'bg-slate-900/55 border-white/15'
              }`}
            >
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-white">
                  {day.dayLabel[lang]}
                </span>
                <span className="text-[11px] font-mono text-white/55">
                  {day.date.slice(5)}
                </span>
              </div>
              <WeatherIllustration kind={day.kind} isDay size={34} />
              <div className="text-base font-extrabold font-mono text-[#62d6f5]">
                {day.tempMaxC}°{' '}
                <span className="text-xs font-normal text-white/60">
                  / {day.tempMinC}°
                </span>
              </div>
              <div className="text-[11px] font-mono text-white/75">
                💨 {day.windMaxMps ?? weather.windMps} m/s
                {day.precipProb !== undefined ? ` · 💧${day.precipProb}%` : ''}
              </div>
              {day.isBestDay && (
                <span className="mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#3ddc97] text-slate-950">
                  {W.bestBadge}
                </span>
              )}
            </div>
          ))}
        </div>

        {bestDay && (
          <div className="text-xs sm:text-sm text-white/85 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10">
            ✨ {W.bestSummary(
              `${bestDay.dayLabel[lang]} (${bestDay.date})`,
              bestDay.tempMaxC,
              bestDay.tempMinC,
              bestDay.windMaxMps
            )}
          </div>
        )}
      </div>

      {/* 4. Scroll-Activated Drone Video Showcase (IntersectionObserver, plays ONLY when visible) */}
      <div
        ref={droneSectionRef}
        className={`rounded-[24px] border border-white/25 bg-slate-950/65 overflow-hidden transition-all duration-700 ${
          droneVisible ? 'opacity-100 translate-y-0' : 'opacity-65 translate-y-4'
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 relative min-h-[230px] sm:min-h-[320px] bg-slate-900">
            <video
              ref={droneVideoRef}
              src="/hero-bg.mp4"
              muted
              loop
              playsInline
              disablePictureInPicture
              preload="none"
              className="w-full h-full object-cover absolute inset-0"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-slate-950/35 pointer-events-none" />
            <div className="relative z-10 p-4 flex items-center justify-between gap-2">
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-950/75 border border-[#62d6f5]/45 text-[#62d6f5]">
                {P.droneBadge}
              </span>
              <span className="px-3 py-1 rounded-full text-[11px] font-mono bg-slate-950/75 border border-white/20 text-white/90">
                {droneVisible ? P.dronePlaying : P.dronePaused}
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 sm:p-7 flex flex-col justify-between gap-4">
            <div>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white">
                {P.droneTitle}
              </h3>
              <p className="text-xs sm:text-sm text-white/80 mt-2">{P.droneDesc}</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl bg-white/[0.05] border border-white/15">
                <span className="text-white/65 block">10-o‘rinli Gondola (C1)</span>
                <b className="font-mono text-sm text-[#62d6f5]">2,882 m · 6.0 m/s</b>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.05] border border-white/15">
                <span className="text-white/65 block">{W.dropTime}</span>
                <b className="font-mono text-sm text-[#62d6f5]">858 m · ≈ 8 min</b>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.05] border border-white/15">
                <span className="text-white/65 block">{W.lowerG1}</span>
                <b className="font-mono text-sm text-[#62d6f5]">1,686 m</b>
              </div>
              <div className="p-3 rounded-2xl bg-white/[0.05] border border-white/15">
                <span className="text-white/65 block">{W.cabinsInt}</span>
                <b className="font-mono text-sm text-[#62d6f5]">60 · 17.92 s</b>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#62d6f5]/10 border border-[#62d6f5]/30 text-xs">
              <b className="text-white block">{P.g1Title}</b>
              <span className="text-white/80">{P.g1Desc}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Platform Guide: What user can do in every section */}
      <div>
        <h2>{t.guideTitle}</h2>
        <div className="cards-grid mt-5">
          {t.guideCards.map((c, idx) => {
            const target: NavSection =
              idx === 0
                ? 'tickets'
                : idx === 1
                  ? 'rental'
                  : idx === 2
                    ? 'restaurant'
                    : 'my-tickets';
            return (
              <button
                key={c.title}
                type="button"
                onClick={() => onNavigate(target)}
                className="glass card text-left hover:border-white/50"
              >
                <div className="ico">{c.ico}</div>
                <h3>{c.title}</h3>
                <small>{c.desc}</small>
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Real Cable Car Engineering Specs (C1, C7, C8) */}
      <div>
        <h2>{P.specsTitle}</h2>
        <p className="sub">{P.specsSub}</p>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {CABLE_SYSTEMS.map((sys) => (
            <div
              key={sys.id}
              className="rounded-[22px] border border-white/20 bg-slate-950/55 p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-[#62d6f5]/15 text-[#62d6f5] border border-[#62d6f5]/35">
                  {sys.code}
                </span>
                {sys.capacityPph && (
                  <span className="text-xs font-mono font-bold text-[#3ddc97]">
                    {formatCapacityPph(sys.capacityPph, lang)}
                  </span>
                )}
              </div>
              <h3 className="text-base font-extrabold text-white">{sys.kind[lang]}</h3>
              <p className="text-xs text-white/75">{sys.notes[lang]}</p>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10 text-xs mt-auto">
                {sys.ropeLengthM && (
                  <div>
                    <span className="text-white/55 block">{W.length}</span>
                    <b className="font-mono text-[#62d6f5]">{sys.ropeLengthM} m</b>
                  </div>
                )}
                {sys.verticalDropM && (
                  <div>
                    <span className="text-white/55 block">{W.drop}</span>
                    <b className="font-mono text-[#62d6f5]">{sys.verticalDropM} m</b>
                  </div>
                )}
                {sys.seatsPerUnit && (
                  <div>
                    <span className="text-white/55 block">{W.capacity}</span>
                    <b className="font-mono text-white">
                      {sys.seatsPerUnit} {W.seats}
                      {sys.cabinsCount ? ` × ${sys.cabinsCount}` : ''}
                    </b>
                  </div>
                )}
                {sys.speedMs && (
                  <div>
                    <span className="text-white/55 block">{W.speedInt}</span>
                    <b className="font-mono text-white">
                      {sys.speedMs} m/s · {sys.intervalSec} s
                    </b>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 7. Attractions (Funcoaster, Zipline №2, Summer Tubing, Snowmaking) */}
      <div>
        <h2>{P.attractionsTitle}</h2>
        <div className="cards-grid mt-5">
          {ATTRACTIONS.map((item) => (
            <div key={item.id} className="glass card">
              <div className="ico">{item.ico}</div>
              <h3>{item.name[lang]}</h3>
              <small>{item.desc[lang]}</small>
            </div>
          ))}
        </div>
      </div>

      {/* 8. Summary Mountain Facts */}
      <div>
        <h2>{t.mountainInfoTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {t.mountainFacts.map((fact) => (
            <div key={fact.k} className="glass p-5 flex flex-col gap-1">
              <span className="text-xs text-white/70">{fact.k}</span>
              <b className="text-base font-extrabold font-mono text-[#62d6f5]">{fact.v}</b>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
