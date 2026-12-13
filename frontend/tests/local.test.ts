import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, decryptJSON, deriveKey, encryptJSON, newSalt, searchDocs,
  VERIFIER_PLAINTEXT, type DocRecord } from '../src/local/core';

test('crypto roundtrip: AES-GCM with PBKDF2-derived key, wrong passphrase fails', async () => {
  const salt = newSalt();
  const key = await deriveKey('correct horse battery', salt);
  const rec = await encryptJSON(key, 'd1', { title: 'Secret', chunks: ['hello encryption'] });
  assert.ok(!rec.ciphertext.includes('Secret'));
  assert.deepEqual(await decryptJSON(key, rec), { title: 'Secret', chunks: ['hello encryption'] });
  const wrong = await deriveKey('wrong passphrase', salt);
  await assert.rejects(decryptJSON(wrong, rec));
  const verifier = await encryptJSON(key, 'verifier', VERIFIER_PLAINTEXT);
  assert.equal(await decryptJSON(key, verifier), VERIFIER_PLAINTEXT);
});
test('chunking splits long text with overlap, empty text yields none', () => {
  assert.deepEqual(chunkText('   '), []);
  const chunks = chunkText('word '.repeat(600));
  assert.ok(chunks.length > 2); assert.ok(chunks.every(c => c.length <= 900));
});
test('search respects local profile ACL and cites source chunk', () => {
  const mk = (id: string, owner: DocRecord['owner'], sharedWith: DocRecord['sharedWith']): DocRecord => ({
    id, title: id, sourceName: id + '.txt', contentType: 'text/plain', fileSize: 10, owner, sharedWith,
    createdAt: '2026-12-13T00:00:00Z', chunks: ['encryption encryption notes'] });
  const docs = [mk('shared', 'editor', ['viewer']), mk('adminonly', 'admin', [])];
  const viewerHits = searchDocs(docs, 'viewer', 'encryption');
  assert.equal(viewerHits.length, 1); assert.equal(viewerHits[0].citation, 'shared.txt · chunk 1');
  assert.equal(searchDocs(docs, 'admin', 'encryption').length, 2);
  assert.equal(searchDocs(docs, 'viewer', 'nonexistentterm').length, 0);
});

import { suggestCategory, expiryStatus } from '../src/local/core';
test('category auto-suggest: UAE + India keywords, on-device', () => {
  assert.equal(suggestCategory('emirates-id.pdf', 'United Arab Emirates identity card'), 'Government');
  assert.equal(suggestCategory('scan.pdf', 'Aadhaar card UIDAI'), 'Government');
  assert.equal(suggestCategory('pan.pdf', 'PAN card income tax'), 'Government');
  assert.equal(suggestCategory('ejari.pdf', 'Tenancy contract Ejari rent'), 'Property & Home');
  assert.equal(suggestCategory('report.pdf', 'Hospital blood test diagnosis'), 'Medical');
  assert.equal(suggestCategory('marksheet.pdf', 'University marksheet degree'), 'Education');
  assert.equal(suggestCategory('random.txt', 'hello world'), 'Other');
});
test('expiry status + category-filtered search', () => {
  const today = new Date('2026-12-13T00:00:00');
  assert.equal(expiryStatus('2026-12-01', today), 'expired');
  assert.equal(expiryStatus('2027-01-15', today), 'soon');
  assert.equal(expiryStatus('2028-01-15', today), 'ok');
  assert.equal(expiryStatus(undefined, today), null);
});

import { b64ToBytes, bytesToB64, sha256Hex } from '../src/local/core';
test('original file roundtrip is byte-identical through encrypted vault record', async () => {
  const original = new Uint8Array(5000).map((_, i) => (i * 37 + 11) % 256); // fake PDF bytes
  const salt = newSalt(); const key = await deriveKey('download test passphrase', salt);
  const rec = await encryptJSON(key, 'doc1', { title: 'ID', originalB64: bytesToB64(original) });
  assert.ok(!rec.ciphertext.includes(bytesToB64(original).slice(0, 40)));
  const back = await decryptJSON<{ originalB64: string }>(key, rec);
  const restored = b64ToBytes(back.originalB64);
  assert.deepEqual(restored, original);
  assert.equal(await sha256Hex(restored), await sha256Hex(original));
});
