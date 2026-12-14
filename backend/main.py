"""İklim Kalkanı — FastAPI Backend.

İstanbul mahalleleri için iklim risk analizi, gerçek Open-Meteo meteoroloji
entegrasyonu, Ventusky tarzı rüzgar/termal ızgara verisi, erken uyarı motoru,
iklim simülatörü ve yapay zekâ destekli mühendislik planları sunar.
"""

from __future__ import annotations

import math
import time
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from data import compute_risk_breakdown, get_neighborhoods

app = FastAPI(
    title="İklim Kalkanı API",
    description="İstanbul mahalleleri iklim riski, canlı meteoroloji ve kentsel dirençlilik API'si",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Basit bellek önbelleği (key -> (expires_at_monotonic, payload))
_CACHE: dict[str, tuple[float, Any]] = {}
CACHE_TTL_SECONDS = 600


def _cache_get(key: str) -> Any | None:
    entry = _CACHE.get(key)
    if not entry:
        return None
    expires_at, payload = entry
    if time.monotonic() > expires_at:
        _CACHE.pop(key, None)
        return None
    return payload


def _cache_set(key: str, payload: Any, ttl: int = CACHE_TTL_SECONDS) -> None:
    _CACHE[key] = (time.monotonic() + ttl, payload)


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class SimulationRequest(BaseModel):
    neighborhood_id: str
    tree_increase_pct: float = Field(default=15.0, ge=0.0, le=50.0)
    green_roof_pct: float = Field(default=20.0, ge=0.0, le=80.0)
    permeable_pavement_pct: float = Field(default=25.0, ge=0.0, le=80.0)
    drainage_upgrade_pct: float = Field(default=20.0, ge=0.0, le=60.0)


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "İklim Kalkanı API",
        "timestamp": _now_iso(),
    }


@app.get("/api/neighborhoods")
def list_neighborhoods(
    live_temp_c: float | None = Query(default=None),
    live_rain_mm: float | None = Query(default=None),
) -> dict[str, Any]:
    items = get_neighborhoods(live_temp_c=live_temp_c, live_rain_mm=live_rain_mm)
    return {
        "count": len(items),
        "neighborhoods": items,
        "methodology": {
            "weights": {
                "heat_risk": 0.30,
                "flood_risk": 0.35,
                "green_deficit": 0.20,
                "seismic_risk": 0.15,
            },
            "thresholds": {
                "green": "0 - 34.9 (Düşük Risk)",
                "orange": "35.0 - 66.9 (Orta Risk)",
                "red": "67.0 - 100 (Yüksek Risk)",
            },
            "data_source": "simulation",
            "note": "Mahalle altyapı, yeşil alan ve kırılganlık göstergeleri İklim Kalkanı Risk Motoru v1.0 simülasyon modelidir; canlı hava verileri Open-Meteo üzerinden eklenir.",
        },
    }


@app.get("/api/weather/live")
async def get_live_weather(
    lat: float = Query(default=41.0082, ge=35.0, le=43.0),
    lon: float = Query(default=28.9784, ge=25.0, le=45.0),
) -> dict[str, Any]:
    cache_key = f"live:{round(lat, 3)}:{round(lon, 3)}"
    cached = _cache_get(cache_key)
    if cached:
        return cached

    url = "https://api.open-meteo.com/v1/forecast"
    params = {
        "latitude": lat,
        "longitude": lon,
        "current": "temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m,surface_pressure",
        "hourly": "temperature_2m,precipitation,precipitation_probability,wind_speed_10m,relative_humidity_2m",
        "daily": "temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max",
        "timezone": "Europe/Istanbul",
        "past_days": 2,
        "forecast_days": 7,
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            raw = resp.json()

        payload = {
            "data_source": "real",
            "provider": "Open-Meteo (ECMWF / ICON)",
            "fetched_at": _now_iso(),
            "observed_time": raw.get("current", {}).get("time"),
            "latitude": raw.get("latitude", lat),
            "longitude": raw.get("longitude", lon),
            "elevation_m": raw.get("elevation"),
            "current": raw.get("current", {}),
            "hourly": raw.get("hourly", {}),
            "daily": raw.get("daily", {}),
        }
        _cache_set(cache_key, payload)
        return payload
    except Exception as exc:
        # Gerçek API erişilemediğinde açıkça simülasyon uyarısı ile fallback döndür
        fallback = _build_simulated_weather(lat, lon, reason=str(exc))
        return fallback


@app.get("/api/weather/history")
async def get_weather_history(
    lat: float = Query(default=41.0082, ge=35.0, le=43.0),
    lon: float = Query(default=28.9784, ge=25.0, le=45.0),
    days: int = Query(default=30, ge=7, le=365),
) -> dict[str, Any]:
    cache_key = f"history:{round(lat, 3)}:{round(lon, 3)}:{days}"
    cached = _cache_get(cache_key)
    if cached:
        return cached

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            if days <= 90:
                resp = await client.get(
                    "https://api.open-meteo.com/v1/forecast",
                    params={
                        "latitude": lat,
                        "longitude": lon,
                        "daily": "temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,wind_speed_10m_max",
                        "timezone": "Europe/Istanbul",
                        "past_days": days,
                        "forecast_days": 1,
                    },
                )
                resp.raise_for_status()
                raw = resp.json()
                daily = raw.get("daily", {})
                dates = daily.get("time", [])
                payload = {
                    "data_source": "real",
                    "provider": "Open-Meteo Historical Forecast",
                    "fetched_at": _now_iso(),
                    "start_date": dates[0] if dates else None,
                    "end_date": dates[-1] if dates else None,
                    "days": days,
                    "daily": daily,
                }
                _cache_set(cache_key, payload, ttl=1800)
                return payload

            # 90 günden uzun süreler için önce Open-Meteo sunucusunun güncel tarihini al
            probe = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={"latitude": lat, "longitude": lon, "current": "temperature_2m", "timezone": "Europe/Istanbul"},
            )
            probe.raise_for_status()
            cur_time_str = probe.json().get("current", {}).get("time", "")[:10]
            ref_date = datetime.strptime(cur_time_str, "%Y-%m-%d").date() if cur_time_str else datetime.now(timezone.utc).date()
            end_date = ref_date - timedelta(days=5)
            start_date = end_date - timedelta(days=days)

            arch = await client.get(
                "https://archive-api.open-meteo.com/v1/archive",
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "start_date": start_date.isoformat(),
                    "end_date": end_date.isoformat(),
                    "daily": "temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum,wind_speed_10m_max",
                    "timezone": "Europe/Istanbul",
                },
            )
            arch.raise_for_status()
            raw_arch = arch.json()
            payload = {
                "data_source": "real",
                "provider": "Open-Meteo ERA5 Reanalysis Archive",
                "fetched_at": _now_iso(),
                "start_date": start_date.isoformat(),
                "end_date": end_date.isoformat(),
                "days": days,
                "daily": raw_arch.get("daily", {}),
            }
            _cache_set(cache_key, payload, ttl=3600)
            return payload
    except Exception as exc:
        return _build_simulated_history(days=days, reason=str(exc))


