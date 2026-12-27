import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFakeDb } from "@/test-utils/fake-db";

const db = createFakeDb();
const storage = {
  configured: true,
  put: vi.fn(async () => undefined),
  del: vi.fn(async () => undefined),
  sign: vi.fn(async (key: string) => `https://signed.example/${key}?sig=1`),
};
vi.mock("@/lib/db", () => ({ withUser: (...a: Parameters<typeof db.withUser>) => db.withUser(...a) }));
vi.mock("@/lib/storage", () => ({
  storageConfigured: () => storage.configured,
  putObject: (...a: unknown[]) => (storage.put as (...x: unknown[]) => Promise<void>)(...a),
  deleteObject: (...a: unknown[]) => (storage.del as (...x: unknown[]) => Promise<void>)(...a),
  signedUrl: (key: string) => storage.sign(key),
}));
const m = await import("./photos");

const D = "11111111-1111-1111-1111-111111111111";
const V = "22222222-2222-2222-2222-222222222222";
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
const WEBP = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]);
const TEXT = new TextEncoder().encode("<html>pas une image</html>");

beforeEach(() => {
  db.reset();
  storage.configured = true;
  storage.put.mockClear();
  storage.del.mockClear();
});

describe("detectImageType", () => {
  it("reconnaît JPEG, PNG, WebP à leur contenu ; refuse le reste", () => {
    expect(m.detectImageType(JPEG)).toEqual({ mime: "image/jpeg", ext: "jpg" });
    expect(m.detectImageType(PNG)).toEqual({ mime: "image/png", ext: "png" });
    expect(m.detectImageType(WEBP)).toEqual({ mime: "image/webp", ext: "webp" });
    expect(m.detectImageType(TEXT)).toBeNull();
    expect(m.detectImageType(new Uint8Array(2))).toBeNull();
  });
});

describe("addVehiclePhoto", () => {
  it("stockage absent : refus clair sans requête", async () => {
    storage.configured = false;
    await expect(m.addVehiclePhoto(D, JPEG)).rejects.toMatchObject({ reason: "storage_off" });
    expect(db.calls).toHaveLength(0);
  });

  it("pas une image, trop lourde ou vide : refus sans envoi", async () => {
    await expect(m.addVehiclePhoto(D, TEXT)).rejects.toMatchObject({ reason: "type" });
    await expect(m.addVehiclePhoto(D, new Uint8Array(4 * 1024 * 1024 + 1).fill(0xff))).rejects.toMatchObject({ reason: "size" });
    await expect(m.addVehiclePhoto(D, new Uint8Array(0))).rejects.toMatchObject({ reason: "type" });
    expect(storage.put).not.toHaveBeenCalled();
  });

  it("pas de véhicule : refus sans envoi", async () => {
    db.replies.push([[]]);
    await expect(m.addVehiclePhoto(D, JPEG)).rejects.toMatchObject({ reason: "no_vehicle" });
    expect(storage.put).not.toHaveBeenCalled();
  });

  it("déjà 6 photos : refus sans envoi", async () => {
    db.replies.push([[{ id: V, photos: 6 }]]);
    await expect(m.addVehiclePhoto(D, JPEG)).rejects.toMatchObject({ reason: "too_many" });
    expect(storage.put).not.toHaveBeenCalled();
  });

  it("envoie sous vehicles/<chauffeur>/, puis range la clé (limite contrôlée dans l'UPDATE)", async () => {
    db.replies.push([[{ id: V, photos: 2 }]]);
    db.replies.push([[{ id: V }]]);
    const key = await m.addVehiclePhoto(D, PNG);
    expect(key).toMatch(new RegExp(`^vehicles/${D}/[0-9a-f-]{36}\\.png$`));
    expect(storage.put).toHaveBeenCalledWith(key, PNG, "image/png");
    const q = db.calls[1]!.queries[0]!;
    expect(q.text).toContain("array_append");
    expect(q.text).toContain("cardinality(photo_keys) < 6");
    expect(q.values).toEqual(expect.arrayContaining([key, V]));
  });

  it("course à deux : la base refuse la 7e → l'objet envoyé est supprimé", async () => {
    db.replies.push([[{ id: V, photos: 5 }]]);
    db.replies.push([[]]);
    await expect(m.addVehiclePhoto(D, JPEG)).rejects.toMatchObject({ reason: "too_many" });
    expect(storage.del).toHaveBeenCalledTimes(1);
  });

  it("erreur de base après l'envoi : l'objet est supprimé, l'erreur remonte", async () => {
    db.replies.push([[{ id: V, photos: 0 }]]);
    db.replies.push(new Error("base indisponible"));
    await expect(m.addVehiclePhoto(D, JPEG)).rejects.toThrow("base indisponible");
    expect(storage.del).toHaveBeenCalledTimes(1);
  });
});

