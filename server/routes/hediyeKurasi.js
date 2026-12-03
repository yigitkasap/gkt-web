import { Router } from 'express';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import db from '../db.js';
import { requireAuth, requireKoordinator } from '../auth.js';

/* ══════════════════════════════════════════════════════════════
   HEDİYE KURASI — etkinlikte QR ile katılım, panelde canlı sayaç ve kura.

   Hukuki çerçeve (MPİ "Karşılığı Nakit Olmayan Piyangolar ve Çekilişler
   Hakkında Yönetmelik" md. 2/1-a): toplantılarda "münhasıran toplantıya
   katılanlar arasında" düzenlenen ve "toplantı süresi içinde başlatılıp
   sonuçlandırılan", karşılığı nakit olmayan kuralar kapsam dışıdır.
   Bu yüzden:
     - katılım yalnızca kura "acik" iken ve açıldıktan sonraki KATILIM_SAAT içinde alınır,
     - salondaki ekranda gösterilen sabit salon kodu istenir (link dışarı yayılsa da),
     - kazananlar sunucuda crypto.randomInt ile seçilir, animasyon yalnızca açıklar.
   KVKK: katılımcı verisi 30 gün sonra silinir; kazananların adı arşivde kalır.
   ══════════════════════════════════════════════════════════════ */

const router = Router();

const KATILIM_SAAT = 12;
const SAKLAMA_GUN = 30;
const MAX_KAZANAN = 500;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,64}$/;

const now = () => new Date().toISOString();
const clean = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
const getKura = (id) => db.prepare('SELECT * FROM hediye_kuralari WHERE id = ?').get(id);
const countOf = (id) => db.prepare('SELECT COUNT(*) AS c FROM hediye_katilimcilar WHERE kura_id = ?').get(id).c;

/** Açık kura süresini aştıysa kapatır; güncel kaydı döndürür. */
function autoClose(k) {
  if (k?.status === 'acik' && k.opened_at && Date.now() - Date.parse(k.opened_at) > KATILIM_SAAT * 3600e3) {
    db.prepare("UPDATE hediye_kuralari SET status = 'kapali', closed_at = ? WHERE id = ?").run(now(), k.id);
    return getKura(k.id);
  }
  return k;
}

/** "Ahmet Can Yılmaz" → "Ahmet Can Y." (yayın onayı olmayan kazananlar için) */
export function maskName(full) {
  const parts = String(full || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length < 2) return parts[0] || '';
  return `${parts.slice(0, -1).join(' ')} ${parts[parts.length - 1].charAt(0).toLocaleUpperCase('tr')}.`;
}

const toAdmin = (k) => ({ ...k, participant_count: countOf(k.id), katilim_saat: KATILIM_SAAT });

// ── KVKK: saklama süresi dolan katılımcı kayıtlarını sil ──
export function purgeOldEntries() {
  try {
    const limit = new Date(Date.now() - SAKLAMA_GUN * 86400e3).toISOString();
    const rows = db.prepare(`SELECT id FROM hediye_kuralari WHERE purged_at IS NULL AND COALESCE(saved_at, drawn_at, closed_at, opened_at, created_at) < ?`).all(limit);
    for (const r of rows) {
      db.prepare('DELETE FROM hediye_katilimcilar WHERE kura_id = ?').run(r.id);
      db.prepare('UPDATE hediye_kuralari SET purged_at = ? WHERE id = ?').run(now(), r.id);
    }
    if (rows.length) console.log(`[hediye-kurasi] ${rows.length} kuranın katılımcı kayıtları saklama süresi dolduğu için silindi.`);
  } catch (e) { console.error('[hediye-kurasi] temizlik hatası:', e.message); }
}

/* ═════════════ HERKESE AÇIK (QR ile gelen katılımcı) ═════════════ */

// Kampüs Wi-Fi'ında yüzlerce kişi tek IP'yi paylaşır: genel sınır bu uçlara uygulanmaz (index.js),
// burada geniş bir sınır var. Asıl koruma: tahmin edilemeyen anahtar + salon kodu + öğrenci no başına tek kayıt.
const publicGetLimiter = rateLimit({ windowMs: 60e3, max: 1200, standardHeaders: true, legacyHeaders: false, message: { error: 'Çok fazla istek. Birkaç saniye sonra tekrar dene.' } });
const isDev = process.env.NODE_ENV !== 'production';
const joinLimiter = rateLimit({ windowMs: 60e3, max: isDev ? 100000 : 600, standardHeaders: true, legacyHeaders: false, message: { error: 'Şu an çok yoğun. Birkaç saniye sonra tekrar dene.' } });

