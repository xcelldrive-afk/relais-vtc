import "server-only";
import { decodePlace } from "@/lib/address-consent";
import { withUser } from "@/lib/db";
import { cleanName, type SavedKind, type SavedPlace } from "@/lib/saved-places";

export type SavedField = "name" | "place" | "double" | "limit" | "form";
export class SavedPlaceError extends Error { constructor(readonly field: SavedField) { super(field); } }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function savedPlaces(userId: string): Promise<SavedPlace[]> {
  const [rows] = await withUser(userId, (sql) => [sql`SELECT id, kind, name, label, lon, lat FROM app.my_places()`]);
  return (rows as SavedPlace[]).map((r) => ({ id: r.id, kind: r.kind, name: r.name, label: r.label, lon: Number(r.lon), lat: Number(r.lat) }));
}
export async function savePlace(userId: string, input: { kind: unknown; name: unknown; place: unknown }): Promise<void> {
  const kind = input.kind as SavedKind;
  if (kind !== "home" && kind !== "work" && kind !== "other") throw new SavedPlaceError("form");
  const name = kind === "other" ? cleanName(input.name) : "";
  if (name === null) throw new SavedPlaceError("name");
  const place = decodePlace(input.place);
  if (!place || place.label.trim().length < 3 || place.label.length > 300) throw new SavedPlaceError("place");
  try {
    await withUser(userId, (sql) => [sql`SELECT app.save_my_place(${kind}::text, ${name}::text, ${place.label}::text, ${place.lon}::float8, ${place.lat}::float8)`]);
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "23505") throw new SavedPlaceError("double");
    if (code === "54000") throw new SavedPlaceError("limit");
    throw e;
  }
}
export async function removePlace(userId: string, id: unknown): Promise<void> {
  if (typeof id !== "string" || !UUID.test(id)) throw new SavedPlaceError("form");
  // La règle de la base limite déjà le retrait à son propriétaire.
  await withUser(userId, (sql) => [sql`DELETE FROM app.passenger_places WHERE id = ${id}`]);
}