@app.get("/api/wind-grid")
async def get_istanbul_wind_grid() -> dict[str, Any]:
    """Ventusky tarzı harita katmanı için İstanbul üzeri 6x7 atmosferik ızgara."""
    cache_key = "istanbul_wind_grid"
    cached = _cache_get(cache_key)
    if cached:
        return cached

    lats = [40.82, 40.90, 40.98, 41.06, 41.14, 41.22]
    lons = [28.58, 28.72, 28.86, 29.00, 29.14, 29.28, 29.42]

    grid_lats: list[float] = []
    grid_lons: list[float] = []
    for la in lats:
        for lo in lons:
            grid_lats.append(la)
            grid_lons.append(lo)

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": ",".join(str(x) for x in grid_lats),
                    "longitude": ",".join(str(x) for x in grid_lons),
                    "current": "temperature_2m,precipitation,wind_speed_10m,wind_direction_10m,relative_humidity_2m",
                    "timezone": "Europe/Istanbul",
                },
            )
            resp.raise_for_status()
            raw_list = resp.json()
            if isinstance(raw_list, dict):
                raw_list = [raw_list]

        points: list[dict[str, Any]] = []
        observed_time = None
        for idx, item in enumerate(raw_list):
            cur = item.get("current", {})
            if not observed_time:
                observed_time = cur.get("time")
            points.append(
                {
                    "lat": grid_lats[idx],
                    "lon": grid_lons[idx],
                    "temp_c": cur.get("temperature_2m", 15.0),
                    "precip_mm": cur.get("precipitation", 0.0),
                    "wind_speed_kmh": cur.get("wind_speed_10m", 12.0),
                    "wind_dir_deg": cur.get("wind_direction_10m", 45.0),
                    "humidity": cur.get("relative_humidity_2m", 65.0),
                }
            )

        payload = {
            "data_source": "real",
            "provider": "Open-Meteo Çoklu Koordinat Atmosfer Izgarası",
            "fetched_at": _now_iso(),
            "observed_time": observed_time,
            "rows": len(lats),
            "cols": len(lons),
            "points": points,
        }
        _cache_set(cache_key, payload, ttl=600)
        return payload
    except Exception as exc:
        return _build_simulated_wind_grid(lats, lons, reason=str(exc))


