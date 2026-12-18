import { test } from "node:test";
import assert from "node:assert/strict";
import { checkInvoice } from "../js/checks.js";

const base = () => ({
  standard: "Peppol BIS 3",
  lines: [
    { id: "1", quantity: 10, price: 95, total: 950, discount: 0, charges: 0 },
    { id: "2", quantity: 2, price: 12.5, total: 25, discount: 0, charges: 0 },
  ],
  taxes: [
    { taxable: 930, percent: 21, amount: 195.3, name: "VAT" },
    { taxable: 25, percent: 6, amount: 1.5, name: "VAT" },
  ],
  totals: { lines: 975, allowance: 20, charge: null, taxExclusive: 955, tax: 196.8, taxInclusive: 1151.8, prepaid: null, rounding: null, withholding: 0, payable: 1151.8 },
});

test("a consistent invoice has no findings", () => {
  assert.deepEqual(checkInvoice(base()), []);
});

test("wrong line, wrong VAT and wrong payable are reported", () => {
  const inv = base();
  inv.lines[1].total = 30;
  inv.taxes[0].amount = 190;
  inv.totals.payable = 1200;
  const keys = checkInvoice(inv).map((c) => c.key);
  assert.ok(keys.includes("check.line"));
  assert.ok(keys.includes("check.linesSum"));
  assert.ok(keys.includes("check.taxSub"));
  assert.ok(keys.includes("check.payable"));
});

test("prepaid amounts and Turkish withholding are taken into account", () => {
  const inv = base();
  inv.totals.prepaid = 100;
  inv.totals.payable = 1051.8;
  assert.deepEqual(checkInvoice(inv), []);
  const tr = base();
  tr.totals.withholding = 50;
  tr.totals.payable = 1101.8;
  assert.deepEqual(checkInvoice(tr), []);
});
