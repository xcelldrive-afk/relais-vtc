import { expect, it } from "vitest";
import { nextTheme, parseTheme, resolveTheme } from "./theme";

it("valeur inconnue : suit le téléphone", () => {
  expect(parseTheme("autre")).toBe("auto");
  expect(resolveTheme("auto", true)).toBe("nuit");
  expect(resolveTheme("auto", false)).toBe("jour");
});
it("un choix explicite prime sur le téléphone", () => {
  expect(resolveTheme("jour", true)).toBe("jour");
  expect(resolveTheme("nuit", false)).toBe("nuit");
});
it("le bouton passe par les trois choix", () => {
  expect(nextTheme("auto")).toBe("jour");
  expect(nextTheme("jour")).toBe("nuit");
  expect(nextTheme("nuit")).toBe("auto");
});