@app.get("/api/alerts")
async def get_early_warnings() -> dict[str, Any]:
    """Canlı hava verisi ve mahalle eşiklerine göre erken uyarılar üretir."""
    live = await get_live_weather(41.0082, 28.9784)
    daily = live.get("daily", {})
    temps_max = daily.get("temperature_2m_max", []) or []
    precip_sums = daily.get("precipitation_sum", []) or []
    winds_max = daily.get("wind_speed_10m_max", []) or []

    peak_temp = max(temps_max) if temps_max else 0.0
    peak_rain = max(precip_sums) if precip_sums else 0.0
    peak_wind = max(winds_max) if winds_max else 0.0

    neighborhoods = get_neighborhoods(
        live_temp_c=live.get("current", {}).get("temperature_2m"),
        live_rain_mm=live.get("current", {}).get("precipitation"),
    )

    high_flood_areas = [n for n in neighborhoods if n["sub_scores"]["flood_risk"] >= 68]
    high_heat_areas = [n for n in neighborhoods if n["sub_scores"]["heat_risk"] >= 70]

    alerts: list[dict[str, Any]] = []

    if peak_temp >= 32.0:
        alerts.append(
            {
                "id": "heat-critical",
                "type": "heat",
                "severity": "critical",
                "title": "Kritik Sıcaklık Dalgası Uyarısı",
                "summary": f"Önümüzdeki günlerde İstanbul'da maksimum sıcaklık {peak_temp:.1f}°C seviyesine ulaşıyor. Kentsel ısı adası etkisiyle yoğun betonlu mahallelerde hissedilen sıcaklık 3-4°C daha yüksek olabilir.",
                "affected_count": len(high_heat_areas),
                "affected_sample": [f"{n['district']} / {n['name']}" for n in high_heat_areas[:4]],
                "action": "11:00-16:00 saatleri arasında açık alan çalışmasını sınırlandırın; serinleme merkezlerini devreye alın.",
            }
        )
    else:
        alerts.append(
            {
                "id": "heat-watch",
                "type": "heat",
                "severity": "info" if peak_temp < 26 else "warning",
                "title": "Kentsel Isı Adası İzleme Durumu",
                "summary": f"7 günlük tahminde en yüksek sıcaklık {peak_temp:.1f}°C bekleniyor. Yoğun asfalt dokusuna sahip {len(high_heat_areas)} mahallede kronik ısı adası farkı (+3.5°C üzeri) takip ediliyor.",
                "affected_count": len(high_heat_areas),
                "affected_sample": [f"{n['district']} / {n['name']}" for n in high_heat_areas[:4]],
                "action": "Yaz dönemine hazırlık olarak yüksek riskli akslarda gölgelendirme ve açık renk çatı dönüşümü önerilir.",
            }
        )

    if peak_rain >= 20.0:
        alerts.append(
            {
                "id": "rain-critical",
                "type": "rain",
                "severity": "critical",
                "title": "Ani Taşkın ve Aşırı Yağış Alarmı",
                "summary": f"Günlük toplam yağış tahmini {peak_rain:.1f} mm/gün seviyesinde. Dere yatağı ve alçak kotlu {len(high_flood_areas)} mahallede yüzey akışı taşkın eşiği aşılabilir.",
                "affected_count": len(high_flood_areas),
                "affected_sample": [f"{n['district']} / {n['name']}" for n in high_flood_areas[:4]],
                "action": "Yağmur suyu ızgaralarını temizleyin; alt geçit ve dere kenarı araç parklarını tahliye edin.",
            }
        )
    else:
        alerts.append(
            {
                "id": "rain-watch",
                "type": "rain",
                "severity": "warning" if peak_rain >= 8.0 else "info",
                "title": "Yağış ve Yüzey Akışı Takibi",
                "summary": f"Önümüzdeki 7 günde beklenen en yüksek günlük yağış {peak_rain:.1f} mm. Geçirimsiz yüzeyi %80 üzeri olan {len(high_flood_areas)} mahallede ani sağanak hassasiyeti sürüyor.",
                "affected_count": len(high_flood_areas),
                "affected_sample": [f"{n['district']} / {n['name']}" for n in high_flood_areas[:4]],
                "action": "Dere yataklarındaki menfezlerin periyodik kontrolünü sürdürün.",
            }
        )

    if peak_wind >= 45.0:
        alerts.append(
            {
                "id": "wind-warning",
                "type": "wind",
                "severity": "warning",
                "title": "Kuvvetli Rüzgar ve Kıyı Kabarması Riski",
                "summary": f"Rüzgar hızının {peak_wind:.1f} km/sa seviyesine çıkması bekleniyor. Boğaz ve Marmara kıyı mahallelerinde dalga kabarması görülebilir.",
                "affected_count": 6,
                "affected_sample": ["Üsküdar / Mimar Sinan", "Beşiktaş / Ortaköy", "Kartal / Kordonboyu"],
                "action": "Kıyı şeridindeki drenaj geri tepme kapaklarını kontrol edin.",
            }
        )

    return {
        "weather_data_source": live.get("data_source"),
        "weather_provider": live.get("provider"),
        "observed_time": live.get("observed_time"),
        "fetched_at": live.get("fetched_at"),
        "thresholds_note": "Meteorolojik eşikler gerçek/canlı tahmine, etkilenen mahalle listesi ise İklim Kalkanı Risk Motoru altyapı modeline dayanır.",
        "alerts": alerts,
    }


@app.post("/api/simulate")
def simulate_interventions(req: SimulationRequest) -> dict[str, Any]:
    """Ağaçlandırma ve sünger şehir yatırımlarının mahalle riskine etkisini simüle eder."""
    neighborhoods = get_neighborhoods()
    target = next((n for n in neighborhoods if n["id"] == req.neighborhood_id), None)
    if not target:
        raise HTTPException(status_code=404, detail="Mahalle bulunamadı")

    base = dict(target)
    # Müdahalelerin fiziksel/mikroklima katsayıları (COP 31 eğitim & planlama simülasyonu)
    new_green = min(75.0, float(base["green_ratio"]) + req.tree_increase_pct * 0.75 + req.green_roof_pct * 0.18)
    impervious_reduction = req.permeable_pavement_pct * 0.45 + req.green_roof_pct * 0.22 + req.tree_increase_pct * 0.15
    new_impervious = max(15.0, float(base["impervious_ratio"]) - impervious_reduction)
    temp_cooling = round(
        min(4.2, req.tree_increase_pct * 0.048 + req.green_roof_pct * 0.018 + req.permeable_pavement_pct * 0.012),
        2,
    )
    new_heat_delta = max(0.2, float(base["heat_island_delta"]) - temp_cooling)
    new_drainage = min(98.0, float(base["drainage_capacity"]) + req.drainage_upgrade_pct * 0.85 + req.permeable_pavement_pct * 0.28)

    sim_input = {
        **base,
        "green_ratio": new_green,
        "impervious_ratio": new_impervious,
        "heat_island_delta": new_heat_delta,
        "drainage_capacity": new_drainage,
    }
    after = compute_risk_breakdown(sim_input)

    runoff_reduction_pct = round(
        min(78.0, req.permeable_pavement_pct * 0.55 + req.drainage_upgrade_pct * 0.62 + req.tree_increase_pct * 0.25 + req.green_roof_pct * 0.20),
        1,
    )
    # Yaklaşık yıllık CO2 tutulumu (mahalle nüfus/alan ölçeğine göre tahmini ton/yıl)
    estimated_trees = int((base["population"] / 12) * (req.tree_increase_pct / 10.0))
    co2_tons_per_year = round(estimated_trees * 0.022, 1)

    return {
        "data_source": "simulation",
        "model_name": "İklim Kalkanı Müdahale Simülatörü v1.0",
        "neighborhood_id": target["id"],
        "neighborhood_label": f"{target['district']} / {target['name']}",
        "before": {
            "risk_score": target["risk_score"],
            "risk_level": target["risk_level"],
            "risk_color": target["risk_color"],
            "green_ratio": target["green_ratio"],
            "impervious_ratio": target["impervious_ratio"],
            "heat_island_delta": target["heat_island_delta"],
            "sub_scores": target["sub_scores"],
        },
        "after": {
            "risk_score": after["risk_score"],
            "risk_level": after["risk_level"],
            "risk_color": after["risk_color"],
            "green_ratio": round(new_green, 1),
            "impervious_ratio": round(new_impervious, 1),
            "heat_island_delta": round(new_heat_delta, 2),
            "sub_scores": after["sub_scores"],
        },
        "impact": {
            "risk_drop_points": round(target["risk_score"] - after["risk_score"], 1),
            "cooling_celsius": temp_cooling,
            "runoff_reduction_pct": runoff_reduction_pct,
            "estimated_new_trees": estimated_trees,
            "co2_capture_tons_year": co2_tons_per_year,
        },
    }


