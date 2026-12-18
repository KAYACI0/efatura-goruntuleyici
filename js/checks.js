// Arithmetic consistency checks on a parsed invoice. Each finding is a message key plus values,
// so the interface can show it in the current language. Nothing here says an invoice is
// legally valid; it only points at sums that do not add up.

const round2 = (n) => Math.round(n * 100) / 100;
const has = (...xs) => xs.every((x) => typeof x === "number" && Number.isFinite(x));

/**
 * @returns {{key: string, vars: object}[]}
 */
export function checkInvoice(inv) {
  const out = [];
  const t = inv.totals;
  const n = inv.lines.length;
  const tol = 0.011;

  // 1. Line arithmetic: quantity x price (per base quantity) - discounts + charges = line total
  const badLines = [];
  for (const l of inv.lines) {
    if (!has(l.quantity, l.price, l.total)) continue;
    const base = l.baseQuantity && l.baseQuantity > 0 ? l.baseQuantity : 1;
    let expected = (l.quantity * l.price) / base;
    // UBL-TR prices are gross with line discounts; EN 16931 prices are already net of price discounts.
    expected = expected - (l.discount || 0) + (l.charges || 0);
    if (Math.abs(round2(expected) - l.total) > tol) badLines.push({ n: l.id || "?", a: round2(expected), b: l.total });
  }
  for (const b of badLines.slice(0, 3)) out.push({ key: "check.line", vars: b });
  if (badLines.length > 3) out.push({ key: "check.moreLines", vars: { n: badLines.length - 3 } });

  // 2. Sum of lines
  if (n && has(t.lines)) {
    const sum = round2(inv.lines.reduce((s, l) => s + (l.total || 0), 0));
    if (Math.abs(sum - t.lines) > tol) out.push({ key: "check.linesSum", vars: { a: sum, b: t.lines } });
  }

  // 3. Taxable amount = lines - document allowances + document charges.
  // EN 16931 counts only document-level allowances in AllowanceTotalAmount; UBL-TR issuers
  // often include the line discounts there too, so for UBL-TR either reading is accepted.
  if (has(t.lines, t.taxExclusive)) {
    const expected = round2(t.lines - (t.allowance || 0) + (t.charge || 0));
    const lineDiscounts = inv.lines.reduce((s, l) => s + (l.discount || 0), 0);
    const alt = round2(t.lines - Math.max(0, (t.allowance || 0) - lineDiscounts) + (t.charge || 0));
    const ok = Math.abs(expected - t.taxExclusive) <= tol || (inv.standard === "UBL-TR" && Math.abs(alt - t.taxExclusive) <= tol);
    if (!ok) out.push({ key: "check.exclusive", vars: { a: expected, b: t.taxExclusive } });
  }

  // 4. Each tax subtotal: taxable x rate
  for (const x of inv.taxes) {
    if (!has(x.taxable, x.percent, x.amount)) continue;
    const expected = round2((x.taxable * x.percent) / 100);
    if (Math.abs(expected - x.amount) > 0.01 + 0.005 * Math.max(1, n)) out.push({ key: "check.taxSub", vars: { name: x.name || x.scheme || "", pct: x.percent, a: expected, b: x.amount } });
  }

  // 5. Grand total = taxable + taxes
  if (has(t.taxExclusive, t.taxInclusive) && has(t.tax)) {
    const expected = round2(t.taxExclusive + t.tax);
    if (Math.abs(expected - t.taxInclusive) > tol) out.push({ key: "check.inclusive", vars: { a: expected, b: t.taxInclusive } });
  }

  // 6. Amount due = grand total - prepaid + rounding - withholding (Turkish tevkifat)
  if (has(t.taxInclusive, t.payable)) {
    const expected = round2(t.taxInclusive - (t.prepaid || 0) + (t.rounding || 0) - (t.withholding || 0));
    if (Math.abs(expected - t.payable) > tol) out.push({ key: "check.payable", vars: { a: expected, b: t.payable } });
  }
  return out;
}
