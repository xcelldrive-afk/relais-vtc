import { afterEach, beforeEach, expect, it, vi } from "vitest";

const owner = vi.fn();
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner }));
const { bookingEmailsReady, composeBookingEmail, composeSeriesEmail, flushBookingEmails, plain } = await import("./booking-emails");

const row = {
  id: 7, kind: "client_received" as const, to_email: "client@example.test", to_name: "Gagnez sur http://pirate.test", company: "Fictif VTC", reference: "RV-2026-000001",
  booking_id: "b1", tracking_token: "jeton-prive", pickup_at: "2026-12-28T13:30:00Z", pickup_address: "12 rue des Lilas, Nantes", dropoff_address: "Aéroport", total_cents: "7000",
};
const site = "https://relais.example";
const on = () => { vi.stubEnv("BREVO_API_KEY", "cle"); vi.stubEnv("NOTIFY_FROM_EMAIL", "courses@relais.example"); vi.stubEnv("NEXT_PUBLIC_SITE_URL", `${site}/`); vi.stubEnv("RELAIS_PILOT", "0"); };
beforeEach(() => owner.mockReset().mockResolvedValue([]));
afterEach(() => vi.unstubAllEnvs());

it("sans clé, sans adresse du site ou sur le pilote : rien n'est lu ni envoyé", async () => {
  for (const [k, v] of [["BREVO_API_KEY", ""], ["NOTIFY_FROM_EMAIL", ""], ["NEXT_PUBLIC_SITE_URL", ""], ["RELAIS_PILOT", "1"]] as const) {
    on(); vi.stubEnv(k, v);
    expect(bookingEmailsReady(), k).toBe(false);
    expect(await flushBookingEmails()).toBe(0);
  }
  expect(owner).not.toHaveBeenCalled();
});

it("client : trajet, prix, lien privé, et la demande n'est pas annoncée comme confirmée", () => {
  const m = composeBookingEmail(row, site);
  for (const part of [m.text, m.html]) {
    for (const t of ["12 rue des Lilas", "Lundi 28 décembre 2026", "14:30", "70,00", "RV-2026-000001", `${site}/suivi/jeton-prive`, "pas encore confirmée"]) expect(part.replaceAll("&#39;", "'")).toContain(t);
    expect(part).not.toContain("pirate");
  }
});

it("chauffeur : jamais les adresses du client ni son lien de suivi", () => {
  const m = composeBookingEmail({ ...row, kind: "driver_request" }, site);
  for (const part of [m.text, m.html]) {
    for (const t of ["Lilas", "Aéroport", "jeton-prive"]) expect(part).not.toContain(t);
    expect(part).toContain(`${site}/espace/courses/b1`);
  }
});

it("un texte saisi ne devient ni lien ni balise", () => {
  expect(plain("Voir https://pirate.test/x")).toBe("Voir pirate test/x");
  expect(plain("12 bis av. J. Jaurès, 44000 Nantes")).toBe("12 bis av. J. Jaurès, 44000 Nantes");
  expect(composeBookingEmail({ ...row, pickup_address: "<img src=x>" }, site).html).not.toContain("<img");
});

it("un message accepté est noté envoyé, un échec reste dans la file, sans adresse dans le journal", async () => {
  on();
  owner.mockResolvedValueOnce([row, { ...row, id: 8 }]).mockResolvedValue([]);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const fetchFn = vi.fn().mockResolvedValueOnce(new Response("non", { status: 500 })).mockResolvedValueOnce(new Response("{}", { status: 201 }));
  expect(await flushBookingEmails({ fetchFn })).toBe(1);
  expect(owner.mock.calls.slice(1).map((c) => c[1])).toEqual([8]);
  expect(JSON.parse(fetchFn.mock.calls[0]![1].body).messageVersions).toEqual([{ to: [{ email: "client@example.test", name: "client@example.test" }] }]);
  expect(JSON.stringify(log.mock.calls)).not.toContain("client@");
  log.mockRestore();
});

it("sans réponse : le client voit que sa demande reste valable et ce que change un autre choix", () => {
  const m = composeBookingEmail({ ...row, kind: "client_alternatives" }, site);
  for (const t of ["reste valable", "première demande sera alors annulée", `${site}/suivi/jeton-prive`]) expect(m.text).toContain(t);
});
it("facture disponible : lien de suivi, montant dû, vouvoiement", () => {
  const m = composeBookingEmail({ ...row, kind: "client_invoice" }, site);
  expect(m.subject).toBe("Votre facture est disponible");
  expect(m.text).toContain("Voir ma facture : ");
  expect(m.text).toContain("/suivi/");
});
it("problème signalé : aucun prix, le message reste dans l'appli", () => {
  const d = composeBookingEmail({ ...row, kind: "driver_issue" }, site), c = composeBookingEmail({ ...row, kind: "client_issue_answer" }, site);
  expect(d.text).toContain(`${site}/espace/courses/b1`);
  expect(d.text).not.toContain("jeton-prive");
  expect(c.text).toContain(`${site}/suivi/jeton-prive`);
  for (const m of [d, c]) expect(m.text).not.toContain("70,00");
});

it("trajets répétés : un seul e-mail, chaque date avec son état, le total, et rien du client chez le chauffeur", () => {
  const rides = [{ pickup_at: "2027-01-04T07:00:00Z", confirmed: true, total_cents: "7000" }, { pickup_at: "2027-01-11T07:00:00Z", confirmed: false, total_cents: "7100" }];
  const client = composeSeriesEmail({ ...row, kind: "client_series" }, rides, site), driver = composeSeriesEmail({ ...row, kind: "driver_series" }, rides, site);
  for (const t of ["Confirmée : Lundi 4 janvier 2027 à 08:00", "En attente : Lundi 11 janvier 2027 à 08:00", "141,00", "12 rue des Lilas", `${site}/passager/courses`]) expect(client.text).toContain(t);
  expect(driver.text).toContain("À confirmer : Lundi 11 janvier 2027");
  for (const t of ["Lilas", "Aéroport", "jeton-prive"]) expect(driver.text + driver.html).not.toContain(t);
});
