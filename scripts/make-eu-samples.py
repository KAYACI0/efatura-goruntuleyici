# Generates fictional European sample invoices: Peppol BIS 3 (UBL), XRechnung (CII) and a
# ZUGFeRD / Factur-X PDF with the CII XML embedded. All names and numbers are made up.
import os, sys, zlib
out = sys.argv[1]

def m(v): return f"{v:.2f}"

# ---------- Peppol BIS Billing 3.0 (UBL) ----------
lines = [("Consulting services", 10, "HUR", 95.00, 21), ("Software subscription (monthly)", 1, "C62", 49.90, 21), ("Printed manual", 2, "C62", 12.50, 6)]
allowance = 20.00  # document level discount, applied to the 21% category
line_xml, sums = [], {}
total_lines = 0
for i, (name, q, u, p, vat) in enumerate(lines, 1):
    net = round(q * p, 2); total_lines += net
    sums.setdefault(vat, 0); sums[vat] += net
    line_xml.append(f"""  <cac:InvoiceLine>
    <cbc:ID>{i}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="{u}">{q}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">{m(net)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>{name}</cbc:Name>
      <cac:SellersItemIdentification><cbc:ID>ART-{i:03d}</cbc:ID></cac:SellersItemIdentification>
      <cac:ClassifiedTaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>{vat}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="EUR">{m(p)}</cbc:PriceAmount></cac:Price>
  </cac:InvoiceLine>""")
total_lines = round(total_lines, 2)
sums[21] -= allowance
taxes = {k: round(v * k / 100, 2) for k, v in sums.items()}
tax_total = round(sum(taxes.values()), 2)
excl = round(total_lines - allowance, 2)
incl = round(excl + tax_total, 2)
sub = "".join(f"""
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">{m(sums[k])}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">{m(taxes[k])}</cbc:TaxAmount>
      <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>{k}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
    </cac:TaxSubtotal>""" for k in sorted(sums))
peppol = f"""<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0</cbc:CustomizationID>
  <cbc:ProfileID>urn:fdc:peppol.eu:2017:poacc:billing:01:1.0</cbc:ProfileID>
  <cbc:ID>SAMPLE-BE-2026-0412</cbc:ID>
  <cbc:IssueDate>2026-12-10</cbc:IssueDate>
  <cbc:DueDate>2027-01-09</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:Note>Sample invoice with made-up data, for demonstration only.</cbc:Note>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>
  <cbc:BuyerReference>PO-7781</cbc:BuyerReference>
  <cac:OrderReference><cbc:ID>PO-7781</cbc:ID></cac:OrderReference>
  <cac:AccountingSupplierParty><cac:Party>
    <cbc:EndpointID schemeID="0208">0000000097</cbc:EndpointID>
    <cac:PostalAddress><cbc:StreetName>Example Street 1</cbc:StreetName><cbc:CityName>Brussels</cbc:CityName><cbc:PostalZone>1000</cbc:PostalZone><cac:Country><cbc:IdentificationCode>BE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>BE0000000097</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Sample Consulting BV</cbc:RegistrationName><cbc:CompanyID>0000000097</cbc:CompanyID></cac:PartyLegalEntity>
    <cac:Contact><cbc:ElectronicMail>billing@sample-consulting.invalid</cbc:ElectronicMail></cac:Contact>
  </cac:Party></cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty><cac:Party>
    <cbc:EndpointID schemeID="0208">0000000196</cbc:EndpointID>
    <cac:PostalAddress><cbc:StreetName>Demo Lane 22</cbc:StreetName><cbc:CityName>Antwerp</cbc:CityName><cbc:PostalZone>2000</cbc:PostalZone><cac:Country><cbc:IdentificationCode>BE</cbc:IdentificationCode></cac:Country></cac:PostalAddress>
    <cac:PartyTaxScheme><cbc:CompanyID>BE0000000196</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>
    <cac:PartyLegalEntity><cbc:RegistrationName>Demo Retail NV</cbc:RegistrationName></cac:PartyLegalEntity>
  </cac:Party></cac:AccountingCustomerParty>
  <cac:PaymentMeans><cbc:PaymentMeansCode>30</cbc:PaymentMeansCode></cac:PaymentMeans>
  <cac:PaymentTerms><cbc:Note>30 days net</cbc:Note></cac:PaymentTerms>
  <cac:AllowanceCharge>
    <cbc:ChargeIndicator>false</cbc:ChargeIndicator>
    <cbc:AllowanceChargeReason>Loyalty discount</cbc:AllowanceChargeReason>
    <cbc:Amount currencyID="EUR">{m(allowance)}</cbc:Amount>
    <cac:TaxCategory><cbc:ID>S</cbc:ID><cbc:Percent>21</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory>
  </cac:AllowanceCharge>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">{m(tax_total)}</cbc:TaxAmount>{sub}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">{m(total_lines)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">{m(excl)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">{m(incl)}</cbc:TaxInclusiveAmount>
    <cbc:AllowanceTotalAmount currencyID="EUR">{m(allowance)}</cbc:AllowanceTotalAmount>
    <cbc:PayableAmount currencyID="EUR">{m(incl)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
{chr(10).join(line_xml)}
</Invoice>
"""
open(os.path.join(out, "sample-peppol.xml"), "w", encoding="utf-8").write(peppol)
print("peppol", total_lines, excl, tax_total, incl)

