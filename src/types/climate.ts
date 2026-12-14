export type ThemeMode = 'light' | 'dark' | 'system';

export type ActiveTab = 'map' | 'solutions' | 'alerts' | 'compare' | 'simulator' | 'location';

export type MapLayer = 'risk' | 'heat' | 'flood' | 'green';

export type RiskColor = 'red' | 'orange' | 'green';

export interface SubScores {
  heat_risk: number;
  flood_risk: number;
  green_deficit: number;
  seismic_risk: number;
}

export interface Neighborhood {
  id: string;
  name: string;
  district: string;
  side: 'Avrupa' | 'Anadolu';
  lat: number;
  lon: number;
  population: number;
  elevation_m: number;
  green_ratio: number;
  impervious_ratio: number;
  heat_island_delta: number;
  drainage_capacity: number;
  riverbed_proximity: number;
  seismic_vulnerability: number;
  coastal_exposure: number;
  topography_note: string;
  dominant_hazard: 'flood' | 'seismic' | 'heat';
  risk_score: number;
  risk_level: 'Yüksek Risk' | 'Orta Risk' | 'Düşük Risk';
  risk_color: RiskColor;
  sub_scores: SubScores;
  polygon: [number, number][];
  data_source: 'simulation' | 'real';
}

export interface LiveWeatherResponse {
  data_source: 'real' | 'simulation';
  provider: string;
  fetched_at: string;
  observed_time?: string;
  latitude: number;
  longitude: number;
  elevation_m?: number;
  current: {
    time?: string;
    temperature_2m: number;
    relative_humidity_2m: number;
    apparent_temperature: number;
    precipitation: number;
    rain: number;
    weather_code: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    surface_pressure?: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation: number[];
    precipitation_probability: number[];
    wind_speed_10m: number[];
    relative_humidity_2m: number[];
  };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max: number[];
    wind_speed_10m_max: number[];
    uv_index_max: number[];
  };
}

export interface HistoryWeatherResponse {
  data_source: 'real' | 'simulation';
  provider: string;
  fetched_at: string;
  start_date: string | null;
  end_date: string | null;
  days: number;
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    temperature_2m_mean: number[];
    precipitation_sum: number[];
    wind_speed_10m_max: number[];
  };
}

export interface WindGridPoint {
  lat: number;
  lon: number;
  temp_c: number;
  precip_mm: number;
  wind_speed_kmh: number;
  wind_dir_deg: number;
  humidity: number;
}

export interface WindGridResponse {
  data_source: 'real' | 'simulation';
  provider: string;
  fetched_at: string;
  observed_time: string;
  rows: number;
  cols: number;
  points: WindGridPoint[];
}

export interface EarlyWarningAlert {
  id: string;
  type: 'heat' | 'rain' | 'wind';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  summary: string;
  affected_count: number;
  affected_sample: string[];
  action: string;
}

export interface AlertsResponse {
  weather_data_source: 'real' | 'simulation';
  weather_provider: string;
  observed_time?: string;
  fetched_at: string;
  thresholds_note: string;
  alerts: EarlyWarningAlert[];
}

export interface AIPlanSpec {
  label: string;
  value: string;
}

export interface AIPlanPhase {
  phase: string;
  title: string;
  detail: string;
}

export interface AIResiliencePlan {
  data_source: 'simulation';
  model_name: string;
  neighborhood_id: string;
  neighborhood_label: string;
  plan_type: 'drainage_plan' | 'urban_renewal_plan' | 'cooling_corridor_plan';
  badge: string;
  title: string;
  summary: string;
  expected_risk_drop: number;
  specs: AIPlanSpec[];
  phases: AIPlanPhase[];
  blueprint_metrics: {
    green_target_pct: number;
    drainage_target_pct: number;
    impervious_target_pct: number;
  };
}

export interface SimulationResult {
  data_source: 'simulation';
  model_name: string;
  neighborhood_id: string;
  neighborhood_label: string;
  before: {
    risk_score: number;
    risk_level: string;
    risk_color: RiskColor;
    green_ratio: number;
    impervious_ratio: number;
    heat_island_delta: number;
    sub_scores: SubScores;
  };
  after: {
    risk_score: number;
    risk_level: string;
    risk_color: RiskColor;
    green_ratio: number;
    impervious_ratio: number;
    heat_island_delta: number;
    sub_scores: SubScores;
  };
  impact: {
    risk_drop_points: number;
    cooling_celsius: number;
    runoff_reduction_pct: number;
    estimated_new_trees: number;
    co2_capture_tons_year: number;
  };
}

export interface AssemblyArea {
  id: string;
  name: string;
  lat: number;
  lon: number;
  capacity: number;
  features: string;
}

export interface FirebreakZone {
  id: string;
  title: string;
  district: string;
  width_m: number;
  length_km: number;
  risk_context: string;
  strategy: string;
  coords: [number, number][];
}

export interface CreativeSolutionItem {
  category: string;
  title: string;
  detail: string;
}

export interface TacticalNeighborhoodPlan {
  neighborhood_id: string;
  district: string;
  name: string;
  side: 'Avrupa' | 'Anadolu';
  lat: number;
  lon: number;
  risk_score: number;
  risk_level: string;
  risk_color: RiskColor;
  sub_scores: SubScores;
  evacuation: {
    assembly_id: string;
    assembly_name: string;
    assembly_capacity: number;
    assembly_features: string;
    distance_m: number;
    walk_minutes: number;
    route_coords: [number, number][];
  };
  sewer_plan: {
    collector_spec: string;
    tank_capacity_m3: number;
    iot_sensors: number;
    line_coords: [number, number][];
    retention_tank_coord: [number, number];
  } | null;
  nearest_firebreak: {
    id: string;
    title: string;
    distance_km: number;
  };
  creative_solutions: CreativeSolutionItem[];
}

export interface TacticalSolutionsResponse {
  data_source: 'simulation';
  model_name: string;
  covered_count: number;
  assembly_areas: AssemblyArea[];
  firebreak_zones: FirebreakZone[];
  plans: TacticalNeighborhoodPlan[];
}
