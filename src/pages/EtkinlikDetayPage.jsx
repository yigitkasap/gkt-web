// Etkinliğin kendi sayfası: /etkinlikler/<slug>
// Yapılandırılmış veri (Event şeması) sunucuda üretilir (server/seo.js); burada başlık/açıklama/canonical var.
import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, CalendarDays, MapPin, Tag, Loader2, CalendarX } from "lucide-react";
import { fetchEventBySlug, fetchEvents } from "../api";
import { EventIllustration } from "../illustrations";
import { trTarih, etkinlikAlt } from "../ortak";

const SITE = "https://akdenizgkt.com";

export default function EtkinlikDetayPage() {
  const { slug } = useParams();
  const [ev, setEv] = useState(undefined);   // undefined: yükleniyor, null: bulunamadı
  const [others, setOthers] = useState([]);

  useEffect(() => {
    let iptal = false;
    setEv(undefined);
    fetchEventBySlug(slug).then(e => {
      if (iptal) return;
      setEv(e || null);
      if (e) fetchEvents().then(list => { if (!iptal && Array.isArray(list)) setOthers(list.filter(o => o.id !== e.id && o.slug).slice(0, 3)); });
    });
    return () => { iptal = true; };
  }, [slug]);

  if (ev === undefined) return (
    <div className="min-h-[60vh] flex items-center justify-center" aria-busy="true">
      <Loader2 className="w-8 h-8 text-red-500 animate-spin" />
    </div>
  );

  if (!ev) return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-6 text-center">
      <Helmet><title>Etkinlik bulunamadı | Akdeniz GKT</title><meta name="robots" content="noindex" /></Helmet>
      <CalendarX className="w-14 h-14 text-slate-200" />
      <h1 className="text-xl font-display font-bold text-slate-800">Etkinlik bulunamadı</h1>
      <Link to="/etkinlikler" className="text-red-500 hover:text-red-600 text-sm font-medium no-underline">← Tüm etkinlikler</Link>
    </div>
  );

  const tarih = trTarih(ev.date);
  const url = `${SITE}/etkinlikler/${ev.slug}`;
  const aciklama = (ev.description || `${ev.title}: ${[tarih, ev.location].filter(Boolean).join(", ")}. Akdeniz GKT etkinliği.`).replace(/\s+/g, " ").slice(0, 160);
  const gorsel = ev.image_path ? `${SITE}${ev.image_path}` : `${SITE}/assets/og/gkt-og.jpg`;

  return (
    <>
      <Helmet>
        <title>{`${ev.title}${tarih ? ` (${tarih})` : ""} | Akdeniz GKT`}</title>
        <meta name="description" content={aciklama} />
        <link rel="canonical" href={url} />
        <meta property="og:title" content={ev.title} />
        <meta property="og:description" content={aciklama} />
        <meta property="og:image" content={gorsel} />
        <meta property="og:url" content={url} />
        <meta name="twitter:card" content="summary_large_image" />
      </Helmet>

      <article className="bg-white">
        <div className="max-w-6xl mx-auto px-6 sm:px-10 lg:px-16 py-10 md:py-16">
          <nav aria-label="Konum" className="text-xs text-slate-400 mb-8 flex items-center gap-1.5 flex-wrap">
            <Link to="/" className="hover:text-red-500 no-underline text-slate-400">Anasayfa</Link><span>/</span>
            <Link to="/etkinlikler" className="hover:text-red-500 no-underline text-slate-400">Etkinlikler</Link><span>/</span>
            <span className="text-slate-600 line-clamp-1">{ev.title}</span>
          </nav>

          <div className="grid md:grid-cols-5 gap-8 md:gap-12 items-start">
            <div className="md:col-span-2">
              {ev.image_path ? (
                <img src={ev.image_path} alt={etkinlikAlt(ev)} fetchpriority="high" className="w-full h-auto rounded-2xl border border-gray-100 shadow-sm" />
              ) : (
                <div className={`aspect-[4/5] rounded-2xl bg-gradient-to-br ${ev.color || "from-red-500 to-rose-600"} flex items-center justify-center overflow-hidden`}>
                  <EventIllustration category={ev.category} title={ev.title} />
                </div>
              )}
            </div>

            <div className="md:col-span-3">
              {ev.category && <span className="inline-block px-2.5 py-0.5 bg-red-50 text-red-600 rounded-full text-xs font-display font-bold mb-4">{ev.category}</span>}
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-display font-extrabold text-slate-900 leading-tight">{ev.title}</h1>
              <ul className="mt-6 space-y-2.5 text-sm text-slate-600">
                {tarih && <li className="flex items-center gap-2.5"><CalendarDays className="w-4 h-4 text-red-500 shrink-0" /> <time dateTime={String(ev.date).slice(0, 10)}>{tarih}</time></li>}
                {ev.location && <li className="flex items-center gap-2.5"><MapPin className="w-4 h-4 text-red-500 shrink-0" /> {ev.location}</li>}
                <li className="flex items-center gap-2.5"><Tag className="w-4 h-4 text-red-500 shrink-0" /> Düzenleyen: Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu</li>
              </ul>
              {ev.description && <div className="mt-8 text-[15px] leading-relaxed text-slate-600 whitespace-pre-line">{ev.description}</div>}
              <Link to="/etkinlikler" className="inline-flex items-center gap-1.5 mt-10 text-sm text-slate-500 hover:text-red-500 transition-colors no-underline">
                <ArrowLeft className="w-4 h-4" /> Tüm etkinlikler
              </Link>
            </div>
          </div>
        </div>

        {others.length > 0 && (
          <section className="bg-slate-50 border-t border-gray-100">
            <div className="max-w-6xl mx-auto px-6 sm:px-10 lg:px-16 py-12">
              <h2 className="text-lg font-display font-bold text-slate-900 mb-5">Diğer etkinlikler</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {others.map(o => (
                  <Link key={o.id} to={`/etkinlikler/${o.slug}`} className="group flex gap-3 p-3 bg-white rounded-xl border border-gray-100 hover:border-red-200 transition-all no-underline">
                    <div className={`w-16 h-16 shrink-0 rounded-lg overflow-hidden bg-gradient-to-br ${o.color || "from-slate-100 to-slate-200"}`}>
                      {o.image_path && <img src={o.image_path} alt="" loading="lazy" className="w-full h-full object-cover" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-display font-bold text-slate-900 group-hover:text-red-600 line-clamp-2">{o.title}</p>
                      <p className="text-xs text-slate-400 mt-1">{trTarih(o.date)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}
      </article>
    </>
  );
}