@app.get("/api/neighborhoods/{neighborhood_id}/ai-plan")
def get_ai_resilience_plan(neighborhood_id: str) -> dict[str, Any]:
    """Mahallenin baskın riskine göre yapay zekâ destekli mühendislik planı üretir."""
    neighborhoods = get_neighborhoods()
    n = next((item for item in neighborhoods if item["id"] == neighborhood_id), None)
    if not n:
        raise HTTPException(status_code=404, detail="Mahalle bulunamadı")

    sub = n["sub_scores"]
    # Baskın riske göre en kritik mühendislik planını seç
    if sub["flood_risk"] >= sub["seismic_risk"] and sub["flood_risk"] >= sub["heat_risk"]:
        plan_type = "drainage_plan"
        plan_title = "Akıllı Yağmur Suyu & Sünger Şehir Kanalizasyon Planı"
        badge = "Sel & Taşkın Mühendisliği"
        summary = (
            f"{n['district']} / {n['name']} mahallesinde sel riski {sub['flood_risk']}/100 ve drenaj kapasitesi "
            f"%{n['drainage_capacity']} düzeyindedir. Ayrık sistem yağmur suyu kolektörü, yeraltı modüler tutma "
            f"tankı ve biyolojik hendek (bioswale) ağı önerilmektedir."
        )
        specs = [
            {"label": "Ana Kolektör Çapı", "value": "DN 1200 mm HDPE Çift Cidarlı"},
            {"label": "Yeraltı Tutma Tankı", "value": f"{int(4500 + (100 - n['drainage_capacity']) * 90):,} m³ Modüler Havuz"},
            {"label": "Biyolojik Hendek Uzunluğu", "value": f"{round(1.8 + n['riverbed_proximity'] / 40, 1)} km Yağmur Bahçesi"},
            {"label": "Geçirgen Kaldırım Dönüşümü", "value": f"%{min(45, int(n['impervious_ratio'] * 0.45))} Yüzey Yenileme"},
        ]
        phases = [
            {"phase": "Faz 1 (0-6 Ay)", "title": "Kritik Mazgal & Akıllı Debi Sensörleri", "detail": "Tıkanma algılayan IoT ızgara sensörleri ve yüksek riskli kavşaklarda acil bypass hattı."},
            {"phase": "Faz 2 (6-18 Ay)", "title": "Ayrık Kanalizasyon & Tutma Tankı", "detail": "Atık su ile yağmur suyunun ayrılması; park/okul avluları altına modüler sarnıç kurulumu."},
            {"phase": "Faz 3 (18-30 Ay)", "title": "Sünger Cadde & Dere Koridoru Rehabilitasyonu", "detail": "Geçirgen asfalt, yağmur bahçeleri ve taşkın emici kıyı şeridi."},
        ]
        expected_drop = round(min(28.0, sub["flood_risk"] * 0.34), 1)
    elif sub["seismic_risk"] >= sub["heat_risk"]:
        plan_type = "urban_renewal_plan"
        plan_title = "İklim Dirençli Kentsel Dönüşüm & Güvenli Koridor Planı"
        badge = "Deprem & İklim Kentsel Dönüşüm"
        summary = (
            f"{n['district']} / {n['name']} mahallesinde sismik/yapı kırılganlığı {sub['seismic_risk']}/100 "
            f"düzeyindedir. Ada bazlı dönüşüm ile yol genişletme, geçirimli acil toplanma meydanları ve "
            f"güneş enerjili mikro şebekeli afet barınma noktaları önerilmektedir."
        )
        specs = [
            {"label": "Öncelikli Dönüşüm Stoğu", "value": f"%{int(n['seismic_vulnerability'] * 0.65)} Yapı Stoku Güçlendirme/Yenileme"},
            {"label": "Acil Tahliye Koridoru", "value": "Min. 18 m Genişlikte Ağaçlı Bulvar"},
            {"label": "Afet Toplanma & Sünger Park", "value": f"{int(n['population'] * 1.8):,} m² Geçirgen Yeşil Meydan"},
            {"label": "Enerji Bağımsızlığı", "value": "72 Saatlik Güneş + Batarya Mikro Şebeke"},
        ]
        phases = [
            {"phase": "Faz 1 (0-6 Ay)", "title": "Hızlı Tarama & Tahliye Aksı İşaretleme", "detail": "Riskli binaların sismik performans taraması ve acil ulaşım sokaklarının açılması."},
            {"phase": "Faz 2 (6-24 Ay)", "title": "Ada Bazlı İklim-Pozitif Dönüşüm", "detail": "Bitişik nizam yerine %35 yeşil avlu bırakan, sismik izolatörlü/perdeli yeni yapı adaları."},
            {"phase": "Faz 3 (24-36 Ay)", "title": "Mikro Şebeke & Yağmur Suyu Hasadı", "detail": "Her yeni blokta gri su geri kazanımı, çatı güneş paneli ve acil durum su deposu."},
        ]
        expected_drop = round(min(26.0, sub["seismic_risk"] * 0.30), 1)
    else:
        plan_type = "cooling_corridor_plan"
        plan_title = "Kentsel Isı Adası Azaltma & Yeşil Koridor Planı"
        badge = "Mikroklima & Soğutma Mühendisliği"
        summary = (
            f"{n['district']} / {n['name']} mahallesinde ısı adası farkı +{n['heat_island_delta']}°C ve "
            f"yeşil alan oranı sadece %{n['green_ratio']} seviyesindedir. Gölge kanopisi, yüksek albedolu "
            f"serin çatı/yol kaplamaları ve hakim rüzgar koridorları planlanmıştır."
        )
        specs = [
            {"label": "Hedeflenen Yüzey Soğuması", "value": f"-{round(min(3.4, n['heat_island_delta'] * 0.68), 1)}°C Mikroklima Düşüşü"},
            {"label": "Gölge Ağaç Koridoru", "value": f"{int(n['population'] / 18):,} Yerel İklim Dirençli Ağaç"},
            {"label": "Serin Çatı Uygulaması", "value": f"%{min(60, int(n['impervious_ratio'] * 0.55))} Yüksek Albedo Çatı"},
            {"label": "Dikey Bahçe & Cephe", "value": "Okul, Kamu ve Ticari Cephelerde Yeşil Duvar"},
        ]
        phases = [
            {"phase": "Faz 1 (0-4 Ay)", "title": "Yüksek Albedo Yol & Çatı Kaplaması", "detail": "Güneş ışınımını yansıtan serin çatı boyaları ve kamu binalarında gölgelik kurulumu."},
            {"phase": "Faz 2 (4-14 Ay)", "title": "Sürekli Ağaç Kanopisi & Cep Parklar", "detail": "Otopark ve boş parsellerin mikro-orman (Miyawaki) ceplerine dönüştürülmesi."},
            {"phase": "Faz 3 (14-24 Ay)", "title": "Rüzgar Koridoru & Su Buharlaşma Noktaları", "detail": "Kuzeydoğu Poyraz rüzgarını mahalle içine taşıyan açık aks düzenlemeleri."},
        ]
        expected_drop = round(min(24.0, sub["heat_risk"] * 0.28), 1)

    return {
        "data_source": "simulation",
        "model_name": "İklim Kalkanı Yapay Zekâ Çözüm Mimarı (Mühendislik Simülasyonu)",
        "neighborhood_id": n["id"],
        "neighborhood_label": f"{n['district']} / {n['name']}",
        "plan_type": plan_type,
        "badge": badge,
        "title": plan_title,
        "summary": summary,
        "expected_risk_drop": expected_drop,
        "specs": specs,
        "phases": phases,
        "blueprint_metrics": {
            "green_target_pct": min(45.0, round(n["green_ratio"] + 16.0, 1)),
            "drainage_target_pct": min(92, int(n["drainage_capacity"] + 32)),
            "impervious_target_pct": max(35.0, round(n["impervious_ratio"] - 24.0, 1)),
        },
    }