# The same invoice with a deliberate VAT mistake, to show the consistency check.
wrong = (peppol.replace("SAMPLE-BE-2026-0412", "SAMPLE-BE-2026-0413")
         .replace("Sample invoice with made-up data, for demonstration only.", "Sample invoice with a deliberate VAT error, for demonstration only.")
         .replace(f'<cbc:TaxAmount currencyID="EUR">{m(taxes[21])}</cbc:TaxAmount>', '<cbc:TaxAmount currencyID="EUR">198.00</cbc:TaxAmount>'))
assert wrong != peppol
open(os.path.join(out, "sample-peppol-error.xml"), "w", encoding="utf-8").write(wrong)

# ---------- CII ----------
def cii(guideline, inv_id, date, lines, note, seller, buyer):
    items, base = [], {}
    total = 0
    for i, (name, q, u, p, vat) in enumerate(lines, 1):
        net = round(q * p, 2); total += net
        base.setdefault(vat, 0); base[vat] += net
        items.append(f"""    <ram:IncludedSupplyChainTradeLineItem>
      <ram:AssociatedDocumentLineDocument><ram:LineID>{i}</ram:LineID></ram:AssociatedDocumentLineDocument>
      <ram:SpecifiedTradeProduct><ram:SellerAssignedID>P-{i:03d}</ram:SellerAssignedID><ram:Name>{name}</ram:Name></ram:SpecifiedTradeProduct>
      <ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>{m(p)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
      <ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="{u}">{q}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
      <ram:SpecifiedLineTradeSettlement>
        <ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>{vat}</ram:RateApplicablePercent></ram:ApplicableTradeTax>
        <ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>{m(net)}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation>
      </ram:SpecifiedLineTradeSettlement>
    </ram:IncludedSupplyChainTradeLineItem>""")
    total = round(total, 2)
    tax = {k: round(v * k / 100, 2) for k, v in base.items()}
    tax_total = round(sum(tax.values()), 2)
    grand = round(total + tax_total, 2)
    trade_tax = "".join(f"""
      <ram:ApplicableTradeTax><ram:CalculatedAmount>{m(tax[k])}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode><ram:BasisAmount>{m(base[k])}</ram:BasisAmount><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>{k}</ram:RateApplicablePercent></ram:ApplicableTradeTax>""" for k in sorted(base))
    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100"
  xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"
  xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
  <rsm:ExchangedDocumentContext>
    <ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>{guideline}</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter>
  </rsm:ExchangedDocumentContext>
  <rsm:ExchangedDocument>
    <ram:ID>{inv_id}</ram:ID>
    <ram:TypeCode>380</ram:TypeCode>
    <ram:IssueDateTime><udt:DateTimeString format="102">{date.replace('-', '')}</udt:DateTimeString></ram:IssueDateTime>
    <ram:IncludedNote><ram:Content>{note}</ram:Content></ram:IncludedNote>
  </rsm:ExchangedDocument>
  <rsm:SupplyChainTradeTransaction>
{chr(10).join(items)}
    <ram:ApplicableHeaderTradeAgreement>
      <ram:BuyerReference>04011000-12345-03</ram:BuyerReference>
{seller}
{buyer}
    </ram:ApplicableHeaderTradeAgreement>
    <ram:ApplicableHeaderTradeDelivery/>
    <ram:ApplicableHeaderTradeSettlement>
      <ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>{trade_tax}
      <ram:SpecifiedTradePaymentTerms><ram:Description>Zahlbar innerhalb von 14 Tagen</ram:Description><ram:DueDateDateTime><udt:DateTimeString format="102">20261230</udt:DateTimeString></ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>
      <ram:SpecifiedTradeSettlementHeaderMonetarySummation>
        <ram:LineTotalAmount>{m(total)}</ram:LineTotalAmount>
        <ram:TaxBasisTotalAmount>{m(total)}</ram:TaxBasisTotalAmount>
        <ram:TaxTotalAmount currencyID="EUR">{m(tax_total)}</ram:TaxTotalAmount>
        <ram:GrandTotalAmount>{m(grand)}</ram:GrandTotalAmount>
        <ram:DuePayableAmount>{m(grand)}</ram:DuePayableAmount>
      </ram:SpecifiedTradeSettlementHeaderMonetarySummation>
    </ram:ApplicableHeaderTradeSettlement>
  </rsm:SupplyChainTradeTransaction>
