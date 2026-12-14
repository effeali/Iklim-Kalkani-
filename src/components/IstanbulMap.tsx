import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CloudRain,
  Flame,
  Layers,
  Maximize2,
  Search,
  ShieldAlert,
  Trees,
  Wind,
  X,
} from 'lucide-react';
import { formatTurkishDateTime, riskHexColor, windDirectionLabel } from '../services/api';
import type {
  LiveWeatherResponse,
  MapLayer,
  Neighborhood,
  RiskColor,
  WindGridResponse,
} from '../types/climate';
import { DataBadge } from './DataBadge';
import { VentuskyCanvasLayer } from './VentuskyCanvasLayer';

interface IstanbulMapProps {
  neighborhoods: Neighborhood[];
  selectedNeighborhood: Neighborhood | null;
  onSelectNeighborhood: (n: Neighborhood) => void;
  windGrid: WindGridResponse | null;
  liveWeather: LiveWeatherResponse | null;
  userLocation: { lat: number; lon: number; label?: string } | null;
  isDark: boolean;
}

const ISTANBUL_CENTER: [number, number] = [41.025, 28.98];

const LAYER_OPTIONS: { id: MapLayer; label: string; icon: typeof ShieldAlert }[] = [
  { id: 'risk', label: 'Risk Puanı', icon: ShieldAlert },
  { id: 'heat', label: 'Sıcaklık & Isı', icon: Flame },
  { id: 'flood', label: 'Yağış & Sel', icon: CloudRain },
  { id: 'green', label: 'Yeşil Alan', icon: Trees },
];

