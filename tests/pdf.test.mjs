import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isPdf, extractInvoiceXml } from "../js/pdf.js";

test("finds the Factur-X XML embedded in the sample PDF", async () => {
  const pdf = new Uint8Array(readFileSync(new URL("../samples/sample-zugferd.pdf", import.meta.url)));
  assert.ok(isPdf(pdf));
  const xml = new TextDecoder().decode(await extractInvoiceXml(pdf));
  assert.ok(xml.includes("CrossIndustryInvoice"));
  assert.ok(xml.includes("SAMPLE-FX-2026-0031"));
});

test("returns null for a PDF without an invoice", async () => {
  const pdf = new TextEncoder().encode("%PDF-1.4\n1 0 obj\n<< /Length 5 >>\nstream\nhello\nendstream\nendobj\n%%EOF\n");
  assert.equal(await extractInvoiceXml(pdf), null);
});
