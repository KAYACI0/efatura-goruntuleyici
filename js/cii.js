// Reads UN/CEFACT Cross Industry Invoice (CII) documents: XRechnung CII, and the XML
// inside ZUGFeRD / Factur-X PDFs. Fields are mapped to the same shape as UBL invoices.
import { first, all, at, txt, attr, num } from "./xml.js";
import { InvoiceError } from "./ubl.js";

/** CII dates use format 102 (YYYYMMDD); some files carry ISO dates instead. */
function ciiDate(el) {
  const s = txt(el, "DateTimeString") || txt(el, "DateString");
  const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(s);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : s;
}

function ciiStandard(guideline, fromPdf) {
  const g = guideline.toLowerCase();
  if (g.includes("xrechnung")) return fromPdf ? "ZUGFeRD (XRechnung)" : "XRechnung (CII)";
  if (fromPdf || g.includes("factur-x") || g.includes("zugferd")) {
    if (g.includes("minimum")) return "ZUGFeRD / Factur-X MINIMUM";
    if (g.includes("basicwl")) return "ZUGFeRD / Factur-X BASIC WL";
    if (g.includes("basic")) return "ZUGFeRD / Factur-X BASIC";
    if (g.includes("extended")) return "ZUGFeRD / Factur-X EXTENDED";
    return "ZUGFeRD / Factur-X";
  }
  if (g.includes("en16931")) return "EN 16931 (CII)";
  return "CII";
}

function party(p) {
  if (!p) return { name: "", id: "", idType: "", ids: [] };
  const regs = all(p, "SpecifiedTaxRegistration").map((r) => ({ scheme: attr(first(r, "ID"), "schemeID"), value: txt(r, "ID") }));
  const vat = regs.find((r) => r.scheme === "VA")?.value || "";
  const taxNo = regs.find((r) => r.scheme === "FC")?.value || "";
  const legal = txt(p, "SpecifiedLegalOrganization", "ID");
  const ids = all(p, "ID").map((e) => ({ scheme: attr(e, "schemeID"), value: e.textContent.trim() }));
  const globalIds = all(p, "GlobalID").map((e) => ({ scheme: attr(e, "schemeID"), value: e.textContent.trim() }));
  let id = "";
  let idType = "";
  if (vat) [id, idType] = [vat, "VAT"];
  else if (taxNo) [id, idType] = [taxNo, "ID"];
  else if (legal) [id, idType] = [legal, "ID"];
  else if (ids[0]?.value) [id, idType] = [ids[0].value, "ID"];
  else if (globalIds[0]?.value) [id, idType] = [globalIds[0].value, "ID"];
  const a = first(p, "PostalTradeAddress");
  const contact = first(p, "DefinedTradeContact");
  return {
    name: txt(p, "Name") || txt(p, "SpecifiedLegalOrganization", "TradingBusinessName"),
    personName: txt(contact, "PersonName"),
    id,
    idType,
    ids: [...ids, ...globalIds, ...regs],
    vatId: vat,
    taxOffice: "",
    address: [
      [txt(a, "LineOne"), txt(a, "LineTwo"), txt(a, "LineThree")].filter(Boolean).join(" "),
      [txt(a, "PostcodeCode"), txt(a, "CityName"), txt(a, "CountrySubDivisionName")].filter(Boolean).join(" "),
      txt(a, "CountryID"),
    ]
      .filter(Boolean)
      .join(", "),
    country: txt(a, "CountryID"),
    phone: txt(contact, "TelephoneUniversalCommunication", "CompleteNumber"),
    email: txt(contact, "EmailURIUniversalCommunication", "URIID") || txt(p, "URIUniversalCommunication", "URIID"),
    web: "",
  };
}

function trade(el) {
  return {
    taxable: num(el, "BasisAmount"),
    amount: num(el, "CalculatedAmount"),
    percent: num(el, "RateApplicablePercent"),
    name: txt(el, "TypeCode") === "VAT" ? "VAT" : txt(el, "TypeCode"),
    scheme: txt(el, "TypeCode"),
    code: "",
    category: txt(el, "CategoryCode"),
    exemptionCode: txt(el, "ExemptionReasonCode"),
    exemption: txt(el, "ExemptionReason"),
  };
}

function allowanceList(el) {
  return all(el, "SpecifiedTradeAllowanceCharge").map((ac) => ({
    charge: txt(ac, "ChargeIndicator", "Indicator") === "true",
    amount: num(ac, "ActualAmount"),
    rate: num(ac, "CalculationPercent"),
    reason: txt(ac, "Reason"),
  }));
}

