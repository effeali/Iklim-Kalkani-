import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { MapLayer, Neighborhood, WindGridResponse } from '../types/climate';

interface VentuskyCanvasLayerProps {
  map: L.Map | null;
  windGrid: WindGridResponse | null;
  neighborhoods: Neighborhood[];
  activeLayer: MapLayer;
  showWindParticles: boolean;
  isDark: boolean;
}

interface Particle {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

function interpolateGrid(
  lat: number,
  lon: number,
  grid: WindGridResponse,
): { u: number; v: number; temp: number; precip: number; speed: number } {
  const { points } = grid;
  if (!points.length) {
    return { u: 0.4, v: 0.4, temp: 14, precip: 0, speed: 12 };
  }

  // Inverse distance weighting (hızlı ve yumuşak Ventusky enterpolasyonu)
  let weightSum = 0;
  let uSum = 0;
  let vSum = 0;
  let tempSum = 0;
  let precipSum = 0;
  let speedSum = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const dLat = lat - p.lat;
    const dLon = lon - p.lon;
    const distSq = dLat * dLat + dLon * dLon;
    if (distSq < 1e-7) {
      const toRad = ((p.wind_dir_deg + 180) * Math.PI) / 180;
      const spd = Math.max(2, p.wind_speed_kmh);
      return {
        u: Math.sin(toRad) * spd,
        v: -Math.cos(toRad) * spd,
        temp: p.temp_c,
        precip: p.precip_mm,
        speed: spd,
      };
    }
    const w = 1 / (distSq + 0.0025);
    // Meteorolojik rüzgar yönü rüzgarın GELDİĞİ yöndür -> gidiş yönü +180°
    const toRad = ((p.wind_dir_deg + 180) * Math.PI) / 180;
    const spd = Math.max(2, p.wind_speed_kmh);
    uSum += Math.sin(toRad) * spd * w;
    vSum += -Math.cos(toRad) * spd * w;
    tempSum += p.temp_c * w;
    precipSum += p.precip_mm * w;
    speedSum += spd * w;
    weightSum += w;
  }

  return {
    u: uSum / weightSum,
    v: vSum / weightSum,
    temp: tempSum / weightSum,
    precip: precipSum / weightSum,
    speed: speedSum / weightSum,
  };
}

function colorForThermal(tempC: number): [number, number, number, number] {
  // Mavi -> Zümrüt -> Sarı -> Turuncu -> Kırmızı termal skala
  if (tempC < 8) return [30, 144, 255, 85];
  if (tempC < 14) return [16, 185, 129, 85];
  if (tempC < 20) return [132, 204, 22, 95];
  if (tempC < 27) return [245, 158, 11, 115];
  return [239, 68, 68, 130];
}

function colorForFloodOrRain(score: number): [number, number, number, number] {
  if (score >= 67) return [239, 68, 68, 118];
  if (score >= 42) return [56, 189, 248, 105];
  return [16, 185, 129, 70];
}

function colorForGreen(greenPct: number): [number, number, number, number] {
  if (greenPct >= 35) return [16, 185, 129, 125];
  if (greenPct >= 18) return [132, 204, 22, 105];
  return [249, 115, 22, 95];
}