/* Salon kodu yanlış deneme sınırı (Aralık 2026, Faz 1): linki ele geçiren biri 4 haneli kodu deneme yoluyla bulamasın.
   Kura + IP başına 15 dakikada 30 yanlış kod. Kampüs ağında yüzlerce kişi aynı IP'den gelse de yanlış yazım sayısı
   bunun çok altında kalır; tek IP'den kodu bulmak 12 saatlik kura süresinde pratikte mümkün olmaz. */
const CODE_WINDOW_MS = 15 * 60e3;
const CODE_FAIL_LIMIT = 30;
const codeFails = new Map();
function codeFailCount(key) {
  const t = Date.now();
  const list = (codeFails.get(key) || []).filter(x => t - x < CODE_WINDOW_MS);
  if (list.length) codeFails.set(key, list); else codeFails.delete(key);
  return list.length;
}
function recordCodeFail(key) {
  codeFails.set(key, [...(codeFails.get(key) || []), Date.now()]);
  if (codeFails.size > 5000) for (const k of [...codeFails.keys()]) codeFailCount(k);
}

function publicKura(req, res) {
  if (!TOKEN_RE.test(req.params.token)) { res.status(404).json({ error: 'Hediye kurası bulunamadı' }); return null; }
  const k = autoClose(db.prepare('SELECT * FROM hediye_kuralari WHERE token = ?').get(req.params.token));
  if (!k) { res.status(404).json({ error: 'Hediye kurası bulunamadı' }); return null; }
  return k;
}

// GET /api/hediye-kurasi/k/:token — form başlığı ve durumu
router.get('/k/:token', publicGetLimiter, (req, res) => {
  const k = publicKura(req, res); if (!k) return;
  res.json({ title: k.title, prize: k.prize, open: k.status === 'acik' });
});

// POST /api/hediye-kurasi/k/:token/katil
router.post('/k/:token/katil', joinLimiter, (req, res) => {
  const k = publicKura(req, res); if (!k) return;
  if (k.status !== 'acik') return res.status(409).json({ error: 'Bu hediye kurasına katılım kapandı.' });

  const b = req.body || {};
  const full_name = clean(b.full_name, 80);
  const student_no = clean(b.student_no, 20).replace(/\s/g, '');
  const department = clean(b.department, 100);
  const room_code = clean(String(b.room_code ?? ''), 10);

  const failKey = `${k.id}|${req.ip || 'unknown'}`;
  if (codeFailCount(failKey) >= CODE_FAIL_LIMIT) return res.status(429).json({ error: 'Çok fazla hatalı salon kodu denendi. 15 dakika sonra tekrar dene.', field: 'room_code' });
  if (room_code !== k.room_code) { recordCodeFail(failKey); return res.status(400).json({ error: 'Salon kodu hatalı. Ekrandaki 4 haneli kodu gir.', field: 'room_code' }); }
  if (full_name.length < 3 || !full_name.includes(' ')) return res.status(400).json({ error: 'Adını ve soyadını yaz.', field: 'full_name' });
  if (!/^\d{6,15}$/.test(student_no)) return res.status(400).json({ error: 'Öğrenci numarası 6–15 rakam olmalı.', field: 'student_no' });
  if (department.length < 2) return res.status(400).json({ error: 'Bölümünü yaz.', field: 'department' });
  if (b.kvkk_ok !== true) return res.status(400).json({ error: 'Devam etmek için aydınlatma metnini onayla.', field: 'kvkk_ok' });

  const exists = db.prepare('SELECT id FROM hediye_katilimcilar WHERE kura_id = ? AND student_no = ?').get(k.id, student_no);
  if (exists) return res.status(409).json({ error: 'Bu öğrenci numarasıyla zaten katıldın. Bol şans!', already: true });

  db.prepare('INSERT INTO hediye_katilimcilar (kura_id, full_name, student_no, department, publish_ok, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(k.id, full_name, student_no, department, b.publish_ok === true ? 1 : 0, now());
  res.status(201).json({ ok: true });
});

/* ═════════════ PANEL ═════════════ */

// GET /api/hediye-kurasi — liste
router.get('/', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM hediye_kuralari ORDER BY id DESC').all().map(autoClose);
  res.json(rows.map(toAdmin));
});

