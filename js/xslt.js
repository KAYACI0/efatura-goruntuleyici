// Renders an invoice with the XSLT template embedded in it (the "original" look).
// Uses the browser's own XSLTProcessor where it still exists; otherwise loads the
// bundled WebAssembly polyfill from this site (nothing is fetched from elsewhere).

let polyfillPromise = null;

function nativeXsltWorks() {
  try {
    if (typeof XSLTProcessor !== "function") return false;
    if (!/\[native code\]/.test(Function.prototype.toString.call(XSLTProcessor))) return true;
    new XSLTProcessor();
    return true;
  } catch {
    return false;
  }
}

function loadPolyfill() {
  if (polyfillPromise) return polyfillPromise;
  polyfillPromise = new Promise((resolve, reject) => {
    // Only called when native XSLT is missing or failed, so always install it.
    window.xsltUsePolyfillOnlyIfNeeded = false;
    window.xsltDontAutoloadXmlDocs = true;
    window.xsltPolyfillSpinner = null;
    const s = document.createElement("script");
    s.src = "vendor/xslt-polyfill.min.js";
    s.onload = async () => {
      try {
        if (typeof window.xsltPolyfillReady === "function") await window.xsltPolyfillReady();
        resolve();
      } catch (e) {
        reject(e);
      }
    };
    s.onerror = () => reject(new Error("err.xslt.load"));
    document.head.append(s);
  });
  return polyfillPromise;
}

// Blocks scripts and every network request inside the rendered invoice;
// only inline styles and embedded (data:) images are allowed.
const FRAME_CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:">`;

/**
 * Transforms the invoice XML with its embedded XSLT.
 * @returns {Promise<string>} a complete HTML document for an iframe's srcdoc
 */
export async function renderWithXslt(xmlText, xsltText) {
  if (nativeXsltWorks()) {
    try {
      return transform(xmlText, xsltText);
    } catch {
      // Fall through to the polyfill.
    }
  }
  await loadPolyfill();
  return transform(xmlText, xsltText);
}

function transform(xmlText, xsltText) {
  const parser = new DOMParser();
  const xml = parser.parseFromString(xmlText, "application/xml");
  const xsl = parser.parseFromString(xsltText, "application/xml");
  if (xsl.getElementsByTagName("parsererror").length) throw new Error("err.xslt.badTemplate");
  const proc = new window.XSLTProcessor();
  proc.importStylesheet(xsl);
  const out = proc.transformToDocument(xml);
  if (!out || !out.documentElement) throw new Error("err.xslt.noResult");
  const html = out.documentElement.outerHTML || new XMLSerializer().serializeToString(out);
  return `<!DOCTYPE html>${FRAME_CSP}<meta charset="utf-8">${html}`;
}
