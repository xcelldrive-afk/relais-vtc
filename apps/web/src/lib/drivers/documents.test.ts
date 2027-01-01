import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
const storage = { configured: true, put: vi.fn(), del: vi.fn(), read:vi.fn(), url: vi.fn(async (k: string, _s?: number) => `https://signe/${k}`) };
vi.mock("@/lib/storage", () => ({
  storageConfigured: () => storage.configured,
  putObject: (...a: unknown[]) => storage.put(...a),
  deleteObject: (...a: unknown[]) => storage.del(...a),
  signedUrl: (k: string, s?: number) => storage.url(k, s),
  getPrivateObjectUpTo: (...a:unknown[])=>storage.read(...a),
}));
const m = await import("./documents");

const D = "11111111-1111-1111-1111-111111111111";
const DOC = "33333333-3333-3333-3333-333333333333";
const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);
const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const now = new Date("2026-12-18T09:00:00Z");

beforeEach(() => { db.reset();storage.read.mockReset();storage.url.mockClear(); storage.configured = true; storage.put.mockReset().mockResolvedValue(undefined); storage.del.mockReset().mockResolvedValue(undefined); });

afterEach(()=>vi.unstubAllEnvs());

describe("MAX_DOC_BYTES", () => {
  it("sous la limite d'envoi du serveur (4 Mo, en-têtes du formulaire compris)", () => {
    expect(m.MAX_DOC_BYTES).toBe(4_000_000);
    expect(m.MAX_DOC_BYTES).toBeLessThan(4 * 1024 * 1024 - 64 * 1024);
  });
});

describe("detectDocType", () => {
  it("PDF, JPEG, PNG reconnus à leur contenu ; le reste refusé", () => {
    expect(m.detectDocType(pdf)).toEqual({ mime: "application/pdf", ext: "pdf" });
    expect(m.detectDocType(jpg)).toEqual({ mime: "image/jpeg", ext: "jpg" });
    expect(m.detectDocType(new Uint8Array([0x50, 0x4b, 0x03, 0x04]))).toBeNull();
  });
});

describe("docState", () => {
  it("expire bientôt (30 jours), expirée, à jour", () => {
    expect(m.docState({ status: "approved", expiresOn: "2027-01-10" }, now)).toBe("expiring");
    expect(m.docState({ status: "approved", expiresOn: "2026-12-17" }, now)).toBe("expired");
    expect(m.docState({ status: "approved", expiresOn: "2028-01-01" }, now)).toBe("approved");
    expect(m.docState({ status: "submitted", expiresOn: null }, now)).toBe("submitted");
    expect(m.docState({ status: "rejected", expiresOn: null }, now)).toBe("rejected");
  });
});

describe("addDocument", () => {
  it("dépose dans le dossier du chauffeur et enregistre", async () => {
    const id = await m.addDocument(D, { kind: "carte_vtc", expiresOn: "2030-01-31", bytes: pdf }, now);
    const [key, body, mime] = storage.put.mock.calls[0]!;
    expect(key).toMatch(new RegExp(`^documents-chauffeur/${D}/[0-9a-f-]{36}\\.pdf$`));
    expect(body).toBe(pdf);
    expect(mime).toBe("application/pdf");
    expect(db.calls[0]!.queries[0]!.values).toEqual([D, "carte_vtc", key, "application/pdf", "2030-01-31"]);
    expect(typeof id).toBe("string");
  });

  it.each([
    ["kind", { kind: "passeport", expiresOn: "", bytes: pdf }],
    ["type", { kind: "permis", expiresOn: "", bytes: new Uint8Array([1, 2, 3]) }],
    ["size", { kind: "permis", expiresOn: "", bytes: new Uint8Array(4 * 1024 * 1024 + 1).fill(0x25) }],
    ["expires", { kind: "permis", expiresOn: "31/01/2030", bytes: pdf }],
    ["expires", { kind: "permis", expiresOn: "2030-02-31", bytes: pdf }],
    ["expires", { kind: "permis", expiresOn: "2026-12-01", bytes: pdf }],
  ])("refus %s, rien n'est envoyé", async (reason, input) => {
    await expect(m.addDocument(D, input, now)).rejects.toMatchObject({ reason });
    expect(storage.put).not.toHaveBeenCalled();
  });

  it("stockage non configuré : storage_off", async () => {
    storage.configured = false;
    await expect(m.addDocument(D, { kind: "permis", expiresOn: "", bytes: pdf }, now)).rejects.toMatchObject({ reason: "storage_off" });
  });

  it("la base refuse : le fichier envoyé est supprimé", async () => {
    db.replies.push(Object.assign(new Error("refus"),{code:"23514"}));
    await expect(m.addDocument(D, { kind: "permis", expiresOn: "", bytes: pdf }, now)).rejects.toMatchObject({reason:"upload_failed"});
    expect(db.calls[1]?.queries[0]?.values).toEqual([D,storage.put.mock.calls[0]![0]]);
    expect(storage.del).toHaveBeenCalledWith(storage.put.mock.calls[0]![0]);
  });
});

