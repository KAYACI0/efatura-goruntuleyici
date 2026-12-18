// Builds the app's own readable view of an invoice.
import { esc, money, number, date, label, amountInWords, PROFILE_LABELS, TYPE_LABELS, UNIT_LABELS } from "./format.js";
import { t } from "./i18n.js";

function partyBlock(title, p) {
  const idLabel = p.idType === "TCKN" || p.idType === "VKN" ? p.idType : p.idType === "VAT" ? t("inv.vatId") : t("inv.partyId");
  const rows = [
    p.id && `<div><span class="k">${idLabel}</span> ${esc(p.id)}</div>`,
    p.taxOffice && `<div><span class="k">${esc(t("inv.taxOffice"))}</span> ${esc(p.taxOffice)}</div>`,
    p.address && `<div>${esc(p.address)}</div>`,
    p.phone && `<div><span class="k">${esc(t("inv.phone"))}</span> ${esc(p.phone)}</div>`,
    p.email && `<div><span class="k">${esc(t("inv.email"))}</span> ${esc(p.email)}</div>`,
    p.web && `<div><span class="k">${esc(t("inv.web"))}</span> ${esc(p.web)}</div>`,
  ]
    .filter(Boolean)
    .join("");
  return `<section class="party"><h4>${esc(title)}</h4><div class="party-name">${esc(p.name || t("inv.unknown"))}</div>${rows}</section>`;
}

function taxRows(inv) {
  const cur = inv.currency;
  const rows = inv.taxes.map((x) => {
    const name = x.name || x.code || t("inv.tax");
    const pct = x.percent != null ? ` (%${number(x.percent)})` : "";
    const ex = x.exemption ? `<div class="muted small">${esc(x.exemption)}</div>` : "";
    return `<tr><th>${esc(name)}${pct}${ex}</th><td>${esc(money(x.amount, cur))}</td></tr>`;
  });
  for (const w of inv.withholding) {
    const pct = w.percent != null ? ` (%${number(w.percent)})` : "";
    rows.push(`<tr><th>${esc(t("inv.withholding"))}${pct}${w.name ? ` ${esc(w.name)}` : ""}</th><td>${esc(money(w.amount, cur))}</td></tr>`);
  }
  return rows.join("");
}

function checksBlock(inv) {
  const fmt = (v) => (typeof v === "number" ? money(v, inv.currency) : v);
  if (!inv.checks?.length) return `<div class="checks ok">${esc(t("check.ok"))}</div>`;
  const items = inv.checks
    .map((c) => {
      const vars = Object.fromEntries(Object.entries(c.vars).map(([k, v]) => [k, k === "pct" || k === "n" ? v : fmt(v)]));
      return `<li>${esc(t(c.key, vars))}</li>`;
    })
    .join("");
  return `<div class="checks warn"><h4>${esc(t("check.title"))}</h4><ul>${items}</ul><p class="muted small">${esc(t("check.note"))}</p></div>`;
}

/** Plain-text findings, for exports. */
export function checksText(inv) {
  const fmt = (v) => (typeof v === "number" ? money(v, inv.currency) : v);
  return (inv.checks || [])
    .map((c) => t(c.key, Object.fromEntries(Object.entries(c.vars).map(([k, v]) => [k, k === "pct" || k === "n" ? v : fmt(v)]))))
    .join(" | ");
}