export function VentuskyCanvasLayer({
  map,
  windGrid,
  neighborhoods,
  activeLayer,
  showWindParticles,
  isDark,
}: VentuskyCanvasLayerProps) {
  const fieldCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const windCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!map) return;

    const container = map.getContainer();
    const fieldCanvas = document.createElement('canvas');
    const windCanvas = document.createElement('canvas');
    fieldCanvas.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:250;opacity:0.72;';
    windCanvas.style.cssText =
      'position:absolute;inset:0;pointer-events:none;z-index:260;';

    container.appendChild(fieldCanvas);
    container.appendChild(windCanvas);
    fieldCanvasRef.current = fieldCanvas;
    windCanvasRef.current = windCanvas;

    let width = container.clientWidth;
    let height = container.clientHeight;
    fieldCanvas.width = width;
    fieldCanvas.height = height;
    windCanvas.width = width;
    windCanvas.height = height;

    const PARTICLE_COUNT = 380;
    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      age: Math.floor(Math.random() * 75),
      maxAge: 55 + Math.floor(Math.random() * 45),
    }));

    const drawScalarField = () => {
      const ctx = fieldCanvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      if (activeLayer === 'risk') {
        // Risk katmanında ana görselliği poligonlar taşır; hafif atmosferik parıltı bırak
        return;
      }

      const step = 18;
      for (let py = 0; py < height; py += step) {
        for (let px = 0; px < width; px += step) {
          const latlng = map.containerPointToLatLng([px + step / 2, py + step / 2]);
          // İstanbul sınır kutusu dışında çizme
          if (
            latlng.lat < 40.76 ||
            latlng.lat > 41.32 ||
            latlng.lng < 28.45 ||
            latlng.lng > 29.55
          ) {
            continue;
          }

          let rgba: [number, number, number, number] = [16, 185, 129, 70];

          if (activeLayer === 'heat') {
            const baseTemp = windGrid
              ? interpolateGrid(latlng.lat, latlng.lng, windGrid).temp
              : 14;
            // En yakın mahallenin kentsel ısı adası farkını ekle
            let heatDelta = 0;
            let bestDist = 999;
            for (const n of neighborhoods) {
              const d = Math.hypot(latlng.lat - n.lat, latlng.lng - n.lon);
              if (d < bestDist && d < 0.05) {
                bestDist = d;
                heatDelta = n.heat_island_delta * (1 - d / 0.05);
              }
            }
            rgba = colorForThermal(baseTemp + heatDelta);
          } else if (activeLayer === 'flood') {
            let floodVal = 30;
            let bestDist = 999;
            for (const n of neighborhoods) {
              const d = Math.hypot(latlng.lat - n.lat, latlng.lng - n.lon);
              if (d < bestDist && d < 0.06) {
                bestDist = d;
                floodVal = n.sub_scores.flood_risk;
              }
            }
            const precip = windGrid ? interpolateGrid(latlng.lat, latlng.lng, windGrid).precip : 0;
            rgba = colorForFloodOrRain(floodVal + precip * 4);
          } else if (activeLayer === 'green') {
            let greenVal = 24;
            let bestDist = 999;
            for (const n of neighborhoods) {
              const d = Math.hypot(latlng.lat - n.lat, latlng.lng - n.lon);
              if (d < bestDist && d < 0.06) {
                bestDist = d;
                greenVal = n.green_ratio;
              }
            }
            rgba = colorForGreen(greenVal);
          }

          const radGrad = ctx.createRadialGradient(
            px + step / 2,
            py + step / 2,
            1,
            px + step / 2,
            py + step / 2,
            step * 1.35,
          );
          radGrad.addColorStop(0, `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, ${rgba[3] / 255})`);
          radGrad.addColorStop(1, `rgba(${rgba[0]}, ${rgba[1]}, ${rgba[2]}, 0)`);
          ctx.fillStyle = radGrad;
          ctx.fillRect(px - step * 0.4, py - step * 0.4, step * 1.8, step * 1.8);
        }
      }
    };

    const syncSizeAndField = () => {
      width = container.clientWidth;
      height = container.clientHeight;
      fieldCanvas.width = width;
      fieldCanvas.height = height;
      windCanvas.width = width;
      windCanvas.height = height;
      drawScalarField();
    };

    syncSizeAndField();
    map.on('moveend zoomend resize', syncSizeAndField);

    let rafId = 0;
    const renderWindFrame = () => {
      const ctx = windCanvas.getContext('2d');
      if (ctx) {
        if (!showWindParticles) {
          ctx.clearRect(0, 0, width, height);
        } else {
          // Mevcut izleri yavaşça soluklaştır (Ventusky iz efekti)
          ctx.globalCompositeOperation = 'destination-out';
          ctx.fillStyle = 'rgba(0, 0, 0, 0.085)';
          ctx.fillRect(0, 0, width, height);
          ctx.globalCompositeOperation = 'source-over';

          ctx.lineWidth = 1.45;
          ctx.lineCap = 'round';

          for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            if (p.age >= p.maxAge || p.x < 0 || p.x > width || p.y < 0 || p.y > height) {
              p.x = Math.random() * width;
              p.y = Math.random() * height;
              p.age = 0;
              p.maxAge = 55 + Math.floor(Math.random() * 45);
              continue;
            }

            const latlng = map.containerPointToLatLng([p.x, p.y]);
            const vec = windGrid
              ? interpolateGrid(latlng.lat, latlng.lng, windGrid)
              : { u: 8, v: 6, temp: 12, precip: 0, speed: 14 };

            const scale = 0.095;
            const nx = p.x + vec.u * scale;
            const ny = p.y + vec.v * scale;

            const alpha = Math.sin((p.age / p.maxAge) * Math.PI) * 0.82;
            if (isDark) {
              ctx.strokeStyle =
                vec.speed > 28
                  ? `rgba(52, 211, 153, ${alpha})`
                  : `rgba(236, 253, 245, ${alpha * 0.88})`;
            } else {
              ctx.strokeStyle =
                vec.speed > 28
                  ? `rgba(5, 150, 105, ${alpha * 0.92})`
                  : `rgba(6, 78, 59, ${alpha * 0.72})`;
            }

            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(nx, ny);
            ctx.stroke();

            p.x = nx;
            p.y = ny;
            p.age += 1;
          }
        }
      }
      rafId = window.requestAnimationFrame(renderWindFrame);
    };

    rafId = window.requestAnimationFrame(renderWindFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      map.off('moveend zoomend resize', syncSizeAndField);
      fieldCanvas.remove();
      windCanvas.remove();
    };
  }, [map, windGrid, neighborhoods, activeLayer, showWindParticles, isDark]);

  return null;
}
