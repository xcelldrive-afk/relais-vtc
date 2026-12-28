import { expect, it } from "vitest";
import { freeState, missingForIssue, parseFree, FreeDocumentError, type FreeDocument, type FreeInput } from "./free";
import { logoType, parseLetterhead, sellerLines, LetterheadError, type Seller } from "./letterhead";
import { FRANCHISE, freePaper, ridePaper, TEST_WARNING } from "./paper";
import { buildDocumentPdf, buildFreePdf } from "./pdf";
import type { DocumentPdfData } from "./layout";

const seller: Seller = {
  name: "Atlantique Prestige", address: "1 rue Exemple, 44000 Nantes", siret: "12345678900011", vatRegime: "assujetti", vatNumber: "FR12123456789", vtcRegistry: "EVTC044000001",
  legalForm: "SASU", ownerName: null, capital: "1 000 €", rcs: null, phone: "0240000000", email: null, website: null, iban: "FR7630006000011234567890189", footer: null,
};
const doc = (o: Partial<FreeDocument> = {}): FreeDocument => ({
  id: "x", kind: "facture", number: "FA-2026-00001", clientId: null, bookingId: null, sourceId: null, clientName: "Hôtel Exemple", clientAddress: "2 rue Exemple", clientPro: true, clientSiret: "123456789",
  clientVat: null, orderRef: null, serviceOn: "2026-12-20", lines: [{ label: "Transfert", qty: 200, unit: 5500, vat: 1000 }], validDays: 30, dueDays: 30, note: null, htCents: 10000, vatCents: 1000, ttcCents: 11000,
  seller, testMode: true, shareToken: "t", issuedAt: new Date("2026-12-25T10:00:00Z"), paidOn: null, acceptedAt: null, acceptedName: null, createdAt: new Date(), ...o,
});

it("facture : montants, dates et mentions, sans rien inventer", () => {
  const p = freePaper(doc(), seller, null);
  expect(p.lines[0]).toMatchObject({ qty: "2", vat: "10 %" });
  expect(p.totals.map((t) => t.value.replace(/\s/g, " "))).toEqual(["100,00 €", "10,00 €", "110,00 €"]);
  expect(p.meta).toContainEqual(["Prestation", "20/12/2026"]);
  expect(p.warning).toBe(TEST_WARNING);
  expect(p.mentions.join(" ")).toContain("40 €");
  expect(p.mentions).not.toContain(FRANCHISE);
  expect(sellerLines(seller).lines).toEqual(["SASU au capital de 1 000 €", "1 rue Exemple, 44000 Nantes", "0240000000"]);
});

it("les 40 € ne sont jamais réclamés à un particulier, et la franchise s'imprime", () => {
  const p = freePaper(doc({ clientPro: false }), { ...seller, vatRegime: "franchise" }, null);
  expect(p.mentions.join(" ")).not.toContain("40 €");
  expect(p.mentions[0]).toBe(FRANCHISE);
});

it("état : devis expiré ou accepté, facture en retard, payée ou annulée", () => {
  const now = new Date("2027-02-10T10:00:00Z");
  expect(freeState(doc({ number: null }), false, now)).toBe("brouillon");
  expect(freeState(doc({ kind: "devis" }), false, now)).toBe("expire");
  expect(freeState(doc({ kind: "devis", acceptedAt: now }), false, now)).toBe("accepte");
  expect(freeState(doc(), false, now)).toBe("retard");
  expect(freeState(doc({ paidOn: "2027-01-02" }), false, now)).toBe("payee");
  expect(freeState(doc({ paidOn: "2027-01-02" }), true, now)).toBe("annulee");
});

const input: FreeInput = { kind: "devis", clientId: "", bookingId: "", clientName: " Hôtel  Exemple ", clientAddress: "", clientPro: false, clientSiret: "abc", clientVat: "", orderRef: "", serviceOn: "", lines: [{ label: "Transfert", qty: 100, unit: 5000, vat: 1000 }], validDays: 30, dueDays: 0, note: "" };
const reason = (i: Partial<FreeInput>) => { try { parseFree({ ...input, ...i }); return null; } catch (e) { return (e as FreeDocumentError).reason; } };
it("saisie : un prix illisible est refusé, jamais lu comme zéro ; le SIRET ne compte que pour un professionnel", () => {
  expect(parseFree(input)).toMatchObject({ clientName: "Hôtel Exemple", clientSiret: "" });
  expect(reason({ lines: [{ label: "Transfert", qty: 100, unit: NaN, vat: 1000 }] })).toBe("lines");
  expect(reason({ clientPro: true })).toBe("siret");
  expect(reason({ clientName: "" })).toBe("client");
  expect(reason({ serviceOn: "2026-13-40" })).toBe("date");
});

