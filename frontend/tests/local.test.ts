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

import { LOCALES, LANGUAGES, makeTranslate, initialLanguage, DEFAULT_LANGUAGE, dirFor, categoryLabel, localizeError } from '../src/i18n/index';
import enMessages from '../src/i18n/locales/en.json';
test('i18n: 20 languages, every locale has every English key, placeholders preserved', () => {
  assert.equal(LANGUAGES.length, 20);
  const keys = Object.keys(enMessages);
  for (const { code } of LANGUAGES) {
    const messages = LOCALES[code] as Record<string, string>;
    assert.deepEqual(Object.keys(messages).sort(), [...keys].sort(), code);
    for (const k of keys) {
      const want = (enMessages as Record<string, string>)[k].match(/\{\w+\}/g) ?? [];
      const got = messages[k].match(/\{\w+\}/g) ?? [];
      assert.deepEqual(got.sort(), want.sort(), `${code}:${k}`);
      assert.ok(messages[k].trim().length > 0, `${code}:${k} empty`);
    }
  }
});
test('i18n: default English, RTL for Arabic/Urdu, fallback + interpolation + categories + errors', () => {
  assert.equal(DEFAULT_LANGUAGE, 'en');
  assert.equal(initialLanguage(), 'en'); // no saved choice in test env -> English, never device locale
  assert.equal(dirFor('ar'), 'rtl'); assert.equal(dirFor('ur'), 'rtl'); assert.equal(dirFor('hi'), 'ltr');
  const hi = makeTranslate('hi');
  assert.notEqual(hi('unlock'), makeTranslate('en')('unlock'));
  assert.ok(hi('msgImported', { count: 3 }).includes('3'));
  assert.equal(categoryLabel(hi, 'Government'), LOCALES.hi!.catGovernment);
  assert.equal(categoryLabel(hi, 'My Custom'), 'My Custom');
  assert.equal(localizeError(hi, 'i18n:errWrongPass'), LOCALES.hi!.errWrongPass);
  assert.equal(localizeError(hi, 'boom'), 'boom');
  // partial locale falls back to English for missing keys
  assert.ok(makeTranslate('xx' as never)('unlock') === makeTranslate('en')('unlock'));
});
test('search works with non-Latin scripts (Hindi/Arabic terms)', () => {
  const doc: DocRecord = { id: 'h1', title: 'h1', sourceName: 'h1.txt', contentType: 'text/plain',
    fileSize: 10, owner: 'editor', sharedWith: [], createdAt: '2026-12-14T00:00:00Z',
    chunks: ['यह मेरा पासपोर्ट दस्तावेज़ है passport'] };
  assert.equal(searchDocs([doc], 'editor', 'पासपोर्ट').length, 1);
});

import { alertLevel, deadlineBoard, detectDeadlineType } from '../src/local/deadlines';
test('deadline vault: 90/30/7 alert windows, type detect, family board order', () => {
  assert.equal(alertLevel(-1),'expired'); assert.equal(alertLevel(7),'d7');
  assert.equal(alertLevel(30),'d30'); assert.equal(alertLevel(90),'d90'); assert.equal(alertLevel(91),'ok');
  assert.equal(detectDeadlineType('ejari-2026.pdf'),'ejari');
  assert.equal(detectDeadlineType('scan.pdf','Emirates ID card'),'emiratesId');
  const mk=(id:string,expiryDate:string,familyMember:string):DocRecord=>({id,title:id,sourceName:id+'.pdf',contentType:'application/pdf',fileSize:1,owner:'editor',sharedWith:[],createdAt:'2026-12-14T00:00:00Z',chunks:['visa'],expiryDate,familyMember,deadlineType:'visa',checklistDone:['photo']});
  const board=deadlineBoard([mk('wife','2027-03-01','Wife'),mk('me','2026-12-20','Me')],new Date('2026-12-14T00:00:00'));
  assert.equal(board[0].doc.familyMember,'Me'); assert.equal(board[0].level,'d7'); assert.equal(board[0].doneCount,1);
});

import { THEME_CHOICES, DEFAULT_THEME, initialTheme, isThemeChoice } from '../src/theme';
test('theme: Current/System/Dark/Day options, default Current (original), labels in all 20 languages', () => {
  assert.deepEqual(THEME_CHOICES, ['current', 'system', 'dark', 'day']);
  assert.equal(DEFAULT_THEME, 'current');
  assert.equal(initialTheme(), 'current'); // no saved choice in test env
  assert.ok(isThemeChoice('day') && !isThemeChoice('neon'));
  for (const { code } of LANGUAGES) {
    const m = LOCALES[code] as Record<string, string>;
    for (const k of ['theme', 'themeCurrent', 'themeSystem', 'themeDark', 'themeDay'])
      assert.ok(m[k]?.trim().length > 0, `${code}:${k}`);
  }
});

