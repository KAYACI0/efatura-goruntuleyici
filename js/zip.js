// Minimal ZIP reader and writer. Runs fully in the browser (and in Node 18+),
// with no dependencies. Reading supports "stored" and "deflate" entries;
// writing only produces "stored" entries, which is all the XLSX export needs.

const SIG_EOCD = 0x06054b50;
const SIG_CEN = 0x02014b50;
const SIG_LOC = 0x04034b50;

/** Errors carry a message key (see i18n.js), not display text. */
export class ZipError extends Error {}

/** Default limits that protect against zip bombs. */
export const ZIP_LIMITS = {
  maxEntryBytes: 64 * 1024 * 1024,
  maxTotalBytes: 512 * 1024 * 1024,
  maxEntries: 20000,
};

function decodeName(bytes, utf8Flag) {
  if (!utf8Flag) {
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      return new TextDecoder("windows-1254").decode(bytes);
    }
  }
  return new TextDecoder("utf-8").decode(bytes);
}

function findEocd(view) {
  const min = Math.max(0, view.byteLength - 65557);
  for (let i = view.byteLength - 22; i >= min; i--) {
    if (view.getUint32(i, true) === SIG_EOCD) return i;
  }
  throw new ZipError("err.zip.noDirectory");
}

async function inflateRaw(bytes, limit) {
  const ds = new DecompressionStream("deflate-raw");
  const writer = ds.writable.getWriter();
  writer.write(bytes).then(() => writer.close()).catch(() => {});
  const reader = ds.readable.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      throw new ZipError("err.zip.tooLarge");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

/**
 * Lists and extracts the entries of a ZIP archive.
 * @param {Uint8Array} bytes
 * @param {Partial<typeof ZIP_LIMITS>} [limits]
 * @returns {Promise<{name: string, data: Uint8Array | null, error?: string}[]>}
 */
export async function readZip(bytes, limits = {}) {
  const lim = { ...ZIP_LIMITS, ...limits };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const eocd = findEocd(view);
  const count = view.getUint16(eocd + 10, true);
  const cdOffset = view.getUint32(eocd + 16, true);
  if (count === 0xffff || cdOffset === 0xffffffff) {
    throw new ZipError("err.zip.zip64");
  }
  if (count > lim.maxEntries) throw new ZipError("err.zip.tooManyEntries");

  const entries = [];
  let total = 0;
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (p + 46 > bytes.byteLength || view.getUint32(p, true) !== SIG_CEN) {
      throw new ZipError("err.zip.badDirectory");
    }
    const flags = view.getUint16(p + 8, true);
    const method = view.getUint16(p + 10, true);
    const compSize = view.getUint32(p + 20, true);
    const size = view.getUint32(p + 24, true);
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    const localOffset = view.getUint32(p + 42, true);
    const name = decodeName(bytes.subarray(p + 46, p + 46 + nameLen), (flags & 0x0800) !== 0);
    p += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith("/")) continue;
    if (name.startsWith("__MACOSX/") || name.split("/").pop().startsWith("._")) continue;

    const entry = { name, data: null };
    entries.push(entry);
    if (flags & 0x0001) {
      entry.error = "err.zip.encrypted";
      continue;
    }
    if (size > lim.maxEntryBytes) {
      entry.error = "err.zip.tooLarge";
      continue;
    }
    if (view.getUint32(localOffset, true) !== SIG_LOC) {
      entry.error = "err.zip.badEntry";
      continue;
    }
    const lNameLen = view.getUint16(localOffset + 26, true);
    const lExtraLen = view.getUint16(localOffset + 28, true);
    const start = localOffset + 30 + lNameLen + lExtraLen;
    const raw = bytes.subarray(start, start + compSize);
    try {
      if (method === 0) entry.data = raw.slice();
      else if (method === 8) entry.data = await inflateRaw(raw, lim.maxEntryBytes);
      else entry.error = "err.zip.method";
    } catch (e) {
      entry.error = e instanceof ZipError ? e.message : "err.zip.entryFailed";
    }
    if (entry.data) {
      total += entry.data.byteLength;
      if (total > lim.maxTotalBytes) throw new ZipError("err.zip.totalTooLarge");
    }
  }
  return entries;
}

let crcTable;
export function crc32(bytes) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * Builds a ZIP archive with stored (uncompressed) entries.
 * @param {{name: string, data: Uint8Array | string}[]} files
 * @returns {Uint8Array}
 */
export function writeZip(files) {
  const enc = new TextEncoder();
  const locals = [];
  const centrals = [];
  let offset = 0;
  // Fixed DOS timestamp (1 Jan 2026 00:00) so output is reproducible.
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;

  for (const f of files) {
    const name = enc.encode(f.name);
    const data = typeof f.data === "string" ? enc.encode(f.data) : f.data;
    const crc = crc32(data);

    const loc = new DataView(new ArrayBuffer(30));
    loc.setUint32(0, SIG_LOC, true);
    loc.setUint16(4, 20, true);
    loc.setUint16(6, 0x0800, true);
    loc.setUint16(8, 0, true);
    loc.setUint16(10, dosTime, true);
    loc.setUint16(12, dosDate, true);
    loc.setUint32(14, crc, true);
    loc.setUint32(18, data.length, true);
    loc.setUint32(22, data.length, true);
    loc.setUint16(26, name.length, true);
    loc.setUint16(28, 0, true);
    locals.push(new Uint8Array(loc.buffer), name, data);

    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, SIG_CEN, true);
    cen.setUint16(4, 20, true);
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, 0, true);
    cen.setUint16(12, dosTime, true);
    cen.setUint16(14, dosDate, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, data.length, true);
    cen.setUint32(24, data.length, true);
    cen.setUint16(28, name.length, true);
    cen.setUint32(42, offset, true);
    centrals.push(new Uint8Array(cen.buffer), name);

    offset += 30 + name.length + data.length;
  }

  const cdSize = centrals.reduce((s, b) => s + b.length, 0);
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, SIG_EOCD, true);
  eocd.setUint16(8, files.length, true);
  eocd.setUint16(10, files.length, true);
  eocd.setUint32(12, cdSize, true);
  eocd.setUint32(16, offset, true);

  const parts = [...locals, ...centrals, new Uint8Array(eocd.buffer)];
  const out = new Uint8Array(parts.reduce((s, b) => s + b.length, 0));
  let o = 0;
  for (const b of parts) {
    out.set(b, o);
    o += b.length;
  }
  return out;
}