describe("removeVehiclePhoto et setMainPhoto", () => {
  const key = `vehicles/${D}/0b0a7a3e-3f4e-4c2d-9a6b-1c2d3e4f5a6b.jpg`;

  it("clé d'un autre chauffeur ou mal formée : refus sans requête", async () => {
    await expect(m.removeVehiclePhoto(D, "vehicles/autre/x.jpg")).rejects.toMatchObject({ reason: "not_found" });
    await expect(m.setMainPhoto(D, "../../x")).rejects.toMatchObject({ reason: "not_found" });
    expect(db.calls).toHaveLength(0);
  });

  it("retire la clé puis supprime l'objet", async () => {
    db.replies.push([[{ id: V }]]);
    await m.removeVehiclePhoto(D, key);
    expect(db.calls[0]!.queries[0]!.text).toContain("array_remove");
    expect(storage.del).toHaveBeenCalledWith(key);
  });

  it("clé absente du véhicule : refus, rien n'est supprimé", async () => {
    db.replies.push([[]]);
    await expect(m.removeVehiclePhoto(D, key)).rejects.toMatchObject({ reason: "not_found" });
    expect(storage.del).not.toHaveBeenCalled();
  });

  it("photo principale : la clé passe en tête", async () => {
    db.replies.push([[{ id: V }]]);
    await m.setMainPhoto(D, key);
    expect(db.calls[0]!.queries[0]!.text).toContain("array_prepend");
  });
});

describe("listVehiclePhotos", () => {
  it("adresses signées, dans l'ordre ; sans véhicule : null", async () => {
    db.replies.push([[{ id: V, photo_keys: ["vehicles/a/1.jpg", "vehicles/a/2.jpg"] }]]);
    const r = await m.listVehiclePhotos(D);
    expect(r).toEqual({ vehicleId: V, photos: [
      { key: "vehicles/a/1.jpg", url: "https://signed.example/vehicles/a/1.jpg?sig=1" },
      { key: "vehicles/a/2.jpg", url: "https://signed.example/vehicles/a/2.jpg?sig=1" },
    ] });
    db.replies.push([[]]);
    expect(await m.listVehiclePhotos(D)).toBeNull();
  });

  it("stockage absent : photos sans adresse", async () => {
    storage.configured = false;
    db.replies.push([[{ id: V, photo_keys: ["vehicles/a/1.jpg"] }]]);
    expect(await m.listVehiclePhotos(D)).toEqual({ vehicleId: V, photos: [{ key: "vehicles/a/1.jpg", url: null }] });
  });
});

describe("photoUrl", () => {
  it("adresse signée, ou null sans clé ou sans stockage", async () => {
    expect(await m.photoUrl("vehicles/a/1.jpg")).toContain("signed.example");
    expect(await m.photoUrl(null)).toBeNull();
    storage.configured = false;
    expect(await m.photoUrl("vehicles/a/1.jpg")).toBeNull();
  });
});
