import type {
  AIResiliencePlan,
  AlertsResponse,
  HistoryWeatherResponse,
  LiveWeatherResponse,
  Neighborhood,
  SimulationResult,
  TacticalSolutionsResponse,
  WindGridResponse,
} from '../types/climate';

const API_BASE = '/api';

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    throw new Error(`API Hatası (${res.status}): ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function getNeighborhoods(
  liveTempC?: number,
  liveRainMm?: number,
): Promise<{ neighborhoods: Neighborhood[]; count: number }> {
  const params = new URLSearchParams();
  if (typeof liveTempC === 'number') params.set('live_temp_c', String(liveTempC));
  if (typeof liveRainMm === 'number') params.set('live_rain_mm', String(liveRainMm));
  const query = params.toString() ? `?${params.toString()}` : '';
  return fetchJson(`${API_BASE}/neighborhoods${query}`);
}

export async function getLiveWeather(lat = 41.0082, lon = 28.9784): Promise<LiveWeatherResponse> {
  return fetchJson(`${API_BASE}/weather/live?lat=${lat}&lon=${lon}`);
}

export async function getWeatherHistory(
  lat = 41.0082,
  lon = 28.9784,
  days = 30,
): Promise<HistoryWeatherResponse> {
  return fetchJson(`${API_BASE}/weather/history?lat=${lat}&lon=${lon}&days=${days}`);
}

export async function getWindGrid(): Promise<WindGridResponse> {
  return fetchJson(`${API_BASE}/wind-grid`);
}

export async function getEarlyWarnings(): Promise<AlertsResponse> {
  return fetchJson(`${API_BASE}/alerts`);
}

export async function getAIResiliencePlan(neighborhoodId: string): Promise<AIResiliencePlan> {
  return fetchJson(`${API_BASE}/neighborhoods/${encodeURIComponent(neighborhoodId)}/ai-plan`);
}

export async function runSimulation(payload: {
  neighborhood_id: string;
  tree_increase_pct: number;
  green_roof_pct: number;
  permeable_pavement_pct: number;
  drainage_upgrade_pct: number;
}): Promise<SimulationResult> {
  return fetchJson(`${API_BASE}/simulate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export async function getTacticalSolutions(): Promise<TacticalSolutionsResponse> {
  return fetchJson(`${API_BASE}/solutions/tactical`);
}

export function formatTurkishDateTime(isoString?: string): string {
  if (!isoString) return 'Bilinmiyor';
  try {
    const dt = new Date(isoString);
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(dt);
  } catch {
    return isoString;
  }
}

export function riskHexColor(color: 'red' | 'orange' | 'green'): string {
  if (color === 'red') return '#ef4444';
  if (color === 'orange') return '#f97316';
  return '#10b981';
}

export function weatherCodeToTurkish(code?: number): string {
  if (code === undefined || code === null) return 'Veri Alınıyor';
  if (code === 0) return 'Açık Gökyüzü';
  if (code <= 2) return 'Az Bulutlu';
  if (code === 3) return 'Çok Bulutlu';
  if (code <= 48) return 'Sisli / Puslu';
  if (code <= 57) return 'Çiseleyen Yağmur';
  if (code <= 67) return 'Yağmurlu';
  if (code <= 77) return 'Karlı';
  if (code <= 82) return 'Sağanak Yağışlı';
  if (code >= 95) return 'Gök Gürültülü Fırtına';
  return 'Değişken';
}

export function windDirectionLabel(deg?: number): string {
  if (deg === undefined || deg === null) return '—';
  const dirs = ['K (Yıldız)', 'KD (Poyraz)', 'D (Gündoğusu)', 'GD (Keşişleme)', 'G (Kıble)', 'GB (Lodos)', 'B (Karayel/Batı)', 'KB (Karayel)'];
  const idx = Math.round(((deg % 360) / 45)) % 8;
  return `${dirs[idx]} (${Math.round(deg)}°)`;
}
