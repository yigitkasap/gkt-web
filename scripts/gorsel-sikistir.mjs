// Site görsellerini (public/assets) gösterildikleri boya göre küçültür ve yeniden sıkıştırır.
// Dosya adları DEĞİŞMEZ (veritabanındaki yollar geçerli kalır); yalnızca en az %10 küçülüyorsa yazılır.
// uploads/ ve clubcard/ (resmi kart görselleri) bu betiğin dışındadır.
// Ayrıca logodan küçük boylar ve favicon seti üretir.
// Kullanım: node scripts/gorsel-sikistir.mjs        (değişiklikleri yazar)
//           node scripts/gorsel-sikistir.mjs --dene (yalnızca raporlar)
import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS = path.join(ROOT, 'public', 'assets');
const DENE = process.argv.includes('--dene');

// klasör → en büyük genişlik/yükseklik (px)
const KURALLAR = {
  activities: { max: 1000, q: 74 },
  events: { max: 1080 },
  sponsors: { max: 400 },
  og: { max: 1200 },
};

let once = 0, sonra = 0;
const kb = (n) => (n / 1024).toFixed(0) + ' KB';

async function yaz(hedef, buf, eskiBoy, etiket) {
  // %10'dan az kazanç varsa yazma: aynı dosyayı tekrar tekrar kayıplı sıkıştırmayalım
  if (eskiBoy != null && buf.length >= eskiBoy * 0.9) { console.log(`  = ${etiket} (zaten küçük, ${kb(eskiBoy)})`); sonra += eskiBoy; return; }
  console.log(`  ✓ ${etiket}: ${eskiBoy != null ? kb(eskiBoy) + ' → ' : ''}${kb(buf.length)}`);
  if (eskiBoy != null) sonra += buf.length;
  if (!DENE) fs.writeFileSync(hedef, buf);
}

async function sikistir(dosya, max, q) {
  const ext = path.extname(dosya).toLowerCase();
  const eski = fs.readFileSync(dosya);
  once += eski.length;
  const img = sharp(eski).rotate().resize(max, max, { fit: 'inside', withoutEnlargement: true });
  let buf;
  if (ext === '.jpg' || ext === '.jpeg') buf = await img.jpeg({ quality: q, mozjpeg: true, progressive: true }).toBuffer();
  else if (ext === '.png') buf = await img.png({ palette: true, quality: 90, effort: 10, compressionLevel: 9 }).toBuffer();
  else if (ext === '.webp') buf = await img.webp({ quality: 80, effort: 6 }).toBuffer();
  else { sonra += eski.length; return; }
  await yaz(dosya, buf, eski.length, path.relative(ASSETS, dosya));
}

for (const [klasor, { max, q = 78 }] of Object.entries(KURALLAR)) {
  const dir = path.join(ASSETS, klasor);
  if (!fs.existsSync(dir)) continue;
  console.log(klasor + '/');
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (f === 'staj-programlari.png') continue;   // aşağıda JPEG'e çevrilir, aslı olduğu gibi kalır
    if (fs.statSync(p).isFile() && /\.(jpe?g|png|webp)$/i.test(f)) await sikistir(p, max, q);
  }
}

// Fotoğraf olduğu hâlde PNG kaydedilmiş görsel: JPEG kopyası (db.js göçü yolu buna çevirir)
const STAJ = path.join(ASSETS, 'activities', 'staj-programlari.png');
if (fs.existsSync(STAJ)) {
  const buf = await sharp(STAJ).flatten({ background: '#ffffff' }).resize(1000, 1000, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 74, mozjpeg: true, progressive: true }).toBuffer();
  await yaz(STAJ.replace(/\.png$/, '.jpg'), buf, null, 'activities/staj-programlari.jpg (yeni)');
}

// Logo boyları + favicon seti
const LOGO = path.join(ASSETS, 'logo_gkt.png');
const LOGO_DIR = path.join(ASSETS, 'logo');
if (!DENE) fs.mkdirSync(LOGO_DIR, { recursive: true });
console.log('logo/');
for (const s of [128, 512]) {
  const buf = await sharp(LOGO).resize(s, s).webp({ quality: 85, alphaQuality: 90, effort: 6 }).toBuffer();
  await yaz(path.join(LOGO_DIR, `gkt-${s}.webp`), buf, null, `logo/gkt-${s}.webp`);
}
{
  const buf = await sharp(LOGO).resize(160, 160).extend({ top: 10, bottom: 10, left: 10, right: 10, background: '#ffffff' })
    .flatten({ background: '#ffffff' }).png({ compressionLevel: 9 }).toBuffer();
  await yaz(path.join(LOGO_DIR, 'apple-touch-icon.png'), buf, null, 'logo/apple-touch-icon.png (180)');
  const b32 = await sharp(LOGO).resize(32, 32).png({ compressionLevel: 9 }).toBuffer();
  await yaz(path.join(LOGO_DIR, 'favicon-32.png'), b32, null, 'logo/favicon-32.png');
  // favicon.ico: 16 + 32 px PNG gövdeli ICO
  const b16 = await sharp(LOGO).resize(16, 16).png({ compressionLevel: 9 }).toBuffer();
  const parcalar = [[16, b16], [32, b32]];
  const bas = Buffer.alloc(6 + 16 * parcalar.length);
  bas.writeUInt16LE(0, 0); bas.writeUInt16LE(1, 2); bas.writeUInt16LE(parcalar.length, 4);
  let ofs = bas.length;
  parcalar.forEach(([s, b], i) => {
    const o = 6 + i * 16;
    bas.writeUInt8(s, o); bas.writeUInt8(s, o + 1); bas.writeUInt8(0, o + 2); bas.writeUInt8(0, o + 3);
    bas.writeUInt16LE(1, o + 4); bas.writeUInt16LE(32, o + 6); bas.writeUInt32LE(b.length, o + 8); bas.writeUInt32LE(ofs, o + 12);
    ofs += b.length;
  });
  const ico = Buffer.concat([bas, b16, b32]);
  await yaz(path.join(ROOT, 'public', 'favicon.ico'), ico, null, 'favicon.ico');
}

console.log(`\nKlasörler: ${kb(once)} → ${kb(sonra)}${DENE ? ' (deneme, yazılmadı)' : ''}`);
