// Reads UBL 2.1 invoices and credit notes: Turkish UBL-TR (e-Fatura, e-Arşiv) and the
// European flavours (Peppol BIS Billing 3, XRechnung UBL, plain EN 16931 UBL).
import { kids, first, all, at, txt, attr, num, decodeXml, base64ToBytes } from "./xml.js";

/** Errors carry a message key (see i18n.js), not display text. */
export class InvoiceError extends Error {}

const TR_PROFILES = /^(TEMELFATURA|TICARIFATURA|EARSIVFATURA|IHRACAT|YOLCUBERABERFATURA|KAMU|HKS|ENERJI|ILAC_TIBBICIHAZ|YATIRIMTESVIK|IDIS|OZELFATURA)$/;
const TR_CREDIT_TYPES = /IADE$/;
const round2 = (n) => Math.round(n * 100) / 100;

function ublStandard(inv) {
  const custom = txt(inv, "CustomizationID").toLowerCase();
  const profile = txt(inv, "ProfileID");
  if (custom.startsWith("tr") || TR_PROFILES.test(profile)) return "UBL-TR";
  if (custom.includes("xrechnung")) return "XRechnung (UBL)";
  if (custom.includes("peppol")) return "Peppol BIS 3";
  if (custom.includes("en16931")) return "EN 16931 (UBL)";
  return "UBL";
}

function party(p) {
  if (!p) return { name: "", id: "", idType: "", ids: [] };
  const ids = all(p, "PartyIdentification").map((pi) => {
    const id = first(pi, "ID");
    return { scheme: attr(id, "schemeID"), value: (id?.textContent || "").trim() };
  });
  const trId = ids.find((i) => /^(VKN|TCKN)$/i.test(i.scheme));
  const vat = txt(p, "PartyTaxScheme", "CompanyID");
  const legal = txt(p, "PartyLegalEntity", "CompanyID");
  const endpoint = txt(p, "EndpointID");
  let id = "";
  let idType = "";
  if (trId) [id, idType] = [trId.value, trId.scheme.toUpperCase()];
  else if (vat) [id, idType] = [vat, "VAT"];
  else if (legal) [id, idType] = [legal, "ID"];
  else if (ids[0]?.value) [id, idType] = [ids[0].value, "ID"];
  else if (endpoint) [id, idType] = [endpoint, "ID"];

  const person = first(p, "Person");
  const personName = person ? [txt(person, "Title"), txt(person, "FirstName"), txt(person, "MiddleName"), txt(person, "FamilyName")].filter(Boolean).join(" ") : "";
  const name = txt(p, "PartyName", "Name") || txt(p, "PartyLegalEntity", "RegistrationName") || personName;

  const a = first(p, "PostalAddress");
  const street = [
    txt(a, "StreetName"),
    txt(a, "AdditionalStreetName"),
    txt(a, "BuildingName"),
    txt(a, "BuildingNumber") && `No: ${txt(a, "BuildingNumber")}`,
    txt(a, "Room") && `D: ${txt(a, "Room")}`,
    txt(a, "AddressLine", "Line"),
  ]
    .filter(Boolean)
    .join(" ");
  const cityLine = [txt(a, "PostalZone"), txt(a, "CitySubdivisionName"), txt(a, "CityName"), txt(a, "CountrySubentity")].filter(Boolean).join(" ");
  const country = txt(a, "Country", "Name") || txt(a, "Country", "IdentificationCode");
  const taxScheme = txt(p, "PartyTaxScheme", "TaxScheme", "Name");
  return {
    name,
    personName,
    id,
    idType,
    ids,
    vatId: vat,
    taxOffice: trId ? taxScheme : "",
    address: [street, txt(a, "District"), cityLine, country].filter(Boolean).join(", "),
    country: txt(a, "Country", "IdentificationCode"),
    phone: txt(p, "Contact", "Telephone"),
    email: txt(p, "Contact", "ElectronicMail"),
    web: txt(p, "WebsiteURI"),
  };
}

