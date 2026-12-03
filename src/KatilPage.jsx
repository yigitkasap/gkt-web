import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Gift, CheckCircle2, Lock, AlertCircle, ChevronDown, Loader2, PartyPopper } from "lucide-react";

/* Hediye kurası katılım formu — etkinlikte QR ile açılır (/katil/<anahtar>).
   Site düzeninin dışında çalışır: menü, altbilgi, çerez bandı ve site ayarı isteği yok;
   kampüs Wi-Fi'ında yüzlerce kişi aynı anda açtığında sunucuya en az yük biner.
   Metinlerde "çekiliş" kelimesi kullanılmaz (yönetim kararı): "hediye kurası". */

const FONT_BODY = { fontFamily: "'DM Sans', system-ui, sans-serif" };
const DISPLAY = "font-['Plus_Jakarta_Sans',system-ui,sans-serif]";
const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2";
const INPUT = "w-full min-h-[48px] px-4 rounded-xl border bg-white text-base text-slate-900 placeholder:text-slate-400 outline-none transition focus:ring-2 focus:ring-red-500/20";
// Oturum başına "katıldım" işareti (1. oturum eski anahtarla aynı) ve çok oturumlu kurada form bilgileri bu telefonda
const DONE_KEY = (t, o = 1) => o > 1 ? `gkt-hediye-katildi-${t}-${o}` : `gkt-hediye-katildi-${t}`;
const PROFILE_KEY = (t) => `gkt-hediye-bilgi-${t}`;

const readDone = (t, o) => { try { return localStorage.getItem(DONE_KEY(t, o)); } catch { return null; } };
const writeDone = (t, o, name) => { try { localStorage.setItem(DONE_KEY(t, o), name); } catch { /* gizli sekme vb. */ } };
const readProfile = (t) => { try { return JSON.parse(localStorage.getItem(PROFILE_KEY(t)) || 'null'); } catch { return null; } };
const writeProfile = (t, p) => { try { localStorage.setItem(PROFILE_KEY(t), JSON.stringify(p)); } catch { /* yoksay */ } };

function Shell({ children }) {
  return (
    <div className="min-h-[100dvh] bg-slate-50 flex flex-col" style={FONT_BODY}>
      <header className="bg-white border-b border-gray-100">
        <div className="max-w-md mx-auto px-5 h-16 flex items-center gap-3">
          <img src="/assets/logo/gkt-128.webp" alt="" width="40" height="40" className="w-10 h-10 object-contain" />
          <div className="leading-tight">
            <p className={`${DISPLAY} font-bold text-slate-900 text-sm`}>Akdeniz GKT</p>
            <p className="text-xs text-slate-500">Girişimcilik ve Kariyer Topluluğu</p>
          </div>
        </div>
      </header>
      <main className="flex-1 w-full max-w-md mx-auto px-5 py-6">{children}</main>
      <footer className="max-w-md mx-auto w-full px-5 pb-6 text-center text-xs text-slate-500">
        Hediyeler nakit değildir. Kura bu etkinlikte, yalnızca katılımcılar arasında yapılır.
      </footer>
    </div>
  );
}

