// Local-first core: crypto, chunking and search. No network APIs are used here.
// Documents are parsed, encrypted, stored and searched only on this device.
export type Profile = 'admin' | 'editor' | 'viewer';
export interface DocRecord {
  id: string; title: string; sourceName: string; contentType: string; fileSize: number;
  owner: Profile; sharedWith: Profile[]; createdAt: string; chunks: string[]; synthetic?: boolean;
}
export interface AuditRecord { actor: Profile; action: string; detail: string; createdAt: string }
export interface Hit { documentId: string; title: string; chunkIndex: number; score: number; citation: string; excerpt: string }
export interface EncryptedRecord { id: string; iv: string; ciphertext: string }

export const PBKDF2_ITERATIONS = 600_000; // OWASP recommendation for PBKDF2-HMAC-SHA256
const enc = new TextEncoder(); const dec = new TextDecoder();
export const toB64 = (buf: ArrayBuffer | Uint8Array) => {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = ''; bytes.forEach(b => { s += String.fromCharCode(b); }); return btoa(s);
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
export function searchDocs(docs: DocRecord[], profile: Profile, query: string, limit = 20): Hit[] {
  const terms = query.toLowerCase().split(/[^a-z0-9]+/).filter(t => t.length > 1);
  if (!terms.length) return [];
  const hits: Hit[] = [];
  for (const doc of docs) {
    if (!visibleTo(doc, profile)) continue;
    doc.chunks.forEach((chunk, i) => {
      const lower = chunk.toLowerCase(); let score = 0;
      for (const t of terms) score += lower.split(t).length - 1;
      if (score > 0) {
        const at = Math.max(0, lower.indexOf(terms[0]) - 90);
        hits.push({ documentId: doc.id, title: doc.title, chunkIndex: i, score,
          citation: `${doc.sourceName} · chunk ${i + 1}`,
          excerpt: (at > 0 ? '…' : '') + chunk.slice(at, at + 320).replace(/\s+/g, ' ') + '…' });
      }
    });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