function taxSubtotals(totalEl) {
  return all(totalEl, "TaxSubtotal").map((s) => ({
    taxable: num(s, "TaxableAmount"),
    amount: num(s, "TaxAmount"),
    percent: num(s, "Percent") ?? num(s, "TaxCategory", "Percent"),
    name: txt(s, "TaxCategory", "TaxScheme", "Name"),
    scheme: txt(s, "TaxCategory", "TaxScheme", "ID"),
    code: txt(s, "TaxCategory", "TaxScheme", "TaxTypeCode"),
    category: txt(s, "TaxCategory", "ID"),
    exemptionCode: txt(s, "TaxCategory", "TaxExemptionReasonCode"),
    exemption: txt(s, "TaxCategory", "TaxExemptionReason"),
  }));
}

export const isVat = (t) => t.code === "0015" || /^VAT$/i.test(t.scheme) || /KDV|KATMA/i.test(t.name);

function line(l) {
  const qtyEl = first(l, "InvoicedQuantity") || first(l, "CreditedQuantity");
  const allowances = all(l, "AllowanceCharge").map((ac) => ({
    charge: txt(ac, "ChargeIndicator") === "true",
    amount: num(ac, "Amount"),
    rate: num(ac, "MultiplierFactorNumeric"),
    reason: txt(ac, "AllowanceChargeReason"),
  }));
  const taxes = all(l, "TaxTotal").flatMap(taxSubtotals);
  const vat = taxes.find(isVat);
  const classified = at(l, "Item", "ClassifiedTaxCategory");
  const qty = qtyEl ? Number((qtyEl.textContent || "").trim()) : null;
  return {
    id: txt(l, "ID"),
    name: txt(l, "Item", "Name"),
    description: txt(l, "Item", "Description"),
    code: txt(l, "Item", "SellersItemIdentification", "ID"),
    quantity: Number.isFinite(qty) ? qty : null,
    unit: attr(qtyEl, "unitCode"),
    price: num(l, "Price", "PriceAmount"),
    baseQuantity: num(l, "Price", "BaseQuantity"),
    discount: allowances.filter((a) => !a.charge).reduce((s, a) => s + (a.amount || 0), 0),
    charges: allowances.filter((a) => a.charge).reduce((s, a) => s + (a.amount || 0), 0),
    allowances,
    total: num(l, "LineExtensionAmount"),
    vatPercent: vat?.percent ?? num(classified, "Percent"),
    vatCategory: txt(classified, "ID"),
    vatAmount: vat?.amount ?? null,
    taxes,
    withholding: all(l, "WithholdingTaxTotal").flatMap(taxSubtotals),
    note: all(l, "Note").map((n) => n.textContent.trim()).filter(Boolean).join(" "),
  };
}

function attachments(inv) {
  let xslt = null;
  let pdf = null;
  for (const ref of all(inv, "AdditionalDocumentReference")) {
    const obj = at(ref, "Attachment", "EmbeddedDocumentBinaryObject");
    if (!obj) continue;
    const fileName = attr(obj, "filename");
    const mime = attr(obj, "mimeCode").toLowerCase();
    const type = txt(ref, "DocumentType") + " " + txt(ref, "DocumentTypeCode");
    try {
      if (!pdf && (mime === "application/pdf" || /\.pdf$/i.test(fileName))) {
        pdf = { fileName: fileName || "fatura.pdf", bytes: base64ToBytes(obj.textContent || "") };
        continue;
      }
      if (xslt) continue;
      const looksXslt = /\.xslt?$/i.test(fileName) || /XSLT/i.test(type);
      if (!looksXslt && mime && !/xml|xsl/.test(mime)) continue;
      const text = decodeXml(base64ToBytes(obj.textContent || ""));
      if (looksXslt || /<xsl:stylesheet|<xsl:transform/.test(text.slice(0, 4000))) xslt = { fileName: fileName || "fatura.xslt", text };
    } catch {
      // Not valid base64; ignore this attachment.
    }
  }
  return { xslt, pdf };
}

