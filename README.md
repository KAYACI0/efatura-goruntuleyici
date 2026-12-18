<div align="center">

<img src="icons/icon-192.png" width="96" height="96" alt="e-Fatura Görüntüleyici simgesi">

# e-Fatura Görüntüleyici

**Türkiye ve Avrupa e-faturalarını tarayıcıda açın, tek tabloda görün, hesaplarını kontrol edin, Excel'e aktarın.**
Dosyalarınız bilgisayarınızdan çıkmaz.

[![Canlı demo](https://img.shields.io/badge/Canl%C4%B1_demo-A%C3%A7-1d4ed8?style=for-the-badge)](https://kayaci0.github.io/efatura-goruntuleyici/)
[![Lisans: PolyForm Noncommercial](https://img.shields.io/badge/Lisans-Ticari_olmayan_kullan%C4%B1m-orange?style=for-the-badge)](LICENSE)

[Canlı demo](https://kayaci0.github.io/efatura-goruntuleyici/) · [Desteklenen biçimler](#desteklenen-biçimler) · [Özellikler](#özellikler) · [Gizlilik](#gizlilik) · [Lisans ve ticari kullanım](#lisans-ve-ticari-kullanım) · [English](#english)

</div>

---

E-faturalar birer XML dosyasıdır ve çift tıklayınca okunmaz. Türkiye'de e-Fatura ve e-Arşiv, Avrupa'da Peppol, XRechnung ve ZUGFeRD/Factur-X yaygınlaştıkça, her gün bu dosyalardan onlarcası gelen küçük işletmeler ve muhasebeciler bunları açacak bir araca ihtiyaç duyuyor. Çoğu görüntüleyici yalnız bir ülkenin biçimini açıyor ya da dosyayı bir sunucuya yüklemenizi istiyor.

Bu araç hepsini tek sayfada, tarayıcınızın içinde açar: dosyaları sürükleyip bırakın, faturalar okunur halde listelensin, hesapları otomatik kontrol edilsin, isterseniz hepsi tek bir Excel dosyasına aktarılsın.

## Desteklenen biçimler

| Biçim | Ülke / kapsam | Dosya |
| --- | --- | --- |
| **UBL-TR** e-Fatura ve e-Arşiv (temel, ticari, ihracat, iade, tevkifat...) | Türkiye | XML |
| **Peppol BIS Billing 3.0** (fatura ve alacak dekontu) | Belçika, Hollanda, Kuzey ülkeleri ve Peppol ağındaki her yer | XML |
| **XRechnung** (UBL ve CII) | Almanya | XML |
| **ZUGFeRD / Factur-X** (MINIMUM'dan EXTENDED'a) | Almanya, Fransa | İçine XML gömülü PDF ya da XML |
| **EN 16931** uyumlu diğer UBL ve CII faturalar | AB | XML |

Hepsi ZIP arşivi içinde de olabilir (iç içe ZIP dahil). İtalya'nın FatturaPA'sı ve Polonya'nın KSeF biçimi tanınır ama henüz listelenmez; sırada onlar var.

## Özellikler

- **Toplu açma:** Yüzlerce XML, PDF ya da ZIP dosyasını birden bırakın. Farklı ülkelerin faturaları aynı tabloda görünür.
- **Tek tablo:** Tarih, fatura no, biçim, tip, satıcı, alıcı, KDV ve ödenecek tutar. Sütuna tıklayıp sıralayın; fatura no, firma adı, vergi numarası veya ETTN ile arayın; tipe göre süzün.
- **Tutarlılık kontrolü:** Her faturada kalem tutarları, kalem toplamı, iskontolar, her KDV oranının matrahla hesabı, genel toplam ve ödenecek tutar yeniden hesaplanır. Tutmayan faturalar işaretlenir, "Uyarılı faturalar" süzgeciyle tek tıkla listelenir.
- **Toplamlar:** Para birimine göre toplam ve KDV; iadeler ve alacak dekontları ayrı gösterilir.
- **Fatura ayrıntısı:** Satıcı ve alıcı, kalemler, iskonto, vergi dökümü, tevkifat, ön ödeme, ödeme koşulları, notlar ve tutarın yazıyla gösterimi.
- **Orijinal görünüm:** Türk faturalarında faturanın içine gömülü XSLT şablonuyla resmî görünüm; ZUGFeRD/Factur-X ve PDF eki olan Peppol faturalarında PDF'in kendisi.
- **Excel'e aktarma:** İki sayfalı `.xlsx`: "Faturalar" ve "Kalemler". Tarihler ve tutarlar gerçek tarih ve sayı olarak yazılır; biçim ve uyarılar da sütun olarak eklenir.
- **CSV:** Türkçe arayüzde Türkçe Excel'in doğrudan açtığı biçimde (noktalı virgül, ondalık virgül); İngilizcede virgül ve nokta.
- **Tekrar eden faturaları ayıklar.**
- **Türkçe ve İngilizce:** Arayüz Türkçe açılır; sağ üstteki **EN** düğmesiyle İngilizceye geçer, seçiminiz hatırlanır.
- **Uygulama gibi kurulur ve çevrimdışı çalışır.** Windows'ta kurulunca XML, PDF ve ZIP dosyalarını "Birlikte aç" ile doğrudan açabilir.

## Gizlilik

- Dosyalar hiçbir sunucuya gönderilmez. Okuma, PDF'ten XML çıkarma, kontrol ve Excel dosyasını oluşturma tamamen tarayıcınızda olur.
- Sayfanın güvenlik politikası (Content Security Policy) dış adreslere istek yapılmasını engeller. Çerez, analitik veya izleme kodu yoktur.
- Orijinal görünümdeki fatura şablonu, betik çalıştıramayan ve dış adreslere ulaşamayan yalıtılmış bir çerçevede gösterilir.
- Sayfayı kapattığınızda yüklediğiniz faturalar bellekten silinir; hiçbir şey kaydedilmez.

## Kullanım

1. [Canlı demoyu](https://kayaci0.github.io/efatura-goruntuleyici/) açın.
2. Dosyaları sayfaya sürükleyip bırakın ya da **Dosya seç** ile seçin. **Örnekle dene** düğmesi Türkiye, Belçika, Almanya ve Fransa'dan hayali örnek faturalar yükler; biri, kontrolün nasıl çalıştığını göstermek için bilerek hatalıdır.
3. Bir satıra tıklayınca fatura ayrıntısı açılır. **Orijinal görünüm** sekmesi faturanın kendi şablonunu ya da PDF'ini gösterir.
4. **Excel'e aktar** o an listede görünen faturaları (arama ve süzgeç uygulanmış haliyle) indirir.

## Bilgisayara veya telefona kurma

Bu bir Progressive Web App (PWA). Uygulama mağazası gerekmez.

| Cihaz | Nasıl kurulur |
| --- | --- |
| **Windows / macOS / Linux** (Chrome, Edge) | Demoyu açın, sağ üstteki **Uygulamayı yükle** düğmesine ya da adres çubuğundaki kurulum simgesine tıklayın. |
| **Android** (Chrome) | Tarayıcı menüsünden **Uygulamayı yükle** veya **Ana ekrana ekle**. |
| **iPhone / iPad** (Safari) | **Paylaş** düğmesi, sonra **Ana Ekrana Ekle**. |

## Sınırlar

- Bu araç faturayı **gösterir ve hesaplarını kontrol eder**; elektronik imzayı, şema ve iş kuralı uyumluluğunu (ör. XRechnung validatörü) veya faturanın vergi idaresinde kayıtlı olup olmadığını **doğrulamaz**.
- e-İrsaliye ve uygulama yanıtları tanınır ama listelenmez. FatturaPA ve KSeF henüz desteklenmiyor.
- Şifreli PDF ve ZIP dosyaları ile 4 GB'tan büyük ZIP64 arşivleri açılmaz.
- Chrome, Kasım 2026'dan itibaren tarayıcıya gömülü XSLT desteğini kaldırdı. Türk faturalarının orijinal görünümü bu yüzden gerektiğinde, bu depoda bulunan [xslt-polyfill](https://github.com/mfreed7/xslt_polyfill) (WebAssembly) ile oluşturulur.

## Lisans ve ticari kullanım

Bu proje **[PolyForm Noncommercial 1.0.0](LICENSE)** lisansıyla yayınlanır. Kaynak kodu herkese açıktır, ama **ticari olmayan** kullanım içindir:

- **Serbest:** Kişisel kullanım, öğrenme ve deneme, hobi projeleri; okullar, kamu kurumları, dernek ve vakıflar gibi kâr amacı gütmeyen kuruluşlar.
- **İzin gerekir:** Bir şirketin veya serbest çalışanın işinde kullanması, muhasebe bürolarında müşteri faturaları için kullanılması, ücretli bir ürüne ya da hizmete eklenmesi, yeniden satılması.

Ticari kullanım izni (ticari lisans) için GitHub üzerinden [KAYACI0](https://github.com/KAYACI0) ile iletişime geçin.

`vendor/xslt-polyfill.min.js` dosyası Mason Freed'in BSD-3-Clause lisanslı xslt-polyfill projesidir ve kendi lisansına tabidir ([lisans](vendor/LICENSE-xslt-polyfill)).

Bu araç bilgi amaçlıdır; mali veya hukuki danışmanlık yerine geçmez.

## Geliştirme

Derleme adımı ve bağımlılık yok: düz HTML, CSS ve JavaScript modülleri.

```bash
git clone https://github.com/KAYACI0/efatura-goruntuleyici.git
cd efatura-goruntuleyici
npx serve .        # ya da herhangi bir statik sunucu
npm test           # Node 20+ ile birim testleri
```

ES modülleri `file://` adresinden çalışmaz; sayfayı bir yerel sunucuyla açın.

| Dosya | Görevi |
| --- | --- |
| `js/parse.js` | Dosyanın biçimini tanır, doğru okuyucuya gönderir |
| `js/ubl.js` | UBL okuyucu: UBL-TR, Peppol, XRechnung UBL, fatura ve alacak dekontu |
| `js/cii.js` | CII okuyucu: XRechnung CII, ZUGFeRD / Factur-X |
| `js/pdf.js` | PDF içine gömülü fatura XML'ini bulur (PDF kütüphanesi olmadan) |
| `js/checks.js` | Tutarlılık kontrolleri |
| `js/zip.js` | Bağımlılıksız ZIP okuyucu ve yazıcı (zip bombalarına karşı boyut sınırlı) |
| `js/export.js` | XLSX ve CSV dışa aktarma |
| `js/render.js` | Uygulamanın kendi fatura görünümü |
| `js/xslt.js` | Gömülü XSLT ile orijinal görünüm |
| `js/format.js`, `js/i18n.js` | Para, tarih, etiketler, tutarı yazıyla yazma; Türkçe ve İngilizce metinler |
| `samples/` | Hayali verilerle örnek faturalar (`npm run samples` ile yeniden üretilir) |

### GitHub Pages ile yayınlama

Depo **Settings > Pages** bölümünde kaynak olarak `main` dalını ve `/ (root)` klasörünü seçin. Önbelleğe alınan dosyaları değiştirdiğinizde `sw.js` içindeki `VERSION` değerini artırın.

## Katkı

Hata bildirimi ve katkılar memnuniyetle karşılanır; ayrıntılar için [CONTRIBUTING.md](CONTRIBUTING.md). Açılamayan bir fatura bildirirken lütfen **gerçek faturayı paylaşmayın**; kişisel ve ticari bilgileri silip yalnızca sorunlu yapıyı gönderin.

---

## English

**e-Fatura Görüntüleyici** (e-Invoice Viewer) is a privacy-first viewer for Turkish and European e-invoices. Drop hundreds of XML, PDF or ZIP files into the page and see them in one sortable, searchable table, with every invoice's arithmetic checked automatically. Open any invoice in a readable view or in its original layout (embedded XSLT or the PDF itself), and export everything to a two-sheet Excel workbook or CSV.

**Supported:** Turkish UBL-TR (e-Fatura, e-Arşiv), Peppol BIS Billing 3.0 invoices and credit notes, XRechnung (UBL and CII), ZUGFeRD / Factur-X (PDF with embedded XML, all profiles), and other EN 16931 UBL/CII invoices. FatturaPA (Italy) and KSeF (Poland) are recognised but not yet supported.

- **Consistency check:** line amounts, line total, allowances, each VAT rate against its taxable base, grand total and amount due are recalculated; invoices that don't add up are flagged.
- **Private by design:** everything runs in the browser, nothing is uploaded, and a strict Content Security Policy blocks all outside requests.
- Turkish by default, with a one-click English interface (the **EN** button). Installable as a PWA, works offline. No build step and no runtime dependencies.
- It displays and checks invoices; it does not verify signatures, run official schema/business-rule validators, or check invoices with tax authorities.

**License:** source available under the [PolyForm Noncommercial License 1.0.0](LICENSE). Personal use and use by noncommercial organisations are free. Any commercial use, including use inside a business or accounting firm, or as part of a paid product or service, requires a commercial license: contact [KAYACI0](https://github.com/KAYACI0) on GitHub.

Run locally with `npx serve .` and test with `npm test` (Node 20+).
