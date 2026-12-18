// Finds the e-invoice XML embedded in a PDF (ZUGFeRD / Factur-X / XRechnung hybrid PDFs).
// Embedded files are ordinary stream objects, so we scan the PDF's streams, inflate the
// Flate-compressed ones and keep the first that holds an invoice. No PDF library needed.

const INVOICE_MARKERS = ["CrossIndustryInvoice", "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2", "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"];
const MAX_STREAM = 32 * 1024 * 1024;

export const isPdf = (bytes) => bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF

async function inflate(bytes, format) {
  const ds = new DecompressionStream(format);
  const writer = ds.writable.getWriter();
  writer.write(bytes).then(() => writer.close()).catch(() => {});
  const reader = ds.readable.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_STREAM) {
      await reader.cancel();
      throw new Error("too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let o = 0;
  for (const c of chunks) {
    out.set(c, o);
    o += c.byteLength;
  }
  return out;
}

function looksLikeInvoice(bytes) {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 4096));
  return INVOICE_MARKERS.some((m) => head.includes(m));
}

/**
 * Returns the embedded invoice XML bytes, or null when the PDF has none.
 * @param {Uint8Array} bytes
 * @returns {Promise<Uint8Array | null>}
 */
export async function extractInvoiceXml(bytes) {
  // latin1 maps every byte to one character, so string offsets equal byte offsets.
  const text = new TextDecoder("latin1").decode(bytes);
  if (/\/Encrypt\s/.test(text)) throw new Error("encrypted");
  const streamRe = /<<((?:[^<>]|<<(?:[^<>]|<<[^<>]*>>)*>>)*)>>\s*stream\r?\n/g;
  let m;
  const candidates = [];
  while ((m = streamRe.exec(text))) {
    const dict = m[1];
    const start = m.index + m[0].length;
    const end = text.indexOf("endstream", start);
    if (end < 0) break;
    streamRe.lastIndex = end;
    // Skip page content, images and fonts quickly; embedded files usually say so.
    if (/\/Subtype\s*\/Image|\/FontFile|\/Type\s*\/XRef|\/Type\s*\/ObjStm/.test(dict)) continue;
    let dataEnd = end;
    if (text[dataEnd - 1] === "\n") dataEnd--;
    if (text[dataEnd - 1] === "\r") dataEnd--;
    const embedded = /\/Type\s*\/EmbeddedFile|\/Subtype\s*\/(text#2Fxml|application#2Fxml)/.test(dict);
    candidates.push({ dict, start, end: dataEnd, embedded });
  }
  // Look at streams marked as embedded files first.
  candidates.sort((a, b) => Number(b.embedded) - Number(a.embedded));
  for (const c of candidates) {
    const raw = bytes.subarray(c.start, c.end);
    let data = raw;
    const filter = /\/Filter\s*(\[\s*)?\/(\w+)/.exec(c.dict)?.[2];
    if (filter === "FlateDecode") {
      try {
        data = await inflate(raw, "deflate");
      } catch {
        continue;
      }
    } else if (filter) {
      continue;
    }
    if (looksLikeInvoice(data)) return data;
  }
  return null;
}
