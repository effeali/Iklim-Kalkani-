import { useCallback, useEffect, useState } from 'react';
import { AlertsView } from './components/AlertsView';
import { CompareView } from './components/CompareView';
import { IstanbulMap } from './components/IstanbulMap';
import { LocationView } from './components/LocationView';
import { Navbar } from './components/Navbar';
import { NeighborhoodDrawer } from './components/NeighborhoodDrawer';
import { SimulatorView } from './components/SimulatorView';
import { SolutionsView } from './components/SolutionsView';
import { TransparencyModal } from './components/TransparencyModal';
import {
  getEarlyWarnings,
  getLiveWeather,
  getNeighborhoods,
  getWindGrid,
} from './services/api';
import type {
  ActiveTab,
  AlertsResponse,
  LiveWeatherResponse,
  Neighborhood,
  ThemeMode,
  WindGridResponse,
} from './types/climate';

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('map');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = window.localStorage.getItem('iklim-theme');
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    return 'dark';
  });
  const [isDark, setIsDark] = useState(true);

  const [neighborhoods, setNeighborhoods] = useState<Neighborhood[]>([]);
  const [selectedNeighborhood, setSelectedNeighborhood] = useState<Neighborhood | null>(null);
  const [liveWeather, setLiveWeather] = useState<LiveWeatherResponse | null>(null);
  const [windGrid, setWindGrid] = useState<WindGridResponse | null>(null);
  const [alertsData, setAlertsData] = useState<AlertsResponse | null>(null);
  const [loadingInitial, setLoadingInitial] = useState(true);
  const [refreshingAlerts, setRefreshingAlerts] = useState(false);

  const [compareIds, setCompareIds] = useState<string[]>([
    'kucukcekmece-halkali',
    'bagcilar-gunesli',
    'sariyer-zekeriyakoy',
  ]);
  const [simulatorTargetId, setSimulatorTargetId] = useState<string>('kucukcekmece-halkali');

  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lon: number;
    label?: string;
  } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [transparencyOpen, setTransparencyOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  // Tema yönetimi (Açık / Koyu / Sistem)
  useEffect(() => {
    window.localStorage.setItem('iklim-theme', theme);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const darkActive = theme === 'dark' || (theme === 'system' && mq.matches);
      setIsDark(darkActive);
      document.documentElement.classList.toggle('dark', darkActive);
    };

    applyTheme();
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [theme]);

  // Başlangıç verilerini yükle
  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const live = await getLiveWeather(41.0082, 28.9784);
        if (cancelled) return;
        setLiveWeather(live);

        const [nRes, gRes, aRes] = await Promise.all([
          getNeighborhoods(live.current.temperature_2m, live.current.precipitation),
          getWindGrid(),
          getEarlyWarnings(),
        ]);

        if (cancelled) return;
        setNeighborhoods(nRes.neighborhoods);
        setWindGrid(gRes);
        setAlertsData(aRes);
      } catch {
        // Live başarısız olsa bile mahalleleri yüklemeyi dene
        try {
          const nRes = await getNeighborhoods();
          if (!cancelled) setNeighborhoods(nRes.neighborhoods);
        } catch {
          // Backend henüz ayakta değilse
        }
      } finally {
        if (!cancelled) setLoadingInitial(false);
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshAlerts = async () => {
    setRefreshingAlerts(true);
    try {
      const res = await getEarlyWarnings();
      setAlertsData(res);
      showToast('Erken uyarı verileri güncellendi.');
    } finally {
      setRefreshingAlerts(false);
    }
  };

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGeoError('Tarayıcınız konum servisini desteklemiyor. Semt seçerek devam edebilirsiniz.');
      setActiveTab('location');
      return;
    }

    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          label: 'Anlık GPS Konumunuz',
        });
        setLocating(false);
        setActiveTab('location');
        showToast('Konumunuz alındı ve anlık iklim verisi getirildi.');
      },
      () => {
        setLocating(false);
        setGeoError(
          'Konum izni alınamadı veya zaman aşımına uğradı. Aşağıdan herhangi bir İstanbul semtini seçebilirsiniz.',
        );
        setActiveTab('location');
      },
      { enableHighAccuracy: false, timeout: 8000 },
    );
  };

  const handleOpenSimulatorFor = (id: string) => {
    setSimulatorTargetId(id);
    setSelectedNeighborhood(null);
    setActiveTab('simulator');
  };

  const handleAddToCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) {
        showToast('Bu mahalle zaten karşılaştırma listesinde.');
        return prev;
      }
      const next = prev.length >= 3 ? [...prev.slice(0, 2), id] : [...prev, id];
      showToast('Mahalle karşılaştırma ekranına eklendi.');
      return next;
    });
    setActiveTab('compare');
    setSelectedNeighborhood(null);
  };

  const handleSelectNeighborhoodOnMap = (n: Neighborhood) => {
    setSelectedNeighborhood(n);
    setActiveTab('map');
  };

  const alertBadgeCount =
    alertsData?.alerts.filter((a) => a.severity === 'critical' || a.severity === 'warning').length ?? 0;

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        theme={theme}
        onThemeChange={setTheme}
        alertCount={alertBadgeCount}
        onLocateMe={handleLocateMe}
        locating={locating}
        onOpenTransparency={() => setTransparencyOpen(true)}
      />

      <main className="relative flex-1">
        {loadingInitial && neighborhoods.length === 0 ? (
          <div className="flex h-[70vh] flex-col items-center justify-center gap-3 p-6 text-center">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-500/25 border-t-emerald-500" />
            <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
              İklim Kalkanı Verileri ve İstanbul Atmosfer Haritası Yükleniyor...
            </p>
          </div>
        ) : (
          <>
            {activeTab === 'map' && (
              <>
                <IstanbulMap
                  neighborhoods={neighborhoods}
                  selectedNeighborhood={selectedNeighborhood}
                  onSelectNeighborhood={setSelectedNeighborhood}
                  windGrid={windGrid}
                  liveWeather={liveWeather}
                  userLocation={userLocation}
                  isDark={isDark}
                />
                <NeighborhoodDrawer
                  neighborhood={selectedNeighborhood}
                  onClose={() => setSelectedNeighborhood(null)}
                  onOpenSimulator={handleOpenSimulatorFor}
                  onAddToCompare={handleAddToCompare}
                />
              </>
            )}

            {activeTab === 'alerts' && (
              <AlertsView
                alertsData={alertsData}
                neighborhoods={neighborhoods}
                onRefresh={refreshAlerts}
                refreshing={refreshingAlerts}
                onSelectNeighborhoodOnMap={handleSelectNeighborhoodOnMap}
              />
            )}

            {activeTab === 'solutions' && (
              <SolutionsView
                neighborhoods={neighborhoods}
                userLocation={userLocation}
                onRequestGeolocation={handleLocateMe}
                isDark={isDark}
              />
            )}

            {activeTab === 'compare' && (
              <CompareView
                neighborhoods={neighborhoods}
                selectedIds={compareIds}
                onChangeSelectedIds={setCompareIds}
                onSelectOnMap={handleSelectNeighborhoodOnMap}
              />
            )}

            {activeTab === 'simulator' && (
              <SimulatorView
                neighborhoods={neighborhoods}
                initialNeighborhoodId={simulatorTargetId}
              />
            )}

            {activeTab === 'location' && (
              <LocationView
                neighborhoods={neighborhoods}
                userLocation={userLocation}
                onRequestGeolocation={handleLocateMe}
                onSelectManualLocation={(loc) => {
                  setUserLocation(loc);
                  setGeoError(null);
                  showToast(`${loc.label} konumu seçildi.`);
                }}
                locating={locating}
                geoError={geoError}
                onSelectNeighborhoodOnMap={handleSelectNeighborhoodOnMap}
              />
            )}
          </>
        )}
      </main>

      {/* Bildirim Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[1100] rounded-xl border border-emerald-400/35 bg-[#062319] px-4 py-2.5 text-xs font-bold text-emerald-100 shadow-2xl">
          {toast}
        </div>
      )}

      <TransparencyModal
        open={transparencyOpen}
        onClose={() => setTransparencyOpen(false)}
      />
    </div>
  );
}

export default App;
