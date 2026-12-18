// Formatting helpers: money, dates, labels and amounts in words, in the interface language.
import { getLang, locale } from "./i18n.js";

const formatters = new Map();
function cached(key, make) {
  if (!formatters.has(key)) formatters.set(key, make());
  return formatters.get(key);
}

/** Formats an amount with its currency: 1.234,56 TL in Turkish, TRY 1,234.56 in English. */
export function money(amount, currency = "TRY") {
  if (amount == null || Number.isNaN(amount)) return "";
  const cur = /^[A-Z]{3}$/.test(currency || "") ? currency : "TRY";
  const loc = locale();
  const f = cached(`m|${loc}|${cur}`, () => {
    try {
      return new Intl.NumberFormat(loc, { style: "currency", currency: cur, currencyDisplay: cur === "TRY" && loc === "tr-TR" ? "symbol" : "code" });
    } catch {
      return new Intl.NumberFormat(loc, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
  });
  return f.format(amount);
}

/** Formats a plain number (quantities, rates). */
export function number(n) {
  if (n == null || Number.isNaN(n)) return "";
  const loc = locale();
  return cached(`n|${loc}`, () => new Intl.NumberFormat(loc, { maximumFractionDigits: 6 })).format(n);
}

/** 2026-12-18 -> 18.12.2026 (Turkish) or 18/12/2026 (English) */
export function date(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  if (!m) return iso || "";
  return getLang() === "tr" ? `${m[3]}.${m[2]}.${m[1]}` : `${m[3]}/${m[2]}/${m[1]}`;
}

/** Escapes text for safe use inside HTML. */
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** Turkish-aware lower-casing for search (İ -> i, I -> ı), whatever the interface language. */
export function fold(s) {
  return String(s ?? "").toLocaleLowerCase("tr-TR");
}

export const PROFILE_LABELS = {
  TEMELFATURA: "Temel",
  TICARIFATURA: "Ticari",
  EARSIVFATURA: "e-Arşiv",
  IHRACAT: "İhracat",
  YOLCUBERABERFATURA: "Yolcu beraber",
  KAMU: "Kamu",
  HKS: "HKS",
  ENERJI: "Enerji",
  ILAC_TIBBICIHAZ: "İlaç ve tıbbi cihaz",
  YATIRIMTESVIK: "Yatırım teşvik",
  IDIS: "İDİS",
  OZELFATURA: "Özel",
};

export const TYPE_LABELS = {
  "380": "Fatura",
  "381": "Alacak dekontu",
  "383": "Borç dekontu",
  "384": "Düzeltme faturası",
  "386": "Ön ödeme faturası",
  "389": "Alıcı adına fatura",
  "326": "Kısmi fatura",
  "751": "Fatura bilgisi",
  "875": "Kısmi hakediş",
  "876": "Kısmi kesin hakediş",
  "877": "Kesin hakediş",
  SATIS: "Satış",
  IADE: "İade",
  TEVKIFAT: "Tevkifat",
  TEVKIFATIADE: "Tevkifat iade",
  ISTISNA: "İstisna",
  OZELMATRAH: "Özel matrah",
  IHRACKAYITLI: "İhraç kayıtlı",
  SGK: "SGK",
  KOMISYONCU: "Komisyoncu",
  HKSSATIS: "HKS satış",
  HKSKOMISYONCU: "HKS komisyoncu",
  KONAKLAMAVERGISI: "Konaklama vergisi",
  SARJ: "Şarj",
  SARJANLIK: "Anlık şarj",
  TEKNOLOJIDESTEK: "Teknoloji destek",
  YTBSATIS: "YTB satış",
  YTBIADE: "YTB iade",
  YTBISTISNA: "YTB istisna",
  YTBTEVKIFAT: "YTB tevkifat",
  YTBTEVKIFATIADE: "YTB tevkifat iade",
};

export const UNIT_LABELS = {
  C62: "Adet",
  NIU: "Adet",
  H87: "Parça",
  KGM: "kg",
  GRM: "g",
  TNE: "Ton",
  LTR: "Litre",
  MTR: "Metre",
  MTK: "m²",
  MTQ: "m³",
  KMT: "km",
  CMT: "cm",
  HUR: "Saat",
  MIN: "Dakika",
  DAY: "Gün",
  WEE: "Hafta",
  MON: "Ay",
  ANN: "Yıl",
  PA: "Paket",
  BX: "Kutu",
  SET: "Set",
  PR: "Çift",
  KWH: "kWh",
  MWH: "MWh",
  D61: "Dakika",
  "26": "Ton",
  EA: "Adet",
  LS: "Götürü",
  E48: "Hizmet birimi",
  XPP: "Parça",
  XPK: "Paket",
  XBX: "Kutu",
};

const PROFILE_EN = {
  TEMELFATURA: "Basic",
  TICARIFATURA: "Commercial",
  EARSIVFATURA: "e-Archive",
  IHRACAT: "Export",
  YOLCUBERABERFATURA: "Tax-free (traveller)",
  KAMU: "Public sector",
  HKS: "HKS",
  ENERJI: "Energy",
  ILAC_TIBBICIHAZ: "Medicine and medical devices",
  YATIRIMTESVIK: "Investment incentive",
  IDIS: "IDIS",
  OZELFATURA: "Special",
};

const TYPE_EN = {
  "380": "Invoice",
  "381": "Credit note",
  "383": "Debit note",
  "384": "Corrected invoice",
  "386": "Prepayment invoice",
  "389": "Self-billed invoice",
  "326": "Partial invoice",
  "751": "Invoice information",
  "875": "Partial construction invoice",
  "876": "Partial final construction invoice",
  "877": "Final construction invoice",
  SATIS: "Sale",
  IADE: "Return",
  TEVKIFAT: "Withholding",
  TEVKIFATIADE: "Withholding return",
  ISTISNA: "Exempt",
  OZELMATRAH: "Special base",
  IHRACKAYITLI: "Export-registered",
  SGK: "Social security",
  KOMISYONCU: "Commission agent",
  HKSSATIS: "HKS sale",
  HKSKOMISYONCU: "HKS commission",
  KONAKLAMAVERGISI: "Accommodation tax",
  SARJ: "Charging",
  SARJANLIK: "Instant charging",
  TEKNOLOJIDESTEK: "Technology support",
  YTBSATIS: "YTB sale",
  YTBIADE: "YTB return",
  YTBISTISNA: "YTB exempt",
  YTBTEVKIFAT: "YTB withholding",
  YTBTEVKIFATIADE: "YTB withholding return",
};

const UNIT_EN = {
  C62: "pcs", NIU: "pcs", H87: "piece", KGM: "kg", GRM: "g", TNE: "t", LTR: "L", MTR: "m", MTK: "m²", MTQ: "m³",
  KMT: "km", CMT: "cm", HUR: "hours", MIN: "minutes", DAY: "days", WEE: "weeks", MON: "months", ANN: "years",
  PA: "packs", BX: "boxes", SET: "sets", PR: "pairs", KWH: "kWh", MWH: "MWh", D61: "minutes", "26": "t",
  EA: "each", LS: "lump sum", E48: "service units", XPP: "pieces", XPK: "packages", XBX: "boxes",
};

const EN = new Map([
  [PROFILE_LABELS, PROFILE_EN],
  [TYPE_LABELS, TYPE_EN],
  [UNIT_LABELS, UNIT_EN],
]);

/** Readable label for a code, in the interface language; unknown codes are shown as they are. */
export const label = (map, code) => {
  if (!code) return "";
  const m = getLang() === "en" ? EN.get(map) || map : map;
  return m[code] || code;
};

const ONES = ["", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
const TENS = ["", "on", "yirmi", "otuz", "kırk", "elli", "altmış", "yetmiş", "seksen", "doksan"];
const SCALES = ["", "bin", "milyon", "milyar", "trilyon", "katrilyon"];

function hundreds(n) {
  const h = Math.floor(n / 100);
  const t = Math.floor((n % 100) / 10);
  const o = n % 10;
  let s = "";
  if (h) s += (h > 1 ? ONES[h] : "") + "yüz";
  return s + TENS[t] + ONES[o];
}

/** Integer to Turkish words, written together as on invoices: 1250 -> "binikiyüzelli". */
export function integerToWords(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return "sıfır";
  const groups = [];
  while (n > 0) {
    groups.push(n % 1000);
    n = Math.floor(n / 1000);
  }
  let s = "";
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (!g) continue;
    if (i === 1 && g === 1) s += "bin";
    else s += hundreds(g) + SCALES[i];
  }
  return s;
}

const EN_ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const EN_SCALES = ["", "thousand", "million", "billion", "trillion", "quadrillion"];

function enHundreds(n) {
  const parts = [];
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (h) parts.push(`${EN_ONES[h]} hundred`);
  if (r) parts.push(r < 20 ? EN_ONES[r] : EN_TENS[Math.floor(r / 10)] + (r % 10 ? "-" + EN_ONES[r % 10] : ""));
  return parts.join(" ");
}

/** Integer to English words: 1250 -> "one thousand two hundred fifty". */
export function integerToWordsEn(n) {
  n = Math.floor(Math.abs(n));
  if (n === 0) return "zero";
  const out = [];
  for (let i = 0; n > 0; i++, n = Math.floor(n / 1000)) {
    const g = n % 1000;
    if (g) out.unshift(enHundreds(g) + (EN_SCALES[i] ? " " + EN_SCALES[i] : ""));
  }
  return out.join(" ");
}

const CURRENCY_WORDS = {
  tr: { TRY: ["TL", "Kr"], USD: ["ABD Doları", "Sent"], EUR: ["Avro", "Sent"], GBP: ["İngiliz Sterlini", "Peni"] },
  en: { TRY: ["Turkish lira", "kuruş"], USD: ["US dollars", "cents"], EUR: ["euros", "cents"], GBP: ["pounds sterling", "pence"] },
};

/** Amount in words, as printed on Turkish invoices ("Yalnız ... TL ... Kr"), or in English. */
export function amountInWords(amount, currency = "TRY", lang = getLang()) {
  if (amount == null || Number.isNaN(amount)) return "";
  const cents = Math.round(Math.abs(amount) * 100);
  const whole = Math.floor(cents / 100);
  const frac = cents % 100;
  if (lang === "en") {
    const [major, minor] = CURRENCY_WORDS.en[currency] || [currency, ""];
    let s = `Only ${integerToWordsEn(whole)} ${major}`;
    if (frac && minor) s += ` and ${integerToWordsEn(frac)} ${minor}`;
    return s;
  }
  const [major, minor] = CURRENCY_WORDS.tr[currency] || [currency, ""];
  const cap = (s) => s.charAt(0).toLocaleUpperCase("tr-TR") + s.slice(1);
  let s = `Yalnız ${cap(integerToWords(whole))} ${major}`;
  if (frac && minor) s += ` ${cap(integerToWords(frac))} ${minor}`;
  return s;
}
