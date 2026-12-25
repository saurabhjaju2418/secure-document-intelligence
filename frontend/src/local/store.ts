// IndexedDB storage on THIS device only. Only AES-GCM ciphertext is stored:
// titles, filenames, text and audit details exist in plaintext only in memory
// while the vault is unlocked. Nothing here touches the network.
import { decryptJSON, deriveKey, encryptJSON, newId, newSalt, VERIFIER_PLAINTEXT,
  type AuditRecord, type DocRecord, type EncryptedRecord, type Profile } from './core';

const DB_NAME = 'secure-doc-intelligence'; const DB_VERSION = 1;
export interface VaultMeta { id: 'vault'; salt: string; verifier: EncryptedRecord; createdAt: string }
export interface BackupFile { format: 'secure-doc-intelligence-backup'; version: 1; exportedAt: string;
  meta: VaultMeta; documents: EncryptedRecord[]; audit: EncryptedRecord[] }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => { const db = req.result;
      db.createObjectStore('meta', { keyPath: 'id' });
      db.createObjectStore('documents', { keyPath: 'id' });
      db.createObjectStore('audit', { keyPath: 'id' }); };
    req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
  });
}
async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    // Resolve on transaction COMMIT, not request success: a quota abort
    // after request success must not report a save that never persisted.
    const transaction = db.transaction(store, mode);
    const req = fn(transaction.objectStore(store));
    let result: T;
    req.onsuccess = () => { result = req.result; };
    req.onerror = () => reject(req.error);
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('i18n:storageUnavailable'));
  });
}
const getAll = <T>(store: string) => tx<T[]>(store, 'readonly', s => s.getAll() as IDBRequest<T[]>);
const put = (store: string, v: unknown) => tx(store, 'readwrite', s => s.put(v));
const del = (store: string, id: string) => tx(store, 'readwrite', s => s.delete(id));
const clearStore = (store: string) => tx(store, 'readwrite', s => s.clear());

export const getMeta = async (): Promise<VaultMeta | undefined> =>
  tx<VaultMeta | undefined>('meta', 'readonly', s => s.get('vault') as IDBRequest<VaultMeta | undefined>);

