import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const auth = { id: "11111111-1111-1111-1111-111111111111" as string | null };
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
vi.mock("@/lib/auth", () => ({
  requireDriverId: async () => {
    if (!auth.id) throw new Error("not signed in");
    return auth.id;
  },
}));
const { GET } = await import("./route");

beforeEach(() => {
  db.reset();
  auth.id = "11111111-1111-1111-1111-111111111111";
});

describe("GET /espace/documents/export", () => {
  it("non connecté : 401, aucune requête", async () => {
    auth.id = null;
    const res = await GET(new Request("http://x/espace/documents/export?mois=2026-11"));
    expect(res.status).toBe(401);
    expect(db.calls).toHaveLength(0);
  });

  it("CSV en pièce jointe, nommé par mois, jamais mis en cache", async () => {
    db.replies.push([[]]);
    const res = await GET(new Request("http://x/espace/documents/export?mois=2025-03"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="relais-vtc-documents-2025-03.csv"');
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    // text() retire le BOM au décodage : on lit les octets.
    const bytes = new Uint8Array(await res.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(3, 8))).toBe("Type;");
  });

  it("mois invalide : mois en cours, pas d'erreur", async () => {
    db.replies.push([[]]);
    const res = await GET(new Request("http://x/espace/documents/export?mois=<script>"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toMatch(/relais-vtc-documents-\d{4}-\d{2}\.csv/);
  });
});
