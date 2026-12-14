import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Flame,
  Lightbulb,
  MapPin,
  Navigation,
  Route,
  Search,
  ShieldCheck,
  Sparkles,
  Waves,
} from 'lucide-react';
import { getTacticalSolutions, riskHexColor } from '../services/api';
import type {
  AssemblyArea,
  Neighborhood,
  TacticalNeighborhoodPlan,
  TacticalSolutionsResponse,
} from '../types/climate';
import { DataBadge } from './DataBadge';

interface SolutionsViewProps {
  neighborhoods: Neighborhood[];
  userLocation: { lat: number; lon: number; label?: string } | null;
  onRequestGeolocation: () => void;
  isDark: boolean;
}

function haversineM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function SolutionsView({
  neighborhoods,
  userLocation,
  onRequestGeolocation,
  isDark,
}: SolutionsViewProps) {
  const [data, setData] = useState<TacticalSolutionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [riskFilter, setRiskFilter] = useState<'all' | 'red' | 'orange'>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  const [showRoutes, setShowRoutes] = useState(true);
  const [showSewers, setShowSewers] = useState(true);
  const [showFirebreaks, setShowFirebreaks] = useState(true);
  const [showUserRoute, setShowUserRoute] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getTacticalSolutions()
      .then((res) => {
        if (!cancelled) {
          setData(res);
          if (res.plans.length && !selectedId) {
            setSelectedId(res.plans[0].neighborhood_id);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredPlans = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLocaleLowerCase('tr-TR');
    return data.plans.filter((p) => {
      if (riskFilter !== 'all' && p.risk_color !== riskFilter) return false;
      if (!q) return true;
      return (
        p.name.toLocaleLowerCase('tr-TR').includes(q) ||
        p.district.toLocaleLowerCase('tr-TR').includes(q)
      );
    });
  }, [data, riskFilter, search]);

  const selectedPlan: TacticalNeighborhoodPlan | null = useMemo(() => {
    if (!data) return null;
    return (
      data.plans.find((p) => p.neighborhood_id === selectedId) ??
      filteredPlans[0] ??
      data.plans[0] ??
      null
    );
  }, [data, selectedId, filteredPlans]);

  const userNearestAssembly = useMemo<{
    area: AssemblyArea;
    distM: number;
    walkMin: number;
  } | null>(() => {
    if (!userLocation || !data?.assembly_areas.length) return null;
    let best = data.assembly_areas[0];
    let bestDist = haversineM(userLocation.lat, userLocation.lon, best.lat, best.lon);
    for (const a of data.assembly_areas) {
      const d = haversineM(userLocation.lat, userLocation.lon, a.lat, a.lon);
      if (d < bestDist) {
        best = a;
        bestDist = d;
      }
    }
    return {
      area: best,
      distM: Math.round(bestDist),
      walkMin: Math.max(3, Math.round(bestDist / 75)),
    };
  }, [userLocation, data]);

  // Harita kurulumu
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [41.015, 28.96],
      zoom: 11,
      minZoom: 9,
      maxZoom: 16,
    });

    const overlayGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    overlayGroupRef.current = overlayGroup;
    setMapReady(true);

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(mapContainerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      overlayGroupRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Altlık harita teması
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    map.getContainer().classList.toggle('osm-dark-tiles', isDark);
    const tile = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap katkıcıları',
      maxZoom: 19,
    });
    tile.addTo(map);
    tile.bringToBack();
    tileRef.current = tile;
  }, [isDark, mapReady]);

  // Taktik katmanları çiz
  useEffect(() => {
    const map = mapRef.current;
    const group = overlayGroupRef.current;
    if (!map || !group || !data) return;

    group.clearLayers();

    // 1. Orta ve Yüksek Riskli Mahalle Poligonları
    filteredPlans.forEach((plan) => {
      const nObj = neighborhoods.find((n) => n.id === plan.neighborhood_id);
      if (!nObj) return;
      const isSelected = selectedPlan?.neighborhood_id === plan.neighborhood_id;
      const hex = riskHexColor(plan.risk_color);

      const poly = L.polygon(nObj.polygon, {
        color: isSelected ? '#ffffff' : hex,
        weight: isSelected ? 3 : 1.4,
        fillColor: hex,
        fillOpacity: isSelected ? 0.42 : 0.2,
      });
      poly.bindTooltip(
        `<b>${plan.district} / ${plan.name}</b><br/>Risk: ${plan.risk_score}/100 (${plan.risk_level})`,
        { sticky: true, className: 'iklim-tooltip' },
      );
      poly.on('click', () => setSelectedId(plan.neighborhood_id));
      poly.addTo(group);
    });

    // 2. Yangın Ateş Hatları (Firebreak)
    if (showFirebreaks) {
      data.firebreak_zones.forEach((fb) => {
        const isMatched = selectedPlan?.nearest_firebreak.id === fb.id;
        const line = L.polyline(fb.coords, {
          color: '#f59e0b',
          weight: isMatched ? 8 : 5,
          opacity: isMatched ? 0.95 : 0.65,
          dashArray: '10 6',
        });
        line.bindTooltip(
          `<div style="max-width:240px">
            <strong style="color:#fcd34d">${fb.title}</strong><br/>
            <span style="font-size:11px">Genişlik: <b>${fb.width_m} m</b> • Uzunluk: <b>${fb.length_km} km</b></span><br/>
            <span style="font-size:11px;color:#fde68a">${fb.strategy}</span>
          </div>`,
          { sticky: true, className: 'iklim-tooltip' },
        );
        line.addTo(group);
      });
    }

    // 3. Olası Kanalizasyon & Taşkın Kolektör Hatları
    if (showSewers) {
      filteredPlans.forEach((plan) => {
        if (!plan.sewer_plan) return;
        const isSelected = selectedPlan?.neighborhood_id === plan.neighborhood_id;
        const line = L.polyline(plan.sewer_plan.line_coords, {
          color: '#38bdf8',
          weight: isSelected ? 5 : 2.5,
          opacity: isSelected ? 0.95 : 0.45,
          dashArray: '6 5',
        });
        line.bindTooltip(
          `<div><strong style="color:#7dd3fc">${plan.district} / ${plan.name} Kanalizasyon Hattı</strong><br/>
           <span style="font-size:11px">${plan.sewer_plan.collector_spec}</span><br/>
           <span style="font-size:11px">Tutma Tankı: <b>${plan.sewer_plan.tank_capacity_m3.toLocaleString('tr-TR')} m³</b></span></div>`,
          { sticky: true, className: 'iklim-tooltip' },
        );
        line.addTo(group);

        if (isSelected) {
          const tankMarker = L.circleMarker(plan.sewer_plan.retention_tank_coord, {
            radius: 7,
            color: '#ffffff',
            weight: 2,
            fillColor: '#0284c7',
            fillOpacity: 1,
          });
          tankMarker.bindTooltip('Önerilen Yeraltı Tutma Tankı & Akıllı Vana', {
            className: 'iklim-tooltip',
          });
          tankMarker.addTo(group);
        }
      });
    }

    // 4. Acil Toplanma Alanları & Tahliye Rotaları
    if (showRoutes) {
      data.assembly_areas.forEach((area) => {
        const isTarget =
          selectedPlan?.evacuation.assembly_id === area.id ||
          (showUserRoute && userNearestAssembly?.area.id === area.id);

        const icon = L.divIcon({
          html: `<div style="
            display:flex;align-items:center;justify-content:center;
            width:${isTarget ? 28 : 22}px;height:${isTarget ? 28 : 22}px;
            border-radius:8px;
            background:${isTarget ? '#10b981' : '#065f46'};
            border:2px solid #ffffff;
            color:#ffffff;font-weight:800;font-size:11px;
            box-shadow:0 3px 10px rgba(0,0,0,0.45);
          ">T</div>`,
          className: '',
          iconSize: [isTarget ? 28 : 22, isTarget ? 28 : 22],
          iconAnchor: [isTarget ? 14 : 11, isTarget ? 14 : 11],
        });

        const marker = L.marker([area.lat, area.lon], { icon });
        marker.bindTooltip(
          `<div><strong style="color:#6ee7b7">${area.name}</strong><br/>
           <span style="font-size:11px">Kapasite: <b>${area.capacity.toLocaleString('tr-TR')} kişi</b></span><br/>
           <span style="font-size:11px">${area.features}</span></div>`,
          { className: 'iklim-tooltip' },
        );
        marker.addTo(group);
      });

      if (selectedPlan) {
        const route = L.polyline(selectedPlan.evacuation.route_coords, {
          color: '#34d399',
          weight: 5,
          opacity: 0.95,
          dashArray: '9 7',
        });
        route.bindTooltip(
          `<b>Tahliye Rotası:</b> ${selectedPlan.evacuation.distance_m} m (~${selectedPlan.evacuation.walk_minutes} dk yürüyüş)`,
          { sticky: true, className: 'iklim-tooltip' },
        );
        route.addTo(group);
      }
    }

    // 5. Kullanıcının Konumundan En Yakın Toplanma Alanına Rota
    if (showUserRoute && userLocation && userNearestAssembly) {
      const uRoute = L.polyline(
        [
          [userLocation.lat, userLocation.lon],
          [userNearestAssembly.area.lat, userNearestAssembly.area.lon],
        ],
        {
          color: '#22c55e',
          weight: 5,
          dashArray: '6 6',
        },
      );
      uRoute.bindTooltip(
        `<b>Konumunuzdan Tahliye:</b> ${userNearestAssembly.area.name} (${userNearestAssembly.distM} m / ~${userNearestAssembly.walkMin} dk)`,
        { sticky: true, className: 'iklim-tooltip' },
      );
      uRoute.addTo(group);
    }
  }, [
    data,
    filteredPlans,
    neighborhoods,
    selectedPlan,
    showRoutes,
    showSewers,
    showFirebreaks,
    showUserRoute,
    userLocation,
    userNearestAssembly,
    mapReady,
  ]);

  const focusSelectedOnMap = () => {
    const map = mapRef.current;
    if (!map || !selectedPlan) return;
    const bounds = L.latLngBounds([
      [selectedPlan.lat, selectedPlan.lon],
      ...selectedPlan.evacuation.route_coords,
    ]);
    map.fitBounds(bounds.pad(0.45), { animate: true });
  };

  const focusFirebreak = (coords: [number, number][]) => {
    const map = mapRef.current;
    if (!map || !coords.length) return;
    map.fitBounds(L.latLngBounds(coords).pad(0.4), { animate: true });
  };

  const redCount = data?.plans.filter((p) => p.risk_color === 'red').length ?? 0;
  const orangeCount = data?.plans.filter((p) => p.risk_color === 'orange').length ?? 0;

  return (
    <div className="mx-auto max-w-[1560px] space-y-4 p-4 sm:p-5">
      {/* Üst Başlık ve Katman Kontrolleri */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm dark:border-emerald-400/15 dark:bg-[#072219]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Route className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h1 className="text-lg font-extrabold text-emerald-950 dark:text-white sm:text-xl">
              Orta & Yüksek Riskli Bölgeler: Müdahale, Tahliye & Yaratıcı Çözümler
            </h1>
            <DataBadge source="simulation" label="Simülasyon • Taktik Planlayıcı v1.0" compact />
          </div>
          <p className="mt-1 text-xs text-emerald-900/70 dark:text-emerald-200/70">
            Risk puanı 35 ve üzerindeki {data?.covered_count ?? 25} mahalle için acil toplanma rotaları, olası kanalizasyon hatları, orman yangını ateş hatları ve yaratıcı COP 31 çözümleri.
          </p>
        </div>

        {/* Harita Taktik Katman Düğmeleri */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowRoutes((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              showRoutes
                ? 'bg-emerald-600 text-white'
                : 'border border-emerald-950/15 text-emerald-900/70 dark:border-emerald-400/20 dark:text-emerald-200/70'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Toplanma Rotaları</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSewers((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              showSewers
                ? 'bg-sky-600 text-white'
                : 'border border-emerald-950/15 text-emerald-900/70 dark:border-emerald-400/20 dark:text-emerald-200/70'
            }`}
          >
            <Waves className="h-3.5 w-3.5" />
            <span>Kanalizasyon Hatları</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFirebreaks((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
              showFirebreaks
                ? 'bg-amber-600 text-white'
                : 'border border-emerald-950/15 text-emerald-900/70 dark:border-emerald-400/20 dark:text-emerald-200/70'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Yangın Ateş Hatları</span>
          </button>
        </div>
      </div>

      {/* Ana Grid: Sol Liste + Detay Kartları | Sağ Taktik Harita */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sol Panel */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          {/* Mahalle Arama ve Orta/Yüksek Filtre */}
          <div className="rounded-2xl border border-emerald-950/10 bg-white p-3.5 dark:border-emerald-400/15 dark:bg-[#072219]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-emerald-700 dark:text-emerald-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Orta veya yüksek riskli mahalle ara..."
                  className="w-full rounded-xl border border-emerald-950/15 bg-emerald-950/[0.03] py-2 pl-8 pr-3 text-xs font-medium text-emerald-950 focus:border-emerald-500 focus:outline-none dark:border-emerald-400/20 dark:bg-emerald-950/60 dark:text-white"
                />
              </div>

              <div className="flex gap-1">
                {(
                  [
                    { id: 'all', label: `Tümü (${redCount + orangeCount})` },
                    { id: 'red', label: `Yüksek (${redCount})` },
                    { id: 'orange', label: `Orta (${orangeCount})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRiskFilter(f.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition ${
                      riskFilter === f.id
                        ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
                        : 'bg-emerald-950/[0.04] text-emerald-900/75 dark:bg-emerald-950/60 dark:text-emerald-100/75'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Yatay veya Kompakt Kaydırmalı Mahalle Seçici */}
            <div className="mt-3 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto pr-1">
              {loading ? (
                <span className="text-xs opacity-70">Yükleniyor...</span>
              ) : (
                filteredPlans.map((p) => {
                  const active = selectedPlan?.neighborhood_id === p.neighborhood_id;
                  const dot = p.risk_color === 'red' ? 'bg-red-500' : 'bg-orange-500';
                  return (
                    <button
                      key={p.neighborhood_id}
                      type="button"
                      onClick={() => setSelectedId(p.neighborhood_id)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'border-emerald-500 bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
                          : 'border-emerald-950/10 bg-emerald-950/[0.02] text-emerald-950 hover:bg-emerald-500/10 dark:border-emerald-400/15 dark:bg-emerald-950/45 dark:text-emerald-100'
                      }`}
                    >
                      <span className={`h-2 w-2 rounded-full ${dot}`} />
                      <span>
                        {p.district} / {p.name}
                      </span>
                      <span className="font-mono-tech text-[10px] opacity-80">{p.risk_score}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Seçili Mahalle İçin Detaylı Çözüm Kartları */}
          {selectedPlan && (
            <div className="space-y-3.5">
              {/* 1. Acil Toplanma Alanı Rotası */}
              <div className="rounded-2xl border border-emerald-500/30 bg-white p-4 shadow-sm dark:bg-[#072219]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Acil Toplanma Alanına Tahliye Rotası
                    </span>
                    <h2 className="text-sm font-extrabold text-emerald-950 dark:text-white">
                      {selectedPlan.evacuation.assembly_name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={focusSelectedOnMap}
                    className="shrink-0 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-500/25 dark:text-emerald-200"
                  >
                    Rotaya Odaklan
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-emerald-950/[0.03] p-2.5 text-center dark:bg-emerald-950/55">
                  <div>
                    <div className="text-[10px] opacity-65">Mesafe</div>
                    <div className="font-mono-tech text-xs font-extrabold">
                      {selectedPlan.evacuation.distance_m.toLocaleString('tr-TR')} m
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] opacity-65">Yürüyüş Süresi</div>
                    <div className="font-mono-tech text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                      ~{selectedPlan.evacuation.walk_minutes} dk
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] opacity-65">Kapasite</div>
                    <div className="font-mono-tech text-xs font-extrabold">
                      {selectedPlan.evacuation.assembly_capacity.toLocaleString('tr-TR')}
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-emerald-900/75 dark:text-emerald-100/75">
                  Donanım: {selectedPlan.evacuation.assembly_features}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-emerald-950/10 pt-2.5 dark:border-emerald-400/15">
                  <button
                    type="button"
                    onClick={() => {
                      if (!userLocation) {
                        onRequestGeolocation();
                      }
                      setShowUserRoute((v) => !v);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/35 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-200"
                  >
                    <Navigation className="h-3 w-3" />
                    <span>
                      {userLocation
                        ? showUserRoute
                          ? 'Konum Rotasını Gizle'
                          : 'Konumumdan En Yakın Toplanma Rotası'
                        : 'Konumumu Al & Tahliye Rotası Çiz'}
                    </span>
                  </button>
                  {showUserRoute && userNearestAssembly && (
                    <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      {userNearestAssembly.area.name} ({userNearestAssembly.distM} m / ~
                      {userNearestAssembly.walkMin} dk)
                    </span>
                  )}
                </div>
              </div>

              {/* 2. Sel / Kanalizasyon Hattı Planı */}
              <div className="rounded-2xl border border-sky-500/30 bg-white p-4 shadow-sm dark:bg-[#072219]">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                  <Waves className="h-3.5 w-3.5" />
                  <span>Olası Yağmur Suyu & Kanalizasyon Hattı</span>
                </div>
                {selectedPlan.sewer_plan ? (
                  <>
                    <div className="mt-1 text-xs font-extrabold text-emerald-950 dark:text-white">
                      {selectedPlan.sewer_plan.collector_spec}
                    </div>
                    <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                      <span className="rounded-lg bg-sky-500/12 px-2.5 py-1 font-semibold text-sky-800 dark:text-sky-300">
                        Yeraltı Tutma Havuzu: {selectedPlan.sewer_plan.tank_capacity_m3.toLocaleString('tr-TR')} m³
                      </span>
                      <span className="rounded-lg bg-sky-500/12 px-2.5 py-1 font-semibold text-sky-800 dark:text-sky-300">
                        Akıllı Mazgal Sensörü: {selectedPlan.sewer_plan.iot_sensors} adet
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="mt-1 text-xs text-emerald-900/75 dark:text-emerald-100/75">
                    Bu mahallede sel riski ikincil düzeydedir ({selectedPlan.sub_scores.flood_risk}/100); mevcut drenaj ızgaralarının sünger kaldırım ile desteklenmesi yeterlidir.
                  </p>
                )}
              </div>

              {/* 3. Orman Yangını Ateş Hattı (Firebreak) */}
              <div className="rounded-2xl border border-amber-500/35 bg-white p-4 shadow-sm dark:bg-[#072219]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                    <Flame className="h-3.5 w-3.5" />
                    <span>Orman Yangınlarına Karşı Ateş Hattı (Firebreak)</span>
                  </div>
                  <span className="font-mono-tech text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    {selectedPlan.nearest_firebreak.distance_km} km mesafe
                  </span>
                </div>
                <div className="mt-1 text-xs font-extrabold text-emerald-950 dark:text-white">
                  {selectedPlan.nearest_firebreak.title}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {data?.firebreak_zones.map((fb) => (
                    <button
                      key={fb.id}
                      type="button"
                      onClick={() => {
                        setShowFirebreaks(true);
                        focusFirebreak(fb.coords);
                      }}
                      className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[10.5px] font-bold text-amber-800 hover:bg-amber-500/20 dark:text-amber-200"
                    >
                      <MapPin className="mr-1 inline h-3 w-3" />
                      {fb.district} ({fb.width_m}m)
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Yaratıcı COP 31 Çözüm Önerileri */}
              <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm dark:border-emerald-400/15 dark:bg-[#072219]">
                <div className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-300">
                  <Lightbulb className="h-4 w-4 text-emerald-500" />
                  <span>Yaratıcı COP 31 Müdahale Önerileri</span>
                </div>
                <div className="space-y-2.5">
                  {selectedPlan.creative_solutions.map((sol) => (
                    <div
                      key={sol.title}
                      className="rounded-xl border border-emerald-950/8 bg-emerald-950/[0.025] p-3 dark:border-emerald-400/12 dark:bg-emerald-950/50"
                    >
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        <Sparkles className="h-3 w-3" />
                        <span>{sol.category}</span>
                      </div>
                      <div className="mt-0.5 text-xs font-extrabold text-emerald-950 dark:text-white">
                        {sol.title}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-emerald-900/75 dark:text-emerald-100/80">
                        {sol.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sağ Panel: İnteraktif Taktik Harita */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          <div className="relative h-[620px] w-full overflow-hidden rounded-2xl border border-emerald-950/15 shadow-xl dark:border-emerald-400/20 lg:sticky lg:top-[76px] lg:h-[calc(100vh-170px)] lg:min-h-[580px]">
            <div ref={mapContainerRef} className="h-full w-full" />

            {/* Harita Lejantı */}
            <div className="pointer-events-auto absolute bottom-3 left-3 z-[750] flex flex-wrap items-center gap-3 rounded-xl border border-emerald-950/15 bg-white/92 px-3 py-2 text-[11px] font-semibold text-emerald-950 shadow-lg backdrop-blur-md dark:border-emerald-400/20 dark:bg-[#051d15]/90 dark:text-emerald-100">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-1 w-4 border-b-2 border-dashed border-emerald-400" />
                Tahliye Rotası
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-1 w-4 border-b-2 border-dashed border-sky-400" />
                Önerilen Kanalizasyon
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-1.5 w-4 rounded-full bg-amber-500" />
                Yangın Ateş Hattı
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-emerald-600 text-[9px] font-bold text-white">
                  T
                </span>
                Toplanma Alanı
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
