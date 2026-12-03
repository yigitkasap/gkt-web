import { Router } from 'express';
import db from '../db.js';
import { requireAuth, requireAdmin, optionalAuth } from '../auth.js';
import { sanitizeRichHtml, validateAssetPath } from '../validate.js';

const router = Router();

const slugify = (text) => text.toLowerCase().replace(/ş/g,'s').replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ı/g,'i').replace(/İ/g,'i').replace(/[^a-z0-9\s-]/g,'').replace(/\s+/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'');

/** Aynı başlıktan iki yazı aynı adrese düşmesin: gerekirse -2, -3 … eklenir. */
function uniqueSlug(base, exceptId = 0) {
  const root = base || 'yazi';
  let slug = root, n = 2;
  while (db.prepare('SELECT id FROM blog_posts WHERE slug = ? AND id != ?').get(slug, exceptId)) slug = `${root}-${n++}`;
  return slug;
}

/* Yetki (Aralık 2026, K1):
   - Koordinatör ve admin: yazı yayınlar, her yazıyı düzenler. Silme yalnızca admin.
   - Direktör: yalnızca TASLAK yazar; kendi departmanının taslaklarını düzenler, yayına alamaz.
   - Taslaklar sitede, sitemap'te ve sunucu tarafı özetlerde görünmez. */
const isManager = (u) => ['admin', 'koordinator'].includes(u?.role);
const PUBLISHED = 'COALESCE(is_published, 1) = 1';

router.get('/', (req, res) => {
  const staff = optionalAuth(req);
  let sql = `SELECT * FROM blog_posts ${staff ? '' : `WHERE ${PUBLISHED} `}ORDER BY is_featured DESC, date DESC, id DESC`;
  const params = [];
  if (req.query.limit) { sql += ' LIMIT ?'; params.push(parseInt(req.query.limit)); }
  res.json(db.prepare(sql).all(...params));
});

// GET /api/blog/slug/:slug — public (taslak yalnızca giriş yapmış ekibe)
router.get('/slug/:slug', (req, res) => {
  const post = db.prepare('SELECT * FROM blog_posts WHERE slug = ?').get(req.params.slug);
  if (!post || (post.is_published === 0 && !optionalAuth(req))) return res.status(404).json({ error: 'Yazı bulunamadı' });
  res.json(post);
});

router.get('/:id', (req, res) => {
  const post = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id);
  if (!post || (post.is_published === 0 && !optionalAuth(req))) return res.status(404).json({ error: 'Yazı bulunamadı' });
  res.json(post);
});

function checkFeaturedLimit(is_featured, editingId) {
  if (!is_featured) return null;
  let count;
  if (editingId) {
    count = db.prepare('SELECT COUNT(*) as c FROM blog_posts WHERE is_featured = 1 AND id != ?').get(editingId);
  } else {
    count = db.prepare('SELECT COUNT(*) as c FROM blog_posts WHERE is_featured = 1').get();
  }
  if ((count?.c || 0) >= 3) return 'En fazla 3 yazı öne çıkarılabilir';
  return null;
}

router.post('/', requireAuth, (req, res) => {
  const { title, date, category, excerpt, content, is_featured, cover_image, is_published } = req.body;
  if (!title || typeof title !== 'string' || title.trim().length < 2) return res.status(400).json({ error: 'Başlık gerekli' });
  if (title.length > 200) return res.status(400).json({ error: 'Başlık en fazla 200 karakter olabilir' });
  if (cover_image && !validateAssetPath(cover_image)) return res.status(400).json({ error: 'Geçersiz kapak görseli yolu' });
  const manager = isManager(req.user);
  // Direktör öne çıkaramaz ve yayınlayamaz
  const featured = manager ? (is_featured || 0) : 0;
  const published = manager ? (is_published === false || is_published === 0 ? 0 : 1) : 0;
  const err = checkFeaturedLimit(featured, null);
  if (err) return res.status(400).json({ error: err });
  const slug = uniqueSlug(slugify(title));
  const safeContent = content != null ? sanitizeRichHtml(content) : null;
  const result = db.prepare(
    'INSERT INTO blog_posts (title, date, category, excerpt, content, is_featured, slug, cover_image, is_published, department, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(title.trim(), date || null, category || null, excerpt || null, safeContent, featured, slug, cover_image || null, published, req.user.department || null, req.user.id);
  res.status(201).json(db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(result.lastInsertRowid));
});

router.put('/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Yazı bulunamadı' });
  const manager = isManager(req.user);
  if (!manager) {
    if (existing.is_published !== 0) return res.status(403).json({ error: 'Yayındaki yazıyı yalnızca koordinatör ya da admin düzenleyebilir' });
    if (!req.user.department || existing.department !== req.user.department) return res.status(403).json({ error: 'Yalnızca kendi departmanınızın taslaklarını düzenleyebilirsiniz' });
  }
  const { title, date, category, excerpt, content, is_featured, cover_image, is_published } = req.body;
  if (title != null && (typeof title !== 'string' || title.trim().length < 2 || title.length > 200)) return res.status(400).json({ error: 'Başlık 2–200 karakter olmalı' });
  if (cover_image && !validateAssetPath(cover_image)) return res.status(400).json({ error: 'Geçersiz kapak görseli yolu' });
  const newFeatured = manager ? (is_featured ?? existing.is_featured) : existing.is_featured;
  const newPublished = manager ? (is_published == null ? (existing.is_published ?? 1) : (is_published ? 1 : 0)) : 0;
  const safeContent = content != null ? sanitizeRichHtml(content) : existing.content;
  if (newFeatured && !existing.is_featured) {
    const err = checkFeaturedLimit(true, req.params.id);
    if (err) return res.status(400).json({ error: err });
  }
  // Slug is locked after creation to preserve SEO and avoid breaking shared links.
  const finalSlug = existing.slug || (title ? uniqueSlug(slugify(title), existing.id) : '');
  db.prepare(
    "UPDATE blog_posts SET title=?, date=?, category=?, excerpt=?, content=?, is_featured=?, slug=?, cover_image=?, is_published=?, updated_at=datetime('now') WHERE id=?"
  ).run(title ?? existing.title, date ?? existing.date, category ?? existing.category, excerpt ?? existing.excerpt, safeContent, newFeatured, finalSlug, cover_image ?? existing.cover_image, newPublished, req.params.id);
  res.json(db.prepare('SELECT * FROM blog_posts WHERE id = ?').get(req.params.id));
});

router.delete('/:id', requireAdmin, (req, res) => {
  const result = db.prepare('DELETE FROM blog_posts WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Yazı bulunamadı' });
  res.json({ success: true });
});

export default router;