def _haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return r * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


ASSEMBLY_AREAS: list[dict[str, Any]] = [
    {"id": "yenikapi", "name": "Yenikapı Şehir & Toplanma Alanı", "lat": 41.0028, "lon": 28.9532, "capacity": 120000, "features": "Solar Mikro Şebeke • İçme Suyu Deposu • Heliped"},
    {"id": "cirpici", "name": "Çırpıcı Şehir Parkı Toplanma Merkezi", "lat": 40.9968, "lon": 28.8912, "capacity": 48000, "features": "Sünger Park Zemini • Acil Tıp Çadır Alanı"},
    {"id": "kucukcekmece-sahil", "name": "Küçükçekmece Gölü Açık Rekreasyon Alanı", "lat": 41.0032, "lon": 28.7745, "capacity": 55000, "features": "Geniş Tahliye Aksı • Mobil Baz İstasyonu"},
    {"id": "esenyurt-sehitler", "name": "Esenyurt Recep Tayyip Erdoğan Parkı", "lat": 41.0315, "lon": 28.6691, "capacity": 42000, "features": "Yağmur Sarnıçlı Meydan • Solar Aydınlatma"},
    {"id": "macka", "name": "Maçka Demokrasi Parkı Toplanma Alanı", "lat": 41.0445, "lon": 28.9935, "capacity": 38000, "features": "Doğal Rüzgar Koridoru • İlk Yardım Noktası"},
    {"id": "hasbahce", "name": "Kağıthane Hasbahçe Afet Parkı", "lat": 41.0865, "lon": 28.9695, "capacity": 32000, "features": "Yüksek Kotlu Güvenli Teras • Su İstasyonu"},
    {"id": "kayasehir-millet", "name": "Başakşehir Millet Bahçesi", "lat": 41.1012, "lon": 28.7815, "capacity": 85000, "features": "72 Saat Bağımsız Enerji • Geniş Giriş Koridoru"},
    {"id": "maltepe-sahil", "name": "Maltepe Orhangazi Şehir Parkı", "lat": 40.9168, "lon": 29.1265, "capacity": 180000, "features": "Deniz Tahliye İskelesi • Afet Lojistik Merkezi"},
    {"id": "yogurtcu", "name": "Kadıköy Yoğurtçu & Kalamış Parkı", "lat": 40.9818, "lon": 29.0322, "capacity": 44000, "features": "Kurbağalıdere Kenarı Güvenli Açıklık • Kıyı İskelesi"},
    {"id": "fethipasa", "name": "Üsküdar Fethi Paşa Korusu Üst Terası", "lat": 41.0298, "lon": 29.0268, "capacity": 28000, "features": "Taşkın Kotu Üstü Güvenli Bölge • Su Deposu"},
    {"id": "pendik-sahil", "name": "Pendik Sahil & Marina Toplanma Alanı", "lat": 40.8702, "lon": 29.2422, "capacity": 52000, "features": "Acil Deniz Ulaşım Bağlantısı • Güneş Şarj Kioskları"},
    {"id": "tuzla-selale", "name": "Tuzla Şelale Eğitim Parkı", "lat": 40.8242, "lon": 29.3035, "capacity": 36000, "features": "Açık Spor Alanı • Acil Su Tankı"},
    {"id": "buyukada-meydan", "name": "Büyükada Atatürk Meydanı & İskele Alanı", "lat": 40.8758, "lon": 29.1275, "capacity": 14000, "features": "Deniz Yolu Tahliye • Yangın Söndürme İkmal Noktası"},
]

