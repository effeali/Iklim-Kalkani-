import { CheckCircle2, GitCompare, Plus, Trash2 } from 'lucide-react';
import type { Neighborhood } from '../types/climate';
import { RadarComparisonChart } from './Charts';
import { DataBadge } from './DataBadge';

interface CompareViewProps {
  neighborhoods: Neighborhood[];
  selectedIds: string[];
  onChangeSelectedIds: (ids: string[]) => void;
  onSelectOnMap: (n: Neighborhood) => void;
}

export function CompareView({
  neighborhoods,
  selectedIds,
  onChangeSelectedIds,
  onSelectOnMap,
}: CompareViewProps) {
  const selected = selectedIds
    .map((id) => neighborhoods.find((n) => n.id === id))
    .filter((n): n is Neighborhood => Boolean(n));

  const addSlot = () => {
    if (selectedIds.length >= 3) return;
    const candidate = neighborhoods.find((n) => !selectedIds.includes(n.id));
    if (candidate) {
      onChangeSelectedIds([...selectedIds, candidate.id]);
    }
  };

  const updateSlot = (idx: number, newId: string) => {
    const copy = [...selectedIds];
    copy[idx] = newId;
    onChangeSelectedIds(copy);
  };

  const removeSlot = (idx: number) => {
    if (selectedIds.length <= 2) return;
    onChangeSelectedIds(selectedIds.filter((_, i) => i !== idx));
  };

  const greenest = [...selected].sort((a, b) => b.green_ratio - a.green_ratio)[0];
  const safest = [...selected].sort((a, b) => a.risk_score - b.risk_score)[0];

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-950/10 bg-white p-5 shadow-sm dark:border-emerald-400/15 dark:bg-[#072219]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <GitCompare className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h1 className="text-xl font-extrabold text-emerald-950 dark:text-white">
              Mahalle İklim Dirençliliği Karşılaştırma Ekranı
            </h1>
            <DataBadge source="simulation" label="Simülasyon • Risk Motoru v1.0" compact />
          </div>
          <p className="mt-1 text-xs text-emerald-900/70 dark:text-emerald-200/70">
            En fazla 3 mahalleyi sıcaklık, sel, yeşil alan ve deprem kırılganlığı açısından yan yana kıyaslayın.
          </p>
        </div>

        {selectedIds.length < 3 && (
          <button
            type="button"
            onClick={addSlot}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-800 dark:bg-emerald-500 dark:text-emerald-950"
          >
            <Plus className="h-4 w-4" />
            <span>3. Mahalle Ekle</span>
          </button>
        )}
      </div>

      {/* Mahalle Seçim Kutuları */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {selectedIds.map((id, idx) => (
          <div
            key={`${idx}-${id}`}
            className="flex items-center gap-2 rounded-2xl border border-emerald-950/10 bg-white p-3 dark:border-emerald-400/15 dark:bg-[#072219]"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 font-mono-tech text-xs font-bold text-emerald-700 dark:text-emerald-300">
              #{idx + 1}
            </span>
            <select
              value={id}
              onChange={(e) => updateSlot(idx, e.target.value)}
              className="w-full rounded-xl border border-emerald-950/15 bg-emerald-950/[0.03] px-2.5 py-2 text-xs font-semibold text-emerald-950 focus:border-emerald-500 focus:outline-none dark:border-emerald-400/20 dark:bg-emerald-950/70 dark:text-white"
            >
              {neighborhoods.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.district} / {n.name} ({n.risk_score} puan)
                </option>
              ))}
            </select>
            {selectedIds.length > 2 && (
              <button
                type="button"
                onClick={() => removeSlot(idx)}
                title="Kaldır"
                className="rounded-lg p-1.5 text-red-500 hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Radar Grafik + Özet Değerlendirme */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-emerald-950/10 bg-white p-5 dark:border-emerald-400/15 dark:bg-[#072219] lg:col-span-5">
          <h2 className="mb-3 text-sm font-extrabold text-emerald-950 dark:text-white">
            Çok Boyutlu Risk Radarı
          </h2>
          <RadarComparisonChart items={selected} />

          {safest && greenest && (
            <div className="mt-4 space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 p-3 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                <span>Karşılaştırma Özeti</span>
              </div>
              <p className="text-emerald-950/80 dark:text-emerald-100/85">
                En düşük toplam iklim riskine sahip mahalle{' '}
                <b>
                  {safest.district} / {safest.name}
                </b>{' '}
                ({safest.risk_score}/100). En yüksek yeşil alan oranı ise{' '}
                <b>
                  {greenest.district} / {greenest.name}
                </b>{' '}
                (%{greenest.green_ratio}).
              </p>
            </div>
          )}
        </div>

        {/* Detaylı Metrik Tablosu */}
        <div className="overflow-x-auto rounded-2xl border border-emerald-950/10 bg-white p-5 dark:border-emerald-400/15 dark:bg-[#072219] lg:col-span-7">
          <h2 className="mb-3 text-sm font-extrabold text-emerald-950 dark:text-white">
            Göstergeler Tablosu
          </h2>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-emerald-950/10 text-emerald-900/65 dark:border-emerald-400/15 dark:text-emerald-200/65">
                <th className="py-2.5 pr-3 font-semibold">Metrik</th>
                {selected.map((n) => (
                  <th key={n.id} className="py-2.5 px-2 font-bold text-emerald-950 dark:text-white">
                    <button
                      type="button"
                      onClick={() => onSelectOnMap(n)}
                      className="hover:text-emerald-600 hover:underline dark:hover:text-emerald-300"
                    >
                      {n.district} / {n.name}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-950/8 dark:divide-emerald-400/10">
              {[
                { label: 'Genel İklim Risk Puanı', render: (n: Neighborhood) => `${n.risk_score}/100 (${n.risk_level})` },
                { label: 'Sıcaklık & Isı Adası Riski', render: (n: Neighborhood) => `${n.sub_scores.heat_risk}/100 (+${n.heat_island_delta}°C)` },
                { label: 'Aşırı Yağış & Sel Riski', render: (n: Neighborhood) => `${n.sub_scores.flood_risk}/100` },
                { label: 'Yeşil Alan Oranı', render: (n: Neighborhood) => `%${n.green_ratio}` },
                { label: 'Geçirimsiz Yüzey (Beton/Asfalt)', render: (n: Neighborhood) => `%${n.impervious_ratio}` },
                { label: 'Drenaj Altyapı Kapasitesi', render: (n: Neighborhood) => `%${n.drainage_capacity}` },
                { label: 'Deprem & Yapı Kırılganlığı', render: (n: Neighborhood) => `${n.sub_scores.seismic_risk}/100` },
                { label: 'Rakım & Nüfus', render: (n: Neighborhood) => `${n.elevation_m} m • ${n.population.toLocaleString('tr-TR')}` },
              ].map((row) => (
                <tr key={row.label}>
                  <td className="py-2.5 pr-3 font-medium text-emerald-900/75 dark:text-emerald-200/75">
                    {row.label}
                  </td>
                  {selected.map((n) => (
                    <td
                      key={n.id}
                      className="py-2.5 px-2 font-mono-tech font-semibold text-emerald-950 dark:text-white"
                    >
                      {row.render(n)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
