// Caches the whole app so it works offline after the first visit.
// Bump VERSION whenever any cached file changes.
const VERSION = "efatura-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/app.css",
  "./js/app.js",
  "./js/zip.js",
  "./js/ubl.js",
  "./js/format.js",
  "./js/export.js",
  "./js/render.js",
  "./js/xslt.js",
  "./js/i18n.js",
  "./js/xml.js",
  "./js/cii.js",
  "./js/pdf.js",
  "./js/parse.js",
  "./js/checks.js",
  "./vendor/xslt-polyfill.min.js",
  "./samples/ornek-e-fatura.xml",
  "./samples/ornek-e-arsiv.xml",
  "./samples/ornek-iade.xml",
  "./samples/sample-peppol.xml",
  "./samples/sample-peppol-error.xml",
  "./samples/sample-xrechnung-cii.xml",
  "./samples/sample-zugferd.pdf",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-192.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).catch(() => (e.request.mode === "navigate" ? caches.match("./index.html") : Response.error()));
    })
  );
});
