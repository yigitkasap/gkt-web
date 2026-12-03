import { useState, useEffect, useRef, lazy, Suspense } from "react";
import useInView from "./useInView";
import { BrowserRouter, Routes, Route, Link, Navigate, useNavigate, useLocation } from "react-router-dom";
import { SiteDataProvider, useSiteData } from "./contexts/SiteDataContext";
import { fetchEvents, fetchBlog, fetchSponsors, fetchActivities } from "./api";
import { Helmet } from "react-helmet-async";
import { Menu, X, ArrowRight, ChevronRight, TrendingUp, Award, Users, CalendarDays, MapPin, Mail, ArrowUpRight, Instagram, Youtube, Linkedin, Facebook, Building2 } from "lucide-react";
import { NAV, PATHS, STATS, ACTIVITIES, BLOG_POSTS, SPONSORS, HOME_FAQ, getIcon } from "./fallbackData";
import { EventIllustration, BlogIllustration } from "./illustrations";
import { CardSkeleton, UpcomingEmpty, SectionTitle, FAQSection, NotFoundPage } from "./ortak";
const AdminApp = lazy(() => import("./admin/AdminApp"));
const SuperLogin = lazy(() => import("./admin/SuperLogin"));
const KatilPage = lazy(() => import("./KatilPage"));
const BlogDetailPage = lazy(() => import('./BlogDetailPage'));
const ClubCardPage = lazy(() => import('./ClubCardPage'));
const HakkimizdaPage = lazy(() => import("./pages/HakkimizdaPage"));
const EtkinliklerPage = lazy(() => import("./pages/EtkinliklerPage"));
const DepartmanlarPage = lazy(() => import("./pages/DepartmanlarPage"));
const BlogPage = lazy(() => import("./pages/BlogPage"));
const IletisimPage = lazy(() => import("./pages/IletisimPage"));
const HediyePage = lazy(() => import("./pages/HediyePage"));
const yasal = () => import("./pages/YasalSayfalar");
const GizlilikPage = lazy(() => yasal().then(m => ({ default: m.GizlilikPage })));
const KullanimSartlariPage = lazy(() => yasal().then(m => ({ default: m.KullanimSartlariPage })));
const KVKKPage = lazy(() => yasal().then(m => ({ default: m.KVKKPage })));
const CerezPage = lazy(() => yasal().then(m => ({ default: m.CerezPage })));

// Sayfa parçalarını önceden indir: menü bağlantısının üzerine gelince / dokununca / mobil menü açılınca.
const ONYUKLE = {
  "/hakkimizda": () => import("./pages/HakkimizdaPage"),
  "/etkinlikler": () => import("./pages/EtkinliklerPage"),
  "/departmanlar": () => import("./pages/DepartmanlarPage"),
  "/blog": () => import("./pages/BlogPage"),
  "/iletisim": () => import("./pages/IletisimPage"),
  "/hediye": () => import("./pages/HediyePage"),
  "/clubcard": () => import("./ClubCardPage"),
};
const onYukle = (path) => { const f = ONYUKLE[path]; if (f) f().catch(() => {}); };

// Gizli sekme / kapalı depolama gibi durumlarda localStorage hata fırlatabilir; site yine açılmalı.
const depo = {
  al: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  koy: (k, v) => { try { localStorage.setItem(k, v); } catch { /* yok say */ } },
};

/* ══════════════════════════════════════════════════════════════
   SKELETON HELPERS
   ══════════════════════════════════════════════════════════════ */
const GlobalStyles = () => (
  <style>{`
    .font-display { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; }
    .font-mono { font-family: 'JetBrains Mono', monospace; }
    @keyframes fadeUp { 0% { opacity:0; transform:translateY(20px); } 100% { opacity:1; transform:translateY(0); } }
    @keyframes float { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-10px); } }
    @keyframes slideIn { 0% { opacity:0; transform:translateX(-16px); } 100% { opacity:1; transform:translateX(0); } }
    @keyframes scaleIn { 0% { opacity:0; transform:scale(0.95); } 100% { opacity:1; transform:scale(1); } }
    @keyframes slideUp { 0% { opacity:0; transform:translateY(100%); } 100% { opacity:1; transform:translateY(0); } }
    .anim-slide-up { animation: slideUp 0.5s cubic-bezier(0.16,1,0.3,1) forwards; }
    @keyframes pulse { 0%,100% { opacity:1; } 50% { opacity:0.6; } }
    .anim-fade { animation: fadeUp 0.5s ease-out forwards; will-change: transform, opacity; }
    .anim-float { animation: float 5s ease-in-out infinite; will-change: transform; }
    .anim-slide { animation: slideIn 0.4s ease-out forwards; will-change: transform, opacity; }
    .anim-scale { animation: scaleIn 0.4s ease-out forwards; will-change: transform, opacity; }
    .anim-pulse { animation: pulse 2s ease-in-out infinite; will-change: opacity; }
    @media (prefers-reduced-motion: reduce) { .anim-fade, .anim-float, .anim-slide, .anim-slide-up, .anim-scale, .anim-pulse { animation: none !important; opacity: 1 !important; } }
    .line-clamp-2 { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; }
    .line-clamp-3 { display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
    .bg-grid { background-image: linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px); background-size: 48px 48px; }
    .bg-dots { background-image: radial-gradient(rgba(15,23,42,0.06) 1px, transparent 1px); background-size: 20px 20px; }
    .scrollbar-thin::-webkit-scrollbar { width: 6px; }
    .scrollbar-thin::-webkit-scrollbar-track { background: transparent; }
    .scrollbar-thin::-webkit-scrollbar-thumb { background: rgba(0,0,0,0.12); border-radius: 3px; }
    ::selection { background: rgba(220,38,38,0.15); }
  `}</style>
);

