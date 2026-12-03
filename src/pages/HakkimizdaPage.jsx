import { useState, useEffect } from "react";
import { useSiteData } from "../contexts/SiteDataContext";
import { fetchTeam, fetchMilestones } from "../api";
import { Helmet } from "react-helmet-async";
import { ArrowRight, Sparkles, TrendingUp, Award, Users, Mail, Phone, CheckCircle, Eye, Target, Monitor, User, Linkedin, Star, Zap, Briefcase } from "lucide-react";
import { TEAM, MILESTONES, ABOUT_FAQ } from "../fallbackData";
import { PageHeader, SectionTitle, FAQSection } from "../ortak";

function TeamRoster({ currentTeam }) {
            const TeamCard = ({ m, i }) => (
              <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:border-red-200 hover:shadow-xl transition-all group anim-fade flex flex-col" style={{ animationDelay: `${i * 60}ms` }}>
                <div className="aspect-square overflow-hidden relative">
                  <img src={m.image} alt={m.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(to right, rgba(220,38,38,0.12) 0%, transparent 60%)" }} />
                </div>
                <div className="p-4 flex flex-col flex-1">
                  <div className="flex-1">
                    <h3 className="font-display font-bold text-slate-900 text-sm leading-tight">{m.name}</h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">{m.role}</p>
                  </div>
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                    {m.email && <a href={`mailto:${m.email}`} title={m.email} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-red-50 flex items-center justify-center transition-colors">
                      <Mail className="w-3.5 h-3.5 text-slate-400 hover:text-red-500 transition-colors" />
                    </a>}
                    {m.role === "Yönetim Kurulu Başkanı" && m.phone && <a href={`tel:${m.phone}`} title={m.phone} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-red-50 flex items-center justify-center transition-colors">
                      <Phone className="w-3.5 h-3.5 text-slate-400 hover:text-red-500 transition-colors" />
                    </a>}
                    <a href={`https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(m.name)}`} target="_blank" rel="noopener noreferrer" title="LinkedIn" className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-blue-50 flex items-center justify-center transition-colors">
                      <Linkedin className="w-3.5 h-3.5 text-slate-400 hover:text-blue-600 transition-colors" />
                    </a>
                  </div>
                </div>
              </div>
            );
            // Gruplar sıraya göre değil role göre: denetim kurulu üyesi yönetim kartlarında tekrar görünmesin.
            const isDenetim = m => !!m.role && m.role.includes('Denetim');
            const digerleri = currentTeam.filter(m => !isDenetim(m));
            const hasBoardFlag = digerleri.some(m => m.isBoard);
            const yonetim = hasBoardFlag ? digerleri.filter(m => m.isBoard).slice(0, 3) : digerleri.slice(0, 3);
            const denetim = currentTeam.filter(isDenetim);
            const yurutme = digerleri.filter(m => !yonetim.includes(m));
            const cardWidth = "w-[calc(50%-10px)] sm:w-[calc(33.333%-14px)] md:w-[calc(25%-15px)]";
            return (
              <>
                <div className="sm:flex sm:justify-center sm:gap-5 hidden">
                  {[yonetim[0], yonetim[2], yonetim[1]].filter(Boolean).map((m, i) => <div key={m.name || i} className={cardWidth}><TeamCard m={m} i={i} /></div>)}
                </div>
                <div className="flex flex-col items-center gap-5 sm:hidden">
                  {yonetim[0] && <div className={cardWidth}><TeamCard m={yonetim[0]} i={0} /></div>}
                  <div className="flex justify-center gap-5 w-full flex-row-reverse">
                    {yonetim.slice(1).map((m, i) => <div key={m.name || i} className={cardWidth}><TeamCard m={m} i={i + 1} /></div>)}
                  </div>
                </div>
                {denetim.length > 0 && (
                  <div className="mt-16">
                    <SectionTitle badge="Ekibimiz" title="Denetim Kurulu" desc="Topluluğumuzun denetim kurulu üyeleri." />
                    <div className="flex justify-center gap-5 flex-wrap">
                      {denetim.map((m, i) => <div key={m.name || i} className={cardWidth}><TeamCard m={m} i={i + 3} /></div>)}
                    </div>
                  </div>
                )}
                <div className="mt-16">
                  <SectionTitle badge="Ekibimiz" title="Yürütme Kadromuz" desc="Koordinatörler ve takım direktörlerimiz." />
                  <div className="flex justify-center gap-5 flex-wrap">
                    {yurutme.map((m, i) => <div key={m.name || i} className={cardWidth}><TeamCard m={m} i={i + 5} /></div>)}
                  </div>
                </div>
              </>
            );
}

// Yeni kadro açıklanana kadar isim/fotoğraf yerine rol kartları gösterilir.
const ROSTER_ROLES = ["Yönetim Kurulu Başkanı", "Başkan Yardımcısı", "Genel Koordinatör", "Denetim Kurulu", "Medya ve IT Koordinatörü", "Etkinlik ve Organizasyon Koordinatörü", "Kurumsal İlişkiler Koordinatörü", "Üye İlişkileri Koordinatörü"];
function RosterSoon({ navigate }) {
  return (
    <div>
      <ul className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-5">
        {ROSTER_ROLES.map((r, i) => (
          <li key={r} className="bg-white rounded-2xl border border-gray-100 p-5 md:p-6 flex flex-col items-center text-center anim-fade" style={{ animationDelay: `${i * 50}ms` }}>
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center mb-4 ring-4 ring-slate-50" aria-hidden="true">
              <User className="w-7 h-7 md:w-8 md:h-8 text-slate-400" />
            </div>
            <p className="font-display font-bold text-slate-900 text-sm leading-snug">{r}</p>
            <span className="mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 text-[11px] font-display font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500" aria-hidden="true" /> Yakında
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-10 text-center">
        <button onClick={() => navigate("iletisim")} className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 border-2 border-red-200 text-red-600 hover:bg-red-50 text-sm font-display font-semibold rounded-xl transition-all">
          Ekibimize katılmak ister misin? <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
export default function HakkimizdaPage({ navigate }) {
  const { settings } = useSiteData();
  // Kişi adları/fotoğrafları yalnızca panelde "Ekibi sitede göster" açıkken görünür (team_public).
  const teamVisible = settings.team_public === 'true';
  const [apiTeam, setApiTeam] = useState(null);
  const [apiMilestones, setApiMilestones] = useState(null);

  useEffect(() => {
    if (!teamVisible) return;
    fetchTeam().then(d => Array.isArray(d) && d.length > 0 && setApiTeam(d.map(m => ({ name: m.name, role: m.role_title, image: m.image_path, phone: m.phone, email: m.email, isBoard: !!m.is_board })))).catch(() => {});
  }, [teamVisible]);

  useEffect(() => {
    fetchMilestones().then(d => Array.isArray(d) && d.length > 0 && setApiMilestones(d.map((m, i) => ({ year: m.year, title: m.title, text: m.description, icon: Star, color: MILESTONES[i]?.color || "from-red-500 to-rose-600" })))).catch(() => {});
  }, []);

  const currentTeam = apiTeam || TEAM;
  const showRoster = teamVisible && currentTeam.length > 0;
  const currentMilestones = apiMilestones || MILESTONES;

  return (
    <>
      <Helmet>
        <title>Hakkımızda | Akdeniz GKT</title>
        <meta name="description" content="Akdeniz Üniversitesi GKT'nin vizyonu, misyonu, yönetim kurulu ve 2002'den bugüne tarihçesi." />
        <link rel="canonical" href="https://akdenizgkt.com/hakkimizda" />
        <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Anasayfa","item":"https://akdenizgkt.com/"},{"@type":"ListItem","position":2,"name":"Hakkımızda","item":"https://akdenizgkt.com/hakkimizda"}]})}</script>
        <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"GKT kaç yıldır faaliyet gösteriyor?","acceptedAnswer":{"@type":"Answer","text":"2002 yılında kurulmuştur, 24 yılı aşkın deneyime sahiptir."}},{"@type":"Question","name":"GKT'nin vizyonu nedir?","acceptedAnswer":{"@type":"Answer","text":"Girişimci, akılcı, ilkeli ve sorumlu yaklaşımla Türkiye'nin önde gelen öğrenci topluluğu olmak."}},{"@type":"Question","name":"GKT'de hangi becerileri kazanabilirim?","acceptedAnswer":{"@type":"Answer","text":"Takım çalışması, proje yönetimi, liderlik, etkinlik organizasyonu, kurumsal iletişim, dijital pazarlama, grafik tasarım ve networking becerileri."}}]})}</script>
      </Helmet>
      <PageHeader icon={Users} badge="Hakkımızda" title="Biz Kimiz?" desc="2002 yılından bu yana Akdeniz Üniversitesi öğrencilerine hem akademik hem de iş yaşamlarına destek olmak, girişimcilik kültürünü yaymak ve sosyal sorumluluk alanında duyarlı bireyler yetiştirmek amacıyla faaliyet yürütüyoruz." />

      {/* Vision / Mission */}
      <section className="py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="p-8 rounded-2xl border border-gray-100 bg-slate-50 hover:border-red-200 transition-colors group">
              <div className="w-12 h-12 rounded-xl bg-red-100 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform"><Eye className="w-6 h-6 text-red-600" /></div>
              <h2 className="text-xl font-display font-bold text-slate-900 mb-3">Vizyonumuz</h2>
              <p className="text-slate-500 leading-relaxed text-sm">Girişimci, akılcı, ilkeli ve sorumlu yaklaşımımızla alışılmışın dışında Türkiye'nin önde gelen öğrenci topluluğu olmak.</p>
            </div>
            <div className="p-8 rounded-2xl border border-gray-100 bg-slate-50 hover:border-red-200 transition-colors group">
              <div className="w-12 h-12 rounded-xl bg-slate-200 flex items-center justify-center mb-5 group-hover:scale-110 transition-transform"><Target className="w-6 h-6 text-slate-600" /></div>
              <h2 className="text-xl font-display font-bold text-slate-900 mb-3">Misyonumuz</h2>
              <p className="text-slate-500 leading-relaxed text-sm">Girişimci ve yenilikçi ruha sahip, toplumsal değerlere bağlı, iyi eğitimli sosyal bireylerin yetişmesine ve her bir üyesinin networkünü, vizyonunu ve entelektüel sermayesini genişletmesine fırsat sağlamak ve öncülük etmek.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="py-20 md:py-28 bg-slate-50 bg-dots">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Ekibimiz" title="Yönetim Kadromuz" desc={showRoster ? "Topluluğumuzun yönetim kadrosunu tanıyın." : "Yeni dönem yönetim kadromuz yakında burada açıklanacak."} />
          {showRoster ? <TeamRoster currentTeam={currentTeam} /> : <RosterSoon navigate={navigate} />}
        </div>
      </section>

      {/* Timeline */}
      <section className="py-20 md:py-28 bg-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Yolculuğumuz" title="Tarihçe" desc="2002'den bugüne dönüm noktalarımız." />

          {/* Shared visual card renderer */}
          {(() => {
            const MilestoneCard = ({ m, i, size = "lg" }) => {
              const scenes = [
                /* 2002 - Kuruluş */
                <div className="w-full h-full bg-gradient-to-br from-red-50 to-rose-100 rounded-2xl overflow-hidden flex flex-col items-center justify-between py-[15%]">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-rose-300/50 rounded-full" />
                    <Sparkles className="w-4 h-4 text-amber-400/50" />
                    <div className="w-1.5 h-1.5 bg-red-300/40 rounded-full" />
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-red-200/30 flex items-center justify-center">
                    <Star className="w-8 h-8 text-red-400/70" />
                  </div>
                  <span className="font-display font-extrabold text-red-400/20 text-2xl">2002</span>
                </div>,
                // Developed by Mehmet Yiğit Kasap — https://www.linkedin.com/in/mehmet-yigit-kasap/
                /* 2012 - İlk Ulusal Zirve */
                <div className="w-full h-full bg-gradient-to-br from-amber-50 to-orange-100 rounded-2xl overflow-hidden flex flex-col items-center justify-between py-[15%]">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 bg-amber-300/50 rounded-full" />
                    <div className="w-1.5 h-1.5 bg-orange-300/40 rounded-full" />
                    <div className="w-2 h-2 bg-amber-400/30 rounded-full" />
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-amber-200/30 flex items-center justify-center">
                    <Award className="w-8 h-8 text-amber-500/70" />
                  </div>
                  <span className="font-display font-extrabold text-amber-400/20 text-2xl">500+</span>
                </div>,
                /* 2016 - Kariyer Günleri */
                <div className="w-full h-full bg-gradient-to-br from-emerald-50 to-teal-100 rounded-2xl overflow-hidden flex flex-col items-center justify-between py-[15%]">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-400/50" />
                    <div className="w-2 h-2 bg-teal-300/40 rounded-full" />
                    <CheckCircle className="w-3 h-3 text-teal-400/40" />
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-emerald-200/30 flex items-center justify-center">
                    <Briefcase className="w-8 h-8 text-emerald-500/70" />
                  </div>
                  <span className="font-display font-extrabold text-emerald-400/20 text-2xl">30+</span>
                </div>,
                /* 2020 - Dijital Dönüşüm */
                <div className="w-full h-full bg-gradient-to-br from-blue-50 to-indigo-100 rounded-2xl overflow-hidden flex flex-col items-center justify-between py-[15%]">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-1.5 bg-blue-300/30 rounded-full" />
                    <div className="w-5 h-1.5 bg-indigo-300/20 rounded-full" />
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-blue-200/30 flex items-center justify-center">
                    <Monitor className="w-8 h-8 text-blue-500/70" />
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 bg-blue-300/30 rounded-full" />
                    <div className="w-6 h-0.5 bg-blue-200/40" />
                    <div className="w-3 h-3 bg-indigo-300/30 rounded-full" />
                  </div>
                </div>,
                /* 2024 - Rekor Katılım */
                <div className="w-full h-full bg-gradient-to-br from-violet-50 to-purple-100 rounded-2xl overflow-hidden flex flex-col items-center justify-between py-[15%]">
                  <TrendingUp className="w-5 h-5 text-violet-400/40" />
                  <div className="w-14 h-14 rounded-2xl bg-violet-200/30 flex items-center justify-center">
                    <Users className="w-8 h-8 text-violet-500/70" />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <div className="w-3 h-4 bg-violet-300/30 rounded-t-sm" />
                    <div className="w-3 h-7 bg-violet-400/30 rounded-t-sm" />
                    <div className="w-3 h-10 bg-purple-400/40 rounded-t-sm" />
                    <div className="w-3 h-6 bg-purple-300/30 rounded-t-sm" />
                  </div>
                </div>,
                /* 2026 - Yeni Dönem */
                <div className="w-full h-full bg-gradient-to-br from-red-50 to-red-100 rounded-2xl overflow-hidden flex flex-col items-center justify-between py-[15%]">
                  <div className="flex items-center gap-3">
                    <Star className="w-3.5 h-3.5 text-red-300/40" />
                    <Sparkles className="w-4 h-4 text-rose-400/40" />
                    <Star className="w-3 h-3 text-red-300/30" />
                  </div>
                  <div className="w-14 h-14 rounded-2xl bg-red-200/30 flex items-center justify-center">
                    <Zap className="w-8 h-8 text-red-500/70" />
                  </div>
                  <span className="font-display font-extrabold text-red-400/20 text-2xl">GKT</span>
                </div>,
              ];
              return (
                <div className="flex flex-col items-center text-center anim-fade" style={{ animationDelay: `${i * 100}ms` }}>
                  <div className={`w-full ${size === "sm" ? "aspect-square" : "aspect-square"} mb-${size === "sm" ? "4" : "6"} group hover:scale-105 transition-transform cursor-default`}>
                    {scenes[i]}
                  </div>
                  <div className={`relative w-full flex items-center justify-center ${size === "sm" ? "mb-3" : "mb-5"}`}>
                    {size === "lg" && <div className={`absolute top-1/2 -translate-y-1/2 h-0.5 bg-red-200 ${i === 0 ? "left-1/2 right-0" : i === currentMilestones.length - 1 ? "left-0 right-1/2" : "left-0 right-0"}`} />}
                    <div className={`relative z-10 ${size === "sm" ? "w-8 h-8" : "w-10 h-10"} rounded-full bg-white border-[3px] border-red-500 flex items-center justify-center shadow-md`}>
                      <span className={`font-display font-extrabold text-red-500 ${size === "sm" ? "text-[10px]" : "text-xs"}`}>{i + 1}</span>
                    </div>
                  </div>
                  <h3 className={`${size === "sm" ? "text-xs" : "text-sm"} font-display font-bold text-slate-900`}>{m.title}</h3>
                  <p className={`${size === "sm" ? "text-[10px]" : "text-xs"} text-slate-400 mt-1.5 leading-relaxed`}>{m.text}</p>
                  <span className={`font-mono ${size === "sm" ? "text-[9px]" : "text-[10px]"} text-red-400 font-semibold mt-2`}>{m.year}</span>
                </div>
              );
            };
            return (
              <>
                {/* Desktop */}
                <div className="hidden lg:grid grid-cols-6 gap-6">
                  {currentMilestones.map((m, i) => <MilestoneCard key={m.year || i} m={m} i={i} size="lg" />)}
                </div>
                {/* Tablet */}
                <div className="hidden md:grid lg:hidden grid-cols-3 gap-6">
                  {currentMilestones.map((m, i) => <MilestoneCard key={m.year || i} m={m} i={i} size="md" />)}
                </div>
                {/* Mobile */}
                <div className="md:hidden">
                  <div className="flex gap-5 overflow-x-auto pb-4">
                    {currentMilestones.map((m, i) => (
                      <div key={m.year || i} className="shrink-0 w-44">
                        <MilestoneCard m={m} i={i} size="sm" />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 md:py-28 bg-white border-t border-gray-100">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="SSS" title="Sıkça Sorulan Sorular" />
          <FAQSection items={ABOUT_FAQ} />
        </div>
      </section>

      {/* CTA */}
      <section className="py-16 bg-slate-50 border-t border-gray-100 text-center">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <p className="text-2xl font-display font-bold text-slate-900">Bu Hikayenin Bir Parçası Ol</p>
          <p className="mt-2 text-slate-400 text-sm">Kariyerine yatırım yapmanın tam zamanı.</p>
          <button onClick={() => navigate("iletisim")} className="mt-6 inline-flex items-center gap-2 px-7 py-3 bg-red-500 hover:bg-red-600 text-white font-display font-semibold rounded-xl shadow-lg shadow-red-500/25 transition-all">
            Sen de GKT'li Ol <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE: ETKİNLİKLER
   ══════════════════════════════════════════════════════════════ */
