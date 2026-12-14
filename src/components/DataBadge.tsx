import { Database, FlaskConical } from 'lucide-react';

interface DataBadgeProps {
  source: 'real' | 'simulation';
  label?: string;
  timestamp?: string;
  compact?: boolean;
}

export function DataBadge({ source, label, timestamp, compact = false }: DataBadgeProps) {
  if (source === 'real') {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/12 font-medium text-emerald-700 dark:text-emerald-300 ${
          compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
        }`}
        title={timestamp ? `Gözlem / Güncelleme: ${timestamp}` : 'Gerçek zamanlı meteoroloji verisi'}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
        <Database className="h-3 w-3 shrink-0" />
        <span>{label ?? 'Gerçek Veri • Open-Meteo'}</span>
        {timestamp && !compact && (
          <span className="opacity-75 font-mono-tech text-[10px]">• {timestamp}</span>
        )}
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 font-medium text-amber-800 dark:text-amber-300 ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
      title="Bu gösterge yerel simülasyon ve risk modeline dayanmaktadır"
    >
      <FlaskConical className="h-3 w-3 shrink-0" />
      <span>{label ?? 'Simülasyon / Risk Modeli'}</span>
    </span>
  );
}
