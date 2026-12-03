import { useState, useEffect } from "react";
import { fetchRaffles } from "../api";
import { Helmet } from "react-helmet-async";
import { CalendarDays, Gift, Trophy } from "lucide-react";
import { PageHeader, NotFoundPage } from "../ortak";

export default function HediyePage({ active, navigate }) {
  const [raffles, setRaffles] = useState(null);

  useEffect(() => {
    if (!active) return;
    fetchRaffles().then(d => setRaffles(Array.isArray(d) ? d : [])).catch(() => setRaffles([]));
  }, [active]);

  // Page is gated by the admin toggle — hide it completely when disabled
  // so direct URL visits return a 404 rather than a dormant route.
  if (!active) return <NotFoundPage navigate={navigate} />;

  const formatDate = (iso) => {
    if (!iso) return '';
    try {
      const d = new Date(iso + 'T00:00:00');
      if (isNaN(d.getTime())) return '';
      const months = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
      return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
    } catch { return ''; }
  };

  return (
    <>
      <Helmet>
        <title>Hediye Kurası | Akdeniz GKT</title>
        <meta name="description" content="Akdeniz GKT etkinliklerinde yapılan hediye kuralarının sonuçları." />
        <meta name="robots" content="noindex" />
      </Helmet>
      <PageHeader icon={Gift} badge="Hediye Kurası" title="Hediye Kurası Sonuçları" desc="Etkinliklerimizde katılımcılar arasında yapılan hediye kuralarının sonuçları." />

      <section className="py-16 md:py-24 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          {raffles === null ? (
            <div className="flex items-center justify-center py-16"><div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" /></div>
          ) : raffles.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center max-w-2xl mx-auto">
              <Gift className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="text-lg font-display font-bold text-slate-700 mb-1">Henüz sonuç yok</h3>
              <p className="text-sm text-slate-500">Etkinliklerimizdeki hediye kurası sonuçları burada paylaşılır.</p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {raffles.map((r, i) => (
                <div key={r.id} className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:border-red-200 hover:shadow-xl hover:shadow-red-500/5 transition-all anim-fade flex flex-col" style={{ animationDelay: `${i * 80}ms` }}>
                  <div className={`${r.image_path ? "aspect-[4/5]" : "h-28"} overflow-hidden bg-slate-50 relative`}>
                    {r.image_path ? (
                      <img src={r.image_path} alt={r.name} loading="lazy" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center">
                        <Trophy className="w-10 h-10 text-white/80" aria-hidden="true" />
                      </div>
                    )}
                    {r.raffle_date && (
                      <span className="absolute top-3 right-3 inline-flex items-center gap-1 px-2.5 py-1 bg-white/90 backdrop-blur rounded-full text-xs text-slate-700 font-display font-bold shadow-sm">
                        <CalendarDays className="w-3 h-3" /> {formatDate(r.raffle_date)}
                      </span>
                    )}
                  </div>
                  <div className="p-5 flex flex-col flex-1">
                    <h3 className="font-display font-bold text-slate-900 text-base leading-snug">{r.name}</h3>
                    {r.prize && (
                      <p className="text-sm text-slate-500 mt-2">
                        <span className="font-semibold text-slate-700">Hediye:</span> {r.prize}
                      </p>
                    )}
                    {r.winner_name && (() => {
                      const winList = r.winner_name.split(/\r?\n+/).map(s => s.trim()).filter(Boolean);
                      if (winList.length === 0) return null;
                      return (
                        <div className="mt-3 pt-3 border-t border-gray-100 flex items-start gap-2">
                          <div className="w-8 h-8 rounded-full bg-red-50 flex items-center justify-center shrink-0 mt-0.5">
                            <Trophy className="w-4 h-4 text-red-500" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs text-slate-500 font-display font-semibold uppercase tracking-wider">
                              {winList.length > 1 ? `Kazananlar (${winList.length})` : 'Kazanan'}
                            </p>
                            {winList.length === 1 ? (
                              <p className="text-sm text-red-600 font-display font-bold truncate">{winList[0]}</p>
                            ) : (
                              <ul className="mt-0.5 space-y-0.5">
                                {winList.map((w, idx) => (
                                  <li key={idx} className="text-sm text-red-600 font-display font-bold truncate flex items-baseline gap-1.5">
                                    <span className="text-xs text-slate-500 tabular-nums shrink-0">{idx + 1}.</span>
                                    <span className="truncate">{w}</span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
