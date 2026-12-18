// Excel (XLSX) and CSV export, built in the browser with no libraries.
import { writeZip } from "./zip.js";
import { label, PROFILE_LABELS, TYPE_LABELS, UNIT_LABELS } from "./format.js";
import { t, getLang } from "./i18n.js";
import { checksText } from "./render.js";

/** Column definitions: [header key, value(inv), kind] where kind is "text" | "money" | "date" | "number". */
export const INVOICE_COLUMNS = [
  ["xls.date", (i) => i.issueDate, "date"],
  ["xls.no", (i) => i.id, "text"],
  ["xls.uuid", (i) => i.uuid, "text"],
  ["xls.profile", (i) => label(PROFILE_LABELS, i.profile), "text"],
  ["xls.type", (i) => label(TYPE_LABELS, i.type), "text"],
  ["xls.supplier", (i) => i.supplier.name, "text"],
  ["xls.supplierId", (i) => i.supplier.id, "text"],
  ["xls.supplierTaxOffice", (i) => i.supplier.taxOffice, "text"],
  ["xls.customer", (i) => i.customer.name, "text"],
  ["xls.customerId", (i) => i.customer.id, "text"],
  ["xls.lines", (i) => i.totals.lines, "money"],
  ["xls.allowance", (i) => i.totals.allowance, "money"],
  ["xls.taxExclusive", (i) => i.totals.taxExclusive, "money"],
  ["xls.vat", (i) => i.totals.vat, "money"],
  ["xls.tax", (i) => i.totals.tax, "money"],
  ["xls.withholding", (i) => i.totals.withholding || null, "money"],
  ["xls.taxInclusive", (i) => i.totals.taxInclusive, "money"],
  ["xls.payable", (i) => i.totals.payable, "money"],
  ["xls.currency", (i) => i.currency, "text"],
  ["xls.rate", (i) => i.exchangeRate, "number"],
  ["xls.standard", (i) => i.standard, "text"],
  ["xls.checks", (i) => checksText(i), "text"],
  ["xls.file", (i) => i.fileName, "text"],
];

export const LINE_COLUMNS = [
  ["xls.date", (i) => i.issueDate, "date"],
  ["xls.no", (i) => i.id, "text"],
  ["xls.supplier", (i) => i.supplier.name, "text"],
  ["xls.customer", (i) => i.customer.name, "text"],
  ["xls.lineNo", (_, l) => l.id, "text"],
  ["xls.item", (_, l) => l.name, "text"],
  ["xls.itemCode", (_, l) => l.code, "text"],
  ["xls.qty", (_, l) => l.quantity, "number"],
  ["xls.unit", (_, l) => label(UNIT_LABELS, l.unit), "text"],
  ["xls.price", (_, l) => l.price, "number"],
  ["xls.allowance", (_, l) => l.discount || null, "money"],
  ["xls.vatPct", (_, l) => l.vatPercent, "number"],
  ["xls.vat", (_, l) => l.vatAmount, "money"],
  ["xls.amount", (_, l) => l.total, "money"],
  ["xls.currency", (i) => i.currency, "text"],
];

function rows(invoices, columns, withLines) {
  const out = [];
  for (const inv of invoices) {
    if (withLines) for (const l of inv.lines) out.push(columns.map(([, f]) => f(inv, l)));
    else out.push(columns.map(([, f]) => f(inv)));
  }
  return out;
}

// ---------- XLSX ----------

const xmlEsc = (s) =>
  String(s)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

function colName(i) {
  let s = "";
  i += 1;
  while (i > 0) {
    const m = (i - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    i = Math.floor((i - 1) / 26);
  }
  return s;
}

function excelDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!m) return null;
  return (Date.UTC(+m[1], +m[2] - 1, +m[3]) - Date.UTC(1899, 11, 30)) / 86400000;
}

// Style ids in styles.xml: 0 default, 1 header, 2 date, 3 money, 4 number
const STYLE = { text: 0, date: 2, money: 3, number: 4 };

