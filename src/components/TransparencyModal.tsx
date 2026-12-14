import { Database, FlaskConical, Shield, X } from 'lucide-react';

export function TransparencyModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-emerald-500/30 bg-white p-6 shadow-2xl dark:bg-[#062319] dark:text-emerald-50">
        <div className="flex items-start justify-between gap-3 border-b border-emerald-950/10 pb-3 dark:border-emerald-400/15">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">
                Veri Şeffaflığı ve COP 31 Metodolojisi
              </h2>
              <p className="text-xs text-emerald-900/65 dark:text-emerald-200/65">
                Gerçek meteorolojik gözlemler ile kentsel simülasyonların açık ayrımı
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 hover:bg-emerald-500/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs leading-relaxed">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-emerald-800 dark:text-emerald-300">
              <Database className="h-4 w-4" />
              <span>1. Gerçek Zamanlı ve Tarihsel İklim Verileri (Canlı API)</span>
            </div>
            <p>
              Anlık sıcaklık, hissedilen sıcaklık, nem, rüzgar hızı ve yönü, 7 günlük hava tahmini,
              Ventusky tarzı İstanbul atmosfer rüzgar ızgarası (42 koordinat noktası) ve 7–365 günlük
              geçmiş yağış/sıcaklık zaman serileri <b>Open-Meteo (ECMWF / ICON ve ERA5 Reanalysis)</b>{' '}
              servislerinden canlı olarak çekilir. Her ilgili kartta kaynak adı ve son gözlem
              tarih/saati gösterilir.
            </p>
          </div>

          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5">
            <div className="mb-1 flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
              <FlaskConical className="h-4 w-4" />
              <span>2. Simülasyon ve Risk Modellemesi (İklim Kalkanı Risk Motoru v1.0)</span>
            </div>
            <p>
              Belediye/kurum düzeyindeki canlı mahalle sensör akışları kamuya açık tekil API olarak
              yayınlanmadığından; mahalle yeşil alan oranı, geçirimsiz zemin yüzdesi, dere yatağı
              taşkın hassasiyeti, yapı kırılganlığı, 0–100 risk puanları, Yapay Zekâ mühendislik
              planları ve Yeşil Yatırım Simülatörü çıktıları <b>açıkça “Simülasyon / Risk Modeli”</b>{' '}
              olarak etiketlenir ve asla gerçek ölçüm gibi sunulmaz.
            </p>
          </div>

          <div className="rounded-xl bg-emerald-950/[0.04] p-3.5 dark:bg-emerald-950/60">
            <div className="font-bold text-emerald-950 dark:text-white">
              0–100 İklim Risk Puanı Formülü
            </div>
            <p className="mt-1 font-mono-tech text-[11px] text-emerald-800 dark:text-emerald-300">
              Risk = 0.30 × Sıcaklık + 0.35 × Sel/Yağış + 0.20 × Yeşil Alan Açığı + 0.15 × Deprem/Altyapı
            </p>
            <p className="mt-1 text-[11px] opacity-80">
              Eşikler: 0–34.9 Yeşil (Düşük Risk) • 35.0–66.9 Turuncu (Orta Risk) • 67.0–100 Kırmızı (Yüksek Risk)
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 dark:bg-emerald-500 dark:text-emerald-950"
          >
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
}
