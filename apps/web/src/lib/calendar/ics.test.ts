import { describe, expect, it } from "vitest";
import { buildIcs, type FeedRide } from "./ics";

const NOW = new Date("2026-12-17T16:00:00Z");
const ride = (over: Partial<FeedRide> = {}): FeedRide => ({
  id: "b1", reference: "RV-2612-000001", pickupAt: new Date("2026-12-18T07:30:00Z"), durationS: 1800,
  pickupAddress: "Gare de Nantes", dropoffAddress: "Aéroport Nantes Atlantique", status: "confirmed",
  clientName: "Jeanne Martin", drivenByMe: true, ...over,
});
const unfold = (ics: string) => ics.replace(/\r\n /g, "");
const event = (ics: string, n = 0) => unfold(ics).split("BEGIN:VEVENT\r\n")[n + 1]!.split("END:VEVENT")[0]!;

describe("buildIcs", () => {
  it("en-tête du calendrier, CRLF, rafraîchissement toutes les heures", () => {
    const ics = buildIcs([], { now: NOW, siteUrl: null });
    expect(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//XCELL Cars and Services//Relais VTC//FR\r\n")).toBe(true);
    expect(ics).toContain("X-WR-CALNAME:Relais VTC · mes courses\r\n");
    expect(ics).toContain("REFRESH-INTERVAL;VALUE=DURATION:PT1H\r\n");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
  });

  it("une course : UID stable, heures UTC, fin = début + durée, lien vers la course", () => {
    const e = event(buildIcs([ride()], { now: NOW, siteUrl: "https://relais.example" }));
    expect(e).toContain("UID:b1@relais-vtc\r\n");
    expect(e).toContain("DTSTAMP:20261217T160000Z\r\n");
    expect(e).toContain("DTSTART:20261218T073000Z\r\n");
    expect(e).toContain("DTEND:20261218T080000Z\r\n");
    expect(e).toContain("SUMMARY:Course · Jeanne Martin\r\n");
    expect(e).toContain("LOCATION:Gare de Nantes\r\n");
    expect(e).toContain("DESCRIPTION:Départ : Gare de Nantes\\nArrivée : Aéroport Nantes Atlantique\\nRéférence : RV-2612-000001\\nStatut : Confirmée\r\n");
    expect(e).toContain("STATUS:CONFIRMED\r\n");
    expect(e).toContain("TRANSP:OPAQUE\r\n");
    expect(e).toContain("URL:https://relais.example/espace/courses/b1\r\n");
  });

  it("durée inconnue : 45 min ; demande ou devis : provisoire ; sans adresse du site : pas d'URL", () => {
    const ics = buildIcs([ride({ durationS: null, status: "quoted" })], { now: NOW, siteUrl: null });
    const e = event(ics);
    expect(e).toContain("DTEND:20261218T081500Z\r\n");
    expect(e).toContain("STATUS:TENTATIVE\r\n");
    expect(e).not.toContain("URL:");
  });

  it("course confiée à un collègue : marquée, ne bloque pas le créneau", () => {
    const e = event(buildIcs([ride({ drivenByMe: false })], { now: NOW, siteUrl: null }));
    expect(e).toContain("SUMMARY:Confiée à un collègue · Jeanne Martin\r\n");
    expect(e).toContain("TRANSP:TRANSPARENT\r\n");
  });

  it("course d'un collègue (pas de client) : « Course d'un collègue »", () => {
    const e = event(buildIcs([ride({ clientName: null })], { now: NOW, siteUrl: null }));
    expect(e).toContain("SUMMARY:Course d'un collègue\r\n");
  });

  it("échappe \\ ; , et les sauts de ligne", () => {
    const e = event(buildIcs([ride({ pickupAddress: "3, rue A; bât. B\\C\nporte 2" })], { now: NOW, siteUrl: null }));
    expect(e).toContain("LOCATION:3\\, rue A\\; bât. B\\\\C\\nporte 2\r\n");
  });

  it("plie les lignes à 75 octets sans couper un caractère accentué", () => {
    const long = "é".repeat(100);
    const ics = buildIcs([ride({ clientName: long })], { now: NOW, siteUrl: null });
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line, "utf8")).toBeLessThanOrEqual(75);
    expect(ics).not.toContain("\uFFFD");
    expect(event(ics)).toContain(`SUMMARY:Course · ${long}\r\n`);
  });
});