/** Returns the HTML of the invoice summary view. */
export function renderInvoice(inv) {
  const cur = inv.currency;
  const tot = inv.totals;
  const lines = inv.lines
    .map(
      (l) => `<tr>
        <td class="num">${esc(l.id)}</td>
        <td>${esc(l.name)}${l.description ? `<div class="muted small">${esc(l.description)}</div>` : ""}${l.code ? `<div class="muted small">${esc(t("inv.code"))}: ${esc(l.code)}</div>` : ""}</td>
        <td class="num">${esc(number(l.quantity))} ${esc(label(UNIT_LABELS, l.unit))}</td>
        <td class="num">${esc(money(l.price, cur))}</td>
        <td class="num">${l.discount ? esc(money(l.discount, cur)) : ""}</td>
        <td class="num">${l.vatPercent != null ? "%" + esc(number(l.vatPercent)) : ""}</td>
        <td class="num">${esc(money(l.vatAmount, cur))}</td>
        <td class="num">${esc(money(l.total, cur))}</td>
      </tr>`
    )
    .join("");

  const meta = [
    [t("inv.no"), inv.id],
    [t("inv.date"), [date(inv.issueDate), inv.issueTime && inv.issueTime.slice(0, 5)].filter(Boolean).join(" ")],
    [t("inv.profile"), label(PROFILE_LABELS, inv.profile)],
    [t("inv.standard"), inv.standard !== inv.profile ? inv.standard : ""],
    [t("inv.type"), label(TYPE_LABELS, inv.type)],
    [t("inv.uuid"), inv.uuid],
    [t("inv.currency"), inv.currency + (inv.exchangeRate ? ` (${t("inv.rate", { rate: number(inv.exchangeRate) })})` : "")],
    [t("inv.buyerRef"), inv.buyerReference],
    [t("inv.order"), [inv.orderRef, date(inv.orderDate)].filter(Boolean).join(" · ")],
    [t("inv.billingRef"), (inv.billingRefs || []).join(", ")],
    [t("inv.despatch"), inv.despatchRefs.map((d) => [d.id, date(d.date)].filter(Boolean).join(" · ")).join(", ")],
    [t("inv.due"), date(inv.paymentDue)],
    [t("inv.terms"), inv.paymentTerms],
    [t("inv.iban"), inv.iban],
  ]
    .filter(([, v]) => v)
    .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`)
    .join("");

  const totals = [
    [t("inv.linesTotal"), tot.lines, true],
    [t("inv.allowanceTotal"), tot.allowance, false],
    [t("inv.taxExclusive"), tot.taxExclusive, true],
  ]
    .filter(([, v, showZero]) => v != null && (showZero || v !== 0))
    .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(money(v, cur))}</td></tr>`)
    .join("");

  return `<article class="invoice">
    <header class="inv-head">
      <div>
        <div class="inv-kind">${esc(label(PROFILE_LABELS, inv.profile) || t("inv.invoice"))} · ${esc(label(TYPE_LABELS, inv.type) || "")}</div>
        <h3>${esc(inv.id || t("inv.invoice"))}</h3>
      </div>
      <div class="inv-total"><span>${esc(t("inv.payable"))}</span><strong>${esc(money(tot.payable, cur))}</strong></div>
    </header>
    ${checksBlock(inv)}
    <div class="parties">${partyBlock(t("inv.supplier"), inv.supplier)}${partyBlock(t("inv.customer"), inv.customer)}</div>
    <dl class="meta">${meta}</dl>
    <div class="table-wrap"><table class="lines">
      <thead><tr><th class="num">#</th><th>${esc(t("inv.item"))}</th><th class="num">${esc(t("inv.qty"))}</th><th class="num">${esc(t("inv.price"))}</th><th class="num">${esc(t("inv.discount"))}</th><th class="num">${esc(t("inv.vatPct"))}</th><th class="num">${esc(t("inv.vat"))}</th><th class="num">${esc(t("inv.amount"))}</th></tr></thead>
      <tbody>${lines || `<tr><td colspan="8" class="muted">${esc(t("inv.noLines"))}</td></tr>`}</tbody>
    </table></div>
    <div class="totals-wrap">
      <div class="words">${esc(amountInWords(tot.payable, cur))}</div>
      <table class="totals">
        ${totals}
        ${taxRows(inv)}
        ${tot.taxInclusive != null ? `<tr><th>${esc(t("inv.taxInclusive"))}</th><td>${esc(money(tot.taxInclusive, cur))}</td></tr>` : ""}
        ${tot.prepaid ? `<tr><th>${esc(t("inv.prepaid"))}</th><td>${esc(money(-tot.prepaid, cur))}</td></tr>` : ""}
        ${tot.rounding ? `<tr><th>${esc(t("inv.rounding"))}</th><td>${esc(money(tot.rounding, cur))}</td></tr>` : ""}
        <tr class="grand"><th>${esc(t("inv.payableTotal"))}</th><td>${esc(money(tot.payable, cur))}</td></tr>
      </table>
    </div>
    ${inv.notes.length ? `<section class="notes"><h4>${esc(t("inv.notes"))}</h4>${inv.notes.map((n) => `<p>${esc(n)}</p>`).join("")}</section>` : ""}
    <p class="muted small">${esc(t("inv.footnote"))}</p>
  </article>`;
}
