// Small helpers for reading XML by element local name, so any namespace prefix works.

export const kids = (el) => (el ? Array.from(el.children) : []);
export const first = (el, name) => kids(el).find((c) => c.localName === name) || null;
export const all = (el, name) => kids(el).filter((c) => c.localName === name);
export const at = (el, ...names) => names.reduce((e, n) => (e ? first(e, n) : null), el);
export const txt = (el, ...names) => (at(el, ...names)?.textContent || "").trim();
export const attr = (el, name) => (el?.getAttribute(name) || "").trim();
export function num(el, ...names) {
  const t = txt(el, ...names);
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Decodes XML bytes, honouring a BOM or the encoding in the XML declaration. */
export function decodeXml(bytes) {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return new TextDecoder("utf-8").decode(bytes.subarray(3));
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes.subarray(2));
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 200));
  const m = /encoding=["']([A-Za-z0-9_.:-]+)["']/.exec(head);
  try {
    return new TextDecoder(m ? m[1] : "utf-8").decode(bytes);
  } catch {
    return new TextDecoder("utf-8").decode(bytes);
  }
}

export function base64ToBytes(b64) {
  const bin = atob(b64.replace(/\s+/g, ""));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
