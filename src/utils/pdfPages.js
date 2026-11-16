// Number of pages of a PDF, read from the file itself (best effort).
// Used by the Print screen to fill in the page count; the student can still change it.

// Counts the pages in the text of a PDF file.
// Every page is an object "/Type /Page"; the page tree root "/Type /Pages" also says
// "/Count N". Newer PDFs may compress these objects, so 0 means "unknown".
export function pdfPageCount(text) {
  if (!text || !text.startsWith('%PDF')) return 0;
  const pages = (text.match(/\/Type\s*\/Page(?![a-zA-Z])/g) || []).length;
  if (pages > 0) return pages;
  let best = 0;
  const tree = /\/Type\s*\/Pages[^>]{0,300}?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]{0,300}?\/Type\s*\/Pages/g;
  let m;
  while ((m = tree.exec(text))) best = Math.max(best, Number(m[1] || m[2]));
  return best;
}

const MAX_READ_BYTES = 30 * 1024 * 1024;

// Reads the chosen file and returns its page count, or 0 when it cannot be found
export async function countPdfPages(uri) {
  try {
    const buffer = await (await fetch(uri)).arrayBuffer();
    if (buffer.byteLength > MAX_READ_BYTES) return 0;
    const bytes = new Uint8Array(buffer);
    // bytes -> text, in chunks (a PDF is mostly plain ASCII)
    let text = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      text += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    return pdfPageCount(text);
  } catch {
    return 0;
  }
}
