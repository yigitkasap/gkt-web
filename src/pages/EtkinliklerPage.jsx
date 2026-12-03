import { useState, useEffect } from "react";
import { fetchEvents, fetchActivities } from "../api";
import { Helmet } from "react-helmet-async";
import { CalendarDays, MapPin, Clock } from "lucide-react";
import { ACTIVITIES, EVENTS_PAST, getIcon } from "../fallbackData";
import { EventIllustration } from "../illustrations";
import { CardSkeleton, UpcomingEmpty, PageHeader, SectionTitle, trTarih, etkinlikAlt } from "../ortak";
import { Link } from "react-router-dom";

export default function EtkinliklerPage() {
  const [apiActivities, setApiActivities] = useState(null);
  const [apiUpcoming, setApiUpcoming] = useState(null);
  const [apiPast, setApiPast] = useState(null);

  useEffect(() => {
    fetchActivities().then(d => Array.isArray(d) && d.length > 0 && setApiActivities(d.map(a => ({ ...a, icon: getIcon(a.icon_name), image: a.image_path, desc: a.description })))).catch(() => {});
    fetchEvents('upcoming=1').then(d => setApiUpcoming(Array.isArray(d) ? d : [])).catch(() => setApiUpcoming([]));
    fetchEvents('upcoming=0').then(d => Array.isArray(d) && d.length > 0 && setApiPast(d)).catch(() => {});
  }, []);

  const etkinlikActivities = apiActivities || ACTIVITIES;
  const upcomingEvents = apiUpcoming || [];
  const pastEvents = apiPast || EVENTS_PAST;

  return (
    <>
      <Helmet>
        <title>Etkinlikler | Akdeniz GKT</title>
        <meta name="description" content="Kariyer günleri, teknik geziler, girişimcilik zirveleri ve daha fazlası. GKT etkinlik takvimi." />
        <link rel="canonical" href="https://akdenizgkt.com/etkinlikler" />
      </Helmet>
      <PageHeader icon={CalendarDays} badge="Etkinlikler" title="Etkinliklerimiz" desc="Ulusal zirvelerden kariyer günlerine, teknik gezilerden sosyal sorumluluk projelerine tüm etkinliklerimiz." />

      {/* Developed by Mehmet Yiğit Kasap — https://www.linkedin.com/in/mehmet-yigit-kasap/ */}
      {/* Upcoming Events */}
      <section className="py-20 md:py-28 bg-slate-50 border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Yaklaşan" title="Yaklaşan Etkinlikler" align="left" />
          <div className="grid md:grid-cols-3 gap-5">
            {apiUpcoming === null && [0, 1, 2].map(i => <CardSkeleton key={i} />)}
            {apiUpcoming?.length === 0 && <UpcomingEmpty />}
            {upcomingEvents.map((ev, i) => { const Kart = ev.slug ? Link : "div"; return (
              <Kart {...(ev.slug ? { to: `/etkinlikler/${ev.slug}` } : {})} key={ev.id || ev.title || i} className="block no-underline bg-white rounded-2xl border border-gray-100 overflow-hidden hover:border-red-200 hover:shadow-xl hover:shadow-red-500/5 transition-all anim-fade" style={{ animationDelay: `${i * 100}ms` }}>
                <div className={`h-44 bg-gradient-to-br ${ev.color || 'from-red-500 to-rose-600'} flex items-center justify-center relative overflow-hidden`}>
                  {ev.image_path ? <img src={ev.image_path} alt={etkinlikAlt(ev)} loading="lazy" className="w-full h-full object-cover" /> : <EventIllustration category={ev.cat || ev.category} title={ev.title} />}
                  <div className="absolute bottom-3 left-4"><span className="px-2 py-0.5 bg-white/25 rounded-full text-[10px] font-display font-bold text-white">{ev.cat || ev.category}</span></div>
                </div>
                <div className="p-5">
                  <h3 className="font-display font-bold text-slate-900 text-sm">{ev.title}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">{ev.desc || ev.description}</p>
                  <div className="flex items-center gap-3 mt-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1"><CalendarDays className="w-3 h-3" /> {trTarih(ev.date)}</span>
                    {(ev.loc || ev.location) && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {ev.loc || ev.location}</span>}
                  </div>
                </div>
              </Kart>
            ); })}
          </div>
        </div>
      </section>

      {/* Activity Showcase */}
      <section className="py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Neler Yapıyoruz" title="Etkinlik Alanlarımız" desc="Her biri farklı bir deneyim sunan etkinliklerimiz ile kampüsün nabzını tutuyoruz." />
          <div className="space-y-8">
            {etkinlikActivities.map((a, i) => (
              <div key={a.title || i} className={`group grid md:grid-cols-2 gap-6 items-center rounded-2xl border border-gray-100 overflow-hidden bg-white hover:border-red-200 hover:shadow-lg transition-all anim-fade ${i % 2 === 1 ? "md:direction-rtl" : ""}`} style={{ animationDelay: `${i * 60}ms` }}>
                <div className={`${i % 2 === 1 ? "md:order-2" : ""}`}>
                  {a.image ? (
                    <div className="relative h-64 md:h-72 overflow-hidden">
                      <img src={a.image} alt={a.title} loading="lazy" className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
                    </div>
                  ) : (
                    <div className="h-64 md:h-72 bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center">
                      <a.icon className="w-16 h-16 text-red-200" />
                    </div>
                  )}
                </div>
                <div className={`p-6 md:p-8 ${i % 2 === 1 ? "md:order-1" : ""}`}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center">
                      <a.icon className="w-5 h-5 text-red-500" />
                    </div>
                    <h3 className="text-lg font-display font-bold text-slate-900">{a.title}</h3>
                  </div>
                  <p className="text-sm text-slate-500 leading-relaxed">{a.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 md:py-28 bg-white border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Arşiv" title="Geçmiş Etkinlikler" align="left" />
          <div className="space-y-4">
            {pastEvents.map((ev, i) => { const Kart = ev.slug ? Link : "div"; return (
              <Kart {...(ev.slug ? { to: `/etkinlikler/${ev.slug}` } : {})} key={ev.id || ev.title || i} className="no-underline flex items-start gap-5 p-5 rounded-2xl border border-gray-100 bg-white hover:border-red-200 hover:shadow-md transition-all anim-fade" style={{ animationDelay: `${i * 80}ms` }}>
                <div className={`shrink-0 w-14 h-14 rounded-xl bg-gradient-to-br ${ev.color || 'from-slate-100 to-slate-200'} flex items-center justify-center overflow-hidden`}>
                  {ev.image_path ? <img src={ev.image_path} alt={etkinlikAlt(ev)} loading="lazy" className="w-full h-full object-cover" /> : <Clock className="w-5 h-5 text-white/60" />}
                </div>
                <div className="flex-1">
                  <span className="text-xs text-slate-400">{trTarih(ev.date)}{(ev.location || ev.loc) ? ` · ${ev.location || ev.loc}` : ""}</span>
                  <h4 className="font-display font-bold text-slate-900 text-sm mt-0.5">{ev.title}</h4>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-1">{ev.desc || ev.description}</p>
                </div>
              </Kart>
            ); })}
          </div>
        </div>
      </section>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE: DEPARTMANLAR
   ══════════════════════════════════════════════════════════════ */
