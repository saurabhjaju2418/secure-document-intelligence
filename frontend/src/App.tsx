import { useEffect, useRef, useState } from 'react';
import { b64ToBytes, bytesToB64, CATEGORIES, chunkText, expiryStatus, formatBytes, newId, searchDocs, suggestCategory, visibleTo,
  type AuditRecord, type DocRecord, type Hit, type Profile } from './local/core';
import { addAudit, createVault, deleteAllData, deleteDoc, exportBackup, getMeta, importBackup,
  loadAudit, loadDocs, saveDoc, storageEstimate, unlockVault, type BackupFile } from './local/store';
import { extractText } from './local/parse';
import { downloadOriginal } from './native';

const PROFILES: { id: Profile; label: string }[] = [
  { id: 'admin', label: 'Admin profile (sees all local docs + audit)' },
  { id: 'editor', label: 'Editor profile (add + share locally)' },
  { id: 'viewer', label: 'Viewer profile (read-only, shared docs)' },
];
const btn = 'bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-lg px-5 py-2 disabled:opacity-50';
const ghost = 'bg-slate-800 hover:bg-slate-700 rounded-lg px-4 py-2 text-sm';
const card = 'bg-slate-900 border border-slate-700 rounded-xl p-5 mt-6';
const input = 'w-full bg-slate-800 rounded-lg px-3 py-2 mt-3';

