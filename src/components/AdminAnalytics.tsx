import { useMemo, useState } from 'react';
import { fmtUzs } from '../data/chimganData';
import { calculateOrderSplit } from '../lib/payments';
import type { Lang, PassData, UserProfile } from '../types';

interface AdminAnalyticsProps {
  lang: Lang;
  orders: PassData[];
  users: UserProfile[];
}

type AnalyticsSubView = 'summary' | 'charts' | 'table';

const CHART_COLORS = [
  '#ea580c', // orange
  '#2563eb', // blue
  '#0891b2', // cyan
  '#059669', // emerald
  '#d97706', // amber
  '#7c3aed', // violet
  '#db2777', // pink
];

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : sorted[mid];
}

export function AdminAnalytics({ lang, orders, users }: AdminAnalyticsProps) {
  const [subView, setSubView] = useState<AnalyticsSubView>('summary');

  const stats = useMemo(() => {
    const valid = orders.filter((o) => o.status !== 'cancelled');
    const settled = orders.filter((o) => o.status === 'paid' || o.status === 'used');
    const totals = valid.map((o) => o.total);
    const totalRevenue = totals.reduce((a, b) => a + b, 0);
    const settledGross = settled.reduce((acc, o) => acc + (o.grossAmount ?? o.total), 0);

    let partnerNetRevenue = 0;
    let platformFeeRevenue = 0;
    for (const o of valid) {
      if (typeof o.partnerNetUzs === 'number' && typeof o.platformFeeUzs === 'number') {
        partnerNetRevenue += o.partnerNetUzs;
        platformFeeRevenue += o.platformFeeUzs;
      } else {
        const s = calculateOrderSplit(o.total);
        partnerNetRevenue += s.partnerNetUzs;
        platformFeeRevenue += s.platformFeeUzs;
      }
    }

    const minOrder = totals.length ? Math.min(...totals) : 0;
    const maxOrder = totals.length ? Math.max(...totals) : 0;
    const avgOrder = totals.length ? Math.round(totalRevenue / totals.length) : 0;
    const medOrder = computeMedian(totals);

    const totalTicketsSold = valid.reduce(
      (acc, o) => acc + o.items.reduce((s, i) => s + i.qty, 0),
      0
    );

    const byDay = new Map<string, { count: number; sum: number }>();
    const byCategory = new Map<string, { qty: number; sum: number }>();
    const byPayment = new Map<string, number>();
    const byStatus = new Map<string, number>();

    for (const o of orders) {
      byStatus.set(o.status, (byStatus.get(o.status) ?? 0) + 1);
    }

    for (const o of valid) {
      const d = byDay.get(o.visitDate) ?? { count: 0, sum: 0 };
      byDay.set(o.visitDate, { count: d.count + 1, sum: d.sum + o.total });

      byPayment.set(o.paymentMethod, (byPayment.get(o.paymentMethod) ?? 0) + 1);

      for (const it of o.items) {
        const label = it.name[lang] || it.name.uz;
        const prev = byCategory.get(label) ?? { qty: 0, sum: 0 };
        byCategory.set(label, { qty: prev.qty + it.qty, sum: prev.sum + it.price * it.qty });
      }
    }

    const dayEntries = Array.from(byDay.entries()).sort(([a], [b]) =>
      a.localeCompare(b)
    );
    const uniqueDays = dayEntries.length || 1;
    const avgDaily = Math.round(totalRevenue / uniqueDays);
    const monthlyProjection = avgDaily * 30;
    const completionRate =
      orders.length > 0
        ? Math.round((valid.length / orders.length) * 1000) / 10
        : 100;

    const categories = Array.from(byCategory.entries()).sort(
      (a, b) => b[1].sum - a[1].sum
    );
    const payments = Array.from(byPayment.entries()).sort((a, b) => b[1] - a[1]);
    const statuses = Array.from(byStatus.entries()).sort((a, b) => b[1] - a[1]);

    const roleCounts = new Map<string, number>();
    for (const u of users) {
      const label =
        u.role === 'admin'
          ? 'Admin'
          : u.role === 'vendor'
            ? 'Sotuvchi'
            : 'Haridor';
      roleCounts.set(label, (roleCounts.get(label) ?? 0) + 1);
    }

    return {
      totalOrders: orders.length,
      validCount: valid.length,
      totalRevenue,
      settledGross,
      partnerNetRevenue,
      platformFeeRevenue,
      minOrder,
      maxOrder,
      avgOrder,
      medOrder,
      totalTicketsSold,
      avgDaily,
      monthlyProjection,
      completionRate,
      dayEntries,
      categories,
      payments,
      statuses,
      roles: Array.from(roleCounts.entries()),
    };
  }, [orders, users, lang]);

  // Export Helpers (CSV, JSON, HTML Report)
  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const header =
      'QR_TOKEN,SANA,TOLOV_USULI,HOLAT,JAMI_100_UZS,HAMKOR_93_UZS,PLATFORMA_7_UZS,MIJOZ';
    const rows = orders.map((o) => {
      const sp =
        typeof o.partnerNetUzs === 'number' && typeof o.platformFeeUzs === 'number'
          ? {
              grossAmount: o.grossAmount ?? o.total,
              partnerNetUzs: o.partnerNetUzs,
              platformFeeUzs: o.platformFeeUzs,
            }
          : calculateOrderSplit(o.total);
      return [
        o.id,
        o.visitDate,
        `"${o.paymentMethod}"`,
        o.status,
        sp.grossAmount,
        sp.partnerNetUzs,
        sp.platformFeeUzs,
        `"${o.customerName || 'Mehmon'}"`,
      ].join(',');
    });
    downloadFile(
      [header, ...rows].join('\n'),
      `chimgan-analytics-${new Date().toISOString().slice(0, 10)}.csv`,
      'text/csv;charset=utf-8'
    );
  };

  const handleExportJson = () => {
    downloadFile(
      JSON.stringify({ generatedAt: new Date().toISOString(), stats, orders }, null, 2),
      `chimgan-analytics-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
  };

  const handleExportHtml = () => {
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Chimgan Skyway Hisobot</title>
<style>body{font-family:system-ui,sans-serif;background:#0a0f1c;color:#fff;padding:24px}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #334155;padding:8px;text-align:left}</style></head>
<body><h1>Chimgan Skyway — Analitika Hisoboti</h1>
<p>Jami daromad: <b>${fmtUzs(stats.totalRevenue)}</b> | Buyurtmalar: <b>${stats.totalOrders}</b> | Foydalanuvchilar: <b>${users.length}</b></p>
<table><tr><th>QR</th><th>Sana</th><th>To‘lov</th><th>Holat</th><th>Summa</th></tr>
${orders
  .map(
    (o) =>
      `<tr><td>${o.id}</td><td>${o.visitDate}</td><td>${o.paymentMethod}</td><td>${o.status}</td><td>${fmtUzs(o.total)}</td></tr>`
  )
  .join('')}
</table></body></html>`;
    downloadFile(
      html,
      `chimgan-hisobot-${new Date().toISOString().slice(0, 10)}.html`,
      'text/html;charset=utf-8'
    );
  };

  // Doughnut SVG segments
  const totalCatSum = stats.categories.reduce((acc, [, v]) => acc + v.sum, 0) || 1;
  const donutSegments = useMemo(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return stats.categories.slice(0, 6).map(([label, val], idx) => {
      const fraction = val.sum / totalCatSum;
      const dash = fraction * circumference;
      const seg = {
        label,
        val,
        pct: Math.round(fraction * 100),
        color: CHART_COLORS[idx % CHART_COLORS.length],
        dasharray: `${dash} ${circumference - dash}`,
        dashoffset: -offset,
      };
      offset += dash;
      return seg;
    });
  }, [stats.categories, totalCatSum]);

  return (
    <div className="flex flex-col gap-6">
      {/* Top Header + Export Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] uppercase tracking-widest text-white/60 font-bold">
            Chimgan Skyway // Tahlil
          </span>
          <div className="text-xs text-white/75 mt-0.5">
            {orders.length} ta buyurtma · {users.length} ta foydalanuvchi ·{' '}
            {stats.categories.length} ta kategoriya
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-xl bg-slate-900/70 border border-white/20 text-xs font-semibold hover:bg-slate-800"
          >
            ⬇ CSV Yuklab olish
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-1.5 rounded-xl bg-slate-900/70 border border-white/20 text-xs font-semibold hover:bg-slate-800"
          >
            ⬇ JSON
          </button>
          <button
            type="button"
            onClick={handleExportHtml}
            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 text-white text-xs font-bold shadow"
          >
            📄 Hisobot (HTML)
          </button>
        </div>
      </div>

      {/* 100% / 93% / 7% Split KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-[22px] p-5 bg-slate-950/75 border border-white/20 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/75">
              Umumiy aylanma
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#62d6f5]/15 text-[#62d6f5] border border-[#62d6f5]/35">
              100%
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono text-[#62d6f5] mt-1">
            {fmtUzs(stats.totalRevenue)}
          </div>
          <div className="text-[11px] text-white/60 font-mono">
            Tasdiqlangan (Paid/Used): {fmtUzs(stats.settledGross)}
          </div>
        </div>

        <div className="rounded-[22px] p-5 bg-slate-950/75 border border-[#3ddc97]/35 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/75">
              Kanatka &amp; Hamkorlar
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#3ddc97]/20 text-[#3ddc97] border border-[#3ddc97]/40">
              93%
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono text-[#3ddc97] mt-1">
            {fmtUzs(stats.partnerNetRevenue)}
          </div>
          <div className="text-[11px] text-white/60">
            Hamkor hisoblariga o‘tadigan ulush
          </div>
        </div>

        <div className="rounded-[22px] p-5 bg-slate-950/75 border border-[#62d6f5]/45 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-white/75">
              Platforma sof ulushi
            </span>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[#62d6f5] text-slate-950">
              7%
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-extrabold font-mono text-[#62d6f5] mt-1">
            {fmtUzs(stats.platformFeeRevenue)}
          </div>
          <div className="text-[11px] text-white/60">
            Server triggeri orqali hisoblangan
          </div>
        </div>
      </div>

      {/* 6 Colorful KPI Gradient Cards (DataMind Style) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl p-4 bg-gradient-to-br from-orange-500/85 to-red-600/85 border border-white/25 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            JAMI BUYURTMA
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
            {stats.totalOrders}
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-gradient-to-br from-blue-500/85 to-indigo-600/85 border border-white/25 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            JAMI DAROMAD
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-white mt-2 truncate">
            {fmtUzs(stats.totalRevenue)}
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-gradient-to-br from-emerald-500/85 to-teal-600/85 border border-white/25 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            FAOL FOIZ
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
            {stats.completionRate}%
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-gradient-to-br from-violet-500/85 to-purple-700/85 border border-white/25 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            OYLIK PROGNOZ
          </div>
          <div className="text-lg sm:text-xl font-extrabold text-white mt-2 truncate">
            {fmtUzs(stats.monthlyProjection)}
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-gradient-to-br from-cyan-500/85 to-sky-600/85 border border-white/25 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            CHIPTALAR SONI
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
            {stats.totalTicketsSold}
          </div>
        </div>

        <div className="rounded-2xl p-4 bg-gradient-to-br from-amber-500/85 to-orange-600/85 border border-white/25 shadow-lg">
          <div className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            FOYDALANUVCHILAR
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold text-white mt-1.5">
            {users.length}
          </div>
        </div>
      </div>

      {/* Sub-view Switcher: Tahlil | Grafiklar | Jadval */}
      <div className="flex gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => setSubView('summary')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
            subView === 'summary'
              ? 'bg-orange-500/25 border-orange-400 text-orange-200'
              : 'bg-slate-900/55 border-white/20 text-white/75 hover:text-white'
          }`}
        >
          🔬 Ustunlar Tahlili
        </button>
        <button
          type="button"
          onClick={() => setSubView('charts')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
            subView === 'charts'
              ? 'bg-orange-500/25 border-orange-400 text-orange-200'
              : 'bg-slate-900/55 border-white/20 text-white/75 hover:text-white'
          }`}
        >
          📈 Grafiklar
        </button>
        <button
          type="button"
          onClick={() => setSubView('table')}
          className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
            subView === 'table'
              ? 'bg-orange-500/25 border-orange-400 text-orange-200'
              : 'bg-slate-900/55 border-white/20 text-white/75 hover:text-white'
          }`}
        >
          📋 Buyurtmalar Jadvali
        </button>
      </div>

      {/* SUBVIEW 1: DATA COLUMN SUMMARY CARDS */}
      {subView === 'summary' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Card 1: Order Price (RAQAM) */}
          <div className="glass p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <b className="text-sm font-mono text-white">total_uzs</b>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/25 text-blue-300 border border-blue-400/30">
                RAQAM
              </span>
            </div>
            <div className="grid grid-cols-2 gap-y-2 text-xs font-mono">
              <span className="text-white/60">Min</span>
              <b className="text-right">{fmtUzs(stats.minOrder)}</b>
              <span className="text-white/60">Max</span>
              <b className="text-right">{fmtUzs(stats.maxOrder)}</b>
              <span className="text-white/60">O‘rt.</span>
              <b className="text-right">{fmtUzs(stats.avgOrder)}</b>
              <span className="text-white/60">Med.</span>
              <b className="text-right">{fmtUzs(stats.medOrder)}</b>
              <span className="text-white/60">Kunlik o‘rt.</span>
              <b className="text-right text-[#62d6f5]">{fmtUzs(stats.avgDaily)}</b>
            </div>
            <div className="mt-auto pt-2">
              <div className="flex justify-between text-[11px] mb-1">
                <span className="text-white/65">To‘liqlik</span>
                <span className="text-emerald-300">{stats.completionRate}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-orange-400"
                  style={{ width: `${stats.completionRate}%` }}
                />
              </div>
            </div>
          </div>

          {/* Card 2: Ticket Categories (MATN) */}
          <div className="glass p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <b className="text-sm font-mono text-white">chipta_turlari</b>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/25 text-amber-300 border border-amber-400/30">
                MATN
              </span>
            </div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-white/60">Unikal: {stats.categories.length}</span>
              <span className="text-white/80">Jami: {stats.totalTicketsSold}</span>
            </div>
            <div className="space-y-2 text-xs">
              {stats.categories.length === 0 ? (
                <small className="text-white/55">Ma’lumot yo‘q</small>
              ) : (
                stats.categories.slice(0, 4).map(([name, val]) => {
                  const pct = Math.round((val.sum / totalCatSum) * 100);
                  return (
                    <div key={name} className="flex items-center gap-2">
                      <span className="truncate flex-1 text-white/85">{name}</span>
                      <span className="font-mono text-white/70 w-9 text-right">{pct}%</span>
                      <div className="w-16 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-sky-400" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="mt-auto pt-2">
              <div className="h-1.5 rounded-full bg-cyan-400/80 w-full" />
            </div>
          </div>

          {/* Card 3: Payment Methods (MATN) */}
          <div className="glass p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <b className="text-sm font-mono text-white">payment_method</b>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/25 text-amber-300 border border-amber-400/30">
                MATN
              </span>
            </div>
            <div className="flex justify-between text-xs font-mono">
              <span className="text-white/60">Unikal: {stats.payments.length}</span>
              <span className="text-white/80">Jami: {stats.validCount}</span>
            </div>
            <div className="space-y-2 text-xs">
              {stats.payments.length === 0 ? (
                <small className="text-white/55">To‘lovlar yo‘q</small>
              ) : (
                stats.payments.map(([method, cnt]) => {
                  const pct = Math.round((cnt / (stats.validCount || 1)) * 100);
                  return (
                    <div key={method} className="flex items-center gap-2">
                      <span className="truncate flex-1 text-white/85">{method}</span>
                      <span className="font-mono text-white/70 w-9 text-right">{pct}%</span>
                      <div className="w-16 h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-violet-400" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
            <div className="mt-auto pt-2">
              <div className="h-1.5 rounded-full bg-violet-400/80 w-full" />
            </div>
          </div>

          {/* Card 4: Order Statuses */}
          <div className="glass p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <b className="text-sm font-mono text-white">status</b>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/25 text-amber-300 border border-amber-400/30">
                MATN
              </span>
            </div>
            <div className="space-y-2 text-xs">
              {stats.statuses.length === 0 ? (
                <small className="text-white/55">Buyurtmalar yo‘q</small>
              ) : (
                stats.statuses.map(([st, cnt]) => {
                  const pct = Math.round((cnt / (stats.totalOrders || 1)) * 100);
                  return (
                    <div key={st} className="flex items-center gap-2">
                      <span className="uppercase flex-1 text-white/85">{st}</span>
                      <span className="font-mono text-white/70">{cnt} ta ({pct}%)</span>
                    </div>
                  );
                })
              )}
            </div>
            <div className="mt-auto pt-2">
              <div className="h-1.5 rounded-full bg-emerald-400/80 w-full" />
            </div>
          </div>

          {/* Card 5: User Roles Breakdown */}
          <div className="glass p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <b className="text-sm font-mono text-white">foydalanuvchilar</b>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-500/25 text-amber-300 border border-amber-400/30">
                MATN
              </span>
            </div>
            <div className="space-y-2 text-xs">
              {stats.roles.map(([role, cnt]) => {
                const pct = Math.round((cnt / (users.length || 1)) * 100);
                return (
                  <div key={role} className="flex items-center gap-2">
                    <span className="flex-1 text-white/85">{role}</span>
                    <span className="font-mono text-white/70">{cnt} ({pct}%)</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-auto pt-2">
              <div className="h-1.5 rounded-full bg-amber-400/80 w-full" />
            </div>
          </div>

          {/* Card 6: Daily Revenue Metric */}
          <div className="glass p-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <b className="text-sm font-mono text-white">kunlik_oqim</b>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-500/25 text-blue-300 border border-blue-400/30">
                RAQAM
              </span>
            </div>
            <div className="grid grid-cols-2 gap-y-2 text-xs font-mono">
              <span className="text-white/60">Faol kunlar</span>
              <b className="text-right">{stats.dayEntries.length}</b>
              <span className="text-white/60">Kunlik o‘rt.</span>
              <b className="text-right text-emerald-300">{fmtUzs(stats.avgDaily)}</b>
              <span className="text-white/60">Oylik prognoz</span>
              <b className="text-right text-[#62d6f5]">{fmtUzs(stats.monthlyProjection)}</b>
            </div>
            <div className="mt-auto pt-2">
              <div className="h-1.5 rounded-full bg-orange-400/80 w-full" />
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 2: SVG CHARTS (BAR, LINE, DOUGHNUT) */}
      {subView === 'charts' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Bar Chart: Categories */}
          <div className="glass p-5 flex flex-col gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Bar Chart</h3>
              <small className="text-white/65">
                Chipta va xizmat turlari bo‘yicha daromad
              </small>
            </div>
            {stats.categories.length === 0 ? (
              <div className="py-12 text-center text-xs text-white/60">
                Buyurtmalar paydo bo‘lganda grafik chiziladi.
              </div>
            ) : (
              <div className="flex items-end gap-3 h-52 pt-4 px-2 border-b border-l border-white/15">
                {stats.categories.slice(0, 7).map(([label, val], idx) => {
                  const maxSum = stats.categories[0]?.[1].sum || 1;
                  const hPct = Math.max(12, Math.round((val.sum / maxSum) * 100));
                  const col = CHART_COLORS[idx % CHART_COLORS.length];
                  return (
                    <div
                      key={label}
                      className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-0"
                    >
                      <span className="text-[10px] font-mono text-white/80 truncate max-w-full">
                        {Math.round(val.sum / 1000)}k
                      </span>
                      <div
                        className="w-full max-w-[44px] rounded-t-lg border-2 transition-all"
                        style={{
                          height: `${hPct}%`,
                          borderColor: col,
                          backgroundColor: `${col}44`,
                        }}
                      />
                      <span className="text-[10px] text-white/75 truncate max-w-full">
                        {label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Line Chart: Daily Dynamics */}
          <div className="glass p-5 flex flex-col gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Line Chart</h3>
              <small className="text-white/65">Sanalar bo‘yicha tushum dinamikasi</small>
            </div>
            {stats.dayEntries.length === 0 ? (
              <div className="py-12 text-center text-xs text-white/60">
                Ma’lumotlar yo‘q.
              </div>
            ) : (
              <svg viewBox="0 0 360 170" className="w-full h-52 overflow-visible">
                <defs>
                  <linearGradient id="lineArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {(() => {
                  const maxDay = Math.max(...stats.dayEntries.map(([, d]) => d.sum), 1);
                  const pts = stats.dayEntries.map(([date, d], i) => {
                    const x =
                      stats.dayEntries.length === 1
                        ? 180
                        : 20 + (i / (stats.dayEntries.length - 1)) * 320;
                    const y = 140 - (d.sum / maxDay) * 110;
                    return { x, y, date, sum: d.sum };
                  });
                  const linePath = pts
                    .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`)
                    .join(' ');
                  const areaPath = `${linePath} L${pts[pts.length - 1].x},145 L${pts[0].x},145 Z`;

                  return (
                    <>
                      <path d={areaPath} fill="url(#lineArea)" />
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="2.5"
                      />
                      {pts.map((p) => (
                        <g key={p.date}>
                          <circle cx={p.x} cy={p.y} r="4" fill="#62d6f5" />
                          <text
                            x={p.x}
                            y="162"
                            textAnchor="middle"
                            fill="rgba(255,255,255,0.65)"
                            fontSize="9"
                          >
                            {p.date.slice(5)}
                          </text>
                        </g>
                      ))}
                    </>
                  );
                })()}
              </svg>
            )}
          </div>

          {/* Doughnut Chart */}
          <div className="glass p-5 flex flex-col gap-4 lg:col-span-2">
            <div>
              <h3 className="text-base font-bold text-white">Doughnut Chart</h3>
              <small className="text-white/65">
                Sotilgan chipta va xizmatlar ulush taqsimoti
              </small>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-8 justify-center py-2">
              <svg viewBox="0 0 160 160" className="w-44 h-44 shrink-0">
                <circle
                  cx="80"
                  cy="80"
                  r="56"
                  fill="none"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="22"
                />
                {donutSegments.map((seg) => (
                  <circle
                    key={seg.label}
                    cx="80"
                    cy="80"
                    r="56"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="22"
                    strokeDasharray={seg.dasharray}
                    strokeDashoffset={seg.dashoffset}
                    transform="rotate(-90 80 80)"
                  />
                ))}
              </svg>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                {donutSegments.map((seg) => (
                  <div key={seg.label} className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="text-white/90">{seg.label}</span>
                    <b className="text-white ml-auto">{seg.pct}%</b>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBVIEW 3: DATA TABLE (MATCHING IMAGE 4) */}
      {subView === 'table' && (
        <div className="glass p-4 overflow-x-auto">
          <table className="w-full text-left text-xs font-mono border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-white/20 text-white/60 uppercase">
                <th className="py-2.5 px-3">#</th>
                <th className="py-2.5 px-3">QR_TOKEN</th>
                <th className="py-2.5 px-3">MIJOZ</th>
                <th className="py-2.5 px-3">SANA</th>
                <th className="py-2.5 px-3">TO‘LOV</th>
                <th className="py-2.5 px-3">NARX</th>
                <th className="py-2.5 px-3">HOLAT</th>
              </tr>
            </thead>
            <tbody>
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-white/60">
                    Hozircha buyurtmalar yo‘q.
                  </td>
                </tr>
              ) : (
                orders.map((o, idx) => (
                  <tr
                    key={o.id}
                    className="border-b border-white/10 hover:bg-white/5 transition-colors"
                  >
                    <td className="py-2.5 px-3 text-white/50">{idx + 1}</td>
                    <td className="py-2.5 px-3 font-bold text-[#62d6f5]">{o.id}</td>
                    <td className="py-2.5 px-3 text-white">
                      {o.customerName || 'Mehmon'}
                    </td>
                    <td className="py-2.5 px-3 text-white/80">{o.visitDate}</td>
                    <td className="py-2.5 px-3 text-white/80">{o.paymentMethod}</td>
                    <td className="py-2.5 px-3 font-bold text-white">
                      {fmtUzs(o.total)}
                    </td>
                    <td className="py-2.5 px-3 uppercase">{o.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