describe("envoi du justificatif : résultat incertain",()=>{
 const input={kind:"permis",expiresOn:"2030-01-31",bytes:pdf};
 it("réponse SQL perdue mais ligne effectivement enregistrée : ne supprime pas le fichier",async()=>{
  storage.put.mockImplementationOnce(async key=>{db.replies.push(new Error("incident privé"),[[{driver_id:D,storage_key:key,kind:input.kind,mime:"application/pdf",expires_on:input.expiresOn}]])});
  await expect(m.addDocument(D,input,now)).resolves.toEqual(expect.any(String));
  expect(db.calls).toHaveLength(2);expect(db.calls[1]?.queries[0]?.values).toEqual([D,storage.put.mock.calls[0]![0]]);expect(storage.del).not.toHaveBeenCalled();
 });
 it("réponse SQL et vérification indisponibles : conserver le fichier, aucune fausse confirmation",async()=>{
  db.replies.push(new Error("base inaccessible"),new Error("vérification indisponible"));
  await expect(m.addDocument(D,input,now)).rejects.toMatchObject({reason:"upload_uncertain"});
  expect(db.calls).toHaveLength(2);expect(storage.del).not.toHaveBeenCalled();
 });
 it("absence lue après coupure générique : une transaction tardive reste possible, ne jamais supprimer",async()=>{
  db.replies.push(new Error("connexion interrompue"),[[]]);
  await expect(m.addDocument(D,input,now)).rejects.toMatchObject({reason:"upload_uncertain"});
  expect(db.calls).toHaveLength(2);expect(storage.del).not.toHaveBeenCalled();
 });
 it("ligne de vérification incohérente : ni suppression ni succès",async()=>{
  db.replies.push(new Error("réponse perdue"),[[{driver_id:"other",storage_key:"another",kind:"permis",mime:"application/pdf",expires_on:input.expiresOn}]]);
  await expect(m.addDocument(D,input,now)).rejects.toMatchObject({reason:"upload_uncertain"});expect(storage.del).not.toHaveBeenCalled();
 });
 it("fichier envoyé mais insertion absente et suppression non confirmée : résultat incertain",async()=>{
  db.replies.push(Object.assign(new Error("refus"),{code:"23514"}),[[]]);storage.del.mockRejectedValueOnce(new Error("erreur fournisseur"));
  await expect(m.addDocument(D,input,now)).rejects.toMatchObject({reason:"upload_uncertain"});expect(storage.del).toHaveBeenCalledWith(storage.put.mock.calls[0]![0]);
 });
 it("PUT interrompu avant SQL : seule la clé de cet essai peut être nettoyée",async()=>{
  storage.put.mockRejectedValueOnce(new Error("erreur privée"));
  await expect(m.addDocument(D,input,now)).rejects.toMatchObject({reason:"upload_failed"});expect(db.calls).toHaveLength(0);expect(storage.del).toHaveBeenCalledWith(storage.put.mock.calls[0]![0]);
 });
 it("PUT interrompu et nettoyage incertain : aucune fausse confirmation",async()=>{
  storage.put.mockRejectedValueOnce(new Error("erreur privée"));storage.del.mockRejectedValueOnce(new Error("erreur nettoyage"));
  await expect(m.addDocument(D,input,now)).rejects.toMatchObject({reason:"upload_uncertain"});expect(db.calls).toHaveLength(0);
 });
 it("identifiant chauffeur malformé ne crée aucun objet",async()=>{
  await expect(m.addDocument("../other",input,now)).rejects.toMatchObject({reason:"not_found"});expect(storage.put).not.toHaveBeenCalled();expect(db.calls).toHaveLength(0);
 });
});
describe("removeDocument", () => {
  it("retire la pièce (non validée) et son fichier", async () => {
    db.replies.push([[{ storage_key: `documents-chauffeur/${D}/x.pdf` }]]);
    await m.removeDocument(D, DOC);
    expect(storage.del).toHaveBeenCalledWith(`documents-chauffeur/${D}/x.pdf`);
  });

  it("pièce validée ou introuvable : not_found", async () => {
    db.replies.push([[]]);
    await expect(m.removeDocument(D, DOC)).rejects.toMatchObject({ reason: "not_found" });
    await expect(m.removeDocument(D, "x")).rejects.toMatchObject({ reason: "not_found" });
  });
});

