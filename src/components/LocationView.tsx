import { useEffect, useMemo, useState } from 'react';
import { Calendar, Compass, MapPin, Navigation, Thermometer, Wind } from 'lucide-react';
import {
  formatTurkishDateTime,
  getLiveWeather,
  getWeatherHistory,
  weatherCodeToTurkish,
  windDirectionLabel,
} from '../services/api';
import type { HistoryWeatherResponse, LiveWeatherResponse, Neighborhood } from '../types/climate';
import { HistoryChart, RiskGauge } from './Charts';
import { DataBadge } from './DataBadge';

interface LocationViewProps {
  neighborhoods: Neighborhood[];
  userLocation: { lat: number; lon: number; label?: string } | null;
  onRequestGeolocation: () => void;
  onSelectManualLocation: (loc: { lat: number; lon: number; label: string }) => void;
  locating: boolean;
  geoError: string | null;
  onSelectNeighborhoodOnMap: (n: Neighborhood) => void;
}

const PERIOD_OPTIONS = [
  { days: 7, label: 'Son 7 Gün' },
  { days: 30, label: 'Son 30 Gün' },
  { days: 90, label: 'Son 90 Gün' },
  { days: 365, label: 'Son 1 Yıl (ERA5)' },
];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function LocationView({
  neighborhoods,
  userLocation,
  onRequestGeolocation,
  onSelectManualLocation,
  locating,
  geoError,
  onSelectNeighborhoodOnMap,
}: LocationViewProps) {
  const activeCoord = userLocation ?? {
    lat: 41.0082,
    lon: 28.9784,
    label: 'İstanbul Merkez (Varsayılan)',
  };

  const [days, setDays] = useState(30);
  const [live, setLive] = useState<LiveWeatherResponse | null>(null);
  const [history, setHistory] = useState<HistoryWeatherResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      getLiveWeather(activeCoord.lat, activeCoord.lon),
      getWeatherHistory(activeCoord.lat, activeCoord.lon, days),
    ])
      .then(([l, h]) => {
        if (!cancelled) {
          setLive(l);
          setHistory(h);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCoord.lat, activeCoord.lon, days]);

  const nearestInfo = useMemo(() => {
    if (!neighborhoods.length) return null;
    let best = neighborhoods[0];
    let bestDist = haversineKm(activeCoord.lat, activeCoord.lon, best.lat, best.lon);
    for (const n of neighborhoods) {
      const d = haversineKm(activeCoord.lat, activeCoord.lon, n.lat, n.lon);
      if (d < bestDist) {
        best = n;
        bestDist = d;
      }
    }
    return { neighborhood: best, distanceKm: bestDist };
  }, [neighborhoods, activeCoord.lat, activeCoord.lon]);

  const historyStats = useMemo(() => {
    if (!history) return null;
    const maxArr = history.daily.temperature_2m_max.filter((v) => typeof v === 'number');
    const minArr = history.daily.temperature_2m_min.filter((v) => typeof v === 'number');
    const precipArr = history.daily.precipitation_sum.filter((v) => typeof v === 'number');
    const totalPrecip = precipArr.reduce((acc, v) => acc + v, 0);
    return {
      maxTemp: maxArr.length ? Math.max(...maxArr) : 0,
      minTemp: minArr.length ? Math.min(...minArr) : 0,
      totalPrecip: Number(totalPrecip.toFixed(1)),
      rainyDays: precipArr.filter((v) => v >= 1.0).length,
    };
  }, [history]);

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6">
      {/* Üst Konum Kontrol Kartı */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm dark:border-emerald-400/15 dark:bg-[#072219]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Compass className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h1 className="text-xl font-extrabold text-emerald-950 dark:text-white">
              Konum Bazlı Anlık & Tarihsel İklim Analizi
            </h1>
          </div>
          <p className="mt-1 text-xs text-emerald-900/70 dark:text-emerald-200/70">
            Aktif Koordinat:{' '}
            <span className="font-mono-tech font-bold text-emerald-800 dark:text-emerald-300">
              {activeCoord.label} ({activeCoord.lat.toFixed(4)}, {activeCoord.lon.toFixed(4)})
            </span>
          </p>
          {geoError && (
            <p className="mt-1 text-xs font-medium text-amber-600 dark:text-amber-300">{geoError}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRequestGeolocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-emerald-950"
          >
            <Navigation className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? 'Konum Alınıyor...' : 'GPS Konumumu Kullan'}</span>
          </button>

          <select
            aria-label="Semt seçerek test et"
            value=""
            onChange={(e) => {
              const found = neighborhoods.find((n) => n.id === e.target.value);
              if (found) {
                onSelectManualLocation({
                  lat: found.lat,
                  lon: found.lon,
                  label: `${found.district} / ${found.name}`,
                });
              }
            }}
            className="rounded-xl border border-emerald-950/15 bg-emerald-950/[0.03] px-3 py-2 text-xs font-semibold text-emerald-950 dark:border-emerald-400/20 dark:bg-emerald-950/70 dark:text-white"
          >
            <option value="" disabled>
              Veya semt seçin...
            </option>
            {neighborhoods.map((n) => (
              <option key={n.id} value={n.id}>
                {n.district} / {n.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Üst Satır: Anlık Hava + En Yakın Mahalle Riski */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 dark:border-emerald-400/15 dark:bg-[#072219] lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Thermometer className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-extrabold text-emerald-950 dark:text-white">
                Konumunuz İçin Anlık Meteoroloji
              </h2>
            </div>
            {live && (
              <DataBadge
                source={live.data_source}
                label={live.data_source === 'real' ? `Gerçek Veri • ${live.provider}` : 'Simülasyon'}
                timestamp={formatTurkishDateTime(live.observed_time ?? live.fetched_at)}
                compact
              />
            )}
          </div>

          {live ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-emerald-950/[0.03] p-3 dark:bg-emerald-950/55">
                <div className="text-[11px] text-emerald-900/65 dark:text-emerald-200/65">Sıcaklık</div>
                <div className="mt-1 font-mono-tech text-2xl font-extrabold text-emerald-950 dark:text-white">
                  {live.current.temperature_2m.toFixed(1)}°C
                </div>
                <div className="text-[11px] text-emerald-800/75 dark:text-emerald-300/75">
                  Hissedilen: {live.current.apparent_temperature.toFixed(1)}°C
                </div>
              </div>

              <div className="rounded-xl bg-emerald-950/[0.03] p-3 dark:bg-emerald-950/55">
                <div className="text-[11px] text-emerald-900/65 dark:text-emerald-200/65">Gökyüzü & Nem</div>
                <div className="mt-1 text-sm font-extrabold text-emerald-950 dark:text-white">
                  {weatherCodeToTurkish(live.current.weather_code)}
                </div>
                <div className="font-mono-tech text-xs text-emerald-800/75 dark:text-emerald-300/75">
                  Bağıl Nem: %{live.current.relative_humidity_2m}
                </div>
              </div>

              <div className="rounded-xl bg-emerald-950/[0.03] p-3 dark:bg-emerald-950/55">
                <div className="flex items-center gap-1 text-[11px] text-emerald-900/65 dark:text-emerald-200/65">
                  <Wind className="h-3 w-3" /> Rüzgar
                </div>
                <div className="mt-1 font-mono-tech text-xl font-extrabold text-emerald-950 dark:text-white">
                  {Math.round(live.current.wind_speed_10m)} km/s
                </div>
                <div className="text-[11px] text-emerald-800/75 dark:text-emerald-300/75">
                  {windDirectionLabel(live.current.wind_direction_10m)}
                </div>
              </div>

              <div className="rounded-xl bg-emerald-950/[0.03] p-3 dark:bg-emerald-950/55">
                <div className="text-[11px] text-emerald-900/65 dark:text-emerald-200/65">Anlık Yağış</div>
                <div className="mt-1 font-mono-tech text-2xl font-extrabold text-emerald-950 dark:text-white">
                  {live.current.precipitation.toFixed(1)} mm
                </div>
                <div className="text-[11px] text-emerald-800/75 dark:text-emerald-300/75">
                  Basınç: {Math.round(live.current.surface_pressure ?? 1013)} hPa
                </div>
              </div>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-emerald-800/70">Veri alınıyor...</div>
          )}
        </div>

        {/* En Yakın Mahalle Risk Profili */}
        {nearestInfo && (
          <div className="flex flex-col justify-between rounded-2xl border border-emerald-950/10 bg-white p-5 dark:border-emerald-400/15 dark:bg-[#072219] lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                <MapPin className="h-3.5 w-3.5" />
                <span>En Yakın Analiz Noktası ({nearestInfo.distanceKm.toFixed(1)} km)</span>
              </div>
              <DataBadge source="simulation" label="Risk Modeli" compact />
            </div>

            <div className="my-3 flex items-center gap-4">
              <RiskGauge
                score={nearestInfo.neighborhood.risk_score}
                color={nearestInfo.neighborhood.risk_color}
                size={96}
              />
              <div>
                <h3 className="text-lg font-extrabold text-emerald-950 dark:text-white">
                  {nearestInfo.neighborhood.district} / {nearestInfo.neighborhood.name}
                </h3>
                <p className="mt-1 text-xs text-emerald-900/75 dark:text-emerald-100/75">
                  Isı: <b>{nearestInfo.neighborhood.sub_scores.heat_risk}</b> • Sel:{' '}
                  <b>{nearestInfo.neighborhood.sub_scores.flood_risk}</b> • Yeşil:{' '}
                  <b>%{nearestInfo.neighborhood.green_ratio}</b>
                </p>
                <p className="mt-1 text-[11px] text-emerald-900/65 dark:text-emerald-200/65">
                  {nearestInfo.neighborhood.topography_note}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onSelectNeighborhoodOnMap(nearestInfo.neighborhood)}
              className="w-full rounded-xl border border-emerald-600/35 bg-emerald-500/10 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-500/20 dark:text-emerald-200"
            >
              Haritada Bu Mahalleyi ve AI Planını Aç
            </button>
          </div>
        )}
      </div>

      {/* Tarihsel Zaman Aralığı Seçimi & Grafik */}
      <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm dark:border-emerald-400/15 dark:bg-[#072219]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Calendar className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-sm font-extrabold text-emerald-950 dark:text-white">
                Belirli Zaman Aralığı İklim Geçmişi
              </h2>
              {history && (
                <DataBadge
                  source={history.data_source}
                  label={history.data_source === 'real' ? `Gerçek Veri • ${history.provider}` : 'Simülasyon'}
                  timestamp={
                    history.start_date && history.end_date
                      ? `${history.start_date} → ${history.end_date}`
                      : undefined
                  }
                  compact
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-xl border border-emerald-950/10 bg-emerald-950/[0.03] p-1 dark:border-emerald-400/15 dark:bg-emerald-950/60">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.days}
                type="button"
                onClick={() => setDays(opt.days)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  days === opt.days
                    ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
                    : 'text-emerald-900/75 hover:bg-emerald-500/10 dark:text-emerald-100/75'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {loading || !history ? (
          <div className="py-12 text-center text-xs text-emerald-800/70 dark:text-emerald-200/70">
            Tarihsel meteoroloji serisi yükleniyor...
          </div>
        ) : (
          <>
            {historyStats && (
              <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-emerald-950/[0.03] p-3 dark:bg-emerald-950/55">
                  <div className="text-[11px] text-emerald-900/65 dark:text-emerald-200/65">Dönem En Yüksek</div>
                  <div className="font-mono-tech text-lg font-extrabold text-orange-500">
                    {historyStats.maxTemp.toFixed(1)}°C
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-950/[0.03] p-3 dark:bg-emerald-950/55">
                  <div className="text-[11px] text-emerald-900/65 dark:text-emerald-200/65">Dönem En Düşük</div>
                  <div className="font-mono-tech text-lg font-extrabold text-emerald-600 dark:text-emerald-400">
                    {historyStats.minTemp.toFixed(1)}°C
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-950/[0.03] p-3 dark:bg-emerald-950/55">
                  <div className="text-[11px] text-emerald-900/65 dark:text-emerald-200/65">Toplam Yağış</div>
                  <div className="font-mono-tech text-lg font-extrabold text-sky-500">
                    {historyStats.totalPrecip} mm
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-950/[0.03] p-3 dark:bg-emerald-950/55">
                  <div className="text-[11px] text-emerald-900/65 dark:text-emerald-200/65">Yağışlı Gün Sayısı</div>
                  <div className="font-mono-tech text-lg font-extrabold text-emerald-950 dark:text-white">
                    {historyStats.rainyDays} gün
                  </div>
                </div>
              </div>
            )}

            <HistoryChart
              dates={history.daily.time}
              maxTemps={history.daily.temperature_2m_max}
              minTemps={history.daily.temperature_2m_min}
              precip={history.daily.precipitation_sum}
            />
          </>
        )}
      </div>
    </div>
  );
}
