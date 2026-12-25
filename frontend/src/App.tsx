import { useEffect, useMemo, useRef, useState } from 'react';
import { b64ToBytes, bytesToB64, CATEGORIES, chunkText, expiryStatus, formatBytes, newId, searchDocs, suggestCategory, visibleTo,
  type AuditRecord, type DocRecord, type Hit, type Profile } from './local/core';
import { addAudit, createVault, deleteAllData, deleteDoc, exportBackup, getMeta, importBackup,
  loadAudit, loadDocs, saveDoc, storageEstimateMb, unlockVault, type BackupFile } from './local/store';
import { extractText } from './local/parse';
import { downloadOriginal } from './native';
import { applyLanguage, categoryLabel, initialLanguage, LANGUAGES, localizeError,
  makeTranslate, saveLanguage } from './i18n';
import BasketballUpload from './BasketballUpload';
import HelpSection from './HelpSection';
import GlassLoader from './GlassLoader';
import { applyTheme, initialTheme, saveTheme, THEME_CHOICES, type ThemeChoice } from './theme';
import { GEM_THEMES, applyGem, initialGem } from './gem-themes';
import { DEADLINE_TYPES, deadlineBoard, detectDeadlineType, needsAlert, type DeadlineType } from './local/deadlines';
import type { MessageKey } from './i18n';
const DT_KEYS: Record<DeadlineType, MessageKey> = { visa:'dtVisa', emiratesId:'dtEmiratesId', passport:'dtPassport', ejari:'dtEjari', insurance:'dtInsurance', drivingLicence:'dtDrivingLicence', other:'dtOther' };
const ALERT_KEYS = { expired:'alertExpired', d7:'alert7', d30:'alert30', d90:'alert90', ok:'alertOk' } as const;

const PROFILE_KEYS = { admin: 'profileAdmin', editor: 'profileEditor', viewer: 'profileViewer' } as const;
const btn = 'vf-btn vf-btn-primary';
const ghost = 'vf-btn vf-btn-tonal';
const card = 'vf-card';
const input = 'vf-input';

