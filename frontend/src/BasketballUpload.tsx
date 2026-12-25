// Basketball upload micro-interaction — purely local UI delight.
// The file never leaves the device: shooting only hands the File to the
// existing on-device vault save (parse + encrypt + IndexedDB). No network.
import { useRef, useState } from 'react';
import { formatBytes } from './local/core';
import type { Translate } from './i18n';

type Props = {
  t: Translate;
  lang: string;
  busy: boolean;
  onFile: (file: File) => Promise<boolean>;
};

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function BasketballUpload({ t, lang, busy, onFile }: Props) {
  const [count, setCount] = useState(0);
  const [hot, setHot] = useState(false);
  const [traj, setTraj] = useState('');
  const [staged, setStaged] = useState<File | null>(null);
  const [saved, setSaved] = useState(false);
  const [progress, setProgress] = useState(0);
  const [shooting, setShooting] = useState(false);
  const hoopRef = useRef<HTMLDivElement>(null);
  const zoneRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLDivElement>(null);
  const pickRef = useRef<HTMLInputElement>(null);
  const pointer = useRef<{ id: number; moved: boolean } | null>(null);

  const hoopCenter = () => {
    const r = hoopRef.current?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + 52 } : { x: window.innerWidth / 2, y: 200 };
  };
  const drawTraj = (x: number, y: number) => {
    if (reducedMotion()) return;
    const h = hoopCenter();
    const cx = (x + h.x) / 2;
    const cy = Math.min(y, h.y) - 160;
    setTraj(`M ${x} ${y} Q ${cx} ${cy} ${h.x} ${h.y}`);
  };
  const overZone = (x: number, y: number) => {
    const r = zoneRef.current?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  function stage(file: File) {
    setStaged(file); setSaved(false); setProgress(0);
  }

  async function shoot(fromX?: number, fromY?: number) {
    if (!staged || shooting || busy) return;
    setShooting(true); setTraj(''); setHot(false);
    const file = staged;
    // Ball arc animation (skipped for reduced-motion); save runs after.
    const ball = ballRef.current;
    if (ball && !reducedMotion()) {
      const h = hoopCenter();
      const x = fromX ?? window.innerWidth / 2;
      const y = fromY ?? window.innerHeight - 140;
      ball.style.display = 'block';
      try {
        // iOS Safari / hidden tab can pause WAAPI so .finished never
        // resolves — race a timeout so saving can never get stuck.
        await Promise.race([ball.animate([
          { transform: `translate(${x - 17}px, ${y - 17}px) scale(1)`, opacity: 1 },
          { transform: `translate(${(x + h.x) / 2 - 17}px, ${Math.min(y, h.y) - 180}px) scale(.9)`, opacity: 1 },
          { transform: `translate(${h.x - 17}px, ${h.y - 10}px) scale(.55)`, opacity: 1 },
          { transform: `translate(${h.x - 17}px, ${h.y + 46}px) scale(.5)`, opacity: 0 },
        ], { duration: 750, easing: 'cubic-bezier(.2,.7,.3,1)' }).finished,
          new Promise(r => setTimeout(r, 950))]);
      } catch { /* animation cancelled: save still proceeds */ }
      ball.style.display = 'none';
    }
    setProgress(35);
    try {
      const ok = await onFile(file); // on-device parse + encrypt + store
      if (ok) {
        setCount(c => c + 1); setSaved(true); setProgress(100); setStaged(null);
      } else {
        setProgress(0); // keep staged card so user can retry / read the error
      }
    } finally { setShooting(false); }
  }

  const step = saved && !staged ? 3 : staged ? 2 : 1;
  const steps = [t('chooseFile'), t('stepReview'), t('shootButton')];
  return (
    <div>
      <ol className="vf-steps" aria-label={t('uploadTitle')}>
        {steps.map((label, i) => <li key={label} aria-current={step === i + 1 ? 'step' : undefined}
          className={step > i + 1 || (saved && i === 2) ? 'vf-step-done' : step === i + 1 ? 'vf-step-on' : ''}>
          <span aria-hidden="true">{step > i + 1 || (saved && i === 2) ? '✓' : i + 1}</span> {label}</li>)}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
        <p className="text-sm text-slate-300">{t('shootHint')}</p>
        <span className="bg-slate-800 rounded-full px-3 py-1 text-sm" aria-live="polite">
          {t('uploadedCount', { count: count.toLocaleString(lang) })}
        </span>
      </div>

      <div ref={zoneRef} data-testid="bb-zone"
        onDragOver={e => { e.preventDefault(); setHot(true); drawTraj(e.clientX, e.clientY); }}
        onDragLeave={() => { setHot(false); setTraj(''); }}
        onDrop={e => {
          e.preventDefault(); setHot(false); setTraj('');
          const f = e.dataTransfer.files[0]; if (f) stage(f);
        }}
        className={`bb-zone mt-3 border-2 border-dashed rounded-xl text-center text-sm ${hot ? 'bb-hot' : 'border-slate-700 text-slate-400'}`}>
        <strong className="text-slate-200">{t('dropHere')}</strong>
        <div className="text-xs mt-1">{t('fileTypes')}</div>
        <div className="text-xs mt-1">{t('dropzone')}</div>
        <div ref={hoopRef} className="bb-hoop" aria-hidden="true">
          <div className="bb-board" /><div className="bb-rim" /><div className="bb-net" />
        </div>
      </div>

      {staged && (
        <div className="bb-card mt-3" draggable
          onDrag={e => { if (e.clientX) drawTraj(e.clientX, e.clientY); }}
          onDragEnd={e => {
            setTraj(''); setHot(false);
            if (overZone(e.clientX, e.clientY)) void shoot(e.clientX, e.clientY);
          }}
          onPointerDown={e => { pointer.current = { id: e.pointerId, moved: false }; }}
          onPointerMove={e => {
            if (!pointer.current || e.pointerId !== pointer.current.id || e.pointerType === 'mouse') return;
            pointer.current.moved = true;
            drawTraj(e.clientX, e.clientY); setHot(overZone(e.clientX, e.clientY));
          }}
          onPointerUp={e => {
            const wasDrag = pointer.current?.moved;
            pointer.current = null; setTraj(''); setHot(false);
            if (wasDrag && overZone(e.clientX, e.clientY)) void shoot(e.clientX, e.clientY);
          }}>
          <div className="bb-icon" aria-hidden="true">🏀</div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold truncate">{staged.name}</div>
            <div className="text-slate-400 text-sm">{formatBytes(staged.size)} · {t('stagedHint')}</div>
            {progress > 0 && <div className="bb-bar"><i style={{ transform: `scaleX(${progress / 100})` }} /></div>}
          </div>
          <button type="button" className="bb-shoot" disabled={busy || shooting}
            onClick={() => void shoot()}>
            {shooting ? t('savingToVault') : t('shootButton')}
          </button>
          <button type="button" className="vf-btn vf-btn-danger vf-staged-remove" disabled={busy || shooting}
            aria-label={t('delete')} title={t('delete')} onClick={() => { setStaged(null); setProgress(0); }}>✕ {t('delete')}</button>
        </div>
      )}

      {saved && !staged && (
        <div className="bb-card vf-pulse-ok mt-3" aria-live="polite">
          <div className="bb-icon" aria-hidden="true">✓</div>
          <div className="flex-1">
            <div className="font-semibold text-emerald-300">{t('savedToVault')}</div>
            <div className="bb-bar"><i style={{ transform: 'scaleX(1)' }} /></div>
          </div>
        </div>
      )}

      <button type="button" className="vf-btn vf-btn-tonal mt-3"
        disabled={busy} onClick={() => pickRef.current?.click()}>{t('chooseFile')}</button>
      <input ref={pickRef} type="file" accept=".pdf,.docx,.txt,.md" className="hidden" disabled={busy} aria-label={t('chooseFile')}
        onChange={e => { const f = e.target.files?.[0]; if (f) stage(f); e.target.value = ''; }} />

      <svg className="bb-traj" aria-hidden="true">
        <path d={traj} fill="none" stroke="#ff7a1a" strokeWidth="3"
          strokeDasharray="2 10" strokeLinecap="round" />
      </svg>
      <div ref={ballRef} className="bb-ball" aria-hidden="true" />
    </div>
  );
}
