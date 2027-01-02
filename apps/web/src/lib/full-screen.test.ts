import { expect, it } from "vitest";
import { isFullScreen } from "./full-screen";
it("seulement la conduite, l'offre et la pancarte", () => {
  for (const p of ["/espace/conduite", "/espace/propositions/offre/x", "/espace/courses/x/pancarte"]) expect(isFullScreen(p)).toBe(true);
  for (const p of [null, "/espace", "/espace/propositions", "/espace/courses/x", "/espace/conduites"]) expect(isFullScreen(p)).toBe(false);
});