FIREBREAK_ZONES: list[dict[str, Any]] = [
    {
        "id": "fb-adalar",
        "title": "Büyükada Çamlık – Yerleşim Ateş Emniyet Şeridi (Firebreak)",
        "district": "Adalar",
        "width_m": 35,
        "length_km": 3.4,
        "risk_context": "Orta Riskli Maden Mahallesi ile çam ormanı arasındaki arayüz",
        "strategy": "35 m mineral toprak + gri suyla nemlendirilen bodur çalı tamponu, 4 adet termal kamera kulesi ve güneş enerjili basınçlı hidrant hattı.",
        "coords": [[40.8635, 29.1195], [40.8682, 29.1258], [40.8712, 29.1335], [40.8675, 29.1392]],
    },
    {
        "id": "fb-kayabasi",
        "title": "Şamlar Ormanı – Kayabaşı Kentsel Sınır Ateş Hattı",
        "district": "Başakşehir",
        "width_m": 45,
        "length_km": 4.8,
        "risk_context": "Orta Riskli Kayabaşı yerleşimi ile kuzey orman koridoru sınırı",
        "strategy": "45 m taş/çakıl servis yolu + yangına dayanıklı selvi/meşe geçiş bandı ve 1.200 m³ yeraltı yağmur suyu itfaiye ikmal sarnıcı.",
        "coords": [[41.1165, 28.7485], [41.1142, 28.7625], [41.1108, 28.7765], [41.1065, 28.7895]],
    },
    {
        "id": "fb-ortakoy-yildiz",
        "title": "Yıldız Korusu – Ortaköy Vadi Ateş & Rüzgar Kesim Şeridi",
        "district": "Beşiktaş",
        "width_m": 28,
        "length_km": 2.1,
        "risk_context": "Orta Riskli Ortaköy yerleşimi ile yoğun şehir içi koru sınırı",
        "strategy": "Kuru alt bitki temizliği, otomatik yağmurlama nozulları ve itfaiye müdahale cep yolu.",
        "coords": [[41.0472, 29.0135], [41.0512, 29.0185], [41.0538, 29.0245]],
    },
    {
        "id": "fb-kuzey-orman",
        "title": "Kuzey Ormanları – Çekmeköy / Beykoz Erken Kesim Koridoru",
        "district": "Çekmeköy / Beykoz",
        "width_m": 50,
        "length_km": 6.2,
        "risk_context": "Kuzey orman kuşağı yaz kuraklığı ve lodos rüzgarı yangın yayılım riski",
        "strategy": "Otonom termal İHA devriye rotası, LoRaWAN orman nem sensör ağı ve 50 m genişlikte yeşil-nemli tampon şerit.",
        "coords": [[41.0445, 29.1685], [41.0418, 29.1845], [41.0462, 29.1995], [41.0525, 29.2115]],
    },
]


