import { describe, expect, it } from "vitest";
import manifest from "./driver-manifest";

describe("manifeste de l'appli (écran d'accueil du téléphone)", () => {
  it("s'ouvre sur l'espace chauffeur, en plein écran, aux couleurs de Relais VTC", () => {
    const m = manifest();
    expect(m).toMatchObject({
      name: "Relais VTC", short_name: "Relais VTC", lang: "fr", start_url: "/espace", scope: "/", display: "standalone",
      background_color: "#F4F3EF", theme_color: "#F4F3EF",
    });
  });

  it("icônes 192 et 512 px, dont une adaptable (maskable) pour Android", () => {
    const icons = manifest().icons!;
    expect(icons).toEqual(expect.arrayContaining([
      expect.objectContaining({ src: "/icon/192", sizes: "192x192", type: "image/png" }),
      expect.objectContaining({ src: "/icon/512", sizes: "512x512", type: "image/png" }),
      expect.objectContaining({ src: "/icon/maskable", sizes: "512x512", purpose: "maskable" }),
    ]));
  });

  it("raccourcis vers les écrans du quotidien", () => {
    expect(manifest().shortcuts!.map((s) => s.url)).toEqual(["/espace/courses/nouvelle", "/espace/agenda", "/espace/propositions"]);
  });
});
