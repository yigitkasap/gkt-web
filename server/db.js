import { createRequire } from 'module';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { eventSlugBase, uniqueSlug } from './lib/slug.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DB_PATH = path.join(__dirname, 'database.sqlite');

/* ═══════ sql.js MOTORU ═══════
   sql-asm derlemesinin belleği sabittir ve Database.export() her çağrıda bellek sızdırır
   (bu şemayla ~128 KB; 127. export'ta "Aborted(OOM)" ve veritabanı bozulur — Aralık 2026 testleri).
   Önlem:
     1) Yazmalar biriktirilir, diske en fazla SAVE_DELAY_MS'de bir yazılır (saveDb).
     2) RECYCLE_AFTER export'tan sonra veritabanı yeni bir motor örneğine taşınır; eski örneğin
        belleği çöpe gider. Taşıma eşzamanlıdır (araya yazma giremez).
     3) Dosya önce .tmp'ye yazılıp yeniden adlandırılır; export hata verirse diske yazılmaz,
        veritabanı son sağlam dosyadan geri yüklenir. */
const require = createRequire(import.meta.url);
const SQL_PATH = require.resolve('sql.js/dist/sql-asm.js');
const SAVE_DELAY_MS = 1000;
const RECYCLE_AFTER = 40;

/** Her çağrıda ayrı belleği olan yeni bir sql.js örneği (modül önbelleği temizlenerek). */
function loadEngine() {
  delete require.cache[SQL_PATH];
  return require(SQL_PATH)();
}

let SQL = await loadEngine();
let spare = loadEngine();          // bir sonraki taşıma için önceden ısınan yedek motor
let spareReady = null;
spare.then(s => { spareReady = s; });

const openDb = (S, data) => {
  const d = data ? new S.Database(data) : new S.Database();
  try { d.exec('PRAGMA foreign_keys = ON'); } catch {}
  return d;
};

let sqlDb = fs.existsSync(DB_PATH) ? openDb(SQL, fs.readFileSync(DB_PATH)) : openDb(SQL);
let exportCount = 0;

/** Veriyi yeni motora taşır (eşzamanlı). Yedek motor hazır değilse bir sonraki fırsata bırakır. */
function recycle(data) {
  if (!spareReady) return false;
  const next = openDb(spareReady, data);
  try { sqlDb.close(); } catch {}
  sqlDb = next;
  SQL = spareReady;
  spareReady = null;
  exportCount = 0;
  spare = loadEngine();
  spare.then(s => { spareReady = s; });
  return true;
}

function writeFileAtomic(data) {
  const tmp = DB_PATH + '.tmp';
  fs.writeFileSync(tmp, Buffer.from(data));
  fs.renameSync(tmp, DB_PATH);
}

// ═══════ PERSISTENCE ═══════

let saveTimer = null;
let dirty = false;

/** Bekleyen değişiklikleri hemen diske yazar. */
export function flushDb() {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
  if (!dirty || !sqlDb) return;
  let data;
  try {
    data = sqlDb.export();
    exportCount++;
  } catch (e) {
    // Motor belleği tükendi: bozuk veriyi diske yazma, son sağlam dosyadan geri yükle.
    console.error('[db] export başarısız, son kayıttan geri yükleniyor:', e.message);
    dirty = false;
    if (!recycle(fs.existsSync(DB_PATH) ? fs.readFileSync(DB_PATH) : undefined)) {
      SQL = null; throw e;
    }
    return;
  }
  writeFileAtomic(data);
  dirty = false;
  if (exportCount >= RECYCLE_AFTER) recycle(data);
}

/** Değişikliği işaretler; diske yazma SAVE_DELAY_MS içinde toplu yapılır. */
export function saveDb() {
  dirty = true;
  if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; try { flushDb(); } catch (e) { console.error('[db] kaydetme hatası:', e.message); } }, SAVE_DELAY_MS);
}

for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, () => { try { flushDb(); } catch {} process.exit(0); });
process.once('beforeExit', () => { try { flushDb(); } catch {} });

// ═══════ better-sqlite3 COMPAT WRAPPER ═══════

let inTransaction = false;

function makePrepare(sql) {
  return {
    get(...params) {
      const stmt = sqlDb.prepare(sql);
      if (params.length) stmt.bind(params);
      if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
      }
      stmt.free();
      return undefined;
    },
    all(...params) {
      const results = [];
      const stmt = sqlDb.prepare(sql);
      if (params.length) stmt.bind(params);
      while (stmt.step()) {
        results.push(stmt.getAsObject());
      }
      stmt.free();
      return results;
    },
    run(...params) {
      sqlDb.run(sql, params);
      const changes = sqlDb.getRowsModified();
      const info = sqlDb.exec("SELECT last_insert_rowid() as id");
      const lastInsertRowid = info.length > 0 ? info[0].values[0][0] : 0;
      if (!inTransaction) saveDb();
      return { lastInsertRowid, changes };
    }
  };
}

