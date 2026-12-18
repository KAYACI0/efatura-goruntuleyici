# Generates fictional sample UBL-TR invoices for the demo. All names and numbers are made up.
import base64, sys, os
out = sys.argv[1]

XSLT = r'''<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"
  xmlns:inv="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  exclude-result-prefixes="cac cbc inv">
  <xsl:output method="html" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html><head><title>Fatura</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;font-size:12px;color:#111;margin:24px}
      h1{font-size:20px;margin:0 0 4px} .box{border:1px solid #999;padding:8px;margin:6px 0}
      table{border-collapse:collapse;width:100%} td,th{border:1px solid #999;padding:4px 6px}
      th{background:#eee} .r{text-align:right} .demo{color:#a00;font-weight:bold}
      .grid{display:flex;gap:12px} .grid .box{flex:1}
    </style></head><body>
      <p class="demo">ÖRNEK FATURA - GERÇEK DEĞİLDİR</p>
      <h1><xsl:value-of select="//cbc:ProfileID"/> / <xsl:value-of select="//cbc:InvoiceTypeCode"/></h1>
      <div class="grid">
        <div class="box"><b>SATICI</b><br/>
          <xsl:value-of select="//cac:AccountingSupplierParty/cac:Party/cac:PartyName/cbc:Name"/><br/>
          VKN: <xsl:value-of select="//cac:AccountingSupplierParty/cac:Party/cac:PartyIdentification/cbc:ID[@schemeID='VKN']"/><br/>
          V.D.: <xsl:value-of select="//cac:AccountingSupplierParty/cac:Party/cac:PartyTaxScheme/cac:TaxScheme/cbc:Name"/></div>
        <div class="box"><b>SAYIN</b><br/>
          <xsl:value-of select="//cac:AccountingCustomerParty/cac:Party/cac:PartyName/cbc:Name"/>
          <xsl:value-of select="//cac:AccountingCustomerParty/cac:Party/cac:Person/cbc:FirstName"/><xsl:text> </xsl:text>
          <xsl:value-of select="//cac:AccountingCustomerParty/cac:Party/cac:Person/cbc:FamilyName"/><br/>
          <xsl:value-of select="//cac:AccountingCustomerParty/cac:Party/cac:PartyIdentification/cbc:ID/@schemeID"/>:
          <xsl:value-of select="//cac:AccountingCustomerParty/cac:Party/cac:PartyIdentification/cbc:ID"/></div>
        <div class="box">Fatura No: <b><xsl:value-of select="/inv:Invoice/cbc:ID"/></b><br/>
          Tarih: <xsl:value-of select="/inv:Invoice/cbc:IssueDate"/><br/>
          ETTN: <xsl:value-of select="/inv:Invoice/cbc:UUID"/></div>
      </div>
      <table><tr><th>Sıra</th><th>Mal/Hizmet</th><th>Miktar</th><th>Birim Fiyat</th><th>KDV %</th><th>Tutar</th></tr>
        <xsl:for-each select="//cac:InvoiceLine">
          <tr><td><xsl:value-of select="cbc:ID"/></td><td><xsl:value-of select="cac:Item/cbc:Name"/></td>
          <td class="r"><xsl:value-of select="cbc:InvoicedQuantity"/></td>
          <td class="r"><xsl:value-of select="format-number(cac:Price/cbc:PriceAmount,'#,##0.00')"/></td>
          <td class="r"><xsl:value-of select="cac:TaxTotal/cac:TaxSubtotal/cbc:Percent"/></td>
          <td class="r"><xsl:value-of select="format-number(cbc:LineExtensionAmount,'#,##0.00')"/></td></tr>
        </xsl:for-each>
      </table>
      <table style="width:40%;margin-left:60%;margin-top:8px">
        <tr><th>Mal Hizmet Toplam</th><td class="r"><xsl:value-of select="format-number(//cac:LegalMonetaryTotal/cbc:LineExtensionAmount,'#,##0.00')"/></td></tr>
        <tr><th>Hesaplanan KDV</th><td class="r"><xsl:value-of select="format-number(/inv:Invoice/cac:TaxTotal/cbc:TaxAmount,'#,##0.00')"/></td></tr>
        <tr><th>Ödenecek Tutar</th><td class="r"><b><xsl:value-of select="format-number(//cac:LegalMonetaryTotal/cbc:PayableAmount,'#,##0.00')"/>
          <xsl:text> </xsl:text><xsl:value-of select="/inv:Invoice/cbc:DocumentCurrencyCode"/></b></td></tr>
      </table>
      <xsl:for-each select="/inv:Invoice/cbc:Note"><p><xsl:value-of select="."/></p></xsl:for-each>
    </body></html>
  </xsl:template>
</xsl:stylesheet>
'''
XSLT_B64 = base64.b64encode(XSLT.encode('utf-8')).decode()

def money(v): return f"{v:.2f}"

