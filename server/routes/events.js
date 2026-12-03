import { Router } from 'express';
import db from '../db.js';
import { requireAuth, requireAdmin, requireDirektor, requireKoordinator } from '../auth.js';
import { validateAssetPath, checkFields } from '../validate.js';
import { UPCOMING_WHERE, PAST_WHERE } from '../lib/eventFilters.js';
import { eventSlugBase, uniqueSlug } from '../lib/slug.js';

const router = Router();

// GET /api/events — public (supports ?upcoming=1 or ?upcoming=0 and ?limit=3)
router.get('/', (req, res) => {
  let sql = 'SELECT * FROM events';
  const params = [];
  // Tarihi geçen etkinlik otomatik geçmiş sayılır (bkz. lib/eventFilters.js)
  if (req.query.upcoming !== undefined) {
    sql += parseInt(req.query.upcoming) === 1 ? ` WHERE ${UPCOMING_WHERE}` : ` WHERE ${PAST_WHERE}`;
  }
  sql += ' ORDER BY sort_order ASC, date DESC, id DESC';
  if (req.query.limit) {
    sql += ' LIMIT ?';
    params.push(parseInt(req.query.limit));
  }
  const events = db.prepare(sql).all(...params);
  res.json(events);
});

// GET /api/events/slug/:slug — public (etkinliğin kendi sayfası)
router.get('/slug/:slug', (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE slug = ?').get(String(req.params.slug).slice(0, 200));
  if (!event) return res.status(404).json({ error: 'Etkinlik bulunamadı' });
  res.json(event);
});

// GET /api/events/:id — public
router.get('/:id', (req, res) => {
  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!event) return res.status(404).json({ error: 'Etkinlik bulunamadı' });
  res.json(event);
});

// POST /api/events — editor+
router.post('/', requireKoordinator, (req, res) => {
  const { title, date, location, category, description, color, is_upcoming, sort_order, image_path } = req.body;
  { const e = checkFields(req.body, { title: 200, date: 100, location: 200, category: 50, description: 10000, color: 50, image_path: 300 }); if (e) return res.status(400).json({ error: e }); }
  if (!title) return res.status(400).json({ error: 'Başlık gerekli' });
  if (image_path && !validateAssetPath(image_path)) return res.status(400).json({ error: 'Geçersiz görsel yolu' });

  const result = db.prepare(
    "INSERT INTO events (title, date, location, category, description, color, is_upcoming, sort_order, image_path, slug, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))"
  ).run(title, date || null, location || null, category || null, description || null, color || null, is_upcoming ?? 1, sort_order || 0, image_path || '',
    uniqueSlug(db, 'events', eventSlugBase(title, date)));

  const event = db.prepare('SELECT * FROM events WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(event);
});

// PUT /api/events/:id — editor+
router.put('/:id', requireKoordinator, (req, res) => {
  const existing = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Etkinlik bulunamadı' });

  const { title, date, location, category, description, color, is_upcoming, sort_order, image_path } = req.body;
  { const e = checkFields(req.body, { title: 200, date: 100, location: 200, category: 50, description: 10000, color: 50, image_path: 300 }); if (e) return res.status(400).json({ error: e }); }
  if (image_path && !validateAssetPath(image_path)) return res.status(400).json({ error: 'Geçersiz görsel yolu' });
  db.prepare(
    "UPDATE events SET title=?, date=?, location=?, category=?, description=?, color=?, is_upcoming=?, sort_order=?, image_path=?, slug=?, updated_at=datetime('now') WHERE id=?"
  ).run(
    title ?? existing.title, date ?? existing.date, location ?? existing.location,
    category ?? existing.category, description ?? existing.description, color ?? existing.color,
    is_upcoming ?? existing.is_upcoming, sort_order ?? existing.sort_order,
    image_path ?? existing.image_path,
    // Adres bir kez verilir, başlık değişse de aynı kalır (paylaşılmış linkler kırılmasın)
    existing.slug || uniqueSlug(db, 'events', eventSlugBase(title ?? existing.title, date ?? existing.date), existing.id),
    req.params.id
  );

  const updated = db.prepare('SELECT * FROM events WHERE id = ?').get(req.params.id);
  res.json(updated);
});

// DELETE /api/events/:id — direktor+
router.delete('/:id', requireKoordinator, (req, res) => {
  const result = db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
  if (result.changes === 0) return res.status(404).json({ error: 'Etkinlik bulunamadı' });
  res.json({ success: true });
});

export default router;