def _build_creative_solutions(n: dict[str, Any], nearest_assembly: dict[str, Any]) -> list[dict[str, str]]:
    """Mahallenin risk profiline göre yaratıcı COP 31 iklim dirençliliği çözümleri üretir."""
    solutions: list[dict[str, str]] = []
    sub = n["sub_scores"]

    # 1. Tahliye ve kentsel tasarım çözümü (her orta/yüksek risk mahallesine)
    solutions.append(
        {
            "category": "Tahliye & Akıllı Yönlendirme",
            "title": "Fosforlu QR Tahliye Kaldırımı & Solar Yönlendirme Direkleri",
            "detail": (
                f"Elektrik kesintisinde bile 12 saat parlayan fotolüminesan kaldırım şeritleri ile "
                f"sakinleri en yakın {nearest_assembly['name']} alanına yönlendirir."
            ),
        }
    )

    # 2. Baskın ikincil veya birincil tehlikeye göre yaratıcı teknik çözüm
    if sub["flood_risk"] >= 55 or n["drainage_capacity"] <= 52:
        solutions.append(
            {
                "category": "Sünger Şehir & Kanalizasyon",
                "title": "Okul Bahçesi Altı Modüler Yağmur Sarnıcı & Akıllı Mazgal",
                "detail": (
                    f"{n['district']} bölgesindeki ani sağanak akışını yakalamak için okul/park zeminleri altına "
                    f"modüler tutma havuzu ve tıkanmayı anlık bildiren ultrasonik mazgal sensörleri."
                ),
            }
        )
    else:
        solutions.append(
            {
                "category": "Mikroklima & Soğutma",
                "title": "Poyraz Rüzgar Yakalayıcı Solar Duraklar & Sis Püskürtme",
                "detail": (
                    f"Yoğun caddelerde yüksek albedolu gölgelikler ve sıcaklığın 30°C'yi aştığı anlarda "
                    f"otomatik devreye giren düşük su tüketimli buharlaşmalı serinleme kemerleri."
                ),
            }
        )

    # 3. Kıyı, sismik veya orman/yeşil bağlamına göre 3. özgün fikir
    if n["coastal_exposure"] >= 60:
        solutions.append(
            {
                "category": "Kıyı Dirençliliği",
                "title": "Yüzer Afet Enerji İskelesi & Deniz Suyu İtfaiye Beslemesi",
                "detail": (
                    "Kıyı şeridinde normal günlerde solar tekne şarjı sağlayan, taşkın veya deprem anında "
                    "deniz yoluyla acil tahliye ve yangın suyu pompası sunan modüler yüzer iskele."
                ),
            }
        )
    elif sub["seismic_risk"] >= 70:
        solutions.append(
            {
                "category": "Deprem & Altyapı Güvenliği",
                "title": "Sarsıntı Algılayan Akıllı Vana & Çok Amaçlı Cep Parkları",
                "detail": (
                    "P-dalgası erken uyarısıyla doğalgaz ve ana şebekeyi kapatan akıllı vanalar; "
                    "dar sokaklarda yıkıntı dışında kalacak biçimde tasarlanmış mikro cep sığınakları."
                ),
            }
        )
    else:
        solutions.append(
            {
                "category": "Toplumsal & Biyolojik Kalkan",
                "title": "Miyawaki Mikro-Orman Adaları & Gençlik İklim Sensör Ağı",
                "detail": (
                    "Lise öğrencileri ve mahalle gönüllülerince kurulan düşük maliyetli sıcaklık/nem sensörleri "
                    "ve 3 yılda kendi kendine yeten hızlı büyüyen yerel ağaç cepleri."
                ),
            }
        )

    return solutions


@app.get("/api/solutions/tactical")
def get_tactical_solutions() -> dict[str, Any]:
    """Orta ve Yüksek riskli mahalleler için tahliye rotaları, kanalizasyon hatları, ateş hatları ve yaratıcı çözümler."""
    neighborhoods = get_neighborhoods()
    medium_high = [n for n in neighborhoods if n["risk_score"] >= 35.0]

    plans: list[dict[str, Any]] = []
    for idx, n in enumerate(medium_high):
        # En yakın toplanma alanını bul
        ranked = sorted(
            ASSEMBLY_AREAS,
            key=lambda a: _haversine_m(n["lat"], n["lon"], a["lat"], a["lon"]),
        )
        nearest = ranked[0]
        dist_m = round(_haversine_m(n["lat"], n["lon"], nearest["lat"], nearest["lon"]))
        walk_min = max(4, round(dist_m / 75))  # ~4.5 km/s yürüyüş hızı

        # Orta noktalı gerçekçi bir rota çizgisi oluştur
        mid_lat = round((n["lat"] + nearest["lat"]) / 2 + (0.0025 if idx % 2 == 0 else -0.0022), 5)
        mid_lon = round((n["lon"] + nearest["lon"]) / 2 + (-0.002 if idx % 2 == 0 else 0.0024), 5)
        route_coords = [
            [n["lat"], n["lon"]],
            [mid_lat, mid_lon],
            [nearest["lat"], nearest["lon"]],
        ]

        # Sel veya drenaj zayıflığı varsa önerilen kanalizasyon hattı çıkar
        has_sewer_plan = n["sub_scores"]["flood_risk"] >= 52 or n["drainage_capacity"] <= 55
        sewer_line = None
        if has_sewer_plan:
            # Marmara veya Haliç/Boğaz deşarj yönüne doğru eğimli örnek kolektör güzergahı
            target_lat = round(n["lat"] - 0.018, 5)
            target_lon = round(n["lon"] + (0.009 if n["side"] == "Avrupa" else -0.008), 5)
            sewer_line = {
                "collector_spec": "DN 1400 Çift Cidarlı Ayrık Yağmur Suyu Kolektörü"
                if n["sub_scores"]["flood_risk"] >= 68
                else "DN 1000 Sünger Cadde Toplayıcı + Biyolojik Hendek",
                "tank_capacity_m3": int(3500 + (100 - n["drainage_capacity"]) * 85),
                "iot_sensors": int(8 + (100 - n["drainage_capacity"]) / 5),
                "line_coords": [
                    [round(n["lat"] + 0.008, 5), round(n["lon"] - 0.006, 5)],
                    [n["lat"], n["lon"]],
                    [target_lat, target_lon],
                ],
                "retention_tank_coord": [n["lat"], n["lon"]],
            }

        # En yakın ateş emniyet şeridini eşleştir
        nearest_fb = min(
            FIREBREAK_ZONES,
            key=lambda fb: _haversine_m(n["lat"], n["lon"], fb["coords"][0][0], fb["coords"][0][1]),
        )
        fb_dist_km = round(
            _haversine_m(n["lat"], n["lon"], nearest_fb["coords"][0][0], nearest_fb["coords"][0][1]) / 1000,
            1,
        )

        plans.append(
            {
                "neighborhood_id": n["id"],
                "district": n["district"],
                "name": n["name"],
                "side": n["side"],
                "lat": n["lat"],
                "lon": n["lon"],
                "risk_score": n["risk_score"],
                "risk_level": n["risk_level"],
                "risk_color": n["risk_color"],
                "sub_scores": n["sub_scores"],
                "evacuation": {
                    "assembly_id": nearest["id"],
                    "assembly_name": nearest["name"],
                    "assembly_capacity": nearest["capacity"],
                    "assembly_features": nearest["features"],
                    "distance_m": dist_m,
                    "walk_minutes": walk_min,
                    "route_coords": route_coords,
                },
                "sewer_plan": sewer_line,
                "nearest_firebreak": {
                    "id": nearest_fb["id"],
                    "title": nearest_fb["title"],
                    "distance_km": fb_dist_km,
                },
                "creative_solutions": _build_creative_solutions(n, nearest),
            }
        )

    plans.sort(key=lambda p: p["risk_score"], reverse=True)

    return {
        "data_source": "simulation",
        "model_name": "İklim Kalkanı Taktik Müdahale, Tahliye & Altyapı Planlayıcı v1.0",
        "covered_count": len(plans),
        "assembly_areas": ASSEMBLY_AREAS,
        "firebreak_zones": FIREBREAK_ZONES,
        "plans": plans,
    }


