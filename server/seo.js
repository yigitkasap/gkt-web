/**
 * Sunucu tarafı SEO / yapay zeka arama katmanı
 *
 * Site tek sayfa React uygulaması (SPA). JavaScript çalıştırmayan tarayıcılar (GPTBot, ClaudeBot,
 * PerplexityBot, WhatsApp/LinkedIn/X önizlemeleri, Bing'in bir kısmı) her sayfada aynı boş kabuğu görüyordu.
 * Bu modül her istek için index.html'e şunları ekler:
 *   - sayfaya özel <title>, description, canonical, robots, Open Graph ve Twitter etiketleri
 *   - JSON-LD yapılandırılmış veri (Organization, WebSite, BreadcrumbList, FAQPage, Event, BlogPosting)
 *   - #root içine sayfanın gerçek içeriğinden üretilmiş okunabilir HTML özeti
 *
 * React açılınca #root içeriğini kendi çizdiği sayfayla değiştirir; özet görsel olarak gizlidir
 * (ekran okuyucu/kopya ile aynı içerik — gizleme değil, JS'siz okuyucular için anlık görüntü).
 * Başlık/meta etiketleri data-rh="true" taşır: react-helmet-async açılışta bunları kendi etiketleriyle değiştirir,
 * böylece JS çalıştıran tarayıcılarda tekrar eden (duplicate) etiket oluşmaz. JSON-LD ise yalnızca burada
 * üretilir (React tarafında yok) ve data-rh taşımaz — Helmet silmez, tek kaynak burasıdır.
 * Site haritası (/sitemap.xml) ve yapay zeka özeti (/llms.txt, /llms-full.txt) da buradan, veritabanından üretilir.
 * Bilinmeyen adresler gerçek 404 döner (önceden her adres 200 dönüyordu → "soft 404").
 */
import fs from 'fs';
import path from 'path';
import db from './db.js';
import { UPCOMING_WHERE, PAST_WHERE } from './lib/eventFilters.js';
// İçerik, React tarafıyla aynı kaynaktan okunur. Sunucuda src/ eksik olsa bile site düşmesin diye
// import hataya dayanıklıdır (özet o durumda yalnızca veritabanı içeriğiyle üretilir).
let DEPARTMENTS = [], ACTIVITIES = [], MILESTONES = [], HOME_FAQ = [], ABOUT_FAQ = [], CLUBCARD_PARTNERS = [], CLUBCARD_PERIOD = '';
try { ({ DEPARTMENTS, ACTIVITIES, MILESTONES, HOME_FAQ, ABOUT_FAQ } = await import('../src/fallbackData.js')); }
catch (e) { console.error('[seo] src/fallbackData.js okunamadı:', e.message); }
try { ({ CLUBCARD_PARTNERS, CLUBCARD_PERIOD } = await import('../src/clubcardData.js')); }
catch (e) { console.error('[seo] src/clubcardData.js okunamadı:', e.message); }

export const SITE = 'https://akdenizgkt.com';
const ORG_NAME = 'Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu';
const DEFAULT_IMAGE = `${SITE}/assets/og/gkt-og.jpg`;

// ─────────────────────────────────────────────── yardımcılar
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const abs = (p) => (!p ? DEFAULT_IMAGE : /^https?:\/\//.test(p) ? p : `${SITE}${p.startsWith('/') ? '' : '/'}${p}`);
const stripHtml = (html) => String(html || '')
  .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<\/(p|h[1-6]|li|blockquote|div)>|<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
const clip = (s, n = 160) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t; };
// data-rh YOK: React (Helmet) açılınca bu etiketleri silmez. Yapılandırılmış verinin tek kaynağı sunucudur;
// her adres sunucudan ilk kez açıldığında o sayfanın verisi gelir (arama motorları her adresi ayrı açar).
const jsonLd = (obj) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const isoDate = (d) => (/^\d{4}-\d{2}-\d{2}/.test(String(d || '')) ? String(d).slice(0, 10) : null);
const trDate = (d) => {
  const iso = isoDate(d); if (!iso) return d || '';
  const [y, m, g] = iso.split('-').map(Number);
  return `${g} ${['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][m - 1]} ${y}`;
};
const q = (sql, ...p) => { try { return db.prepare(sql).all(...p); } catch { return []; } };
const settings = () => Object.fromEntries(q('SELECT key, value FROM settings').map(r => [r.key, r.value]));

