// In-browser file parsing only. File bytes never leave the device:
// PDF via pdf.js, DOCX via mammoth, TXT/MD natively. Parsers load lazily.
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export async function extractText(file: File): Promise<string> {
  // A hung parser worker must not freeze the upload forever.
  return Promise.race([extractTextInner(file),
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('i18n:errNoText')), 45000))]);
}
async function extractTextInner(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error('i18n:errFileTooLarge');
  const name = file.name.toLowerCase();
  let text = '';
  if (name.endsWith('.txt') || name.endsWith('.md')) {
    text = await file.text();
  } else if (name.endsWith('.docx')) {
    const mammoth = (await import('mammoth')).default;
    text = (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value;
  } else if (name.endsWith('.pdf')) {
    const pdfjs = await import('pdfjs-dist');
    const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
    pdfjs.GlobalWorkerOptions.workerSrc = worker;
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
    const pages: string[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      pages.push(content.items.map(i => ('str' in i ? i.str : '')).join(' '));
    }
    text = pages.join('\n\n');
  } else {
    throw new Error('i18n:errUnsupported');
  }
  if (!text.trim()) throw new Error('i18n:errNoText');
  return text;
}