function sheetXml(columns, data) {
  const widths = columns.map(([h]) => Math.max(12, t(h).length + 2));
  for (const r of data.slice(0, 500)) {
    r.forEach((v, i) => {
      if (columns[i][2] === "text" && v) widths[i] = Math.min(60, Math.max(widths[i], String(v).length + 2));
    });
  }
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const header = `<row r="1">${columns.map(([h], i) => `<c r="${colName(i)}1" t="inlineStr" s="1"><is><t>${xmlEsc(t(h))}</t></is></c>`).join("")}</row>`;
  const body = data
    .map((r, ri) => {
      const rn = ri + 2;
      const cells = r
        .map((v, ci) => {
          const ref = `${colName(ci)}${rn}`;
          const kind = columns[ci][2];
          if (v == null || v === "") return "";
          if (kind === "date") {
            const d = excelDate(v);
            return d == null ? `<c r="${ref}" t="inlineStr"><is><t>${xmlEsc(v)}</t></is></c>` : `<c r="${ref}" s="2"><v>${d}</v></c>`;
          }
          if ((kind === "money" || kind === "number") && typeof v === "number") return `<c r="${ref}" s="${STYLE[kind]}"><v>${v}</v></c>`;
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`;
        })
        .join("");
      return `<row r="${rn}">${cells}</row>`;
    })
    .join("");
  const last = `${colName(columns.length - 1)}${data.length + 1}`;
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols}</cols><sheetData>${header}${body}</sheetData>` +
    `<autoFilter ref="A1:${last}"/></worksheet>`
  );
}

const STYLES_XML =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
  `<numFmts count="2"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00"/></numFmts>` +
  `<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
  `<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>` +
  `<fill><patternFill patternType="solid"><fgColor rgb="FFE8EEF5"/><bgColor indexed="64"/></patternFill></fill></fills>` +
  `<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>` +
  `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
  `<cellXfs count="5">` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>` +
  `<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>` +
  `<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>` +
  `</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

/**
 * Builds an XLSX workbook with two sheets: invoices and invoice lines.
 * @returns {Uint8Array}
 */
export function buildXlsx(invoices) {
  const sheets = [
    [t("xls.sheetInvoices"), sheetXml(INVOICE_COLUMNS, rows(invoices, INVOICE_COLUMNS, false))],
    [t("xls.sheetLines"), sheetXml(LINE_COLUMNS, rows(invoices, LINE_COLUMNS, true))],
  ];
  const files = [
    {
      name: "[Content_Types].xml",
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
        `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
        `<Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
        sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("") +
        `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
        `</Types>`,
    },
    {
      name: "_rels/.rels",
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
        `</Relationships>`,
    },
    {
      name: "xl/workbook.xml",
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>` +
        sheets.map(([n], i) => `<sheet name="${xmlEsc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("") +
        `</sheets></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      data:
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
        sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("") +
        `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
        `</Relationships>`,
    },
    { name: "xl/styles.xml", data: STYLES_XML },
    ...sheets.map(([, xml], i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: xml })),
  ];
  return writeZip(files);
}

// ---------- CSV ----------

function csvCell(v, kind, sep) {
  if (v == null) return "";
  if (typeof v === "number") return sep === ";" ? String(v).replace(".", ",") : String(v);
  let s = String(v);
  if (kind === "date") {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) s = sep === ";" ? `${m[3]}.${m[2]}.${m[1]}` : `${m[1]}-${m[2]}-${m[3]}`;
  }
  // Stop spreadsheet apps from treating text as a formula.
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  if (/[;,"\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

/**
 * CSV for spreadsheet apps. Turkish: ";" separators, decimal commas and dd.mm.yyyy dates, which Excel in
 * Turkish opens directly. English: "," separators, decimal points and ISO dates.
 */
export function buildCsv(invoices, withLines = false) {
  const sep = getLang() === "tr" ? ";" : ",";
  const cols = withLines ? LINE_COLUMNS : INVOICE_COLUMNS;
  const lines = [cols.map(([h]) => csvCell(t(h), "text", sep)).join(sep)];
  for (const r of rows(invoices, cols, withLines)) lines.push(r.map((v, i) => csvCell(v, cols[i][2], sep)).join(sep));
  return "\uFEFF" + lines.join("\r\n") + "\r\n";
}