def _build_simulated_weather(lat: float, lon: float, reason: str) -> dict[str, Any]:
    """Open-Meteo erişilemediğinde şeffaf şekilde etiketlenen yedek simülasyon."""
    now = datetime.now(timezone.utc)
    hourly_times = [(now + timedelta(hours=i)).strftime("%Y-%m-%dT%H:00") for i in range(48)]
    hourly_temps = [round(11.0 + 4.5 * math.sin((i - 6) * math.pi / 12), 1) for i in range(48)]
    daily_dates = [(now + timedelta(days=i - 2)).strftime("%Y-%m-%d") for i in range(9)]
    return {
        "data_source": "simulation",
        "provider": f"Çevrimdışı Senaryo Simülasyonu (Open-Meteo erişilemedi: {reason[:60]})",
        "fetched_at": _now_iso(),
        "observed_time": hourly_times[0],
        "latitude": lat,
        "longitude": lon,
        "elevation_m": 40,
        "current": {
            "time": hourly_times[0],
            "temperature_2m": 12.4,
            "relative_humidity_2m": 71,
            "apparent_temperature": 10.8,
            "precipitation": 0.4,
            "rain": 0.4,
            "weather_code": 3,
            "wind_speed_10m": 19.5,
            "wind_direction_10m": 42,
            "surface_pressure": 1016.2,
        },
        "hourly": {
            "time": hourly_times,
            "temperature_2m": hourly_temps,
            "precipitation": [0.2 if i % 7 == 0 else 0.0 for i in range(48)],
            "precipitation_probability": [45 if i % 7 == 0 else 15 for i in range(48)],
            "wind_speed_10m": [round(16 + 5 * math.sin(i / 4), 1) for i in range(48)],
            "relative_humidity_2m": [70 for _ in range(48)],
        },
        "daily": {
            "time": daily_dates,
            "temperature_2m_max": [14.2, 15.1, 13.8, 12.9, 14.6, 16.0, 15.4, 13.5, 14.1],
            "temperature_2m_min": [7.5, 8.2, 6.9, 6.4, 7.8, 9.1, 8.5, 7.0, 7.3],
            "precipitation_sum": [1.2, 0.0, 8.4, 14.2, 2.1, 0.0, 0.5, 4.3, 1.0],
            "precipitation_probability_max": [30, 10, 75, 85, 40, 15, 20, 60, 25],
            "wind_speed_10m_max": [24.0, 19.0, 34.0, 41.0, 22.0, 18.0, 20.0, 29.0, 21.0],
            "uv_index_max": [3.1, 3.4, 2.2, 1.8, 3.5, 3.8, 3.2, 2.5, 3.0],
        },
    }


def _build_simulated_history(days: int, reason: str) -> dict[str, Any]:
    now = datetime.now(timezone.utc).date()
    dates = [(now - timedelta(days=days - i)).isoformat() for i in range(days)]
    return {
        "data_source": "simulation",
        "provider": f"Çevrimdışı Geçmiş Simülasyonu ({reason[:50]})",
        "fetched_at": _now_iso(),
        "start_date": dates[0],
        "end_date": dates[-1],
        "days": days,
        "daily": {
            "time": dates,
            "temperature_2m_max": [round(14 + 4 * math.sin(i / 5), 1) for i in range(days)],
            "temperature_2m_min": [round(7 + 3 * math.sin(i / 5), 1) for i in range(days)],
            "temperature_2m_mean": [round(10.5 + 3.5 * math.sin(i / 5), 1) for i in range(days)],
            "precipitation_sum": [round(max(0.0, 7 * math.sin(i / 2.3)), 1) for i in range(days)],
            "wind_speed_10m_max": [round(20 + 8 * math.cos(i / 4), 1) for i in range(days)],
        },
    }


def _build_simulated_wind_grid(lats: list[float], lons: list[float], reason: str) -> dict[str, Any]:
    points = []
    for i, la in enumerate(lats):
        for j, lo in enumerate(lons):
            points.append(
                {
                    "lat": la,
                    "lon": lo,
                    "temp_c": round(11.5 + (41.22 - la) * 4.5 + math.sin(j) * 0.6, 1),
                    "precip_mm": round(max(0.0, math.sin(i + j) * 1.8), 1),
                    "wind_speed_kmh": round(18.0 + i * 1.4 + j * 0.7, 1),
                    "wind_dir_deg": (38 + i * 5 + j * 3) % 360,
                    "humidity": 68,
                }
            )
    return {
        "data_source": "simulation",
        "provider": f"Çevrimdışı Rüzgar Simülasyonu ({reason[:50]})",
        "fetched_at": _now_iso(),
        "observed_time": _now_iso(),
        "rows": len(lats),
        "cols": len(lons),
        "points": points,
    }