</rsm:CrossIndustryInvoice>
"""
    return xml, total, tax_total, grand

DE_SELLER = """      <ram:SellerTradeParty>
        <ram:Name>Muster Werkstatt GmbH</ram:Name>
        <ram:DefinedTradeContact><ram:PersonName>Erika Beispiel</ram:PersonName><ram:EmailURIUniversalCommunication><ram:URIID>rechnung@muster-werkstatt.invalid</ram:URIID></ram:EmailURIUniversalCommunication></ram:DefinedTradeContact>
        <ram:PostalTradeAddress><ram:PostcodeCode>10115</ram:PostcodeCode><ram:LineOne>Beispielstrasse 5</ram:LineOne><ram:CityName>Berlin</ram:CityName><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">DE000000000</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>"""
DE_BUYER = """      <ram:BuyerTradeParty>
        <ram:Name>Stadtverwaltung Beispielstadt</ram:Name>
        <ram:PostalTradeAddress><ram:PostcodeCode>20095</ram:PostcodeCode><ram:LineOne>Rathausplatz 1</ram:LineOne><ram:CityName>Hamburg</ram:CityName><ram:CountryID>DE</ram:CountryID></ram:PostalTradeAddress>
      </ram:BuyerTradeParty>"""
FR_SELLER = """      <ram:SellerTradeParty>
        <ram:Name>Studio Exemple SARL</ram:Name>
        <ram:PostalTradeAddress><ram:PostcodeCode>69001</ram:PostcodeCode><ram:LineOne>1 rue de l'Exemple</ram:LineOne><ram:CityName>Lyon</ram:CityName><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>
        <ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">FR00000000000</ram:ID></ram:SpecifiedTaxRegistration>
      </ram:SellerTradeParty>"""
FR_BUYER = """      <ram:BuyerTradeParty>
        <ram:Name>Client Demo SAS</ram:Name>
        <ram:PostalTradeAddress><ram:PostcodeCode>75001</ram:PostcodeCode><ram:LineOne>2 avenue de la Demo</ram:LineOne><ram:CityName>Paris</ram:CityName><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>
      </ram:BuyerTradeParty>"""