// POST /api/hediye-kurasi — yeni kura (taslak); link anahtarı ve salon kodu üretilir
router.post('/', requireKoordinator, (req, res) => {
  const title = clean(req.body?.title, 120);
  const prize = clean(req.body?.prize, 200);
  if (title.length < 2) return res.status(400).json({ error: 'Kura adı en az 2 karakter olmalı' });
  const token = crypto.randomBytes(18).toString('base64url');
  const room_code = String(crypto.randomInt(1000, 10000));
  const r = db.prepare('INSERT INTO hediye_kuralari (title, prize, token, room_code, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(title, prize, token, room_code, 'taslak', req.user.id, now());
  res.status(201).json(toAdmin(getKura(r.lastInsertRowid)));
});

// GET /api/hediye-kurasi/:id
router.get('/:id', requireAuth, (req, res) => {
  const k = autoClose(getKura(req.params.id));
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  const results = db.prepare('SELECT position, kind, full_name, department, publish_ok FROM hediye_sonuclar WHERE kura_id = ? ORDER BY kind ASC, position ASC').all(k.id);
  res.json({ ...toAdmin(k), results });
});

// PUT /api/hediye-kurasi/:id — ad/ödül düzenleme (kura çekilmeden önce)
router.put('/:id', requireKoordinator, (req, res) => {
  const k = getKura(req.params.id);
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  if (['cekildi', 'kaydedildi'].includes(k.status)) return res.status(409).json({ error: 'Çekilmiş kura düzenlenemez' });
  const title = req.body?.title != null ? clean(req.body.title, 120) : k.title;
  const prize = req.body?.prize != null ? clean(req.body.prize, 200) : k.prize;
  if (title.length < 2) return res.status(400).json({ error: 'Kura adı en az 2 karakter olmalı' });
  db.prepare('UPDATE hediye_kuralari SET title = ?, prize = ? WHERE id = ?').run(title, prize, k.id);
  res.json(toAdmin(getKura(k.id)));
});

// GET /api/hediye-kurasi/:id/canli?after=<son id> — panel 2 sn'de bir sorar
router.get('/:id/canli', requireAuth, (req, res) => {
  const k = autoClose(getKura(req.params.id));
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  const after = Number.parseInt(req.query.after, 10) || 0;
  const yeni = db.prepare('SELECT id, full_name, department, created_at FROM hediye_katilimcilar WHERE kura_id = ? AND id > ? ORDER BY id ASC LIMIT 100').all(k.id, after);
  res.json({ status: k.status, count: countOf(k.id), yeni });
});

// GET /api/hediye-kurasi/:id/katilimcilar — tam liste (yalnızca panel)
router.get('/:id/katilimcilar', requireKoordinator, (req, res) => {
  const k = getKura(req.params.id);
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  res.json(db.prepare('SELECT id, full_name, student_no, department, publish_ok, created_at FROM hediye_katilimcilar WHERE kura_id = ? ORDER BY id ASC').all(k.id));
});

// DELETE /api/hediye-kurasi/:id/katilimcilar/:eid — şüpheli/hatalı kaydı sil
router.delete('/:id/katilimcilar/:eid', requireKoordinator, (req, res) => {
  const k = getKura(req.params.id);
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  if (['cekildi', 'kaydedildi'].includes(k.status)) return res.status(409).json({ error: 'Kura çekildikten sonra katılımcı silinemez' });
  const r = db.prepare('DELETE FROM hediye_katilimcilar WHERE id = ? AND kura_id = ?').run(req.params.eid, k.id);
  if (!r.changes) return res.status(404).json({ error: 'Katılımcı bulunamadı' });
  res.json({ success: true });
});

// POST /api/hediye-kurasi/:id/durum { status: 'acik' | 'kapali' }
router.post('/:id/durum', requireKoordinator, (req, res) => {
  const k = getKura(req.params.id);
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  const s = req.body?.status;
  if (!['acik', 'kapali'].includes(s)) return res.status(400).json({ error: 'Geçersiz durum' });
  if (['cekildi', 'kaydedildi'].includes(k.status)) return res.status(409).json({ error: 'Çekilmiş kura yeniden açılamaz' });
  if (k.purged_at) return res.status(409).json({ error: 'Bu kuranın katılımcı kayıtları silinmiş' });
  if (s === 'acik') db.prepare("UPDATE hediye_kuralari SET status = 'acik', opened_at = ?, closed_at = NULL WHERE id = ?").run(now(), k.id);
  else db.prepare("UPDATE hediye_kuralari SET status = 'kapali', closed_at = ? WHERE id = ?").run(now(), k.id);
  res.json(toAdmin(getKura(k.id)));
});

// POST /api/hediye-kurasi/:id/cek { winner_count, backup_count } — kazananlar sunucuda seçilir
router.post('/:id/cek', requireKoordinator, (req, res) => {
  const k = getKura(req.params.id);
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  if (['cekildi', 'kaydedildi'].includes(k.status)) return res.status(409).json({ error: 'Bu kura zaten çekildi' });
  const wc = Number.parseInt(req.body?.winner_count, 10);
  const bc = Number.parseInt(req.body?.backup_count, 10) || 0;
  if (!Number.isInteger(wc) || wc < 1 || wc > MAX_KAZANAN) return res.status(400).json({ error: `Kazanan sayısı 1–${MAX_KAZANAN} arasında olmalı` });
  if (bc < 0 || bc > MAX_KAZANAN) return res.status(400).json({ error: 'Geçersiz yedek sayısı' });

  const pool = db.prepare('SELECT id, full_name, department, publish_ok FROM hediye_katilimcilar WHERE kura_id = ? ORDER BY id ASC').all(k.id);
  if (pool.length === 0) return res.status(400).json({ error: 'Henüz katılımcı yok' });

  // Fisher–Yates (kriptografik rastgelelik), yalnızca gereken kadar
  const need = Math.min(pool.length, wc + bc);
  for (let i = 0; i < need; i++) {
    const j = i + crypto.randomInt(pool.length - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const winners = pool.slice(0, Math.min(wc, pool.length));
  const backups = pool.slice(winners.length, need);

  const ins = db.prepare('INSERT INTO hediye_sonuclar (kura_id, katilimci_id, position, kind, full_name, department, publish_ok) VALUES (?, ?, ?, ?, ?, ?, ?)');
  winners.forEach((p, i) => ins.run(k.id, p.id, i + 1, 'asil', p.full_name, p.department, p.publish_ok));
  backups.forEach((p, i) => ins.run(k.id, p.id, i + 1, 'yedek', p.full_name, p.department, p.publish_ok));
  db.prepare("UPDATE hediye_kuralari SET status = 'cekildi', winner_count = ?, backup_count = ?, drawn_at = ?, closed_at = COALESCE(closed_at, ?) WHERE id = ?")
    .run(winners.length, backups.length, now(), now(), k.id);

  const pick = (p, i, kind) => ({ position: i + 1, kind, full_name: p.full_name, department: p.department, publish_ok: p.publish_ok });
  res.json({ participant_count: pool.length, winners: winners.map((p, i) => pick(p, i, 'asil')), backups: backups.map((p, i) => pick(p, i, 'yedek')) });
});

// POST /api/hediye-kurasi/:id/kaydet { name } — sitenin hediye arşivine (raffles) yazar
router.post('/:id/kaydet', requireKoordinator, (req, res) => {
  const k = getKura(req.params.id);
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  if (k.status !== 'cekildi') return res.status(409).json({ error: k.status === 'kaydedildi' ? 'Bu kura zaten kaydedildi' : 'Önce kurayı çek' });
  const name = clean(req.body?.name, 200) || k.title;
  if (name.length < 2) return res.status(400).json({ error: 'Kayıt adı en az 2 karakter olmalı' });

  const rows = db.prepare('SELECT kind, full_name, publish_ok FROM hediye_sonuclar WHERE kura_id = ? ORDER BY position ASC').all(k.id);
  const label = (r) => (r.publish_ok ? r.full_name : maskName(r.full_name));
  const winners = rows.filter(r => r.kind === 'asil').map(label).join('\n');
  const backups = rows.filter(r => r.kind === 'yedek').map(r => r.full_name).join('\n');
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

  const r = db.prepare('INSERT INTO raffles (name, prize, winner_name, backup_names, raffle_date, image_path, sort_order, is_visible) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(name, k.prize || '', winners, backups, today, '', 0, 1);
  db.prepare("UPDATE hediye_kuralari SET status = 'kaydedildi', raffle_id = ?, saved_at = ?, title = ? WHERE id = ?").run(r.lastInsertRowid, now(), name, k.id);
  res.json({ ...toAdmin(getKura(k.id)), raffle_id: r.lastInsertRowid });
});

// DELETE /api/hediye-kurasi/:id — kura ve katılımcıları (arşive yazılmış kayıt kalır)
router.delete('/:id', requireKoordinator, (req, res) => {
  const k = getKura(req.params.id);
  if (!k) return res.status(404).json({ error: 'Kura bulunamadı' });
  db.prepare('DELETE FROM hediye_katilimcilar WHERE kura_id = ?').run(k.id);
  db.prepare('DELETE FROM hediye_sonuclar WHERE kura_id = ?').run(k.id);
  db.prepare('DELETE FROM hediye_kuralari WHERE id = ?').run(k.id);
  res.json({ success: true });
});

export default router;