function line(li) {
  const agreement = first(li, "SpecifiedLineTradeAgreement");
  const delivery = first(li, "SpecifiedLineTradeDelivery");
  const settlement = first(li, "SpecifiedLineTradeSettlement");
  const tax = first(settlement, "ApplicableTradeTax");
  const qtyEl = first(delivery, "BilledQuantity");
  const qty = qtyEl ? Number(qtyEl.textContent.trim()) : null;
  const allowances = allowanceList(settlement);
  return {
    id: txt(li, "AssociatedDocumentLineDocument", "LineID"),
    name: txt(li, "SpecifiedTradeProduct", "Name"),
    description: txt(li, "SpecifiedTradeProduct", "Description"),
    code: txt(li, "SpecifiedTradeProduct", "SellerAssignedID"),
    quantity: Number.isFinite(qty) ? qty : null,
    unit: attr(qtyEl, "unitCode"),
    price: num(agreement, "NetPriceProductTradePrice", "ChargeAmount"),
    baseQuantity: num(agreement, "NetPriceProductTradePrice", "BasisQuantity"),
    discount: allowances.filter((a) => !a.charge).reduce((s, a) => s + (a.amount || 0), 0),
    charges: allowances.filter((a) => a.charge).reduce((s, a) => s + (a.amount || 0), 0),
    allowances,
    total: num(settlement, "SpecifiedTradeSettlementLineMonetarySummation", "LineTotalAmount"),
    vatPercent: num(tax, "RateApplicablePercent"),
    vatCategory: txt(tax, "CategoryCode"),
    vatAmount: null,
    taxes: [],
    withholding: [],
    note: all(li, "AssociatedDocumentLineDocument").flatMap((d) => all(d, "IncludedNote").map((n) => txt(n, "Content"))).filter(Boolean).join(" "),
  };
}

/** Picks the amount in the invoice currency when an element appears once per currency. */
function amountIn(parent, name, currency) {
  const els = all(parent, name);
  if (!els.length) return null;
  const match = els.find((e) => !attr(e, "currencyID") || attr(e, "currencyID") === currency) || els[0];
  const n = Number(match.textContent.trim());
  return Number.isFinite(n) ? n : null;
}

/**
 * Parses a CrossIndustryInvoice element.
 * @param {Element} root
 */
export function parseCii(root, xmlText, fileName = "", fromPdf = false) {
  const doc = first(root, "ExchangedDocument");
  const tx = first(root, "SupplyChainTradeTransaction");
  if (!doc || !tx) throw new InvoiceError("err.inv.notInvoice");
  const agreement = first(tx, "ApplicableHeaderTradeAgreement");
  const delivery = first(tx, "ApplicableHeaderTradeDelivery");
  const settlement = first(tx, "ApplicableHeaderTradeSettlement");
  const sum = first(settlement, "SpecifiedTradeSettlementHeaderMonetarySummation");
  const currency = txt(settlement, "InvoiceCurrencyCode") || "EUR";
  const guideline = txt(root, "ExchangedDocumentContext", "GuidelineSpecifiedDocumentContextParameter", "ID");
  const type = txt(doc, "TypeCode");
  const taxes = all(settlement, "ApplicableTradeTax").map(trade);
  const tax = amountIn(sum, "TaxTotalAmount", currency);
  const vat = Math.round(taxes.filter((x) => x.scheme === "VAT" || !x.scheme).reduce((s, x) => s + (x.amount || 0), 0) * 100) / 100;
  const terms = first(settlement, "SpecifiedTradePaymentTerms");
  const standard = ciiStandard(guideline, fromPdf);

  const invoice = {
    format: "cii",
    standard,
    fileName,
    xmlText,
    id: txt(doc, "ID"),
    uuid: "",
    issueDate: ciiDate(first(doc, "IssueDateTime")),
    issueTime: "",
    profile: standard,
    type,
    isCredit: type === "381",
    currency,
    exchangeRate: null,
    notes: all(doc, "IncludedNote").map((n) => txt(n, "Content")).filter(Boolean),
    buyerReference: txt(agreement, "BuyerReference"),
    orderRef: txt(agreement, "BuyerOrderReferencedDocument", "IssuerAssignedID"),
    orderDate: "",
    despatchRefs: all(delivery, "DespatchAdviceReferencedDocument").map((d) => ({ id: txt(d, "IssuerAssignedID"), date: "" })),
    billingRefs: all(settlement, "InvoiceReferencedDocument").map((d) => txt(d, "IssuerAssignedID")).filter(Boolean),
    supplier: party(first(agreement, "SellerTradeParty")),
    customer: party(first(agreement, "BuyerTradeParty")),
    lines: all(tx, "IncludedSupplyChainTradeLineItem").map(line),
    taxes,
    withholding: [],
    totals: {
      lines: num(sum, "LineTotalAmount"),
      taxExclusive: num(sum, "TaxBasisTotalAmount"),
      taxInclusive: num(sum, "GrandTotalAmount"),
      allowance: num(sum, "AllowanceTotalAmount"),
      charge: num(sum, "ChargeTotalAmount"),
      prepaid: num(sum, "TotalPrepaidAmount"),
      rounding: num(sum, "RoundingAmount"),
      payable: num(sum, "DuePayableAmount"),
      tax: tax ?? vat,
      vat: taxes.length ? vat : tax,
      withholding: 0,
    },
    paymentDue: ciiDate(first(terms, "DueDateDateTime")),
    paymentTerms: txt(terms, "Description"),
    iban: txt(settlement, "SpecifiedTradeSettlementPaymentMeans", "PayeePartyCreditorFinancialAccount", "IBANID"),
    xslt: null,
    pdf: null,
  };
  if (!invoice.id) throw new InvoiceError("err.inv.noId");
  return invoice;
}