xr, *t1 = cii("urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0", "SAMPLE-DE-2026-117", "2026-12-16",
              [("Reparatur Heizungsanlage", 3.5, "HUR", 68.00, 19), ("Ersatzteil Ventil", 2, "C62", 24.90, 19)],
              "Beispielrechnung mit erfundenen Daten, nur zur Demonstration.", DE_SELLER, DE_BUYER)
open(os.path.join(out, "sample-xrechnung-cii.xml"), "w", encoding="utf-8").write(xr)
print("xrechnung", t1)

fx, *t2 = cii("urn:cen.eu:en16931:2017", "SAMPLE-FX-2026-0031", "2026-12-17",
              [("Atelier photo (demi-journee)", 1, "C62", 350.00, 20), ("Tirages A3", 12, "C62", 8.50, 20), ("Livre d'art", 1, "C62", 42.00, 5.5)],
              "Exemple de facture avec des donnees fictives, pour demonstration uniquement.", FR_SELLER, FR_BUYER)

# ---------- ZUGFeRD / Factur-X PDF with the CII embedded ----------
xml_bytes = fx.encode("utf-8")
comp = zlib.compress(xml_bytes)
text_lines = [
    "SAMPLE INVOICE - FICTIONAL DATA - FOR DEMONSTRATION ONLY",
    "",
    "Studio Exemple SARL  ->  Client Demo SAS",
    "Invoice SAMPLE-FX-2026-0031   Date 2026-12-17",
    "",
    "Atelier photo (demi-journee)     1 x 350.00   20%",
    "Tirages A3                      12 x   8.50   20%",
    "Livre d'art                      1 x  42.00  5.5%",
    "",
    f"Net total {t2[0]:.2f} EUR   VAT {t2[1]:.2f} EUR   Total {t2[2]:.2f} EUR",
    "",
    "This PDF carries a Factur-X / ZUGFeRD XML file (factur-x.xml).",
]
content = "BT /F1 12 Tf 56 780 Td 16 TL\n" + "".join(f"({l.replace('(', '[').replace(')', ']')}) Tj T*\n" for l in text_lines) + "ET\n"
cbytes = content.encode("latin-1")
objs = {
    1: b"<< /Type /Catalog /Pages 2 0 R /Names << /EmbeddedFiles << /Names [(factur-x.xml) 5 0 R] >> >> /AF [5 0 R] >>",
    2: b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    3: b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 6 0 R >> >> >>",
    4: b"<< /Length " + str(len(cbytes)).encode() + b" >>\nstream\n" + cbytes + b"\nendstream",
    5: b"<< /Type /Filespec /F (factur-x.xml) /UF (factur-x.xml) /AFRelationship /Alternative /Desc (Factur-X invoice) /EF << /F 7 0 R /UF 7 0 R >> >>",
    6: b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    7: b"<< /Type /EmbeddedFile /Subtype /text#2Fxml /Filter /FlateDecode /Length " + str(len(comp)).encode() + b" /Params << /Size " + str(len(xml_bytes)).encode() + b" >> >>\nstream\n" + comp + b"\nendstream",
}
pdf = bytearray(b"%PDF-1.7\n%\xe2\xe3\xcf\xd3\n")
offsets = {}
for n in sorted(objs):
    offsets[n] = len(pdf)
    pdf += f"{n} 0 obj\n".encode() + objs[n] + b"\nendobj\n"
xref = len(pdf)
pdf += f"xref\n0 {len(objs)+1}\n0000000000 65535 f \n".encode()
for n in sorted(objs):
    pdf += f"{offsets[n]:010d} 00000 n \n".encode()
pdf += f"trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
open(os.path.join(out, "sample-zugferd.pdf"), "wb").write(pdf)
print("zugferd", t2, len(pdf))
