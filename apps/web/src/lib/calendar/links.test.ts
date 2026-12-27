import { describe, expect, it } from "vitest";
import { feedUrl, subscriptionLinks } from "./links";

describe("feedUrl", () => {
  it("adresse du site + jeton + .ics, sans double barre", () => {
    expect(feedUrl("https://relais.example/", "T0K")).toBe("https://relais.example/api/agenda/T0K.ics");
  });
});

describe("subscriptionLinks", () => {
  it("webcal pour l'iPhone, Google Agenda par l'adresse webcal", () => {
    const l = subscriptionLinks("https://relais.example/api/agenda/T0K.ics");
    expect(l.webcal).toBe("webcal://relais.example/api/agenda/T0K.ics");
    expect(l.google).toBe("https://calendar.google.com/calendar/r?cid=" + encodeURIComponent("webcal://relais.example/api/agenda/T0K.ics"));
  });

  it("adresse en http (poste local) : webcal aussi", () => {
    expect(subscriptionLinks("http://localhost:3000/api/agenda/T.ics").webcal).toBe("webcal://localhost:3000/api/agenda/T.ics");
  });
});