export default function App() {
  const [hasVault, setHasVault] = useState<boolean | null>(null);
  const [key, setKey] = useState<CryptoKey | null>(null);
  const [profile, setProfile] = useState<Profile>('editor');
  const [pass, setPass] = useState(''); const [pass2, setPass2] = useState('');
  const [docs, setDocs] = useState<DocRecord[]>([]); const [hits, setHits] = useState<Hit[]>([]);
  const [audit, setAudit] = useState<AuditRecord[]>([]); const [q, setQ] = useState('encryption');
  const [title, setTitle] = useState(''); const [text, setText] = useState('');
  const [err, setErr] = useState(''); const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  const [storage, setStorage] = useState(''); const [drag, setDrag] = useState(false);
  const [catFilter, setCatFilter] = useState('All');
  const [catChoice, setCatChoice] = useState('Auto-detect'); const [customCat, setCustomCat] = useState('');
  const [expiry, setExpiry] = useState('');
  const importRef = useRef<HTMLInputElement>(null);

  useEffect(() => { getMeta().then(m => setHasVault(!!m)).catch(e => setErr(String(e))); }, []);
  async function refresh(k: CryptoKey) {
    setDocs(await loadDocs(k)); setAudit(await loadAudit(k)); setStorage(await storageEstimate());
  }
  async function act(fn: () => Promise<void>) {
    setBusy(true); setErr('');
    try { await fn(); if (key) await refresh(key); }
    catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  async function log(action: string, detail: string) {
    if (key) await addAudit(key, { actor: profile, action, detail, createdAt: new Date().toISOString() });
  }
  async function doUnlock(create: boolean) {
    setBusy(true); setErr('');
    try {
      if (create) {
        if (pass.length < 8) throw new Error('Use a passphrase of at least 8 characters');
        if (pass !== pass2) throw new Error('Passphrases do not match');
      }
      const k = create ? await createVault(pass) : await unlockVault(pass);
      setKey(k); setPass(''); setPass2(''); setHasVault(true); await refresh(k);
      setMsg(create ? 'Vault created on this device. Synthetic demo documents seeded.' : 'Vault unlocked on this device.');
    } catch (e) { setErr(e instanceof Error ? e.message : String(e)); }
    finally { setBusy(false); }
  }
  function lock() { setKey(null); setDocs([]); setHits([]); setAudit([]); setMsg('Locked. Key and decrypted documents cleared from memory.'); }
  async function addDocument(sourceName: string, contentType: string, fileSize: number, fullText: string, original?: Uint8Array) {
    if (!key) return;
    const category = catChoice === 'Auto-detect' ? suggestCategory(sourceName, fullText)
      : catChoice === '__custom' ? (customCat.trim() || 'Other') : catChoice;
    const doc: DocRecord = { id: newId(), title: title.trim() || sourceName.replace(/\.[^.]+$/, ''),
      sourceName, contentType, fileSize, owner: profile, sharedWith: [],
      createdAt: new Date().toISOString(), chunks: chunkText(fullText), category,
      expiryDate: expiry || undefined, originalB64: original ? bytesToB64(original) : undefined };
    await saveDoc(key, doc); await log('DOCUMENT_CREATED', `${doc.title} (${doc.chunks.length} encrypted chunks, on-device)`);
    setTitle(''); setExpiry(''); setMsg(`Saved “${doc.title}” in ${category}, encrypted on this device only.`);
  }
  async function handleFile(file: File) {
    if (file.size > 5 * 1024 * 1024 && !window.confirm(
      `This file is ${formatBytes(file.size)}. The original will be stored encrypted on this device and counts toward device storage. Continue?`)) return;
    await act(async () => addDocument(file.name, file.type || 'application/octet-stream', file.size,
      await extractText(file), new Uint8Array(await file.arrayBuffer())));
  }
  async function doDownload(d: DocRecord) {
    await act(async () => {
      const bytes = d.originalB64 ? b64ToBytes(d.originalB64)
        : new TextEncoder().encode(d.chunks.join('\n\n')); // seeded/pasted docs: text export
      await downloadOriginal(d.sourceName, d.contentType, bytes);
      await log('DOCUMENT_DOWNLOADED', `${d.title} original exported by user (${formatBytes(bytes.length)})`);
      setMsg(`Downloaded original “${d.sourceName}” (${formatBytes(bytes.length)}).`);
    });
  }
  async function doExport() {
    await act(async () => {
      const backup = await exportBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url;
      a.download = 'secure-doc-intelligence-encrypted-backup.json'; a.click(); URL.revokeObjectURL(url);
      await log('BACKUP_EXPORTED', 'Encrypted backup downloaded by user');
      setMsg('Encrypted backup downloaded. It still needs your passphrase to open.');
    });
  }
  async function doImport(file: File) {
    const backupPass = window.prompt('Passphrase for this backup file:'); if (!backupPass || !key) return;
    await act(async () => {
      const backup = JSON.parse(await file.text()) as BackupFile;
      const n = await importBackup(key, backup, backupPass);
      await log('BACKUP_IMPORTED', `${n} documents imported from encrypted backup`);
      setMsg(`Imported ${n} documents into this device's vault.`);
    });
  }
  async function doDeleteAll() {
    if (!window.confirm('Delete ALL documents, audit log and the vault from this device? This cannot be undone.')) return;
    await act(async () => { await deleteAllData(); lock(); setHasVault(false); setMsg('All local data deleted from this device.'); });
  }

  if (!key) return (
    <main className="min-h-screen grid place-items-center p-6"><div className="max-w-md w-full bg-slate-900 border border-slate-700 rounded-2xl p-8">
      <h1 className="text-3xl font-bold">🔐 Secure Document Intelligence</h1>
      <p className="text-emerald-300 font-semibold mt-3">Your documents never leave this device.</p>
      <p className="text-slate-400 mt-2 text-sm">Files are parsed in your browser, encrypted with AES-256-GCM from your
        passphrase, and stored only in this browser's IndexedDB. No document server, no uploads, no analytics.
        Works offline after first load.</p>
      {err && <p className="bg-red-950 border border-red-800 rounded-lg p-3 mt-4 text-sm">{err}</p>}
      {msg && <p className="bg-emerald-950 border border-emerald-800 rounded-lg p-3 mt-4 text-sm">{msg}</p>}
      {hasVault === null ? <p className="text-slate-400 mt-6">Checking this device…</p> : <>
        <input type="password" className={input} placeholder={hasVault ? 'Vault passphrase' : 'Create a vault passphrase (8+ characters)'}
          value={pass} onChange={e => setPass(e.target.value)} autoComplete={hasVault ? 'current-password' : 'new-password'} />
        {!hasVault && <input type="password" className={input} placeholder="Repeat passphrase"
          value={pass2} onChange={e => setPass2(e.target.value)} autoComplete="new-password" />}
        <button className={`${btn} w-full mt-4`} disabled={busy || !pass} onClick={() => doUnlock(!hasVault)}>
          {busy ? 'Working…' : hasVault ? 'Unlock vault' : 'Create encrypted vault on this device'}</button>
        <p className="text-xs text-amber-300 mt-4">⚠️ If you forget the passphrase, your documents cannot be recovered —
          by design, nobody else has the key. Export an encrypted backup after unlocking.</p>
      </>}
    </div></main>);

  const allVisible = docs.filter(d => visibleTo(d, profile));
  const customCats = [...new Set(allVisible.map(d => d.category || 'Other'))]
    .filter(c => !CATEGORIES.some(k => k.name === c));
  const chips = ['All', ...CATEGORIES.map(c => c.name), ...customCats];
  const countFor = (c: string) => c === 'All' ? allVisible.length
    : allVisible.filter(d => (d.category || 'Other') === c).length;
  const visible = catFilter === 'All' ? allVisible
    : allVisible.filter(d => (d.category || 'Other') === catFilter);
  const reminders = allVisible.filter(d => expiryStatus(d.expiryDate) === 'expired' || expiryStatus(d.expiryDate) === 'soon')
    .sort((a, b) => (a.expiryDate || '').localeCompare(b.expiryDate || ''));
  return (
    <main className="max-w-5xl mx-auto p-6">
      <header className="flex flex-wrap gap-3 items-center justify-between">
        <h1 className="text-2xl font-bold">🔐 Document Workspace</h1>
        <span className="text-emerald-300 text-sm font-semibold">On-device only · {storage}</span>
        <button className={ghost} onClick={lock}>Lock vault</button>
      </header>
      <div className="flex flex-wrap gap-2 mt-4">
        {PROFILES.map(p => <button key={p.id} onClick={() => { setProfile(p.id); setHits([]); }}
          className={`rounded-lg px-4 py-2 text-sm ${profile === p.id ? 'bg-emerald-500 text-black font-semibold' : 'bg-slate-800'}`}>{p.label}</button>)}
      </div>
      <p className="text-xs text-slate-500 mt-2">Profiles are local to this device. “Sharing” grants another local profile
        access on this same device — there is no cross-device or multi-user sharing, because documents never leave the device.</p>
      {err && <p className="bg-red-950 border border-red-800 rounded-lg p-3 mt-4 text-sm">{err}</p>}
      {msg && <p className="bg-emerald-950 border border-emerald-800 rounded-lg p-3 mt-4 text-sm">{msg}</p>}

      <div className="flex flex-wrap gap-2 mt-5">
        {chips.map(c => <button key={c} onClick={() => { setCatFilter(c); setHits([]); }}
          className={`rounded-full px-3 py-1.5 text-sm ${catFilter === c ? 'bg-emerald-500 text-black font-semibold' : 'bg-slate-800'}`}>
          {CATEGORIES.find(k => k.name === c)?.emoji ?? '📁'} {c} ({countFor(c)})</button>)}
      </div>
      {reminders.length > 0 && <section className="bg-amber-950 border border-amber-800 rounded-xl p-4 mt-4">
        <h2 className="font-bold">⏰ Expiry reminders (on this device)</h2>
        {reminders.map(d => <p key={d.id} className="text-sm mt-1">
          {expiryStatus(d.expiryDate) === 'expired' ? '🔴 Expired' : '🟠 Expiring soon'}: <b>{d.title}</b>
          {' '}({d.category || 'Other'}) — {d.expiryDate}</p>)}
      </section>}
      <section className={card}><h2 className="font-bold text-lg">Search with citations (local{catFilter !== 'All' ? `, in ${catFilter}` : ''})</h2>
        <div className="flex gap-2 mt-3">
          <input className="flex-1 bg-slate-800 rounded-lg px-3 py-2" value={q} onChange={e => setQ(e.target.value)}
            placeholder="Search documents visible to this profile" />
          <button className={btn} disabled={busy} onClick={() => act(async () => {
            setHits(searchDocs(docs, profile, q, 20, catFilter)); await log('SEARCH', `Local search: ${q}`); })}>Search</button>
        </div>
        {hits.map((h, i) => <div key={i} className="border-t border-slate-800 py-3"><b>{h.title}</b>{' '}
          <span className="text-emerald-300 text-sm">[{h.citation}]</span>
          <p className="text-slate-300 text-sm mt-1">{h.excerpt}</p></div>)}
      </section>

      {profile !== 'viewer' && <section className={card}><h2 className="font-bold text-lg">Upload to vault (on this device only)</h2>
        <input className={input} placeholder="Title (optional for upload)" value={title} onChange={e => setTitle(e.target.value)} />
        <div className="flex flex-wrap gap-2 mt-3 items-center">
          <label className="text-sm text-slate-400">Category</label>
          <select className="bg-slate-800 rounded-lg px-3 py-2" value={catChoice} onChange={e => setCatChoice(e.target.value)}>
            <option>Auto-detect</option>
            {CATEGORIES.map(c => <option key={c.name} value={c.name}>{c.emoji} {c.name}</option>)}
            <option value="__custom">➕ Custom category…</option>
          </select>
          {catChoice === '__custom' && <input className="bg-slate-800 rounded-lg px-3 py-2" placeholder="Custom category name"
            value={customCat} onChange={e => setCustomCat(e.target.value)} />}
          <label className="text-sm text-slate-400">Expiry date (optional)</label>
          <input type="date" className="bg-slate-800 rounded-lg px-3 py-2" value={expiry} onChange={e => setExpiry(e.target.value)} />
        </div>
        <p className="text-xs text-slate-500 mt-1">Auto-detect reads filename/text keywords on this device only
          (e.g. Emirates ID, passport, Aadhaar, PAN, Ejari, marksheet) — you can change the category anytime.</p>
        <div onDragOver={e => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
          onDrop={e => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) void handleFile(f); }}
          className={`mt-3 border-2 border-dashed rounded-xl p-6 text-center text-sm ${drag ? 'border-emerald-400 text-emerald-300' : 'border-slate-700 text-slate-400'}`}>
          Drag &amp; drop PDF / DOCX / TXT / MD here (max 10 MB) — original stored encrypted on this device, parsed locally, never uploaded. Download the original anytime.
          <input type="file" accept=".pdf,.docx,.txt,.md" className="mt-3 block mx-auto" disabled={busy}
            onChange={e => { const f = e.target.files?.[0]; if (f) void handleFile(f); e.target.value = ''; }} />
        </div>
        <textarea className={input} rows={3} placeholder="…or paste text" value={text} onChange={e => setText(e.target.value)} />
        <button className={`${btn} mt-2`} disabled={busy || !text.trim()}
          onClick={() => act(async () => { await addDocument((title || 'Pasted note') + '.txt', 'text/plain', text.length, text, new TextEncoder().encode(text)); setText(''); })}>Save text</button>
      </section>}

      <section className="mt-6"><h2 className="font-bold text-lg">Documents on this device ({visible.length} visible to {profile})</h2>
        {visible.map(d => <div key={d.id} className="bg-slate-900 border border-slate-700 rounded-xl p-4 mt-3">
          <div className="flex flex-wrap justify-between gap-2"><b>{d.title}</b>
            <span className="text-xs bg-slate-800 rounded px-2 py-1">{CATEGORIES.find(k => k.name === (d.category || 'Other'))?.emoji ?? '📁'} {d.category || 'Other'}
              {d.expiryDate ? ` · expires ${d.expiryDate}${expiryStatus(d.expiryDate) === 'expired' ? ' 🔴' : expiryStatus(d.expiryDate) === 'soon' ? ' 🟠' : ''}` : ''}
              {d.synthetic ? ' · synthetic demo' : ''} · owner {d.owner}</span></div>
          <p className="text-slate-400 text-sm">{d.sourceName} · {formatBytes(d.fileSize)} · {d.chunks.length} encrypted chunks
            {d.sharedWith.length ? ` · shared locally: ${d.sharedWith.join(', ')}` : ''}</p>
          <div className="flex flex-wrap gap-2 mt-2">
            <button className={ghost} disabled={busy} onClick={() => void doDownload(d)}>
              ⬇️ Download original ({formatBytes(d.fileSize)})</button>
          </div>
          {profile !== 'viewer' && (d.owner === profile || profile === 'admin') && <div className="flex flex-wrap gap-2 mt-2 items-center">
            <select className="bg-slate-800 rounded-lg px-2 py-2 text-sm" value={d.category || 'Other'} disabled={busy}
              onChange={e => { const v = e.target.value; void act(async () => {
                const cat = v === '__custom' ? (window.prompt('Custom category name:') || d.category || 'Other') : v;
                await saveDoc(key, { ...d, category: cat }); await log('CATEGORY_CHANGED', `${d.title} → ${cat}`); }); }}>
              {[...CATEGORIES.map(c => c.name), ...customCats].map(c => <option key={c} value={c}>{c}</option>)}
              <option value="__custom">➕ Custom…</option>
            </select>
            <input type="date" className="bg-slate-800 rounded-lg px-2 py-2 text-sm" value={d.expiryDate || ''} disabled={busy}
              onChange={e => { const v = e.target.value; void act(async () => {
                await saveDoc(key, { ...d, expiryDate: v || undefined }); }); }} />
            <button className={ghost} disabled={busy} onClick={() => act(async () => {
              const shared = d.sharedWith.includes('viewer') ? d.sharedWith.filter(s => s !== 'viewer') : [...d.sharedWith, 'viewer' as Profile];
              await saveDoc(key, { ...d, sharedWith: shared });
              await log('DOCUMENT_SHARED_LOCAL', `${d.title} → viewer profile (this device only)`); })}>
              {d.sharedWith.includes('viewer') ? 'Unshare from viewer profile' : 'Share to viewer profile (this device)'}</button>
            <button className="bg-red-900 hover:bg-red-800 rounded-lg px-4 py-2 text-sm" disabled={busy}
              onClick={() => act(async () => { await deleteDoc(d.id); await log('DOCUMENT_DELETED', d.title); })}>Delete</button>
          </div>}
        </div>)}
      </section>

      <section className={card}><h2 className="font-bold text-lg">Privacy — what is stored where</h2>
        <ul className="text-sm text-slate-300 mt-2 space-y-1 list-disc pl-5">
          <li><b>Documents, filenames, extracted text:</b> AES-256-GCM ciphertext in this browser's IndexedDB only.</li>
          <li><b>Key:</b> derived from your passphrase (PBKDF2-HMAC-SHA256, 600k iterations); in memory only while unlocked, never stored or sent.</li>
          <li><b>Network:</b> the static app files load once (then offline PWA). No document content, filename or text is ever sent anywhere; no analytics.</li>
          <li><b>Sharing:</b> local profiles on this device only. No sync, no cross-device access — by design.</li>
          <li><b>Forgotten passphrase = data unrecoverable.</b> Keep an encrypted backup.</li>
        </ul>
        <div className="flex flex-wrap gap-2 mt-4">
          <button className={ghost} disabled={busy} onClick={doExport}>Export encrypted backup</button>
          <button className={ghost} disabled={busy} onClick={() => importRef.current?.click()}>Import encrypted backup</button>
          <input ref={importRef} type="file" accept=".json,application/json" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) void doImport(f); e.target.value = ''; }} />
          <button className="bg-red-900 hover:bg-red-800 rounded-lg px-4 py-2 text-sm" disabled={busy} onClick={doDeleteAll}>Delete all my data</button>
        </div>
      </section>

      <section className={card}><h2 className="font-bold">Audit log (this device only)</h2>
        {audit.slice(0, 30).map((a, i) => <p key={i} className="text-sm text-slate-300 border-t border-slate-800 py-2">
          {new Date(a.createdAt).toLocaleString()} · {a.actor} · {a.action} · {a.detail}</p>)}
      </section>
      <p className="text-xs text-slate-500 mt-6">Local-first Phase 1: keyword search with citations. Semantic search (Phase 2)
        will also run on-device with a local embeddings model — documents still never leave the device.</p>
    </main>);
}
