import { useState } from "react";
import { useSiteData } from "../contexts/SiteDataContext";
import { postMessage } from "../api";
import { Helmet } from "react-helmet-async";
import { ArrowRight, ChevronRight, Mail, Phone, CheckCircle } from "lucide-react";
import { PageHeader, FormField } from "../ortak";

export default function IletisimPage({ navigate }) {
  const { settings } = useSiteData();
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [konuOpen, setKonuOpen] = useState(false);
  const [konu, setKonu] = useState("");
  const [errors, setErrors] = useState({});
  const konuOptions = ["Üyelik Başvurusu", "İş Birliği Teklifi", "Sponsorluk", "Etkinlik Bilgisi", "Öneri / Şikayet", "Diğer"];

  const handleIletisimSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    const form = e.target;
    const nameInput = form.querySelector('input[placeholder*="Adınız"]') || form.elements[0];
    const emailInput = form.querySelector('input[type="email"]');
    const phoneInput = form.querySelector('input[type="tel"]');
    const textarea = form.querySelector('textarea');
    const data = {
      name: nameInput?.value || '',
      email: emailInput?.value || '',
      phone: phoneInput?.value || '',
      subject: konu,
      message: textarea?.value || '',
    };
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const newErrors = {};
    if (!data.name || data.name.trim().length < 2) newErrors.name = 'Ad Soyad en az 2 karakter olmalı';
    if (!emailRegex.test(data.email)) newErrors.email = 'Geçerli bir e-posta adresi girin';
    if (data.phone && !/^[\d\s+().-]{0,20}$/.test(data.phone)) newErrors.phone = 'Geçerli bir telefon numarası girin';
    if (!data.message || data.message.trim().length < 10) newErrors.message = 'Mesaj en az 10 karakter olmalı';
    if (!konu) newErrors.konu = 'Lütfen bir konu seçin';
    if (Object.keys(newErrors).length > 0) { setErrors(newErrors); setSending(false); return; }
    setErrors({});
    const ok = await postMessage(data);
    if (ok) setSubmitted(true);
    setSending(false);
  };

  return (
    <>
      <Helmet>
        <title>İletişim | Akdeniz GKT</title>
        <meta name="description" content="Akdeniz Üniversitesi GKT ile iletişime geçin. Üyelik başvurusu, iş birliği ve sorularınız için." />
        <link rel="canonical" href="https://akdenizgkt.com/iletisim" />
        <script type="application/ld+json">{JSON.stringify({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":1,"name":"Anasayfa","item":"https://akdenizgkt.com/"},{"@type":"ListItem","position":2,"name":"İletişim","item":"https://akdenizgkt.com/iletisim"}]})}</script>
      </Helmet>
      <PageHeader icon={Mail} badge="İletişim" title="Bize Ulaşın" desc="Soru, öneri veya iş birliği tekliflerin için bizimle iletişime geçebilirsin. Üyelik başvurusu yapmak istiyorsan da doğru yerdesin!" />

      <section className="py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 lg:px-16">
          <div className="grid lg:grid-cols-2 gap-8">

            {/* Left: Info cards */}
            <div className="flex flex-col gap-5">
              {/* Topluluk Bilgileri */}
              <div className="p-7 rounded-2xl border border-gray-100 space-y-4">
                <h3 className="text-base font-display font-bold text-slate-900">Topluluk Bilgileri</h3>
                <div>
                  <p className="text-sm font-display font-semibold text-slate-800">Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu</p>
                  <p className="text-xs text-slate-400 mt-2 leading-relaxed">{settings.contact_address || "Pınarbaşı, Akdeniz Ünv. İktisadi ve İdari Bilimler Fakültesi, B Blok Bodrum Kat, 07100 Konyaaltı / Antalya"}</p>
                </div>
              </div>

              {/* Telefon & E-posta — stack on mobile, side-by-side on sm+ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                <div className="p-5 sm:p-6 rounded-2xl border border-gray-100 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center mb-3">
                    <Phone className="w-5 h-5 text-red-500" />
                  </div>
                  <p className="text-[11px] text-slate-400 font-display">Telefon</p>
                  <p className="text-sm font-display font-bold text-slate-900 mt-0.5 break-words">{settings.contact_phone || "—"}</p>
                </div>
                <a
                  href={"mailto:" + (settings.contact_email || "info@akdenizgkt.com")}
                  className="p-5 sm:p-6 rounded-2xl border border-gray-100 min-w-0 block no-underline hover:border-red-200 transition"
                >
                  <div className="w-11 h-11 rounded-xl bg-red-50 flex items-center justify-center mb-3">
                    <Mail className="w-5 h-5 text-red-500" />
                  </div>
                  <p className="text-[11px] text-slate-400 font-display">E-posta</p>
                  <p className="text-sm font-display font-bold text-red-500 mt-0.5 break-words" style={{ wordBreak: 'break-word' }}>
                    {settings.contact_email || "info@akdenizgkt.com"}
                  </p>
                </a>
              </div>

              {/* Harita */}
              <div className="p-5 rounded-2xl border border-gray-100 flex-1 flex flex-col">
                <h3 className="text-base font-display font-bold text-slate-900 mb-4">Bizi Haritada Bulun</h3>
                <div className="rounded-xl overflow-hidden border border-gray-100 flex-1">
                  <iframe
                    src="https://www.google.com/maps?q=36.894096,30.658231&t=&z=17&ie=UTF8&iwloc=&output=embed"
                    className="w-full h-full min-h-[200px] border-0"
                    allowFullScreen
                    loading="eager"
                    referrerPolicy="no-referrer-when-downgrade"
                    title="Akdeniz Üniversitesi Harita"
                  />
                </div>
              </div>
            </div>

            {/* Right: Form */}
            <div>
              <h3 className="text-xl font-display font-bold text-slate-900 mb-6">Bize Mesaj Gönderin</h3>

              {submitted ? (
                <div className="flex flex-col items-center py-16 px-8 rounded-2xl border border-emerald-200 bg-emerald-50 text-center anim-scale">
                  <CheckCircle className="w-12 h-12 text-emerald-500 mb-4" />
                  <h3 className="text-lg font-display font-bold text-slate-900 mb-2">Mesajın İletildi!</h3>
                  <p className="text-sm text-slate-400">En kısa sürede seninle iletişime geçeceğiz.</p>
                  <button onClick={() => setSubmitted(false)} className="mt-5 text-sm font-display font-semibold text-red-600 hover:text-red-700">Yeni mesaj gönder →</button>
                </div>
              ) : (
                <form className="space-y-5" onSubmit={handleIletisimSubmit}>
                  <div>
                    <FormField label="Ad Soyad" placeholder="Adınız ve soyadınız" required />
                    {errors.name && <p className="text-[10px] text-red-500 mt-1">{errors.name}</p>}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <FormField label="E-posta" type="email" placeholder="ornek@email.com" required onBlur={(e) => { const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; if (e.target.value && !emailRegex.test(e.target.value)) { setErrors(prev => ({ ...prev, email: 'Geçerli bir e-posta adresi girin' })); } else { setErrors(prev => { const { email, ...rest } = prev; return rest; }); } }} />
                      {errors.email && <p className="text-[10px] text-red-500 mt-1">{errors.email}</p>}
                    </div>
                    <div>
                      <FormField label="Telefon" type="tel" placeholder="0(5XX) XXX XX XX" />
                      {errors.phone && <p className="text-[10px] text-red-500 mt-1">{errors.phone}</p>}
                    </div>
                  </div>
                  <div className="space-y-1.5 relative">
                    <label className="block text-sm font-medium text-slate-700 font-display">Konu</label>
                    <input type="hidden" name="konu" value={konu} required />
                    <button type="button" onClick={() => setKonuOpen(!konuOpen)} className={`w-full rounded-xl border bg-white px-4 py-3 text-sm text-left flex items-center justify-between transition-all ${konuOpen ? "border-red-500 ring-2 ring-red-500/20" : "border-gray-200 hover:border-gray-300"}`}>
                      <span className={konu ? "text-slate-900" : "text-slate-300"}>{konu || "Konu seçiniz"}</span>
                      <ChevronRight className={`w-4 h-4 text-slate-400 transition-transform duration-300 ${konuOpen ? "rotate-90" : ""}`} />
                    </button>
                    <div className={`absolute left-0 right-0 top-full mt-1 bg-white rounded-xl border border-gray-200 shadow-lg z-20 overflow-hidden transition-all duration-300 origin-top ${konuOpen ? "opacity-100 scale-y-100" : "opacity-0 scale-y-0 pointer-events-none"}`}>
                      {konuOptions.map((opt, i) => (
                        <button key={i} type="button" onClick={() => { setKonu(opt); setKonuOpen(false); }} className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${konu === opt ? "bg-red-50 text-red-600 font-semibold" : "text-slate-700 hover:bg-slate-50"}`}>
                          {opt}
                        </button>
                      ))}
                    </div>
                    {errors.konu && <p className="text-[10px] text-red-500 mt-1">{errors.konu}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-sm font-medium text-slate-700 font-display">Mesajınız</label>
                    <textarea placeholder="Mesajınızı buraya yazın..." required className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 hover:border-gray-300 transition-all resize-y" style={{ minHeight: 200 }} />
                    {errors.message && <p className="text-[10px] text-red-500 mt-1">{errors.message}</p>}
                  </div>
                  <p className="text-[10px] text-slate-400 text-center">Formu göndererek <button type="button" onClick={() => navigate("gizlilik")} className="text-red-500 hover:underline">Gizlilik Politikası</button>'nı kabul etmiş olursunuz.</p>
                  <button type="submit" className="w-full flex items-center justify-center gap-2 px-7 py-3.5 bg-red-500 hover:bg-red-600 text-white font-display font-semibold rounded-xl shadow-lg shadow-red-500/25 transition-all active:scale-[0.97] text-base">
                    Mesaj Gönder <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>

          </div>
        </div>
      </section>
    </>
  );
}

/* ══════════════════════════════════════════════════════════════
   SHARED COMPONENTS
   ══════════════════════════════════════════════════════════════ */