/**
 * Parses a UBL Invoice or CreditNote element.
 * @param {Element} inv
 */
export function parseUbl(inv, xmlText, fileName = "") {
  const isCreditDoc = inv.localName === "CreditNote";
  const standard = ublStandard(inv);
  const isTr = standard === "UBL-TR";
  const currency = txt(inv, "DocumentCurrencyCode") || (isTr ? "TRY" : "");

  const taxTotals = all(inv, "TaxTotal");
  const inDocCurrency = taxTotals.filter((t) => {
    const c = attr(first(t, "TaxAmount"), "currencyID");
    return !c || !currency || c === currency;
  });
  const taxes = inDocCurrency.flatMap(taxSubtotals);
  const withholding = all(inv, "WithholdingTaxTotal").flatMap(taxSubtotals);
  const taxTotal = round2(inDocCurrency.reduce((s, t) => s + (num(t, "TaxAmount") || 0), 0));
  const vatTotal = taxes.some(isVat) ? round2(taxes.filter(isVat).reduce((s, t) => s + (t.amount || 0), 0)) : taxTotal;
  const m = first(inv, "LegalMonetaryTotal");
  const type = txt(inv, "InvoiceTypeCode") || txt(inv, "CreditNoteTypeCode");
  const { xslt, pdf } = attachments(inv);

  const lines = [...all(inv, "InvoiceLine"), ...all(inv, "CreditNoteLine")].map(line);
  const invoice = {
    format: "ubl",
    standard,
    fileName,
    xmlText,
    id: txt(inv, "ID"),
    uuid: txt(inv, "UUID"),
    issueDate: txt(inv, "IssueDate"),
    issueTime: txt(inv, "IssueTime"),
    profile: isTr ? txt(inv, "ProfileID") : standard,
    type: type || (isCreditDoc ? "381" : ""),
    isCredit: isCreditDoc || type === "381" || (isTr && TR_CREDIT_TYPES.test(type)),
    currency: currency || "EUR",
    exchangeRate: num(inv, "PricingExchangeRate", "CalculationRate"),
    notes: all(inv, "Note").map((n) => n.textContent.trim()).filter(Boolean),
    buyerReference: txt(inv, "BuyerReference"),
    orderRef: txt(inv, "OrderReference", "ID"),
    orderDate: txt(inv, "OrderReference", "IssueDate"),
    despatchRefs: all(inv, "DespatchDocumentReference").map((d) => ({ id: txt(d, "ID"), date: txt(d, "IssueDate") })),
    billingRefs: all(inv, "BillingReference").map((b) => txt(b, "InvoiceDocumentReference", "ID")).filter(Boolean),
    supplier: party(at(inv, "AccountingSupplierParty", "Party")),
    customer: party(at(inv, "AccountingCustomerParty", "Party")),
    lines,
    taxes,
    withholding,
    totals: {
      lines: num(m, "LineExtensionAmount"),
      taxExclusive: num(m, "TaxExclusiveAmount"),
      taxInclusive: num(m, "TaxInclusiveAmount"),
      allowance: num(m, "AllowanceTotalAmount"),
      charge: num(m, "ChargeTotalAmount"),
      prepaid: num(m, "PrepaidAmount"),
      rounding: num(m, "PayableRoundingAmount"),
      payable: num(m, "PayableAmount"),
      tax: taxTotal,
      vat: vatTotal,
      withholding: round2(withholding.reduce((s, t) => s + (t.amount || 0), 0)),
    },
    paymentDue: txt(inv, "DueDate") || txt(inv, "PaymentMeans", "PaymentDueDate") || txt(inv, "PaymentTerms", "PaymentDueDate"),
    paymentTerms: txt(inv, "PaymentTerms", "Note"),
    iban: txt(inv, "PaymentMeans", "PayeeFinancialAccount", "ID"),
    xslt,
    pdf,
  };
  if (!invoice.id && !invoice.uuid) throw new InvoiceError("err.inv.noId");
  return invoice;
}

export { decodeXml, kids };
