// Local-first core: crypto, chunking and search. No network APIs are used here.
// Documents are parsed, encrypted, stored and searched only on this device.
export type Profile = 'admin' | 'editor' | 'viewer';
export interface DocRecord {
  id: string; title: string; sourceName: string; contentType: string; fileSize: number;
  owner: Profile; sharedWith: Profile[]; createdAt: string; chunks: string[]; synthetic?: boolean;
  category?: string; expiryDate?: string; // YYYY-MM-DD, optional, on-device reminder
  deadlineType?: string; familyMember?: string; checklistDone?: string[]; // Expat Deadline Vault
  originalB64?: string; // original file bytes, base64 inside the AES-GCM encrypted record
}
export interface AuditRecord { actor: Profile; action: string; detail: string; createdAt: string }
export interface Hit { documentId: string; title: string; chunkIndex: number; score: number; citation: string; excerpt: string }
export interface EncryptedRecord { id: string; iv: string; ciphertext: string }

export const PBKDF2_ITERATIONS = 600_000; // OWASP recommendation for PBKDF2-HMAC-SHA256
const enc = new TextEncoder(); const dec = new TextDecoder();
export const toB64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; // chunked: per-byte concat is ~0.6s + GC churn at 5 MB
  for (let i = 0; i < bytes.length; i += 32768)
    s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
};
export const fromB64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const newSalt = () => toB64(crypto.getRandomValues(new Uint8Array(16)));
export const newId = () => crypto.randomUUID();

export async function deriveKey(passphrase: string, saltB64: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: fromB64(saltB64), iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
export async function encryptJSON(key: CryptoKey, id: string, value: unknown): Promise<EncryptedRecord> {
  const iv = crypto.getRandomValues(new Uint8Array(12)); // fresh 96-bit nonce per record
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(value)));
  return { id, iv: toB64(iv), ciphertext: toB64(ct) };
}
export async function decryptJSON<T>(key: CryptoKey, rec: EncryptedRecord): Promise<T> {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(rec.iv) }, key, fromB64(rec.ciphertext));
  return JSON.parse(dec.decode(pt)) as T;
}
export const VERIFIER_PLAINTEXT = 'secure-doc-intelligence-vault-v1';

