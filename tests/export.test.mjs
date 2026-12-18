import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCsv, buildXlsx } from "../js/export.js";
import { readZip } from "../js/zip.js";
import { setLang } from "../js/i18n.js";

const party = (name, id) => ({ name, id, taxOffice: "", idType: "VKN" });
const inv = {
  fileName: "a.xml",
  id: "ABC2026000000001",
  uuid: "u-1",
  issueDate: "2026-12-15",
  issueTime: "10:00:00",
  profile: "TICARIFATURA",
  type: "SATIS",
  currency: "TRY",
  exchangeRate: null,
  supplier: party("=HYPERLINK(\"x\")", "1234567890"),
  customer: party("Alıcı; Ltd.", "9876543210"),
  lines: [{ id: "1", name: "Ürün", code: "", quantity: 2, unit: "C62", price: 10.5, discount: 0, vatPercent: 20, vatAmount: 4.2, total: 21 }],
  totals: { lines: 21, allowance: 0, taxExclusive: 21, vat: 4.2, tax: 4.2, withholding: 0, taxInclusive: 25.2, payable: 25.2 },
};

test("csv uses semicolons, decimal commas and blocks formulas", () => {
  const csv = buildCsv([inv]);
  assert.ok(csv.startsWith("\uFEFFTarih;Fatura No;"));
  const row = csv.split("\r\n")[1];
  assert.ok(row.startsWith("15.12.2026;ABC2026000000001;"));
  assert.ok(row.includes(`"'=HYPERLINK(""x"")"`));
  assert.ok(row.includes('"Alıcı; Ltd."'));
  assert.ok(row.includes(";25,2;"));
});

test("xlsx contains both sheets with values", async () => {
  const entries = await readZip(buildXlsx([inv]));
  const names = entries.map((e) => e.name);
  for (const n of ["[Content_Types].xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml", "xl/worksheets/sheet2.xml", "xl/styles.xml"]) assert.ok(names.includes(n), n);
  const s1 = new TextDecoder().decode(entries.find((e) => e.name === "xl/worksheets/sheet1.xml").data);
  assert.ok(s1.includes("ABC2026000000001"));
  assert.ok(s1.includes("<v>46371</v>"), "15.12.2026 as an Excel date serial");
  assert.ok(s1.includes("<v>25.2</v>"));
  assert.ok(s1.includes("=HYPERLINK(&quot;x&quot;)"), "stored as text, not a formula");
});

test("english csv uses commas, decimal points and English headers", () => {
  setLang("en");
  let csv;
  try {
    csv = buildCsv([inv]);
  } finally {
    setLang("tr");
  }
  const [head, row] = csv.slice(1).split("\r\n");
  assert.ok(head.startsWith("Date,Invoice No,UUID,"));
  assert.ok(row.startsWith("2026-12-15,ABC2026000000001,"));
  assert.ok(row.includes(",25.2,"));
  assert.ok(row.includes('"Alıcı; Ltd."'));
});