// ─────────────────────────────────────────────── yapılandırılmış veri
// Sosyal hesap adresleri: ?locale=tr_TR, ?lang=… gibi ekler atılır (aynı hesabın tek adresi olsun)
const cleanUrl = (u) => { try { const x = new URL(u); x.search = ''; x.hash = ''; return x.toString(); } catch { return null; } };
const socials = (s) => ['social_instagram', 'social_linkedin', 'social_youtube', 'social_twitter', 'social_facebook', 'social_tiktok']
  .map(k => s[k]).filter(u => /^https:\/\//.test(u || '')).map(cleanUrl).filter(Boolean);
// Telefon: panelde yazıldığı biçimden uluslararası biçime (+90…); tanınmazsa eklenmez
const intlPhone = (p) => { const d = String(p || '').replace(/\D/g, ''); const n = d.startsWith('90') ? d.slice(2) : d.replace(/^0/, ''); return n.length === 10 ? `+90${n}` : null; };
const ORG_DESC = "2002'den bu yana Akdeniz Üniversitesi öğrencilerine kariyer rehberliği, girişimcilik kültürü ve profesyonel gelişim fırsatları sunan öğrenci topluluğu.";

function organization(s) {
  const sameAs = socials(s);
  const phone = intlPhone(s.contact_phone);
  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    '@id': `${SITE}/#organization`,
    name: ORG_NAME,
    alternateName: ['Akdeniz GKT', 'GKT', 'Akdeniz Üniversitesi GKT'],
    url: `${SITE}/`,
    logo: { '@type': 'ImageObject', url: `${SITE}/assets/logo_gkt.png`, width: 626, height: 626 },
    image: DEFAULT_IMAGE,
    foundingDate: '2002',
    description: ORG_DESC,
    email: s.contact_email || 'info@akdenizgkt.com',
    ...(phone ? { telephone: phone } : {}),
    address: { '@type': 'PostalAddress', streetAddress: s.contact_address || 'Akdeniz Üniversitesi', addressLocality: 'Konyaaltı', addressRegion: 'Antalya', addressCountry: 'TR' },
    contactPoint: [{ '@type': 'ContactPoint', contactType: 'üyelik, sponsorluk ve iş birliği', email: s.contact_email || 'info@akdenizgkt.com', ...(phone ? { telephone: phone } : {}), areaServed: 'TR', availableLanguage: ['tr'] }],
    areaServed: [{ '@type': 'City', name: 'Antalya' }, { '@type': 'Country', name: 'Türkiye' }],
    knowsAbout: ['Girişimcilik', 'Kariyer planlama', 'Staj', 'Kariyer günleri', 'Öğrenci toplulukları', 'Etkinlik organizasyonu', 'Kişisel gelişim'],
    parentOrganization: { '@type': 'CollegeOrUniversity', name: 'Akdeniz Üniversitesi', url: 'https://www.akdeniz.edu.tr/' },
    sameAs: sameAs.length ? sameAs : ['https://www.instagram.com/akdenizgkt/', 'https://x.com/AkdenizGKT', 'https://www.facebook.com/akdenizgkt/'],
  };
}
const website = () => ({ '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE}/#website`, url: `${SITE}/`, name: 'Akdeniz GKT', inLanguage: 'tr-TR', publisher: { '@id': `${SITE}/#organization` } });
const breadcrumb = (items) => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ name: 'Anasayfa', path: '/' }, ...items].map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: `${SITE}${it.path}` })) });
const faqPage = (items) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) });
const eventUrl = (e) => (e.slug ? `${SITE}/etkinlikler/${e.slug}` : undefined);
const eventLd = (e) => {
  const start = isoDate(e.date); if (!start) return null;
  return {
    '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: start, url: eventUrl(e), inLanguage: 'tr-TR',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled',
    location: { '@type': 'Place', name: e.location || 'Akdeniz Üniversitesi', address: { '@type': 'PostalAddress', addressLocality: 'Antalya', addressCountry: 'TR' } },
    description: clip(e.description, 300) || undefined, image: e.image_path ? [abs(e.image_path)] : undefined,
    organizer: { '@type': 'Organization', name: ORG_NAME, url: `${SITE}/` },
  };
};

