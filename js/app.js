import { readZip, ZipError } from "./zip.js";
import { parseFile, invoiceKey, InvoiceError } from "./parse.js";
import { isPdf } from "./pdf.js";
import { esc, money, date, fold, label, PROFILE_LABELS, TYPE_LABELS } from "./format.js";
import { buildXlsx, buildCsv } from "./export.js";
import { renderInvoice } from "./render.js";
import { renderWithXslt } from "./xslt.js";
import { t, initLang, getLang, setLang, onLangChange, translatePage } from "./i18n.js";

const $ = (s) => document.querySelector(s);

const state = {
  invoices: [],
  keys: new Set(),
  errors: [],
  duplicates: 0,
  sort: { key: "issueDate", dir: -1 },
  view: [],
  current: -1,
};

// ---------- loading files ----------

const MAX_ZIP_DEPTH = 2;
const SAMPLES = [
  "samples/ornek-e-fatura.xml",
  "samples/ornek-e-arsiv.xml",
  "samples/ornek-iade.xml",
  "samples/sample-peppol.xml",
  "samples/sample-peppol-error.xml",
  "samples/sample-xrechnung-cii.xml",
  "samples/sample-zugferd.pdf",
];

async function ingest(name, bytes, depth = 0) {
  const lower = name.toLowerCase();
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (isZip) {
    if (depth >= MAX_ZIP_DEPTH) {
      state.errors.push({ name, code: "err.zipNesting" });
      return;
    }
    let entries;
    try {
      entries = await readZip(bytes);
    } catch (e) {
      state.errors.push({ name, code: e instanceof ZipError ? e.message : "err.zipOpen" });
      return;
    }
    for (const en of entries) {
      const inner = `${name} › ${en.name}`;
      if (en.error) state.errors.push({ name: inner, code: en.error });
      else if (/\.(xml|zip|pdf)$/i.test(en.name)) await ingest(inner, en.data, depth + 1);
    }
    return;
  }
  const looksXml = lower.endsWith(".xml") || /^\s*</.test(new TextDecoder().decode(bytes.subarray(0, 64)).replace(/^\uFEFF/, ""));
  if (!looksXml && !isPdf(bytes)) {
    state.errors.push({ name, code: "err.notXml" });
    return;
  }
  try {
    const inv = await parseFile(bytes, name);
    const key = invoiceKey(inv);
    if (state.keys.has(key)) {
      state.duplicates++;
      return;
    }
    state.keys.add(key);
    state.invoices.push(inv);
  } catch (e) {
    state.errors.push({ name, code: e instanceof InvoiceError ? e.message : "err.read" });
  }
}

async function addFiles(fileList) {
  const files = Array.from(fileList || []);
  if (!files.length) return;
  const before = state.invoices.length;
  const dupBefore = state.duplicates;
  toast(t("toast.reading", { n: files.length }), true);
  for (const f of files) {
    try {
      await ingest(f.name, new Uint8Array(await f.arrayBuffer()));
    } catch {
      state.errors.push({ name: f.name, code: "err.read" });
    }
  }
  const added = state.invoices.length - before;
  const dups = state.duplicates - dupBefore;
  let msg = t("toast.added", { n: added });
  if (dups) msg += " " + t("toast.duplicates", { n: dups });
  toast(msg);
  refresh();
}

async function loadSamples() {
  const files = [];
  for (const n of SAMPLES) {
    const r = await fetch(n);
    if (r.ok) files.push(new File([await r.blob()], n.split("/").pop()));
  }
  await addFiles(files);
}

// ---------- list ----------

function sortValue(inv, key) {
  switch (key) {
    case "supplier":
      return fold(inv.supplier.name);
    case "customer":
      return fold(inv.customer.name);
    case "vat":
      return inv.totals.vat ?? 0;
    case "payable":
      return inv.totals.payable ?? 0;
    case "issueDate":
      return `${inv.issueDate} ${inv.issueTime}`;
    case "type":
      return label(TYPE_LABELS, inv.type);
    default:
      return fold(inv[key]);
  }
}

