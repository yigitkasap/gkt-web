# Güvenlik, Performans, SEO ve GEO Planı

3 Aralık 2026 · Kapsam: `server/`, `src/`, `public/`, `index.html`, canlı site (akdenizgkt.com).
Yöntem: güvenlik betiği (repo + tüm git geçmişi + canlı), npm audit, kod incelemesi (sunucu, ön yüz, SEO/GEO),
canlıda telefon ölçümü (iPhone görünümü, yavaş 4G).

## Bugünkü durum

| Alan | Durum |
|---|---|
| Güvenlik betiği | 0 kritik · 0 yüksek · 1 orta · 3 düşük (canlı dahil). Git geçmişinde 1 kritik (aşağıda Faz 0). |
| Bağımlılıklar | Canlıda çalışan paketlerde açık yok. 3 açık yalnızca geliştirme araçlarında (vite, esbuild, cross-spawn). |
| SQL enjeksiyonu | Yok; bütün sorgular parametreli. |
| Hız (telefon) | İlk boyama 0,9–1,5 sn · LCP 0,9–1,6 sn · CLS ≈ 0 · sayfa başı 0,8–1,9 MB indirme |
| Sunucu yanıtı | 230–300 ms; gzip açık (ana JS 380 KB → 122 KB) |
| SEO | Sunucu tarafı başlık/özet/JSON-LD çalışıyor, gerçek 404, robots ve llms.txt güncel |

Sorunların çoğu "açık kapı" değil, sertleştirme ve fırsat. Tek acil madde Faz 0.

---

## Faz 0 — Acil (bugün)

1. **Eski sızmış panel şifreleri** 23 Kasım'daki güvenlik betiğinde düz metin olarak repoya yeniden girdi (benim hatam).
   Dosyadan kaldırıldı, betik artık yalnızca SHA-256 özeti tutuyor (dal `guvenlik-acil`). Geriye kalan:
   - [ ] **Canlı panel şifrelerinin değiştirildiğini doğrula** (Panel → Kullanıcılar → Şifre sıfırla). Değişmediyse bugün değiştir;
         kullanılmayan eski seed hesaplarını (`medya-koord`, `uye-direktor` vb.) sil.
   - [ ] cPanel'de `JWT_SECRET` ve `RECOVERY_SECRET`'ı yenile → Stop/Start (bütün oturumlar kapanır).
   - [ ] Git geçmişinden `00e413b` içindeki şifreleri temizle (geçmiş yeniden yazılır, **force-push senin onayınla/elinle**).
2. **İletişim formu hız sınırı atlatılabiliyor:** isteğe sahte bir `Authorization` başlığı eklemek 3/dk sınırını kapatıyor.
   Çözüm: sınır, geçerli oturum yoksa uygulanacak.
3. **Görsel yükleme:** sharp'ta piksel sınırı yok (16k×16k PNG ≈ 1 GB bellek → süreç düşer); hata olursa geçici dosya silinmiyor.
   Çözüm: `limitInputPixels`, `catch`'te dosyayı sil.

## Faz 1 — Güvenlik sertleştirme (≈1–2 gün)

**Yetki modeli** (karar gerekiyor, aşağıda K1):
- Blog, etkinlik, sponsor, arşiv, tarihçe ve aktivite yazma uçları her rolde açık; direktör blog yayınlayabiliyor, arşivde kazanan adını değiştirebiliyor.
- Ekip düzenlemede direktör üyeyi başka departmana taşıyabiliyor; departmansız koordinatör/direktör herkesi düzenleyebiliyor.
- Hediye kurası: her giriş yapan katılımcı listesini (öğrenci no) görüp kura çekebiliyor.
- İletişim mesajları her role açık (bilinen ORTA).

**Kod düzeltmeleri:**
- Blog HTML temizleme regex'le yapılıyor ve atlatılabiliyor (`<img/src=x/onerror=…>`); panel editörü içeriği temizlemeden yüklüyor.
  → sunucuda `sanitize-html`, editöre yüklerken DOMPurify. (Okuma tarafı zaten güvenli: DOMPurify + CSP.)