const db = {
  prepare: (sql) => makePrepare(sql),
  exec: (sql) => { sqlDb.exec(sql); saveDb(); },
  pragma: (str) => { try { sqlDb.exec(`PRAGMA ${str}`); } catch {} },
  transaction: (fn) => {
    return (...args) => {
      sqlDb.exec('BEGIN');
      inTransaction = true;
      try {
        const result = fn(...args);
        sqlDb.exec('COMMIT');
        inTransaction = false;
        saveDb();
        return result;
      } catch (e) {
        sqlDb.exec('ROLLBACK');
        inTransaction = false;
        throw e;
      }
    };
  },
  close: () => { dirty = true; flushDb(); sqlDb.close(); }
};

// ═══════ PRAGMAS ═══════

db.pragma('foreign_keys = ON');

// ═══════ CREATE TABLES ═══════

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'editor',
    display_name TEXT,
    department TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS team_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    role_title TEXT,
    department TEXT,
    image_path TEXT,
    phone TEXT,
    email TEXT,
    linkedin TEXT,
    sort_order INTEGER DEFAULT 0,
    is_board INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    date TEXT,
    location TEXT,
    category TEXT,
    description TEXT,
    color TEXT,
    is_upcoming INTEGER DEFAULT 1,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS blog_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    date TEXT,
    category TEXT,
    excerpt TEXT,
    content TEXT,
    is_featured INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    updated_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sponsors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    logo_path TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT
  );

  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT,
    phone TEXT,
    subject TEXT,
    message TEXT,
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year TEXT,
    title TEXT NOT NULL,
    description TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS activities (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    image_path TEXT,
    icon_name TEXT,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS ugz_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT UNIQUE NOT NULL,
    value TEXT DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS ugz_speakers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    title TEXT DEFAULT '',
    company TEXT DEFAULT '',
    image_path TEXT DEFAULT '',
    bio TEXT DEFAULT '',
    sort_order INTEGER DEFAULT 0,
    is_visible INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS ugz_program (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    time TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    speaker_name TEXT DEFAULT '',
    session_type TEXT DEFAULT 'talk',
    sort_order INTEGER DEFAULT 0,
    is_visible INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS ugz_sponsors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    logo_path TEXT DEFAULT '',
    tier TEXT DEFAULT 'gold',
    website_url TEXT DEFAULT '',
    sort_order INTEGER DEFAULT 0,
    is_visible INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS raffles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    prize TEXT DEFAULT '',
    winner_name TEXT DEFAULT '',
    backup_names TEXT DEFAULT '',
    raffle_date TEXT DEFAULT '',
    image_path TEXT DEFAULT '',
    sort_order INTEGER DEFAULT 0,
    is_visible INTEGER DEFAULT 1,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS clubcard_partners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT DEFAULT '',
    branch TEXT DEFAULT '',
    logo_path TEXT DEFAULT '',
    offers TEXT DEFAULT '[]',
    conditions TEXT DEFAULT '',
    contact TEXT DEFAULT 'maps',
    whatsapp TEXT DEFAULT '',
    maps_url TEXT DEFAULT '',
    is_active INTEGER DEFAULT 1,
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  -- Hediye kurası: etkinlikte QR ile katılım, panelde kura (MPİ yönetmeliği md. 2/1-a:
  -- yalnızca toplantıya katılanlar arasında, toplantı içinde başlayıp biten).
  CREATE TABLE IF NOT EXISTS hediye_kuralari (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    prize TEXT DEFAULT '',
    token TEXT NOT NULL UNIQUE,
    room_code TEXT NOT NULL,
    status TEXT DEFAULT 'taslak',
    winner_count INTEGER DEFAULT 0,
    backup_count INTEGER DEFAULT 0,
    raffle_id INTEGER,
    created_by INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    opened_at TEXT,
    closed_at TEXT,
    drawn_at TEXT,
    saved_at TEXT,
    purged_at TEXT
  );

  CREATE TABLE IF NOT EXISTS hediye_katilimcilar (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kura_id INTEGER NOT NULL,
    full_name TEXT NOT NULL,
    student_no TEXT NOT NULL,
    department TEXT NOT NULL,
    publish_ok INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(kura_id, student_no)
  );

  CREATE TABLE IF NOT EXISTS hediye_sonuclar (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kura_id INTEGER NOT NULL,
    katilimci_id INTEGER,
    position INTEGER NOT NULL,
    kind TEXT NOT NULL,
    full_name TEXT NOT NULL,
    department TEXT DEFAULT '',
    publish_ok INTEGER DEFAULT 0
  );

  -- Çok oturumlu hediye kurası: her oturumun sonunda yoklama (aynı QR, oturuma özel salon kodu).
  -- Kura yalnızca bütün oturumlarda yoklama verenler arasında yapılır.
  CREATE TABLE IF NOT EXISTS hediye_yoklama (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kura_id INTEGER NOT NULL,
    katilimci_id INTEGER NOT NULL,
    oturum INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(katilimci_id, oturum)
  );

  CREATE TABLE IF NOT EXISTS revoked_tokens (
    token_hash TEXT PRIMARY KEY,
    expires_at INTEGER NOT NULL
  );
`);

// ═══════ MIGRATIONS ═══════

// Migration (Aralık 2026): departman adı tek yazım — "Etkinlik ve Organizasyon" → "Etkinlik ve Org." (panel listeleriyle aynı).
// Direktör yetkisi departman eşleşmesine bakar; farklı yazım eşleşmeyi bozuyordu.
for (const t of ['users', 'team_members', 'blog_posts']) {
  try { db.prepare(`UPDATE ${t} SET department = 'Etkinlik ve Org.' WHERE department = 'Etkinlik ve Organizasyon'`).run(); } catch {}
}

// Migration (Aralık 2026, Faz 2): Staj Programları fotoğrafı 1 MB'lık PNG'ydi → aynı görselin 64 KB'lık JPEG'i.
// Yalnızca eski hazır yolu çevirir; panelden başka görsel seçildiyse dokunmaz. PNG dosyası sunucuda kalır.
try { db.prepare(`UPDATE activities SET image_path = '/assets/activities/staj-programlari.jpg' WHERE image_path = '/assets/activities/staj-programlari.png'`).run(); } catch {}

// Migration: add department column to users if not exists
try { db.exec('ALTER TABLE users ADD COLUMN department TEXT'); } catch {}

// Migration: add image_path column to events if not exists
try { db.exec("ALTER TABLE events ADD COLUMN image_path TEXT DEFAULT ''"); } catch {}

// Migration (Aralık 2026, Faz 3): her etkinliğin kendi sayfası (/etkinlikler/<slug>) ve site haritası için son değişiklik tarihi
try { db.exec("ALTER TABLE events ADD COLUMN slug TEXT"); } catch {}
try { db.exec("ALTER TABLE events ADD COLUMN updated_at TEXT"); } catch {}
try {
  for (const e of db.prepare("SELECT id, title, date FROM events WHERE slug IS NULL OR slug = '' ORDER BY id").all()) {
    db.prepare('UPDATE events SET slug = ? WHERE id = ?').run(uniqueSlug(db, 'events', eventSlugBase(e.title, e.date), e.id), e.id);
  }
} catch (e) { console.error('[db] etkinlik adresleri üretilemedi:', e.message); }

// Migration: add image_path column to raffles if not exists (for existing installs)
try { db.exec("ALTER TABLE raffles ADD COLUMN image_path TEXT DEFAULT ''"); } catch {}

// Migration: add backup_names column (admin-only raffle backup list, newline separated)
try { db.exec("ALTER TABLE raffles ADD COLUMN backup_names TEXT DEFAULT ''"); } catch {}

// Migration: add category column to annual sponsors (Ana / Ürün distinction per sponsorship kit)
try { db.exec("ALTER TABLE sponsors ADD COLUMN category TEXT DEFAULT ''"); } catch {}

// Migration: rename legacy UGZ sponsor tiers to match the new sponsorship kit categories.
// Old → New: main→platin, gold→altin, silver→gumus, bronze→logo, supporter→ulasim.
// Idempotent: each UPDATE only touches rows still on the old name.
try { db.prepare("UPDATE ugz_sponsors SET tier='platin'  WHERE tier='main'").run(); } catch {}
try { db.prepare("UPDATE ugz_sponsors SET tier='altin'   WHERE tier='gold'").run(); } catch {}
try { db.prepare("UPDATE ugz_sponsors SET tier='gumus'   WHERE tier='silver'").run(); } catch {}
try { db.prepare("UPDATE ugz_sponsors SET tier='logo'    WHERE tier='bronze'").run(); } catch {}
try { db.prepare("UPDATE ugz_sponsors SET tier='ulasim'  WHERE tier='supporter'").run(); } catch {}

// (Tek seferlik telefon temizliği Kasım 2026'da kaldırıldı: kişi adı içeriyordu ve canlıda zaten uygulanmıştı.)

// Migration: token_version — şifre değişince/hesap silinince eski oturumlar anında geçersiz olur
try { db.exec("ALTER TABLE users ADD COLUMN token_version INTEGER DEFAULT 0"); } catch {}

// Migration: add slug column to blog_posts
try { db.exec("ALTER TABLE blog_posts ADD COLUMN slug TEXT"); } catch {}

// Migration: add cover_image column to blog_posts
try { db.exec("ALTER TABLE blog_posts ADD COLUMN cover_image TEXT"); } catch {}

// Migration: blog taslakları (Aralık 2026). Mevcut yazılar yayında kalır (DEFAULT 1).
try { db.exec("ALTER TABLE blog_posts ADD COLUMN is_published INTEGER DEFAULT 1"); } catch {}
try { db.exec("ALTER TABLE blog_posts ADD COLUMN department TEXT"); } catch {}
try { db.exec("ALTER TABLE blog_posts ADD COLUMN created_by INTEGER"); } catch {}

// Migration: hediye kurası oturumları (Aralık 2026). Mevcut kuralar tek oturumlu;
// eski katılımcılara 1. oturum yoklaması yazılır (yalnızca tek oturumlu kuralarda, bir kez).
try { db.exec("ALTER TABLE hediye_kuralari ADD COLUMN oturum_sayisi INTEGER DEFAULT 1"); } catch {}
try { db.exec("ALTER TABLE hediye_kuralari ADD COLUMN aktif_oturum INTEGER DEFAULT 1"); } catch {}
try {
  db.exec(`INSERT OR IGNORE INTO hediye_yoklama (kura_id, katilimci_id, oturum, created_at)
    SELECT p.kura_id, p.id, 1, p.created_at FROM hediye_katilimcilar p
    WHERE NOT EXISTS (SELECT 1 FROM hediye_yoklama y WHERE y.katilimci_id = p.id)
      AND p.kura_id IN (SELECT id FROM hediye_kuralari WHERE COALESCE(oturum_sayisi, 1) = 1)`);
} catch (e) { console.error('[db] hediye yoklama göçü:', e.message); }

// Generate slugs for existing posts that don't have one
const slugify = (text) => text.toLowerCase().replace(/ş/g,'s').replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ı/g,'i').replace(/İ/g,'i').replace(/[^a-z0-9\s-]/g,'').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');
const postsWithoutSlug = db.prepare("SELECT id, title FROM blog_posts WHERE slug IS NULL OR slug = ''").all();
for (const p of postsWithoutSlug) {
  const slug = slugify(p.title);
  db.prepare("UPDATE blog_posts SET slug = ? WHERE id = ?").run(slug, p.id);
}

// ═══════ SEED DEFAULTS ═══════

// Seed default admin if users table is empty
const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get();
// Password comes from ADMIN_INITIAL_PASSWORD (.env); otherwise a random one is
// generated and printed ONCE. Never hard-code a password here — this repo is public.
if (userCount.count === 0) {
  const envPass = process.env.ADMIN_INITIAL_PASSWORD;
  const initialPassword = envPass && envPass.length >= 12 ? envPass : crypto.randomBytes(12).toString('base64url');
  const hash = bcrypt.hashSync(initialPassword, 10);
  db.prepare('INSERT INTO users (username, password_hash, role, display_name) VALUES (?, ?, ?, ?)').run('admin', hash, 'admin', 'Başkan');
  console.log(envPass ? 'Admin kullanıcısı ADMIN_INITIAL_PASSWORD ile oluşturuldu.' : `Admin kullanıcısı oluşturuldu — kullanıcı adı: admin, geçici şifre: ${initialPassword} (ilk girişte değiştir)`);
}

// Seed UGZ default settings
const ugzDefaults = [
  { key: 'ugz_title', value: '18. Ulusal Girişimcilik Zirvesi' },
  { key: 'ugz_subtitle', value: "Türkiye'nin en büyük öğrenci girişimcilik etkinliği" },
  { key: 'ugz_date', value: '' },
  { key: 'ugz_time', value: '09:00' },
  { key: 'ugz_location', value: 'Kongre Merkezi, Antalya' },
  { key: 'ugz_registration_open', value: 'false' },
  { key: 'ugz_registration_url', value: '' },
  { key: 'ugz_speakers_visible', value: 'true' },
  { key: 'ugz_program_visible', value: 'true' },
  { key: 'ugz_sponsors_visible', value: 'true' },
  { key: 'ugz_countdown_visible', value: 'true' },
  { key: 'ugz_page_active', value: 'true' },
  { key: 'ugz_registration_visible', value: 'true' },
  { key: 'ugz_edition_mode', value: 'auto' },
  { key: 'ugz_edition_number', value: '18' },
  { key: 'ugz_base_year', value: '2026' },
  { key: 'ugz_base_number', value: '18' },
];
const ugzInsert = db.prepare('INSERT OR IGNORE INTO ugz_settings (key, value) VALUES (?, ?)');
for (const d of ugzDefaults) ugzInsert.run(d.key, d.value);

// Seed site settings defaults — only inserts if key missing; existing values untouched.
const siteDefaults = [
  { key: 'raffles_page_active', value: 'false' },
];
const siteInsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING');
for (const d of siteDefaults) siteInsert.run(d.key, d.value);

export function getDb() { return db; }
export default db;
