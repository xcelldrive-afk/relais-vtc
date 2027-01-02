import { beforeEach, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({ driver: null as string | null, statement: null as unknown, full: true }));
vi.mock("@/lib/pilot-config", () => ({ hasFullApp: () => s.full }));
vi.mock("@/lib/auth", () => ({ requireDriverId: async () => { if (!s.driver) throw new Error("non"); return s.driver; } }));
vi.mock("@/lib/client-statement", () => ({ getClientStatement: async () => s.statement, clientStatementCsv: () => "csv", buildClientStatementPdf: async () => new Uint8Array([1]) }));
import { GET } from "./route";

const get = (q = "") => GET(new Request(`http://x/r?mois=2026-12${q}`), { params: Promise.resolve({ id: "c" }) });
beforeEach(() => { s.driver = null; s.statement = null; s.full = true; });

it("refuse sans connexion, puis pour le client d'un autre", async () => {
  expect((await get()).status).toBe(401);
  s.driver = "d"; expect((await get()).status).toBe(404);
  s.statement = {}; s.full = false; expect((await get()).status).toBe(404);
});
it("remet le PDF ou le CSV, jamais en cache", async () => {
  s.driver = "d"; s.statement = {};
  const pdf = await get(), csv = await get("&format=csv");
  expect(pdf.headers.get("content-type")).toBe("application/pdf"); expect(csv.headers.get("content-disposition")).toContain("releve-courses-2026-12.csv");
  expect(pdf.headers.get("cache-control")).toContain("no-store");
});