export function chunkText(text: string, size = 900, overlap = 120): string[] {
  const clean = text.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
  if (!clean) return [];
  const chunks: string[] = []; let start = 0;
  while (start < clean.length) {
    let end = Math.min(clean.length, start + size);
    if (end < clean.length) { const br = clean.lastIndexOf('\n', end); if (br > start + size / 2) end = br; }
    chunks.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return chunks.filter(Boolean);
}
export function visibleTo(doc: DocRecord, profile: Profile): boolean {
  return profile === 'admin' || doc.owner === profile || doc.sharedWith.includes(profile);
}
export function searchDocs(docs: DocRecord[], profile: Profile, query: string, limit = 20, category = 'All'): Hit[] {
  // 1-char terms allowed only when numeric (room 7, gate 3); single
  // letters match almost everything and read as noise.
  const terms = query.toLowerCase().split(/[^\p{L}\p{N}]+/u)
    .filter(t => t.length > 1 || /^\p{N}$/u.test(t));
  if (!terms.length) return [];
  const hits: Hit[] = [];
  for (const doc of docs) {
    if (!visibleTo(doc, profile)) continue;
    if (category !== 'All' && (doc.category || 'Other') !== category) continue;
    // Title/filename/category are searchable too: users search the name
    // they gave a document, not only words inside it.
    const meta = `${doc.title} ${doc.sourceName} ${doc.category || ''}`.toLowerCase();
    const metaScore = terms.reduce((n, t) => n + (meta.includes(t) ? 2 : 0), 0);
    if (!doc.chunks.length && metaScore > 0)
      hits.push({ documentId: doc.id, title: doc.title, chunkIndex: 0, score: metaScore,
        citation: doc.sourceName, excerpt: doc.title });
    doc.chunks.forEach((chunk, i) => {
      const lower = chunk.toLowerCase(); let score = i === 0 ? metaScore : 0;
      for (const t of terms) score += lower.split(t).length - 1;
      if (score > 0) {
        // Anchor the excerpt on the earliest term actually present in
        // this chunk (terms[0] may be absent: OR search).
        const present = terms.map(t => lower.indexOf(t)).filter(x => x >= 0);
        const at = present.length ? Math.max(0, Math.min(...present) - 90) : 0;
        const end = Math.min(chunk.length, at + 320);
        hits.push({ documentId: doc.id, title: doc.title, chunkIndex: i, score,
          citation: `${doc.sourceName} · chunk ${i + 1}`,
          excerpt: (at > 0 ? '…' : '') + chunk.slice(at, end).replace(/\s+/g, ' ')
            + (end < chunk.length ? '…' : '') });
      }
    });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

// ---- Categories (all detection runs on-device; user confirms/edits) ----
export const CATEGORIES: { name: string; emoji: string }[] = [
  { name: 'Government', emoji: '🏛️' }, { name: 'Medical', emoji: '🏥' },
  { name: 'Personal', emoji: '👤' }, { name: 'Finance & Banking', emoji: '🏦' },
  { name: 'Education', emoji: '🎓' }, { name: 'Work & Employment', emoji: '💼' },
  { name: 'Property & Home', emoji: '🏠' }, { name: 'Travel', emoji: '✈️' },
  { name: 'Vehicle', emoji: '🚗' }, { name: 'Insurance', emoji: '🛡️' },
  { name: 'Legal', emoji: '⚖️' }, { name: 'Family', emoji: '👨‍👩‍👧' },
  { name: 'Other', emoji: '📁' },
];
const RULES: [string, string[]][] = [
  ['Medical', ['medical','hospital','prescription','diagnosis','blood test','lab report','clinic','doctor','vaccination','health record','discharge summary','mri','x-ray']],
  ['Government', ['emirates id','passport','visa','aadhaar','aadhar','pan card','voter','driving licence','driving license','license','licence','residence permit','uidai','government','birth certificate','national id','iqama']],
  ['Finance & Banking', ['bank statement','account statement','salary slip','payslip','itr','income tax','loan','credit card','invoice','receipt','hdfc','emirates nbd','investment','mutual fund']],
  ['Education', ['marksheet','mark sheet','degree','diploma','transcript','school','college','university','certificate course','admit card','exam']],
  ['Work & Employment', ['offer letter','employment','contract of employment','experience letter','relieving','noc','work permit','appraisal']],
  ['Property & Home', ['tenancy','ejari','lease','rent','property','title deed','mortgage','utility bill','dewa','electricity bill']],
  ['Travel', ['boarding pass','flight','itinerary','hotel booking','ticket','pnr','travel insurance']],
  ['Vehicle', ['vehicle','car registration','mulkiya','traffic fine','salik','rc book']],
  ['Insurance', ['insurance policy','policy number','premium','claim']],
  ['Legal', ['agreement','affidavit','court','legal notice','power of attorney','will']],
  ['Family', ['marriage certificate','family','spouse','child','school report']],
];
/** Suggest a category from filename + extracted text. Local keyword match only. */
export function suggestCategory(sourceName: string, text: string): string {
  const hay = (sourceName + ' ' + text.slice(0, 4000)).toLowerCase();
  let best = 'Other'; let bestScore = 0;
  for (const [cat, words] of RULES) {
    let score = 0;
    for (const w of words) {
      // Single words need word boundaries: 'will' in William, 'rent' in
      // parent/current and 'exam' in example must not categorise a doc.
      const hit = w.includes(' ') ? hay.includes(w)
        : new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(hay);
      if (hit) score += w.includes(' ') ? 3 : 1;
    }
    if (score > bestScore) { bestScore = score; best = cat; }
  }
  return best;
}
export function expiryStatus(expiryDate: string | undefined, today = new Date()): 'expired'|'soon'|'ok'|null {
  if (!expiryDate) return null;
  const days = Math.floor((new Date(expiryDate + 'T00:00:00').getTime() -
    new Date(today.toDateString()).getTime()) / 86400000);
  return days < 0 ? 'expired' : days <= 90 ? 'soon' : 'ok';
}

export const bytesToB64 = (bytes: Uint8Array): string => toB64(bytes);
export const b64ToBytes = (b64: string): Uint8Array => fromB64(b64);
export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
export const formatBytes = (n: number): string => {
  const v = Number.isFinite(n) && n > 0 ? n : 0; // imported records may lie
  return v < 1024 ? `${Math.round(v)} B` : v < 1048576 ? `${(v/1024).toFixed(1)} KB` : `${(v/1048576).toFixed(1)} MB`;
};
