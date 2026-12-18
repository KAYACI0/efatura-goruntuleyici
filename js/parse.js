// Turns a file's bytes into an invoice, whatever the format: UBL (Turkish or European),
// CII, or a PDF carrying an embedded invoice XML.
import { decodeXml } from "./xml.js";
import { parseUbl, InvoiceError } from "./ubl.js";
import { parseCii } from "./cii.js";
import { isPdf, extractInvoiceXml } from "./pdf.js";
import { checkInvoice } from "./checks.js";

export { InvoiceError };

function findRoot(doc) {
  const root = doc.documentElement;
  for (const name of ["Invoice", "CreditNote", "CrossIndustryInvoice"]) {
    if (root.localName === name) return root;
  }
  for (const name of ["Invoice", "CreditNote", "CrossIndustryInvoice"]) {
    const inner = doc.getElementsByTagNameNS("*", name)[0];
    if (inner) return inner;
  }
  if (root.localName === "DespatchAdvice" || doc.getElementsByTagNameNS("*", "DespatchAdvice")[0]) throw new InvoiceError("err.inv.despatch");
  if (root.localName === "ApplicationResponse") throw new InvoiceError("err.inv.response");
  if (root.localName === "FatturaElettronica") throw new InvoiceError("err.inv.fatturapa");
  if (root.localName === "Faktura") throw new InvoiceError("err.inv.ksef");
  throw new InvoiceError("err.inv.notInvoice");
}

/** Parses invoice XML text. */
export function parseXml(xmlText, fileName = "", pdf = null) {
  const doc = new DOMParser().parseFromString(xmlText, "application/xml");
  if (doc.getElementsByTagName("parsererror").length) throw new InvoiceError("err.inv.badXml");
  const root = findRoot(doc);
  const inv = root.localName === "CrossIndustryInvoice" ? parseCii(root, xmlText, fileName, !!pdf) : parseUbl(root, xmlText, fileName);
  if (pdf) inv.pdf = { fileName, bytes: pdf };
  inv.checks = checkInvoice(inv);
  return inv;
}

/**
 * Parses an XML or PDF file.
 * @param {Uint8Array} bytes
 */
export async function parseFile(bytes, fileName = "") {
  if (isPdf(bytes)) {
    let xml;
    try {
      xml = await extractInvoiceXml(bytes);
    } catch (e) {
      throw new InvoiceError(e?.message === "encrypted" ? "err.pdf.encrypted" : "err.pdf.read");
    }
    if (!xml) throw new InvoiceError("err.pdf.noXml");
    return parseXml(decodeXml(xml), fileName, bytes);
  }
  return parseXml(decodeXml(bytes), fileName);
}

/** Key used to spot the same invoice loaded twice. */
export const invoiceKey = (inv) => (inv.uuid ? inv.uuid.toLowerCase() : `${inv.supplier.id}|${inv.id}|${inv.issueDate}`);
