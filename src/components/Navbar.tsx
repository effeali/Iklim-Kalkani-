import {
  AlertTriangle,
  Compass,
  GitCompare,
  Info,
  Map as MapIcon,
  Monitor,
  Moon,
  Navigation,
  Route,
  Shield,
  Sliders,
  Sun,
} from 'lucide-react';
import type { ActiveTab, ThemeMode } from '../types/climate';

interface NavbarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  theme: ThemeMode;
  onThemeChange: (mode: ThemeMode) => void;
  alertCount: number;
  onLocateMe: () => void;
  locating: boolean;
  onOpenTransparency: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string; icon: typeof MapIcon }[] = [
  { id: 'map', label: 'İstanbul Haritası', icon: MapIcon },
  { id: 'solutions', label: 'Müdahale & Rotalar', icon: Route },
  { id: 'alerts', label: 'Erken Uyarılar', icon: AlertTriangle },
  { id: 'compare', label: 'Karşılaştır', icon: GitCompare },
  { id: 'simulator', label: 'İklim Simülatörü', icon: Sliders },
  { id: 'location', label: 'Konum Analizi', icon: Compass },
];

export function Navbar({
  activeTab,
  onTabChange,
  theme,
  onThemeChange,
  alertCount,
  onLocateMe,
  locating,
  onOpenTransparency,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-emerald-950/10 bg-white/90 backdrop-blur-md dark:border-emerald-400/15 dark:bg-[#051d15]/92">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
        {/* Logo */}
        <button
          type="button"
          onClick={() => onTabChange('map')}
          className="flex items-center gap-2.5 text-left focus:outline-none group"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-800 text-white shadow-md shadow-emerald-950/20 ring-1 ring-emerald-400/40 transition group-hover:scale-105">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-extrabold tracking-tight text-emerald-950 dark:text-white sm:text-base">
                İKLİM KALKANI
              </span>
              <span className="hidden rounded-md bg-emerald-500/15 px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 sm:inline-block">
                COP 31
              </span>
            </div>
            <p className="hidden text-[11px] text-emerald-900/65 dark:text-emerald-200/65 md:block">
              İstanbul Mahalle İklim Riski & Dirençlilik Platformu
            </p>
          </div>
        </button>

        {/* Masaüstü Sekmeler */}
        <nav className="hidden items-center gap-1 rounded-xl border border-emerald-950/10 bg-emerald-950/[0.03] p-1 dark:border-emerald-400/15 dark:bg-emerald-950/50 lg:flex">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                  active
                    ? 'bg-emerald-700 text-white shadow-sm dark:bg-emerald-500 dark:text-emerald-950'
                    : 'text-emerald-950/75 hover:bg-emerald-500/10 hover:text-emerald-950 dark:text-emerald-100/75 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.id === 'alerts' && alertCount > 0 && (
                  <span
                    className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      active
                        ? 'bg-white/25 text-white dark:bg-emerald-950/25 dark:text-emerald-950'
                        : 'bg-red-500 text-white'
                    }`}
                  >
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sağ Kontroller */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onLocateMe}
            disabled={locating}
            title="Konumumu bul ve mahalle verisini getir"
            className="flex items-center gap-1.5 rounded-lg border border-emerald-600/30 bg-emerald-600/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-600/20 disabled:opacity-60 dark:border-emerald-400/30 dark:bg-emerald-400/10 dark:text-emerald-200 dark:hover:bg-emerald-400/20"
          >
            <Navigation className={`h-3.5 w-3.5 ${locating ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">{locating ? 'Konum...' : 'Konumum'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenTransparency}
            title="Veri Kaynakları ve Şeffaflık"
            className="flex items-center gap-1 rounded-lg border border-emerald-950/15 px-2.5 py-1.5 text-xs font-medium text-emerald-900/80 transition hover:bg-emerald-500/10 dark:border-emerald-400/20 dark:text-emerald-100/80"
          >
            <Info className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="hidden xl:inline">Veri Şeffaflığı</span>
          </button>

          {/* Tema Seçici: Açık / Koyu / Sistem */}
          <div
            className="flex items-center rounded-lg border border-emerald-950/12 bg-emerald-950/[0.04] p-0.5 dark:border-emerald-400/20 dark:bg-emerald-950/60"
            role="group"
            aria-label="Tema seçimi"
          >
            {(
              [
                { mode: 'light', icon: Sun, title: 'Açık Tema' },
                { mode: 'dark', icon: Moon, title: 'Koyu Orman Yeşili Tema' },
                { mode: 'system', icon: Monitor, title: 'Sistem Teması' },
              ] as const
            ).map(({ mode, icon: Icon, title }) => {
              const selected = theme === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  title={title}
                  onClick={() => onThemeChange(mode)}
                  className={`rounded-md p-1.5 transition ${
                    selected
                      ? 'bg-emerald-700 text-white shadow-xs dark:bg-emerald-500 dark:text-emerald-950'
                      : 'text-emerald-900/65 hover:text-emerald-950 dark:text-emerald-200/65 dark:hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Mobil Yatay Kaydırmalı Sekme Çubuğu */}
      <div className="flex items-center gap-1 overflow-x-auto border-t border-emerald-950/10 px-3 py-1.5 dark:border-emerald-400/10 lg:hidden">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? 'bg-emerald-700 text-white dark:bg-emerald-500 dark:text-emerald-950'
                  : 'text-emerald-900/75 dark:text-emerald-100/75'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              {item.id === 'alerts' && alertCount > 0 && (
                <span className="rounded-full bg-red-500 px-1.5 text-[10px] text-white">
                  {alertCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}