def party(tag, p):
    if p.get('person'):
        fn, ln = p['person']
        name = f"<cac:Person><cbc:FirstName>{fn}</cbc:FirstName><cbc:FamilyName>{ln}</cbc:FamilyName></cac:Person>"
        pname = ""
    else:
        name = ""
        pname = f"<cac:PartyName><cbc:Name>{p['name']}</cbc:Name></cac:PartyName>"
    tax = f"<cac:PartyTaxScheme><cac:TaxScheme><cbc:Name>{p['vd']}</cbc:Name></cac:TaxScheme></cac:PartyTaxScheme>" if p.get('vd') else ""
    return f"""<cac:{tag}><cac:Party>
      <cbc:WebsiteURI>{p.get('web','')}</cbc:WebsiteURI>
      <cac:PartyIdentification><cbc:ID schemeID="{p['scheme']}">{p['id']}</cbc:ID></cac:PartyIdentification>
      {pname}
      <cac:PostalAddress><cbc:StreetName>{p['street']}</cbc:StreetName><cbc:BuildingNumber>{p['no']}</cbc:BuildingNumber>
        <cbc:CitySubdivisionName>{p['ilce']}</cbc:CitySubdivisionName><cbc:CityName>{p['il']}</cbc:CityName><cbc:PostalZone>{p['pk']}</cbc:PostalZone>
        <cac:Country><cbc:Name>Türkiye</cbc:Name></cac:Country></cac:PostalAddress>
      {tax}
      <cac:Contact><cbc:Telephone>{p.get('tel','')}</cbc:Telephone><cbc:ElectronicMail>{p.get('mail','')}</cbc:ElectronicMail></cac:Contact>
      {name}
    </cac:Party></cac:{tag}>"""