// ─────────────────────────────────────────────── içerik parçaları (görsel olarak gizli özet)
const section = (title, inner) => `<section><h2>${esc(title)}</h2>${inner}</section>`;
const list = (items) => `<ul>${items.join('')}</ul>`;
const faqHtml = (items) => section('Sıkça Sorulan Sorular', items.map(f => `<h3>${esc(f.q)}</h3><p>${esc(f.a)}</p>`).join(''));
const navHtml = () => `<nav aria-label="Site"><ul>${[['/', 'Anasayfa'], ['/hakkimizda', 'Hakkımızda'], ['/etkinlikler', 'Etkinlikler'], ['/departmanlar', 'Departmanlar'], ['/blog', 'Blog'], ['/iletisim', 'İletişim']].map(([h, t]) => `<li><a href="${h}">${t}</a></li>`).join('')}</ul></nav>`;
const eventTitleHtml = (e) => e.slug ? `<a href="/etkinlikler/${esc(e.slug)}">${esc(e.title)}</a>` : esc(e.title);
const eventsHtml = (title, rows) => rows.length ? section(title, list(rows.map(e => `<li><h3>${eventTitleHtml(e)}</h3><p>${esc([trDate(e.date), e.location].filter(Boolean).join(' · '))}</p>${e.description ? `<p>${esc(clip(e.description, 400))}</p>` : ''}</li>`))) : '';
const activities = () => { const r = q('SELECT title, description FROM activities ORDER BY sort_order ASC, id ASC'); return r.length ? r : ACTIVITIES.map(a => ({ title: a.title, description: a.desc })); };
const activitiesHtml = () => section('Faaliyetlerimiz', list(activities().map(a => `<li><h3>${esc(a.title)}</h3><p>${esc(a.description)}</p></li>`)));
const blogPosts = (limit) => q(`SELECT title, slug, date, excerpt, category, cover_image FROM blog_posts WHERE slug IS NOT NULL AND slug != '' AND COALESCE(is_published, 1) = 1 ORDER BY is_featured DESC, date DESC, id DESC${limit ? ' LIMIT ' + Number(limit) : ''}`);
const blogListHtml = (rows) => rows.length ? list(rows.map(p => `<li><h3><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a></h3><p>${esc([trDate(p.date), p.category].filter(Boolean).join(' · '))}</p><p>${esc(clip(p.excerpt, 300))}</p></li>`)) : '<p>Henüz yazı yok.</p>';

// ─────────────────────────────────────────────── sayfa tanımları
const LEGAL = {
  '/gizlilik': ['Gizlilik Politikası', 'Akdeniz GKT web sitesinin gizlilik politikası: hangi verilerin toplandığı ve nasıl korunduğu.'],
  '/kullanim-sartlari': ['Kullanım Şartları', 'Akdeniz GKT web sitesinin kullanım şartları.'],
  '/kvkk': ['KVKK Aydınlatma Metni', '6698 sayılı KVKK kapsamında Akdeniz GKT aydınlatma metni.'],
  '/cerez': ['Çerez Politikası', 'Akdeniz GKT web sitesinde kullanılan çerezler ve tercihleriniz.'],
};

