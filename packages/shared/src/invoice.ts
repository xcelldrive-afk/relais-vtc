/**
 * Factures : décomposition HT/TVA depuis le TTC, et fichier Factur-X (profil MINIMUM) joint au PDF.
 * Les montants sont en centimes ; le prix figé d'une course est TTC.
 */

/** HT = arrondi(TTC × 10000 / (10000 + taux)), TVA = TTC − HT. Taux inconnu ou nul : pas de TVA. */
export function splitTtc(ttcCents: number, vatBp: number | null): { htCents: number; vatCents: number } {
  if (!vatBp) return { htCents: ttcCents, vatCents: 0 };
  const htCents = Math.round((ttcCents * 10000) / (10000 + vatBp));
  return { htCents, vatCents: ttcCents - htCents };
}

export type FacturXInput = {
  number: string;
  issuedAt: Date;
  sellerName: string;
  sellerSiret: string | null;
  sellerVat: string | null;
  buyerName: string;
  htCents: number;
  vatCents: number;
  ttcCents: number;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const amount = (cents: number) => (cents / 100).toFixed(2);

/** Date du jour à Paris, au format AAAAMMJJ (format 102). */
function parisDay(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  return parts.replace(/-/g, "");
}

/** XML CrossIndustryInvoice, profil Factur-X MINIMUM. N'ajoute jamais un identifiant absent. */
export function facturXMinimum(i: FacturXInput): string {
  const legal = i.sellerSiret ? `<ram:SpecifiedLegalOrganization><ram:ID schemeID="0002">${esc(i.sellerSiret.slice(0, 9))}</ram:ID></ram:SpecifiedLegalOrganization>` : "";
  const vat = i.sellerVat ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${esc(i.sellerVat)}</ram:ID></ram:SpecifiedTaxRegistration>` : "";
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">',
    "<rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:factur-x.eu:1p0:minimum</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>",
    `<rsm:ExchangedDocument><ram:ID>${esc(i.number)}</ram:ID><ram:TypeCode>380</ram:TypeCode><ram:IssueDateTime><udt:DateTimeString format="102">${parisDay(i.issuedAt)}</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument>`,
    "<rsm:SupplyChainTradeTransaction>",
    "<ram:ApplicableHeaderTradeAgreement>",
    `<ram:SellerTradeParty><ram:Name>${esc(i.sellerName)}</ram:Name>${legal}<ram:PostalTradeAddress><ram:CountryID>FR</ram:CountryID></ram:PostalTradeAddress>${vat}</ram:SellerTradeParty>`,
    `<ram:BuyerTradeParty><ram:Name>${esc(i.buyerName)}</ram:Name></ram:BuyerTradeParty>`,
    "</ram:ApplicableHeaderTradeAgreement>",
    "<ram:ApplicableHeaderTradeDelivery/>",
    "<ram:ApplicableHeaderTradeSettlement>",
    "<ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>",
    "<ram:SpecifiedTradeSettlementHeaderMonetarySummation>",
    `<ram:TaxBasisTotalAmount>${amount(i.htCents)}</ram:TaxBasisTotalAmount>`,
    `<ram:TaxTotalAmount currencyID="EUR">${amount(i.vatCents)}</ram:TaxTotalAmount>`,
    `<ram:GrandTotalAmount>${amount(i.ttcCents)}</ram:GrandTotalAmount>`,
    `<ram:DuePayableAmount>${amount(i.ttcCents)}</ram:DuePayableAmount>`,
    "</ram:SpecifiedTradeSettlementHeaderMonetarySummation>",
    "</ram:ApplicableHeaderTradeSettlement>",
    "</rsm:SupplyChainTradeTransaction>",
    "</rsm:CrossIndustryInvoice>",
  ].join("\n");
}
