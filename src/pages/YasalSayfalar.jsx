// Gizlilik, kullanım şartları, KVKK ve çerez metinleri.
import { ChevronRight } from "lucide-react";

function LegalPageLayout({ title, children, navigate }) {
  return (
    <section className="py-20 md:py-28">
      <div className="max-w-4xl mx-auto px-6 sm:px-10 lg:px-16">
        <button onClick={() => navigate("home")} className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-red-500 transition-colors mb-8 group">
          <ChevronRight className="w-3.5 h-3.5 rotate-180 group-hover:-translate-x-0.5 transition-transform" /> Anasayfa
        </button>
        <h1 className="text-3xl md:text-4xl font-display font-bold text-slate-900 mb-3">{title}</h1>
        <p className="text-sm text-slate-400 mb-10">Son güncelleme: 14 Şubat 2026</p>
        <div className="prose prose-sm prose-slate max-w-none [&_h2]:text-lg [&_h2]:font-display [&_h2]:font-bold [&_h2]:text-slate-800 [&_h2]:mt-8 [&_h2]:mb-3 [&_h3]:text-base [&_h3]:font-display [&_h3]:font-semibold [&_h3]:text-slate-700 [&_h3]:mt-6 [&_h3]:mb-2 [&_p]:text-sm [&_p]:text-slate-600 [&_p]:leading-relaxed [&_p]:mb-3 [&_ul]:text-sm [&_ul]:text-slate-600 [&_ul]:space-y-1.5 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:leading-relaxed">
          {children}
        </div>
      </div>
    </section>
  );
}

/* ══════════════════════════════════════════════════════════════
   PAGE: HEDİYE KURASI ARŞİVİ
   ══════════════════════════════════════════════════════════════ */