- Giriş: kullanıcı yoksa bcrypt atlanıyor (kullanıcı adı zamanlamayla tahmin edilebilir); başarılı girişler de sınıra sayılıyor
  (kampüs ağında meşru kullanıcı kilitlenir). → sahte hash'le karşılaştır, yalnızca başarısızları say, hesap başına sınır.
- Çıkış yapınca token sunucu yeniden başlayana kadar iptal; sonra 24 saat yeniden geçerli → çıkışta `token_version++`.
- Hız sınırının gerçek istemci IP'sini gördüğü canlıda doğrulanmadı (LiteSpeed arkası) → bir kez ölç.
- Hediye kurası salon kodu: token başına yanlış deneme sınırı.
- Küçükler: medya listesinde sunucu disk yolu dönüyor; başlıklara uzunluk sınırı; bozuk JSON 500 yerine 400;
  blog slug benzersizliği; departman adları tutarsız; kurtarma girişinde şifre en az 10 karakter; sosyal bağlantılarda `https` zorunlu;
  `seo.js`'de `replace` dizgesinde `$` karakteri sayfayı bozabiliyor.
- **HTTP → HTTPS, `www` → alan adı ve sondaki `/` için 301** (şu an üçü de 200). Ayrıca `Permissions-Policy` başlığı.
- Geliştirme araçları: Vite güncellemesi (npm audit). `sql.js` 1.17 denenip bellek düzeltmesiyle birlikte ölçülsün.
- Uzun vadeli: panel oturumu `localStorage` yerine `HttpOnly` çerez (büyük iş, düşük risk; K4).

### Faz 1 durumu (3 Aralık 2026, dal `faz1-sertlestirme`)
Yapıldı ve test edildi:
- Blog HTML: sunucuda `sanitize-html` izin listesi, editöre yüklerken DOMPurify. **Canlıda bir kez Run NPM Install gerekir.**
- Giriş: yalnızca başarısız denemeler sayılır (IP başına 20, hesap başına 8 / 15 dk), başarılı giriş sayacı sıfırlar,
  olmayan kullanıcıda da bcrypt çalışır. Genel giriş sınırı 5 → 15/dk. Kurtarma girişinde yeni şifre en az 10 karakter.
- Çıkış kalıcı: token özeti süresi dolana kadar `revoked_tokens` tablosunda (sunucu yeniden başlasa da geçersiz).
- Hediye kurası salon kodu: kura + IP başına 15 dk'da 30 yanlış kod.
- Küçükler: medya listesinde disk yolu yok; içerik alanlarına uzunluk/tür sınırı; bozuk JSON 400; sosyal bağlantı ve
  LinkedIn https zorunlu; `seo.js` `$` düzeltmesi; departman adı tek yazım; paneldeki son "çekiliş" metinleri.
- `www` → alan adı ve sondaki `/` için 301; `Permissions-Policy` başlığı.
- `http` → `https`: kod hazır ama **varsayılan kapalı** (`FORCE_HTTPS=1`). Önce canlıda `/api/saglik` ölçülecek
  (LiteSpeed https isteğinde `X-Forwarded-Proto` doğru mu, gerçek IP görünüyor mu); doğruysa cPanel'de değişken eklenir.
  **Ölçüldü (3 Aralık, canlı):** https → `X-Forwarded-Proto: https`; http → başlık YOK; gerçek IP vekilden geliyor.
  Koşul "başlık https değilse" olarak düzeltildi (dal `https-yonlendirme`); yayından sonra `FORCE_HTTPS=1` eklenebilir.
- Vite 5 → 7 (geliştirme araçlarındaki açıklar kapandı, `npm audit` 0).
Kalan: `sql.js` 1.17 denemesi (bellek düzeltmesiyle birlikte ölçülmeli), K4 iptal.

## Faz 2 — Performans (≈1 gün)

