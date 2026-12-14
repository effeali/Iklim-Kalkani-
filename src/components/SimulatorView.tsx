import { useEffect, useState } from 'react';
import { ArrowRight, Droplets, Leaf, Sliders, ThermometerSnowflake, Trees } from 'lucide-react';
import { runSimulation } from '../services/api';
import type { Neighborhood, SimulationResult } from '../types/climate';
import { RiskGauge } from './Charts';
import { DataBadge } from './DataBadge';

interface SimulatorViewProps {
  neighborhoods: Neighborhood[];
  initialNeighborhoodId: string;
}

export function SimulatorView({
  neighborhoods,
  initialNeighborhoodId,
}: SimulatorViewProps) {
  const [neighborhoodId, setNeighborhoodId] = useState(
    initialNeighborhoodId || neighborhoods[0]?.id || '',
  );
  const [treePct, setTreePct] = useState(20);
  const [greenRoofPct, setGreenRoofPct] = useState(25);
  const [permeablePct, setPermeablePct] = useState(30);
  const [drainagePct, setDrainagePct] = useState(20);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialNeighborhoodId) {
      setNeighborhoodId(initialNeighborhoodId);
    }
  }, [initialNeighborhoodId]);

  useEffect(() => {
    if (!neighborhoodId) return;
    let cancelled = false;
    setLoading(true);

    const timer = window.setTimeout(() => {
      runSimulation({
        neighborhood_id: neighborhoodId,
        tree_increase_pct: treePct,
        green_roof_pct: greenRoofPct,
        permeable_pavement_pct: permeablePct,
        drainage_upgrade_pct: drainagePct,
      })
        .then((res) => {
          if (!cancelled) setResult(res);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [neighborhoodId, treePct, greenRoofPct, permeablePct, drainagePct]);

  const applyPreset = (preset: 'green' | 'sponge' | 'max') => {
    if (preset === 'green') {
      setTreePct(35);
      setGreenRoofPct(40);
      setPermeablePct(25);
      setDrainagePct(15);
    } else if (preset === 'sponge') {
      setTreePct(20);
      setGreenRoofPct(30);
      setPermeablePct(60);
      setDrainagePct(45);
    } else {
      setTreePct(50);
      setGreenRoofPct(80);
      setPermeablePct(80);
      setDrainagePct(60);
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm dark:border-emerald-400/15 dark:bg-[#072219]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Sliders className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h1 className="text-xl font-extrabold text-emerald-950 dark:text-white">
              İklim Dirençlilik & Yeşil Yatırım Simülatörü
            </h1>
            <DataBadge source="simulation" label="İnteraktif Senaryo Simülasyonu" compact />
          </div>
          <p className="mt-1 text-xs text-emerald-900/70 dark:text-emerald-200/70">
            Ağaçlandırma, yeşil çatı, geçirgen zemin ve drenaj yatırımlarının mahalle risk puanına ve mikroklimaya etkisini anlık modelleyin.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset('green')}
            className="rounded-xl border border-emerald-600/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-200"
          >
            Yeşil Kanopi Senaryosu
          </button>
          <button
            type="button"
            onClick={() => applyPreset('sponge')}
            className="rounded-xl border border-sky-600/30 bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-500/20 dark:text-sky-200"
          >
            Sünger Mahalle Senaryosu
          </button>
          <button
            type="button"
            onClick={() => applyPreset('max')}
            className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-emerald-950"
          >
            COP 31 Maksimum Dönüşüm
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sol: Kontroller */}
        <div className="space-y-5 rounded-2xl border border-emerald-950/10 bg-white p-5 dark:border-emerald-400/15 dark:bg-[#072219] lg:col-span-5">
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
              Hedef Mahalle Seçimi
            </label>
            <select
              value={neighborhoodId}
              onChange={(e) => setNeighborhoodId(e.target.value)}
              className="w-full rounded-xl border border-emerald-950/15 bg-emerald-950/[0.03] px-3 py-2.5 text-xs font-bold text-emerald-950 focus:border-emerald-500 focus:outline-none dark:border-emerald-400/25 dark:bg-emerald-950/70 dark:text-white"
            >
              {neighborhoods.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.district} / {n.name} — Mevcut Risk: {n.risk_score}/100
                </option>
              ))}
            </select>
          </div>

          {[
            {
              label: 'Ağaçlandırma & Cep Park Artışı',
              value: treePct,
              min: 0,
              max: 50,
              onChange: setTreePct,
              hint: 'Sokak kanopisi ve mikro-orman alanlarını artırır.',
            },
            {
              label: 'Yeşil Çatı & Serin Çatı Dönüşümü',
              value: greenRoofPct,
              min: 0,
              max: 80,
              onChange: setGreenRoofPct,
              hint: 'Bina yüzey ısısını düşürür, yağmur suyunu geciktirir.',
            },
            {
              label: 'Geçirgen Kaldırım & Sünger Asfalt',
              value: permeablePct,
              min: 0,
              max: 80,
              onChange: setPermeablePct,
              hint: 'Beton yüzeylerin yağmur suyunu toprağa geçirmesini sağlar.',
            },
            {
              label: 'Yağmur Suyu Drenaj & Tank Güçlendirmesi',
              value: drainagePct,
              min: 0,
              max: 60,
              onChange: setDrainagePct,
              hint: 'Ayrık kolektör ve yeraltı tutma havuzlarıyla taşkını önler.',
            },
          ].map((sl) => (
            <div key={sl.label}>
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-950 dark:text-white">{sl.label}</span>
                <span className="font-mono-tech rounded-md bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                  +%{sl.value}
                </span>
              </div>
              <input
                type="range"
                min={sl.min}
                max={sl.max}
                value={sl.value}
                onChange={(e) => sl.onChange(Number(e.target.value))}
                className="w-full accent-emerald-600 dark:accent-emerald-400"
              />
              <p className="mt-0.5 text-[11px] text-emerald-900/65 dark:text-emerald-200/65">
                {sl.hint}
              </p>
            </div>
          ))}
        </div>

        {/* Sağ: Sonuçlar */}
        <div className="space-y-5 lg:col-span-7">
          {result && (
            <>
              {/* Önce / Sonra Karşılaştırması */}
              <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 dark:border-emerald-400/15 dark:bg-[#072219]">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-extrabold text-emerald-950 dark:text-white">
                    {result.neighborhood_label} — Önce / Sonra İklim Riski
                  </h2>
                  {loading && (
                    <span className="text-xs text-emerald-600 dark:text-emerald-400">Hesaplanıyor...</span>
                  )}
                </div>

                <div className="flex flex-col items-center justify-around gap-4 sm:flex-row">
                  <div className="text-center">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-900/60 dark:text-emerald-200/60">
                      Mevcut Durum
                    </div>
                    <RiskGauge
                      score={result.before.risk_score}
                      color={result.before.risk_color}
                      size={124}
                      label={result.before.risk_level}
                    />
                    <div className="mt-2 text-xs text-emerald-900/75 dark:text-emerald-100/75">
                      Yeşil Alan: <b>%{result.before.green_ratio}</b>
                    </div>
                  </div>

                  <div className="flex flex-col items-center gap-1 rounded-2xl bg-emerald-500/12 px-4 py-2.5 text-emerald-800 dark:text-emerald-300">
                    <ArrowRight className="h-5 w-5" />
                    <span className="font-mono-tech text-base font-extrabold">
                      -{result.impact.risk_drop_points} Puan
                    </span>
                    <span className="text-[10px] font-semibold uppercase">Risk Azalması</span>
                  </div>

                  <div className="text-center">
                    <div className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Yatırım Sonrası
                    </div>
                    <RiskGauge
                      score={result.after.risk_score}
                      color={result.after.risk_color}
                      size={124}
                      label={result.after.risk_level}
                    />
                    <div className="mt-2 text-xs text-emerald-900/75 dark:text-emerald-100/75">
                      Yeşil Alan: <b>%{result.after.green_ratio}</b>
                    </div>
                  </div>
                </div>
              </div>

              {/* Kazanım KPI Kartları */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 dark:border-emerald-400/15 dark:bg-[#072219]">
                  <ThermometerSnowflake className="h-5 w-5 text-sky-500" />
                  <div className="mt-2 font-mono-tech text-xl font-extrabold text-emerald-950 dark:text-white">
                    -{result.impact.cooling_celsius}°C
                  </div>
                  <div className="text-[11px] font-medium text-emerald-900/70 dark:text-emerald-200/70">
                    Isı Adası Soğuması
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 dark:border-emerald-400/15 dark:bg-[#072219]">
                  <Droplets className="h-5 w-5 text-cyan-500" />
                  <div className="mt-2 font-mono-tech text-xl font-extrabold text-emerald-950 dark:text-white">
                    %{result.impact.runoff_reduction_pct}
                  </div>
                  <div className="text-[11px] font-medium text-emerald-900/70 dark:text-emerald-200/70">
                    Yüzey Akışı Azalması
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 dark:border-emerald-400/15 dark:bg-[#072219]">
                  <Trees className="h-5 w-5 text-emerald-500" />
                  <div className="mt-2 font-mono-tech text-xl font-extrabold text-emerald-950 dark:text-white">
                    +{result.impact.estimated_new_trees.toLocaleString('tr-TR')}
                  </div>
                  <div className="text-[11px] font-medium text-emerald-900/70 dark:text-emerald-200/70">
                    Tahmini Yeni Ağaç
                  </div>
                </div>

                <div className="rounded-2xl border border-emerald-950/10 bg-white p-4 dark:border-emerald-400/15 dark:bg-[#072219]">
                  <Leaf className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                  <div className="mt-2 font-mono-tech text-xl font-extrabold text-emerald-950 dark:text-white">
                    {result.impact.co2_capture_tons_year} t/yıl
                  </div>
                  <div className="text-[11px] font-medium text-emerald-900/70 dark:text-emerald-200/70">
                    Yıllık CO₂ Tutulumu
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