function pageFor(pathname) {
  const s = settings();
  const base = { image: DEFAULT_IMAGE, robots: 'index, follow, max-image-preview:large', ld: [organization(s), website()] };
  const p = pathname.replace(/\/+$/, '') || '/';

  if (p === '/') {
    const up = q(`SELECT * FROM events WHERE ${UPCOMING_WHERE} ORDER BY sort_order ASC, date ASC LIMIT 3`);
    const stats = [['stat_year', 'yıllık deneyim'], ['stat_members', 'üye'], ['stat_events', 'etkinlik'], ['stat_partners', 'kurumsal paydaş']]
      .filter(([k]) => s[k]).map(([k, l]) => `<li>${esc(String(s[k]).replace(/\+?$/, '+'))} ${l}</li>`).join('');
    return { ...base, path: '/', title: `${ORG_NAME} | GKT`,
      description: "2002'den bu yana Akdeniz Üniversitesi öğrencilerine kariyer rehberliği, girişimcilik kültürü ve profesyonel gelişim fırsatları sunan öğrenci topluluğu.",
      ld: [...base.ld, faqPage(HOME_FAQ), ...up.map(eventLd).filter(Boolean)],
      body: `<h1>${esc(ORG_NAME)}</h1><p>Geleceği inşa edenler burada. Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu (GKT) olarak 2002'den bu yana binlerce öğrencinin kariyer yolculuğuna rehberlik ediyoruz: kariyer günleri, teknik geziler, Ulusal Girişimcilik Zirvesi, atölyeler ve sosyal sorumluluk projeleri.</p>${stats ? section('Rakamlarla GKT', `<ul>${stats}</ul>`) : ''}${activitiesHtml()}${eventsHtml('Yaklaşan Etkinlikler', up)}${section('Son Duyurular', blogListHtml(blogPosts(3)))}${faqHtml(HOME_FAQ)}` };
  }
  if (p === '/hakkimizda') {
    const ms = q('SELECT year, title, description FROM milestones ORDER BY sort_order ASC, year ASC');
    const rows = (ms.length ? ms : MILESTONES.map(m => ({ year: m.year, title: m.title, description: m.text })));
    return { ...base, path: p, title: 'Hakkımızda | Akdeniz GKT',
      description: "Akdeniz Üniversitesi GKT'nin vizyonu, misyonu, yönetim kadrosu ve 2002'den bugüne tarihçesi.",
      ld: [...base.ld, breadcrumb([{ name: 'Hakkımızda', path: p }]), faqPage(ABOUT_FAQ),
        { '@context': 'https://schema.org', '@type': 'AboutPage', url: `${SITE}${p}`, name: 'Hakkımızda | Akdeniz GKT', inLanguage: 'tr-TR', about: { '@id': `${SITE}/#organization` }, mainEntity: { '@id': `${SITE}/#organization` } }],
      body: `<h1>Biz Kimiz?</h1><p>2002 yılından bu yana Akdeniz Üniversitesi öğrencilerine hem akademik hem de iş yaşamlarına destek olmak, girişimcilik kültürünü yaymak ve sosyal sorumluluk alanında duyarlı bireyler yetiştirmek amacıyla faaliyet yürütüyoruz.</p>${section('Vizyonumuz', "<p>Girişimci, akılcı, ilkeli ve sorumlu yaklaşımımızla alışılmışın dışında Türkiye'nin önde gelen öğrenci topluluğu olmak.</p>")}${section('Misyonumuz', '<p>Girişimci ve yenilikçi ruha sahip, toplumsal değerlere bağlı, iyi eğitimli sosyal bireylerin yetişmesine ve her bir üyesinin networkünü, vizyonunu ve entelektüel sermayesini genişletmesine fırsat sağlamak ve öncülük etmek.</p>')}${section('Tarihçe', list(rows.map(m => `<li><strong>${esc(m.year)}</strong> — ${esc(m.title)}: ${esc(m.description)}</li>`)))}${faqHtml(ABOUT_FAQ)}` };
  }
  if (p === '/etkinlikler') {
    const up = q(`SELECT * FROM events WHERE ${UPCOMING_WHERE} ORDER BY sort_order ASC, date ASC`);
    const past = q(`SELECT * FROM events WHERE ${PAST_WHERE} ORDER BY date DESC, id DESC LIMIT 12`);
    return { ...base, path: p, title: 'Etkinlikler | Akdeniz GKT',
      description: 'Kariyer günleri, teknik geziler, girişimcilik zirveleri, atölyeler ve daha fazlası: Akdeniz GKT etkinlik takvimi ve geçmiş etkinlikler.',
      ld: [...base.ld, breadcrumb([{ name: 'Etkinlikler', path: p }]), ...up.map(eventLd).filter(Boolean),
        ...(up.length + past.length ? [{ '@context': 'https://schema.org', '@type': 'ItemList', name: 'Akdeniz GKT etkinlikleri',
          itemListElement: [...up, ...past].filter(e => e.slug).map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: eventUrl(e), name: e.title })) }] : [])],
      body: `<h1>Etkinliklerimiz</h1><p>Ulusal zirvelerden kariyer günlerine, teknik gezilerden sosyal sorumluluk projelerine tüm etkinliklerimiz.</p>${eventsHtml('Yaklaşan Etkinlikler', up) || section('Yaklaşan Etkinlikler', '<p>Yeni dönem etkinlikleri yakında duyurulacak.</p>')}${activitiesHtml()}${eventsHtml('Geçmiş Etkinlikler', past)}` };
  }
  const evSlug = p.match(/^\/etkinlikler\/([a-z0-9-]{1,200})$/)?.[1];
  if (evSlug) {
    const e = q('SELECT * FROM events WHERE slug = ?', evSlug)[0];
    if (!e) return null;
    const when = trDate(e.date);
    const desc = clip(e.description, 160) || clip(`${e.title}: ${[when, e.location].filter(Boolean).join(', ')}. Akdeniz Üniversitesi Girişimcilik ve Kariyer Topluluğu etkinliği.`, 160);
    const others = q(`SELECT title, slug, date, location FROM events WHERE id != ? AND slug IS NOT NULL AND slug != '' ORDER BY date DESC, id DESC LIMIT 4`, e.id);
    return { ...base, path: p, image: e.image_path ? abs(e.image_path) : DEFAULT_IMAGE,
      title: `${e.title}${when ? ` (${when})` : ''} | Akdeniz GKT`, description: desc, modified: isoDate(e.updated_at),
      ld: [...base.ld, breadcrumb([{ name: 'Etkinlikler', path: '/etkinlikler' }, { name: e.title, path: p }]), eventLd(e)].filter(Boolean),
      body: `<article><h1>${esc(e.title)}</h1><ul>${when ? `<li>Tarih: ${esc(when)}</li>` : ''}${e.location ? `<li>Yer: ${esc(e.location)}</li>` : ''}${e.category ? `<li>Tür: ${esc(e.category)}</li>` : ''}<li>Düzenleyen: ${esc(ORG_NAME)}</li></ul>${String(e.description || '').split(/\n+/).filter(Boolean).map(par => `<p>${esc(par)}</p>`).join('')}</article>${others.length ? section('Diğer etkinlikler', list(others.map(o => `<li><a href="/etkinlikler/${esc(o.slug)}">${esc(o.title)}</a> — ${esc([trDate(o.date), o.location].filter(Boolean).join(' · '))}</li>`))) : ''}<p><a href="/etkinlikler">Tüm etkinlikler</a></p>` };
  }
  if (p === '/departmanlar') {
    return { ...base, path: p, title: 'Departmanlar | Akdeniz GKT',
      description: 'Medya ve IT, Etkinlik ve Organizasyon, Kurumsal İlişkiler, Üye İlişkileri — Akdeniz GKT departmanları ve görev alanları.',
      ld: [...base.ld, breadcrumb([{ name: 'Departmanlar', path: p }])],
      body: `<h1>Departmanlarımız</h1><p>GKT dört ana departman altında organize oluyor. Her biri topluluğun farklı bir yetkinlik alanını temsil eder.</p>${DEPARTMENTS.map(d => section(d.name, `<p>${esc(d.desc)}</p>${list((d.tasks || []).map(t => `<li>${esc(t)}</li>`))}`)).join('')}` };
  }
  if (p === '/blog') {
    const posts = blogPosts(50);
    return { ...base, path: p, title: 'Blog & Duyurular | Akdeniz GKT',
      description: 'Kariyer rehberleri, girişimcilik yazıları, etkinlik haberleri ve topluluk duyuruları — Akdeniz GKT blogu.',
      ld: [...base.ld, breadcrumb([{ name: 'Blog', path: p }]), { '@context': 'https://schema.org', '@type': 'Blog', name: 'Akdeniz GKT Blog', url: `${SITE}/blog`, publisher: { '@id': `${SITE}/#organization` }, blogPost: posts.slice(0, 20).map(x => ({ '@type': 'BlogPosting', headline: x.title, url: `${SITE}/blog/${x.slug}`, datePublished: isoDate(x.date) || undefined })) }],
      body: `<h1>Blog &amp; Duyurular</h1>${blogListHtml(posts)}` };
  }
  const slug = p.match(/^\/blog\/([a-z0-9-]{1,200})$/i)?.[1];
  if (slug) {
    const post = q('SELECT * FROM blog_posts WHERE slug = ? AND COALESCE(is_published, 1) = 1', slug)[0];
    if (!post) return null;
    const text = stripHtml(post.content);
    const img = post.cover_image ? abs(post.cover_image) : DEFAULT_IMAGE;
    const url = `${SITE}/blog/${post.slug}`;
    return { ...base, path: p, type: 'article', image: img, title: `${post.title} | Akdeniz GKT`,
      description: clip(post.excerpt || text, 160),
      published: isoDate(post.date) || isoDate(post.created_at), modified: isoDate(post.updated_at),
      ld: [...base.ld, breadcrumb([{ name: 'Blog', path: '/blog' }, { name: post.title, path: p }]), {
        '@context': 'https://schema.org', '@type': 'BlogPosting', headline: clip(post.title, 110), description: clip(post.excerpt || text, 300),
        image: [img], datePublished: isoDate(post.date) || isoDate(post.created_at) || undefined, dateModified: isoDate(post.updated_at) || undefined,
        mainEntityOfPage: url, url, inLanguage: 'tr-TR', articleSection: post.category || undefined,
        author: { '@type': 'Organization', name: ORG_NAME, url: `${SITE}/` }, publisher: { '@id': `${SITE}/#organization` },
      }],
      body: `<article><h1>${esc(post.title)}</h1><p>${esc([trDate(post.date), post.category].filter(Boolean).join(' · '))}</p>${post.excerpt ? `<p><strong>${esc(post.excerpt)}</strong></p>` : ''}${text.split('\n').filter(Boolean).map(par => `<p>${esc(par)}</p>`).join('')}</article><p><a href="/blog">Tüm yazılar</a></p>` };
  }
  if (p === '/iletisim') {
    return { ...base, path: p, title: 'İletişim | Akdeniz GKT',
      description: 'Akdeniz GKT ile iletişime geçin: üyelik, sponsorluk ve iş birliği talepleriniz için iletişim formu ve e-posta.',
      ld: [...base.ld, breadcrumb([{ name: 'İletişim', path: p }]), { '@context': 'https://schema.org', '@type': 'ContactPage', url: `${SITE}${p}`, about: { '@id': `${SITE}/#organization` } }],
      body: `<h1>İletişim</h1><p>Üyelik, sponsorluk ve iş birliği talepleriniz için bize yazın.</p><ul><li>E-posta: ${esc(s.contact_email || 'info@akdenizgkt.com')}</li><li>Adres: ${esc(s.contact_address || 'Akdeniz Üniversitesi, Konyaaltı / Antalya')}</li></ul>` };
  }
  if (p === '/clubcard') {
    // Yönetim kararı: Club Card yalnızca link/QR ile açılır — arama sonuçlarında listelenmez.
    // Liste panelden yönetilir (clubcard_partners); tablo okunamazsa başlangıç verisine düşer.
    const rows = q('SELECT * FROM clubcard_partners WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
      .map(r => { let offers = []; try { offers = JSON.parse(r.offers || '[]'); } catch {} return { ...r, offers }; });
    const partners = rows.length ? rows : CLUBCARD_PARTNERS;
    const period = s.clubcard_period || CLUBCARD_PERIOD;
    const offerText = (o) => o.discount ? `%${o.discount} indirim${o.scope ? ` (${o.scope})` : ''}` : o.scope;
    return { ...base, path: p, robots: 'noindex, follow', image: `${SITE}/assets/clubcard/kart-on.jpg`,
      title: 'GKT Club Card | Akdeniz GKT',
      description: `GKT Club Card ile GKT Mutfak üyeleri Antalya'da ${partners.length} anlaşmalı işletmede indirimden yararlanır (${period}).`,
      ld: [organization(s)],
      body: `<h1>GKT Club Card</h1><p>Bir kart, birçok ayrıcalık. GKT Mutfak üyelerine ${esc(period)} döneminde geçerli indirimler.</p>${list(partners.map(x => `<li>${esc(x.name)} — ${esc((x.offers || []).map(offerText).join(', '))}${x.branch ? ` · ${esc(x.branch)}` : ''}${x.conditions ? ` · ${esc(String(x.conditions).split(String.fromCharCode(10)).join('; '))}` : ''}</li>`))}` };
  }
  if (p === '/hediye') {
    return { ...base, path: p, robots: 'noindex, follow', title: 'Hediye Kurası | Akdeniz GKT', description: 'Akdeniz GKT etkinliklerinde yapılan hediye kuralarının sonuçları.', ld: [organization(s)], body: '<h1>Hediye Kurası</h1>' };
  }
  if (LEGAL[p]) {
    const [t, d] = LEGAL[p];
    return { ...base, path: p, title: `${t} | Akdeniz GKT`, description: d, ld: [organization(s), breadcrumb([{ name: t, path: p }])], body: `<h1>${esc(t)}</h1><p>${esc(d)}</p>` };
  }
  return null; // bilinmeyen adres → 404
}