export function GizlilikPage({ navigate }) {
  return (
    <LegalPageLayout title="Gizlilik Politikası" navigate={navigate}>
      <p>Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu (GKT) olarak kişisel verilerinizin korunmasına büyük önem veriyoruz. Bu Gizlilik Politikası, web sitemizi ziyaret ettiğinizde ve hizmetlerimizi kullandığınızda kişisel verilerinizin nasıl toplandığını, kullanıldığını ve korunduğunu açıklamaktadır.</p>

      <h2>1. Toplanan Veriler</h2>
      <p>Web sitemiz üzerinden aşağıdaki kişisel verileri toplayabiliriz:</p>
      <ul>
        <li>Ad ve soyad</li>
        <li>E-posta adresi</li>
        <li>Telefon numarası</li>
        <li>İletişim formu aracılığıyla gönderdiğiniz mesaj içerikleri</li>
        <li>Üyelik başvuru formunda paylaştığınız bilgiler</li>
      </ul>

      <h2>2. Verilerin Kullanım Amaçları</h2>
      <p>Toplanan kişisel veriler aşağıdaki amaçlarla kullanılmaktadır:</p>
      <ul>
        <li>İletişim taleplerinize yanıt verilmesi</li>
        <li>Topluluk etkinlikleri hakkında bilgilendirme yapılması</li>
        <li>Üyelik başvurularının değerlendirilmesi</li>
        <li>Hizmet kalitesinin artırılması</li>
        <li>Yasal yükümlülüklerin yerine getirilmesi</li>
      </ul>

      <h2>3. Verilerin Paylaşımı</h2>
      <p>Kişisel verileriniz, yasal zorunluluklar dışında üçüncü taraflarla paylaşılmaz. Verileriniz yalnızca Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu bünyesinde, belirtilen amaçlar doğrultusunda kullanılır.</p>

      <h2>4. Veri Güvenliği</h2>
      <p>Kişisel verilerinizin güvenliğini sağlamak için uygun teknik ve idari tedbirler alınmaktadır. Verilerinize yetkisiz erişim, kayıp veya kötüye kullanıma karşı koruma sağlanmaktadır.</p>

      <h2>5. Veri Saklama Süresi</h2>
      <p>Kişisel verileriniz, toplama amacının gerektirdiği süre boyunca veya yasal düzenlemelerin öngördüğü süre kadar saklanır. Süre sona erdiğinde veriler güvenli bir şekilde silinir veya anonim hale getirilir.</p>

      <h2>6. Haklarınız</h2>
      <p>6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında aşağıdaki haklara sahipsiniz:</p>
      <ul>
        <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme</li>
        <li>İşlenmişse buna ilişkin bilgi talep etme</li>
        <li>İşlenme amacını ve amacına uygun kullanılıp kullanılmadığını öğrenme</li>
        <li>Eksik veya yanlış işlenmiş verilerin düzeltilmesini isteme</li>
        <li>Verilerin silinmesini veya yok edilmesini isteme</li>
      </ul>

      <h2>7. İletişim</h2>
      <p>Gizlilik politikamız hakkında sorularınız için bizimle iletişime geçebilirsiniz:</p>
      <p>E-posta: info@akdenizgkt.com</p>
    </LegalPageLayout>
  );
}
export function KullanimSartlariPage({ navigate }) {
  return (
    <LegalPageLayout title="Kullanım Şartları" navigate={navigate}>
      <p>Bu web sitesini kullanarak aşağıdaki kullanım şartlarını kabul etmiş sayılırsınız. Lütfen bu şartları dikkatlice okuyunuz.</p>

      <h2>1. Genel Hükümler</h2>
      <p>Bu web sitesi, Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu (GKT) tarafından işletilmektedir. Siteye erişiminiz ve kullanımınız bu kullanım şartlarına tabidir.</p>

      <h2>2. Fikri Mülkiyet Hakları</h2>
      <p>Bu web sitesindeki tüm içerikler (metin, grafik, logo, ikon, görsel, ses, video ve yazılım dahil) Akdeniz Üniversitesi GKT'ye aittir veya lisanslıdır. Bu içeriklerin izinsiz kopyalanması, çoğaltılması, dağıtılması veya yayınlanması yasaktır.</p>

      <h2>3. Kullanıcı Yükümlülükleri</h2>
      <p>Web sitemizi kullanırken aşağıdaki kurallara uymanız gerekmektedir:</p>
      <ul>
        <li>Siteyi yalnızca yasal amaçlarla kullanmak</li>
        <li>Yanıltıcı veya yanlış bilgi paylaşmamak</li>
        <li>Sitenin işleyişini bozmaya yönelik eylemlerden kaçınmak</li>
        <li>Diğer kullanıcıların haklarına saygı göstermek</li>
        <li>Zararlı yazılım veya kod göndermemek</li>
      </ul>

      <h2>4. İletişim Formu</h2>
      <p>İletişim formu aracılığıyla gönderdiğiniz bilgilerin doğruluğundan siz sorumlusunuz. Topluluk, form aracılığıyla iletilen talepler için makul sürede yanıt vermeye çalışır ancak yanıt süresi konusunda garanti vermez.</p>

      <h2>5. Bağlantılar</h2>
      <p>Web sitemiz üçüncü taraf web sitelerine bağlantılar içerebilir. Bu bağlantılar bilgilendirme amaçlı sunulmakta olup, bağlantı verilen sitelerin içeriklerinden GKT sorumlu değildir.</p>

      <h2>6. Sorumluluk Sınırlaması</h2>
      <p>Web sitemizdeki bilgiler "olduğu gibi" sunulmaktadır. GKT, siteye erişimden veya kullanımdan doğabilecek doğrudan ya da dolaylı zararlardan sorumlu tutulamaz. Site içeriğindeki bilgilerin güncelliği, doğruluğu ve eksiksizliği konusunda garanti verilmemektedir.</p>

      <h2>7. Değişiklikler</h2>
      <p>GKT, bu kullanım şartlarını önceden bildirmeksizin değiştirme hakkını saklı tutar. Değişiklikler web sitesinde yayınlandığı anda yürürlüğe girer. Siteyi kullanmaya devam etmeniz, güncellenmiş şartları kabul ettiğiniz anlamına gelir.</p>

      <h2>8. Uygulanacak Hukuk</h2>
      <p>Bu kullanım şartları Türkiye Cumhuriyeti kanunlarına tabidir. Herhangi bir uyuşmazlık halinde Antalya Mahkemeleri ve İcra Daireleri yetkilidir.</p>
    </LegalPageLayout>
  );
}
export function KVKKPage({ navigate }) {
  return (
    <LegalPageLayout title="KVKK Aydınlatma Metni" navigate={navigate}>
      <p>Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu olarak, 6698 sayılı Kişisel Verilerin Korunması Kanunu ("KVKK") kapsamında veri sorumlusu sıfatıyla kişisel verilerinizi aşağıda açıklanan şekilde işlemekteyiz.</p>

      <h2>1. Veri Sorumlusu</h2>
      <p>Veri Sorumlusu: Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu</p>
      <p>Adres: Akdeniz Üniversitesi, Konyaaltı / Antalya</p>
      <p>E-posta: info@akdenizgkt.com</p>

      <h2>2. İşlenen Kişisel Veriler</h2>
      <p>Aşağıdaki kategorilerdeki kişisel verileriniz işlenmektedir:</p>
      <ul>
        <li><strong>Kimlik Bilgileri:</strong> Ad, soyad</li>
        <li><strong>İletişim Bilgileri:</strong> E-posta adresi, telefon numarası</li>
        <li><strong>Talep/Şikayet Bilgileri:</strong> İletişim formu mesaj içerikleri, konu başlıkları</li>
      </ul>

      <h2>3. Kişisel Verilerin İşlenme Amaçları</h2>
      <p>Kişisel verileriniz aşağıdaki amaçlarla işlenmektedir:</p>
      <ul>
        <li>İletişim faaliyetlerinin yürütülmesi</li>
        <li>Topluluk etkinlikleri hakkında bilgilendirme yapılması</li>
        <li>Üyelik süreçlerinin yönetilmesi</li>
        <li>Talep ve şikayetlerin takip edilmesi</li>
        <li>Yasal yükümlülüklerin yerine getirilmesi</li>
      </ul>

      <h2>4. Kişisel Verilerin İşlenme Hukuki Sebepleri</h2>
      <p>Kişisel verileriniz, KVKK'nın 5. maddesi kapsamında aşağıdaki hukuki sebeplere dayanılarak işlenmektedir:</p>
      <ul>
        <li>Açık rızanız</li>
        <li>Meşru menfaatlerimiz için veri işlemenin zorunlu olması</li>
        <li>Bir hakkın tesisi, kullanılması veya korunması için zorunlu olması</li>
      </ul>

      <h2>5. Kişisel Verilerin Aktarılması</h2>
      <p>Kişisel verileriniz, KVKK'nın 8. ve 9. maddelerinde belirtilen şartlara uygun olarak ve gerekli güvenlik önlemleri alınarak yalnızca yasal zorunluluk hallerinde yetkili kamu kurum ve kuruluşlarına aktarılabilir.</p>

      <h2>6. Veri Sahibi Olarak Haklarınız</h2>
      <p>KVKK'nın 11. maddesi uyarınca aşağıdaki haklara sahipsiniz:</p>
      <ul>
        <li>Kişisel verilerinizin işlenip işlenmediğini öğrenme</li>
        <li>Kişisel verileriniz işlenmişse buna ilişkin bilgi talep etme</li>
        <li>Kişisel verilerinizin işlenme amacını ve bunların amacına uygun kullanılıp kullanılmadığını öğrenme</li>
        <li>Yurt içinde veya yurt dışında kişisel verilerinizin aktarıldığı üçüncü kişileri bilme</li>
        <li>Kişisel verilerinizin eksik veya yanlış işlenmiş olması halinde bunların düzeltilmesini isteme</li>
        <li>KVKK'nın 7. maddesinde öngörülen şartlar çerçevesinde silinmesini veya yok edilmesini isteme</li>
        <li>İşlenen verilerin münhasıran otomatik sistemler vasıtasıyla analiz edilmesi suretiyle aleyhinize bir sonucun ortaya çıkmasına itiraz etme</li>
        <li>Kişisel verilerinizin kanuna aykırı olarak işlenmesi sebebiyle zarara uğramanız halinde zararın giderilmesini talep etme</li>
      </ul>

      <h2>7. Başvuru Yöntemi</h2>
      <p>Yukarıda belirtilen haklarınızı kullanmak için info@akdenizgkt.com adresine yazılı olarak başvurabilirsiniz. Başvurunuz en kısa sürede ve en geç 30 gün içinde sonuçlandırılacaktır.</p>
    </LegalPageLayout>
  );
}
export function CerezPage({ navigate }) {
  return (
    <LegalPageLayout title="Çerez Politikası" navigate={navigate}>
      <p>Bu Çerez Politikası, Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu web sitesinin çerez kullanımına ilişkin bilgileri içermektedir.</p>

      <h2>1. Çerez Nedir?</h2>
      <p>Çerezler (cookies), web sitemizi ziyaret ettiğinizde tarayıcınız aracılığıyla cihazınıza yerleştirilen küçük metin dosyalarıdır. Bu dosyalar, web sitesinin düzgün çalışmasını sağlamak, kullanıcı deneyimini geliştirmek ve site kullanımını analiz etmek amacıyla kullanılmaktadır.</p>

      <h2>2. Kullanılan Çerez Türleri</h2>

      <h3>a) Zorunlu Çerezler</h3>
      <p>Web sitesinin temel işlevlerini yerine getirmek için gereklidir. Bu çerezler olmadan site düzgün çalışmaz. Kullanıcı tercihlerini hatırlama ve oturum yönetimi gibi işlevleri kapsar.</p>

      <h3>b) Analitik Çerezler</h3>
      <p>Ziyaretçilerin web sitesini nasıl kullandığını anlamamıza yardımcı olur. Sayfa görüntüleme sayısı, ziyaret süresi ve trafik kaynakları gibi bilgileri anonim olarak toplar.</p>

      {/* Developed by Mehmet Yiğit Kasap — https://www.linkedin.com/in/mehmet-yigit-kasap/ */}
      <h3>c) Üçüncü Taraf Çerezleri</h3>
      <p>Web sitemizde yer alan Google Maps ve sosyal medya entegrasyonları gibi üçüncü taraf hizmetleri kendi çerezlerini kullanabilir. Bu çerezler ilgili üçüncü tarafların gizlilik politikalarına tabidir.</p>

      <h2>3. Çerezlerin Kullanım Amaçları</h2>
      <ul>
        <li>Web sitesinin düzgün çalışmasını sağlamak</li>
        <li>Kullanıcı tercihlerini hatırlamak</li>
        <li>Site performansını analiz etmek ve iyileştirmek</li>
        <li>Kullanıcı deneyimini kişiselleştirmek</li>
      </ul>

      <h2>4. Çerez Yönetimi</h2>
      <p>Tarayıcı ayarlarınız üzerinden çerezleri yönetebilir, silebilir veya engelleyebilirsiniz. Ancak çerezleri devre dışı bırakmanız durumunda web sitesinin bazı özellikleri düzgün çalışmayabilir.</p>
      <p>Yaygın tarayıcılarda çerez ayarları genellikle "Gizlilik" veya "Güvenlik" bölümünde bulunmaktadır.</p>

      <h2>5. Değişiklikler</h2>
      <p>Bu Çerez Politikası gerektiğinde güncellenebilir. Güncellemeler web sitesinde yayınlandığı tarihten itibaren geçerli olur.</p>

      <h2>6. İletişim</h2>
      <p>Çerez politikamız hakkında sorularınız için info@akdenizgkt.com adresinden bize ulaşabilirsiniz.</p>
    </LegalPageLayout>
  );
}
