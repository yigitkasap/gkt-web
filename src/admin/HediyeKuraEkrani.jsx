import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Gift, X, Maximize2, SkipForward, Trophy, Users, Dice5, Loader2, Info } from 'lucide-react';
import { Modal } from './AdminApp';

/* Hediye kurası: kurulum penceresi + projeksiyon gösterisi.
   Kazananlar SUNUCUDA seçilir (POST /cek); bu ekran yalnızca sonucu açıklar.
   "Animasyonu atla" ya da yeniden oynatma sonucu değiştirmez. */

const DISPLAY = "font-['Plus_Jakarta_Sans',system-ui,sans-serif]";
const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const INPUT = 'w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500';

/* ═════════════ KURULUM ═════════════ */

export function DrawSetup({ open, onClose, participantCount, onStart, busy }) {
  const [winners, setWinners] = useState(1);
  const [backups, setBackups] = useState(2);
  const [seconds, setSeconds] = useState(4);
  const w = Math.max(1, Math.min(winners || 1, participantCount || 1));
  const b = Math.max(0, Math.min(backups || 0, Math.max(0, (participantCount || 0) - w)));
  const total = Math.round((w * seconds + 3) * 10) / 10;

  return (
    <Modal open={open} onClose={onClose} title="Kurayı çek">
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label htmlFor="dr-w" className="block text-sm font-medium text-slate-700 mb-1">Kazanan</label>
            <input id="dr-w" type="number" min="1" max={participantCount} value={winners} onChange={e => setWinners(parseInt(e.target.value, 10) || '')} className={INPUT} />
          </div>
          <div>
            <label htmlFor="dr-b" className="block text-sm font-medium text-slate-700 mb-1">Yedek</label>
            <input id="dr-b" type="number" min="0" value={backups} onChange={e => setBackups(parseInt(e.target.value, 10) || 0)} className={INPUT} />
          </div>
          <div>
            <label htmlFor="dr-s" className="block text-sm font-medium text-slate-700 mb-1">Saniye</label>
            <input id="dr-s" type="number" min="1" max="30" step="0.5" value={seconds} onChange={e => setSeconds(Math.min(30, Math.max(1, parseFloat(e.target.value) || 1)))} className={INPUT} />
          </div>
        </div>
        <p className="text-sm text-slate-600">
          <strong>{participantCount}</strong> katılımcı arasından <strong>{w}</strong> kazanan{b ? <> ve <strong>{b}</strong> yedek</> : ''} belirlenecek.
          Her kazanan <strong>{seconds} sn</strong>'de bir açıklanır; gösteri yaklaşık <strong>{total} sn</strong> sürer.
        </p>
        <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3">
          <Info className="w-4 h-4 shrink-0 mt-px" />
          <span>Kura çekilince katılım kapanır ve sonuç kesinleşir; yeniden çekilemez. Gelmeyen kazananın yerine sıradaki yedek geçer. Sunum ekranını projeksiyona aldıktan sonra başlatın.</span>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="px-4 py-2 text-sm text-slate-600 hover:bg-gray-100 rounded-lg">Vazgeç</button>
          <button disabled={busy || !participantCount} onClick={() => onStart({ winner_count: w, backup_count: b, seconds })}
            className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 disabled:bg-red-400 rounded-lg">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Dice5 className="w-4 h-4" />} Kurayı başlat
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* ═════════════ SUNUM EKRANINDA KURULUM (koyu, projeksiyonda) ═════════════ */

export function PresentDrawSetup({ participantCount, busy, error, onStart, onClose }) {
  const [winners, setWinners] = useState(1);
  const [backups, setBackups] = useState(2);
  const [seconds, setSeconds] = useState(4);
  const w = Math.max(1, Math.min(winners || 1, participantCount || 1));
  const b = Math.max(0, Math.min(backups || 0, Math.max(0, (participantCount || 0) - w)));
  const field = 'w-full px-3 py-2.5 rounded-xl bg-white/10 border border-white/15 text-white text-lg text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-red-500';
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-[105] bg-black/70 backdrop-blur-sm flex items-center justify-center p-6" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }} role="dialog" aria-modal="true" aria-label="Kurayı çek">
      <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-white/10 shadow-2xl p-6 text-white">
        <div className="flex items-center justify-between">
          <p className={`${DISPLAY} text-xl font-extrabold flex items-center gap-2`}><Dice5 className="w-5 h-5 text-red-400" /> Kurayı çek</p>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 text-white/60" aria-label="Vazgeç"><X className="w-5 h-5" /></button>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3">
          {[['ps-w', 'Kazanan', winners, v => setWinners(parseInt(v, 10) || ''), 1],
            ['ps-b', 'Yedek', backups, v => setBackups(parseInt(v, 10) || 0), 0],
            ['ps-s', 'Saniye', seconds, v => setSeconds(Math.min(30, Math.max(1, parseFloat(v) || 1))), 1]].map(([id, label, val, set, min]) => (
            <div key={id}>
              <label htmlFor={id} className="block text-xs font-semibold uppercase tracking-wider text-white/60 mb-1.5">{label}</label>
              <input id={id} type="number" min={min} step={id === 'ps-s' ? 0.5 : 1} value={val} onChange={e => set(e.target.value)} className={field} />
            </div>
          ))}
        </div>
        <p className="mt-4 text-sm text-white/80">
          <strong className="text-white">{participantCount}</strong> katılımcı arasından <strong className="text-white">{w}</strong> kazanan{b ? <> ve <strong className="text-white">{b}</strong> yedek</> : ''}; her kazanan <strong className="text-white">{seconds} sn</strong>'de bir açıklanır.
        </p>
        <p className="mt-2 text-xs text-white/60">Kura başlayınca katılım kapanır ve sonuç kesinleşir.</p>
        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2.5 rounded-xl text-sm text-white/70 hover:bg-white/10">Vazgeç</button>
          <button disabled={busy || !participantCount} onClick={() => onStart({ winner_count: w, backup_count: b, seconds })}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-sm ${DISPLAY} font-bold`}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Dice5 className="w-4 h-4" />} Kurayı başlat
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ═════════════ KONFETİ ═════════════ */

const COLORS = ['#ef4444', '#f97316', '#facc15', '#ffffff', '#f43f5e', '#fb7185'];
function Confetti({ burst }) {
  const pieces = useMemo(() => Array.from({ length: 70 }, (_, i) => ({
    i, x: (Math.random() - 0.5) * 90, y: -(40 + Math.random() * 45), r: Math.random() * 720 - 360,
    d: 1.4 + Math.random() * 1.2, s: 6 + Math.random() * 8, c: COLORS[i % COLORS.length], delay: Math.random() * 0.15,
  })), [burst]);
  if (!burst || reduceMotion()) return null;
  return (
    <div key={burst} className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {pieces.map(p => (
        <span key={p.i} className="absolute left-1/2 top-1/2 block rounded-sm"
          style={{ width: p.s, height: p.s * 0.45, background: p.c, animation: `hk_confetti ${p.d}s cubic-bezier(.15,.7,.3,1) ${p.delay}s forwards`, '--x': `${p.x}vw`, '--y': `${p.y}vh`, '--r': `${p.r}deg` }} />
      ))}
    </div>
  );
}

/* ═════════════ GÖSTERİ ═════════════ */

/**
 * results: { winners: [{position, full_name, department}], backups: [...] }
 * pool: dönen isimler için katılımcı adları
 * seconds: kazanan başına süre; startAtEnd: doğrudan sonuç ekranı
 */
export default function DrawShow({ kura, results, pool, seconds = 4, startAtEnd = false, onClose, onSave }) {
  const ref = useRef(null);
  const winners = results.winners || [];
  const backups = results.backups || [];
  const [phase, setPhase] = useState(startAtEnd ? 'done' : 'countdown'); // countdown | rolling | landed | backups | done
  const [count, setCount] = useState(3);
  const [idx, setIdx] = useState(0);              // açıklanan kazanan sırası
  const [shown, setShown] = useState(startAtEnd ? winners.length : 0);
  const [rolling, setRolling] = useState('');
  const [burst, setBurst] = useState(0);
  const [backupShown, setBackupShown] = useState(startAtEnd ? backups.length : 0);
  const timers = useRef([]);
  const names = useMemo(() => {
    const n = (pool || []).filter(Boolean);
    return n.length ? n : winners.map(w => w.full_name);
  }, [pool, winners]);

  const later = (fn, ms) => { const t = setTimeout(fn, ms); timers.current.push(t); return t; };
  const clearAll = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clearAll, []);

  const skip = () => { clearAll(); setShown(winners.length); setBackupShown(backups.length); setPhase('done'); setBurst(b => b + 1); };

  // 3-2-1
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (reduceMotion()) { setPhase('rolling'); return; }
    if (count <= 0) { setPhase('rolling'); return; }
    later(() => setCount(c => c - 1), 800);
  }, [phase, count]);

  // Kazanan başına: isimler döner ve yavaşlar (sürenin ~%65'i), sonra kazanan iner
  useEffect(() => {
    if (phase !== 'rolling') return;
    if (idx >= winners.length) { setPhase(backups.length ? 'backups' : 'done'); return; }
    const total = seconds * 1000;
    const rollFor = reduceMotion() ? 0 : Math.max(500, total * 0.65);
    let elapsed = 0;
    const step = () => {
      setRolling(names[Math.floor(Math.random() * names.length)]);
      const progress = elapsed / rollFor;
      const delay = 45 + 260 * progress * progress;  // yavaşlayan dönüş
      elapsed += delay;
      if (elapsed < rollFor) later(step, delay);
      else {
        setPhase('landed'); setShown(idx + 1); setBurst(b => b + 1);
        later(() => { setIdx(i => i + 1); setPhase('rolling'); }, Math.max(700, total - rollFor));
      }
    };
    step();
  }, [phase, idx]);

  // Yedekler sırayla
  useEffect(() => {
    if (phase !== 'backups') return;
    if (backupShown >= backups.length) { later(() => setPhase('done'), 600); return; }
    later(() => setBackupShown(n => n + 1), reduceMotion() ? 0 : 450);
  }, [phase, backupShown]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'f' || e.key === 'F') toggleFs();
      if (e.key === 'Escape' && !document.fullscreenElement && phase === 'done') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);
  const toggleFs = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else ref.current?.requestFullscreen?.().catch(() => {}); };

  const current = winners[idx];
  const animating = phase !== 'done';
  const big = winners.length <= 3;

  // Panel başlığının üstünde kalması için doğrudan body'ye çizilir
  return createPortal(
    <div ref={ref} className="fixed inset-0 z-[110] bg-slate-950 text-white overflow-hidden flex flex-col" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }} role="dialog" aria-modal="true" aria-label="Hediye kurası">
      <style>{`
        @keyframes hk_confetti { 0% { transform: translate(-50%,-50%) rotate(0); opacity: 1; } 100% { transform: translate(calc(-50% + var(--x)), calc(-50% + var(--y) + 70vh)) rotate(var(--r)); opacity: 0; } }
        @keyframes hk_pop { 0% { transform: scale(.4); opacity: 0; } 60% { transform: scale(1.08); opacity: 1; } 100% { transform: scale(1); } }
        @keyframes hk_in { 0% { transform: translateY(18px); opacity: 0; } 100% { transform: none; opacity: 1; } }
        @keyframes hk_glow { 0%,100% { opacity: .55; } 50% { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) { [data-anim] { animation: none !important; } }
      `}</style>
      <div className="absolute -top-40 left-1/2 -translate-x-1/2 w-[60rem] h-[40rem] rounded-full bg-red-600/25 blur-3xl pointer-events-none" style={{ animation: 'hk_glow 3s ease-in-out infinite' }} data-anim />

      {/* üst bar */}
      <div className="relative flex items-center justify-between px-[3vw] pt-[2.5vh]">
        <div className="flex items-center gap-3 min-w-0">
          <img src="/assets/logo/gkt-128.webp" alt="" className="w-[3vw] min-w-10" />
          <div className="min-w-0">
            <p className={`${DISPLAY} font-bold text-[1.3vw] truncate`}>{kura.title}</p>
            {kura.prize && <p className="text-white/60 text-[1vw] truncate">Hediye: {kura.prize}</p>}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {animating && (
            <button onClick={skip} className={`flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm ${DISPLAY} font-semibold`}>
              <SkipForward className="w-4 h-4" /> Animasyonu atla
            </button>
          )}
          <button onClick={toggleFs} className="p-2 rounded-lg hover:bg-white/10 opacity-50 hover:opacity-100" title="Tam ekran (F)" aria-label="Tam ekran"><Maximize2 className="w-5 h-5" /></button>
          {!animating && <button onClick={onClose} className="p-2 rounded-lg hover:bg-white/10 opacity-60 hover:opacity-100" title="Kapat" aria-label="Kapat"><X className="w-5 h-5" /></button>}
        </div>
      </div>

      {/* sahne */}
      <div className="relative flex-1 flex flex-col items-center justify-center px-[4vw] min-h-0">
        <Confetti burst={burst} />

        {phase === 'countdown' && (
          <div className="text-center">
            <p className="uppercase tracking-[0.3em] text-white/60 text-[1.2vw] font-semibold">Hediye kurası başlıyor</p>
            <p key={count} className={`${DISPLAY} font-extrabold text-[16vw] leading-none mt-[2vh] text-red-500`} style={{ animation: 'hk_pop .6s ease-out' }} data-anim>{count > 0 ? count : ''}</p>
          </div>
        )}

        {(phase === 'rolling' || phase === 'landed') && current && (
          <div className="text-center w-full">
            <p className="uppercase tracking-[0.3em] text-white/60 text-[1.3vw] font-semibold">{winners.length > 1 ? `${idx + 1}. kazanan` : 'Kazanan'}</p>
            {phase === 'rolling'
              ? <p className={`${DISPLAY} font-extrabold text-[6.5vw] leading-tight mt-[2vh] text-white/40 truncate`}>{rolling}</p>
              : (
                <div style={{ animation: 'hk_pop .7s ease-out' }} data-anim>
                  <p className={`${DISPLAY} font-extrabold text-[7vw] leading-tight mt-[2vh] bg-gradient-to-r from-amber-200 via-white to-amber-200 bg-clip-text text-transparent`}>{current.full_name}</p>
                  {current.department && <p className="text-white/70 text-[2vw] mt-[1vh]">{current.department}</p>}
                </div>
              )}
          </div>
        )}

        {(phase === 'backups' || phase === 'done') && (
          <div className="w-full max-w-[86vw]">
            <p className={`${DISPLAY} text-center uppercase tracking-[0.3em] text-white/70 text-[1.3vw] font-semibold flex items-center justify-center gap-2`}><Trophy className="w-[1.6vw] h-[1.6vw] text-amber-300" /> {winners.length > 1 ? 'Kazananlar' : 'Kazanan'}</p>
            <div className={`mt-[2.5vh] grid gap-[1.2vw] ${big ? 'grid-cols-1 max-w-[60vw] mx-auto' : winners.length <= 8 ? 'grid-cols-2' : 'grid-cols-3 xl:grid-cols-4'}`}>
              {winners.slice(0, shown).map((w, i) => (
                <div key={i} className="flex items-center gap-[1vw] rounded-[1.2vw] bg-white/[0.07] border border-white/10 px-[1.4vw] py-[1.4vh]" style={{ animation: `hk_in .4s ease-out ${Math.min(i, 20) * 40}ms both` }} data-anim>
                  <span className={`${DISPLAY} shrink-0 w-[2.6vw] h-[2.6vw] rounded-full bg-red-600 flex items-center justify-center font-extrabold text-[1.1vw]`}>{w.position}</span>
                  <div className="min-w-0">
                    <p className={`${DISPLAY} font-bold truncate ${big ? 'text-[2.6vw]' : 'text-[1.5vw]'}`}>{w.full_name}</p>
                    {w.department && <p className={`text-white/60 truncate ${big ? 'text-[1.3vw]' : 'text-[0.95vw]'}`}>{w.department}</p>}
                  </div>
                </div>
              ))}
            </div>
            {backups.length > 0 && (
              <div className="mt-[3.5vh]">
                <p className="text-center uppercase tracking-[0.3em] text-white/50 text-[1vw] font-semibold flex items-center justify-center gap-2"><Users className="w-[1.2vw] h-[1.2vw]" /> Yedekler</p>
                <div className="mt-[1.5vh] flex flex-wrap justify-center gap-[0.8vw]">
                  {backups.slice(0, backupShown).map((b, i) => (
                    <span key={i} className="px-[1vw] py-[0.6vh] rounded-full bg-white/[0.06] border border-white/10 text-white/80 text-[1.05vw]" style={{ animation: 'hk_in .35s ease-out both' }} data-anim>
                      <span className="text-white/50 mr-1.5">{b.position}.</span>{b.full_name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* alt bar */}
      <div className="relative flex items-center justify-between gap-4 px-[3vw] pb-[2.5vh]">
        <p className="text-white/50 text-[0.9vw]">Hediyeler nakit değildir. Kura bu etkinlikte, yalnızca katılımcılar arasında yapıldı.</p>
        {phase === 'done' && onSave && (
          <button onClick={onSave} className={`flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm ${DISPLAY} font-bold shadow-lg shadow-red-600/30`}>
            <Gift className="w-4 h-4" /> Hediye arşivine kaydet
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}