// ─────────────────────────────────────────────── HTML üretimi
let cache = { file: null, mtime: 0, html: '' };
function template(distPath) {
  const file = path.join(distPath, 'index.html');
  const st = fs.statSync(file);
  if (cache.file !== file || cache.mtime !== st.mtimeMs) {
    const raw = fs.readFileSync(file, 'utf8')
      // Sabit başlık/açıklama/OG/Twitter etiketlerini çıkar — sayfaya özel olanlar eklenecek
      .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
      .replace(/<meta\s+(name|property)="(description|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/gi, '');
    cache = { file, mtime: st.mtimeMs, html: raw };
  }
  return cache.html;
}

function headTags(pg, status) {
  const url = `${SITE}${pg.path === '/' ? '/' : pg.path}`;
  const t = [
    `<title data-rh="true">${esc(pg.title)}</title>`,
    `<meta data-rh="true" name="description" content="${esc(pg.description)}">`,
    `<meta data-rh="true" name="robots" content="${status === 404 ? 'noindex, follow' : pg.robots}">`,
  ];
  if (status !== 404) t.push(`<link data-rh="true" rel="canonical" href="${esc(url)}">`);
  t.push(
    `<meta data-rh="true" property="og:type" content="${pg.type || 'website'}">`,
    `<meta data-rh="true" property="og:site_name" content="Akdeniz GKT">`,
    `<meta data-rh="true" property="og:locale" content="tr_TR">`,
    `<meta data-rh="true" property="og:title" content="${esc(pg.title)}">`,
    `<meta data-rh="true" property="og:description" content="${esc(pg.description)}">`,
    `<meta data-rh="true" property="og:url" content="${esc(url)}">`,
    `<meta data-rh="true" property="og:image" content="${esc(pg.image)}">`,
    `<meta data-rh="true" name="twitter:card" content="summary_large_image">`,
    `<meta data-rh="true" name="twitter:site" content="@AkdenizGKT">`,
    `<meta data-rh="true" name="twitter:title" content="${esc(pg.title)}">`,
    `<meta data-rh="true" name="twitter:description" content="${esc(pg.description)}">`,
    `<meta data-rh="true" name="twitter:image" content="${esc(pg.image)}">`,
  );
  if (pg.published) t.push(`<meta data-rh="true" property="article:published_time" content="${pg.published}">`);
  if (pg.modified) t.push(`<meta data-rh="true" property="article:modified_time" content="${pg.modified}">`);
  for (const obj of pg.ld || []) t.push(jsonLd(obj));
  return t.join('\n    ');
}

// Görsel olarak gizli ama erişilebilir anlık görüntü — React açılınca yerine gerçek sayfa çizilir.
const SNAPSHOT_STYLE = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);white-space:normal;border:0';