export async function createVault(passphrase: string): Promise<CryptoKey> {
  // NEVER overwrite an existing vault: if the lock screen timed out and
  // showed "create" over a real vault, overwriting meta would orphan
  // every document (old salt gone = undecryptable forever).
  if (await getMeta()) throw new Error('i18n:errVaultExists');
  const salt = newSalt(); const key = await deriveKey(passphrase, salt);
  const meta: VaultMeta = { id: 'vault', salt, createdAt: new Date().toISOString(),
    verifier: await encryptJSON(key, 'verifier', VERIFIER_PLAINTEXT) };
  await put('meta', meta);
  for (const doc of seedDocs()) await saveDoc(key, doc);
  await addAudit(key, { actor: 'admin', action: 'VAULT_CREATED',
    detail: 'Local vault created on this device; synthetic demo documents seeded', createdAt: new Date().toISOString() });
  return key;
}
export async function unlockVault(passphrase: string): Promise<CryptoKey> {
  const meta = await getMeta(); if (!meta) throw new Error('i18n:errNoVault');
  const key = await deriveKey(passphrase, meta.salt);
  const check = await decryptJSON<string>(key, meta.verifier).catch(() => '');
  if (check !== VERIFIER_PLAINTEXT) throw new Error('i18n:errWrongPass');
  return key;
}
export async function loadDocs(key: CryptoKey): Promise<DocRecord[]> {
  const recs = await getAll<EncryptedRecord>('documents');
  // One corrupt record must not lock the user out of every other doc.
  const settled = await Promise.allSettled(recs.map(r => decryptJSON<DocRecord>(key, r)));
  const docs = settled.flatMap(s => s.status === 'fulfilled' && s.value?.id ? [s.value] : []);
  return docs.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
export const saveDoc = async (key: CryptoKey, doc: DocRecord) =>
  put('documents', await encryptJSON(key, doc.id, doc));
export const deleteDoc = (id: string) => del('documents', id);
export async function loadAudit(key: CryptoKey): Promise<AuditRecord[]> {
  const recs = await getAll<EncryptedRecord>('audit');
  const settled = await Promise.allSettled(recs.map(r => decryptJSON<AuditRecord>(key, r)));
  const rows = settled.flatMap(s => s.status === 'fulfilled' && s.value?.createdAt ? [s.value] : []);
  return rows.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
export const addAudit = async (key: CryptoKey, row: AuditRecord) =>
  put('audit', await encryptJSON(key, newId(), row));

export async function exportBackup(): Promise<BackupFile> {
  const meta = await getMeta(); if (!meta) throw new Error('i18n:errNoVaultExport');
  return { format: 'secure-doc-intelligence-backup', version: 1, exportedAt: new Date().toISOString(),
    meta, documents: await getAll<EncryptedRecord>('documents'), audit: await getAll<EncryptedRecord>('audit') };
}
/** Import an encrypted backup: verify its passphrase, then re-encrypt under the current vault key. */
const isRecord = (r: unknown): r is EncryptedRecord => !!r && typeof r === 'object'
  && typeof (r as EncryptedRecord).id === 'string'
  && typeof (r as EncryptedRecord).iv === 'string'
  && typeof (r as EncryptedRecord).ciphertext === 'string';
export async function importBackup(currentKey: CryptoKey, backup: BackupFile, backupPassphrase: string): Promise<number> {
  // Validate shape first: malformed JSON must say "not a backup" in the
  // user's language, not leak a raw TypeError.
  if (!backup || backup.format !== 'secure-doc-intelligence-backup' || backup.version !== 1
    || !backup.meta || typeof backup.meta.salt !== 'string' || !isRecord(backup.meta.verifier)
    || !Array.isArray(backup.documents) || !backup.documents.every(isRecord)
    || !Array.isArray(backup.audit) || !backup.audit.every(isRecord))
    throw new Error('i18n:errNotBackup');
  const backupKey = await deriveKey(backupPassphrase, backup.meta.salt);
  const check = await decryptJSON<string>(backupKey, backup.meta.verifier).catch(() => '');
  if (check !== VERIFIER_PLAINTEXT) throw new Error('i18n:errWrongBackupPass');
  // Decrypt EVERYTHING before writing anything: a backup that fails
  // halfway must not leave a silent partial import behind.
  let docs: DocRecord[]; let audit: { id: string; row: AuditRecord }[];
  try {
    docs = await Promise.all(backup.documents.map(r => decryptJSON<DocRecord>(backupKey, r)));
    audit = await Promise.all(backup.audit.map(async r =>
      ({ id: r.id, row: await decryptJSON<AuditRecord>(backupKey, r) })));
  } catch { throw new Error('i18n:errNotBackup'); }
  if (!docs.every(d => d && typeof d.id === 'string' && Array.isArray(d.chunks)))
    throw new Error('i18n:errNotBackup');
  for (const doc of docs) await saveDoc(currentKey, doc);
  for (const a of audit) await put('audit', await encryptJSON(currentKey, a.id, a.row));
  return docs.length;
}
export async function deleteAllData(): Promise<void> {
  await clearStore('documents'); await clearStore('audit'); await clearStore('meta');
}
export async function storageEstimateMb(): Promise<number | null> {
  try { const e = await navigator.storage.estimate();
    return Math.round(((e.usage ?? 0) / 1048576) * 10) / 10;
  } catch { return null; }
}
function seedDocs(): DocRecord[] {
  const now = new Date().toISOString();
  const mk = (title: string, owner: Profile, sharedWith: Profile[], text: string, category = 'Personal', expiryDate?: string): DocRecord => ({
    id: newId(), title, sourceName: title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.txt',
    contentType: 'text/plain', fileSize: text.length, owner, sharedWith, createdAt: now,
    chunks: [text], synthetic: true, category, expiryDate });
  return [
    mk('Synthetic Demo — Privacy Model', 'editor', ['viewer'],
      'SYNTHETIC DEMO DOCUMENT. Your documents never leave this device. Files are parsed in the browser, encrypted with AES-256-GCM using a key derived from your passphrase (PBKDF2-HMAC-SHA256, 600000 iterations), and stored only in IndexedDB on this device. Search and citations run locally. There is no document server, no analytics, and no network call carrying document content, filenames, or extracted text.', 'Personal'),
    mk('Synthetic Demo — Encryption Notes', 'editor', ['viewer'],
      'SYNTHETIC DEMO DOCUMENT. Encryption at rest: every document and audit record is AES-256-GCM ciphertext with a fresh 96-bit nonce. The key exists only in memory while unlocked. If the passphrase is forgotten, the data is unrecoverable by design — export an encrypted backup and keep it somewhere safe.', 'Finance & Banking'),
    mk('Synthetic Demo — Admin Only', 'admin', [],
      'SYNTHETIC DEMO DOCUMENT. This admin-only sample proves local profile isolation: the viewer and editor profiles on this device cannot see or search it. Sharing here means local profiles on one device only; true multi-user sharing would require a server, which this app intentionally does not use.', 'Government', new Date(Date.now()+45*86400000).toISOString().slice(0,10)),
  ];
}
