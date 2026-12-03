import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import sharp from 'sharp';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { requireAuth, optionalAuth } from './auth.js';
import { renderPage, renderApp } from './seo.js';

// Import routes
import authRoutes from './routes/auth.js';
import teamRoutes from './routes/team.js';
import eventsRoutes from './routes/events.js';
import blogRoutes from './routes/blog.js';
import sponsorsRoutes from './routes/sponsors.js';
import clubcardRoutes from './routes/clubcard.js';
import hediyeKurasiRoutes, { purgeOldEntries } from './routes/hediyeKurasi.js';
import settingsRoutes from './routes/settings.js';
import messagesRoutes from './routes/messages.js';
import milestonesRoutes from './routes/milestones.js';
import activitiesRoutes from './routes/activities.js';
import ugzRoutes from './routes/ugz.js';
import mediaRoutes from './routes/media.js';
import rafflesRoutes from './routes/raffles.js';

// Initialize DB (runs table creation + seed)
import db from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;
const isProd = process.env.NODE_ENV === 'production';

// Trust proxy (for correct IP behind reverse proxy)
if (isProd) app.set('trust proxy', 1);

// ═══════ SECURITY MIDDLEWARE ═══════

// Helmet — security headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      // Satır içi script yok (Vite tek modül dosyası üretir); 'unsafe-inline' XSS korumasını zayıflattığı için kaldırıldı.
      // JSON-LD (<script type="application/ld+json">) çalıştırılabilir script sayılmaz, etkilenmez.
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      fontSrc: ["'self'"],   // yazı tipleri kendi sunucumuzdan (K5)
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      // Google Maps embeds hit maps.google.com and get redirected to www.google.com/maps/embed.
      // Both hosts must be allowed or the iframe shows "content blocked".
      frameSrc: ["https://maps.google.com", "https://www.google.com", "https://www.youtube.com", "https://www.youtube-nocookie.com"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// Tarayıcı özellikleri: sitenin kullanmadığı kamera, mikrofon, konum vb. kapalı (Aralık 2026, Faz 1)
app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), browsing-topics=()');
  next();
});

// Kurallı adres (SEO): www → alan adı, http → https. Yalnızca canlıda ve sayfa isteklerinde (GET/HEAD, /api dışı).
// http → https yalnızca FORCE_HTTPS=1 ortam değişkeniyle ve vekil sunucu X-Forwarded-Proto: http gönderirse uygulanır.
// Varsayılan kapalı: LiteSpeed https isteklerinde de "http" gönderiyorsa yönlendirme döngüsü olur. Önce /api/saglik ile
// canlıda ölç (http ve https adresinden), doğruysa cPanel'de FORCE_HTTPS=1 ekle. Tarayıcılar HSTS ile zaten https'e geçer.
const CANONICAL_HOST = 'akdenizgkt.com';
if (isProd) {
  app.use((req, res, next) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api/')) return next();
    const host = String(req.headers.host || '').toLowerCase();
    const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const wrongHost = host === 'www.' + CANONICAL_HOST;
    const plainHttp = process.env.FORCE_HTTPS === '1' && proto === 'http' && (host === CANONICAL_HOST || wrongHost);
    if (wrongHost || plainHttp) return res.redirect(301, `https://${CANONICAL_HOST}${req.originalUrl}`);
    next();
  });
}

// CORS
app.use(cors({
  origin: isProd ? (process.env.CORS_ORIGIN || 'https://akdenizgkt.com') : 'http://localhost:5173',
  credentials: true
}));

// Body parser with size limit
app.use(express.json({ limit: '1mb' }));

