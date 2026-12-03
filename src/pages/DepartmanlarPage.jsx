import { useState, useEffect } from "react";
import { useSiteData } from "../contexts/SiteDataContext";
import { fetchTeam } from "../api";
import { Helmet } from "react-helmet-async";
import { Users, Mail, User, Linkedin } from "lucide-react";
import { DEPARTMENTS } from "../fallbackData";
import { PageHeader } from "../ortak";

function TeamMemberImage({ src, alt }) {
  const [error, setError] = useState(false);
  if (error || !src) return <div className="w-full h-full flex items-center justify-center bg-slate-100"><User className="w-16 h-16 text-slate-300" /></div>;
  return <img src={src} alt={alt} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" onError={() => setError(true)} />;
}
export default function DepartmanlarPage() {
  const { settings } = useSiteData();
  const teamVisible = settings.team_public === 'true';
  const [active, setActive] = useState(0);
  const [apiTeamMembers, setApiTeamMembers] = useState(null);

  useEffect(() => {
    if (!teamVisible) return;
    fetchTeam().then(d => {
      if (!Array.isArray(d) || d.length === 0) return;
      const byDept = {};
      d.forEach(m => {
        const dept = m.department;
        if (!byDept[dept]) byDept[dept] = [];
        byDept[dept].push({ name: m.name, role: m.role_title?.includes("Koordinatör") ? "Koordinatör" : m.role_title, image: m.image_path, email: m.email, phone: m.phone });
      });
      setApiTeamMembers(byDept);
    }).catch(() => {});
  }, [teamVisible]);

  const dept = { ...DEPARTMENTS[active] };
  if (teamVisible && apiTeamMembers) {
    const deptNameMap = { "Medya ve IT": "Medya ve IT", "Etkinlik ve Organizasyon": "Etkinlik ve Org.", "Kurumsal İlişkiler": "Kurumsal İlişkiler", "Üye İlişkileri": "Üye İlişkileri" };
    const apiKey = Object.entries(deptNameMap).find(([, v]) => v === dept.name)?.[0] || dept.name;
    const members = apiTeamMembers[apiKey] || apiTeamMembers[dept.name];
    if (members) dept.team = members;
  }

  return (
    <>
      <Helmet>
        <title>Departmanlar | Akdeniz GKT</title>
        <meta name="description" content="Medya ve IT, Etkinlik ve Organizasyon, Kurumsal İlişkiler, Üye İlişkileri — GKT departman yapısı." />
        <link rel="canonical" href="https://akdenizgkt.com/departmanlar" />
        <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Anasayfa","item":"https://akdenizgkt.com/"},{"@type":"ListItem","position":2,"name":"Departmanlar","item":"https://akdenizgkt.com/departmanlar"}]})}</script>
      </Helmet>
      <PageHeader icon={Users} badge="Organizasyon" title="Departmanlarımız" desc="GKT dört ana departman altında organize oluyor. Her biri topluluğun farklı bir yetkinlik alanını temsil eder." />

      <section className="py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          {/* Tabs — 2×2 grid on mobile for even layout, wrap on sm+ */}
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-2.5 mb-10">
            {DEPARTMENTS.map((d) => {
              const Icon = d.icon;
              return (
                <button
                  key={d.id}
                  onClick={() => setActive(d.id)}
                  className={`inline-flex items-center justify-center gap-2 px-3 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-display font-semibold border-2 transition-all min-w-0 ${active === d.id ? "bg-red-500 text-white border-red-500 shadow-lg shadow-red-500/20" : "bg-white text-slate-500 border-gray-200 hover:border-red-200 hover:text-slate-900"}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{d.name}</span>
                </button>
              );
            })}
          </div>

          <div className="grid gap-8">
            {/* Content */}
            <div className="anim-fade" key={active}>
              <div className="p-8 rounded-2xl border border-gray-100 bg-slate-50">
                <div className="flex items-center gap-4 mb-5">
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${dept.color} flex items-center justify-center`}>
                    <dept.icon className="w-6 h-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-display font-bold text-slate-900">{dept.name}</h2>
                    <p className="text-xs text-slate-400">Departman</p>
                  </div>
                </div>
                <p className="text-slate-500 leading-relaxed text-sm mb-6">{dept.desc}</p>
                <div className="border-t border-gray-200 pt-5">
                  <h4 className="text-xs font-display font-semibold text-slate-300 uppercase tracking-wider mb-3">Görev Alanları</h4>
                  <ul className="space-y-2">
                    {dept.tasks.map((t, i) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-slate-500">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0" /> {t}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

          </div>

          {/* Department Member Cards */}
          {dept.team && (
            <div className="mt-12 anim-fade" key={`team-${active}`}>
              <h3 className="text-lg font-display font-bold text-slate-900 mb-6 flex items-center gap-2">
                <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${dept.color} flex items-center justify-center`}>
                  <Users className="w-4 h-4 text-white" />
                </div>
                {dept.name} Ekibi
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-5">
                {dept.team.map((m, i) => {
                  const isCoord = m.role === "Koordinatör";
                  return (
                    <div key={m.name || i} className={`bg-white rounded-2xl border overflow-hidden hover:shadow-xl transition-all group anim-fade flex flex-col ${isCoord ? "border-red-200 ring-1 ring-red-100" : "border-gray-100 hover:border-red-200"}`} style={{ animationDelay: `${i * 80}ms` }}>
                      <div className="aspect-square overflow-hidden bg-slate-100 relative">
                        <TeamMemberImage src={m.image} alt={m.name} />
                        <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(to right, rgba(220,38,38,0.12) 0%, transparent 60%)" }} />
                      </div>
                      <div className="p-4 flex flex-col flex-1">
                        <div className="flex-1">
                          <span className="block w-fit px-2 py-0.5 -ml-2 rounded-full bg-red-50 text-red-500 text-[9px] font-display font-bold tracking-wider mb-1.5">{isCoord ? `${dept.name} Koordinatörü` : m.role}</span>
                          <h3 className="font-display font-bold text-slate-900 text-sm leading-tight">{m.name}</h3>
                        </div>
                        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                          {m.email && <a href={`mailto:${m.email}`} title={m.email} className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-red-50 flex items-center justify-center transition-colors">
                            <Mail className="w-3.5 h-3.5 text-slate-400 hover:text-red-500 transition-colors" />
                          </a>}
                          <a href={`https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(m.name)}`} target="_blank" rel="noopener noreferrer" title="LinkedIn" className="w-8 h-8 rounded-lg bg-slate-50 hover:bg-blue-50 flex items-center justify-center transition-colors">
                            <Linkedin className="w-3.5 h-3.5 text-slate-400 hover:text-blue-600 transition-colors" />
                          </a>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE: BLOG
   ══════════════════════════════════════════════════════════════ */