it("en-tête : mentions obligatoires selon la forme, IBAN contrôlé, type du logo lu dans le fichier", () => {
  const field = (i: Record<string, string>) => { try { parseLetterhead(i); return null; } catch (e) { return (e as LetterheadError).field; } };
  expect(field({ legalForm: "EI" })).toBe("ownerName");
  expect(field({ legalForm: "SASU" })).toBe("capital");
  expect(field({ legalForm: "EI", ownerName: "Karim Exemple", iban: "FR7630006000011234567890180" })).toBe("iban");
  expect(parseLetterhead({ legalForm: "EI", ownerName: "Karim Exemple", capital: "1", website: "https://exemple.test/" })).toMatchObject({ capital: null, website: "exemple.test" });
  expect(missingForIssue({ ...seller, legalForm: null, siret: null })).toEqual(["ton SIRET", "ta forme juridique"]);
  expect(logoType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
});

it("PDF : Factur-X seulement sur une facture émise ; un logo abîmé n'empêche pas le document", async () => {
  const names = (b: Uint8Array) => (new TextDecoder("latin1").decode(b).includes("EmbeddedFile") ? ["factur-x.xml"] : []);
  expect(names(await buildFreePdf(doc(), seller, { bytes: new Uint8Array([1, 2, 3]), type: "image/png" }))).toEqual(["factur-x.xml"]);
  expect(names(await buildFreePdf(doc({ number: null, issuedAt: null }), seller, null))).toEqual([]);
  expect(names(await buildFreePdf(doc({ kind: "devis" }), seller, null))).toEqual([]);
});

it("document de course : même en-tête, et taux inconnu laissé à compléter", async () => {
  const d: DocumentPdfData = {
    kind: "facture", title: "Facture de transport", number: "FA-1", issuedAt: new Date(), amountCents: 5000, vatBp: null, testMode: true, recipient: "Claire Exemple", seller: seller as never,
    booking: { reference: "RV-1", bookedAt: new Date(), pickupAddress: "Gare", dropoffAddress: "Aéroport", pickupAt: new Date(), passengers: 1 }, vehicle: { label: null, plate: null },
  };
  const p = ridePaper(d, seller, null);
  expect(p.lines[0]).toMatchObject({ vat: "à compléter", unitHt: "à compléter" });
  expect(p.totals[0]!.value).toBe("à compléter");
  expect(ridePaper({ ...d, vatBp: 1000 }, seller, null).totals.at(-1)!.value).toContain("50,00");
  expect((await buildDocumentPdf(d, { seller, logo: null })).length).toBeGreaterThan(1000);
});

it("facture de course : lignes et client figés, SIREN, 40 € seulement pour une entreprise", () => {
  const ride: DocumentPdfData = {
    kind: "facture", title: "Facture de transport", number: "FA-2026-00001", issuedAt: new Date("2026-12-28T10:00:00Z"), amountCents: 8000, vatBp: 1000, testMode: false, recipient: "Société Fictive", seller,
    booking: { reference: "RV-1", bookedAt: new Date(), pickupAddress: "A", dropoffAddress: "B", pickupAt: new Date("2026-12-28T09:00:00Z"), passengers: 1 }, vehicle: { label: null, plate: null },
    details: { recipient: { name: "Société Fictive", contact: "Client Fictif", address: "9 rue Exemple", siret: "732829320" }, lines: [{ label: "Transport", qty: 100, unit: 5000 }, { label: "Siège enfant", qty: 200, unit: 500 }, { label: "Attente", qty: 200, unit: 1000 }] },
  };
  const p = ridePaper(ride, seller, null);
  expect(p.warning).toBeNull();
  expect(p.lines.map((l) => [l.label, l.qty])).toEqual([["Transport", "1"], ["Siège enfant", "2"], ["Attente", "2"]]);
  expect(p.totals.at(-1)!.value.replace(/\s/g, " ")).toBe("80,00 €");
  expect(p.totals[0]!.value.replace(/\s/g, " ")).toBe("72,73 €");
  expect(p.client.lines).toEqual(["Société Fictive", "À l'attention de Client Fictif", "9 rue Exemple", "SIREN 732829320"]);
  expect(p.mentions.join(" ")).toContain("40 €");
  expect(ridePaper({ ...ride, details: { recipient: { name: "Client Fictif" }, lines: null } }, seller, null).mentions.join(" ")).not.toContain("40 €");
});
