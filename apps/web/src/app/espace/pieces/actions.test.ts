import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn() }));
vi.mock("@/lib/storage", () => ({ storageConfigured: () => true, putObject: vi.fn(), deleteObject: vi.fn(), signedUrl: vi.fn() }));
const lib = { addDocument: vi.fn(), removeDocument: vi.fn() };
vi.mock("@/lib/drivers/documents", async (orig) => ({
  ...(await orig<typeof import("@/lib/drivers/documents")>()),
  addDocument: (...a: unknown[]) => lib.addDocument(...a),
  removeDocument: (...a: unknown[]) => lib.removeDocument(...a),
}));

const { addDocumentAction, removeDocumentAction } = await import("./actions");
const { DriverDocError } = await import("@/lib/drivers/documents");
const form = (file: Blob | null, expiresOn = "") => {
  const f = new FormData();
  if (file) f.set("file", file);
  f.set("expiresOn", expiresOn);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("addDocumentAction", () => {
  it("échec fournisseur inattendu n'expose aucun détail et invite à vérifier le statut avant une relance",async()=>{
    lib.addDocument.mockRejectedValueOnce(new Error("secret privé"));
    const result=await addDocumentAction("permis",null,form(new Blob(["x"])));
    expect(result?.error).toContain("Actualise");expect(JSON.stringify(result)).not.toContain("secret privé");
  });
  it("pas de fichier : message", async () => {
    await expect(addDocumentAction("permis", null, form(null))).resolves.toEqual({ error: "Choisis un fichier (PDF ou photo)." });
  });

  it("refuse un fichier trop lourd avant lecture et appel métier",async()=>{
    const result=await addDocumentAction("permis",null,form(new Blob([new Uint8Array(4_000_001)])));
    expect(result?.error).toContain("4 Mo");expect(lib.addDocument).not.toHaveBeenCalled();
  });
  it("dépose la pièce : message", async () => {
    await expect(addDocumentAction("carte_vtc", null, form(new Blob([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])]), "2030-01-31"))).resolves.toEqual({
      info: "Pièce envoyée. XCELL la vérifie et tu es prévenu dans l'appli.",
    });
    expect(lib.addDocument).toHaveBeenCalledWith("d1", expect.objectContaining({ kind: "carte_vtc", expiresOn: "2030-01-31" }));
  });

  it.each([
    ["type", "Ce fichier n'est ni un PDF ni une photo (JPEG ou PNG)."],
    ["size", "Fichier trop lourd : 4 Mo au plus. Prends une photo moins lourde ou un PDF compressé."],
    ["expires", "Date de fin de validité : à venir, ou laisse vide si la pièce n'expire pas."],
    ["storage_off", "L'envoi de pièces n'est pas encore ouvert sur ce site."],
  ] as const)("refus %s", async (reason, error) => {
    lib.addDocument.mockRejectedValueOnce(new DriverDocError(reason));
    await expect(addDocumentAction("permis", null, form(new Blob(["x"])))).resolves.toEqual({ error });
  });
});

describe("removeDocumentAction", () => {
  it("retire la pièce", async () => {
    await removeDocumentAction("doc1");
    expect(lib.removeDocument).toHaveBeenCalledWith("d1", "doc1");
  });
});
