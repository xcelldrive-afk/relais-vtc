import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DRIVER_APP, DRIVER_APP_PATH, INSTALL_STEPS } from "./driver-app";
import { siteSpace } from "./site-space";

describe("appli Android des chauffeurs", () => {
  it("le lien vise la version compilée, à une adresse qui n'expire pas", () => {
    const app = JSON.parse(readFileSync(new URL("../../../driver/package.json", import.meta.url), "utf8")) as { version: string };
    // Le code de l'appli peut être en avance : une version s'essaie avant d'être proposée au téléchargement. Jamais l'inverse.
    const rank = (v: string) => v.split(".").reduce((n, p) => n * 1000 + Number(p), 0), v = DRIVER_APP.version;
    expect(v).toMatch(/^\d+\.\d+\.\d+$/);
    expect(rank(v)).toBeLessThanOrEqual(rank(app.version));
    expect(DRIVER_APP.url).toBe(`https://github.com/xcelldrive-afk/relais-vtc/releases/download/chauffeurs-v${v}/relais-vtc-chauffeurs-${v}.apk`);
    expect(DRIVER_APP.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
  it("la page est du côté chauffeur et explique de retirer l'autorisation d'installer", () => {
    expect(siteSpace(DRIVER_APP_PATH)).toBe("chauffeur");
    expect(INSTALL_STEPS.at(-1)![1]).toContain("enlève à ton navigateur");
  });
});
