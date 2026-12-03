import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import {
  Plus, Gift, Loader2, QrCode, Users, Copy, Download, Monitor, Maximize2, X, Lock, Unlock, Trash2,
  ArrowLeft, Search, Pencil, RefreshCw, Dice5, Archive, ExternalLink, Check, SkipForward,
} from 'lucide-react';
import { api } from './adminApi';
import { useAuth, useToast, Modal, ConfirmDialog } from './AdminApp';
import AdminRaffles from './AdminRaffles';
import DrawShow, { DrawSetup, PresentDrawSetup } from './HediyeKuraEkrani';

/* Hediye Kurası — QR ile katılım, canlı takip, kura ve arşiv.
   "Çekiliş" kelimesi kullanılmaz (yönetim kararı): her yerde "hediye kurası". */

const STATUS = {
  taslak: { label: 'Hazır · katılım kapalı', cls: 'bg-slate-100 text-slate-700' },
  acik: { label: 'Katılım açık', cls: 'bg-emerald-100 text-emerald-800' },
  kapali: { label: 'Katılım kapalı', cls: 'bg-amber-100 text-amber-800' },
  cekildi: { label: 'Kura çekildi', cls: 'bg-red-100 text-red-700' },
  kaydedildi: { label: 'Arşive kaydedildi', cls: 'bg-blue-100 text-blue-800' },
};
const POLL_MS = 2000;

const joinUrl = (token) => `${window.location.origin}/katil/${token}`;
const fmtTime = (iso) => { try { return new Date(iso).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch { return ''; } };
const fmtDate = (iso) => { try { return new Date(iso).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }); } catch { return ''; } };
/** Projeksiyonda tam ad gösterilmez: "Ayşe Kaya" → "Ayşe K." */
const shortName = (full) => { const p = String(full || '').trim().split(/\s+/); return p.length < 2 ? p[0] || '' : `${p.slice(0, -1).join(' ')} ${p.at(-1).charAt(0).toLocaleUpperCase('tr')}.`; };

function StatusBadge({ status }) {
  const s = STATUS[status] || STATUS.taslak;
  return <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${s.cls}`}>
    {status === 'acik' && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />}{s.label}
  </span>;
}

function useQr(text, size = 640) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    if (!text) return;
    let alive = true;
    QRCode.toDataURL(text, { width: size, margin: 1, errorCorrectionLevel: 'M', color: { dark: '#0f172a', light: '#ffffff' } })
      .then(u => alive && setSrc(u)).catch(() => {});
    return () => { alive = false; };
  }, [text, size]);
  return src;
}

/** Kurayı 2 sn'de bir sorar: sayı, durum ve yeni katılımcılar (sekme gizliyken durur). */
function useLive(id, enabled = true) {
  const [count, setCount] = useState(null);
  const [status, setStatus] = useState(null);
  const [feed, setFeed] = useState([]);
  const [extra, setExtra] = useState({});   // oturum bilgisi: aktif_oturum, oturum_count, uygun_sayi, oturum_sayilari, rev
  const lastId = useRef(0);
  useEffect(() => {
    if (!id || !enabled) return;
    let alive = true, timer;
    const tick = async () => {
      if (!document.hidden) {
        try {
          const r = await api.getKuraCanli(id, lastId.current);
          if (!alive) return;
          setCount(r.count); setStatus(r.status);
          setExtra({ aktif: r.aktif_oturum, oturumCount: r.oturum_count, uygun: r.uygun_sayi, sayilar: r.oturum_sayilari, rev: r.rev });
          if (r.yeni.length) {
            lastId.current = r.yeni.at(-1).id;
            setFeed(f => [...r.yeni.slice().reverse(), ...f].slice(0, 60));
          }
        } catch { /* ağ hatası: bir sonraki turda tekrar dener */ }
      }
      if (alive) timer = setTimeout(tick, POLL_MS);
    };
    tick();
    return () => { alive = false; clearTimeout(timer); };
  }, [id, enabled]);
  return { count, status, feed, ...extra };
}

/* ═════════════ ANA SAYFA: sekmeler ═════════════ */

export default function AdminHediye() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('sekme') === 'arsiv' ? 'arsiv' : 'kuralar';
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1 p-1 bg-white border border-gray-200 rounded-xl w-fit" role="tablist">
        {[['kuralar', 'Kuralar', QrCode], ['arsiv', 'Arşiv', Archive]].map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setParams(k === 'arsiv' ? { sekme: 'arsiv' } : {})}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition ${tab === k ? 'bg-red-600 text-white' : 'text-slate-600 hover:bg-gray-100'}`}>
            <Icon className="w-4 h-4" /> {label}
          </button>
        ))}
      </div>
      {tab === 'arsiv' ? <AdminRaffles /> : <KuraList />}
    </div>
  );
}