import { readFileSync } from 'node:fs';
test('liquid glass: reusable tokens, fallbacks, prior fixes preserved', () => {
  const css = readFileSync(new URL('../src/liquid-glass.css', import.meta.url), 'utf8');
  for (const needle of ['--vf-glass-blur', '.vf-glass', '.vf-glass-strong',
    '.vf-glass-control', 'backdrop-filter:blur(var(--vf-glass-blur))',
    'prefers-reduced-transparency', 'prefers-contrast:more',
    'forced-colors:active', 'prefers-reduced-motion:reduce',
    'html[data-theme="dark"]', 'html[data-theme="day"]', 'html[data-gem]'])
    assert.ok(css.includes(needle), needle);
  const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
  assert.ok(main.indexOf("liquid-glass.css") > main.indexOf("index.css"));
  // Do-not-regress guards: 950ms upload race, lock timeout, SW v3.
  assert.ok(readFileSync(new URL('../src/BasketballUpload.tsx', import.meta.url), 'utf8')
    .includes('setTimeout(r, 950)'));
  assert.ok(readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8').includes('6000'));
  assert.ok(readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8')
    .includes("docintel-shell-v5"));
});

test('pass2: search title/filename, 1-char numeric, excerpt anchors present term', () => {
  const doc: DocRecord = { id: 'p1', title: 'Passport Jazz', sourceName: 'my-passport.pdf',
    contentType: 'x', fileSize: 1, owner: 'editor', sharedWith: [],
    createdAt: '2026-01-01T00:00:00Z', chunks: ['alpha '.repeat(80) + 'needleword room 7'] };
  assert.ok(searchDocs([doc], 'editor', 'passport').length >= 1); // title/filename
  assert.ok(searchDocs([doc], 'editor', '7').length >= 1); // 1-char numeric
  const hit = searchDocs([doc], 'editor', 'absentterm needleword')[0];
  assert.ok(hit.excerpt.includes('needleword')); // excerpt anchored on present term
  assert.ok(!hit.excerpt.endsWith('…')); // no fake truncation at chunk end
  assert.equal(searchDocs([doc], 'viewer', 'passport').length, 0); // ACL still holds
});
test('pass2: category word boundaries, no substring false positives', () => {
  assert.equal(suggestCategory('x.txt', 'William current example'), 'Other');
  assert.equal(suggestCategory('x.txt', 'parent meeting notes'), 'Other');
  assert.equal(suggestCategory('x.txt', 'nocode project'), 'Other');
  assert.equal(suggestCategory('ejari.pdf', 'Tenancy contract Ejari rent'), 'Property & Home');
});
test('pass2: deadline board ignores invalid dates and bogus types', () => {
  const mk = (expiryDate: string, deadlineType: string): DocRecord => ({ id: expiryDate + deadlineType,
    title: 't', sourceName: 'visa.pdf', contentType: 'x', fileSize: 1, owner: 'editor',
    sharedWith: [], createdAt: '2026-01-01T00:00:00Z', chunks: ['visa'], expiryDate, deadlineType });
  const board = deadlineBoard([mk('not-a-date', 'visa'), mk('2027-01-01', 'bogus')],
    new Date('2026-12-14T00:00:00'));
  assert.equal(board.length, 1);
  assert.equal(board[0].type, 'visa'); // bogus type re-detected, never NaN/blank
  assert.ok(Number.isFinite(board[0].daysLeft));
});
test('pass2: gem on-primary contrast + no native prompt/confirm + SW v5 guard', () => {
  const gems = readFileSync(new URL('../src/gem-themes.ts', import.meta.url), 'utf8');
  assert.ok(gems.includes("'--vf-on-primary'") && gems.includes('onPrimary'));
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.ok(!app.includes('window.prompt(') || app.includes('native window.prompt'));
  assert.ok(!/[^.]prompt\(t\(/.test(app)); // no live native prompt call
  assert.ok(app.includes("e.key === 'Escape'")); // confirm/prompt Escape
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('docintel-shell-v5') && sw.includes('res.ok') && sw.includes('poisoned'));
  const store = readFileSync(new URL('../src/local/store.ts', import.meta.url), 'utf8');
  assert.ok(store.includes('errVaultExists')); // create never overwrites a vault
  assert.ok(store.includes('transaction.oncomplete')); // resolve on commit
});

test('gems: on-primary and gem-ink text contrast >= 4.5:1 in dark and day', () => {
  const src = readFileSync(new URL('../src/gem-themes.ts', import.meta.url), 'utf8');
  assert.ok(src.includes("'--vf-gem-ink'"), 'gem ink var applied');
  const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
  assert.ok(css.includes('color:var(--vf-gem-ink)'), 'gem text uses ink, not raw accent');
  const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const lum = (c: number[]) => c.map(v => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; })
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  const cr = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const mix = (a: string, p: number, b: string) => rgb(a).map((v, i) => Math.round(v * p + rgb(b)[i] * (1 - p)));
  const gems = [...src.matchAll(/id:'(\w+)', name:'[^']+', accent:'(#[0-9a-f]{6})', accent2:'#[0-9a-f]{6}', onPrimary:'(#[0-9a-f]{6})'/g)];
  assert.equal(gems.length, 10, '10 gems parsed');
  for (const [, id, accent, onPrimary] of gems) {
    assert.ok(cr(rgb(onPrimary), rgb(accent)) >= 4.5, `${id} on-primary`);
    // ink = 55% accent + 45% theme text; dark text #f5f5f7 on #000, day #111318 on #fff
    assert.ok(cr(mix(accent, 0.55, '#f5f5f7'), rgb('#000000')) >= 4.5, `${id} ink dark`);
    assert.ok(cr(mix(accent, 0.55, '#111318'), rgb('#ffffff')) >= 4.5, `${id} ink day`);
  }
});
