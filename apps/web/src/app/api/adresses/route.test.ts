import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

const request = () => new NextRequest("https://exemple.invalid/api/adresses?q=Gare%20de%20Nantes");

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it("utilise l'IGN sans mise en cache des adresses ni attente indéfinie", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json({ features: [
    { geometry: { coordinates: [-1.54, 47.21] }, properties: { label: "Gare de Nantes", _type: "poi" } },
    { geometry: { coordinates: [-1.54, 47.21] }, properties: { label: "Gare de Nantes", _type: "poi" } },
  ] }));
  vi.stubGlobal("fetch", fetcher);
  const response = await GET(request());
  const [url, options] = fetcher.mock.calls[0]!;
  expect(url.hostname).toBe("data.geopf.fr");
  expect(options).toMatchObject({ cache: "no-store", signal: expect.any(AbortSignal) });
  expect(await response.json()).toMatchObject({ places: [{ label: "Gare de Nantes", kind: "poi" }] });
});

it("n'inclut pas le détail privé du fournisseur dans les journaux ou la réponse", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("requête avec adresse privée")));
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const res = await GET(request());
  expect(res.status).toBe(502);
  expect(log.mock.calls.flat().map(String).join(" ")).not.toContain("adresse privée");
  expect(await res.text()).not.toContain("adresse privée");
});
