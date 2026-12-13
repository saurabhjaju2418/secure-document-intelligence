// In-browser file parsing only. File bytes never leave the device:
// PDF via pdf.js, DOCX via mammoth, TXT/MD natively. Parsers load lazily.
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export async function extractText(file: File): Promise<string> {
  if (file.size > MAX_FILE_BYTES) throw new Error('File is larger than 10 MB (browser storage limit for this demo)');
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
    throw new Error('Unsupported file type — use PDF, DOCX, TXT or MD');
  }
  if (!text.trim()) throw new Error('No extractable text found (scanned PDFs need on-device OCR, a later phase)');
  return text;
}