function StatusCard({ icon: Icon, tone = "slate", title, children }) {
  const tones = { slate: "bg-slate-100 text-slate-500", red: "bg-red-50 text-red-600", green: "bg-emerald-50 text-emerald-600" };
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center shadow-lg shadow-slate-900/5">
      <div className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center ${tones[tone]}`}><Icon className="w-8 h-8" aria-hidden="true" /></div>
      <h1 className={`${DISPLAY} mt-5 text-2xl font-extrabold text-slate-900 leading-tight`}>{title}</h1>
      <div className="mt-3 text-sm text-slate-600 leading-relaxed">{children}</div>
    </div>
  );
}

function Field({ id, label, hint, error, children }) {
  return (
    <div>
      <label htmlFor={id} className={`${DISPLAY} block text-sm font-semibold text-slate-900 mb-1.5`}>{label}</label>
      {children}
      {error ? <p id={`${id}-err`} className="mt-1.5 text-sm text-red-700 flex items-start gap-1.5"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />{error}</p>
        : hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export default function KatilPage() {
  const { token } = useParams();
  const [info, setInfo] = useState(null);          // { title, prize, open, oturum, oturum_sayisi }
  const [yoklama, setYoklama] = useState(null);    // { katildigi, oturum_sayisi, kurada } — gönderimden sonra
  const [state, setState] = useState("loading");   // loading | form | closed | notfound | error | done | already
  const [form, setForm] = useState({ room_code: "", full_name: "", student_no: "", department: "", kvkk_ok: false, publish_ok: false });
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [doneName, setDoneName] = useState("");
  const [kvkkOpen, setKvkkOpen] = useState(false);
  const refs = { room_code: useRef(null), full_name: useRef(null), student_no: useRef(null), department: useRef(null), kvkk_ok: useRef(null) };

  useEffect(() => {
    let alive = true;
    fetch(`/api/hediye-kurasi/k/${encodeURIComponent(token)}`)
      .then(async r => ({ ok: r.ok, status: r.status, body: await r.json().catch(() => null) }))
      .then(({ ok, status, body }) => {
        if (!alive) return;
        if (status === 404) return setState("notfound");
        if (!ok || !body) return setState("error");
        setInfo(body);
        const prev = readDone(token, body.oturum || 1);
        if (prev) { setDoneName(prev); return setState("already"); }
        const prof = (body.oturum_sayisi || 1) > 1 ? readProfile(token) : null;
        if (prof) setForm(f => ({ ...f, ...prof, room_code: "", kvkk_ok: true }));
        setState(body.open ? "form" : "closed");
      })
      .catch(() => alive && setState("error"));
    return () => { alive = false; };
  }, [token]);

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); if (errors[k]) setErrors(e => ({ ...e, [k]: undefined })); };

  const validate = () => {
    const e = {};
    if (!/^\d{4}$/.test(form.room_code.trim())) e.room_code = "Salondaki ekranda yazan 4 haneli kodu gir.";
    const name = form.full_name.replace(/\s+/g, " ").trim();
    if (name.length < 3 || !name.includes(" ")) e.full_name = "Adını ve soyadını yaz.";
    if (!/^\d{6,15}$/.test(form.student_no.replace(/\s/g, ""))) e.student_no = "Öğrenci numaran 6–15 rakam olmalı.";
    if (form.department.trim().length < 2) e.department = "Bölümünü yaz.";
    if (!form.kvkk_ok) e.kvkk_ok = "Devam etmek için aydınlatma metnini onayla.";
    return e;
  };

  const focusFirst = (e) => {
    const first = ["room_code", "full_name", "student_no", "department", "kvkk_ok"].find(k => e[k]);
    if (first) refs[first].current?.focus();
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return focusFirst(e);
    setSending(true);
    try {
      const r = await fetch(`/api/hediye-kurasi/k/${encodeURIComponent(token)}/katil`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, room_code: form.room_code.trim(), student_no: form.student_no.replace(/\s/g, "") }),
      });
      const body = await r.json().catch(() => ({}));
      const first = form.full_name.trim().split(/\s+/)[0];
      const o = body.oturum || info?.oturum || 1;
      if (body.oturum_sayisi) setYoklama({ katildigi: body.katildigi, oturum_sayisi: body.oturum_sayisi, kurada: body.kurada });
      const remember = () => { if ((info?.oturum_sayisi || 1) > 1) writeProfile(token, { full_name: form.full_name.trim(), student_no: form.student_no.replace(/\s/g, ""), department: form.department.trim(), publish_ok: form.publish_ok }); };
      if (r.status === 201) { writeDone(token, o, first); remember(); setDoneName(first); return setState("done"); }
      if (r.status === 409 && body.already) { writeDone(token, o, first); remember(); setDoneName(first); return setState("already"); }
      if (r.status === 409) return setState("closed");
      if (body.field) { const fe = { [body.field]: body.error }; setErrors(fe); return focusFirst(fe); }
      setErrors({ form: body.error || "Bir sorun oluştu. Tekrar dene." });
    } catch {
      setErrors({ form: "Bağlantı kurulamadı. İnternetini kontrol edip tekrar dene." });
    } finally { setSending(false); }
  };

  const head = (
    <Helmet>
      <title>{info ? `${info.title} | Akdeniz GKT` : "Hediye Kurası | Akdeniz GKT"}</title>
      <meta name="robots" content="noindex, nofollow" />
      <meta name="theme-color" content="#DC2626" />
    </Helmet>
  );

  if (state === "loading") return <Shell>{head}<div className="py-24 flex justify-center" role="status" aria-label="Yükleniyor"><Loader2 className="w-8 h-8 text-red-600 animate-spin" /></div></Shell>;
  if (state === "notfound") return <Shell>{head}<StatusCard icon={AlertCircle} title="Hediye kurası bulunamadı">Bağlantı eksik ya da hatalı olabilir. Salondaki QR kodu yeniden okut.</StatusCard></Shell>;
  if (state === "error") return <Shell>{head}<StatusCard icon={AlertCircle} title="Şu an açılamadı">Bağlantında ya da sunucuda bir sorun var. Birkaç saniye sonra sayfayı yenile.
    <button onClick={() => window.location.reload()} className={`mt-5 w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-700 text-white ${DISPLAY} font-semibold ${FOCUS}`}>Sayfayı yenile</button></StatusCard></Shell>;
  const multi = (info?.oturum_sayisi || 1) > 1;
  if (state === "closed") return <Shell>{head}<StatusCard icon={Lock} title={multi ? "Yoklama şu an kapalı" : "Katılım şu an kapalı"}>{info?.title ? <><strong className="text-slate-900">{info.title}</strong> için {multi ? "yoklama" : "katılım"} şu an kapalı. </> : null}{multi ? "Yoklama her oturumun sonunda açılır; o zaman QR'ı yeniden okut." : "Kura etkinlikte, katılımcılar arasında yapılır."}</StatusCard></Shell>;
  if ((state === "done" || state === "already") && multi) {
    const n = yoklama?.oturum_sayisi || info.oturum_sayisi;
    const k = yoklama?.katildigi;
    const kurada = yoklama ? yoklama.kurada : null;
    const kalan = k != null ? n - k : null;
    return (
      <Shell>{head}
        <StatusCard icon={kurada ? PartyPopper : CheckCircle2} tone="green" title={state === "done" ? `${info.oturum}. oturum yoklaman alındı${doneName ? `, ${doneName}` : ""}!` : `${info.oturum}. oturum yoklamanı zaten verdin`}>
          {k != null && <p className="mb-3"><strong className="text-slate-900">{k} / {n}</strong> oturumda yoklaman var.</p>}
          {kurada === true && <p>Bütün oturumlara katıldın, <strong className="text-slate-900">kuradasın</strong>. Bol şans! Kazananlar etkinlikte, salondaki ekranda açıklanacak.</p>}
          {kurada === false && (info.oturum < n
            ? <p>Kuraya girmek için {kalan > 1 ? `kalan ${kalan} oturumun` : "sonraki oturumun"} sonunda da <strong className="text-slate-900">aynı QR'ı yeniden okut</strong>. Bilgilerin bu telefonda hatırlanır; yalnızca yeni salon kodunu gireceksin.</p>
            : <p>Kura yalnızca {n} oturumun hepsinde yoklama verenler arasında yapılır; eksik oturumun olduğu için bu kurada yer alamıyorsun.</p>)}
          {kurada == null && <p>Kura yalnızca {n} oturumun hepsinde yoklama verenler arasında yapılır. Her oturumun sonunda aynı QR'ı yeniden okut.</p>}
          {info?.prize && <p className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-50 text-red-700 text-sm font-semibold"><Gift className="w-4 h-4" aria-hidden="true" /> {info.prize}</p>}
          <p className="mt-5 text-xs text-slate-500">Bu sayfayı kapatabilirsin.</p>
        </StatusCard>
      </Shell>
    );
  }
  if (state === "done" || state === "already") return (
    <Shell>{head}
      <StatusCard icon={state === "done" ? PartyPopper : CheckCircle2} tone="green" title={state === "done" ? `Kaydın alındı${doneName ? `, ${doneName}` : ""}!` : "Zaten katıldın"}>
        <p>{state === "done" ? "Bol şans!" : "Bu hediye kurasına kaydın var, tekrar katılman gerekmiyor."} Kazananlar etkinlikte, salondaki ekranda açıklanacak.</p>
        {info?.prize && <p className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-red-50 text-red-700 text-sm font-semibold"><Gift className="w-4 h-4" aria-hidden="true" /> {info.prize}</p>}
        <p className="mt-5 text-xs text-slate-500">Bu sayfayı kapatabilirsin.</p>
      </StatusCard>
    </Shell>
  );

  const err = (k) => errors[k] ? "border-red-400" : "border-gray-200 focus:border-red-300";

  return (
    <Shell>{head}
      <div className="text-center mb-6">
        <span className={`${DISPLAY} inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold uppercase tracking-wider`}>
          <Gift className="w-3.5 h-3.5" aria-hidden="true" /> Hediye Kurası
        </span>
        {multi && <span className={`${DISPLAY} ml-2 inline-flex items-center px-3 py-1 rounded-full bg-slate-900 text-white text-xs font-bold uppercase tracking-wider`}>{info.oturum}. oturum yoklaması</span>}
        <h1 className={`${DISPLAY} mt-3 text-2xl font-extrabold text-slate-900 leading-tight`}>{info.title}</h1>
        {info.prize && <p className="mt-1.5 text-sm text-slate-600">Hediye: <strong className="text-slate-900">{info.prize}</strong></p>}
        {multi && <p className="mt-3 text-sm text-slate-600 bg-white border border-gray-200 rounded-xl px-3.5 py-2.5">Kura, <strong className="text-slate-900">{info.oturum_sayisi} oturumun hepsinde</strong> yoklama verenler arasında yapılır. Her oturumun sonunda bu QR'ı okutup o oturumun salon kodunu gir.</p>}
      </div>

      <form onSubmit={submit} noValidate className="bg-white rounded-2xl border border-gray-100 p-5 sm:p-6 space-y-5 shadow-lg shadow-slate-900/5">
        <Field id="room_code" label="Salon kodu" hint="Salondaki ekranda yazan 4 haneli kod." error={errors.room_code}>
          <input ref={refs.room_code} id="room_code" inputMode="numeric" pattern="[0-9]*" maxLength={4} autoComplete="off" placeholder="••••"
            value={form.room_code} onChange={e => set("room_code", e.target.value.replace(/\D/g, "").slice(0, 4))}
            aria-invalid={!!errors.room_code} aria-describedby={errors.room_code ? "room_code-err" : undefined}
            className={`${INPUT} ${err("room_code")} text-center text-2xl tracking-[0.5em] ${DISPLAY} font-bold`} />
        </Field>
        <Field id="full_name" label="Ad soyad" error={errors.full_name}>
          <input ref={refs.full_name} id="full_name" autoComplete="name" autoCapitalize="words" placeholder="Adın ve soyadın" maxLength={80}
            value={form.full_name} onChange={e => set("full_name", e.target.value)} aria-invalid={!!errors.full_name} aria-describedby={errors.full_name ? "full_name-err" : undefined}
            className={`${INPUT} ${err("full_name")}`} />
        </Field>
        <Field id="student_no" label="Öğrenci numarası" hint={multi ? "Her oturumda aynı numarayı kullan." : "Her öğrenci numarası bir kez katılabilir."} error={errors.student_no}>
          <input ref={refs.student_no} id="student_no" inputMode="numeric" autoComplete="off" placeholder="Örn. 20230801001" maxLength={20}
            value={form.student_no} onChange={e => set("student_no", e.target.value.replace(/[^\d\s]/g, ""))} aria-invalid={!!errors.student_no} aria-describedby={errors.student_no ? "student_no-err" : undefined}
            className={`${INPUT} ${err("student_no")}`} />
        </Field>
        <Field id="department" label="Bölüm" error={errors.department}>
          <input ref={refs.department} id="department" autoComplete="off" autoCapitalize="words" placeholder="Örn. İşletme" maxLength={100}
            value={form.department} onChange={e => set("department", e.target.value)} aria-invalid={!!errors.department} aria-describedby={errors.department ? "department-err" : undefined}
            className={`${INPUT} ${err("department")}`} />
        </Field>

        <div className="space-y-3 pt-1">
          <div className={`rounded-xl border ${errors.kvkk_ok ? "border-red-300 bg-red-50/50" : "border-gray-200"} p-3.5`}>
            <label className="flex items-start gap-3 cursor-pointer">
              <input ref={refs.kvkk_ok} type="checkbox" checked={form.kvkk_ok} onChange={e => set("kvkk_ok", e.target.checked)} className="mt-0.5 w-5 h-5 accent-red-600 shrink-0" aria-describedby="kvkk-metin" />
              <span className="text-sm text-slate-700 leading-snug">Aydınlatma metnini okudum; bilgilerimin bu hediye kurası için işlenmesini kabul ediyorum.</span>
            </label>
            <button type="button" onClick={() => setKvkkOpen(o => !o)} aria-expanded={kvkkOpen} aria-controls="kvkk-metin"
              className={`mt-2 ml-8 inline-flex items-center gap-1 min-h-[36px] text-sm font-semibold text-red-700 hover:text-red-800 rounded-lg ${FOCUS}`}>
              Aydınlatma metni <ChevronDown className={`w-4 h-4 transition-transform ${kvkkOpen ? "rotate-180" : ""}`} aria-hidden="true" />
            </button>
            <div id="kvkk-metin" hidden={!kvkkOpen} className="mt-2 ml-8 text-xs text-slate-600 leading-relaxed space-y-2">
              <p><strong>Veri sorumlusu:</strong> Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu (GKT).</p>
              <p><strong>İşlenen bilgiler:</strong> ad soyad, öğrenci numarası, bölüm.</p>
              <p><strong>Amaç:</strong> bu etkinlikteki hediye kurasının yapılması, her öğrencinin bir kez katılmasının sağlanması, kazananların belirlenmesi ve hediyelerin teslimi.</p>
              {multi && <p><strong>Bu telefonda:</strong> sonraki oturumlarda formu yeniden doldurmaman için ad, numara ve bölümün yalnızca bu telefonun tarayıcısında saklanır.</p>}
              <p><strong>Saklama:</strong> katılım bilgileri kuradan 30 gün sonra otomatik olarak silinir. Kazananların adı sitemizdeki hediye arşivinde kalır; ad yayın onayı vermeyen kazananların soyadı kısaltılarak gösterilir (örn. "Ayşe K."). Bilgiler üçüncü kişilerle paylaşılmaz.</p>
              <p><strong>Hakların:</strong> KVKK 11. madde kapsamındaki taleplerin için info@akdenizgkt.com adresine yazabilirsin. Ayrıntılar: <a href="/kvkk" target="_blank" rel="noopener noreferrer" className="text-red-700 underline">KVKK Aydınlatma Metni</a>.</p>
            </div>
            {errors.kvkk_ok && <p className="mt-2 ml-8 text-sm text-red-700">{errors.kvkk_ok}</p>}
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-gray-200 p-3.5 cursor-pointer">
            <input type="checkbox" checked={form.publish_ok} onChange={e => set("publish_ok", e.target.checked)} className="mt-0.5 w-5 h-5 accent-red-600 shrink-0" />
            <span className="text-sm text-slate-700 leading-snug">Kazanırsam adım ve soyadım akdenizgkt.com'daki hediye arşivinde yayımlanabilir. <span className="text-slate-500">(İsteğe bağlı)</span></span>
          </label>
        </div>

        {errors.form && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-3 flex items-start gap-2"><AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />{errors.form}</p>}

        <button type="submit" disabled={sending}
          className={`w-full min-h-[52px] rounded-xl bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-base ${DISPLAY} font-bold shadow-lg shadow-red-500/25 transition-all active:scale-[0.98] inline-flex items-center justify-center gap-2 ${FOCUS}`}>
          {sending ? <><Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" /> Gönderiliyor…</> : multi ? `${info.oturum}. oturum yoklamasını ver` : "Kuraya katıl"}
        </button>
      </form>
    </Shell>
  );
}
