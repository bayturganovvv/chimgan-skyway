import { useState } from 'react';
import { I18N } from '../data/chimganData';
import type { Lang, PassData } from '../types';
import { TicketCard } from './TicketCard';

interface MyTicketsSectionProps {
  lang: Lang;
  passes: PassData[];
  loading: boolean;
  onViewPass: (pass: PassData) => void;
  onRefresh: () => void;
  onShareGeolocation: (lat: number, lng: number) => Promise<void>;
  onToast: (msg: string) => void;
}

export function MyTicketsSection({
  lang,
  passes,
  loading,
  onViewPass,
  onRefresh,
  onShareGeolocation,
  onToast,
}: MyTicketsSectionProps) {
  const t = I18N[lang];
  const [geoLoading, setGeoLoading] = useState(false);

  const handleShareGeo = () => {
    if (!navigator.geolocation) {
      onToast('Brauzer geolokatsiyani qo‘llab-quvvatlamaydi.');
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await onShareGeolocation(pos.coords.latitude, pos.coords.longitude);
        setGeoLoading(false);
        onToast(t.geoShared);
      },
      () => {
        setGeoLoading(false);
        onToast('Geolokatsiya ruxsati berilmadi.');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <section id="my-tickets">
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2>{t.myTicketsTitle}</h2>
            <p className="sub mb-0">{t.myTicketsSub}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-ghost text-xs"
              style={{ padding: '10px 16px' }}
              onClick={handleShareGeo}
              disabled={geoLoading}
            >
              📍 {geoLoading ? '...' : t.shareGeo}
            </button>
            <button
              type="button"
              className="btn btn-ghost text-xs"
              style={{ padding: '10px 16px' }}
              onClick={onRefresh}
              disabled={loading}
            >
              {loading ? '...' : '↻'}
            </button>
          </div>
        </div>

        {passes.length === 0 ? (
          <div className="glass card">
            <p className="text-sm text-white/80">{t.noTickets}</p>
          </div>
        ) : (
          <div className="cards-grid">
            {passes.map((pass) => (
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
    </section>
  );
}