export function renderPage(pathname, distPath) {
  let pg = pageFor(pathname);
  let status = 200;
  if (!pg) {
    status = 404;
    pg = { path: pathname, title: 'Sayfa bulunamadı | Akdeniz GKT', description: 'Aradığınız sayfa bulunamadı. Anasayfaya dönerek Akdeniz GKT etkinliklerine, blog yazılarına ve iletişim bilgilerine ulaşabilirsiniz.', image: DEFAULT_IMAGE, robots: 'noindex, follow', ld: [], body: '<h1>Sayfa bulunamadı</h1><p><a href="/">Anasayfaya dön</a></p>' };
  }
  const html = template(distPath)
    // Fonksiyonla değiştirilir: başlık/içerikteki `$&`, `$'` gibi dizgeler özel desen olarak yorumlanmasın
    .replace('</head>', () => `    ${headTags(pg, status)}\n  </head>`)
    .replace('<div id="root"></div>', () => `<div id="root"><div style="${SNAPSHOT_STYLE}">${navHtml()}<main>${pg.body}</main></div></div>`);
  return { status, html };
}

// Uygulama yolları: arama motoruna kapalı, anlık görüntü yok.
export function renderApp(distPath, title = 'Yönetim Paneli | Akdeniz GKT') {
  const html = template(distPath).replace('</head>', () => `    <title>${esc(title)}</title>\n    <meta name="robots" content="noindex, nofollow">\n  </head>`);
  return { status: 200, html };
}