export default function App() {
  // Default English; user picks mother tongue, choice saved on this device.
  const [lang, setLang] = useState<string>(() => initialLanguage());
  const t = useMemo(() => makeTranslate(lang), [lang]);
  useEffect(() => { applyLanguage(lang); saveLanguage(lang); }, [lang]);
  const languagePicker = (
    <label className="vf-picker">
      <span aria-hidden="true">🌐</span>
      <span className="vf-picker-label">{t('language')}</span>
      <select aria-label={t('language')} className="vf-select"
        value={lang} onChange={e => setLang(e.target.value)}>
        {LANGUAGES.map(l => <option key={l.code} value={l.code}>{l.nativeName}</option>)}
      </select>
    </label>);
  // Theme: Current (original) / System / Dark / Day, saved on this device.
  const [theme, setTheme] = useState<ThemeChoice>(() => initialTheme());
  useEffect(() => { applyTheme(theme); saveTheme(theme); }, [theme]);
  const [gem, setGem] = useState<string>(() => initialGem());
  useEffect(() => { applyGem(gem); }, [gem]);
  const gemPicker = (
    <label className="vf-picker">
      <span className="vf-picker-label"><span className="gem-swatch" aria-hidden="true" style={{background:`linear-gradient(135deg, ${GEM_THEMES.find(g => g.id === gem)?.accent2 ?? '#34d399'}, ${GEM_THEMES.find(g => g.id === gem)?.accent ?? '#059669'})`}}/>💎 {t('gemTheme')}</span><select aria-label={t('gemTheme')} className="vf-select" value={gem}
        onChange={e => setGem(e.target.value)}>
        <option value="default">Default</option>
        {GEM_THEMES.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
      </select>
    </label>);
  const THEME_KEYS = { current: 'themeCurrent', system: 'themeSystem', dark: 'themeDark', day: 'themeDay' } as const;
  const themePicker = (
    <label className="vf-picker">
      <span aria-hidden="true">🎨</span>
      <span className="vf-picker-label">{t('theme')}</span>
      <select aria-label={t('theme')} className="vf-select"
        value={theme} onChange={e => setTheme(e.target.value as ThemeChoice)}>
        {THEME_CHOICES.map(c => <option key={c} value={c}>{t(THEME_KEYS[c])}</option>)}
      </select>
    </label>);

  const [hasVault, setHasVault] = useState<boolean | null>(null);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [profile, setProfile] = useState<Profile>('editor');
  const [pass, setPass] = useState(''); const [pass2, setPass2] = useState(''); const [showPass, setShowPass] = useState(false); const [searched, setSearched] = useState('');
  const [docs, setDocs] = useState<DocRecord[]>([]); const [hits, setHits] = useState<Hit[]>([]);
  const [audit, setAudit] = useState<AuditRecord[]>([]); const [q, setQ] = useState('');
  const [title, setTitle] = useState(''); const [text, setText] = useState('');
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const [storageMb, setStorageMb] = useState<number | null>(null);
  const [catFilter, setCatFilter] = useState('All');
  const [activeTab, setActiveTab] = useState('vault');
  const [catChoice, setCatChoice] = useState('Auto-detect'); const [customCat, setCustomCat] = useState('');
  const [expiry, setExpiry] = useState(''); const [deadlineType, setDeadlineType] = useState('auto'); const [familyMember, setFamilyMember] = useState('');
  const importRef = useRef<HTMLInputElement>(null);
  // In-app confirm (native window.confirm is untestable / blocked in
  // some webviews): destructive actions ask here, testable by label.
  const [confirmBox, setConfirmBox] = useState<{ message: string; confirmLabel: string;
    run: () => Promise<void>; onCancel?: () => void } | null>(null);
  // In-app prompt (native window.prompt is blocked in some webviews and
  // shows the backup passphrase in a plain OS dialog): same dialog
  // pattern as confirm, with a text/password field.
  const [promptBox, setPromptBox] = useState<{ message: string; password?: boolean;
    confirmLabel: string; run: (value: string) => Promise<void>;
    onCancel?: () => void } | null>(null);
  const [promptValue, setPromptValue] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const dialogOpen = !!(confirmBox || promptBox);
  useEffect(() => {
    if (!dialogOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { confirmBox?.onCancel?.(); promptBox?.onCancel?.();
        setConfirmBox(null); setPromptBox(null); }
      if (e.key === 'Tab' && dialogRef.current) {
        const els = [...dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled)')];
        if (!els.length) return;
        const first = els[0]; const last = els[els.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    addEventListener('keydown', onKey);
    return () => { removeEventListener('keydown', onKey); opener?.focus?.(); };
  }, [dialogOpen]); // eslint-disable-line
  const confirmDialog = (<>
    {confirmBox && (
    <div className="vf-confirm-backdrop" onClick={() => { confirmBox.onCancel?.(); setConfirmBox(null); }}>
      <div ref={dialogRef} className="vf-confirm" role="alertdialog" aria-modal="true" aria-label={confirmBox.message}
        onClick={e => e.stopPropagation()}>
        <p>{confirmBox.message}</p>
        <div className="vf-confirm-actions">
          <button type="button" className={ghost} autoFocus onClick={() => { confirmBox.onCancel?.(); setConfirmBox(null); }}>{t('cancel')}</button>
          <button type="button" className="vf-btn vf-btn-danger" disabled={busy}
            onClick={() => { const run = confirmBox.run; setConfirmBox(null); void run(); }}>{confirmBox.confirmLabel}</button>
        </div>
      </div>
    </div>)}
    {promptBox && (
    <div className="vf-confirm-backdrop" onClick={() => { promptBox.onCancel?.(); setPromptBox(null); }}>
      <div ref={dialogRef} className="vf-confirm" role="alertdialog" aria-modal="true" aria-label={promptBox.message}
        onClick={e => e.stopPropagation()}>
        <form onSubmit={e => { e.preventDefault(); const run = promptBox.run;
          const v = promptValue; setPromptBox(null); setPromptValue(''); void run(v); }}>
          <label className="vf-field-label" htmlFor="vf-prompt-input">{promptBox.message}</label>
          <input id="vf-prompt-input" className={input} autoFocus
            type={promptBox.password ? 'password' : 'text'}
            autoComplete={promptBox.password ? 'current-password' : 'off'}
            value={promptValue} onChange={e => setPromptValue(e.target.value)} />
          <div className="vf-confirm-actions">
            <button type="button" className={ghost} onClick={() => { promptBox.onCancel?.(); setPromptBox(null); setPromptValue(''); }}>{t('cancel')}</button>
            <button type="submit" className={btn} disabled={busy || !promptValue.trim()}>{promptBox.confirmLabel}</button>
          </div>
        </form>
      </div>
    </div>)}
  </>);
  const showErr = (e: unknown) => setErr(localizeError(t, e instanceof Error ? e.message : String(e)));

  useEffect(() => { let live = true;
    // Never leave the lock screen stuck on the loader: if IndexedDB
    // hangs (private mode / blocked storage), time out with a retry.
    // On timeout keep checking (hasVault stays null) and say so: showing
    // "create vault" over a slow-but-real vault risks the user orphaning
    // their documents. createVault also refuses to overwrite, as a belt.
    const timer = setTimeout(() => { if (live) setErr(t('storageUnavailable')); }, 6000);
    getMeta().then(m => { if (live) { clearTimeout(timer); setHasVault(!!m); } })
      .catch(e => { if (live) { clearTimeout(timer); showErr(e); } });
    return () => { live = false; clearTimeout(timer); };
  }, []); // eslint-disable-line
  // Preserve scroll position: remember where the user was (this device
  // only, sessionStorage) and restore it after unlock and on back/forward
  // hash navigation instead of jumping to the top.
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let ticking = false;
    const onScroll = () => { if (ticking) return; ticking = true;
      requestAnimationFrame(() => { ticking = false;
        try { sessionStorage.setItem('vf-scroll:' + (location.hash || '#vault'), String(scrollY)); } catch { /* private mode */ } }); };
    const restore = () => { try {
        const y = Number(sessionStorage.getItem('vf-scroll:' + (location.hash || '#vault')));
        if (y > 0) requestAnimationFrame(() => scrollTo(0, y));
      } catch { /* private mode */ } };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('hashchange', restore);
    return () => { removeEventListener('scroll', onScroll); removeEventListener('hashchange', restore); };
  }, []);
  useEffect(() => { if (!key) return;
    try { const y = Number(sessionStorage.getItem('vf-scroll:' + (location.hash || '#vault')));
      if (y > 0) requestAnimationFrame(() => scrollTo(0, y)); } catch { /* private mode */ }
  }, [key]);
  useEffect(() => {
    if (!key) return;
    const ids = ['deadlines', 'documents', 'search', 'upload', 'privacy'];
    const obs = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting)
        setActiveTab(['deadlines', 'documents'].includes(e.target.id) ? 'vault' : e.target.id);
    }, { rootMargin: '-35% 0px -55% 0px' });
    ids.forEach(id => { const el = document.getElementById(id); if (el) obs.observe(el); });
    return () => obs.disconnect();
  }, [key, profile]);
  async function refresh(k: CryptoKey) {
    setDocs(await loadDocs(k)); setAudit(await loadAudit(k)); setStorageMb(await storageEstimateMb());
  }
  async function act(fn: () => Promise<void>): Promise<boolean> {
    setBusy(true); setErr('');
    try { await fn(); if (key) await refresh(key); return true; }
    catch (e) { showErr(e); return false; }
    finally { setBusy(false); }
  }
  async function log(action: string, detail: string) {
    if (key) await addAudit(key, { actor: profile, action, detail, createdAt: new Date().toISOString() });
  }
  async function doUnlock(create: boolean) {
    setBusy(true); setErr('');
    try {
      if (create) {
        if (pass.length < 8) throw new Error('i18n:errPassShort');
        if (pass !== pass2) throw new Error('i18n:errPassMismatch');
      }
      const k = create ? await createVault(pass) : await unlockVault(pass);
      setKey(k); setPass(''); setPass2(''); setHasVault(true); await refresh(k);
      setMsg(create ? t('msgVaultCreated') : t('msgUnlocked'));
    } catch (e) { showErr(e); }
    finally { setBusy(false); }
  }
  function lock() { setShowPass(false); setSearched(''); setKey(null); setDocs([]); setHits([]);
    setAudit([]); setQ(''); setText(''); setTitle(''); setPass(''); setPass2('');
    setCustomCat(''); setExpiry(''); setFamilyMember(''); setCatFilter('All');
    setCatChoice('Auto-detect'); setDeadlineType('auto'); setConfirmBox(null);
    setPromptBox(null); setPromptValue(''); setErr(''); setMsg(t('msgLocked')); }
  async function addDocument(sourceName: string, contentType: string, fileSize: number, fullText: string, original?: Uint8Array) {
    if (!key) return;
    const category = catChoice === 'Auto-detect' ? suggestCategory(sourceName, fullText)
      : catChoice === '__custom' ? (customCat.trim() || 'Other') : catChoice;
    const doc: DocRecord = { id: newId(), title: title.trim() || sourceName.replace(/\.[^.]+$/, ''),
      sourceName, contentType, fileSize, owner: profile, sharedWith: [],
      createdAt: new Date().toISOString(), chunks: chunkText(fullText), category,
      expiryDate: expiry || undefined, familyMember: familyMember.trim() || undefined,
      deadlineType: expiry ? (deadlineType === 'auto' ? detectDeadlineType(sourceName, fullText) : deadlineType) : undefined, originalB64: original ? bytesToB64(original) : undefined };
    await saveDoc(key, doc); await log('DOCUMENT_CREATED', `${doc.title} (${doc.chunks.length} encrypted chunks, on-device)`);
    setTitle(''); setExpiry(''); setFamilyMember('');
    setMsg(t('msgSaved', { title: doc.title, category: categoryLabel(t, category) }));
  }
  async function handleFile(file: File): Promise<boolean> {
    if (file.size === 0) { setErr(t('errNoText')); return false; }
    if (file.size > 10 * 1024 * 1024) { setErr(t('errFileTooLarge')); return false; }
    if (file.size > 5 * 1024 * 1024) {
      const ok = await new Promise<boolean>(resolve => setConfirmBox({
        message: t('confirmLargeFile', { size: formatBytes(file.size) }), confirmLabel: t('saveText'),
        run: async () => resolve(true), onCancel: () => resolve(false) }));
      if (!ok) return false;
    }
    return act(async () => addDocument(file.name, file.type || 'application/octet-stream', file.size,
      await extractText(file), new Uint8Array(await file.arrayBuffer())));
  }
  async function doDownload(d: DocRecord) {
    await act(async () => {
      const bytes = d.originalB64 ? b64ToBytes(d.originalB64)
        : new TextEncoder().encode(d.chunks.join('\n\n')); // seeded/pasted docs: text export
      await downloadOriginal(d.sourceName, d.contentType, bytes);
      await log('DOCUMENT_DOWNLOADED', `${d.title} original exported by user (${formatBytes(bytes.length)})`);
      setMsg(t('msgDownloaded', { name: d.sourceName, size: formatBytes(bytes.length) }));
    });
  }
  async function doExport() {
    await act(async () => {
      const backup = await exportBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url;
      a.download = 'secure-doc-intelligence-encrypted-backup.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      await log('BACKUP_EXPORTED', 'Encrypted backup downloaded by user');
      setMsg(t('msgBackupExported'));
    });
  }
  async function doImport(file: File) {
    if (!key || profile === 'viewer') return;
    let backup: BackupFile;
    try { backup = JSON.parse(await file.text()) as BackupFile; }
    catch { setErr(t('errNotBackup')); return; }
    setPromptValue('');
    setPromptBox({ message: t('backupPassPrompt'), password: true,
      confirmLabel: t('importBackup'),
      run: async (backupPass) => { await act(async () => {
        const n = await importBackup(key, backup, backupPass);
        await log('BACKUP_IMPORTED', `${n} documents imported from encrypted backup`);
        setMsg(t('msgImported', { count: n.toLocaleString(lang) }));
      }); } });
  }
  function doDeleteAll() {
    setConfirmBox({ message: t('confirmDeleteAll'), confirmLabel: t('deleteAll'),
      run: async () => { await act(async () => { await deleteAllData(); lock(); setHasVault(false); setMsg(t('msgDeletedAll')); }); } });
  }

  if (!key) return (
    <main className="vf-lock" aria-busy={busy}>{confirmDialog}<div className="vf-lock-card">
      <div className="vf-pickers">{gemPicker}{themePicker}{languagePicker}</div>
      <div className="vf-lock-mark" aria-hidden="true">🔐</div><h1 className="vf-large-title">{t('appTitle')}</h1>
      <p className="vf-tagline">{t('tagline')}</p>
      <p className="vf-secondary">{t('intro')}</p>
      {err && <p className="vf-alert vf-alert-error" role="alert">{err}</p>}
      {msg && <p className="vf-alert vf-alert-ok" role="status">{msg}</p>}
      {hasVault === null ? <><p className="mt-6"><GlassLoader tile label={t('checking')} /></p><div className="vf-skeleton" aria-hidden="true"><i /><i /></div></> : <>
        <form onSubmit={e => { e.preventDefault(); if (!busy && pass) void doUnlock(!hasVault); }}>
        <label className="vf-field-label" htmlFor="vf-pass">{hasVault ? t('passPlaceholder') : t('createPassPlaceholder')}</label>
        <div className="vf-pass-wrap"><input id="vf-pass" type={showPass ? 'text' : 'password'} className={input} aria-label={hasVault ? t('passPlaceholder') : t('createPassPlaceholder')}
          placeholder={hasVault ? t('passPlaceholder') : t('createPassPlaceholder')}
          value={pass} onChange={e => setPass(e.target.value)} autoComplete={hasVault ? 'current-password' : 'new-password'} />
          <button type="button" className="vf-pass-toggle" aria-pressed={showPass} onClick={() => setShowPass(v => !v)}>{showPass ? t('hidePass') : t('showPass')}</button></div>
        {!hasVault && <><label className="vf-field-label" htmlFor="vf-pass2">{t('repeatPass')}</label>
        <input id="vf-pass2" type={showPass ? 'text' : 'password'} className={input} aria-label={t('repeatPass')} placeholder={t('repeatPass')}
          value={pass2} onChange={e => setPass2(e.target.value)} autoComplete="new-password" /></>}
        <button type="submit" className={`${btn} w-full mt-4`} disabled={busy || !pass}
          title={!pass ? t('hintEnterPass') : undefined} aria-describedby={!pass ? 'vf-pass-hint' : undefined}>
          {busy ? <><GlassLoader small label={t('working')} /> {t('working')}</> : hasVault ? t('unlock') : t('createVault')}</button>
        {!pass && !busy && <p id="vf-pass-hint" className="vf-hint">{t('hintEnterPass')}</p>}
        </form>
        <p className="text-xs text-amber-300 mt-4">{t('forgotWarn')}</p>
      </>}
      <div className="mt-4 text-left"><HelpSection t={t} className="" /></div>
    </div></main>);

  const allVisible = docs.filter(d => visibleTo(d, profile));
  const customCats = [...new Set(allVisible.map(d => d.category || 'Other'))]
    .filter(c => !CATEGORIES.some(k => k.name === c));
  const chips = ['All', ...CATEGORIES.map(c => c.name), ...customCats];
  const countFor = (c: string) => c === 'All' ? allVisible.length
    : allVisible.filter(d => (d.category || 'Other') === c).length;
  const visible = catFilter === 'All' ? allVisible
    : allVisible.filter(d => (d.category || 'Other') === catFilter);
  const board = deadlineBoard(allVisible); const alerts = board.filter(needsAlert);
  const fmtDate = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString(lang);
  const storage = storageMb === null ? t('storageUnavailable')
    : t('storageUsed', { mb: storageMb.toLocaleString(lang) });
  return (
    <main className="vf-shell" id="vault" aria-busy={busy}>{confirmDialog}
      {busy && <div className="vf-busy-pill"><GlassLoader small label={t('working')} /><span>{t('working')}</span></div>}
      <header className="vf-header">
        <h1 className="vf-title">🔐 {t('workspace')}</h1>
        <span className="vf-status-pill">● {t('onDeviceOnly')} · {storage}</span>
        {gemPicker}
        {themePicker}
        {languagePicker}
        <button className={ghost} onClick={lock}>{t('lock')}</button>
      </header>
      <div className="flex flex-wrap gap-2 mt-4">
        {(Object.keys(PROFILE_KEYS) as Profile[]).map(p => <button key={p} onClick={() => { setProfile(p); setHits([]); }}
          className={`vf-segment ${profile === p ? 'vf-segment-on' : ''}`} aria-pressed={profile === p}>{profile === p ? '✓ ' : ''}{t(PROFILE_KEYS[p])}</button>)}
      </div>
      <p className="text-xs text-slate-500 mt-2">{t('profilesNote')}</p>
      {err && <p className="vf-alert vf-alert-error" role="alert">{err}</p>}
      {msg && <p className="vf-alert vf-alert-ok" role="status">{msg}</p>}

      <div className="flex flex-wrap gap-2 mt-5">
        {chips.map(c => <button key={c} onClick={() => { setCatFilter(c); setHits([]); }}
          className={`vf-chip ${catFilter === c ? 'vf-chip-on' : ''}`} aria-pressed={catFilter === c}>
          {catFilter === c ? '✓ ' : ''}{CATEGORIES.find(k => k.name === c)?.emoji ?? '📁'} {c === 'All' ? t('all') : categoryLabel(t, c)} ({countFor(c).toLocaleString(lang)})</button>)}
      </div>
      <section className={card} id="deadlines"><h2 className="vf-section-title">{t('deadlineTitle')}</h2>
        <p className="text-xs text-slate-500 mt-1">{t('deadlineNote')}</p>
        {board.length === 0 ? <><p className="text-sm text-slate-400 mt-2">{t('noDeadlines')}</p>
          {profile !== 'viewer' && <p className="mt-2"><a className="vf-empty-action" href="#upload">→ {t('uploadTitle')}</a></p>}</> :
          board.map(info => <div key={info.doc.id} className="border-t border-slate-800 py-3">
            <div className="flex flex-wrap justify-between gap-2">
              <b>{t(DT_KEYS[info.type])} — {info.doc.title}{info.doc.familyMember ? ` · 👨‍👩‍👧 ${info.doc.familyMember}` : ''}</b>
              <span className="vf-badge">{t(ALERT_KEYS[info.level])} · {info.daysLeft < 0
                ? t('daysOverdue', { days: Math.abs(info.daysLeft).toLocaleString(lang) })
                : info.daysLeft === 0 ? t('expiresToday')
                : t('daysLeft', { days: info.daysLeft.toLocaleString(lang) })} · {fmtDate(info.doc.expiryDate!)}</span>
            </div>
            {<div className="mt-2">
              <p className="text-sm font-semibold">{t('renewalChecklist')} · {t('checklistProgress', { done: info.doneCount.toLocaleString(lang), total: info.checklist.length.toLocaleString(lang) })}</p>
              <div className="flex flex-wrap gap-2 mt-1">{info.checklist.map(item => {
                const done = info.doc.checklistDone?.includes(item);
                return <button key={item} disabled={busy || profile === 'viewer'} aria-pressed={!!done}
                  className={`vf-chip ${done ? 'vf-chip-on' : ''}`}
                  onClick={() => act(async () => { const next = done
                    ? (info.doc.checklistDone || []).filter(c => c !== item)
                    : [...(info.doc.checklistDone || []), item];
                    await saveDoc(key, { ...info.doc, checklistDone: next }); })}>
                  {done ? '✅' : '⬜'} {t(('chk_' + item) as MessageKey)}</button>; })}
              </div></div>}
          </div>)}
        {alerts.length > 0 && <p className="text-xs text-amber-300 mt-2">{alerts.length.toLocaleString(lang)} ⚠️</p>}
      </section>
      <section className={card} id="search"><h2 className="vf-section-title">{t('searchTitle')}
        {catFilter !== 'All' ? `, ${t('searchIn', { category: categoryLabel(t, catFilter) })}` : ''}</h2>
        <label className="vf-field-label" htmlFor="vf-search">{t('searchPlaceholder')}</label>
        <form className="flex gap-2 mt-1" onSubmit={e => { e.preventDefault(); if (!busy && q.trim()) void act(async () => {
            setSearched(q.trim()); setHits(searchDocs(docs, profile, q, 20, catFilter)); await log('SEARCH', 'Local search on this device'); }); }}>
          <input id="vf-search" className="vf-input vf-search-input" value={q} onChange={e => setQ(e.target.value)}
            aria-label={t('searchPlaceholder')} placeholder={t('searchPlaceholder')} onChangeCapture={e => { if (!(e.target as HTMLInputElement).value.trim()) { setHits([]); setSearched(''); } }} />
          <button type="submit" className={btn} disabled={busy || !q.trim()}
            title={!q.trim() ? t('hintTypeSearch') : undefined} aria-describedby={!q.trim() ? 'vf-search-hint' : undefined}>{t('search')}</button>
        </form>
        {!q.trim() && <p id="vf-search-hint" className="vf-hint">{t('hintTypeSearch')}</p>}
        {searched && <p className="text-sm text-slate-400 mt-2" role="status">{hits.length ? t('searchResults', { count: hits.length.toLocaleString(lang) }) : t('noSearchResults', { query: searched })}
          {!hits.length && <> <button type="button" className="vf-empty-action" onClick={() => { setQ(''); setHits([]); setSearched(''); }}>{t('clearSearch')}</button></>}</p>}
        {hits.map((h, i) => <div key={i} className="border-t border-slate-800 py-3"><b>{h.title}</b>{' '}
          <span className="text-emerald-300 text-sm">[{h.citation}]</span>
          <p className="text-slate-300 text-sm mt-1">{h.excerpt}</p></div>)}
      </section>

      {profile !== 'viewer' && <section className={card} id="upload"><h2 className="vf-section-title">{t('uploadTitle')}</h2>
        <label className="vf-field-label" htmlFor="vf-title">{t('titleOptional')}</label>
        <input id="vf-title" className={input} aria-label={t('titleOptional')} placeholder={t('titleOptional')} value={title} onChange={e => setTitle(e.target.value)} />
        <details className="vf-disclosure"><summary>{t('moreOptions')}</summary>
        <div className="vf-disclosure-body"><div>
        <div className="flex flex-wrap gap-3 mt-3 items-start">
          <span className="vf-field"><label className="vf-field-label" htmlFor="vf-cat">{t('category')}</label>
          <select id="vf-cat" aria-label={t('category')} className="vf-select" value={catChoice} onChange={e => setCatChoice(e.target.value)}>
            <option value="Auto-detect">{t('autoDetect')}</option>
            {CATEGORIES.map(c => <option key={c.name} value={c.name}>{c.emoji} {categoryLabel(t, c.name)}</option>)}
            <option value="__custom">{t('customCategory')}</option>
          </select></span>
          {catChoice === '__custom' && <span className="vf-field"><label className="vf-field-label" htmlFor="vf-custom-cat">{t('customCategoryName')}</label>
            <input id="vf-custom-cat" className="vf-select" aria-label={t('customCategoryName')} placeholder={t('customCategoryName')}
            value={customCat} onChange={e => setCustomCat(e.target.value)} /></span>}
          <span className="vf-field"><label className="vf-field-label" htmlFor="vf-expiry">{t('expiryOptional')}</label>
          <input id="vf-expiry" aria-label={t('expiryOptional')} type="date" className="vf-select" value={expiry} onChange={e => setExpiry(e.target.value)} /></span>
          <span className="vf-field"><label className="vf-field-label" htmlFor="vf-dt">{t('deadlineType')}</label>
          <select id="vf-dt" aria-label={t('deadlineType')} className="vf-select" value={deadlineType} onChange={e => setDeadlineType(e.target.value)}>
            <option value="auto">{t('autoDetect')}</option>
            {DEADLINE_TYPES.map(dt => <option key={dt} value={dt}>{t(DT_KEYS[dt])}</option>)}
          </select></span>
          <span className="vf-field"><label className="vf-field-label" htmlFor="vf-family">{t('familyMember')}</label>
          <input id="vf-family" className="vf-select" aria-label={t('familyMember')} placeholder={t('familyMemberPh')} value={familyMember} onChange={e => setFamilyMember(e.target.value)} /></span>
        </div>
        <p className="text-xs text-slate-500 mt-1">{t('autoDetectNote')}</p>
        </div></div></details>
        <BasketballUpload t={t} lang={lang} busy={busy} onFile={handleFile} />
        <label className="vf-field-label" htmlFor="vf-paste">{t('pasteText')}</label>
        <textarea id="vf-paste" className={input} rows={3} aria-label={t('pasteText')} placeholder={t('pasteText')} value={text} onChange={e => setText(e.target.value)} />
        <button className={`${btn} w-full mt-2`} disabled={busy || !text.trim()}
          title={!text.trim() ? t('hintPasteFirst') : undefined} aria-describedby={!text.trim() ? 'vf-paste-hint' : undefined}
          onClick={() => act(async () => { const bytes = new TextEncoder().encode(text);
            if (bytes.length > 10 * 1024 * 1024) throw new Error('i18n:errFileTooLarge');
            await addDocument((title || t('pastedNote')) + '.txt', 'text/plain', bytes.length, text, bytes); setText(''); })}>{t('saveText')}</button>
        {!text.trim() && <p id="vf-paste-hint" className="vf-hint">{t('hintPasteFirst')}</p>}
      </section>}

      <section className="vf-docs" id="documents"><h2 className="vf-section-title">
        {t('docsTitle', { count: visible.length.toLocaleString(lang), profile: t(PROFILE_KEYS[profile]) })}</h2>
        {visible.length === 0 && <><p className="text-sm text-slate-400 mt-2">{t('noDocsYet')}</p>
          {profile !== 'viewer' && <p className="mt-2"><a className="vf-empty-action" href="#upload">→ {t('uploadTitle')}</a></p>}</>}
        {visible.map(d => <article key={d.id} className="vf-doc">
          <div className="flex flex-wrap justify-between gap-2"><b>{d.title}</b>
            <span className="vf-badge">{CATEGORIES.find(k => k.name === (d.category || 'Other'))?.emoji ?? '📁'} {categoryLabel(t, d.category || 'Other')}
              {d.expiryDate ? ` · ${t('expires', { date: fmtDate(d.expiryDate) })}${expiryStatus(d.expiryDate) === 'expired' ? ' 🔴' : expiryStatus(d.expiryDate) === 'soon' ? ' 🟠' : ''}` : ''}
              {d.synthetic ? ` · ${t('syntheticDemo')}` : ''} · {t('owner', { owner: PROFILE_KEYS[d.owner] ? t(PROFILE_KEYS[d.owner]) : d.owner })}</span></div>
          <p className="text-slate-400 text-sm">{d.sourceName} · {formatBytes(d.fileSize)} · {t('encryptedChunks', { count: d.chunks.length.toLocaleString(lang) })}
            {d.sharedWith.length ? ` · ${t('sharedLocally', { names: d.sharedWith.join(', ') })}` : ''}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <button className={ghost} disabled={busy} onClick={() => void doDownload(d)}>
              {t('downloadOriginal', { size: formatBytes(d.fileSize) })}</button>
          </div>
          {profile !== 'viewer' && (d.owner === profile || profile === 'admin') &&
          <details className="vf-disclosure"><summary>{t('moreOptions')}</summary>
          <div className="vf-disclosure-body"><div>
          <div className="flex flex-wrap gap-3 mt-2 items-start">
            <span className="vf-field"><label className="vf-field-label" htmlFor={`vf-doc-cat-${d.id}`}>{t('category')}</label>
            <select id={`vf-doc-cat-${d.id}`} aria-label={t('category')} className="vf-select vf-select-sm" value={d.category || 'Other'} disabled={busy}
              onChange={e => { const v = e.target.value;
                const apply = (cat: string) => act(async () => {
                  await saveDoc(key, { ...d, category: cat }); await log('CATEGORY_CHANGED', `${d.title} → ${cat}`); });
                if (v === '__custom') { setPromptValue('');
                  setPromptBox({ message: t('customCatPrompt'), confirmLabel: t('saveText'),
                    run: async (name) => { await apply(name.trim() || d.category || 'Other'); } });
                } else void apply(v); }}>
              {[...CATEGORIES.map(c => c.name), ...customCats].map(c => <option key={c} value={c}>{categoryLabel(t, c)}</option>)}
              <option value="__custom">{t('custom')}</option>
            </select></span>
            <span className="vf-field"><label className="vf-field-label" htmlFor={`vf-doc-exp-${d.id}`}>{t('expiryOptional')}</label>
            <input id={`vf-doc-exp-${d.id}`} aria-label={t('expiryOptional')} type="date" className="vf-select vf-select-sm" value={d.expiryDate || ''} disabled={busy}
              onChange={e => { const v = e.target.value; void act(async () => {
                await saveDoc(key, { ...d, expiryDate: v || undefined,
                  deadlineType: v ? (d.deadlineType || detectDeadlineType(d.sourceName, d.chunks.join(' '))) : undefined }); }); }} /></span>
            <button className={`${ghost} mt-5`} disabled={busy} onClick={() => act(async () => {
              const shared = d.sharedWith.includes('viewer') ? d.sharedWith.filter(s => s !== 'viewer') : [...d.sharedWith, 'viewer' as Profile];
              await saveDoc(key, { ...d, sharedWith: shared });
              await log('DOCUMENT_SHARED_LOCAL', `${d.title} → viewer profile (this device only)`); })}>
              {d.sharedWith.includes('viewer') ? t('unshareViewer') : t('shareViewer')}</button>
          </div>
          <div className="vf-danger-zone">
            <button className="vf-btn vf-btn-danger" disabled={busy}
              onClick={() => setConfirmBox({ message: t('confirmDeleteDoc', { title: d.title }), confirmLabel: t('delete'), run: async () => { await act(async () => { await deleteDoc(d.id); await log('DOCUMENT_DELETED', d.title); }); } })}>{t('delete')}</button>
          </div>
          </div></div></details>}
        </article>)}
      </section>

      <HelpSection t={t} />

      <section className={card} id="privacy"><h2 className="vf-section-title">{t('privacyTitle')}</h2>
        <ul className="text-sm text-slate-300 mt-2 space-y-1 list-disc ps-5">
          <li>{t('privacy1')}</li><li>{t('privacy2')}</li><li>{t('privacy3')}</li>
          <li>{t('privacy4')}</li><li>{t('privacy5')}</li>
        </ul>
        {profile !== 'viewer' && <>
        <div className="flex flex-wrap gap-2 mt-4">
          <button className={ghost} disabled={busy} onClick={doExport}>{t('exportBackup')}</button>
          <button className={ghost} disabled={busy} onClick={() => importRef.current?.click()}>{t('importBackup')}</button>
          <input ref={importRef} aria-label={t('importBackup')} type="file" accept=".json,application/json" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ''; }} />
        </div>
        <div className="vf-danger-zone">
          <button className="vf-btn vf-btn-danger" disabled={busy} onClick={doDeleteAll}>{t('deleteAll')}</button>
        </div></>}
      </section>

      <section className={card}>
        <details className="vf-disclosure"><summary>{t('auditTitle')}</summary>
        <div className="vf-disclosure-body"><div>
        {audit.length === 0 && <p className="text-sm text-slate-400 mt-2">{t('noAuditYet')}</p>}
        {audit.slice(0, 30).map((a, i) => <p key={i} className="text-sm text-slate-300 border-t border-slate-800 py-2">
          {new Date(a.createdAt).toLocaleString(lang)} · {a.actor} · {a.action} · {a.detail}</p>)}
        </div></div></details>
      </section>
      <nav className="vf-bottom-nav" aria-label="VaultFind"
        style={{ '--vf-tab-index': Math.max(0, ['vault', 'search', ...(profile !== 'viewer' ? ['upload'] : []), 'privacy'].indexOf(activeTab)),
          '--vf-tab-count': profile !== 'viewer' ? 4 : 3 } as React.CSSProperties}>
        <span className="vf-tab-bubble" aria-hidden="true" />
        {([
          { id: 'vault', label: t('navVault'), icon: <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v3" /> },
          { id: 'search', label: t('navSearch'), icon: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></> },
          ...(profile !== 'viewer' ? [{ id: 'upload', label: t('navUpload'), icon: <><path d="M12 16V4m0 0L7 9m5-5 5 5" /><path d="M4 20h16" /></> }] : []),
          { id: 'privacy', label: t('navPrivacy'), icon: <><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z" /><path d="m9 12 2 2 4-4" /></> },
        ] as const).map(tab => (
          <a key={tab.id} href={`#${tab.id}`} onClick={() => setActiveTab(tab.id)}
            className={activeTab === tab.id ? 'vf-tab-on' : undefined}
            aria-current={activeTab === tab.id ? 'page' : undefined} aria-label={tab.label}>
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{tab.icon}</svg>
            <span>{tab.label}</span>
          </a>))}
      </nav>
      <p className="vf-footer">{t('footerNote')}</p>
    </main>);
}
