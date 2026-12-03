# Hediye Kurası

Etkinlikte QR ile katılım, panelde canlı takip, projeksiyonda kura ve sitede sonuç arşivi.
Kullanıcıya görünen her yerde **"çekiliş" değil "hediye kurası"** yazılır (yönetim kararı, Aralık 2026).

## Hukuki çerçeve
MPİ "Karşılığı Nakit Olmayan Piyangolar ve Çekilişler Hakkında Yönetmelik" md. 2/1-a: toplantılarda
**yalnızca toplantıya katılanlar arasında** düzenlenen ve **toplantı süresi içinde başlatılıp sonuçlandırılan**,
karşılığı nakit olmayan kuralar yönetmelik kapsamı dışındadır (izin gerekmez). Araç bu yüzden:

- Katılımı yalnızca kura açıkken alır; açıldıktan 12 saat sonra kendiliğinden kapatır.
- Salondaki ekranda gösterilen 4 haneli **salon kodunu** ister (link dışarı yayılsa da salonda olmayan katılamaz).
- Kazananları sunucuda `crypto.randomInt` ile seçer; animasyon sonucu değiştiremez, kura ikinci kez çekilemez.

**Ekibin dikkat etmesi gerekenler:** hediye nakit (para, para yerine geçen çek/kart) olamaz; kura etkinlikten
önce sosyal medyada duyurulmaz ve link paylaşılmaz; kura aynı etkinlikte yapılır. Büyük değerli hediyelerde
MPİ'nin Çekilişevi sisteminden (cekilisevi.gov.tr) görüş almak en güvenlisidir. Bu not hukuki görüş değildir.

## KVKK
- Toplanan: ad soyad, öğrenci no, bölüm. Formda aydınlatma metni ve zorunlu onay; ad yayını için ayrı, isteğe bağlı onay.
- Katılımcı kayıtları kuradan **30 gün sonra otomatik silinir** (sunucu açılışında ve 6 saatte bir).
- Sitedeki arşivde: ad yayın onayı veren kazanan tam adla, vermeyen kısaltılmış adla ("Ayşe K.") görünür. Yedekler sitede gösterilmez.
- Projeksiyonda katılımcı adları kısaltılmış gösterilir; yalnızca kazananların tam adı açıklanır.
- Öğrenci numaraları yalnızca panelde görünür.

## Etkinlik günü
1. **Önce:** Panel → Hediye Kurası → *Kura oluştur* (ad + hediye). QR ve salon kodu oluşur, katılım kapalıdır.
   Afiş için *QR'ı indir*. Bağlantıyı sosyal medyada paylaşmayın.
2. **Salonda:** *Sunum ekranı* (ya da *Yeni pencere* → projeksiyon ekranına sürükle, `F` tam ekran).
   *Katılımı aç*. Ekranda QR, salon kodu ve artan katılımcı sayısı görünür.
3. Panelde katılımcı listesi 2 saniyede bir güncellenir; hatalı/şüpheli kaydı silebilirsiniz.
4. **Kura:** *Kurayı çek* → kazanan ve yedek sayısı, kazanan başına saniye → *Kurayı başlat*.
   Katılım otomatik kapanır. *Animasyonu atla* ile tüm sonuçlar hemen görünür.
   Gelmeyen kazananın yerine sıradaki yedek geçer.
5. **Kaydet:** gösteri sonunda ya da sonuç panelinde *Hediye arşivine kaydet* → kayıt adı.
   Sonuç sitede `/hediye` sayfasında görünür (sayfa Arşiv sekmesinden açılıp kapatılır).

## Çok oturumlu kura (yoklama)
Etkinlik birden fazla oturumdan oluşuyorsa ve hediye yalnızca **bütün oturumlarda bulunanlar** arasında verilecekse:
1. Kurayı oluştururken *Yoklama* → *2 oturum* (en fazla 5). Sonradan *Düzenle*'den de değiştirilebilir.
2. **1. oturum bitince:** *Katılımı aç*. Öğrenciler QR'ı okutur, formu doldurur, salon kodunu girer.
3. **2. oturum bitince:** *2. oturum yoklamasını başlat*. 1. oturumun yoklaması kapanır, 2. oturum **yeni bir salon koduyla** açılır
   (1. oturumun kodu artık geçmez). QR aynıdır; öğrenciler aynı QR'ı yeniden okutur. Telefon ilk seferdeki bilgileri hatırlar,
   öğrenci yalnızca yeni salon kodunu girer.
4. Panelde ve sunum ekranında *bu oturumun* yoklama sayısı ve **Kuraya girecek** (bütün oturumlarda yoklaması olan) sayısı görünür.
   Katılımcı listesinde her kişinin hangi oturumlarda yoklama verdiği işaretlidir (yeşil: kuraya girer).
5. **Kura** yalnızca bütün oturumlarda yoklama verenler arasında çekilir; ekrandaki isim akışında da yalnızca onlar döner.

Öğrenci kaydı öğrenci numarasıyla tekildir; ilk kayıttaki ad ve bölüm esas alınır. Yalnızca 2. oturuma gelen biri de kaydolabilir,
ama yoklaması eksik kaldığı için kuraya girmez (telefonda bunu söyleyen bir mesaj görür).
Sınır: salon kodu yoklamanın salonda alındığını garanti etmez; kodu oturum bitiminde ekranda gösterin ve yoklamayı kısa tutun.

## Teknik
| Parça | Yer |
|---|---|
| API | `server/routes/hediyeKurasi.js` (`/api/hediye-kurasi`) |
| Tablolar | `hediye_kuralari` (`oturum_sayisi`, `aktif_oturum`), `hediye_katilimcilar`, `hediye_yoklama` (katılımcı × oturum), `hediye_sonuclar` (`server/db.js`) |
| Katılım formu | `src/KatilPage.jsx` (`/katil/<anahtar>`, site düzeni dışında, noindex) |
| Panel | `src/admin/AdminHediye.jsx` (liste, ayrıntı, sunum ekranı), `src/admin/HediyeKuraEkrani.jsx` (kurulum + gösteri) |
| Site arşivi | `HediyePage` → `/hediye` (`src/App.jsx`); eski `/hediye-kurasi`, `/cekilis`, `/cekilis-sonuclari` 301 ile yönlenir |

- Katılım uçları genel hız sınırından muaftır (kampüs Wi-Fi'ında yüzlerce kişi tek IP'yi paylaşır); kendi sınırları vardır (katılım 600/dk/IP).
- Yük testi (yerel): 2000 eşzamanlı katılım 1,5 sn, hata yok. Veritabanı katmanının bellek düzeltmesi bu yük için gereklidir (bkz. `server/db.js` başındaki not).
- Yetki (K1, Aralık 2026): kura oluşturma, açma/kapatma, sonraki oturum, çekme, kaydetme ve silme koordinatör ve admin; direktör kuraları, QR'ı ve canlı sayıyı görür.
- Eski (tek oturumlu) kuraların katılımcılarına açılışta 1. oturum yoklaması yazılır (`server/db.js` göçü); davranış değişmez.
