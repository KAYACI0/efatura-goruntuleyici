import { test } from "node:test";
import assert from "node:assert/strict";
import { readZip, writeZip, crc32 } from "../js/zip.js";

test("crc32 matches the known value", () => {
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926);
});

test("stored zip round-trips, including Turkish file names", async () => {
  const zip = writeZip([
    { name: "a.xml", data: "<a/>" },
    { name: "klasör/fatura-ğüşiöç.xml", data: "<b>İçerik</b>" },
  ]);
  const entries = await readZip(zip);
  assert.deepEqual(entries.map((e) => e.name), ["a.xml", "klasör/fatura-ğüşiöç.xml"]);
  assert.equal(new TextDecoder().decode(entries[1].data), "<b>İçerik</b>");
});

async function deflateRaw(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

// Builds a zip with one deflated entry by hand.
async function deflatedZip(name, text) {
  const enc = new TextEncoder();
  const data = enc.encode(text);
  const comp = await deflateRaw(data);
  const n = enc.encode(name);
  const crc = crc32(data);
  const loc = new DataView(new ArrayBuffer(30));
  loc.setUint32(0, 0x04034b50, true);
  loc.setUint16(4, 20, true);
  loc.setUint16(8, 8, true);
  loc.setUint32(14, crc, true);
  loc.setUint32(18, comp.length, true);
  loc.setUint32(22, data.length, true);
  loc.setUint16(26, n.length, true);
  const cen = new DataView(new ArrayBuffer(46));
  cen.setUint32(0, 0x02014b50, true);
  cen.setUint16(10, 8, true);
  cen.setUint32(16, crc, true);
  cen.setUint32(20, comp.length, true);
  cen.setUint32(24, data.length, true);
  cen.setUint16(28, n.length, true);
  cen.setUint32(42, 0, true);
  const cdOff = 30 + n.length + comp.length;
  const cdSize = 46 + n.length;
  const eocd = new DataView(new ArrayBuffer(22));
  eocd.setUint32(0, 0x06054b50, true);
  eocd.setUint16(8, 1, true);
  eocd.setUint16(10, 1, true);
  eocd.setUint32(12, cdSize, true);
  eocd.setUint32(16, cdOff, true);
  const parts = [new Uint8Array(loc.buffer), n, comp, new Uint8Array(cen.buffer), n, new Uint8Array(eocd.buffer)];
  const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

test("deflated entries are inflated", async () => {
  const text = "<Invoice>" + "x".repeat(5000) + "</Invoice>";
  const entries = await readZip(await deflatedZip("f.xml", text));
  assert.equal(new TextDecoder().decode(entries[0].data), text);
});

test("an entry larger than the limit is refused", async () => {
  const text = "y".repeat(10000);
  const entries = await readZip(await deflatedZip("big.xml", text), { maxEntryBytes: 1000 });
  assert.ok(entries[0].error);
  assert.equal(entries[0].data, null);
});

test("garbage is rejected", async () => {
  await assert.rejects(readZip(new Uint8Array(100)));
});