def invoice(fname, no, uuid, date, time, profile, typ, sup, cus, lines, notes, extra_refs=""):
    line_xml = []
    subtotals = {}
    lines_total = 0.0
    disc_total = 0.0
    for i, (name, qty, unit, price, vat, disc) in enumerate(lines, 1):
        gross = round(qty * price, 2)
        net = round(gross - disc, 2)
        tax = round(net * vat / 100, 2)
        lines_total += net; disc_total += disc
        st = subtotals.setdefault(vat, [0.0, 0.0]); st[0] += net; st[1] += tax
        allow = f"""<cac:AllowanceCharge><cbc:ChargeIndicator>false</cbc:ChargeIndicator><cbc:MultiplierFactorNumeric>{disc/gross:.4f}</cbc:MultiplierFactorNumeric>
          <cbc:Amount currencyID="TRY">{money(disc)}</cbc:Amount><cbc:BaseAmount currencyID="TRY">{money(gross)}</cbc:BaseAmount></cac:AllowanceCharge>""" if disc else ""
        line_xml.append(f"""<cac:InvoiceLine>
      <cbc:ID>{i}</cbc:ID>
      <cbc:InvoicedQuantity unitCode="{unit}">{qty}</cbc:InvoicedQuantity>
      <cbc:LineExtensionAmount currencyID="TRY">{money(net)}</cbc:LineExtensionAmount>
      {allow}
      <cac:TaxTotal><cbc:TaxAmount currencyID="TRY">{money(tax)}</cbc:TaxAmount>
        <cac:TaxSubtotal><cbc:TaxableAmount currencyID="TRY">{money(net)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="TRY">{money(tax)}</cbc:TaxAmount><cbc:Percent>{vat}</cbc:Percent>
          <cac:TaxCategory><cac:TaxScheme><cbc:Name>KDV</cbc:Name><cbc:TaxTypeCode>0015</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>
      <cac:Item><cbc:Name>{name}</cbc:Name><cac:SellersItemIdentification><cbc:ID>KOD-{i:03d}</cbc:ID></cac:SellersItemIdentification></cac:Item>
      <cac:Price><cbc:PriceAmount currencyID="TRY">{money(price)}</cbc:PriceAmount></cac:Price>
    </cac:InvoiceLine>""")
    tax_total = round(sum(v[1] for v in subtotals.values()), 2)
    sub_xml = "".join(f"""<cac:TaxSubtotal><cbc:TaxableAmount currencyID="TRY">{money(v[0])}</cbc:TaxableAmount><cbc:TaxAmount currencyID="TRY">{money(v[1])}</cbc:TaxAmount><cbc:Percent>{k}</cbc:Percent>
        <cac:TaxCategory><cac:TaxScheme><cbc:Name>KDV</cbc:Name><cbc:TaxTypeCode>0015</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>""" for k, v in sorted(subtotals.items()))
    lines_total = round(lines_total, 2)
    payable = round(lines_total + tax_total, 2)
    note_xml = "".join(f"<cbc:Note>{n}</cbc:Note>" for n in notes)
    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"
  xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>{profile}</cbc:ProfileID>
  <cbc:ID>{no}</cbc:ID>
  <cbc:CopyIndicator>false</cbc:CopyIndicator>
  <cbc:UUID>{uuid}</cbc:UUID>
  <cbc:IssueDate>{date}</cbc:IssueDate>
  <cbc:IssueTime>{time}</cbc:IssueTime>
  <cbc:InvoiceTypeCode>{typ}</cbc:InvoiceTypeCode>
  {note_xml}
  <cbc:DocumentCurrencyCode>TRY</cbc:DocumentCurrencyCode>
  <cbc:LineCountNumeric>{len(lines)}</cbc:LineCountNumeric>
  {extra_refs}
  <cac:AdditionalDocumentReference>
    <cbc:ID>{uuid}</cbc:ID><cbc:IssueDate>{date}</cbc:IssueDate><cbc:DocumentType>XSLT</cbc:DocumentType>
    <cac:Attachment><cbc:EmbeddedDocumentBinaryObject characterSetCode="UTF-8" encodingCode="Base64" filename="ornek.xslt" mimeCode="application/xml">{XSLT_B64}</cbc:EmbeddedDocumentBinaryObject></cac:Attachment>
  </cac:AdditionalDocumentReference>
  {party('AccountingSupplierParty', sup)}
  {party('AccountingCustomerParty', cus)}
  <cac:PaymentMeans><cbc:PaymentMeansCode>42</cbc:PaymentMeansCode><cbc:PaymentDueDate>{date}</cbc:PaymentDueDate></cac:PaymentMeans>
  <cac:TaxTotal><cbc:TaxAmount currencyID="TRY">{money(tax_total)}</cbc:TaxAmount>{sub_xml}</cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="TRY">{money(lines_total)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="TRY">{money(lines_total)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="TRY">{money(payable)}</cbc:TaxInclusiveAmount>
    <cbc:AllowanceTotalAmount currencyID="TRY">{money(disc_total)}</cbc:AllowanceTotalAmount>
    <cbc:PayableAmount currencyID="TRY">{money(payable)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  {''.join(line_xml)}
</Invoice>
"""
    open(os.path.join(out, fname), 'w', encoding='utf-8').write(xml)
    return payable, tax_total

seller = dict(name="Örnek Yazılım A.Ş.", scheme="VKN", id="1234567890", vd="Örnek Vergi Dairesi", street="Deneme Caddesi", no="1", ilce="Merkez", il="Ankara", pk="06000", tel="0312 000 00 00", mail="fatura@ornek.invalid", web="ornek.invalid")
buyer = dict(name="Deneme Ticaret Ltd. Şti.", scheme="VKN", id="9876543210", vd="Deneme Vergi Dairesi", street="Test Sokak", no="12", ilce="Merkez", il="İzmir", pk="35000", mail="muhasebe@deneme.invalid")
person = dict(person=("Ayşe", "Örnekoğlu"), scheme="TCKN", id="11111111110", street="Örnek Mahallesi Kuş Sokak", no="7", ilce="Merkez", il="Bursa", pk="16000")

print(invoice("ornek-e-fatura.xml", "ORN2026000000001", "6f1c2a7e-0b3d-4c5a-9e8f-1a2b3c4d5e6f", "2026-12-15", "10:24:00", "TICARIFATURA", "SATIS", seller, buyer,
  [("Yazılım lisansı (yıllık)", 3, "C62", 4500.00, 20, 1350.00), ("Kurulum ve eğitim hizmeti", 6, "HUR", 1250.00, 20, 0), ("Teknik kitap", 2, "C62", 480.00, 10, 0)],
  ["Bu fatura demo amaçlı oluşturulmuş örnek bir belgedir.", "Ödeme vadesi 30 gündür."]))
print(invoice("ornek-e-arsiv.xml", "ORA2026000000042", "2d9e4b1c-7a60-4f3e-8c21-6b5a4c3d2e1f", "2026-12-17", "18:05:31", "EARSIVFATURA", "SATIS", seller, person,
  [("Kablosuz klavye", 1, "C62", 899.90, 20, 0), ("Kargo", 1, "C62", 75.00, 20, 0)],
  ["Bu fatura demo amaçlı oluşturulmuş örnek bir belgedir.", "Gönderim Şekli: ELEKTRONIK"]))
print(invoice("ornek-iade.xml", "DNM2026000000007", "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d", "2026-12-18", "09:12:00", "TEMELFATURA", "IADE", buyer, seller,
  [("Yazılım lisansı (yıllık) iadesi", 1, "C62", 4050.00, 20, 0)],
  ["Bu fatura demo amaçlı oluşturulmuş örnek bir belgedir."],
  extra_refs='<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>ORN2026000000001</cbc:ID><cbc:IssueDate>2026-12-15</cbc:IssueDate><cbc:DocumentTypeCode>IADE</cbc:DocumentTypeCode></cac:InvoiceDocumentReference></cac:BillingReference>'))