export function IstanbulMap({
  neighborhoods,
  selectedNeighborhood,
  onSelectNeighborhood,
  windGrid,
  liveWeather,
  userLocation,
  isDark,
}: IstanbulMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const geoLayerRef = useRef<L.LayerGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);

  const [mapReady, setMapReady] = useState(false);
  const [activeLayer, setActiveLayer] = useState<MapLayer>('risk');
  const [basemapStyle, setBasemapStyle] = useState<'osm' | 'atmosfer'>('osm');
  const [showWindParticles, setShowWindParticles] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<'all' | RiskColor>('all');

  const filteredNeighborhoods = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return neighborhoods.filter((n) => {
      if (riskFilter !== 'all' && n.risk_color !== riskFilter) return false;
      if (!q) return true;
      return (
        n.name.toLocaleLowerCase('tr-TR').includes(q) ||
        n.district.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [neighborhoods, searchQuery, riskFilter]);

  const counts = useMemo(() => {
    return {
      red: neighborhoods.filter((n) => n.risk_color === 'red').length,
      orange: neighborhoods.filter((n) => n.risk_color === 'orange').length,
      green: neighborhoods.filter((n) => n.risk_color === 'green').length,
    };
  }, [neighborhoods]);

  // Haritayı ilk kez başlat
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: ISTANBUL_CENTER,
      zoom: 11,
      minZoom: 9,
      maxZoom: 15,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const geoGroup = L.layerGroup().addTo(map);
    const userGroup = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    geoLayerRef.current = geoGroup;
    userLayerRef.current = userGroup;
    setMapReady(true);

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      geoLayerRef.current = null;
      userLayerRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Tema veya altlık harita stili değiştiğinde katmanı güncelle (API anahtarsız güvenilir kaynaklar)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const container = map.getContainer();
    container.classList.toggle('osm-dark-tiles', isDark && basemapStyle === 'osm');

    let tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
    let attribution = '&copy; OpenStreetMap katkıcıları';

    if (basemapStyle === 'atmosfer') {
      tileUrl = isDark
        ? 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}'
        : 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
      attribution = '&copy; Esri, HERE, Garmin, OpenStreetMap';
    }

    const tile = L.tileLayer(tileUrl, {
      attribution,
      maxZoom: basemapStyle === 'atmosfer' ? 16 : 19,
    });
    tile.addTo(map);
    tile.bringToBack();
    tileLayerRef.current = tile;
  }, [isDark, basemapStyle, mapReady]);

  // Mahalle poligonlarını ve risk rozetlerini çiz
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = geoLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();

    filteredNeighborhoods.forEach((n) => {
      const isSelected = selectedNeighborhood?.id === n.id;

      let fillColor = riskHexColor(n.risk_color);
      let badgeMetric = Math.round(n.risk_score);

      if (activeLayer === 'heat') {
        badgeMetric = Math.round(n.sub_scores.heat_risk);
        fillColor =
          badgeMetric >= 67 ? '#ef4444' : badgeMetric >= 42 ? '#f97316' : '#10b981';
      } else if (activeLayer === 'flood') {
        badgeMetric = Math.round(n.sub_scores.flood_risk);
        fillColor =
          badgeMetric >= 67 ? '#ef4444' : badgeMetric >= 42 ? '#0ea5e9' : '#10b981';
      } else if (activeLayer === 'green') {
        badgeMetric = Math.round(n.green_ratio);
        fillColor =
          n.green_ratio >= 30 ? '#10b981' : n.green_ratio >= 15 ? '#f59e0b' : '#ef4444';
      }

      const polygon = L.polygon(n.polygon, {
        color: isSelected ? '#ffffff' : fillColor,
        weight: isSelected ? 3 : 1.5,
        opacity: isSelected ? 1 : 0.85,
        fillColor,
        fillOpacity: activeLayer === 'risk' ? (isSelected ? 0.48 : 0.3) : 0.16,
      });

      const tooltipHtml = `
        <div style="min-width:190px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px">
            <strong style="font-size:13px;color:#fff">${n.district} / ${n.name}</strong>
            <span style="background:${fillColor};color:#fff;font-weight:700;padding:1px 7px;border-radius:999px;font-size:11px">${n.risk_score}/100</span>
          </div>
          <div style="font-size:11px;color:#a7f3d0;margin-bottom:4px">${n.risk_level} • ${n.side} Yakası</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:3px;font-size:11px;color:#d1fae5">
            <span>Isı: <b>${n.sub_scores.heat_risk}</b></span>
            <span>Sel: <b>${n.sub_scores.flood_risk}</b></span>
            <span>Yeşil: <b>%${n.green_ratio}</b></span>
            <span>Sismik: <b>${n.sub_scores.seismic_risk}</b></span>
          </div>
          <div style="font-size:10px;color:#93c5fd;margin-top:5px">Detay & AI planı için tıklayın</div>
        </div>
      `;

      polygon.bindTooltip(tooltipHtml, {
        sticky: true,
        className: 'iklim-tooltip',
      });

      polygon.on('click', () => {
        onSelectNeighborhood(n);
      });

      polygon.addTo(group);

      // Merkez nokta skor rozeti
      const iconHtml = `
        <div style="
          display:flex;align-items:center;justify-content:center;
          width:${isSelected ? 34 : 28}px;height:${isSelected ? 34 : 28}px;
          border-radius:9999px;
          background:${fillColor};
          border:2px solid ${isSelected ? '#ffffff' : 'rgba(255,255,255,0.8)'};
          color:#ffffff;
          font-weight:800;
          font-size:${isSelected ? 12 : 10}px;
          box-shadow:0 4px 12px rgba(0,0,0,0.45);
          cursor:pointer;
          transition:transform 0.15s ease;
        ">${activeLayer === 'green' ? `%${badgeMetric}` : badgeMetric}</div>
      `;

      const marker = L.marker([n.lat, n.lon], {
        icon: L.divIcon({
          html: iconHtml,
          className: '',
          iconSize: [isSelected ? 34 : 28, isSelected ? 34 : 28],
          iconAnchor: [isSelected ? 17 : 14, isSelected ? 17 : 14],
        }),
      });

      marker.bindTooltip(tooltipHtml, {
        direction: 'top',
        offset: [0, -10],
        className: 'iklim-tooltip',
      });

      marker.on('click', () => {
        onSelectNeighborhood(n);
      });

      marker.addTo(group);
    });
  }, [filteredNeighborhoods, selectedNeighborhood, activeLayer, mapReady, onSelectNeighborhood]);

  // Seçili mahalleye yumuşak odaklan
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedNeighborhood) return;
    map.panTo([selectedNeighborhood.lat, selectedNeighborhood.lon], {
      animate: true,
      duration: 0.6,
    });
  }, [selectedNeighborhood]);

  // Kullanıcı konum işaretçisi
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = userLayerRef.current;
    if (!map || !group) return;

    group.clearLayers();
    if (!userLocation) return;

    const userIcon = L.divIcon({
      html: `
        <div style="position:relative;width:20px;height:20px;display:flex;align-items:center;justify-content:center">
          <span class="user-location-pulse" style="position:absolute;inset:0;border-radius:9999px;background:rgba(16,185,129,0.55)"></span>
          <span style="width:12px;height:12px;border-radius:9999px;background:#10b981;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45)"></span>
        </div>
      `,
      className: '',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });

    const marker = L.marker([userLocation.lat, userLocation.lon], { icon: userIcon });
    marker.bindTooltip(userLocation.label ?? 'Konumunuz', {
      direction: 'top',
      className: 'iklim-tooltip',
    });
    marker.addTo(group);

    map.flyTo([userLocation.lat, userLocation.lon], 12, { duration: 0.9 });
  }, [userLocation, mapReady]);

  const resetView = () => {
    mapInstanceRef.current?.flyTo(ISTANBUL_CENTER, 11, { duration: 0.7 });
  };

  return (
    <div className="relative h-[calc(100vh-70px)] min-h-[580px] w-full overflow-hidden">
      {/* Harita Kanvası */}
      <div ref={mapContainerRef} className="h-full w-full" />

      {/* Ventusky Tarzı Rüzgar ve Termal Kanvas Katmanı */}
      {mapReady && (
        <VentuskyCanvasLayer
          map={mapInstanceRef.current}
          windGrid={windGrid}
          neighborhoods={neighborhoods}
          activeLayer={activeLayer}
          showWindParticles={showWindParticles}
          isDark={isDark}
        />
      )}

      {/* Sol Üst: Arama, Risk Filtresi ve Canlı İstanbul Telemetri Kartı */}
      <div className="pointer-events-none absolute left-3 top-3 z-[750] flex max-w-sm flex-col gap-2.5 sm:left-4 sm:top-4">
        <div className="pointer-events-auto rounded-2xl border border-emerald-950/15 bg-white/90 p-3 shadow-xl backdrop-blur-md dark:border-emerald-400/20 dark:bg-[#051d15]/88">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Mahalle veya ilçe ara (örn. Kadıköy, Esenyurt)..."
              className="w-full rounded-xl border border-emerald-950/15 bg-emerald-950/[0.03] py-2 pl-9 pr-8 text-xs font-medium text-emerald-950 placeholder:text-emerald-900/50 focus:border-emerald-500 focus:outline-none dark:border-emerald-400/20 dark:bg-emerald-950/60 dark:text-white dark:placeholder:text-emerald-200/45"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 text-emerald-900/50 hover:text-emerald-900 dark:text-emerald-200/60 dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `Tümü (${neighborhoods.length})`, dot: 'bg-emerald-500' },
                { id: 'red', label: `Yüksek (${counts.red})`, dot: 'bg-red-500' },
                { id: 'orange', label: `Orta (${counts.orange})`, dot: 'bg-orange-500' },
                { id: 'green', label: `Düşük (${counts.green})`, dot: 'bg-emerald-500' },
              ] as const
            ).map((f) => {
              const active = riskFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setRiskFilter(f.id)}
                  className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
                      : 'bg-emerald-950/[0.04] text-emerald-900/80 hover:bg-emerald-500/15 dark:bg-emerald-950/60 dark:text-emerald-100/80'
                  }`}
                >
                  {f.id !== 'all' && <span className={`h-2 w-2 rounded-full ${f.dot}`} />}
                  <span>{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Canlı Hava & Rüzgar HUD */}
        {liveWeather && (
          <div className="pointer-events-auto rounded-2xl border border-emerald-950/15 bg-white/90 p-3 shadow-xl backdrop-blur-md dark:border-emerald-400/20 dark:bg-[#051d15]/88">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                İstanbul Canlı Atmosfer
              </span>
              <DataBadge
                source={liveWeather.data_source}
                label={liveWeather.data_source === 'real' ? 'Canlı • Open-Meteo' : 'Simülasyon'}
                compact
              />
            </div>

            <div className="mt-2 grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-emerald-950/[0.04] p-2 dark:bg-emerald-950/55">
                <div className="text-[10px] text-emerald-900/65 dark:text-emerald-200/65">Sıcaklık</div>
                <div className="font-mono-tech text-base font-bold text-emerald-950 dark:text-white">
                  {liveWeather.current.temperature_2m.toFixed(1)}°C
                </div>
              </div>
              <div className="rounded-xl bg-emerald-950/[0.04] p-2 dark:bg-emerald-950/55">
                <div className="text-[10px] text-emerald-900/65 dark:text-emerald-200/65">Rüzgar</div>
                <div className="font-mono-tech text-base font-bold text-emerald-950 dark:text-white">
                  {Math.round(liveWeather.current.wind_speed_10m)} <span className="text-[10px]">km/s</span>
                </div>
              </div>
              <div className="rounded-xl bg-emerald-950/[0.04] p-2 dark:bg-emerald-950/55">
                <div className="text-[10px] text-emerald-900/65 dark:text-emerald-200/65">Yağış</div>
                <div className="font-mono-tech text-base font-bold text-emerald-950 dark:text-white">
                  {liveWeather.current.precipitation.toFixed(1)} <span className="text-[10px]">mm</span>
                </div>
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between text-[10px] text-emerald-900/65 dark:text-emerald-200/65">
              <span>{windDirectionLabel(liveWeather.current.wind_direction_10m)}</span>
              <span className="font-mono-tech">
                {formatTurkishDateTime(liveWeather.observed_time ?? liveWeather.fetched_at)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Sağ Üst: Görünümü Sıfırla & Model Bilgisi */}
      <div className="pointer-events-none absolute right-3 top-3 z-[750] hidden flex-col items-end gap-2 sm:right-4 sm:top-4 md:flex">
        <button
          type="button"
          onClick={resetView}
          className="pointer-events-auto flex items-center gap-1.5 rounded-xl border border-emerald-950/15 bg-white/90 px-3 py-2 text-xs font-semibold text-emerald-950 shadow-lg backdrop-blur-md transition hover:bg-emerald-50 dark:border-emerald-400/20 dark:bg-[#051d15]/88 dark:text-emerald-100 dark:hover:bg-emerald-900/70"
        >
          <Maximize2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>İstanbul Genel Bakış</span>
        </button>
        <div className="pointer-events-auto rounded-xl border border-emerald-950/15 bg-white/88 px-3 py-1.5 text-[11px] shadow-md backdrop-blur-md dark:border-emerald-400/20 dark:bg-[#051d15]/85">
          <DataBadge source="simulation" label="Mahalle Risk Skorları: Risk Motoru v1.0" compact />
        </div>
      </div>

      {/* Alt Orta / Sol: Ventusky Tarzı Katman Seçici ve Lejant */}
      <div className="pointer-events-none absolute bottom-4 left-3 right-14 z-[750] flex flex-col gap-2 sm:left-4 sm:right-auto">
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-emerald-950/15 bg-white/92 p-1.5 shadow-2xl backdrop-blur-md dark:border-emerald-400/25 dark:bg-[#051d15]/92">
          <span className="hidden items-center gap-1 px-2 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 sm:flex">
            <Layers className="h-3.5 w-3.5" />
            Katman
          </span>

          {LAYER_OPTIONS.map((layer) => {
            const Icon = layer.icon;
            const active = activeLayer === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => setActiveLayer(layer.id)}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-emerald-700 text-white shadow-sm dark:bg-emerald-500 dark:text-emerald-950'
                    : 'text-emerald-950/80 hover:bg-emerald-500/12 dark:text-emerald-100/80'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{layer.label}</span>
              </button>
            );
          })}

          <div className="mx-0.5 h-5 w-px bg-emerald-950/15 dark:bg-emerald-400/20" />

          <button
            type="button"
            onClick={() => setShowWindParticles((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
              showWindParticles
                ? 'bg-emerald-500/20 text-emerald-800 ring-1 ring-emerald-500/40 dark:text-emerald-200'
                : 'text-emerald-900/60 hover:bg-emerald-500/10 dark:text-emerald-200/60'
            }`}
          >
            <Wind className="h-3.5 w-3.5" />
            <span>Rüzgar Akışı</span>
          </button>

          <button
            type="button"
            onClick={() => setBasemapStyle((s) => (s === 'osm' ? 'atmosfer' : 'osm'))}
            title="Altlık harita stilini değiştir"
            className="rounded-xl border border-emerald-950/15 bg-emerald-950/[0.04] px-2.5 py-1.5 text-xs font-semibold text-emerald-900/80 transition hover:bg-emerald-500/12 dark:border-emerald-400/20 dark:bg-emerald-950/60 dark:text-emerald-100/85"
          >
            Altlık: {basemapStyle === 'osm' ? 'Sokak (OSM)' : 'Atmosfer'}
          </button>
        </div>

        {/* Kompakt Renk Skalası Lejantı */}
        <div className="pointer-events-auto inline-flex w-fit flex-wrap items-center gap-3 rounded-xl border border-emerald-950/15 bg-white/88 px-3 py-1.5 text-[11px] font-medium text-emerald-950 shadow-md backdrop-blur-md dark:border-emerald-400/20 dark:bg-[#051d15]/88 dark:text-emerald-100">
          {activeLayer === 'green' ? (
            <>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> ≥%30 Zengin</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> %15–29 Orta</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> &lt;%15 Yetersiz</span>
            </>
          ) : activeLayer === 'heat' ? (
            <>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> &lt;8°C Serin</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> 8–19°C Ilıman</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> 20–27°C Sıcak</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> &gt;27°C Isı Adası</span>
            </>
          ) : activeLayer === 'flood' ? (
            <>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Düşük Taşkın</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Orta / Yağışlı</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Yüksek Sel Riski</span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> 0–34 Düşük</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> 35–66 Orta</span>
              <span className="flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-full bg-red-500" /> 67–100 Yüksek</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
