// Sayfaların ortak parçaları (başlık, iskelet, SSS, form alanı, 404).
import { useState } from "react";
import { Helmet } from "react-helmet-async";
import { ArrowRight, ChevronRight, CalendarDays } from "lucide-react";

export const CardSkeleton = () => (
  <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden animate-pulse">
    <div className="h-44 bg-gray-100" />
    <div className="p-4 space-y-2">
      <div className="w-2/3 h-4 bg-gray-100 rounded" />
      <div className="w-full h-3 bg-gray-50 rounded" />
      <div className="w-4/5 h-3 bg-gray-50 rounded" />
    </div>
  </div>
);
export const UpcomingEmpty = () => (
  <div className="md:col-span-3 rounded-2xl border border-dashed border-gray-200 bg-white px-6 py-12 text-center">
    <CalendarDays className="w-7 h-7 text-red-300 mx-auto mb-3" />
    <p className="font-display font-bold text-slate-900">Yeni dönem etkinlikleri yakında</p>
    <p className="mt-1.5 text-sm text-slate-400">Takvim netleştikçe burada duyuracağız. Güncel duyurular için <a href="https://www.instagram.com/akdenizgkt/" target="_blank" rel="noopener noreferrer" className="text-red-500 hover:text-red-600 font-semibold">@akdenizgkt</a> hesabını takip et.</p>
  </div>
);
export const TeamSkeleton = () => (
  <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden animate-pulse">
    <div className="aspect-square bg-gray-100" />
    <div className="p-4 space-y-2">
      <div className="w-3/4 h-4 bg-gray-100 rounded" />
      <div className="w-1/2 h-3 bg-gray-50 rounded" />
    </div>
  </div>
);

/* ══════════════════════════════════════════════════════════════
   GLOBAL STYLES
   ══════════════════════════════════════════════════════════════ */
export function PageHeader({ icon: Icon, badge, title, desc }) {
  return (
    <section className="relative bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 overflow-hidden">
      <div className="absolute inset-0 bg-grid" />
      <div className="relative max-w-7xl mx-auto px-6 sm:px-10 lg:px-16 py-20 md:py-28">
        <div className="max-w-2xl anim-fade">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white/60 text-xs font-display font-semibold mb-5">
            <Icon className="w-3.5 h-3.5" /> {badge}
          </span>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-display font-extrabold text-white leading-tight">{title}</h1>
          <p className="mt-4 text-base md:text-lg text-white/40 leading-relaxed">{desc}</p>
        </div>
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-white to-transparent" />
    </section>
  );
}
export function SectionTitle({ badge, title, desc, align = "center" }) {
  return (
    <div className={`max-w-3xl mb-10 md:mb-14 ${align === "center" ? "mx-auto text-center" : ""}`}>
      {/* Developed by Mehmet Yiğit Kasap — https://www.linkedin.com/in/mehmet-yigit-kasap/ */}
      {badge && (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-[10px] font-display font-bold uppercase tracking-wider mb-3">
          <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> {badge}
        </span>
      )}
      <h2 className="text-2xl md:text-3xl font-display font-extrabold text-slate-900 leading-tight">{title}</h2>
      {desc && <p className="mt-3 text-sm text-slate-400 leading-relaxed max-w-xl" style={align === "center" ? { margin: "12px auto 0" } : {}}>{desc}</p>}
    </div>
  );
}
export function FAQSection({ items }) {
  const [openIdx, setOpenIdx] = useState(null);
  return (
    <div className="max-w-3xl mx-auto space-y-3">
      {items.map((item, i) => (
        <div key={i} className={`rounded-2xl border transition-all duration-300 anim-fade ${openIdx === i ? 'border-red-200 bg-red-50/30 shadow-sm' : 'border-gray-100 bg-white hover:border-red-200'}`} style={{ animationDelay: `${i * 80}ms` }}>
          <button onClick={() => setOpenIdx(openIdx === i ? null : i)} className="w-full flex items-center gap-3 px-5 py-4 text-left group">
            <ChevronRight className={`w-4 h-4 text-red-400 shrink-0 transition-transform duration-500 ease-out ${openIdx === i ? 'rotate-90' : 'group-hover:translate-x-0.5'}`} />
            <span className="font-display font-semibold text-slate-900 text-sm">{item.q}</span>
          </button>
          <div className={`grid transition-all duration-500 ease-out ${openIdx === i ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
            <div className="overflow-hidden">
              <p className="px-5 pb-5 pl-12 text-sm text-slate-500 leading-relaxed faq-answer">{item.a}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
export function FormField({ label, ...props }) {
  const id = label.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700 font-display">{label}</label>
      <input id={id} {...props} className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 hover:border-gray-300 transition-all" />
    </div>
  );
}

/* ══════════════════════════════════════════════════════════════
   LEGAL PAGES
   ══════════════════════════════════════════════════════════════ */
export function NotFoundPage({ navigate }) {
  return (
    <>
      <Helmet>
        <title>Sayfa Bulunamadı | Akdeniz GKT</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <section className="relative min-h-[60vh] flex items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 overflow-hidden">
        <div className="absolute inset-0 bg-grid" />
        <div className="relative text-center px-6 anim-fade">
          <p className="text-[120px] sm:text-[160px] font-display font-extrabold text-white/5 leading-none select-none">404</p>
          <div className="-mt-16 sm:-mt-20">
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-white mb-3">Sayfa Bulunamadı</h1>
            <p className="text-sm text-white/40 max-w-md mx-auto mb-8">Aradığınız sayfa taşınmış, silinmiş veya hiç var olmamış olabilir.</p>
            <button onClick={() => navigate("home")} className="inline-flex items-center gap-2 px-7 py-3 bg-red-500 hover:bg-red-600 text-white font-display font-semibold rounded-xl shadow-lg shadow-red-500/25 transition-all active:scale-[0.97]">
              Anasayfaya Dön <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </>
  );
}

// "2026-03-04" → "4 Mart 2026"; tanınmayan biçim olduğu gibi döner
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
export function trTarih(d) {
  const m = String(d || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${Number(m[3])} ${AYLAR[Number(m[2]) - 1]} ${m[1]}` : (d || "");
}

// Etkinlik görseli alt metni: ad + tarih + yer (görsel aramada ve ekran okuyucuda anlamlı olsun)
export const etkinlikAlt = (ev) => [ev.title, trTarih(ev.date), ev.location || ev.loc].filter(Boolean).join(" — ");
