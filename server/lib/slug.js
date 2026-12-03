// Türkçe başlıktan adres parçası: "CINE TALKS: Bir Filmin Anatomisi" → "cine-talks-bir-filmin-anatomisi"
export const slugify = (text) => String(text || '')
  .replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase()
  .replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ı/g, 'i')
  .normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9\s-]/g, ' ').trim().replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
  .slice(0, 120).replace(/-$/, '');

// Etkinlik adresi: başlık + yıl (Kariyer Günleri her yıl tekrar eder → kariyer-gunleri-2026).
export function eventSlugBase(title, date) {
  const base = slugify(title) || 'etkinlik';
  const year = String(date || '').match(/^(\d{4})-\d{2}-\d{2}/)?.[1];
  return year && !base.split('-').includes(year) ? `${base}-${year}` : base;
}

/** Tabloda benzersiz adres: gerekirse -2, -3 … eklenir. */
export function uniqueSlug(db, table, base, exceptId = 0) {
  const root = base || 'kayit';
  let slug = root, n = 2;
  while (db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).get(slug, exceptId)) slug = `${root}-${n++}`;
  return slug;
}
