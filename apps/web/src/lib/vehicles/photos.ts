/**
 * Photos du véhicule actif d'un chauffeur : 6 au plus, JPEG, PNG ou WebP reconnus à leur contenu, 4 Mo au plus.
 * Clés `vehicles/<chauffeur>/<uuid>.<ext>` dans vehicles.photo_keys (RLS « own ») ; la première est la photo principale.
 */
import { randomUUID } from "node:crypto";
import { withUser } from "@/lib/db";
import { deleteObject, putObject, signedUrl, storageConfigured } from "@/lib/storage";

export const MAX_PHOTOS = 6;
export const MAX_BYTES = 4 * 1024 * 1024;

export class VehiclePhotoError extends Error {
  constructor(public readonly reason: "storage_off" | "type" | "size" | "no_vehicle" | "too_many" | "not_found") {
    super(`Photo du véhicule : ${reason}`);
    this.name = "VehiclePhotoError";
  }
}

const starts = (b: Uint8Array, sig: number[], at = 0) => sig.every((v, i) => b[at + i] === v);

/** Type réel d'une image d'après ses premiers octets (le nom et le type annoncé ne comptent pas). */
export function detectImageType(b: Uint8Array): { mime: string; ext: string } | null {
  if (b.length >= 3 && starts(b, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg" };
  if (b.length >= 8 && starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png" };
  if (b.length >= 12 && starts(b, [0x52, 0x49, 0x46, 0x46]) && starts(b, [0x57, 0x45, 0x42, 0x50], 8)) return { mime: "image/webp", ext: "webp" };
  return null;
}

const ownKey = (driverId: string, key: string) =>
  new RegExp(`^vehicles/${driverId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(key);

async function activeVehicle(driverId: string): Promise<{ id: string; photo_keys: string[] } | null> {
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT id, photo_keys FROM app.vehicles WHERE driver_id = ${driverId} AND is_active ORDER BY created_at LIMIT 1`,
  ]);
  return (rows as { id: string; photo_keys: string[] }[])[0] ?? null;
}

/** Ajoute une photo ; renvoie sa clé. Si la base refuse après l'envoi, l'objet est supprimé. */
export async function addVehiclePhoto(driverId: string, bytes: Uint8Array): Promise<string> {
  if (!storageConfigured()) throw new VehiclePhotoError("storage_off");
  if (bytes.length > MAX_BYTES) throw new VehiclePhotoError("size");
  const type = detectImageType(bytes);
  if (!type) throw new VehiclePhotoError("type");
  const [rows] = await withUser(driverId, (sql) => [
    sql`SELECT id, cardinality(photo_keys) AS photos FROM app.vehicles WHERE driver_id = ${driverId} AND is_active ORDER BY created_at LIMIT 1`,
  ]);
  const v = (rows as { id: string; photos: number | string }[])[0];
  if (!v) throw new VehiclePhotoError("no_vehicle");
  if (Number(v.photos) >= MAX_PHOTOS) throw new VehiclePhotoError("too_many");
  const key = `vehicles/${driverId}/${randomUUID()}.${type.ext}`;
  await putObject(key, bytes, type.mime);
  let saved: unknown[];
  try {
    [saved] = (await withUser(driverId, (sql) => [
      sql`UPDATE app.vehicles SET photo_keys = array_append(photo_keys, ${key})
          WHERE id = ${v.id} AND cardinality(photo_keys) < 6 RETURNING id`,
    ])) as [unknown[]];
  } catch (e) {
    await deleteObject(key).catch(() => undefined);
    throw e;
  }
  if (saved.length === 0) {
    await deleteObject(key).catch(() => undefined);
    throw new VehiclePhotoError("too_many");
  }
  return key;
}

export async function removeVehiclePhoto(driverId: string, key: string): Promise<void> {
  if (!ownKey(driverId, key)) throw new VehiclePhotoError("not_found");
  const [rows] = await withUser(driverId, (sql) => [
    sql`UPDATE app.vehicles SET photo_keys = array_remove(photo_keys, ${key})
        WHERE driver_id = ${driverId} AND ${key} = ANY(photo_keys) RETURNING id`,
  ]);
  if ((rows as unknown[]).length === 0) throw new VehiclePhotoError("not_found");
  if (storageConfigured()) await deleteObject(key).catch(() => undefined);
}

/** Met une photo en premier (photo principale de la page publique et de l'annuaire). */
export async function setMainPhoto(driverId: string, key: string): Promise<void> {
  if (!ownKey(driverId, key)) throw new VehiclePhotoError("not_found");
  const [rows] = await withUser(driverId, (sql) => [
    sql`UPDATE app.vehicles SET photo_keys = array_prepend(${key}::text, array_remove(photo_keys, ${key}))
        WHERE driver_id = ${driverId} AND ${key} = ANY(photo_keys) RETURNING id`,
  ]);
  if ((rows as unknown[]).length === 0) throw new VehiclePhotoError("not_found");
}

export async function photoUrl(key: string | null | undefined): Promise<string | null> {
  if (!key || !storageConfigured()) return null;
  return signedUrl(key);
}

export async function listVehiclePhotos(driverId: string): Promise<{ vehicleId: string; photos: { key: string; url: string | null }[] } | null> {
  const v = await activeVehicle(driverId);
  if (!v) return null;
  const photos = await Promise.all(v.photo_keys.map(async (key) => ({ key, url: await photoUrl(key) })));
  return { vehicleId: v.id, photos };
}