// ─────────────────────────────────────────────── site haritası
const maxDate = (...ds) => ds.map(isoDate).filter(Boolean).sort().pop() || null;
const today = () => new Date().toISOString().slice(0, 10);
// Gelecek tarihli bir yazı/etkinlik "son değişiklik" sayılmaz
const notFuture = (d) => (d && d <= today() ? d : null);

export function sitemapXml() {
  const posts = q("SELECT slug, date, created_at, updated_at FROM blog_posts WHERE slug IS NOT NULL AND slug != '' AND COALESCE(is_published, 1) = 1 ORDER BY date DESC, id DESC");
  const events = q("SELECT slug, date, created_at, updated_at FROM events WHERE slug IS NOT NULL AND slug != '' ORDER BY date DESC, id DESC");
  // Blogda updated_at ilk kurulumda hepsine aynı gün yazılmıştı; yayın tarihinden eskiyse yayın tarihi esas alınır
  const postMod = (x) => notFuture(maxDate(x.date, x.updated_at)) || notFuture(isoDate(x.created_at));
  const eventMod = (x) => notFuture(maxDate(x.updated_at, x.created_at));
  const lastPost = posts.map(postMod).filter(Boolean).sort().pop() || null;
  const lastEvent = events.map(eventMod).filter(Boolean).sort().pop() || null;
  const urls = [
    { loc: '/', lastmod: maxDate(lastPost, lastEvent), cf: 'weekly', p: '1.0' },
    { loc: '/hakkimizda', cf: 'monthly', p: '0.8' },
    { loc: '/etkinlikler', lastmod: lastEvent, cf: 'weekly', p: '0.9' },
    { loc: '/departmanlar', cf: 'monthly', p: '0.6' },
    { loc: '/blog', lastmod: lastPost, cf: 'weekly', p: '0.8' },
    { loc: '/iletisim', cf: 'yearly', p: '0.6' },
    ...events.map(x => ({ loc: `/etkinlikler/${x.slug}`, lastmod: eventMod(x), cf: 'monthly', p: '0.7' })),
    ...posts.map(x => ({ loc: `/blog/${x.slug}`, lastmod: postMod(x), cf: 'monthly', p: '0.7' })),
  ];
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map(u => `  <url><loc>${esc(SITE + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.cf}</changefreq><priority>${u.p}</priority></url>`).join('\n')
    + '\n</urlset>\n';
}

