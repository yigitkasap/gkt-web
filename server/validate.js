import sanitizeHtml from 'sanitize-html';

// Input validation & sanitization helpers

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[\d\s+().-]{0,20}$/;
const SLUG_RE = /^[a-z0-9-]{0,200}$/;
const VALID_ROLES = ['admin', 'koordinator', 'direktor'];
const VALID_DEPARTMENTS = ['Yönetim Kurulu', 'Medya ve IT', 'Etkinlik ve Org.', 'Kurumsal İlişkiler', 'Üye İlişkileri'];
const VALID_EVENT_CATS = ['Zirve', 'Kariyer', 'Gezi', 'Workshop', 'Sosyal', 'Konser'];
const VALID_BLOG_CATS = ['Duyuru', 'Haber', 'Etkinlik', 'Röportaj'];

export function sanitize(str, maxLen = 500) {
  if (typeof str !== 'string') return '';
  return str.trim().slice(0, maxLen);
}

export function validateEmail(email) {
  return typeof email === 'string' && EMAIL_RE.test(email.trim());
}

export function validatePhone(phone) {
  if (!phone) return true; // optional
  return typeof phone === 'string' && PHONE_RE.test(phone.trim());
}

export function validateRole(role) {
  return VALID_ROLES.includes(role);
}

export function validateDepartment(dept) {
  return !dept || VALID_DEPARTMENTS.includes(dept);
}

export function validateEventCategory(cat) {
  return !cat || VALID_EVENT_CATS.includes(cat);
}

export function validateBlogCategory(cat) {
  return !cat || VALID_BLOG_CATS.includes(cat);
}

export function validateSlug(slug) {
  return !slug || SLUG_RE.test(slug);
}

// Pick only allowed fields from body
export function pickFields(body, allowed) {
  const result = {};
  for (const key of allowed) {
    if (body[key] !== undefined) {
      result[key] = typeof body[key] === 'string' ? body[key].trim() : body[key];
    }
  }
  return result;
}

// Validate URL: must be http(s) and stay under reasonable length. Empty allowed.
export function validateUrl(url) {
  if (!url) return true;
  if (typeof url !== 'string') return false;
  const u = url.trim();
  if (u.length > 500) return false;
  return /^https?:\/\/[^\s<>"']+$/i.test(u);
}

// Validate path-only URL produced by our /api/upload (server-controlled).
export function validateAssetPath(p) {
  if (!p) return true;
  if (typeof p !== 'string') return false;
  // '..' ve '//' ile klasör dışına çıkılamaz
  return /^\/assets\/[A-Za-z0-9._\-/]{1,200}$/.test(p) && !p.split('/').includes('..') && !p.includes('//');
}

// HTML escape for plain-text fields surfaced into HTML contexts.
export function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* Blog içeriği için izin listesi temizleyicisi (Aralık 2026, Faz 1).
   Eski regex temizleyici `<img/src=x/onerror=…>` gibi yazımlarla atlatılabiliyordu.
   sanitize-html gerçek bir HTML ayrıştırıcısı kullanır; yalnızca editörün ürettiği etiketler kalır.
   Okuma tarafı ayrıca DOMPurify + CSP ile korunur. */
const RICH_TAGS = ['p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a', 'hr', 'blockquote', 'code', 'span', 'div'];
export function sanitizeRichHtml(html) {
  if (typeof html !== 'string') return '';
  return sanitizeHtml(html.slice(0, 200000), {
    allowedTags: RICH_TAGS,
    allowedAttributes: { a: ['href', 'title', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesAppliedToAttributes: ['href'],
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      a: (tagName, attribs) => {
        const out = { ...attribs };
        if (out.target === '_blank') out.rel = 'noopener noreferrer';
        else delete out.target;
        return { tagName, attribs: out };
      },
    },
  });
}

/* Metin alanları için tür ve uzunluk denetimi (Aralık 2026, Faz 1).
   limits: { alan: azamiKarakter }. Alan yoksa/null ise geçer. Metin ya da sayı değilse veya uzunsa hata metni döner. */
const FIELD_LABELS = { title: 'Başlık', date: 'Tarih', location: 'Yer', category: 'Kategori', description: 'Açıklama', color: 'Renk',
  image_path: 'Görsel yolu', logo_path: 'Logo yolu', name: 'Ad', icon_name: 'Simge', year: 'Yıl', role_title: 'Görev',
  department: 'Departman', phone: 'Telefon', email: 'E-posta', linkedin: 'LinkedIn' };
export function checkFields(body, limits) {
  for (const [key, max] of Object.entries(limits)) {
    const v = body?.[key];
    if (v == null || v === '') continue;
    if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return `Geçersiz alan: ${FIELD_LABELS[key] || key}`;
    if (typeof v === 'string' && v.length > max) return `${FIELD_LABELS[key] || key} en fazla ${max} karakter olabilir`;
  }
  return null;
}
