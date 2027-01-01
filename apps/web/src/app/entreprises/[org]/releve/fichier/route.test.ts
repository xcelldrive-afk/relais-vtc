import { beforeEach, expect, it, vi } from "vitest";

const s = vi.hoisted(() => ({ user: null as null | { id: string; emailVerified: boolean }, statement: null as unknown }));
vi.mock("@/lib/pilot-config", () => ({ hasFullApp: () => true }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: async () => s.user }));
vi.mock("@/lib/business-statement", async (importOriginal) => ({ ...await importOriginal<typeof import("@/lib/business-statement")>(), getBusinessStatement: async () => s.statement, businessStatementCsv: () => "csv", buildBusinessStatementPdf: async () => new Uint8Array([1]) }));
import { GET } from "./route";

const get = (q = "", org = "11111111-1111-4111-8111-111111111111") => GET(new Request(`http://x/r?mois=2026-12${q}`), { params: Promise.resolve({ org }) });
beforeEach(() => { s.user = null; s.statement = null; });

it("refuse sans connexion, puis à qui n'est pas référent", async () => {
  expect((await get()).status).toBe(401);
  s.user = { id: "u", emailVerified: true };
  expect((await get()).status).toBe(404);
  s.statement = { rides: [] };
  expect((await get("", "pas-un-identifiant")).status).toBe(404);
});
it("remet le PDF ou le CSV, jamais en cache", async () => {
  s.user = { id: "u", emailVerified: true }; s.statement = { rides: [] };
  const pdf = await get(), csv = await get("&format=csv");
  expect(pdf.headers.get("content-type")).toBe("application/pdf"); expect(csv.headers.get("content-disposition")).toContain("releve-courses-2026-12.csv");
  expect(pdf.headers.get("cache-control")).toContain("no-store");
});
