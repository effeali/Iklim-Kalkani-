import { useState } from 'react';
import { riskHexColor } from '../services/api';
import type { Neighborhood, RiskColor } from '../types/climate';

export function RiskGauge({
  score,
  color,
  size = 108,
  label = 'Risk Puanı',
}: {
  score: number;
  color: RiskColor;
  size?: number;
  label?: string;
}) {
  const strokeWidth = 10;
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;
  const hex = riskHexColor(color);

  return (
    <div className="relative inline-flex flex-col items-center justify-center">
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="text-emerald-950/10 dark:text-emerald-200/10"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={hex}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono-tech text-2xl font-extrabold text-emerald-950 dark:text-white">
          {Math.round(score)}
        </span>
        <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-900/60 dark:text-emerald-200/60">
          {label}
        </span>
      </div>
    </div>
  );
}

export function SubScoreBars({
  subScores,
}: {
  subScores: Neighborhood['sub_scores'];
}) {
  const items = [
    { label: 'Sıcaklık & Isı Adası', value: subScores.heat_risk },
    { label: 'Aşırı Yağış & Sel', value: subScores.flood_risk },
    { label: 'Yeşil Alan Yetersizliği', value: subScores.green_deficit },
    { label: 'Deprem & Yapı Kırılganlığı', value: subScores.seismic_risk },
  ];

  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const barColor =
          item.value >= 67
            ? 'bg-red-500'
            : item.value >= 35
              ? 'bg-orange-500'
              : 'bg-emerald-500';
        return (
          <div key={item.label}>
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-medium text-emerald-950/85 dark:text-emerald-100/85">
                {item.label}
              </span>
              <span className="font-mono-tech font-bold text-emerald-950 dark:text-white">
                {item.value.toFixed(1)}/100
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-950/10 dark:bg-emerald-200/10">
              <div
                className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                style={{ width: `${Math.min(100, item.value)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function ForecastChart({
  dates,
  maxTemps,
  minTemps,
  precip,
}: {
  dates: string[];
  maxTemps: number[];
  minTemps: number[];
  precip: number[];
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!dates.length) return null;

  const w = 520;
  const h = 190;
  const padX = 36;
  const padY = 22;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2 - 14;

  const allTemps = [...maxTemps, ...minTemps];
  const minT = Math.floor(Math.min(...allTemps) - 2);
  const maxT = Math.ceil(Math.max(...allTemps) + 2);
  const tempRange = Math.max(4, maxT - minT);
  const maxP = Math.max(10, ...precip);

  const xAt = (i: number) =>
    dates.length === 1 ? padX + plotW / 2 : padX + (i / (dates.length - 1)) * plotW;
  const yTemp = (t: number) => padY + plotH - ((t - minT) / tempRange) * plotH;

  const maxLine = maxTemps.map((t, i) => `${i === 0 ? 'M' : 'L'}${xAt(i)},${yTemp(t)}`).join(' ');
  const minLine = minTemps.map((t, i) => `${i === 0 ? 'M' : 'L'}${xAt(i)},${yTemp(t)}`).join(' ');

  const active = hoveredIdx !== null ? hoveredIdx : dates.length - 1;

  return (
    <div className="w-full">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-orange-500 font-semibold">
            <span className="h-2 w-2 rounded-full bg-orange-500" /> Maks °C
          </span>
          <span className="flex items-center gap-1 text-emerald-500 font-semibold">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Min °C
          </span>
          <span className="flex items-center gap-1 text-sky-400 font-semibold">
            <span className="h-2 w-2 rounded-sm bg-sky-400" /> Yağış (mm)
          </span>
        </div>
        {dates[active] && (
          <span className="font-mono-tech text-[11px] text-emerald-900/80 dark:text-emerald-200/85">
            {dates[active].slice(5)} • {maxTemps[active]?.toFixed(1)}° / {minTemps[active]?.toFixed(1)}° •{' '}
            {precip[active]?.toFixed(1)} mm
          </span>
        )}
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible">
        {/* Yatay kılavuzlar */}
        {[0, 0.5, 1].map((ratio) => {
          const y = padY + plotH * ratio;
          const labelVal = Math.round(maxT - tempRange * ratio);
          return (
            <g key={ratio}>
              <line
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="currentColor"
                strokeDasharray="3 4"
                className="text-emerald-950/12 dark:text-emerald-200/12"
              />
              <text
                x={padX - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-emerald-900/60 text-[10px] dark:fill-emerald-200/60"
              >
                {labelVal}°
              </text>
            </g>
          );
        })}

        {/* Yağış çubukları */}
        {precip.map((p, i) => {
          const barH = (p / maxP) * (plotH * 0.45);
          const x = xAt(i) - 7;
          const y = padY + plotH - barH;
          return (
            <rect
              key={dates[i]}
              x={x}
              y={y}
              width={14}
              height={Math.max(2, barH)}
              rx={3}
              className="fill-sky-400/45"
            />
          );
        })}

        {/* Min ve Maks çizgileri */}
        <path d={minLine} fill="none" stroke="#10b981" strokeWidth={2.2} strokeLinecap="round" />
        <path d={maxLine} fill="none" stroke="#f97316" strokeWidth={2.6} strokeLinecap="round" />

        {/* Etkileşim noktaları ve tarihler */}
        {dates.map((d, i) => {
          const cx = xAt(i);
          const isHover = hoveredIdx === i;
          return (
            <g
              key={d}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect x={cx - 18} y={padY} width={36} height={plotH + 22} fill="transparent" />
              <circle
                cx={cx}
                cy={yTemp(maxTemps[i])}
                r={isHover ? 5 : 3}
                fill="#f97316"
                stroke="#fff"
                strokeWidth={1.2}
              />
              <circle
                cx={cx}
                cy={yTemp(minTemps[i])}
                r={isHover ? 4.5 : 2.5}
                fill="#10b981"
                stroke="#fff"
                strokeWidth={1.1}
              />
              <text
                x={cx}
                y={h - 4}
                textAnchor="middle"
                className="fill-emerald-900/65 text-[9.5px] dark:fill-emerald-200/65"
              >
                {d.slice(5)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function HistoryChart({
  dates,
  maxTemps,
  minTemps,
  precip,
}: {
  dates: string[];
  maxTemps: number[];
  minTemps: number[];
  precip: number[];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!dates.length) return null;

  const w = 720;
  const h = 230;
  const padX = 40;
  const padY = 20;
  const plotW = w - padX * 2;
  const plotH = h - padY * 2 - 18;

  const validMax = maxTemps.filter((v) => typeof v === 'number');
  const validMin = minTemps.filter((v) => typeof v === 'number');
  const minT = Math.floor(Math.min(...validMin, ...validMax) - 2);
  const maxT = Math.ceil(Math.max(...validMax, ...validMin) + 2);
  const rangeT = Math.max(4, maxT - minT);
  const maxP = Math.max(12, ...precip);

  const xAt = (i: number) =>
    dates.length === 1 ? padX + plotW / 2 : padX + (i / (dates.length - 1)) * plotW;
  const yTemp = (t: number) => padY + plotH - ((t - minT) / rangeT) * plotH;

  const maxPath = maxTemps.map((t, i) => `${i === 0 ? 'M' : 'L'}${xAt(i)},${yTemp(t ?? minT)}`).join(' ');
  const minPath = minTemps.map((t, i) => `${i === 0 ? 'M' : 'L'}${xAt(i)},${yTemp(t ?? minT)}`).join(' ');

  const areaPath = `${maxPath} ${minTemps
    .slice()
    .reverse()
    .map((t, revI) => {
      const idx = dates.length - 1 - revI;
      return `L${xAt(idx)},${yTemp(t ?? minT)}`;
    })
    .join(' ')} Z`;

  const idxToShow = hoverIdx ?? dates.length - 1;
  const barWidth = Math.max(2, Math.min(10, plotW / dates.length - 1));

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 font-semibold text-orange-500">
            <span className="h-2 w-3 rounded-sm bg-orange-500/70" /> Sıcaklık Bandı (Min-Maks °C)
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-sky-400">
            <span className="h-2 w-3 rounded-sm bg-sky-400/75" /> Günlük Yağış (mm)
          </span>
        </div>
        <span className="font-mono-tech text-[11px] text-emerald-950/80 dark:text-emerald-100/85">
          {dates[idxToShow]} • Maks {maxTemps[idxToShow]?.toFixed(1)}°C • Min{' '}
          {minTemps[idxToShow]?.toFixed(1)}°C • Yağış {precip[idxToShow]?.toFixed(1)} mm
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((r) => {
          const y = padY + plotH * r;
          const val = Math.round(maxT - rangeT * r);
          return (
            <g key={r}>
              <line
                x1={padX}
                y1={y}
                x2={w - padX}
                y2={y}
                stroke="currentColor"
                strokeDasharray="3 4"
                className="text-emerald-950/10 dark:text-emerald-200/10"
              />
              <text
                x={padX - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-emerald-900/60 text-[10px] dark:fill-emerald-200/60"
              >
                {val}°
              </text>
            </g>
          );
        })}

        {/* Yağış çubukları */}
        {precip.map((p, i) => {
          const bh = ((p ?? 0) / maxP) * (plotH * 0.4);
          return (
            <rect
              key={dates[i]}
              x={xAt(i) - barWidth / 2}
              y={padY + plotH - bh}
              width={barWidth}
              height={Math.max(1, bh)}
              rx={1.5}
              className="fill-sky-400/55"
            />
          );
        })}

        <path d={areaPath} fill="rgba(249, 115, 22, 0.14)" />
        <path d={minPath} fill="none" stroke="#10b981" strokeWidth={1.8} />
        <path d={maxPath} fill="none" stroke="#f97316" strokeWidth={2.2} />

        {/* Alt eksen etiketleri (en fazla 6 tarih) */}
        {dates.map((d, i) => {
          const step = Math.max(1, Math.floor(dates.length / 6));
          if (i % step !== 0 && i !== dates.length - 1) return null;
          return (
            <text
              key={d}
              x={xAt(i)}
              y={h - 4}
              textAnchor="middle"
              className="fill-emerald-900/60 text-[10px] dark:fill-emerald-200/60"
            >
              {d}
            </text>
          );
        })}

        {/* Fare yakalama şeritleri */}
        {dates.map((d, i) => (
          <rect
            key={`hit-${d}`}
            x={xAt(i) - plotW / dates.length / 2}
            y={padY}
            width={Math.max(4, plotW / dates.length)}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHoverIdx(i)}
          />
        ))}

        {hoverIdx !== null && (
          <line
            x1={xAt(hoverIdx)}
            y1={padY}
            x2={xAt(hoverIdx)}
            y2={padY + plotH}
            stroke="#34d399"
            strokeDasharray="3 3"
          />
        )}
      </svg>
    </div>
  );
}

export function RadarComparisonChart({
  items,
}: {
  items: Neighborhood[];
}) {
  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 108;

  const axes = [
    { key: 'heat', label: 'Isı Riski', get: (n: Neighborhood) => n.sub_scores.heat_risk },
    { key: 'flood', label: 'Sel Riski', get: (n: Neighborhood) => n.sub_scores.flood_risk },
    { key: 'green', label: 'Yeşil Açığı', get: (n: Neighborhood) => n.sub_scores.green_deficit },
    { key: 'seismic', label: 'Deprem/Yapı', get: (n: Neighborhood) => n.sub_scores.seismic_risk },
    { key: 'imp', label: 'Betonlaşma', get: (n: Neighborhood) => n.impervious_ratio },
  ];

  const palette = ['#10b981', '#f97316', '#38bdf8'];

  const pointAt = (axisIdx: number, val: number) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * axisIdx) / axes.length;
    const r = (Math.max(0, Math.min(100, val)) / 100) * radius;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r];
  };

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full max-w-[320px]">
        {[20, 40, 60, 80, 100].map((lvl) => {
          const pts = axes
            .map((_, idx) => pointAt(idx, lvl).join(','))
            .join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="currentColor"
              className="text-emerald-950/12 dark:text-emerald-200/15"
            />
          );
        })}

        {axes.map((ax, idx) => {
          const [ex, ey] = pointAt(idx, 100);
          const [lx, ly] = pointAt(idx, 120);
          return (
            <g key={ax.key}>
              <line
                x1={cx}
                y1={cy}
                x2={ex}
                y2={ey}
                stroke="currentColor"
                className="text-emerald-950/15 dark:text-emerald-200/18"
              />
              <text
                x={lx}
                y={ly + 3}
                textAnchor="middle"
                className="fill-emerald-950/80 text-[10.5px] font-semibold dark:fill-emerald-100/85"
              >
                {ax.label}
              </text>
            </g>
          );
        })}

        {items.map((n, itemIdx) => {
          const color = palette[itemIdx % palette.length];
          const pts = axes.map((ax, i) => pointAt(i, ax.get(n)).join(',')).join(' ');
          return (
            <polygon
              key={n.id}
              points={pts}
              fill={color}
              fillOpacity={0.2}
              stroke={color}
              strokeWidth={2.4}
            />
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap justify-center gap-3 text-xs">
        {items.map((n, idx) => (
          <span key={n.id} className="flex items-center gap-1.5 font-semibold">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: palette[idx % palette.length] }}
            />
            {n.district} / {n.name}
          </span>
        ))}
      </div>
    </div>
  );
}