| İş | Kazanç (ölçülen/tahmini) |
|---|---|
| Logo: 626×626 PNG **294 KB**, ekranda 32–36 px, her sayfada 2 kez iniyor → 96/192 px WebP + favicon seti | sayfa başı ≈ −570 KB |
| `staj-programlari.png` **1,1 MB** → WebP | −1 MB (ana sayfa/etkinlikler) |
| Etkinlik/aktivite/sponsor görselleri → WebP + `srcset`, `width/height`, LCP görseline `fetchpriority` | ≈ −%60 görsel |
| Google Fonts: 3 aile, 19 ağırlık, sayfayı bekletiyor → JetBrains Mono çıkar, 3 ağırlık, kendi sunucumuzdan (KVKK: ziyaretçi IP'si Google'a gitmez) | ilk boyama ↓ |
| `App.jsx` (1.888 satır) sayfalara bölünüp ihtiyaç anında yüklensin; `illustrations.jsx` ayrı | ana JS ≈ −%30–40 |
| Kullanılmayan yönetim kodu: `AdminUGZ.jsx` (748 satır) + UGZ API'leri (K2) | panel paketi küçülür |
| Hareket azaltma tercihi her animasyona (sayaç, kaydırma, hover); `localStorage` erişimlerine try/catch | erişilebilirlik, gizli sekme hataları |

Hedef: telefonda sayfa başı < 500 KB, LCP < 1,2 sn.

### Faz 2 durumu (3 Aralık 2026, dal `faz2-performans`, `faz1-sertlestirme` üstüne)

- **Görseller** (`scripts/gorsel-sikistir.mjs`, dosya adları aynı → veritabanındaki yollar geçerli): faaliyet 1000 px, etkinlik 1080 px, sponsor logoları 400 px (palet PNG), og 1200 px. Toplam 3,1 MB → 1,4 MB; sponsor logoları 100+ KB → 5–12 KB. `uploads/` ve `clubcard/` (resmi kart) dokunulmadı.
- **Staj Programları**: 1 MB PNG fotoğraf → 64 KB `staj-programlari.jpg`; `db.js` göçü yalnızca eski hazır yolu çevirir, PNG sunucuda kalır.
- **Logo**: `assets/logo/gkt-128.webp` (6 KB, menü/alt bilgi/panel), `gkt-512.webp` (31 KB, ana sayfa vitrini), `favicon.ico` + `favicon-32.png` + `apple-touch-icon.png`. `logo_gkt.png` og/schema için yerinde.
- **Yükleme**: saydamlığı olmayan PNG artık JPEG'e çevrilir (PNG fotoğraflar 1 MB'ı aşıyordu); saydam görsel PNG kalır.
- **Kod bölme**: `App.jsx` 1.888 → ~650 satır; Hakkımızda, Etkinlikler, Departmanlar, Blog, İletişim, Hediye ve yasal sayfalar `src/pages/` altında ayrı parça; ortak parçalar `src/ortak.jsx`. Menü bağlantısının üstüne gelince / mobil menü açılınca parça önceden iner. Ana JS 106 → 94 KB (gzip).
- `localStorage` (çerez onayı) try/catch'li; hareket azaltma `anim-slide-up`'ı da kapsıyor.
- Yerel ölçüm (iPhone, kısıtlı ağ, sıkıştırmasız yerel sunucu): ana sayfa görselleri 3,4 MB → 0,84 MB, LCP 1,18 sn.
- **Canlı ölçüm (3 Aralık, yayından sonra, iPhone, kısıtlı ağ, sayfanın tamamı kaydırılarak):** ana sayfa 3.964 → 1.046 KB, LCP 2,75 → 1,02 sn;
  Hakkımızda/Departmanlar/Blog/İletişim ~1.100 → ~230 KB; Etkinlikler 4.432 → 1.550 KB (kalan: geçmiş etkinlik küçük resimleri tam boy iniyor).
- Kalan: `illustrations.jsx` ana sayfada da kullanıldığı için ana pakette; AdminUGZ temizliği (K2); canlı ölçüm yayından sonra.
- **Yayın notu**: değişen görseller statik kökte (`akdenizg/public`) servis edildiği için pakette `public/assets/{activities,events,sponsors,og,logo}` ve `public/favicon.ico` da olmalı (`uploads/` ASLA).

## Faz 3 — Teknik SEO (≈1–2 gün)

- JS'siz botlar sayfanın başında "Bu siteyi görüntülemek için JavaScript gereklidir" görüyor → `<noscript>` metnini kaldır/kısalt.
- **Etkinlikler:** geçmiş etkinliklerde Event şeması yok, etkinliklerin kendi sayfası yok → `/etkinlikler/<ad>` sayfaları, tam adresli Event şeması,
  sitemap'e ekleme. ("Antalya kariyer günleri", etkinlik adıyla aramalar için en büyük kaldıraç.)
