import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { keepRefusedInput } from "./form-guard";

const reset = (alert: boolean) => {
  const preventDefault = vi.fn();
  keepRefusedInput({ target: { querySelector: (s: string) => (s === '[role="alert"]' && alert ? {} : null) } as unknown as EventTarget, preventDefault });
  return preventDefault;
};

describe("saisie gardée après un refus", () => {
  it("erreur affichée : la remise à zéro est annulée", () => expect(reset(true)).toHaveBeenCalledOnce());
  it("succès : le formulaire repart à zéro", () => expect(reset(false)).not.toHaveBeenCalled());
  it("cible inattendue : rien ne casse", () => expect(() => keepRefusedInput({ target: null, preventDefault: vi.fn() })).not.toThrow());

  it("toute liste pilotée par React dans un formulaire à action garde sa valeur", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".tsx"));
    const loose = files.filter((f) => {
      const s = readFileSync(join("src", f), "utf8");
      return /<form[^>]*\baction=\{/.test(s) && /<select\b[^>]*?(\svalue=\{|\{\.\.\.)/.test(s) && !s.includes("{...keepInput}");
    });
    expect(loose).toEqual([]);
  });
  it("la protection est posée dans la mise en page", () => expect(readFileSync("src/app/layout.tsx", "utf8")).toContain("<FormGuard />"));
});