/* ══════════════════════════════════════════════════════════════
   MAIN APP
   ══════════════════════════════════════════════════════════════ */
// Club Card yanlış yazımları (sunucudaki CLUBCARD_ALIAS ile aynı küme): clupkart, clupcard, klup-kart, gkt-clubcard…
const CLUBCARD_ALIASES = ["", "gkt", "gkt-"].flatMap(g => ["club", "clup", "klub", "klup", "kulup", "kulüp", "kulub"].flatMap(a => ["", "-", "_"].flatMap(s => ["card", "kart", "cart", "kard"].map(c => `/${g}${a}${s}${c}`)))).filter(p => p !== "/clubcard");
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/admin/*" element={<Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-slate-900"><div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" /></div>}><AdminApp /></Suspense>} />
        <Route path="/superadmin" element={<Suspense fallback={null}><SuperLogin /></Suspense>} />
        {/* Hediye kurası katılım formu: site düzeni dışında (menü/altbilgi/site ayarı isteği yok) */}
        <Route path="/katil/:token" element={<Suspense fallback={<div className="min-h-screen bg-slate-50" />}><KatilPage /></Suspense>} />
        {/* UGZ sayfası kaldırıldı (Kasım 2026); eski linkler ana sayfaya gider. */}
        <Route path="/ugz" element={<Navigate to="/" replace />} />
        <Route path="/*" element={<SiteDataProvider><MainLayout /></SiteDataProvider>} />
      </Routes>
    </BrowserRouter>
  );
}
function MainLayout() {
  const location = useLocation();
  const routerNavigate = useNavigate();
  const { settings } = useSiteData();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [cookieConsent, setCookieConsent] = useState(() => depo.al("gkt-cookie-consent"));
  const mainRef = useRef(null);

  const pathToId = Object.fromEntries(Object.entries(PATHS).map(([k, v]) => [v, k]));
  const activePage = pathToId[location.pathname] || "home";

  // Raffle page visibility is driven by an admin toggle in the settings table;
  // it is absent from the nav (and unreachable) when the toggle is 'false'.
  const rafflesActive = settings.raffles_page_active === 'true';
  const visibleNav = rafflesActive
    ? [...NAV.slice(0, 5), { label: "Hediye Kurası", id: "hediye", path: PATHS.hediye }, ...NAV.slice(5)]
    : NAV;

  useEffect(() => {
    const onScroll = () => { setScrolled(window.scrollY > 30); setShowScrollTop(window.scrollY > 600); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  // Developed by Mehmet Yiğit Kasap — https://www.linkedin.com/in/mehmet-yigit-kasap/
  const navigate = (id) => {
    routerNavigate(PATHS[id] || "/");
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-white" style={{ fontFamily: "'DM Sans', 'Segoe UI', system-ui, sans-serif" }}>
      <GlobalStyles />

      {/* ═══════ NAVBAR ═══════ */}
      <header className={`sticky top-0 z-50 transition-all duration-300 ${scrolled ? "bg-white/85 backdrop-blur-xl shadow-sm border-b border-gray-100" : "bg-white/60 backdrop-blur-md"}`} style={{ minHeight: 64 }}>
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 flex items-center justify-between" style={{ height: 64 }}>
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2.5 group">
            <img src="/assets/logo/gkt-128.webp" alt="Akdeniz GKT" width="36" height="36" className="w-9 h-9 rounded-full object-cover shadow-lg shadow-red-600/20 group-hover:shadow-red-600/40 transition-shadow" />
            <div className="flex flex-col leading-none text-left">
              <span className="font-display font-bold text-xs text-slate-900 tracking-tight leading-tight text-left">Akdeniz Üniversitesi</span>
              <span className="text-[9px] text-slate-500 font-semibold tracking-wide text-left">Girişimcilik ve Kariyer Topluluğu</span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-0.5">
            {visibleNav.map(n => (
              <Link key={n.id} to={n.path} onPointerEnter={() => onYukle(n.path)} onFocus={() => onYukle(n.path)} className={`relative px-3 py-2 text-xs font-display font-medium rounded-lg transition-all no-underline ${activePage === n.id ? "text-red-600" : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"}`}>
                {n.label}
                {activePage === n.id && <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-red-500 rounded-full" />}
              </Link>
            ))}
          </nav>

          {/* CTA + Mobile Toggle */}
          <div className="flex items-center gap-2.5">
            <Link to="/iletisim" className="hidden sm:flex items-center gap-1.5 px-4 py-2 bg-red-500 hover:bg-red-600 text-white text-sm font-display font-semibold rounded-xl shadow-lg shadow-red-500/25 hover:shadow-red-500/40 transition-all active:scale-[0.97] no-underline">
              Bize Ulaşın
            </Link>
            <button onClick={() => { if (!mobileOpen) Object.keys(ONYUKLE).forEach(onYukle); setMobileOpen(!mobileOpen); }} aria-label={mobileOpen ? "Menüyü kapat" : "Menüyü aç"} className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center hover:bg-slate-50 transition-colors">
              {mobileOpen ? <X className="w-5 h-5 text-slate-700" /> : <Menu className="w-5 h-5 text-slate-700" />}
            </button>
          </div>
        </div>
      </header>

      {/* ═══════ MOBILE MENU ═══════ */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden" style={{ top: 64 }}>
          <div className="absolute inset-0 bg-slate-900/20 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="absolute top-0 right-0 w-full max-w-xs h-full bg-white shadow-2xl flex flex-col p-6 pt-4 anim-slide" style={{ animationDuration: "0.25s" }}>
            <nav className="flex flex-col gap-1 flex-1">
              {visibleNav.map((n, i) => (
                <Link key={n.id} to={n.path} onClick={() => setMobileOpen(false)} className={`flex items-center gap-3 px-4 py-3.5 rounded-xl text-base font-display font-medium transition-all anim-fade no-underline ${activePage === n.id ? "bg-red-50 text-red-600" : "text-slate-600 hover:bg-slate-50"}`} style={{ animationDelay: `${i * 50}ms` }}>
                  <span className={`w-1.5 h-1.5 rounded-full ${activePage === n.id ? "bg-red-500" : "bg-slate-200"}`} />
                  {n.label}
                </Link>
              ))}
            </nav>
            <Link to="/iletisim" onClick={() => setMobileOpen(false)} className="w-full py-3.5 bg-red-500 text-white text-base font-display font-semibold rounded-xl mt-4 text-center block no-underline">Sen de GKT'li Ol</Link>
          </div>
        </div>
      )}

      {/* ═══════ MAIN CONTENT ═══════ */}
      <main ref={mainRef} className="flex-1">
        <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
        <Routes>
          <Route path="/" element={<HomePage navigate={navigate} />} />
          <Route path="/hakkimizda" element={<HakkimizdaPage navigate={navigate} />} />
          <Route path="/etkinlikler" element={<EtkinliklerPage />} />
          <Route path="/departmanlar" element={<DepartmanlarPage />} />
          <Route path="/blog" element={<BlogPage />} />
          <Route path="/blog/:slug" element={<Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" /></div>}><BlogDetailPage /></Suspense>} />
          <Route path="/iletisim" element={<IletisimPage navigate={navigate} />} />
          <Route path="/clubcard" element={<Suspense fallback={<div className="min-h-screen flex items-center justify-center"><div className="w-8 h-8 border-2 border-red-500 border-t-transparent rounded-full animate-spin" /></div>}><ClubCardPage /></Suspense>} />
          {/* Basılı kartlardaki QR kod /clupkart adresine gidiyor — kaldırma. */}
          {CLUBCARD_ALIASES.map(p => <Route key={p} path={p} element={<Navigate to="/clubcard" replace />} />)}
          <Route path="/hediye" element={<HediyePage active={rafflesActive} navigate={navigate} />} />
          {/* Eski adresler: önceden paylaşılmış linkler kırılmasın */}
          {["/hediye-kurasi", "/cekilis", "/cekilis-sonuclari"].map(p => <Route key={p} path={p} element={<Navigate to="/hediye" replace />} />)}
          {/* Backwards-compat redirect from old URL */}
          <Route path="/gizlilik" element={<GizlilikPage navigate={navigate} />} />
          <Route path="/kullanim-sartlari" element={<KullanimSartlariPage navigate={navigate} />} />
          <Route path="/kvkk" element={<KVKKPage navigate={navigate} />} />
          <Route path="/cerez" element={<CerezPage navigate={navigate} />} />
          <Route path="*" element={<NotFoundPage navigate={navigate} />} />
        </Routes>
        </Suspense>
        <Footer navigate={navigate} />
      </main>

      {/* ═══════ COOKIE CONSENT ═══════ */}
      {!cookieConsent && (
        <div className="fixed bottom-0 left-0 right-0 z-[60] p-4 sm:p-6 anim-slide-up" style={{ animationDelay: "1s" }}>
          <div className="max-w-4xl mx-auto bg-slate-900 rounded-2xl shadow-2xl shadow-black/20 border border-white/10 p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <div className="flex-1">
              <p className="text-sm text-white font-display font-semibold mb-1">Çerez Kullanımı</p>
              <p className="text-xs text-white/50 leading-relaxed">Web sitemizde deneyiminizi geliştirmek için çerezler kullanıyoruz. Detaylı bilgi için <button onClick={() => navigate("cerez")} className="text-red-400 hover:text-red-300 underline underline-offset-2 transition-colors">Çerez Politikamızı</button> inceleyebilirsiniz.</p>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button onClick={() => { depo.koy("gkt-cookie-consent", "rejected"); setCookieConsent("rejected"); }} aria-label="Çerezleri reddet" className="px-4 py-2 text-xs font-display font-semibold text-white/50 hover:text-white rounded-xl hover:bg-white/10 transition-all">Reddet</button>
              <button onClick={() => { depo.koy("gkt-cookie-consent", "accepted"); setCookieConsent("accepted"); }} aria-label="Çerezleri kabul et" className="px-5 py-2.5 bg-red-500 hover:bg-red-600 text-white text-xs font-display font-semibold rounded-xl shadow-lg shadow-red-500/25 hover:shadow-red-500/40 transition-all active:scale-[0.97]">Kabul Et</button>
            </div>
          </div>
        </div>
      )}

      {/* Scroll to top button */}
      <button
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Sayfanın başına dön"
        className={`fixed bottom-6 right-6 z-50 w-11 h-11 rounded-full bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30 flex items-center justify-center transition-all duration-300 active:scale-90 ${showScrollTop ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}
      >
        <ChevronRight className="w-5 h-5 -rotate-90" />
      </button>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE: HOME
   ══════════════════════════════════════════════════════════════ */
function CountUp({ target, suffix = "" }) {
  const ref = useRef(null);
  const inView = useInView(ref);
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const num = parseInt(target.replace(/[^0-9]/g, '')) || 0;
    if (num === 0) { setCount(target); return; }
    let start = 0;
    const duration = 1500;
    const step = Math.ceil(num / (duration / 16));
    const timer = setInterval(() => {
      start += step;
      if (start >= num) { setCount(num); clearInterval(timer); }
      else setCount(start);
    }, 16);
    return () => clearInterval(timer);
  }, [inView, target]);
  return <span ref={ref}>{typeof count === 'number' ? count + suffix : count}</span>;
}
function HomePage({ navigate }) {
  const { settings } = useSiteData();
  const [selectedActivity, setSelectedActivity] = useState(null);

  // API data
  const [apiActivities, setApiActivities] = useState(null);
  const [apiSponsors, setApiSponsors] = useState(null);
  const [apiStats, setApiStats] = useState(null);
  const [apiUpcoming, setApiUpcoming] = useState(null);
  const [apiBlog, setApiBlog] = useState(null);

  useEffect(() => {
    fetchActivities().then(d => Array.isArray(d) && d.length > 0 && setApiActivities(d)).catch(() => {});
    fetchSponsors().then(d => Array.isArray(d) && d.length > 0 && setApiSponsors(d)).catch(() => {});
    // Yaklaşan etkinliklerde eski yedek veriye düşülmez (yanıltıcı olur): boşsa "yakında" gösterilir.
    fetchEvents('upcoming=1&limit=3').then(d => setApiUpcoming(Array.isArray(d) ? d : [])).catch(() => setApiUpcoming([]));
    fetchBlog('limit=3').then(d => Array.isArray(d) && d.length > 0 && setApiBlog(d)).catch(() => {});
  }, []);

  useEffect(() => {
    if (settings.stat_year) {
      const fmt = (v) => v && !String(v).includes('+') ? v + '+' : v;
      setApiStats([
        { value: fmt(settings.stat_year), label: "Yıllık Deneyim", icon: Award },
        { value: fmt(settings.stat_members), label: "Toplam Üye", icon: Users },
        { value: fmt(settings.stat_events), label: "Etkinlik", icon: CalendarDays },
        { value: fmt(settings.stat_partners), label: "Kurumsal Paydaş", icon: Building2 },
      ]);
    }
  }, [settings]);

  const currentStats = apiStats || STATS;
  const currentActivities = apiActivities ? apiActivities.map(a => ({ ...a, icon: getIcon(a.icon_name), image: a.image_path, desc: a.description })) : ACTIVITIES;
  const currentSponsors = apiSponsors ? apiSponsors.map(s => ({ name: s.name, logo: s.logo_path })) : SPONSORS;

  return (
    <>
      <Helmet>
        <title>Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu | GKT</title>
        <meta name="description" content="2002'den bu yana Akdeniz Üniversitesi öğrencilerine kariyer rehberliği, girişimcilik kültürü ve profesyonel gelişim fırsatları sunan öğrenci topluluğu." />
        <link rel="canonical" href="https://akdenizgkt.com/" />
        <meta property="og:title" content="Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu" />
        <meta property="og:description" content="2002'den bu yana öğrencilerin kariyer yolculuğuna rehberlik ediyoruz." />
        <meta property="og:image" content="https://akdenizgkt.com/assets/logo_gkt.png" />
        <meta property="og:url" content="https://akdenizgkt.com/" />
        <meta property="og:site_name" content="Akdeniz GKT" />
        <meta name="twitter:card" content="summary_large_image" />
        <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"Organization","name":"Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu","alternateName":"Akdeniz GKT","url":"https://akdenizgkt.com","logo":"https://akdenizgkt.com/assets/logo_gkt.png","foundingDate":"2002","address":{"@type":"PostalAddress","addressLocality":"Antalya","addressCountry":"TR"},"sameAs":["https://www.instagram.com/akdenizgkt/","https://www.youtube.com/channel/UCBYzke_LtR9SBacQFjRo7ag","https://www.linkedin.com/company/akdeniz-%C3%BCniversitesi-giri%C5%9Fimcilik-ve-kariyer-toplulu%C4%9Fu/","https://x.com/AkdenizGKT","https://www.facebook.com/akdenizgkt/","https://www.tiktok.com/@gktmedya"]})}</script>
        <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"FAQPage","mainEntity":[{"@type":"Question","name":"GKT nedir?","acceptedAnswer":{"@type":"Answer","text":"Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu, 2002 yılında kurulmuş, öğrencilere kariyer rehberliği sunan bir öğrenci topluluğudur. Kariyer günleri, girişimcilik zirveleri, teknik geziler ve sosyal sorumluluk projeleri düzenler."}},{"@type":"Question","name":"GKT'ye nasıl üye olunur?","acceptedAnswer":{"@type":"Answer","text":"Her dönem başında üye başvuru formu açılır. akdenizgkt.com adresinden veya Instagram @akdenizgkt hesabından duyurular takip edilebilir. Başvuru formu doldurulduktan sonra mülakat süreciyle üye alımı gerçekleşir."}},{"@type":"Question","name":"GKT'nin departmanları nelerdir?","acceptedAnswer":{"@type":"Answer","text":"Dört ana departman vardır: Medya ve IT, Etkinlik ve Organizasyon, Kurumsal İlişkiler ve Üye İlişkileri."}},{"@type":"Question","name":"Ulusal Girişimcilik Zirvesi nedir?","acceptedAnswer":{"@type":"Answer","text":"Her yıl düzenlenen, Türkiye'nin en büyük öğrenci girişimcilik etkinliğidir."}},{"@type":"Question","name":"GKT etkinliklerine katılmak için üye olmak gerekir mi?","acceptedAnswer":{"@type":"Answer","text":"Çoğu etkinlik tüm Akdeniz Üniversitesi öğrencilerine açıktır. Bazı özel workshop'lar sadece üyelere özeldir."}},{"@type":"Question","name":"GKT ile nasıl iletişime geçebilirim?","acceptedAnswer":{"@type":"Answer","text":"Web sitemizdeki iletişim formu, info@akdenizgkt.com e-posta adresi veya sosyal medya hesaplarımız üzerinden bize ulaşabilirsiniz."}}]})}</script>
        <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"WebPage","speakable":{"@type":"SpeakableSpecification","cssSelector":[".hero-description",".faq-answer"]}})}</script>
      </Helmet>

      {/* HERO */}
      <section className="relative min-h-[85vh] flex items-center overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800">
        <div className="absolute inset-0 bg-grid" />

        <div className="relative max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-20 w-full">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
            <div className="max-w-xl anim-fade">
              <h1 className="font-display font-extrabold text-white leading-[1.08] tracking-tight" style={{ fontSize: "clamp(2.2rem, 5vw, 3.5rem)" }}>
                Geleceği{" "}
                <span className="relative inline-block">
                  <span className="relative z-10 bg-gradient-to-r from-red-400 to-rose-400 bg-clip-text text-transparent">inşa</span>
                  <span className="absolute bottom-1 left-0 right-0 h-3 bg-red-500/20 rounded" />
                </span>
                <br />edenler burada.
              </h1>
              <p className="hero-description mt-6 text-lg text-white/45 leading-relaxed max-w-md">
                Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu olarak 2002'den bu yana binlerce öğrencinin kariyer yolculuğuna rehberlik ediyoruz.
              </p>
              <div className="flex flex-wrap items-center gap-3 mt-10">
                <button onClick={() => navigate("etkinlikler")} className="flex items-center gap-2 px-7 py-3.5 bg-red-500 hover:bg-red-600 text-white font-display font-semibold rounded-xl shadow-xl shadow-red-500/25 transition-all active:scale-[0.97]">
                  Etkinlikleri Keşfet <ArrowRight className="w-4 h-4" />
                </button>
                <button onClick={() => navigate("hakkimizda")} className="flex items-center gap-2 px-6 py-3.5 text-white/60 hover:text-white font-display font-semibold rounded-xl hover:bg-white/5 transition-all">
                  Bizi Tanı <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Logo Illustration */}
            <div className="hidden lg:flex items-center justify-center">
              <div className="relative w-full max-w-sm aspect-square anim-scale" style={{ animationDelay: "0.2s" }}>
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-white/[0.06] to-white/[0.02] border border-white/10 flex items-center justify-center p-12">
                  <img src="/assets/logo/gkt-512.webp" alt="Akdeniz GKT Logo" width="512" height="512" decoding="async" className="w-full h-full object-contain drop-shadow-2xl" />
                </div>
                <div className="absolute -top-3 -right-3 w-14 h-14 rounded-2xl bg-red-600/20 border border-red-600/30 flex items-center justify-center">
                  <TrendingUp className="w-6 h-6 text-red-400" />
                </div>
                <div className="absolute -bottom-3 -left-3 w-12 h-12 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center" style={{ animationDelay: "1.5s" }}>
                  <Award className="w-5 h-5 text-white/50" />
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 h-28 bg-gradient-to-t from-white to-transparent" />
      </section>

      {/* STATS */}
      <section className="relative -mt-14 z-10 max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5">
          {currentStats.map((s, i) => (
            <div key={s.label || i} className="bg-white rounded-2xl border border-gray-100 shadow-lg shadow-slate-900/5 p-5 md:p-7 text-center group hover:border-red-200 transition-all anim-fade" style={{ animationDelay: `${i * 80}ms` }}>
              <s.icon className="w-5 h-5 text-red-400 mx-auto mb-2" />
              <div className="text-2xl md:text-3xl font-display font-extrabold text-slate-900"><CountUp target={s.value} suffix="+" /></div>
              <p className="mt-1 text-xs text-slate-400 font-medium">{s.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ACTIVITIES */}
      <section className="pt-16 md:pt-24 pb-12 md:pb-16 bg-white">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Neler Yapıyoruz" title="Kampüsün Nabzı Burada Atıyor" desc="Zirvelerden kariyer günlerine, teknik gezilerden sosyal sorumluluk projelerine geniş bir yelpaze." />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Developed by Mehmet Yiğit Kasap — https://www.linkedin.com/in/mehmet-yigit-kasap/ */}
            {currentActivities.map((a, i) => (
              <div key={a.title || i} onClick={() => setSelectedActivity(a)} className="group rounded-2xl border border-gray-100 bg-white overflow-hidden hover:border-red-200 hover:shadow-xl hover:shadow-red-500/5 transition-all anim-fade cursor-pointer" style={{ animationDelay: `${i * 60}ms` }}>
                {a.image ? (
                  <div className="relative h-44 overflow-hidden">
                    <img src={a.image} alt={a.title} loading="lazy" className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
                    <div className="absolute bottom-3 left-3 flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-white/25 flex items-center justify-center">
                        <a.icon className="w-4 h-4 text-white" />
                      </div>
                      <h3 className="text-sm font-display font-bold text-white">{a.title}</h3>
                    </div>
                  </div>
                ) : (
                  <div className="relative h-44 bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center">
                    <a.icon className="w-10 h-10 text-red-300" />
                    <div className="absolute bottom-3 left-3">
                      <h3 className="text-sm font-display font-bold text-red-600">{a.title}</h3>
                    </div>
                  </div>
                )}
                <div className="p-4">
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">{a.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ACTIVITY MODAL */}
      {selectedActivity && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setSelectedActivity(null)}>
          <div className="absolute inset-0 bg-black/70" />
          <div className="relative bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl anim-scale" onClick={e => e.stopPropagation()}>
            {selectedActivity.image && (
              <div className="relative h-64 overflow-hidden">
                <img src={selectedActivity.image} alt={selectedActivity.title} loading="lazy" className="w-full h-full object-cover object-top" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
                <div className="absolute bottom-4 left-5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-white/25 flex items-center justify-center">
                    <selectedActivity.icon className="w-5 h-5 text-white" />
                  </div>
                  <h3 className="text-lg font-display font-bold text-white">{selectedActivity.title}</h3>
                </div>
              </div>
            )}
            <button onClick={() => setSelectedActivity(null)} aria-label="Kapat" className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/40 flex items-center justify-center text-white hover:bg-black/60 transition-colors">
              <X className="w-5 h-5" />
            </button>
            <div className="p-6">
              <p className="text-sm text-slate-600 leading-relaxed">{selectedActivity.desc}</p>
            </div>
          </div>
        </div>
      )}

      {/* UPCOMING EVENTS */}
      <section className="py-16 md:py-24 bg-slate-50 bg-dots">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Etkinlikler" title="Yaklaşan Etkinlikler" desc="Takvimini şimdiden ayarla. Geri sayım başladı." />
          <div className="grid md:grid-cols-3 gap-5">
            {apiUpcoming === null && [0, 1, 2].map(i => <CardSkeleton key={i} />)}
            {apiUpcoming?.length === 0 && <UpcomingEmpty />}
            {(apiUpcoming || []).map((ev, i) => (
              <div key={ev.id || ev.title || i} className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:border-red-200 hover:shadow-xl hover:shadow-red-500/5 transition-all anim-fade" style={{ animationDelay: `${i * 100}ms` }}>
                <div className={`h-44 bg-gradient-to-br ${ev.color || 'from-red-500 to-rose-600'} flex items-center justify-center relative overflow-hidden`}>
                  {ev.image_path ? (
                    <img src={ev.image_path} alt={ev.title} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                  ) : (
                    <EventIllustration category={ev.cat || ev.category} title={ev.title} />
                  )}
                  <div className="absolute bottom-3 left-4 right-4">
                    <span className="inline-block px-2 py-0.5 bg-white/25 rounded-full text-[10px] font-display font-bold text-white">{ev.cat || ev.category}</span>
                  </div>
                </div>
                <div className="p-5">
                  <h3 className="font-display font-bold text-slate-900 text-base">{ev.title}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">{ev.desc || ev.description}</p>
                  <div className="flex items-center gap-3 mt-3 text-xs text-slate-400 flex-wrap">
                    <span className="flex items-center gap-1"><CalendarDays className="w-3 h-3" /> {ev.date}</span>
                    {(ev.loc || ev.location) && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {ev.loc || ev.location}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-10">
            <button onClick={() => navigate("etkinlikler")} className="inline-flex items-center gap-2 px-6 py-2.5 border-2 border-red-200 text-red-500 hover:bg-red-50 text-sm font-display font-semibold rounded-xl transition-all">
              Tüm Etkinlikler <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* DUYURULAR */}
      <section className="py-16 md:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Duyurular" title="Son Duyurular" desc="Topluluğumuzdan en güncel duyurular ve haberler." />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {(apiBlog || BLOG_POSTS).map((p, i) => (
              <Link key={p.id || p.slug || i} to={'/blog/' + (p.slug || p.title?.toLowerCase().replace(/\s+/g, '-'))} className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:border-red-200 hover:shadow-xl hover:shadow-red-500/5 transition-all anim-fade no-underline flex flex-col" style={{ animationDelay: `${i * 80}ms` }}>
                <div className="aspect-[16/10] rounded-t-2xl overflow-hidden">
                  {p.cover_image ? (
                    <img src={p.cover_image} alt={p.title} loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <BlogIllustration category={p.cat || p.category} slug={p.slug} />
                  )}
                </div>
                <div className="p-5 flex flex-col flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="px-2 py-0.5 bg-red-100 text-red-600 rounded-full text-[10px] font-display font-bold">{p.cat || p.category}</span>
                    <span className="text-[10px] text-slate-400">{p.date}</span>
                  </div>
                  <h3 className="font-display font-bold text-slate-900 text-sm leading-snug">{p.title}</h3>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2 flex-1">{p.excerpt}</p>
                  <span className="text-xs font-display font-semibold text-red-500 mt-3 inline-block">Devamını Oku →</span>
                </div>
              </Link>
            ))}
          </div>
          <div className="text-center mt-10">
            <button onClick={() => navigate("blog")} className="inline-flex items-center gap-2 px-6 py-2.5 border-2 border-red-200 text-red-500 hover:bg-red-50 text-sm font-display font-semibold rounded-xl transition-all">
              Tüm Duyurular <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* SPONSORS + SOSYAL MEDYA — combined */}
      <section className="py-14 md:py-20 bg-slate-50">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="Paydaşlarımız" title="Sponsor ve Paydaşlarımız" desc="Etkinliklerimizi hayata geçiren değerli kurumsal paydaşlarımız." />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {currentSponsors.map((s, i) => (
              <div key={s.name || i} className="flex flex-col items-center justify-center p-6 rounded-2xl border border-gray-200 bg-white hover:border-red-200 hover:shadow-lg transition-all duration-300 group">
                <img src={s.logo} alt={s.name + " logosu"} loading="lazy" className="h-16 w-auto object-contain opacity-60 group-hover:opacity-100 transition-all duration-300 mb-3" />
                <p className="text-[11px] font-display font-semibold text-slate-400 text-center group-hover:text-slate-600 transition-colors">{s.name}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-14 md:py-20 bg-white">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <SectionTitle badge="SSS" title="Sıkça Sorulan Sorular" desc="Merak ettiğin her şey burada." />
          <FAQSection items={HOME_FAQ} />
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-red-500 via-red-600 to-red-700" />
        <div className="absolute inset-0 bg-grid" />
        <div className="relative max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-16 md:py-24 text-center">
          <p className="font-display font-extrabold text-white leading-tight mx-auto" style={{ fontSize: "clamp(1.8rem, 4vw, 3rem)", maxWidth: 600 }}>
            Kariyerine yön verecek topluluğa katıl.
          </p>
          <p className="mt-4 text-lg text-white/60 max-w-lg mx-auto">Binlerce Akdenizli öğrenciyle girişimcilik ekosisteminin bir parçası ol.</p>
          <div className="flex flex-wrap items-center justify-center gap-3 mt-10">
            <button onClick={() => navigate("iletisim")} className="flex items-center gap-2 px-8 py-4 bg-white text-red-600 hover:bg-white/90 font-display font-bold rounded-xl shadow-xl shadow-red-900/20 text-base transition-all active:scale-[0.97]">
              Hemen Sen de GKT'li Ol <ArrowRight className="w-5 h-5" />
            </button>
            <button onClick={() => navigate("hakkimizda")} className="flex items-center gap-2 px-7 py-4 text-white/70 hover:text-white border-2 border-white/20 hover:border-white/40 font-display font-semibold rounded-xl hover:bg-white/10 transition-all">
              Daha Fazla Bilgi
            </button>
          </div>
          <div className="flex items-center justify-center gap-2.5 mt-10">
            {[
              { icon: Instagram, href: "https://www.instagram.com/akdenizgkt/", label: "Instagram" },
              { icon: Youtube, href: "https://www.youtube.com/channel/UCBYzke_LtR9SBacQFjRo7ag", label: "YouTube" },
              { icon: ({ className }) => <svg viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>, href: "https://x.com/AkdenizGKT", label: "X" },
              { icon: ({ className }) => <svg viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9a6.33 6.33 0 00-.79-.05A6.34 6.34 0 003.15 15.3a6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V9.05a8.27 8.27 0 004.76 1.5V7.12a4.83 4.83 0 01-1-.43z"/></svg>, href: "https://www.tiktok.com/@gktmedya", label: "TikTok" },
              { icon: Facebook, href: "https://www.facebook.com/akdenizgkt/", label: "Facebook" },
              { icon: Linkedin, href: "https://www.linkedin.com/company/akdeniz-%C3%BCniversitesi-giri%C5%9Fimcilik-ve-kariyer-toplulu%C4%9Fu/", label: "LinkedIn" },
            ].map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" title={s.label} aria-label={s.label} className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center hover:bg-white/20 transition-all duration-200">
                <s.icon className="w-4 h-4 text-white/50" />
              </a>
            ))}
          </div>
          <p className="mt-4 text-sm text-white/30">veya <a href={"mailto:" + (settings.contact_email || "info@akdenizgkt.com")} className="text-white/50 hover:text-white underline underline-offset-2 transition-colors no-underline">{settings.contact_email || "info@akdenizgkt.com"}</a> adresinden bize ulaşın.</p>
        </div>
      </section>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE: HAKKIMIZDA
   ══════════════════════════════════════════════════════════════ */
function Footer({ navigate }) {
  const { settings } = useSiteData();
  return (
    <footer className="relative bg-slate-900 text-white overflow-hidden">
      <div className="absolute inset-0 bg-grid opacity-30" />
      <div className="relative max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-14 md:py-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-8">
          {/* Brand */}
          <div>
            <button onClick={() => navigate("home")} className="flex items-center gap-2 mb-4 group">
              <img src="/assets/logo/gkt-128.webp" alt="Akdeniz GKT" loading="lazy" width="32" height="32" className="w-8 h-8 rounded-full object-cover" />
              <span className="font-display font-bold text-base text-white">Akdeniz GKT</span>
            </button>
            <p className="text-white/35 text-xs leading-relaxed mb-5 max-w-[240px]">2002'den bu yana öğrencilerin kariyer yolculuğuna rehberlik ediyoruz.</p>
            <div className="flex items-center gap-1.5">
              {[
                { icon: Instagram, href: "https://www.instagram.com/akdenizgkt/", label: "Instagram" },
                { icon: Youtube, href: "https://www.youtube.com/channel/UCBYzke_LtR9SBacQFjRo7ag", label: "YouTube" },
                { icon: ({ className }) => <svg viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>, href: "https://x.com/AkdenizGKT", label: "X" },
                { icon: ({ className }) => <svg viewBox="0 0 24 24" fill="currentColor" className={className}><path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9a6.33 6.33 0 00-.79-.05A6.34 6.34 0 003.15 15.3a6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.34-6.34V9.05a8.27 8.27 0 004.76 1.5V7.12a4.83 4.83 0 01-1-.43z"/></svg>, href: "https://www.tiktok.com/@gktmedya", label: "TikTok" },
                { icon: Facebook, href: "https://www.facebook.com/akdenizgkt/", label: "Facebook" },
                { icon: Linkedin, href: "https://www.linkedin.com/company/akdeniz-%C3%BCniversitesi-giri%C5%9Fimcilik-ve-kariyer-toplulu%C4%9Fu/", label: "LinkedIn" },
              ].map((s) => (
                <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors" title={s.label} aria-label={s.label}>
                  <s.icon className="w-3.5 h-3.5 text-white/40 hover:text-white transition-colors" />
                </a>
              ))}
            </div>
          </div>

          {/* Developed by Mehmet Yiğit Kasap — https://www.linkedin.com/in/mehmet-yigit-kasap/ */}
          {/* Pages */}
          <div>
            <h4 className="font-display font-semibold text-[11px] text-white/70 uppercase tracking-wider mb-4">Sayfalar</h4>
            <ul className="flex flex-col gap-3">
              {NAV.map(n => (
                <li key={n.id}><button onClick={() => navigate(n.id)} className="block text-xs h-4 text-white/35 hover:text-white transition-colors">{n.label}</button></li>
              ))}
            </ul>
          </div>

          {/* Quick */}
          <div>
            <h4 className="font-display font-semibold text-[11px] text-white/70 uppercase tracking-wider mb-4">Hızlı Erişim</h4>
            <ul className="flex flex-col gap-3">
              {["Girişimcilik Zirvesi", "Kariyer Günleri", "Sen de GKT'li Ol", "Blog & Haberler"].map((l, i) => (
                <li key={i}><button onClick={() => navigate(i < 2 ? "etkinlikler" : i === 2 ? "iletisim" : "blog")} className="flex items-center gap-1 text-xs h-4 text-white/35 hover:text-white transition-colors group">{l}<ArrowUpRight className="w-2.5 h-2.5 opacity-0 group-hover:opacity-100 transition-opacity" /></button></li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-display font-semibold text-[11px] text-white/70 uppercase tracking-wider mb-4">Yasal</h4>
            <ul className="flex flex-col gap-3">
              {[
                { label: "Gizlilik Politikası", id: "gizlilik" },
                { label: "Kullanım Şartları", id: "kullanim-sartlari" },
                { label: "KVKK Aydınlatma", id: "kvkk" },
                { label: "Çerez Politikası", id: "cerez" },
              ].map(l => (
                <li key={l.id}><button onClick={() => navigate(l.id)} className="block text-xs h-4 text-white/35 hover:text-white transition-colors">{l.label}</button></li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-display font-semibold text-[11px] text-white/70 uppercase tracking-wider mb-4">İletişim</h4>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5"><MapPin className="w-3.5 h-3.5 text-red-400 mt-0.5 shrink-0" /><p className="text-xs text-white/35 leading-relaxed">{settings.contact_address || "Akdeniz Üniversitesi, Konyaaltı / Antalya"}</p></div>
              <div className="flex items-center gap-2.5"><Mail className="w-3.5 h-3.5 text-red-400 shrink-0" /><span className="text-xs text-white/35">{settings.contact_email || "info@akdenizgkt.com"}</span></div>
            </div>
          </div>
        </div>
      </div>

      <div className="relative border-t border-white/5">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-[10px] text-white/20">© 2026 Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu.</p>
          <p className="text-[10px] text-white/15">Medya & IT Departmanı tarafından ❤️ ile geliştirildi.</p>
        </div>
      </div>
    </footer>
  );
}