function KuraList() {
  const toast = useToast();
  const user = useAuth();
  const isManager = ['admin', 'koordinator'].includes(user.role); // K1: direktör görüntüler
  const navigate = useNavigate();
  const [items, setItems] = useState(null);
  const [form, setForm] = useState({ title: '', prize: '', oturum_sayisi: 1 });
  const [creating, setCreating] = useState(false);

  useEffect(() => { api.getKuralar().then(setItems).catch(() => { setItems([]); toast('Kuralar yüklenemedi', 'error'); }); }, []);

  const create = async (e) => {
    e.preventDefault();
    if (form.title.trim().length < 2) return toast('Kura adı gerekli', 'error');
    setCreating(true);
    try { const k = await api.createKura(form); toast('Hediye kurası oluşturuldu'); navigate(`/admin/hediye/${k.id}`); }
    catch (err) { toast(err.message, 'error'); }
    finally { setCreating(false); }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-800">Hediye Kurası</h1>
        <p className="text-sm text-slate-500">Etkinlikte QR ile katılım alın, katılımcıları canlı izleyin, kurayı ekranda yapın.</p>
      </div>

      {isManager && <form onSubmit={create} className="bg-white rounded-xl border border-gray-200 p-4 grid sm:grid-cols-[1fr_1fr_auto_auto] gap-3 items-end">
        <div>
          <label htmlFor="hk-title" className="block text-sm font-medium text-slate-700 mb-1">Kura adı *</label>
          <input id="hk-title" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Örn. Kariyer Günleri 2026 Hediye Kurası" maxLength={120} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
        </div>
        <div>
          <label htmlFor="hk-prize" className="block text-sm font-medium text-slate-700 mb-1">Hediye</label>
          <input id="hk-prize" value={form.prize} onChange={e => setForm(f => ({ ...f, prize: e.target.value }))} placeholder="Örn. Kablosuz kulaklık" maxLength={200} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
        </div>
        <div>
          <label htmlFor="hk-oturum" className="block text-sm font-medium text-slate-700 mb-1">Yoklama</label>
          <select id="hk-oturum" value={form.oturum_sayisi} onChange={e => setForm(f => ({ ...f, oturum_sayisi: Number(e.target.value) }))} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-500">
            <option value={1}>Tek seferlik</option>
            {[2, 3, 4, 5].map(n => <option key={n} value={n}>{n} oturum</option>)}
          </select>
        </div>
        <button disabled={creating} className="flex items-center justify-center gap-2 px-4 py-2 bg-red-600 hover:bg-red-700 disabled:bg-red-400 text-white text-sm font-semibold rounded-lg transition">
          {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Kura oluştur
        </button>
        <p className="sm:col-span-4 text-xs text-slate-500">Oluşturunca QR kod ve 4 haneli salon kodu üretilir. Katılım siz açana kadar kapalı kalır. Birden fazla oturum seçerseniz her oturumun sonunda aynı QR ile yoklama alınır ve kura yalnızca <strong>bütün oturumlarda</strong> yoklama verenler arasında yapılır. Hediye nakit olamaz; kura etkinlik içinde başlayıp bitmelidir.</p>
      </form>}

      {items === null ? <div className="flex justify-center py-12"><Loader2 className="w-7 h-7 text-red-500 animate-spin" /></div>
        : items.length === 0 ? <div className="bg-white rounded-xl border border-gray-200 p-10 text-center text-sm text-slate-500">Henüz hediye kurası yok.</div>
        : (
          <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
            {items.map(k => (
              <li key={k.id}>
                <Link to={`/admin/hediye/${k.id}`} className="flex items-center gap-4 p-4 hover:bg-gray-50 transition no-underline">
                  <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center shrink-0"><Gift className="w-5 h-5 text-red-600" /></div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-slate-800 truncate">{k.title}</p>
                    <p className="text-xs text-slate-500 truncate">{[k.prize, k.oturum_sayisi > 1 ? `${k.oturum_sayisi} oturum` : '', fmtDate(k.created_at)].filter(Boolean).join(' · ')}</p>
                  </div>
                  <span className="hidden sm:inline-flex items-center gap-1 text-sm text-slate-600 shrink-0" title={k.oturum_sayisi > 1 ? 'Bütün oturumlara katılan' : 'Katılımcı'}><Users className="w-4 h-4" />{k.purged_at ? '—' : (k.oturum_sayisi > 1 ? k.uygun_sayi : k.participant_count)}</span>
                  <StatusBadge status={k.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}

/* ═════════════ KURA AYRINTISI ═════════════ */

export function KuraDetail() {
  const { id } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const user = useAuth();
  const toast = useToast();
  const [kura, setKura] = useState(null);
  const [rows, setRows] = useState([]);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [edit, setEdit] = useState({ title: '', prize: '', oturum_sayisi: 1 });
  const present = params.get('sunum') === '1';
  const [setupOpen, setSetupOpen] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [show, setShow] = useState(null);   // { results, seconds, startAtEnd }
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const [archiveActive, setArchiveActive] = useState(null);

  const load = useCallback(() => api.getKura(id).then(setKura).catch(() => { toast('Kura bulunamadı', 'error'); navigate('/admin/hediye'); }), [id]);
  const loadRows = useCallback(() => api.getKuraKatilimcilar(id).then(setRows).catch(() => {}), [id]);
  const isManager = ['admin', 'koordinator'].includes(user.role); // K1: katılımcı listesi ve kura yönetimi koordinatör+
  useEffect(() => { load(); if (isManager) loadRows(); }, [load, loadRows]);

  const live = useLive(id, !!kura && !kura.purged_at);
  const status = live.status || kura?.status;
  const count = live.count ?? kura?.participant_count ?? 0;
  const oturumSayisi = kura?.oturum_sayisi || 1;
  const multi = oturumSayisi > 1;
  const aktif = live.aktif ?? kura?.aktif_oturum ?? 1;
  const sayilar = live.sayilar ?? kura?.oturum_sayilari ?? [];
  const oturumCount = live.oturumCount ?? sayilar[aktif - 1] ?? 0;
  const uygun = live.uygun ?? kura?.uygun_sayi ?? 0;
  const drawCount = multi ? uygun : count;   // kuraya girecek kişi sayısı

  // Liste, yoklama sayısı değiştikçe en fazla 4 sn'de bir yenilenir (2. oturumda kişi sayısı değişmeden yoklama artar)
  const lastRowsLoad = useRef(0);
  const rowsRev = useRef(null);
  useEffect(() => {
    if (live.rev == null || live.rev === rowsRev.current || !isManager) return;
    const wait = Math.max(0, 4000 - (Date.now() - lastRowsLoad.current));
    const t = setTimeout(() => { lastRowsLoad.current = Date.now(); rowsRev.current = live.rev; loadRows(); }, wait);
    return () => clearTimeout(t);
  }, [live.rev, loadRows]);
  useEffect(() => { if (live.status && kura && live.status !== kura.status) load(); }, [live.status]);
  useEffect(() => { if (live.aktif && kura && live.aktif !== kura.aktif_oturum) load(); }, [live.aktif]);   // yeni oturum: salon kodu değişti

  const url = kura ? joinUrl(kura.token) : '';
  const qr = useQr(url, 720);
  const drawn = ['cekildi', 'kaydedildi'].includes(status);

  const setDurum = async (s) => {
    setBusy(true);
    try { const k = await api.setKuraDurum(id, s); setKura(prev => ({ ...prev, ...k })); toast(s === 'acik' ? 'Katılım açıldı' : 'Katılım kapatıldı'); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  const nextOturum = async () => {
    setBusy(true);
    try { const k = await api.nextKuraOturum(id); setKura(prev => ({ ...prev, ...k })); toast(`${k.aktif_oturum}. oturum yoklaması açıldı · yeni salon kodu ${k.room_code}`); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { toast('Kopyalanamadı', 'error'); } };
  const downloadQr = () => { const a = document.createElement('a'); a.href = qr; a.download = `hediye-kurasi-${id}-qr.png`; a.click(); };
  const openWindow = () => window.open(`/admin/hediye/${id}?sunum=1`, `hediye-sunum-${id}`, 'popup,width=1280,height=800');

  const doConfirm = async () => {
    const c = confirm; setConfirm(null);
    try {
      if (c.type === 'row') { await api.deleteKuraKatilimci(id, c.row.id); toast('Katılımcı silindi'); loadRows(); }
      if (c.type === 'kura') { await api.deleteKura(id); toast('Kura silindi'); navigate('/admin/hediye'); }
      if (c.type === 'oturum') await nextOturum();
    } catch (err) { toast(err.message, 'error'); }
  };
  const saveEdit = async () => {
    try { const k = await api.updateKura(id, edit); setKura(prev => ({ ...prev, ...k })); setEditOpen(false); toast('Güncellendi'); }
    catch (err) { toast(err.message, 'error'); }
  };

  const results = useMemo(() => ({
    winners: (kura?.results || []).filter(r => r.kind === 'asil'),
    backups: (kura?.results || []).filter(r => r.kind === 'yedek'),
  }), [kura]);
  // Ekrandaki isim akışında yalnızca kuraya girenler döner
  const pool = useMemo(() => rows.filter(r => !multi || r.kurada).map(r => shortName(r.full_name)), [rows, multi]);

  const startDraw = async ({ winner_count, backup_count, seconds }) => {
    setDrawing(true);
    try {
      const r = await api.drawKura(id, { winner_count, backup_count });
      setSetupOpen(false);
      setShow({ results: { winners: r.winners, backups: r.backups }, seconds, startAtEnd: false });
      load();
    } catch (err) { toast(err.message, 'error'); }
    finally { setDrawing(false); }
  };

  // Sunum ekranından kura: paneli göstermeden (ayrı pencerede de çalışır)
  const drawFromPresentation = async ({ winner_count, backup_count }) => {
    const r = await api.drawKura(id, { winner_count, backup_count });
    load();
    return { winners: r.winners, backups: r.backups };
  };

  const openSave = () => {
    setShow(null); setSaveName(kura.title); setSaveOpen(true);
    api.getSettings().then(s => setArchiveActive(s.raffles_page_active === 'true')).catch(() => setArchiveActive(null));
  };
  const doSave = async () => {
    if (saveName.trim().length < 2) return toast('Kayıt adı en az 2 karakter olmalı', 'error');
    setSaving(true);
    try { await api.saveKura(id, saveName.trim()); toast('Hediye arşivine kaydedildi'); setSaveOpen(false); load(); }
    catch (err) { toast(err.message, 'error'); }
    finally { setSaving(false); }
  };
  const publishCount = results.winners.filter(w => w.publish_ok).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return q ? rows.filter(r => `${r.full_name} ${r.student_no} ${r.department}`.toLocaleLowerCase('tr').includes(q)) : rows;
  }, [rows, search]);

  if (!kura) return <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 text-red-500 animate-spin" /></div>;
  if (present) return <Presentation kura={kura} status={status} count={multi ? oturumCount : count} drawCount={drawCount} multi={multi} aktif={aktif} oturumSayisi={oturumSayisi} feed={live.feed} qr={qr} pool={pool} onDraw={isManager ? drawFromPresentation : null} onClose={() => setParams({})} />;

  return (
    <div className="space-y-4">
      <Link to="/admin/hediye" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800 no-underline"><ArrowLeft className="w-4 h-4" /> Kuralar</Link>

      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl font-bold text-slate-800">{kura.title}</h1>
            <StatusBadge status={status} />
            {multi && !drawn && <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-900 text-white">Oturum {aktif} / {oturumSayisi}</span>}
          </div>
          <p className="text-sm text-slate-500 mt-0.5">{kura.prize ? <>Hediye: <strong className="text-slate-700">{kura.prize}</strong></> : 'Hediye belirtilmedi'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isManager && !drawn && <button onClick={() => { setEdit({ title: kura.title, prize: kura.prize || '', oturum_sayisi: oturumSayisi }); setEditOpen(true); }} className="flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-lg text-sm text-slate-700 hover:bg-gray-50"><Pencil className="w-4 h-4" /> Düzenle</button>}
          {isManager && !drawn && !kura.purged_at && (status === 'acik'
            ? <button disabled={busy} onClick={() => setDurum('kapali')} className="flex items-center gap-2 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-white rounded-lg text-sm font-semibold"><Lock className="w-4 h-4" /> Katılımı kapat</button>
            : <button disabled={busy} onClick={() => setDurum('acik')} className="flex items-center gap-2 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-semibold"><Unlock className="w-4 h-4" /> Katılımı aç</button>)}
          {isManager && multi && !drawn && !kura.purged_at && aktif < oturumSayisi && status !== 'taslak' && <button disabled={busy} onClick={() => setConfirm({ type: 'oturum' })} className="flex items-center gap-2 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold"><SkipForward className="w-4 h-4" /> {aktif + 1}. oturum yoklamasını başlat</button>}
          {isManager && !drawn && <button onClick={() => setSetupOpen(true)} disabled={!drawCount} title={drawCount ? '' : (multi ? 'Bütün oturumlarda yoklama veren kimse yok' : 'Henüz katılımcı yok')} className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-40 text-white rounded-lg text-sm font-semibold"><Dice5 className="w-4 h-4" /> Kurayı çek</button>}
          {['admin', 'koordinator'].includes(user.role) && <button onClick={() => setConfirm({ type: 'kura' })} className="p-2 border border-gray-200 rounded-lg text-red-600 hover:bg-red-50" title="Kurayı sil" aria-label="Kurayı sil"><Trash2 className="w-4 h-4" /></button>}
        </div>
      </div>

      {drawn && results.winners.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="font-semibold text-slate-800">Sonuç <span className="font-normal text-slate-500">· {fmtDate(kura.drawn_at)}</span></p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => setShow({ results, seconds: 3, startAtEnd: true })} className="flex items-center gap-2 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold"><Maximize2 className="w-4 h-4" /> Sonuç ekranı</button>
              <button onClick={() => setShow({ results, seconds: 3, startAtEnd: false })} className="flex items-center gap-2 px-3 py-2 border border-gray-200 rounded-lg text-sm text-slate-700 hover:bg-gray-50"><RefreshCw className="w-4 h-4" /> Gösteriyi yeniden oynat</button>
              {isManager && status === 'cekildi' && <button onClick={openSave} className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-sm font-semibold"><Archive className="w-4 h-4" /> Hediye arşivine kaydet</button>}
              {status === 'kaydedildi' && <Link to="/admin/hediye?sekme=arsiv" className="flex items-center gap-2 px-3 py-2 border border-blue-200 bg-blue-50 text-blue-800 rounded-lg text-sm font-semibold no-underline"><Check className="w-4 h-4" /> Arşivde</Link>}
            </div>
          </div>
          <div className="mt-3 grid sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Kazananlar</p>
              <ol className="space-y-1 text-sm">{results.winners.map(w => <li key={w.position} className="flex gap-2"><span className="w-6 text-slate-500 tabular-nums">{w.position}.</span><span className="text-slate-800 font-medium">{w.full_name}</span><span className="text-slate-500">· {w.department}</span></li>)}</ol>
            </div>
            {results.backups.length > 0 && <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">Yedekler (sırayla)</p>
              <ol className="space-y-1 text-sm">{results.backups.map(w => <li key={w.position} className="flex gap-2"><span className="w-6 text-slate-500 tabular-nums">{w.position}.</span><span className="text-slate-700">{w.full_name}</span><span className="text-slate-500">· {w.department}</span></li>)}</ol>
            </div>}
          </div>
        </div>
      )}

      {status === 'acik' && kura.opened_at && <p className="text-xs text-slate-500">Katılım {fmtDate(kura.opened_at)} itibarıyla açık; {kura.katilim_saat} saat sonra kendiliğinden kapanır.</p>}
      {kura.purged_at && <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Bu kuranın katılımcı kayıtları saklama süresi (30 gün) dolduğu için silindi.</p>}

      <div className="grid lg:grid-cols-[minmax(0,340px)_1fr] gap-4">
        {/* QR + salon kodu */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-4">
          <div className="aspect-square rounded-lg border border-gray-100 flex items-center justify-center bg-white">
            {qr ? <img src={qr} alt="Katılım QR kodu" className="w-full h-full object-contain" /> : <Loader2 className="w-6 h-6 text-slate-300 animate-spin" />}
          </div>
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Salon kodu</p>
            <p className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-4xl font-extrabold tracking-[0.3em] text-slate-900 mt-1">{kura.room_code}</p>
          </div>
          <div className="flex gap-2">
            <input readOnly value={url} aria-label="Katılım bağlantısı" className="flex-1 min-w-0 px-2 py-1.5 border border-gray-200 rounded-lg text-xs text-slate-600 bg-gray-50" onFocus={e => e.target.select()} />
            <button onClick={copy} className="px-2.5 border border-gray-200 rounded-lg text-slate-600 hover:bg-gray-50" title="Bağlantıyı kopyala" aria-label="Bağlantıyı kopyala">{copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}</button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setParams({ sunum: '1' })} className="flex items-center justify-center gap-2 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-semibold"><Maximize2 className="w-4 h-4" /> Sunum ekranı</button>
            <button onClick={openWindow} className="flex items-center justify-center gap-2 px-3 py-2 border border-gray-200 rounded-lg text-sm text-slate-700 hover:bg-gray-50" title="Projeksiyondaki ikinci ekrana taşımak için"><Monitor className="w-4 h-4" /> Yeni pencere</button>
            <button onClick={downloadQr} disabled={!qr} className="col-span-2 flex items-center justify-center gap-2 px-3 py-2 border border-gray-200 rounded-lg text-sm text-slate-700 hover:bg-gray-50"><Download className="w-4 h-4" /> QR'ı indir (afiş için)</button>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">Bağlantıyı sosyal medyada paylaşmayın: kura yalnızca salondakiler arasında yapılmalı. Salon kodunu yalnızca salondaki ekranda gösterin.</p>
        </div>

        {/* Canlı sayaç + katılımcılar */}
        <div className="space-y-4 min-w-0">
          <div className="grid sm:grid-cols-[auto_1fr] gap-4">
            <div className="bg-white rounded-xl border border-gray-200 p-5 sm:min-w-[200px]">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                {status === 'acik' && <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />} {multi ? `${aktif}. oturum yoklaması` : 'Katılımcı'}
              </p>
              <p className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] text-5xl font-extrabold text-slate-900 mt-2 tabular-nums">{kura.purged_at ? '—' : (multi ? oturumCount : count)}</p>
              {multi && !kura.purged_at && <div className="mt-3 pt-3 border-t border-gray-100 space-y-1 text-sm">
                <p className="flex justify-between gap-3"><span className="text-slate-600">Kuraya girecek</span><strong className="text-emerald-700 tabular-nums">{uygun}</strong></p>
                {sayilar.map((n, i) => <p key={i} className="flex justify-between gap-3 text-xs text-slate-500"><span>{i + 1}. oturum</span><span className="tabular-nums">{i + 1 > aktif && n === 0 ? '—' : n}</span></p>)}
                <p className="text-xs text-slate-500 pt-1">Kura yalnızca {oturumSayisi} oturumun hepsinde yoklama verenler arasında.</p>
              </div>}
              <p className="text-xs text-slate-500 mt-1">2 saniyede bir güncellenir</p>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Son katılanlar</p>
              {live.feed.length === 0 ? <p className="text-sm text-slate-500 py-3">{status === 'acik' ? 'İlk katılımcı bekleniyor…' : 'Katılım açıldığında burada görünür.'}</p> : (
                <ul className="space-y-1 max-h-32 overflow-y-auto">
                  {live.feed.slice(0, 12).map(f => (
                    <li key={f.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="truncate text-slate-800">{f.full_name} <span className="text-slate-500">· {f.department}{multi ? ` · ${f.oturum}. oturum` : ''}</span></span>
                      <span className="text-xs text-slate-500 shrink-0 tabular-nums">{fmtTime(f.created_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {isManager && <div className="bg-white rounded-xl border border-gray-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 border-b border-gray-100">
              <p className="font-semibold text-slate-800 text-sm">Katılımcılar <span className="text-slate-500 font-normal">({rows.length})</span></p>
              <div className="flex gap-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Ad, numara, bölüm" aria-label="Katılımcı ara" className="pl-8 pr-2 py-1.5 border border-gray-200 rounded-lg text-sm w-48 focus:outline-none focus:ring-2 focus:ring-red-500" />
                </div>
                <button onClick={() => { lastRowsLoad.current = Date.now(); loadRows(); }} className="p-2 border border-gray-200 rounded-lg text-slate-600 hover:bg-gray-50" title="Listeyi yenile" aria-label="Listeyi yenile"><RefreshCw className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-gray-50 text-xs text-slate-600">
                  <tr><th className="text-left px-3 py-2 font-semibold">#</th><th className="text-left px-3 py-2 font-semibold">Ad soyad</th><th className="text-left px-3 py-2 font-semibold">Öğrenci no</th><th className="text-left px-3 py-2 font-semibold hidden md:table-cell">Bölüm</th>{multi && <th className="text-left px-3 py-2 font-semibold">Yoklama</th>}<th className="text-left px-3 py-2 font-semibold hidden sm:table-cell">Saat</th><th className="px-3 py-2"><span className="sr-only">İşlem</span></th></tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filtered.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50">
                      <td className="px-3 py-2 text-slate-500 tabular-nums">{rows.indexOf(r) + 1}</td>
                      <td className="px-3 py-2 text-slate-800">{r.full_name}{r.publish_ok ? '' : <span className="ml-1.5 text-xs text-slate-500" title="Ad yayın onayı yok: arşivde soyadı kısaltılır">(kısaltılır)</span>}</td>
                      <td className="px-3 py-2 text-slate-700 tabular-nums">{r.student_no}</td>
                      <td className="px-3 py-2 text-slate-700 hidden md:table-cell">{r.department}</td>
                      {multi && <td className="px-3 py-2"><span className="inline-flex items-center gap-1" title={r.kurada ? 'Bütün oturumlarda var: kuraya girer' : 'Eksik oturum: kuraya girmez'}>
                        {Array.from({ length: oturumSayisi }, (_, i) => <span key={i} className={`w-5 h-5 rounded text-[11px] font-bold flex items-center justify-center ${r.oturumlar?.includes(i + 1) ? (r.kurada ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-white') : 'bg-gray-100 text-slate-400'}`}>{i + 1}</span>)}
                        <span className="sr-only">{r.kurada ? 'kuraya girer' : 'kuraya girmez'}</span>
                      </span></td>}
                      <td className="px-3 py-2 text-slate-500 hidden sm:table-cell tabular-nums">{fmtTime(r.created_at)}</td>
                      <td className="px-3 py-2 text-right">{!drawn && <button onClick={() => setConfirm({ type: 'row', row: r })} className="p-1.5 rounded-md text-red-600 hover:bg-red-50" title="Kaydı sil" aria-label={`${r.full_name} kaydını sil`}><Trash2 className="w-4 h-4" /></button>}</td>
                    </tr>
                  ))}
                  {filtered.length === 0 && <tr><td colSpan={multi ? 7 : 6} className="px-3 py-8 text-center text-slate-500">{rows.length ? 'Aramaya uyan katılımcı yok.' : 'Henüz katılımcı yok.'}</td></tr>}
                </tbody>
              </table>
            </div>
          </div>}
        </div>
      </div>

      <DrawSetup open={setupOpen} onClose={() => setSetupOpen(false)} participantCount={drawCount} busy={drawing} onStart={startDraw} />
      {show && <DrawShow kura={kura} results={show.results} pool={pool} seconds={show.seconds} startAtEnd={show.startAtEnd} onClose={() => setShow(null)} onSave={status === 'cekildi' ? openSave : undefined} />}

      <Modal open={saveOpen} onClose={() => setSaveOpen(false)} title="Hediye arşivine kaydet">
        <div className="space-y-4">
          <div>
            <label htmlFor="hk-save" className="block text-sm font-medium text-slate-700 mb-1">Kayıt adı</label>
            <input id="hk-save" value={saveName} onChange={e => setSaveName(e.target.value)} maxLength={200} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
            <p className="text-xs text-slate-500 mt-1">Sitedeki hediye kurası sayfasında bu adla görünür.</p>
          </div>
          <div className="text-sm text-slate-700 bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-1">
            <p><strong>{results.winners.length}</strong> kazanan sitede listelenir: <strong>{publishCount}</strong> kişi tam adıyla, <strong>{results.winners.length - publishCount}</strong> kişi ad yayın onayı vermediği için kısaltılmış adla (örn. "Ayşe K.").</p>
            <p className="text-slate-500">Yedekler sitede gösterilmez, yalnızca panelde kalır. Katılımcı kayıtları 30 gün sonra silinir.</p>
          </div>
          {archiveActive === false && <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Hediye kurası sayfası sitede şu an kapalı. Kayıt yine arşive eklenir; sayfayı Arşiv sekmesinden açabilirsiniz.</p>}
          <div className="flex justify-end gap-2">
            <button onClick={() => setSaveOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-gray-100 rounded-lg">Vazgeç</button>
            <button onClick={doSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:bg-red-400 rounded-lg">{saving && <Loader2 className="w-4 h-4 animate-spin" />} Kaydet</button>
          </div>
        </div>
      </Modal>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Kurayı düzenle">
        <div className="space-y-4">
          <div><label htmlFor="hk-e-title" className="block text-sm font-medium text-slate-700 mb-1">Kura adı</label><input id="hk-e-title" value={edit.title} onChange={e => setEdit(v => ({ ...v, title: e.target.value }))} maxLength={120} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" /></div>
          <div><label htmlFor="hk-e-prize" className="block text-sm font-medium text-slate-700 mb-1">Hediye</label><input id="hk-e-prize" value={edit.prize} onChange={e => setEdit(v => ({ ...v, prize: e.target.value }))} maxLength={200} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500" /></div>
          <div><label htmlFor="hk-e-oturum" className="block text-sm font-medium text-slate-700 mb-1">Yoklama</label>
            <select id="hk-e-oturum" value={edit.oturum_sayisi} onChange={e => setEdit(v => ({ ...v, oturum_sayisi: Number(e.target.value) }))} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-red-500">
              {[1, 2, 3, 4, 5].filter(n => n >= aktif).map(n => <option key={n} value={n}>{n === 1 ? 'Tek seferlik' : `${n} oturum`}</option>)}
            </select>
            <p className="text-xs text-slate-500 mt-1">Kura yalnızca bütün oturumlarda yoklama verenler arasında yapılır.</p></div>
          <div className="flex justify-end gap-2"><button onClick={() => setEditOpen(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-gray-100 rounded-lg">İptal</button><button onClick={saveEdit} className="px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg">Kaydet</button></div>
        </div>
      </Modal>
      <ConfirmDialog open={!!confirm} title={confirm?.type === 'kura' ? 'Kurayı sil' : confirm?.type === 'oturum' ? `${aktif + 1}. oturum yoklamasını başlat` : 'Katılımcıyı sil'}
        message={confirm?.type === 'kura' ? 'Kura ve bütün katılımcı kayıtları silinecek. Arşive kaydedilmiş sonuç kalır.'
          : confirm?.type === 'oturum' ? `${aktif}. oturumun yoklaması kapanır, ${aktif + 1}. oturumun yoklaması yeni bir salon koduyla hemen açılır. QR aynı kalır; öğrenciler aynı QR'ı yeniden okutur. Geri alınamaz.`
          : `${confirm?.row?.full_name} (${confirm?.row?.student_no}) kuradan çıkarılacak.`}
        confirmLabel={confirm?.type === 'oturum' ? 'Başlat' : 'Sil'} tone={confirm?.type === 'oturum' ? 'neutral' : 'danger'}
        onConfirm={doConfirm} onCancel={() => setConfirm(null)} />
    </div>
  );
}

/* ═════════════ SUNUM EKRANI (projeksiyon) ═════════════ */

function Presentation({ kura, status, count, drawCount, multi, aktif, oturumSayisi, feed, qr, pool, onDraw, onClose }) {
  const ref = useRef(null);
  const [setup, setSetup] = useState(false);
  const [drawBusy, setDrawBusy] = useState(false);
  const [drawError, setDrawError] = useState('');
  const [showDraw, setShowDraw] = useState(null);   // { results, seconds }
  const canDraw = !!onDraw && !['cekildi', 'kaydedildi'].includes(status) && drawCount > 0;
  const startDraw = async ({ winner_count, backup_count, seconds }) => {
    setDrawBusy(true); setDrawError('');
    try { const results = await onDraw({ winner_count, backup_count }); setSetup(false); setShowDraw({ results, seconds }); }
    catch (err) { setDrawError(err.message || 'Kura başlatılamadı'); }
    finally { setDrawBusy(false); }
  };
  const [bump, setBump] = useState(false);
  const prev = useRef(count);
  useEffect(() => {
    if (count !== prev.current) { prev.current = count; setBump(true); const t = setTimeout(() => setBump(false), 350); return () => clearTimeout(t); }
  }, [count]);
  useEffect(() => {
    const onKey = (e) => { if (e.target?.tagName === 'INPUT') return; if (document.querySelector('[role=dialog][aria-label="Hediye kurası"], [role=dialog][aria-label="Kurayı çek"]')) return; if (e.key === 'Escape' && !document.fullscreenElement) onClose(); if (e.key === 'f' || e.key === 'F') toggleFs(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const toggleFs = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else ref.current?.requestFullscreen?.().catch(() => {}); };
  const open = status === 'acik';

  return createPortal(
    <div ref={ref} className="fixed inset-0 z-[100] bg-slate-950 text-white overflow-hidden flex flex-col" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>
      <div className="absolute -top-40 -right-40 w-[40rem] h-[40rem] rounded-full bg-red-600/25 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-48 -left-40 w-[36rem] h-[36rem] rounded-full bg-red-700/15 blur-3xl pointer-events-none" />

      <div className="relative flex items-center justify-between px-[3vw] pt-[2.5vh]">
        <div className="flex items-center gap-3">
          <img src="/assets/logo/gkt-128.webp" alt="" className="w-[3.2vw] min-w-10 h-auto" />
          <div className="leading-tight"><p className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-bold text-[1.4vw]">Akdeniz GKT</p><p className="text-white/60 text-[0.95vw]">Girişimcilik ve Kariyer Topluluğu</p></div>
        </div>
        <div className="flex items-center gap-2">
          {canDraw && <button onClick={() => { setDrawError(''); setSetup(true); }} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600/90 hover:bg-red-600 text-white text-sm font-bold opacity-70 hover:opacity-100 transition"><Dice5 className="w-4 h-4" /> Kurayı çek</button>}
          <div className="flex gap-2 opacity-40 hover:opacity-100 transition">
          <button onClick={toggleFs} className="p-2 rounded-lg hover:bg-white/10" title="Tam ekran (F)" aria-label="Tam ekran"><Maximize2 className="w-5 h-5" /></button>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10" title="Kapat (Esc)" aria-label="Sunumu kapat"><X className="w-5 h-5" /></button>
          </div>
        </div>
      </div>

      <div className="relative flex-1 grid grid-cols-[auto_1fr] items-center gap-[4vw] px-[5vw] pb-[4vh]">
        <div className="bg-white rounded-[2vw] p-[1.6vw] shadow-2xl shadow-black/60">
          {qr && open ? <img src={qr} alt="Katılım QR kodu" className="block w-[min(62vh,40vw)] h-[min(62vh,40vw)]" />
            : <div className="w-[min(62vh,40vw)] h-[min(62vh,40vw)] flex flex-col items-center justify-center text-slate-400 gap-3"><Lock className="w-[5vw] h-[5vw]" /><p className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-bold text-[1.6vw] text-slate-500">{status === 'taslak' ? 'Katılım birazdan açılacak' : 'Katılım kapandı'}</p></div>}
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-[0.8vw] flex-wrap">
            <p className="inline-flex items-center gap-2 px-[1vw] py-[0.5vh] rounded-full bg-red-600 font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-bold uppercase tracking-wider text-[1vw]"><Gift className="w-[1.2vw] h-[1.2vw]" /> Hediye Kurası</p>
            {multi && <p className="inline-flex items-center px-[1vw] py-[0.5vh] rounded-full bg-white/15 font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-bold uppercase tracking-wider text-[1vw]">{aktif}. oturum yoklaması · {aktif} / {oturumSayisi}</p>}
          </div>
          <h1 className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-extrabold leading-[1.05] text-[3.6vw] mt-[2vh]">{kura.title}</h1>
          {kura.prize && <p className="text-white/80 text-[1.7vw] mt-[1vh]">Hediye: <strong className="text-white">{kura.prize}</strong></p>}

          <div className="mt-[4vh] flex items-end gap-[4vw] flex-wrap">
            <div>
              <p className="text-white/60 uppercase tracking-[0.2em] text-[1vw] font-semibold">Salon kodu</p>
              <p className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-extrabold text-[6vw] leading-none tracking-[0.18em] mt-[1vh] text-red-400">{kura.room_code}</p>
            </div>
            <div>
              <p className="text-white/60 uppercase tracking-[0.2em] text-[1vw] font-semibold flex items-center gap-2">{open && <span className="w-[0.7vw] h-[0.7vw] rounded-full bg-emerald-400 animate-pulse" />} {multi ? 'Bu oturum' : 'Katılımcı'}</p>
              <p className={`font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-extrabold text-[6vw] leading-none mt-[1vh] tabular-nums transition-transform duration-300 ${bump ? 'scale-110 text-emerald-300' : ''}`}>{count}</p>
            </div>
            {multi && aktif > 1 && <div>
              <p className="text-white/60 uppercase tracking-[0.2em] text-[1vw] font-semibold">Kuraya girecek</p>
              <p className="font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-extrabold text-[6vw] leading-none mt-[1vh] tabular-nums text-emerald-300">{drawCount}</p>
            </div>}
          </div>

          <ol className="mt-[4vh] flex gap-[2vw] text-white/80 text-[1.25vw]">
            {['QR kodu okut', 'Formu doldur', 'Salon kodunu gir'].map((s, i) => (
              <li key={s} className="flex items-center gap-[0.6vw]"><span className="w-[2vw] h-[2vw] rounded-full bg-white/10 flex items-center justify-center font-['Plus_Jakarta_Sans',system-ui,sans-serif] font-bold text-[1vw]">{i + 1}</span>{s}</li>
            ))}
          </ol>
          {multi && <p className="mt-[2vh] text-white/70 text-[1.15vw]">Kura, {oturumSayisi} oturumun <strong className="text-white">hepsinde</strong> yoklama verenler arasında yapılır. Her oturumun sonunda aynı QR'ı yeniden okut.</p>}

          <div className="mt-[4vh] h-[6vh] overflow-hidden" aria-live="polite">
            <div className="flex gap-[1vw] flex-nowrap">
              {feed.slice(0, 6).map((f, i) => (
                <span key={f.id} className="shrink-0 px-[1vw] py-[0.6vh] rounded-full bg-white/10 text-[1.1vw] font-semibold whitespace-nowrap" style={{ opacity: 1 - i * 0.13 }}>{shortName(f.full_name)}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
      <p className="relative text-center text-white/50 text-[0.9vw] pb-[2vh]">Hediyeler nakit değildir. Kura bu etkinlikte, yalnızca katılımcılar arasında yapılır.</p>
      {setup && <PresentDrawSetup participantCount={drawCount} busy={drawBusy} error={drawError} onStart={startDraw} onClose={() => setSetup(false)} />}
      {showDraw && <DrawShow kura={kura} results={showDraw.results} pool={pool} seconds={showDraw.seconds} onClose={() => setShowDraw(null)} />}
    </div>,
    document.body
  );
}
