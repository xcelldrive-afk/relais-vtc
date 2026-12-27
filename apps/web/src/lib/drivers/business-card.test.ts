import { describe, expect, it } from "vitest";
import { businessCard, displayPhone } from "./business-card";

describe("displayPhone", () => {
  it("numéro français lisible", () => expect(displayPhone("+33612345678")).toBe("06 12 34 56 78"));
  it("numéro étranger : tel quel", () => expect(displayPhone("+447700900123")).toBe("+447700900123"));
});

describe("businessCard", () => {
  it("société, ville, téléphone, lien court et lien complet", () => {
    expect(businessCard({ companyName: "XCELL CARS", city: "Nantes", phone: "+33612345678", slug: "xcell-cars" }, "https://relais-vtc.fr/")).toEqual({
      title: "XCELL CARS",
      subtitle: "Chauffeur privé VTC · Nantes",
      phone: "06 12 34 56 78",
      url: "https://relais-vtc.fr/xcell-cars",
      qrUrl: "https://relais-vtc.fr/xcell-cars?o=qr",
      urlLabel: "relais-vtc.fr/xcell-cars",
    });
  });
  it("sans ville ni téléphone", () => {
    expect(businessCard({ companyName: "Wmn-VTC", city: null, phone: null, slug: "wmn-vtc" }, "https://x.vercel.app")).toMatchObject({
      subtitle: "Chauffeur privé VTC",
      phone: null,
      urlLabel: "x.vercel.app/wmn-vtc",
    });
  });
});
