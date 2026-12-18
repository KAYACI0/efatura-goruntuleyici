import { test } from "node:test";
import assert from "node:assert/strict";
import { integerToWords, amountInWords, date, esc } from "../js/format.js";

test("numbers in Turkish words", () => {
  assert.equal(integerToWords(0), "sıfır");
  assert.equal(integerToWords(1), "bir");
  assert.equal(integerToWords(10), "on");
  assert.equal(integerToWords(100), "yüz");
  assert.equal(integerToWords(1000), "bin");
  assert.equal(integerToWords(1250), "binikiyüzelli");
  assert.equal(integerToWords(2001), "ikibinbir");
  assert.equal(integerToWords(24636), "yirmidörtbinaltıyüzotuzaltı");
  assert.equal(integerToWords(1000000), "birmilyon");
  assert.equal(integerToWords(101101), "yüzbirbinyüzbir");
});

test("amount in words with kuruş", () => {
  assert.equal(amountInWords(1169.88, "TRY"), "Yalnız Binyüzaltmışdokuz TL Seksensekiz Kr");
  assert.equal(amountInWords(24636, "TRY"), "Yalnız Yirmidörtbinaltıyüzotuzaltı TL");
});

test("dates and escaping", () => {
  assert.equal(date("2026-12-18"), "18.12.2026");
  assert.equal(esc(`<a href="x">'&'</a>`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;");
});

import { setLang } from "../js/i18n.js";
import { integerToWordsEn, label, TYPE_LABELS, money } from "../js/format.js";

test("English words, labels and dates", () => {
  assert.equal(integerToWordsEn(1250), "one thousand two hundred fifty");
  assert.equal(integerToWordsEn(21), "twenty-one");
  assert.equal(amountInWords(1169.88, "TRY", "en"), "Only one thousand one hundred sixty-nine Turkish lira and eighty-eight kuruş");
  setLang("en");
  try {
    assert.equal(label(TYPE_LABELS, "IADE"), "Return");
    assert.equal(date("2026-12-18"), "18/12/2026");
    assert.ok(money(1234.5, "TRY").includes("1,234.50"));
  } finally {
    setLang("tr");
  }
  assert.equal(label(TYPE_LABELS, "IADE"), "İade");
  assert.ok(money(1234.5, "TRY").includes("1.234,50"));
});