// Prevent browser caching of JSON API responses so admin reorders show up instantly.
app.use('/api/', (req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// Global rate limit
const isDev = process.env.NODE_ENV !== 'production';
app.use('/api/', rateLimit({
  windowMs: 60 * 1000,
  max: isDev ? 1000 : 100,
  // Hediye kurası katılım uçları: kampüs Wi-Fi'ında yüzlerce öğrenci aynı IP'den gelir;
  // bu uçların kendi (geniş) sınırı routes/hediyeKurasi.js içinde.
  skip: (req) => req.path.startsWith('/hediye-kurasi/k/'),
  message: { error: 'Çok fazla istek. Lütfen bekleyin.' },
  standardHeaders: true,
  legacyHeaders: false,
}));

// Auth rate limit — kaba bir taşkın sınırı. Asıl koruma routes/auth.js'te: yalnızca başarısız denemeler sayılır
// (IP ve hesap başına). Kampüs ağında aynı IP'yi paylaşan ekip başarılı girişlerle kilitlenmesin diye 15/dk.
const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: isDev ? 50 : 15,
  message: { error: 'Çok fazla giriş denemesi. Lütfen bekleyin.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Message rate limit: 3 req/min per IP
const messageLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 3,
  message: { error: 'Çok fazla mesaj gönderildi. Lütfen bekleyin.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Upload rate limit: 10 req/min per IP
const uploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { error: 'Çok fazla yükleme. Lütfen bekleyin.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Destructive-action rate limit: 20 DELETE req/min per IP
const deleteLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Çok fazla silme isteği. Lütfen bekleyin.' },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', (req, res, next) => req.method === 'DELETE' ? deleteLimiter(req, res, next) : next());

// ═══════ FILE UPLOAD CONFIG ═══════
const uploadDir = path.join(__dirname, '..', 'public', 'assets', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_EXT = ['.jpg', '.jpeg', '.png', '.webp'];

// Ham dosya diske yazılmaz (uploads herkese açık): bellekte tutulur, sharp ile yeniden kodlanıp öyle kaydedilir.
const storage = multer.memoryStorage();
// Piksel sınırı: 5 MB'lık bir PNG bile 16k×16k açılıp ~1 GB bellek isteyebilir (LVE sınırında süreç düşer).
const MAX_INPUT_PIXELS = 40_000_000;

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXT.includes(ext)) return cb(new Error('Sadece jpg, jpeg, png ve webp dosyaları yüklenebilir'));
    if (!ALLOWED_MIME.includes(file.mimetype)) return cb(new Error('Geçersiz dosya türü'));
    cb(null, true);
  }
});

// ═══════ API ROUTES ═══════
// Sağlık ve vekil ölçümü: canlıda isteğin protokolü ve istemci IP'sinin vekilin arkasından doğru görünüp görünmediği.
// Kişisel veri dönmez (IP'nin kendisi yok, yalnızca evet/hayır).
app.get('/api/saglik', (req, res) => {
  const sock = String(req.socket?.remoteAddress || '');
  const loop = (a) => /^(::1|127\.|::ffff:127\.)/.test(a);
  res.json({
    ok: true,
    protokol: req.protocol,
    forwarded_proto: req.headers['x-forwarded-proto'] || null,
    forwarded_for_var: !!req.headers['x-forwarded-for'],
    ip_vekilden: req.ip !== sock,
    ip_yerel: loop(String(req.ip || '')),
    https_yonlendirme: process.env.FORCE_HTTPS === '1',
  });
});

app.use('/api/auth/login', authLimiter);
app.use('/api/auth/super-login', authLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/team', teamRoutes);
app.use('/api/events', eventsRoutes);
app.use('/api/blog', blogRoutes);
app.use('/api/sponsors', sponsorsRoutes);
app.use('/api/clubcard', clubcardRoutes);
app.use('/api/hediye-kurasi', hediyeKurasiRoutes);
// KVKK: 30 günü dolan katılımcı kayıtlarını açılışta ve 6 saatte bir sil
purgeOldEntries();
setInterval(purgeOldEntries, 6 * 3600e3).unref();
app.use('/api/settings', settingsRoutes);
// Sahte bir Authorization başlığı sınırı atlatmasın: yalnızca GEÇERLİ oturum muaf
app.use('/api/messages', (req, res, next) => { if (req.method === 'POST' && !optionalAuth(req)) messageLimiter(req, res, next); else next(); }, messagesRoutes);
app.use('/api/milestones', milestonesRoutes);
app.use('/api/activities', activitiesRoutes);
app.use('/api/ugz', ugzRoutes);
app.use('/api/media', mediaRoutes);
app.use('/api/raffles', rafflesRoutes);

// ═══════ UPLOAD ENDPOINT ═══════
app.post('/api/upload', requireAuth, uploadLimiter, upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Dosya gerekli' });

  // Path traversal check
  const origName = req.file.originalname || '';
  if (origName.includes('..') || origName.includes('/') || origName.includes('\\')) {
    return res.status(400).json({ error: 'Geçersiz dosya adı' });
  }

  const baseName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}`;
  let filePath = null;

  try {
    const opts = { limitInputPixels: MAX_INPUT_PIXELS, failOn: 'error' };
    const meta = await sharp(req.file.buffer, opts).metadata();   // içerik gerçekten görsel mi
    if (!['jpeg', 'png', 'webp'].includes(meta.format)) return res.status(400).json({ error: 'Geçersiz görsel dosyası' });
    // Saydamlığı gerçekten olan görsel (logo vb.) PNG kalır; saydamlık yoksa fotoğraftır → JPEG
    // (PNG olarak yüklenmiş fotoğraflar 1 MB'ı aşıyordu; JPEG'te ~100 KB).
    const saydam = meta.hasAlpha && !(await sharp(req.file.buffer, opts).stats()).isOpaque;
    const fileName = baseName + (saydam ? '.png' : '.jpg');
    filePath = path.join(uploadDir, fileName);
    const img = sharp(req.file.buffer, opts).rotate().resize(1200, null, { withoutEnlargement: true });
    if (saydam) await img.png({ compressionLevel: 9, adaptiveFiltering: true }).toFile(filePath);
    else await img.flatten({ background: '#ffffff' }).jpeg({ quality: 80, mozjpeg: true, progressive: true }).toFile(filePath);
    res.json({ path: '/assets/uploads/' + fileName });
  } catch (e) {
    try { fs.unlinkSync(filePath); } catch { /* yazılmamış */ }
    const tooBig = /pixel limit|exceeds/i.test(e?.message || '');
    res.status(400).json({ error: tooBig ? 'Görselin çözünürlüğü çok yüksek (en fazla 40 megapiksel)' : 'Görsel okunamadı' });
  }
});

// ═══════ UPLOAD ERROR HANDLER ═══════
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'Dosya boyutu 5MB\'dan büyük olamaz' });
    return res.status(400).json({ error: 'Dosya yükleme hatası' });
  }
  if (err.message && err.message.includes('Sadece')) return res.status(400).json({ error: err.message });
  if (err.message && err.message.includes('Geçersiz dosya')) return res.status(400).json({ error: err.message });
  next(err);
});

// ═══════ CLUB CARD REDIRECTS ═══════
// Basılı GKT Club Card'lardaki QR kod https://akdenizgkt.com/clupkart adresine gidiyor — kaldırma.
// (Frontend de aynı yönlendirmeyi yapıyor; bu, sunucu yeniden başlatılınca 301 olarak devreye girer.)
// Yanlış yazımlar da /clubcard'a gider: club/clup/klub/klup/kulup/kulüp + card/kart/cart/kard,
// arada tire/alt çizgi/boşluk, başta isteğe bağlı "gkt", büyük-küçük harf ve sondaki / fark etmez.
// Eski arşiv adresleri (Aralık 2026'da 'çekiliş' yerine 'hediye kurası')
app.get(['/hediye-kurasi', '/cekilis', '/cekilis-sonuclari'], (req, res) => res.redirect(301, '/hediye'));
const CLUBCARD_ALIAS = /^\/(gkt[-_ ]?)?(club|clup|klub|klup|kulup|kulüp|kulub)[-_ ]?(card|kart|cart|kard)\/?$/i;
app.get(/.*/, (req, res, next) => {
  let p; try { p = decodeURIComponent(req.path); } catch { return next(); }
  if (p !== '/clubcard' && CLUBCARD_ALIAS.test(p)) return res.redirect(301, '/clubcard');
  next();
});
// Sondaki / : /hakkimizda/ → /hakkimizda (aynı sayfanın iki adresi olmasın). Sorgu dizgesi korunur.
app.get(/.*/, (req, res, next) => {
  if (req.path.length > 1 && req.path.endsWith('/') && !req.path.startsWith('/api/')) {
    const q = req.originalUrl.slice(req.path.length);
    // Baştaki çoklu / teke indirilir: //ornek.com/ gibi bir adres dış siteye yönlendirmeye dönüşmesin
    return res.redirect(301, '/' + req.path.replace(/^\/+|\/+$/g, '') + q);
  }
  next();
});
// /clubcard menüde ve sitemap'te yok: yalnızca link ve QR ile açılır (yönetim kararı, Kasım 2026).

// UGZ sayfası kaldırıldı (Kasım 2026) — eski linkler ana sayfaya.
app.get('/ugz', (req, res) => res.redirect(301, '/'));

// ═══════ SITEMAP ═══════
app.get('/sitemap.xml', (req, res) => {
  const posts = db.prepare("SELECT slug, updated_at FROM blog_posts WHERE slug IS NOT NULL AND slug != '' AND COALESCE(is_published, 1) = 1").all();
  const baseUrl = 'https://akdenizgkt.com';
  const staticPages = [
    { loc: '/', cf: 'weekly', p: '1.0' }, { loc: '/hakkimizda', cf: 'monthly', p: '0.8' },
    { loc: '/etkinlikler', cf: 'weekly', p: '0.8' }, { loc: '/departmanlar', cf: 'monthly', p: '0.8' },
    { loc: '/blog', cf: 'weekly', p: '0.8' }, { loc: '/iletisim', cf: 'monthly', p: '0.8' },
  ];
  let xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
  for (const pg of staticPages) xml += `  <url><loc>${baseUrl}${pg.loc}</loc><changefreq>${pg.cf}</changefreq><priority>${pg.p}</priority></url>\n`;
  for (const post of posts) xml += `  <url><loc>${baseUrl}/blog/${post.slug}</loc><changefreq>monthly</changefreq><priority>0.7</priority>${post.updated_at ? `<lastmod>${post.updated_at.split(' ')[0]}</lastmod>` : ''}</url>\n`;
  xml += '</urlset>';
  res.set('Content-Type', 'application/xml');
  res.send(xml);
});

// ═══════ PRODUCTION STATIC SERVING ═══════
if (isProd) {
  const distPath = path.join(__dirname, '..', 'dist');
  app.use(express.static(distPath, {
    index: false, // "/" de SEO katmanından geçsin (sayfaya özel meta + içerik özeti)
    maxAge: '1d',
    setHeaders: (res, filePath) => {
      // Yalnızca adı hash'li derleme dosyaları kalıcı önbelleğe alınır; aynı adla değişebilen
      // görseller (logo, etkinlik görselleri vb.) 1 gün sonra yenilenir.
      if (/-[A-Za-z0-9_-]{8}\.(js|css|woff2)$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      if (filePath.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    }
  }));
  // Bilinmeyen API adresleri asılı kalmasın
  app.use('/api', (req, res) => res.status(404).json({ error: 'Bulunamadı' }));
  // Express 5 + path-to-regexp v8 reject bare '*' — use a regex catch-all instead.
  app.get(/.*/, (req, res, next) => {
    try {
      const { status, html } = /^\/(admin|superadmin)(\/|$)/.test(req.path) ? renderApp(distPath)
        : /^\/katil\/[A-Za-z0-9_-]{20,64}$/.test(req.path) ? renderApp(distPath, 'Hediye Kurası | Akdeniz GKT')
        : renderPage(req.path, distPath);
      res.status(status).set('Cache-Control', 'no-cache').type('html').send(html);
    } catch (err) { next(err); }
  });
}

// ═══════ GLOBAL ERROR HANDLER ═══════
app.use((err, req, res, next) => {
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Geçersiz istek gövdesi (JSON okunamadı)' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'İstek çok büyük' });
  console.error(err.stack);
  res.status(500).json({ error: isProd ? 'Sunucu hatası.' : err.message });
});

async function start() {
  // db.js uses top-level await — by the time this module loads, DB is ready
  app.listen(PORT, () => {
    console.log(`GKT Backend running on http://localhost:${PORT}`);
    console.log(`Mode: ${process.env.NODE_ENV || 'development'}`);
  });
}
start();