- **Kurum kimliği:** `EducationalOrganization`, `contactPoint`, `areaServed: Antalya`, `knowsAbout`, `sameAs` (Instagram, LinkedIn, YouTube; ileride Wikidata).
  Ad/adres/telefon her yerde aynı yazılsın.
- Hakkımızda'ya `AboutPage` şeması; SSS'yi 10–12 gerçek aranan soruya çıkar (ilk cümle doğrudan cevap, 40–60 kelime).
- Sitemap: gerçek `lastmod` (bloglar şu an hepsi 16 Mart), etkinlik sayfaları.
- `llms.txt` / `llms-full.txt`: tarihi geçmiş bilgiler var ("18. Zirve Nisan 2026'da planlanıyor", 17. Zirve 2024/2025 çelişkisi)
  → düzelt ve veritabanından otomatik üret.
- Blog ve etkinliklere kendi paylaşım görseli; görsel alt metinlerine tarih/yer; standart olmayan `ai-content-declaration` meta'sını kaldır.
- Google Search Console ve Bing Webmaster Tools'a site ve sitemap kaydı (hesap sizde olmalı).

### Faz 3 durumu (3 Aralık 2026, dal `faz3-seo`, `faz2-performans` üstüne)

- **Etkinlik sayfaları**: `/etkinlikler/<ad-yıl>` (ör. `18-ulusal-girisimcilik-zirvesi-2026`). `events.slug` + `updated_at` sütunları;
  mevcut etkinliklere açılışta adres verilir, adres bir kez verilir (başlık değişse de linkler kırılmaz). API `GET /api/events/slug/:slug`.
  Kartlar (ana sayfa, etkinlikler) sayfaya bağlı; panelde her etkinliğin yanında "sayfayı aç" bağlantısı. JS'siz özet + tam Event şeması,
  etkinliğin görseli paylaşım görseli; bilinmeyen adres 404.
- **Yapılandırılmış veri tek kaynak**: JSON-LD artık yalnızca sunucuda (`server/seo.js`) üretilir ve `data-rh` taşımaz; React'teki
  eski/eksik şemalar kaldırıldı (önceden React açılınca sunucunun zengin şemasını kendi eksik şemasıyla değiştiriyordu).
- **Kurum kimliği**: `EducationalOrganization`, `contactPoint` (e-posta + panelden telefon), `areaServed` (Antalya, Türkiye), `knowsAbout`,
  logo `ImageObject`, `sameAs` (panelden, `?locale=` gibi ekler temizlenir). Hakkımızda'ya `AboutPage`, Etkinlikler'e `ItemList`.
- **Site haritası**: etkinlik sayfaları eklendi; `lastmod` gerçek tarihten (blogda yayın tarihi/güncelleme, etkinlikte son düzenleme;
  ana sayfa/blog/etkinlikler listesi en son içerikten).
- **llms.txt / llms-full.txt** veritabanından üretilir (rakamlar paneldeki ayarlardan, etkinlikler, tarihçe, sponsorlar, blog, SSS);
  elle yazılmış eskimiş bilgiler ("18. Zirve planlanıyor", "6000+ üye") gitti. `public/llms*.txt` depodan silindi.
- `<noscript>` "JavaScript gerekli" uyarısı ve `ai-content-declaration` meta'sı kaldırıldı; tarihler sitede "4 Mart 2026" biçiminde;
  etkinlik görsellerinin alt metninde ad + tarih + yer.
- SSS'deki "2025'teki 17. Zirve" ifadesinden yıl çıkarıldı (tarihçede 2024 yazıyor — doğru yıl teyit edilince düzeltilecek).
- **Yayın notu**: statik kökte (`akdenizg/public`) eski `llms.txt` ve `llms-full.txt` varsa LiteSpeed onları sunar → yayından sonra
  sunucudan bu iki dosya silinmeli (yalnızca bu iki dosya).