// ─────────────────────────────────────────────── yapay zeka özeti (llms.txt)
// Yalnızca sitede/veritabanında yazılı bilgiler kullanılır; tahmin ya da elle yazılmış ve eskiyen rakam yok.
export function llmsTxt(full = false) {
  const s = settings();
  const L = [];
  const line = (x = '') => L.push(x);
  const stat = (k) => (s[k] ? String(s[k]).replace(/\+?$/, '+') : null);
  line(`# ${ORG_NAME} (Akdeniz GKT)`); line();
  line(`> ${ORG_DESC}`); line();
  line('## Genel bilgi');
  line(`- Resmi adı: ${ORG_NAME}`);
  line('- Kısa adı: GKT, Akdeniz GKT');
  line('- Kuruluş: 2002');
  line('- Bağlı olduğu kurum: Akdeniz Üniversitesi (https://www.akdeniz.edu.tr/)');
  line(`- Adres: ${s.contact_address || 'Akdeniz Üniversitesi, Konyaaltı / Antalya'}`);
  line(`- Web sitesi: ${SITE}/`);
  line(`- E-posta: ${s.contact_email || 'info@akdenizgkt.com'}`);
  for (const [k, label] of [['stat_members', 'Toplam üye'], ['stat_events', 'Düzenlenen etkinlik'], ['stat_partners', 'Kurumsal paydaş'], ['stat_year', 'Deneyim (yıl)']]) {
    if (stat(k)) line(`- ${label}: ${stat(k)} (sitedeki güncel rakam, ${today()})`);
  }
  line();
  line('## Faaliyet alanları');
  for (const a of activities()) line(full ? `- **${a.title}**: ${clip(a.description, 400)}` : `- ${a.title}`);
  line();
  const up = q(`SELECT * FROM events WHERE ${UPCOMING_WHERE} ORDER BY date ASC`);
  const past = q(`SELECT * FROM events WHERE ${PAST_WHERE} ORDER BY date DESC, id DESC LIMIT ${full ? 30 : 8}`);
  const evLine = (e) => `- [${e.title}](${eventUrl(e) || SITE + '/etkinlikler'}) — ${[trDate(e.date), e.location].filter(Boolean).join(', ')}${full && e.description ? `: ${clip(e.description, 300)}` : ''}`;
  line('## Yaklaşan etkinlikler');
  if (up.length) up.forEach(e => line(evLine(e))); else line('- Şu an duyurulmuş yaklaşan etkinlik yok; yeni etkinlikler https://akdenizgkt.com/etkinlikler ve Instagram @akdenizgkt hesabında duyurulur.');
  line();
  if (past.length) { line('## Geçmiş etkinlikler'); past.forEach(e => line(evLine(e))); line(); }
  if (full) {
    line('## Vizyon'); line("Girişimci, akılcı, ilkeli ve sorumlu yaklaşımımızla alışılmışın dışında Türkiye'nin önde gelen öğrenci topluluğu olmak."); line();
    line('## Misyon'); line('Girişimci ve yenilikçi ruha sahip, toplumsal değerlere bağlı, iyi eğitimli sosyal bireylerin yetişmesine ve her bir üyesinin networkünü, vizyonunu ve entelektüel sermayesini genişletmesine fırsat sağlamak ve öncülük etmek.'); line();
    line('## Departmanlar');
    for (const d of DEPARTMENTS) { line(`### ${d.name}`); line(d.desc); if (d.tasks?.length) line(`- Görev alanları: ${d.tasks.join(', ')}`); line(); }
    const ms = q('SELECT year, title, description FROM milestones ORDER BY sort_order ASC, year ASC');
    const rows = ms.length ? ms : MILESTONES.map(m => ({ year: m.year, title: m.title, description: m.text }));
    if (rows.length) { line('## Tarihçe'); rows.forEach(m => line(`- ${m.year}: ${m.title} — ${m.description}`)); line(); }
    const sp = q('SELECT name FROM sponsors ORDER BY sort_order ASC, id ASC');
    if (sp.length) { line('## Sponsor ve paydaşlar'); sp.forEach(x => line(`- ${x.name}`)); line(); }
  }
  const posts = blogPosts(full ? 50 : 10);
  if (posts.length) {
    line('## Blog yazıları');
    posts.forEach(x => line(`- [${x.title}](${SITE}/blog/${x.slug})${x.date ? ` (${trDate(x.date)})` : ''}${full && x.excerpt ? `: ${clip(x.excerpt, 250)}` : ''}`));
    line();
  }
  const so = socials(s);
  if (so.length) { line('## Sosyal medya'); so.forEach(u => line(`- ${u}`)); line(); }
  if (full) {
    line('## Sıkça sorulan sorular');
    for (const f of [...HOME_FAQ, ...ABOUT_FAQ]) { line(`S: ${f.q}`); line(`C: ${f.a}`); line(); }
  }
  line('## Sayfalar');
  for (const [h, t] of [['/', 'Anasayfa'], ['/hakkimizda', 'Hakkımızda'], ['/etkinlikler', 'Etkinlikler'], ['/departmanlar', 'Departmanlar'], ['/blog', 'Blog'], ['/iletisim', 'İletişim']]) line(`- [${t}](${SITE}${h === '/' ? '/' : h})`);
  if (!full) { line(); line(`Ayrıntılı özet: ${SITE}/llms-full.txt`); }
  line();
  line(`Son güncelleme: ${today()} (bu dosya site veritabanından otomatik üretilir)`);
  return L.join('\n') + '\n';
}
