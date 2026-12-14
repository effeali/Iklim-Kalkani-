import { useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  GitCompare,
  MapPin,
  Sliders,
  Sparkles,
  Trees,
  Waves,
  X,
} from 'lucide-react';
import {
  formatTurkishDateTime,
  getAIResiliencePlan,
  getLiveWeather,
  weatherCodeToTurkish,
} from '../services/api';
import type { AIResiliencePlan, LiveWeatherResponse, Neighborhood } from '../types/climate';
import { ForecastChart, RiskGauge, SubScoreBars } from './Charts';
import { DataBadge } from './DataBadge';
import { EngineeringBlueprint } from './EngineeringBlueprint';

interface NeighborhoodDrawerProps {
  neighborhood: Neighborhood | null;
  onClose: () => void;
  onOpenSimulator: (neighborhoodId: string) => void;
  onAddToCompare: (neighborhoodId: string) => void;
}

export function NeighborhoodDrawer({
  neighborhood,
  onClose,
  onOpenSimulator,
  onAddToCompare,
}: NeighborhoodDrawerProps) {
  const [tab, setTab] = useState<'analysis' | 'ai-plan'>('analysis');
  const [liveWeather, setLiveWeather] = useState<LiveWeatherResponse | null>(null);
  const [aiPlan, setAiPlan] = useState<AIResiliencePlan | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(false);
  const [loadingPlan, setLoadingPlan] = useState(false);

  useEffect(() => {
    if (!neighborhood) return;
    let cancelled = false;

    setLoadingWeather(true);
    getLiveWeather(neighborhood.lat, neighborhood.lon)
      .then((res) => {
        if (!cancelled) setLiveWeather(res);
      })
      .catch(() => {
        if (!cancelled) setLiveWeather(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingWeather(false);
      });

    setLoadingPlan(true);
    getAIResiliencePlan(neighborhood.id)
      .then((res) => {
        if (!cancelled) setAiPlan(res);
      })
      .catch(() => {
        if (!cancelled) setAiPlan(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingPlan(false);
      });

    return () => {
      cancelled = true;
    };
  }, [neighborhood]);

  if (!neighborhood) return null;

  const badgeTone =
    neighborhood.risk_color === 'red'
      ? 'bg-red-500/15 text-red-700 border-red-500/35 dark:text-red-300'
      : neighborhood.risk_color === 'orange'
        ? 'bg-orange-500/15 text-orange-700 border-orange-500/35 dark:text-orange-300'
        : 'bg-emerald-500/15 text-emerald-700 border-emerald-500/35 dark:text-emerald-300';

  return (
    <aside className="fixed inset-y-0 right-0 z-[900] flex w-full max-w-[500px] flex-col border-l border-emerald-950/15 bg-white/97 shadow-2xl backdrop-blur-xl dark:border-emerald-400/20 dark:bg-[#051d15]/97 sm:top-[61px]">
      {/* Üst Başlık */}
      <div className="flex items-start justify-between gap-3 border-b border-emerald-950/10 p-4 dark:border-emerald-400/15">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              <MapPin className="h-3.5 w-3.5" />
              {neighborhood.district} • {neighborhood.side} Yakası
            </span>
            <span className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${badgeTone}`}>
              {neighborhood.risk_level}
            </span>
          </div>
          <h2 className="mt-1 text-xl font-extrabold text-emerald-950 dark:text-white">
            {neighborhood.name} Mahallesi
          </h2>
          <p className="mt-0.5 text-xs text-emerald-900/70 dark:text-emerald-200/70">
            Nüfus: {neighborhood.population.toLocaleString('tr-TR')} • Rakım: {neighborhood.elevation_m} m
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Paneli kapat"
          className="rounded-xl border border-emerald-950/10 p-2 text-emerald-900/70 transition hover:bg-emerald-500/10 dark:border-emerald-400/15 dark:text-emerald-200/70 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Panel İç Sekmeleri */}
      <div className="grid grid-cols-2 gap-1.5 border-b border-emerald-950/10 bg-emerald-950/[0.02] p-2.5 dark:border-emerald-400/15 dark:bg-emerald-950/40">
        <button
          type="button"
          onClick={() => setTab('analysis')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            tab === 'analysis'
              ? 'bg-emerald-700 text-white shadow-sm dark:bg-emerald-500 dark:text-emerald-950'
              : 'text-emerald-900/75 hover:bg-emerald-500/10 dark:text-emerald-100/75'
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          <span>Risk Analizi & Grafikler</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('ai-plan')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
            tab === 'ai-plan'
              ? 'bg-emerald-700 text-white shadow-sm dark:bg-emerald-500 dark:text-emerald-950'
              : 'text-emerald-900/75 hover:bg-emerald-500/10 dark:text-emerald-100/75'
          }`}
        >
          <Bot className="h-3.5 w-3.5" />
          <span>Yapay Zekâ Çözüm Planı</span>
        </button>
      </div>

      {/* İçerik Alanı */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {tab === 'analysis' ? (
          <>
            {/* Genel Risk Puanı + Alt Kırılımlar */}
            <div className="rounded-2xl border border-emerald-950/10 bg-emerald-950/[0.025] p-4 dark:border-emerald-400/15 dark:bg-emerald-950/45">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  İklim Risk Skorlaması (0–100)
                </h3>
                <DataBadge source="simulation" label="Simülasyon • Risk Motoru" compact />
              </div>

              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <RiskGauge
                  score={neighborhood.risk_score}
                  color={neighborhood.risk_color}
                  label="Risk"
                />
                <div className="w-full flex-1">
                  <SubScoreBars subScores={neighborhood.sub_scores} />
                </div>
              </div>

              <p className="mt-3 rounded-xl bg-white/75 p-2.5 text-xs leading-relaxed text-emerald-950/85 dark:bg-emerald-950/60 dark:text-emerald-100/85">
                {neighborhood.topography_note}
              </p>
            </div>

            {/* Kentsel Yapı & Yeşil Alan Metrikleri */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-emerald-950/10 bg-white p-2.5 dark:border-emerald-400/15 dark:bg-emerald-950/40">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                  <Trees className="h-3 w-3" /> Yeşil Alan
                </div>
                <div className="mt-1 font-mono-tech text-base font-bold text-emerald-950 dark:text-white">
                  %{neighborhood.green_ratio}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-950/10 bg-white p-2.5 dark:border-emerald-400/15 dark:bg-emerald-950/40">
                <div className="text-[10px] font-semibold text-emerald-900/65 dark:text-emerald-200/65">
                  Geçirimsiz Zemin
                </div>
                <div className="mt-1 font-mono-tech text-base font-bold text-emerald-950 dark:text-white">
                  %{neighborhood.impervious_ratio}
                </div>
              </div>
              <div className="rounded-xl border border-emerald-950/10 bg-white p-2.5 dark:border-emerald-400/15 dark:bg-emerald-950/40">
                <div className="text-[10px] font-semibold text-orange-600 dark:text-orange-300">
                  Isı Adası Farkı
                </div>
                <div className="mt-1 font-mono-tech text-base font-bold text-emerald-950 dark:text-white">
                  +{neighborhood.heat_island_delta}°C
                </div>
              </div>
              <div className="rounded-xl border border-emerald-950/10 bg-white p-2.5 dark:border-emerald-400/15 dark:bg-emerald-950/40">
                <div className="flex items-center gap-1 text-[10px] font-semibold text-sky-600 dark:text-sky-300">
                  <Waves className="h-3 w-3" /> Drenaj Kap.
                </div>
                <div className="mt-1 font-mono-tech text-base font-bold text-emerald-950 dark:text-white">
                  %{neighborhood.drainage_capacity}
                </div>
              </div>
            </div>

            {/* Gerçek Zamanlı Open-Meteo Mahalle Hava Durumu & 7 Günlük Grafik */}
            <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 dark:border-emerald-400/15 dark:bg-emerald-950/40">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Mahalle Koordinatı Hava & 7 Günlük Tahmin
                </h3>
                {liveWeather && (
                  <DataBadge
                    source={liveWeather.data_source}
                    label={liveWeather.data_source === 'real' ? 'Gerçek Veri • Open-Meteo' : 'Simülasyon'}
                    timestamp={formatTurkishDateTime(liveWeather.observed_time ?? liveWeather.fetched_at)}
                    compact
                  />
                )}
              </div>

              {loadingWeather ? (
                <div className="py-8 text-center text-xs text-emerald-800/70 dark:text-emerald-200/70">
                  Canlı meteoroloji verisi yükleniyor...
                </div>
              ) : liveWeather ? (
                <>
                  <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl bg-emerald-950/[0.03] p-2.5 text-center dark:bg-emerald-950/60">
                    <div>
                      <div className="text-[10px] text-emerald-900/65 dark:text-emerald-200/65">
                        Anlık / Hissedilen
                      </div>
                      <div className="font-mono-tech text-sm font-bold text-emerald-950 dark:text-white">
                        {liveWeather.current.temperature_2m.toFixed(1)}° /{' '}
                        {liveWeather.current.apparent_temperature.toFixed(1)}°C
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-emerald-900/65 dark:text-emerald-200/65">
                        Durum & Nem
                      </div>
                      <div className="text-xs font-bold text-emerald-950 dark:text-white">
                        {weatherCodeToTurkish(liveWeather.current.weather_code)} (%{liveWeather.current.relative_humidity_2m})
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-emerald-900/65 dark:text-emerald-200/65">
                        Rüzgar & Yağış
                      </div>
                      <div className="font-mono-tech text-xs font-bold text-emerald-950 dark:text-white">
                        {Math.round(liveWeather.current.wind_speed_10m)} km/s •{' '}
                        {liveWeather.current.precipitation.toFixed(1)} mm
                      </div>
                    </div>
                  </div>

                  <ForecastChart
                    dates={liveWeather.daily.time}
                    maxTemps={liveWeather.daily.temperature_2m_max}
                    minTemps={liveWeather.daily.temperature_2m_min}
                    precip={liveWeather.daily.precipitation_sum}
                  />
                </>
              ) : (
                <p className="text-xs text-red-500">Hava verisi alınamadı.</p>
              )}
            </div>
          </>
        ) : (
          /* YAPAY ZEKA ÇÖZÜM PLANI SEKMESİ */
          <div className="space-y-4">
            {loadingPlan ? (
              <div className="py-10 text-center text-xs text-emerald-800/70 dark:text-emerald-200/70">
                Yapay zekâ mühendislik planı hazırlanıyor...
              </div>
            ) : aiPlan ? (
              <>
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/8 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-emerald-500 dark:text-emerald-950">
                      <Sparkles className="h-3 w-3" />
                      {aiPlan.badge}
                    </span>
                    <DataBadge source="simulation" label="Yapay Zekâ Mühendislik Simülasyonu" compact />
                  </div>
                  <h3 className="mt-2.5 text-base font-extrabold text-emerald-950 dark:text-white">
                    {aiPlan.title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-emerald-950/80 dark:text-emerald-100/85">
                    {aiPlan.summary}
                  </p>
                  <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    Beklenen Risk Puanı Düşüşü: -{aiPlan.expected_risk_drop} puan
                  </div>
                </div>

                {/* İnteraktif Mühendislik Vaziyet / Kesit SVG Planı */}
                <EngineeringBlueprint plan={aiPlan} />

                {/* Teknik Parametreler */}
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {aiPlan.specs.map((sp) => (
                    <div
                      key={sp.label}
                      className="rounded-xl border border-emerald-950/10 bg-white p-2.5 dark:border-emerald-400/15 dark:bg-emerald-950/40"
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-900/60 dark:text-emerald-200/60">
                        {sp.label}
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-emerald-950 dark:text-white">
                        {sp.value}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Fazlı Uygulama Yol Haritası */}
                <div className="space-y-2 rounded-2xl border border-emerald-950/10 bg-white p-3.5 dark:border-emerald-400/15 dark:bg-emerald-950/40">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                    Aşamalı Uygulama Yol Haritası
                  </h4>
                  {aiPlan.phases.map((ph) => (
                    <div
                      key={ph.phase}
                      className="rounded-xl border border-emerald-950/8 bg-emerald-950/[0.02] p-2.5 dark:border-emerald-400/10 dark:bg-emerald-950/55"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-950 dark:text-white">
                          {ph.title}
                        </span>
                        <span className="font-mono-tech text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          {ph.phase}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-emerald-900/75 dark:text-emerald-100/75">
                        {ph.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="text-xs text-red-500">Yapay zekâ planı yüklenemedi.</p>
            )}
          </div>
        )}
      </div>

      {/* Alt Aksiyon Butonları */}
      <div className="grid grid-cols-2 gap-2.5 border-t border-emerald-950/10 bg-white/95 p-3 dark:border-emerald-400/15 dark:bg-[#051d15]/95">
        <button
          type="button"
          onClick={() => onOpenSimulator(neighborhood.id)}
          className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-emerald-800 dark:bg-emerald-500 dark:text-emerald-950 dark:hover:bg-emerald-400"
        >
          <Sliders className="h-3.5 w-3.5" />
          <span>Simülatörde Test Et</span>
        </button>
        <button
          type="button"
          onClick={() => onAddToCompare(neighborhood.id)}
          className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-700/35 bg-emerald-500/10 px-3 py-2.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-500/20 dark:border-emerald-400/30 dark:text-emerald-200"
        >
          <GitCompare className="h-3.5 w-3.5" />
          <span>Karşılaştırmaya Ekle</span>
        </button>
      </div>
    </aside>
  );
}
