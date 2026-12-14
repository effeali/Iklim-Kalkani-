import { useState } from 'react';
import type { AIResiliencePlan } from '../types/climate';

interface BlueprintHotspot {
  id: string;
  title: string;
  detail: string;
  x: number;
  y: number;
}

export function EngineeringBlueprint({ plan }: { plan: AIResiliencePlan }) {
  const [selectedHotspot, setSelectedHotspot] = useState<string | null>(null);

  const hotspotsByType: Record<AIResiliencePlan['plan_type'], BlueprintHotspot[]> = {
    drainage_plan: [
      {
        id: 'bioswale',
        title: 'Biyolojik Hendek (Yağmur Bahçesi)',
        detail: 'Yol kenarı yüzey akışını yakalar, ilk %35 kirletici yükünü toprak katmanında süzer.',
        x: 90,
        y: 122,
      },
      {
        id: 'permeable',
        title: 'Geçirgen Kaldırım & Sünger Asfalt',
        detail: `Hedef geçirgenlik dönüşümü ile suyu doğrudan alt çakıl rezervine sızdırır.`,
        x: 215,
        y: 122,
      },
      {
        id: 'collector',
        title: 'DN 1200 Ayrık Yağmur Suyu Kolektörü',
        detail: 'Atık sudan tamamen ayrılmış yüksek debili HDPE kolektör taşkın geri tepmesini önler.',
        x: 195,
        y: 198,
      },
      {
        id: 'tank',
        title: 'Yeraltı Modüler Tutma Tankı & IoT Vana',
        detail: 'Pik yağış anında suyu depolar; yağış sonrası sulama ve temizlik için geri kazandırır.',
        x: 375,
        y: 195,
      },
    ],
    urban_renewal_plan: [
      {
        id: 'seismic-block',
        title: 'Sismik İzolatörlü İklim-Pozitif Ada',
        detail: 'Bitişik nizam yerine geniş iç avlu bırakan, yönetmeliğe tam uyumlu güvenli yapı adası.',
        x: 92,
        y: 86,
      },
      {
        id: 'corridor',
        title: '18 m Ağaçlı Acil Tahliye Bulvarı',
        detail: 'Afet sonrası enkaz altında kapanmayan kesintisiz itfaiye, ambulans ve tahliye aksı.',
        x: 230,
        y: 135,
      },
      {
        id: 'plaza',
        title: 'Geçirgen Afet Toplanma & Sünger Parkı',
        detail: 'Günlük yaşamda yeşil park, acil durumda güvenli toplanma alanı ve yağmur tutma zemini.',
        x: 372,
        y: 112,
      },
      {
        id: 'microgrid',
        title: '72 Saatlik Güneş + Batarya Mikro Şebeke',
        detail: 'Şebeke kesilse bile haberleşme, aydınlatma ve su pompalarını çalıştıran bağımsız enerji.',
        x: 372,
        y: 190,
      },
    ],
    cooling_corridor_plan: [
      {
        id: 'cool-roof',
        title: 'Yüksek Albedo Serin Çatı + Güneş Paneli',
        detail: 'Güneş ışınımını %75 yansıtarak çatı yüzey sıcaklığını 12-18°C düşürür.',
        x: 92,
        y: 66,
      },
      {
        id: 'canopy',
        title: 'Kesintisiz Gölge Ağaç Kanopisi',
        detail: 'Sıcak yaz günlerinde yaya yolunda hissedilen sıcaklığı 3°C’ye kadar azaltır.',
        x: 225,
        y: 102,
      },
      {
        id: 'wind-corridor',
        title: 'Poyraz Rüzgar Koridoru',
        detail: 'Açık sokak geometrisiyle kuzeydoğu esintisini mahalle içine taşıyarak gece soğumasını hızlandırır.',
        x: 345,
        y: 88,
      },
      {
        id: 'pocket-park',
        title: 'Miyawaki Mikro-Orman & Su Noktası',
        detail: 'Dar parsellerde hızlı büyüyen yerel türlerle yüksek buharlaşma soğutması sağlar.',
        x: 355,
        y: 162,
      },
    ],
  };

  const hotspots = hotspotsByType[plan.plan_type];
  const activeSpot = hotspots.find((h) => h.id === selectedHotspot) ?? hotspots[0];

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-[#041a12] p-3.5 text-emerald-50 shadow-inner">
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
        <span className="font-mono-tech font-semibold uppercase tracking-wider text-emerald-300">
          TEKNİK VAZİYET & KESİT ŞEMASI (ETKİLEŞİMLİ)
        </span>
        <span className="rounded-md bg-emerald-500/20 px-2 py-0.5 text-emerald-300">
          Düğümlere tıklayın
        </span>
      </div>

      <svg viewBox="0 0 460 240" className="w-full rounded-xl bg-[#03130d] ring-1 ring-emerald-500/20">
        {/* Mühendislik ızgara arka planı */}
        <defs>
          <pattern id="blueprintGrid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path
              d="M 20 0 L 0 0 0 20"
              fill="none"
              stroke="rgba(52, 211, 153, 0.08)"
              strokeWidth="0.8"
            />
          </pattern>
        </defs>
        <rect width="460" height="240" fill="url(#blueprintGrid)" />

        {plan.plan_type === 'drainage_plan' && (
          <g>
            {/* Zemin çizgisi */}
            <rect x="20" y="130" width="420" height="90" fill="rgba(16, 185, 129, 0.06)" />
            <line x1="20" y1="130" x2="440" y2="130" stroke="#34d399" strokeWidth="2" />
            {/* Biyolojik hendek çukuru */}
            <path d="M 55 130 Q 90 148 125 130" fill="rgba(16,185,129,0.28)" stroke="#10b981" strokeWidth="2" />
            <circle cx="82" cy="116" r="10" fill="#10b981" fillOpacity="0.6" />
            <circle cx="98" cy="112" r="12" fill="#059669" fillOpacity="0.7" />
            {/* Geçirgen cadde */}
            <rect x="145" y="124" width="145" height="10" rx="2" fill="#38bdf8" fillOpacity="0.35" stroke="#38bdf8" strokeDasharray="4 2" />
            {/* Düşey yağmur süzülme okları */}
            <path d="M 180 138 L 180 175 M 220 138 L 220 175 M 255 138 L 255 175" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="3 2" />
            {/* DN 1200 Kolektör borusu */}
            <rect x="75" y="185" width="235" height="24" rx="12" fill="rgba(14,165,233,0.28)" stroke="#38bdf8" strokeWidth="2" />
            <text x="192" y="201" textAnchor="middle" fill="#e0f2fe" fontSize="9.5" fontWeight="700">
              AYRIK YAĞMUR SUYU KOLEKTÖRÜ (DN 1200)
            </text>
            {/* Yeraltı modüler tutma tankı */}
            <rect x="325" y="162" width="102" height="54" rx="6" fill="rgba(16,185,129,0.22)" stroke="#34d399" strokeWidth="2" />
            <rect x="328" y="188" width="96" height="25" rx="3" fill="rgba(56,189,248,0.45)" />
            <text x="376" y="179" textAnchor="middle" fill="#a7f3d0" fontSize="9" fontWeight="700">
              TUTMA TANKI
            </text>
          </g>
        )}

        {plan.plan_type === 'urban_renewal_plan' && (
          <g>
            {/* Yeni sismik ada */}
            <rect x="36" y="42" width="120" height="156" rx="10" fill="rgba(16,185,129,0.12)" stroke="#34d399" strokeWidth="1.8" />
            <rect x="52" y="56" width="38" height="48" rx="4" fill="#10b981" fillOpacity="0.45" stroke="#6ee7b7" />
            <rect x="102" y="56" width="38" height="48" rx="4" fill="#10b981" fillOpacity="0.45" stroke="#6ee7b7" />
            <rect x="52" y="120" width="88" height="58" rx="6" fill="rgba(52,211,153,0.22)" stroke="#34d399" strokeDasharray="3 3" />
            <text x="96" y="152" textAnchor="middle" fill="#d1fae5" fontSize="8.5" fontWeight="700">
              YEŞİL İÇ AVLU
            </text>
            {/* 18m Acil tahliye bulvarı */}
            <rect x="182" y="25" width="96" height="190" fill="rgba(249,115,22,0.14)" stroke="#fb923c" strokeWidth="1.5" strokeDasharray="5 3" />
            <line x1="230" y1="30" x2="230" y2="210" stroke="#fdba74" strokeWidth="2" strokeDasharray="8 6" />
            <text x="230" y="205" textAnchor="middle" fill="#fed7aa" fontSize="8.5" fontWeight="700">
              18m TAHLİYE AKSI
            </text>
            {/* Afet toplanma parkı & mikro şebeke */}
            <rect x="302" y="42" width="132" height="106" rx="14" fill="rgba(16,185,129,0.25)" stroke="#10b981" strokeWidth="2" />
            <text x="368" y="96" textAnchor="middle" fill="#ecfdf5" fontSize="9.5" fontWeight="700">
              SÜNGER TOPLANMA
            </text>
            <text x="368" y="109" textAnchor="middle" fill="#a7f3d0" fontSize="9.5" fontWeight="700">
              MEYDANI
            </text>
            <rect x="310" y="164" width="116" height="42" rx="8" fill="rgba(250,204,21,0.16)" stroke="#facc15" strokeWidth="1.5" />
            <text x="368" y="188" textAnchor="middle" fill="#fef08a" fontSize="9" fontWeight="700">
              SOLAR MİKRO ŞEBEKE
            </text>
          </g>
        )}

        {plan.plan_type === 'cooling_corridor_plan' && (
          <g>
            {/* Bina ve yüksek albedo serin çatı */}
            <rect x="42" y="72" width="102" height="118" rx="4" fill="rgba(148,163,184,0.22)" stroke="#94a3b8" strokeWidth="1.5" />
            <rect x="40" y="64" width="106" height="10" rx="2" fill="#f8fafc" stroke="#38bdf8" strokeWidth="1.5" />
            <text x="93" y="134" textAnchor="middle" fill="#e2e8f0" fontSize="9" fontWeight="700">
              SERİN ÇATILI YAPI
            </text>
            {/* Zemin ve ağaç kanopisi */}
            <line x1="24" y1="190" x2="436" y2="190" stroke="#34d399" strokeWidth="2" />
            {[180, 225, 270].map((tx) => (
              <g key={tx}>
                <line x1={tx} y1="190" x2={tx} y2="132" stroke="#92400e" strokeWidth="4" />
                <circle cx={tx} cy="116" r="22" fill="#10b981" fillOpacity="0.58" stroke="#6ee7b7" />
              </g>
            ))}
            {/* Rüzgar koridoru okları */}
            <path d="M 285 68 Q 345 55 415 68" fill="none" stroke="#38bdf8" strokeWidth="2.2" strokeDasharray="5 3" />
            <path d="M 295 92 Q 355 79 425 92" fill="none" stroke="#34d399" strokeWidth="2.2" />
            <text x="355" y="48" textAnchor="middle" fill="#7dd3fc" fontSize="9" fontWeight="700">
              POYRAZ RÜZGAR KORİDORU (-2.8°C)
            </text>
            {/* Mikro orman cebi */}
            <rect x="315" y="152" width="105" height="38" rx="8" fill="rgba(16,185,129,0.28)" stroke="#10b981" strokeWidth="1.6" />
            <text x="367" y="175" textAnchor="middle" fill="#d1fae5" fontSize="9" fontWeight="700">
              MİKRO-ORMAN CEBİ
            </text>
          </g>
        )}

        {/* Etkileşimli sıcak noktalar */}
        {hotspots.map((spot, idx) => {
          const isSelected = activeSpot.id === spot.id;
          return (
            <g
              key={spot.id}
              onClick={() => setSelectedHotspot(spot.id)}
              className="cursor-pointer"
            >
              <circle
                cx={spot.x}
                cy={spot.y}
                r={isSelected ? 14 : 11}
                fill={isSelected ? '#10b981' : '#064e3b'}
                stroke="#ffffff"
                strokeWidth={isSelected ? 2.5 : 1.5}
              />
              <text
                x={spot.x}
                y={spot.y + 3.5}
                textAnchor="middle"
                fill="#ffffff"
                fontSize="10"
                fontWeight="800"
              >
                {idx + 1}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Seçili Mühendislik Düğümü Açıklaması */}
      <div className="mt-2.5 rounded-xl border border-emerald-500/25 bg-emerald-950/60 p-2.5">
        <div className="text-xs font-bold text-emerald-300">{activeSpot.title}</div>
        <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-100/85">
          {activeSpot.detail}
        </p>
      </div>
    </div>
  );
}