- **Kalan / sizde**: Search Console + Bing kaydı ve sitemap gönderimi; SSS'yi 10–12 soruya çıkarmak için gerçek bilgiler (üyelik süreci,
  dönemler, ücret vb.); tarihçedeki 2026 satırı ("18. Zirve hazırlıkları") panelden güncellenmeli; K3 (Zirve sayfası).

## Faz 4 — GEO: yapay zeka aramalarında kaynak olmak (sürekli)

Yapay zeka cevapları açık, tarihli, kaynaklı ve kendi URL'si olan sayfaları alıntılar. Önerilen sayfalar:

| Sayfa | Hedef sorgular |
|---|---|
| `/kariyer-gunleri` — format, firma sayısı, geçmiş edisyonlar, başvuru | "kariyer günleri Antalya", "Akdeniz Üniversitesi kariyer günleri" |
| `/etkinlikler/<ad>` — her etkinlik | etkinlik adları |
| `/uye-ol` — süreç, ücret, mülakat, dönemler (SSS) | "GKT üyelik", "Akdeniz Üniversitesi topluluğa nasıl katılırım" |
| Akdeniz Üniversitesi öğrenci toplulukları rehberi | "Akdeniz Üniversitesi topluluk" |
| `/sponsorluk` — iş birlikleri, paketler | "öğrenci topluluğu sponsorluk Antalya" |
| Hakkımızda'nın ilk paragrafı: kim/ne/nerede/ne zaman tek cümlede, tarihli rakamlar | marka aramaları |
| Ulusal Girişimcilik Zirvesi sayfası (**K3**: yönetim UGZ sayfasını kaldırdı) | "Ulusal Girişimcilik Zirvesi Antalya" |

- **Blog:** ayda 2 yazı, soru başlıklı ("Antalya'da staj nasıl bulunur?", "Öğrenci CV'si nasıl hazırlanır?",
  "Antalya'da öğrenci girişimcilik ekosistemi"), başta 2–3 cümlelik cevap kutusu, sonda yazar/ekip ve kaynak.
- **Site dışı:** Google Business Profile (kampüs adresi), Wikidata kaydı, sosyal hesap biyografilerinde aynı ad + site linki,
  üniversitenin topluluklar sayfası / ATSO / sponsorlardan bağlantı.
- Bu sayfalar için **gerçek bilgiler** gerekiyor (üye sayısı ve tarihi, danışman/bağlı birim, firma sayıları, geçmiş edisyonlar).
  Tahmin yazılmayacak; bilgiler gelince yazılır.

---

## Senden gereken kararlar

- **K1 – Yetki modeli:** Direktör ne yapabilsin? Önerim: direktör yalnızca kendi departmanının içeriğini taslak olarak düzenler;
  yayınlama, silme, arşiv, mesajlar ve hediye kurası katılımcı listesi koordinatör ve admin.
- **K2 – UGZ yönetim kodu:** Panelde hâlâ "18. UGZ" var. Tamamen silinsin mi (veriler arşivlenir), dursun mu?
- **K3 – Ulusal Girişimcilik Zirvesi:** SEO açısından en değerli marka. Yalnızca tarihçe ve geçmiş edisyonları anlatan bir sayfa olarak geri gelsin mi?
- **K4 – Oturum çerezi:** Panel oturumunu `HttpOnly` çereze taşıyalım mı? (Daha güvenli; panelin giriş akışı değişir.)
- **K5 – Yazı tipleri:** Kendi sunucumuzdan sunmayı onaylıyor musun? (Görünüm aynı kalır.)

## Uygulama sırası

1. Faz 0 (bugün) → 2. Faz 1 + Faz 2 (paralel, ayrı dallar) → 3. Faz 3 → 4. Faz 4 içerik (bilgiler geldikçe).
Her aşama: ayrı dal, güvenlik betiği + mevcut test setleri (hediye kurası 31, Club Card 32, auth/KVKK 25),
telefon ölçümü, onayla `main`'e alma, tek yükleme paketi.

Yükleme notu: statik dosyaların kökü `/home/akdenizg/akdenizg/public` (public_html değil); `assets/uploads` silinmez.
Yeni `dist` paketi eskisinin üzerine açıldığında eski dosyalar kalıyor; sorun değil, ama temiz yükleme için `dist` önce silinebilir.