function filtered() {
  const q = fold($("#search").value.trim());
  const type = $("#filter-type").value;
  const role = $("#filter-party").value;
  let list = state.invoices.filter((inv) => {
    if (type === "__warn") {
      if (!inv.checks.length) return false;
    } else if (type && inv.type !== type) return false;
    if (!q) return true;
    const parties = role === "supplier" ? [inv.supplier] : role === "customer" ? [inv.customer] : [inv.supplier, inv.customer];
    const hay = [inv.id, inv.uuid, inv.fileName, ...parties.flatMap((p) => [p.name, p.id])].map(fold).join(" ");
    return q.split(/\s+/).every((w) => hay.includes(w));
  });
  const { key, dir } = state.sort;
  list = list.slice().sort((a, b) => {
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    return (va < vb ? -1 : va > vb ? 1 : 0) * dir;
  });
  return list;
}

function totalsByCurrency(list) {
  const map = new Map();
  for (const inv of list) {
    const x = map.get(inv.currency) || { payable: 0, vat: 0, returns: 0, returnCount: 0 };
    if (inv.isCredit) {
      x.returns += inv.totals.payable || 0;
      x.returnCount++;
    } else {
      x.payable += inv.totals.payable || 0;
      x.vat += inv.totals.vat || 0;
    }
    map.set(inv.currency, x);
  }
  return map;
}

function renderSummary(list) {
  const parts = [`<div class="chip"><span>${esc(t("chip.count"))}</span><strong>${list.length}${list.length !== state.invoices.length ? ` / ${state.invoices.length}` : ""}</strong></div>`];
  for (const [cur, x] of totalsByCurrency(list)) {
    parts.push(`<div class="chip"><span>${esc(t("chip.total", { cur }))}</span><strong>${esc(money(x.payable, cur))}</strong></div>`);
    parts.push(`<div class="chip"><span>${esc(t("chip.vat", { cur }))}</span><strong>${esc(money(x.vat, cur))}</strong></div>`);
    if (x.returnCount) parts.push(`<div class="chip"><span>${esc(t("chip.returns", { cur, n: x.returnCount }))}</span><strong>${esc(money(x.returns, cur))}</strong></div>`);
  }
  const warned = list.filter((i) => i.checks.length).length;
  if (warned) parts.push(`<button type="button" class="chip chip-warn" id="chip-warn"><span>${esc(t("chip.warnings"))}</span><strong>${warned}</strong></button>`);
  $("#summary").innerHTML = parts.join("");
}

function renderList() {
  const list = filtered();
  state.view = list;
  renderSummary(list);
  const tbody = $("#list tbody");
  tbody.innerHTML = list
    .map((inv, i) => {
      const isReturn = inv.isCredit;
      return `<tr data-i="${i}" tabindex="0" class="${isReturn ? "is-return" : ""}">
        <td>${esc(date(inv.issueDate))}</td>
        <td><div class="strong">${esc(inv.id)}${inv.checks.length ? ` <span class="badge warn" title="${esc(t("chip.warnings"))}">!</span>` : ""}</div><div class="muted small">${esc(label(PROFILE_LABELS, inv.profile))}</div></td>
        <td><span class="badge ${isReturn ? "warn" : ""}">${esc(label(TYPE_LABELS, inv.type))}</span></td>
        <td><div>${esc(inv.supplier.name)}</div><div class="muted small">${esc(inv.supplier.id)}</div></td>
        <td><div>${esc(inv.customer.name)}</div><div class="muted small">${esc(inv.customer.id)}</div></td>
        <td class="num">${esc(money(inv.totals.vat, inv.currency))}</td>
        <td class="num strong">${esc(money(inv.totals.payable, inv.currency))}</td>
      </tr>`;
    })
    .join("");
  $("#list-empty").hidden = list.length > 0;
  for (const th of document.querySelectorAll("#list th[data-sort]")) {
    th.setAttribute("aria-sort", th.dataset.sort === state.sort.key ? (state.sort.dir > 0 ? "ascending" : "descending") : "none");
  }
}

function renderTypeFilter() {
  const sel = $("#filter-type");
  const current = sel.value;
  const types = [...new Set(state.invoices.map((i) => i.type).filter(Boolean))].sort();
  const warnOpt = state.invoices.some((i) => i.checks.length) ? `<option value="__warn">${esc(t("filter.type.warn"))}</option>` : "";
  sel.innerHTML = `<option value="">${esc(t("filter.type.all"))}</option>` + warnOpt + types.map((x) => `<option value="${esc(x)}">${esc(label(TYPE_LABELS, x))}</option>`).join("");
  if (types.includes(current) || (current === "__warn" && warnOpt)) sel.value = current;
}

