import { beforeEach, describe, expect, it, vi } from "vitest";

const requireDriverId = vi.fn();
vi.mock("@/lib/auth", async (orig) => ({ ...(await orig<typeof import("@/lib/auth")>()), requireDriverId: () => requireDriverId() }));
vi.mock("@/lib/neon-auth", () => ({ getAuth: () => ({}) }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
const getDocumentPdfData = vi.fn();
vi.mock("@/lib/documents/data", () => ({getDocumentHead: vi.fn(async () => null),  getDocumentPdfData: (...a: unknown[]) => getDocumentPdfData(...a) }));
const buildDocumentPdf = vi.fn();
vi.mock("@/lib/documents/pdf", () => ({ buildDocumentPdf: (...a: unknown[]) => buildDocumentPdf(...a) }));

const { GET } = await import("./route");
const { NotSignedInError } = await import("@/lib/auth");

const DOC = "33333333-3333-3333-3333-333333333333";
const call = (id: string) => GET(new Request(`http://localhost/espace/documents/${id}/pdf`), { params: Promise.resolve({ id }) });

beforeEach(() => vi.clearAllMocks());

describe("GET /espace/documents/[id]/pdf", () => {
  it("pas connecté : 401", async () => {
    requireDriverId.mockRejectedValue(new NotSignedInError());
    expect((await call(DOC)).status).toBe(401);
    expect(getDocumentPdfData).not.toHaveBeenCalled();
  });

  it("document invisible pour ce chauffeur : 404", async () => {
    requireDriverId.mockResolvedValue("d1");
    getDocumentPdfData.mockResolvedValue(null);
    expect((await call(DOC)).status).toBe(404);
    expect(getDocumentPdfData).toHaveBeenCalledWith("d1", DOC);
  });

  it("PDF téléchargé sous son numéro, jamais mis en cache public", async () => {
    requireDriverId.mockResolvedValue("d1");
    getDocumentPdfData.mockResolvedValue({ number: "FA-2026-00001" });
    buildDocumentPdf.mockResolvedValue(new Uint8Array([37, 80, 68, 70]));
    const res = await call(DOC);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/pdf");
    expect(res.headers.get("content-disposition")).toBe('attachment; filename="FA-2026-00001.pdf"');
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });
});