describe("documentDownload", () => {
  const validKey=`documents-chauffeur/${D}/${DOC}.pdf`;
  const validRow={driver_id:D,storage_key:validKey,mime:"application/pdf"};
  it("lecture serveur, sans URL transférable ; la base décide des droits",async()=>{
    db.replies.push([[validRow]]);storage.read.mockResolvedValueOnce(pdf);
    await expect(m.documentDownload(D,DOC)).resolves.toEqual({bytes:pdf,ext:"pdf"});
    expect(db.calls[0]?.userId).toBe(D);expect(storage.read).toHaveBeenCalledWith(validKey,4_000_000);expect(storage.url).not.toHaveBeenCalled();
  });
  it("refus d'un compte sans ligne accessible avant stockage",async()=>{db.replies.push([[]]);expect(await m.documentDownload(D,DOC)).toBeNull();expect(db.calls).toHaveLength(1);expect(storage.read).not.toHaveBeenCalled();expect(storage.url).not.toHaveBeenCalled();});
  it.each([{...validRow,storage_key:`documents-chauffeur/22222222-2222-2222-2222-222222222222/${DOC}.pdf`},{...validRow,storage_key:`documents-chauffeur/${D}/../${DOC}.pdf`},{...validRow,mime:"text/html"},{...validRow,mime:"image/jpeg"}])("une ligne incohérente ne peut ouvrir un autre fichier %o",async row=>{db.replies.push([[row]]);expect(await m.documentDownload(D,DOC)).toBeNull();expect(storage.read).not.toHaveBeenCalled()});
  it("refuse contenu ne correspondant pas au MIME enregistré",async()=>{db.replies.push([[validRow]]);storage.read.mockResolvedValueOnce(jpg);expect(await m.documentDownload(D,DOC)).toBeNull();expect(storage.read).toHaveBeenCalledWith(validKey,4_000_000)});
});
describe("activation des dépôts pilote",()=>{
 it("un coffre configuré ne donne pas encore le droit de déposer un vrai justificatif",async()=>{
  vi.stubEnv("VERCEL_ENV","preview");vi.stubEnv("VERCEL_GIT_COMMIT_REF","release/pilote-chauffeurs-v1");vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_DRIVER_DOCS","");
  await expect(m.addDocument(D,{kind:"permis",expiresOn:"",bytes:pdf},now)).rejects.toMatchObject({reason:"storage_off"});
  expect(storage.put).not.toHaveBeenCalled();expect(db.calls).toHaveLength(0);
 });
 it("refuse type provenant du prototype, sans accès fournisseur",async()=>{await expect(m.addDocument(D,{kind:"toString",expiresOn:"",bytes:pdf},now)).rejects.toMatchObject({reason:"kind"});expect(storage.put).not.toHaveBeenCalled()});
});
describe("listDocuments", () => {
  it("dernière pièce de chaque type, avec son état", async () => {
    db.replies.push([[
      { id: "d2", kind: "carte_vtc", mime: "application/pdf", expires_on: "2027-01-10", status: "approved", review_note: null, uploaded_at: "2026-12-10T10:00:00Z" },
      { id: "d1", kind: "assurance_rc", mime: "image/jpeg", expires_on: null, status: "rejected", review_note: "Illisible", uploaded_at: "2026-12-09T10:00:00Z" },
    ]]);
    const list = await m.listDocuments(D, now);
    expect(list).toEqual([
      { id: "d2", kind: "carte_vtc", mime: "application/pdf", expiresOn: "2027-01-10", status: "approved", note: null, uploadedAt: new Date("2026-12-10T10:00:00Z"), state: "expiring" },
      { id: "d1", kind: "assurance_rc", mime: "image/jpeg", expiresOn: null, status: "rejected", note: "Illisible", uploadedAt: new Date("2026-12-09T10:00:00Z"), state: "rejected" },
    ]);
    expect(db.calls[0]!.queries[0]!.text).toContain("DISTINCT ON (kind)");
  });
});