function renderErrors() {
  const box = $("#errors");
  const dupNote = state.duplicates ? ` · ${t("errors.dups", { n: state.duplicates })}` : "";
  box.hidden = !state.errors.length && !state.duplicates;
  box.querySelector("summary").textContent = t("errors.summary", { n: state.errors.length }) + dupNote;
  box.querySelector("ul").innerHTML = state.errors.map((e) => `<li><strong>${esc(e.name)}</strong>: ${esc(t(e.code))}</li>`).join("");
}

function refresh() {
  const has = state.invoices.length > 0 || state.errors.length > 0;
  $("#drop").classList.toggle("compact", has);
  $("#workspace").hidden = !has;
  $("#btn-clear").hidden = !has;
  renderTypeFilter();
  renderList();
  renderErrors();
}

// ---------- detail ----------

let originalToken = 0;

function openDetail(index) {
  const inv = state.view[index];
  if (!inv) return;
  state.current = index;
  $("#detail-title").textContent = `${inv.id} · ${inv.supplier.name}`;
  $("#panel-summary").innerHTML = renderInvoice(inv);
  $("#xml-view").textContent = inv.xmlText;
  $("#btn-prev").disabled = index <= 0;
  $("#btn-next").disabled = index >= state.view.length - 1;
  resetOriginal();
  const dlg = $("#detail");
  if (!dlg.open) dlg.showModal();
  const active = dlg.querySelector('[role="tab"][aria-selected="true"]').dataset.tab;
  showTab(active);
}

function showTab(tab) {
  for (const b of document.querySelectorAll('#detail [role="tab"]')) b.setAttribute("aria-selected", String(b.dataset.tab === tab));
  for (const p of document.querySelectorAll("#detail [data-panel]")) p.hidden = p.dataset.panel !== tab;
  if (tab === "original") loadOriginal();
}

let pdfUrl = null;

function resetOriginal() {
  const frame = $("#original-frame");
  frame.srcdoc = "";
  frame.dataset.loaded = "";
  frame.hidden = true;
  const pf = $("#pdf-frame");
  pf.hidden = true;
  pf.removeAttribute("src");
  if (pdfUrl) URL.revokeObjectURL(pdfUrl);
  pdfUrl = null;
}

async function loadOriginal() {
  const inv = state.view[state.current];
  const frame = $("#original-frame");
  const status = $("#original-status");
  const key = `${inv?.uuid}|${inv?.id}|${inv?.fileName}`;
  if (!inv || frame.dataset.loaded === key) return;
  const token = ++originalToken;
  if (!inv.xslt && inv.pdf) {
    resetOriginal();
    pdfUrl = URL.createObjectURL(new Blob([inv.pdf.bytes], { type: "application/pdf" }));
    const pf = $("#pdf-frame");
    pf.src = pdfUrl;
    pf.hidden = false;
    frame.dataset.loaded = key;
    status.textContent = "";
    return;
  }
  if (!inv.xslt) {
    status.textContent = t("original.none");
    frame.hidden = true;
    return;
  }
  status.textContent = t("original.loading");
  frame.hidden = true;
  try {
    const html = await renderWithXslt(inv.xmlText, inv.xslt.text);
    if (token !== originalToken) return;
    frame.srcdoc = html;
    frame.dataset.loaded = key;
    frame.hidden = false;
    status.textContent = "";
  } catch (e) {
    if (token !== originalToken) return;
    status.textContent = t("original.failed", { msg: e?.message?.startsWith("err.") ? t(e.message) : t("original.unknown") });
  }
}

function printCurrent() {
  const tab = document.querySelector('#detail [role="tab"][aria-selected="true"]').dataset.tab;
  const frame = $("#original-frame");
  if (tab === "original" && pdfUrl && !$("#pdf-frame").hidden) {
    // The browser's PDF viewer has its own print button; open it full size.
    window.open(pdfUrl, "_blank", "noopener");
    return;
  }
  if (tab === "original" && !frame.hidden && frame.contentWindow) {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    return;
  }
  document.body.classList.add("printing-detail");
  window.print();
}
window.addEventListener("afterprint", () => document.body.classList.remove("printing-detail"));

// ---------- downloads ----------

function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

const stamp = () => new Date().toISOString().slice(0, 10);
const safeName = (s) => String(s || "fatura").replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 80);

// ---------- misc ----------

let toastTimer;
function toast(msg, sticky = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  if (!sticky) toastTimer = setTimeout(() => t.classList.remove("show"), 3500);
}

function clearAll() {
  Object.assign(state, { invoices: [], keys: new Set(), errors: [], duplicates: 0, view: [], current: -1 });
  $("#search").value = "";
  $("#filter-type").value = "";
  refresh();
}

