import { beforeEach, describe, expect, it, vi } from "vitest";
const count = vi.fn(async (..._args: unknown[]) => []);
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sqlOwner: () => count, withUser: vi.fn() }));
import { groupRows, noteBookingVisit, rate, readVisit } from "./acquisition";
import { submitIndexNow } from "./indexnow";
import { visitPage, visitSource } from "./visit-source";
import { POST } from "@/app/api/mesure/route";

beforeEach(() => count.mockClear());
const none = new Set(["espace", "suivi", "passager"]);

describe("provenance d'une arrivée", () => {
  it("réduite à une famille ; une page du site n'est pas une arrivée", () => {
    const s = (r: string, u: string | null = null) => visitSource(r, "relais-vtc.fr", u);
    expect([s("https://www.google.fr/"), s("https://www.google.com/search?q=vtc"), s("https://gemini.google.com/app"), s("https://www.bing.com/"), s("https://duckduckgo.com/"), s("https://chatgpt.com/"), s("https://www.perplexity.ai/search/x"), s("https://claude.ai/chat"), s("https://copilot.microsoft.com/"), s("https://l.instagram.com/"), s("https://blog.example/"), s("")])
      .toEqual(["google", "google", "gemini", "bing", "autre_moteur", "chatgpt", "perplexity", "claude", "copilot", "reseaux", "autre_site", "direct"]);
    expect(s("", "chatgpt.com")).toBe("chatgpt"); expect(s("", "infolettre-jean-dupont")).toBe("direct");
    expect(s("https://relais-vtc.fr/chauffeurs")).toBeNull(); expect(s("https://notgoogle.example/")).toBe("autre_site");
  });
  it("seulement des pages publiques ; la page d'un chauffeur est anonyme", () => {
    expect([visitPage("/", none), visitPage("/chauffeurs/nantes/gare-de-nantes", none), visitPage("/guides/taxi-ou-vtc/", none), visitPage("/xcell-cars", none)]).toEqual(["/", "/chauffeurs/nantes/gare-de-nantes", "/guides/taxi-ou-vtc", "/fiche-chauffeur"]);
    for (const p of ["/suivi/abcdef", "/suivi", "/espace/courses", "/passager", "/xcell-cars/merci", "/partenaire/x"]) expect(visitPage(p, none), p).toBeNull();
  });
});

describe("écriture", () => {
  it("refuse tout ce qui n'est pas dans la liste, et une adresse complète", () => {
    expect(readVisit("google", "/chauffeurs/nantes")).toBeTruthy();
    for (const [a, b] of [["jean@x.fr", "/"], ["google", "/reserver?nom=Jean"], ["google", "https://x"], [null, "/"], ["google", null]]) expect(readVisit(a, b)).toBeNull();
  });
  it("une panne ne bloque jamais une demande", async () => {
    count.mockRejectedValueOnce(new Error("base"));
    const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(noteBookingVisit("RV-1", "google", "/")).resolves.toBeUndefined();
    quiet.mockRestore();
  });
  it("API : même site seulement, robots ignorés, réponse toujours vide", async () => {
    const call = (h: Record<string, string>, body = '{"source":"google","page":"/"}') => POST(new Request("https://relais.example/api/mesure", { method: "POST", headers: h, body }));
    const ok = { "sec-fetch-site": "same-origin", "user-agent": "Mozilla/5.0", "x-forwarded-for": "203.0.113.9" };
    expect((await call(ok)).status).toBe(204); expect(count).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(count.mock.calls)).not.toContain("203.0.113.9");
    for (const h of [{ ...ok, "sec-fetch-site": "cross-site" }, { ...ok, "user-agent": "Googlebot/2.1" }]) await call(h);
    await call(ok, "{"); await call(ok, `{"source":"google","page":"/${"a".repeat(400)}"}`);
    expect(count).toHaveBeenCalledTimes(1);
  });
});

describe("lecture", () => {
  it("totaux et taux, sans inventer un taux", () => {
    const rows = [{ source: "google" as const, page: "/a", arrivals: 100, requests: 4, confirmed: 2 }, { source: "google" as const, page: "/b", arrivals: 20, requests: 1, confirmed: 1 }, { source: "inconnu" as const, page: "/", arrivals: 0, requests: 2, confirmed: 0 }];
    const g = groupRows(rows, (r) => r.source);
    expect(g[0]).toEqual(["google", { arrivals: 120, requests: 5, confirmed: 3 }]);
    expect(rate(g[0]![1])).toBe("4,2\u00a0%"); expect(rate(g[1]![1])).toBe("–");
  });
});

describe("IndexNow", () => {
  it("n'envoie que les adresses du site et dit la vraie réponse", async () => {
    const f = vi.fn(async () => new Response(null, { status: 202 }));
    const r = await submitIndexNow("https://relais.example", ["https://relais.example/", "https://relais.example/", "https://autre.example/"], f as unknown as typeof fetch);
    expect(r).toMatchObject({ ok: true, status: 202 }); expect(r.message).toContain("1 adresse,");
    expect(JSON.parse((f.mock.calls[0] as unknown as [string, RequestInit])[1].body as string).urlList).toEqual(["https://relais.example/"]);
    expect((await submitIndexNow("https://relais.example", ["https://relais.example/"], (async () => new Response(null, { status: 403 })) as unknown as typeof fetch)).ok).toBe(false);
    expect((await submitIndexNow("https://relais.example", ["https://relais.example/"], (async () => { throw new Error("réseau"); }) as unknown as typeof fetch)).status).toBeNull();
  });
});
