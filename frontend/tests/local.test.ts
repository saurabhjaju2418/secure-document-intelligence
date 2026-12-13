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