// ---------- events ----------

$("#btn-open").addEventListener("click", () => $("#file-input").click());
$("#file-input").addEventListener("change", (e) => {
  addFiles(e.target.files);
  e.target.value = "";
});
$("#btn-sample").addEventListener("click", loadSamples);
$("#btn-clear").addEventListener("click", clearAll);
$("#drop").addEventListener("click", () => $("#file-input").click());
$("#drop").addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    $("#file-input").click();
  }
});

let dragDepth = 0;
window.addEventListener("dragenter", (e) => {
  e.preventDefault();
  dragDepth++;
  document.body.classList.add("dragging");
});
window.addEventListener("dragleave", () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) document.body.classList.remove("dragging");
});
window.addEventListener("dragover", (e) => e.preventDefault());
window.addEventListener("drop", (e) => {
  e.preventDefault();
  dragDepth = 0;
  document.body.classList.remove("dragging");
  addFiles(e.dataTransfer?.files);
});

$("#search").addEventListener("input", renderList);
$("#summary").addEventListener("click", (e) => {
  if (!e.target.closest("#chip-warn")) return;
  $("#filter-type").value = "__warn";
  renderList();
});
$("#filter-type").addEventListener("change", renderList);
$("#filter-party").addEventListener("change", renderList);
for (const th of document.querySelectorAll("#list th[data-sort]")) {
  th.addEventListener("click", () => {
    const key = th.dataset.sort;
    state.sort = { key, dir: state.sort.key === key ? -state.sort.dir : key === "issueDate" || key === "payable" || key === "vat" ? -1 : 1 };
    renderList();
  });
}
$("#list tbody").addEventListener("click", (e) => {
  const tr = e.target.closest("tr[data-i]");
  if (tr) openDetail(Number(tr.dataset.i));
});
$("#list tbody").addEventListener("keydown", (e) => {
  const tr = e.target.closest("tr[data-i]");
  if (tr && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    openDetail(Number(tr.dataset.i));
  }
});

$("#btn-xlsx").addEventListener("click", () => {
  if (!state.view.length) return toast(t("toast.nothing"));
  download(`${t("file.invoices")}-${stamp()}.xlsx`, buildXlsx(state.view), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  toast(t("toast.exported", { n: state.view.length }));
});
$("#btn-csv").addEventListener("click", () => {
  if (!state.view.length) return toast(t("toast.nothing"));
  download(`${t("file.invoices")}-${stamp()}.csv`, buildCsv(state.view), "text/csv;charset=utf-8");
});

for (const b of document.querySelectorAll('#detail [role="tab"]')) b.addEventListener("click", () => showTab(b.dataset.tab));
$("#btn-close").addEventListener("click", () => $("#detail").close());
$("#btn-prev").addEventListener("click", () => openDetail(state.current - 1));
$("#btn-next").addEventListener("click", () => openDetail(state.current + 1));
$("#btn-print").addEventListener("click", printCurrent);
$("#btn-download").addEventListener("click", () => {
  const inv = state.view[state.current];
  if (inv) download(`${safeName(inv.id || inv.uuid)}.xml`, inv.xmlText, "application/xml");
});
$("#detail").addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" && !$("#btn-prev").disabled) openDetail(state.current - 1);
  if (e.key === "ArrowRight" && !$("#btn-next").disabled) openDetail(state.current + 1);
});
$("#detail").addEventListener("click", (e) => {
  if (e.target === $("#detail")) $("#detail").close();
});

// Install as an app (PWA)
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  installPrompt = e;
  $("#btn-install").hidden = false;
});
$("#btn-install").addEventListener("click", async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice;
  installPrompt = null;
  $("#btn-install").hidden = true;
});

// Files opened with the installed app (Windows "Open with")
if ("launchQueue" in window) {
  window.launchQueue.setConsumer(async (params) => {
    if (!params.files?.length) return;
    const files = await Promise.all(params.files.map((h) => h.getFile()));
    addFiles(files);
  });
}

// Interface language
function applyLanguage() {
  translatePage();
  refresh();
  const dlg = $("#detail");
  if (dlg.open && state.current >= 0) openDetail(state.current);
}
$("#btn-lang").addEventListener("click", () => setLang(getLang() === "tr" ? "en" : "tr"));
onLangChange(applyLanguage);

if (navigator.serviceWorker && location.protocol === "https:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

initLang();
translatePage();
refresh();
