import { AlertTriangle, CloudRain, Flame, RefreshCw, ShieldCheck, Wind } from 'lucide-react';
import { formatTurkishDateTime } from '../services/api';
import type { AlertsResponse, Neighborhood } from '../types/climate';
import { DataBadge } from './DataBadge';

interface AlertsViewProps {
  alertsData: AlertsResponse | null;
  neighborhoods: Neighborhood[];
  onRefresh: () => void;
  refreshing: boolean;
  onSelectNeighborhoodOnMap: (n: Neighborhood) => void;
}

export function AlertsView({
  alertsData,
  neighborhoods,
  onRefresh,
  refreshing,
  onSelectNeighborhoodOnMap,
}: AlertsViewProps) {
  const highRiskList = [...neighborhoods]
    .sort((a, b) => b.risk_score - a.risk_score)
    .slice(0, 6);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6">
      {/* Üst Başlık */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm dark:border-emerald-400/15 dark:bg-[#072219]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold text-emerald-950 dark:text-white">
              Aşırı Sıcaklık & Yoğun Yağış Erken Uyarı Merkezi
            </h1>
            {alertsData && (
              <DataBadge
                source={alertsData.weather_data_source}
                label={
                  alertsData.weather_data_source === 'real'
                    ? 'Meteoroloji: Gerçek Veri • Open-Meteo'
                    : 'Meteoroloji: Simülasyon'
                }
                timestamp={formatTurkishDateTime(alertsData.observed_time ?? alertsData.fetched_at)}
              />
            )}
          </div>
          <p className="mt-1 text-xs text-emerald-900/70 dark:text-emerald-200/70">
            Canlı Open-Meteo 7 günlük tahminleri mahalle bazlı taşkın ve ısı adası eşikleriyle birleştirilerek erken uyarı üretir.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Uyarıları Yenile</span>
        </button>
      </div>

      {/* Aktif Uyarı Kartları */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {alertsData?.alerts.map((alert) => {
          const Icon =
            alert.type === 'heat' ? Flame : alert.type === 'rain' ? CloudRain : Wind;

          const cardStyle =
            alert.severity === 'critical'
              ? 'border-red-500/40 bg-red-500/[0.06] dark:bg-red-950/30'
              : alert.severity === 'warning'
                ? 'border-orange-500/40 bg-orange-500/[0.06] dark:bg-orange-950/25'
                : 'border-emerald-500/30 bg-white dark:bg-[#072219]';

          const iconStyle =
            alert.severity === 'critical'
              ? 'bg-red-500 text-white'
              : alert.severity === 'warning'
                ? 'bg-orange-500 text-white'
                : 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950';

          const severityText =
            alert.severity === 'critical'
              ? 'KRİTİK ALARM'
              : alert.severity === 'warning'
                ? 'ORTA DÜZEY UYARI'
                : 'İZLEME MODU';

          return (
            <div key={alert.id} className={`rounded-2xl border p-5 shadow-sm ${cardStyle}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${iconStyle}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <span className="font-mono-tech text-[10px] font-bold uppercase tracking-wider opacity-75">
                      {severityText}
                    </span>
                    <h2 className="text-base font-extrabold text-emerald-950 dark:text-white">
                      {alert.title}
                    </h2>
                  </div>
                </div>
                <span className="rounded-full bg-emerald-950/10 px-2.5 py-1 font-mono-tech text-[11px] font-bold dark:bg-white/10">
                  {alert.affected_count} Mahalle
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-emerald-950/85 dark:text-emerald-100/85">
                {alert.summary}
              </p>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {alert.affected_sample.map((label) => (
                  <span
                    key={label}
                    className="rounded-lg border border-emerald-950/12 bg-white/80 px-2 py-1 text-[11px] font-semibold text-emerald-950 dark:border-emerald-400/20 dark:bg-emerald-950/60 dark:text-emerald-100"
                  >
                    {label}
                  </span>
                ))}
              </div>

              <div className="mt-4 flex items-start gap-2 rounded-xl bg-emerald-950/[0.04] p-3 text-xs dark:bg-emerald-950/55">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div>
                  <span className="font-bold text-emerald-950 dark:text-white">Önerilen Müdahale: </span>
                  <span className="text-emerald-900/80 dark:text-emerald-100/80">{alert.action}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Öncelikli İzlenen Mahalleler */}
      <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm dark:border-emerald-400/15 dark:bg-[#072219]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-orange-500" />
            <h3 className="text-sm font-extrabold text-emerald-950 dark:text-white">
              Öncelikli Risk İzleme Listesi (En Yüksek 6 Mahalle)
            </h3>
          </div>
          <DataBadge source="simulation" label="Mahalle Risk Sıralaması: Risk Motoru v1.0" compact />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {highRiskList.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onSelectNeighborhoodOnMap(n)}
              className="flex items-center justify-between rounded-xl border border-emerald-950/10 bg-emerald-950/[0.02] p-3.5 text-left transition hover:border-emerald-500/45 hover:bg-emerald-500/8 dark:border-emerald-400/15 dark:bg-emerald-950/45"
            >
              <div>
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {n.district}
                </div>
                <div className="text-sm font-extrabold text-emerald-950 dark:text-white">
                  {n.name}
                </div>
                <div className="mt-1 text-[11px] text-emerald-900/65 dark:text-emerald-200/65">
                  Sel: {n.sub_scores.flood_risk} • Isı: {n.sub_scores.heat_risk} • Yeşil: %{n.green_ratio}
                </div>
              </div>
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-mono-tech text-sm font-extrabold text-white ${
                  n.risk_color === 'red'
                    ? 'bg-red-500'
                    : n.risk_color === 'orange'
                      ? 'bg-orange-500'
                      : 'bg-emerald-500'
                }`}
              >
                {Math.round(n.risk_score)}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
