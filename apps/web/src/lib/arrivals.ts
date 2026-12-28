/**
 * Tableau d'arrivées d'une agence, d'un hôtel ou d'un tour-opérateur : cellules collées depuis un tableur, ou fichier CSV.
 * Lu sur l'appareil. Ce qui n'est pas lisible est signalé, jamais deviné.
 */
import { normalizePhone, parisLocalToUtc, toParisLocal } from "@relais/shared";

export const MAX_ARRIVALS = 30;
type Column = "date" | "time" | "from" | "to" | "name" | "phone" | "email" | "passengers" | "luggage" | "transport" | "note";
const COLUMNS: Record<Column, { label: string; needed: boolean; names: string[] }> = {
  date: { label: "Date", needed: true, names: ["date", "jour", "date d'arrivee", "date arrivee", "date de prise en charge"] },
  time: { label: "Heure", needed: true, names: ["heure", "horaire", "heure d'arrivee", "heure arrivee", "heure de prise en charge", "heure prise en charge"] },
  from: { label: "Départ", needed: true, names: ["depart", "lieu de depart", "adresse de depart", "prise en charge", "lieu de prise en charge", "de", "origine"] },
  to: { label: "Arrivée", needed: true, names: ["arrivee", "lieu d'arrivee", "adresse d'arrivee", "destination", "vers", "hotel", "depose"] },
  name: { label: "Nom", needed: true, names: ["nom", "client", "nom du client", "passager", "nom du passager", "voyageur", "nom prenom", "nom et prenom"] },
  phone: { label: "Téléphone", needed: true, names: ["telephone", "tel", "portable", "mobile", "numero", "gsm"] },
  email: { label: "E-mail", needed: false, names: ["email", "e-mail", "mail", "courriel"] },
  passengers: { label: "Passagers", needed: false, names: ["passagers", "pax", "personnes", "nb", "nombre", "nb pax", "nb passagers", "nombre de passagers"] },
  luggage: { label: "Bagages", needed: false, names: ["bagages", "valises", "nb bagages"] },
  transport: { label: "Vol ou train", needed: false, names: ["vol", "train", "vol ou train", "vol/train", "numero de vol", "n° de vol", "n° vol"] },
  note: { label: "Remarque", needed: false, names: ["remarque", "remarques", "note", "notes", "commentaire", "message"] },
};
export const TEMPLATE = `${Object.values(COLUMNS).map((c) => c.label).join(";")}\n`;

export type Arrival = { line: number; pickupAt: string; from: string; to: string; name: string; phone: string; email: string; passengers: number; luggage: number; message: string; errors: string[] };
export type Arrivals = { rows: Arrival[]; error: string };

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/’/g, "'").toLowerCase().replace(/[*:]/g, "").replace(/\s+/g, " ").trim();
const clean = (s: string | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Cellules séparées par des tabulations (collage), des points-virgules ou des virgules ; guillemets respectés. */
export function splitTable(text: string): string[][] {
  const t = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n"), head = t.split("\n").find((l) => l.trim()) ?? "";
  const sep = head.includes("\t") ? "\t" : head.includes(";") ? ";" : ",";
  const rows: string[][] = []; let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (quoted) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
    else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n") { rows.push([...row, cell]); row = []; cell = ""; }
    else cell += c;
  }
  return [...rows, [...row, cell]].filter((r) => r.some((c) => c.trim()));
}

function dayIn(v: string, now: Date): string | null {
  const today = toParisLocal(now).slice(0, 10);
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v), y: number, mo: number, d: number;
  if (m) [y, mo, d] = [+m[1]!, +m[2]!, +m[3]!];
  else {
    m = /^(?:[a-zé]+\.? )?(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?/i.exec(v);
    if (!m) return null;
    [d, mo] = [+m[1]!, +m[2]!];
    y = m[3] ? +m[3] + (m[3].length === 2 ? 2000 : 0) : +today.slice(0, 4);
    // Sans année : la prochaine fois que ce jour arrive.
    if (!m[3] && `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` < today) y++;
  }
  const at = new Date(Date.UTC(y, mo - 1, d));
  return at.getUTCMonth() === mo - 1 && at.getUTCDate() === d ? at.toISOString().slice(0, 10) : null;
}
function timeIn(v: string): string | null {
  const m = /(?:^|\s)(\d{1,2})\s?[h:]\s?(\d{2})?(?::\d{2})?$/i.exec(v);
  return m && +m[1]! < 24 && +(m[2] ?? 0) < 60 ? `${m[1]!.padStart(2, "0")}:${m[2] ?? "00"}` : null;
}

export function parseArrivals(text: string, now: Date): Arrivals {
  const table = splitTable(text.slice(0, 60_000)), none = (error: string): Arrivals => ({ rows: [], error });
  if (table.length < 2) return none("Collez la ligne de titres et au moins une arrivée.");
  const at = {} as Partial<Record<Column, number>>;
  table[0]!.forEach((cell, i) => {
    const n = plain(cell);
    for (const [k, c] of Object.entries(COLUMNS) as [Column, (typeof COLUMNS)[Column]][]) if (at[k] === undefined && c.names.includes(n)) { at[k] = i; break; }
    if (n === "date et heure" || n === "date heure") { at.date ??= i; at.time ??= i; }
  });
  const missing = (Object.keys(COLUMNS) as Column[]).filter((k) => COLUMNS[k].needed && at[k] === undefined);
  if (missing.length) return none(`Il manque ${missing.length > 1 ? "les colonnes" : "la colonne"} : ${missing.map((k) => COLUMNS[k].label).join(", ")}. La première ligne doit porter les titres.`);
  const body = table.slice(1);
  if (body.length > MAX_ARRIVALS) return none(`${MAX_ARRIVALS} arrivées au plus par envoi. Votre tableau en a ${body.length}.`);
  const earliest = now.getTime() + 60 * 60_000;
  const rows = body.map((cells, i): Arrival => {
    const get = (k: Column) => (at[k] === undefined ? "" : clean(cells[at[k]!])), errors: string[] = [];
    const day = dayIn(get("date"), now), time = timeIn(get("time")), pickupAt = day && time ? `${day}T${time}` : "";
    if (!day) errors.push("date illisible"); if (!time) errors.push("heure illisible");
    const utc = pickupAt ? parisLocalToUtc(pickupAt) : null;
    if (pickupAt && (!utc || utc.getTime() < earliest)) errors.push("moins d’une heure à l’avance, ou date passée");
    const count = (k: "passengers" | "luggage", empty: number, max: number) => { const v = get(k); if (v === "") return empty; const n = /^\d{1,3}$/.test(v) ? +v : NaN; if (!(n >= empty && n <= max)) { errors.push(`${COLUMNS[k].label.toLowerCase()} : entre ${empty} et ${max}`); return empty; } return n; };
    const passengers = count("passengers", 1, 8), luggage = count("luggage", 0, 10);
    const name = get("name").slice(0, 80), phone = normalizePhone(get("phone")) ?? "", email = get("email"), from = get("from").slice(0, 200), to = get("to").slice(0, 200);
    if (name.length < 2) errors.push("nom manquant"); if (!phone) errors.push("téléphone illisible");
    if (from.length < 3) errors.push("départ manquant"); if (to.length < 3) errors.push("arrivée manquante");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.push("e-mail illisible");
    const transport = get("transport").slice(0, 40);
    const message = [transport && (/^\d+$/.test(transport) ? `Train : ${transport}` : `Vol ou train : ${transport}`), get("note")].filter(Boolean).join(" · ").slice(0, 500);
    return { line: i + 2, pickupAt, from, to, name, phone, email, passengers, luggage, message, errors };
  });
  // Même client, même heure : une ligne en double serait une deuxième voiture.
  const seen = new Map<string, number>();
  for (const r of rows) {
    const key = [r.phone, r.pickupAt, plain(r.from), plain(r.to)].join("|"), first = seen.get(key);
    if (r.phone && r.pickupAt && first) r.errors.push(`identique à la ligne ${first}`); else seen.set(key, r.line);
  }
  return { rows, error: "" };
}
/** Lieux du tableau, une seule fois chacun : l'aéroport se vérifie une fois pour vingt arrivées. */
export const placeKey = (s: string) => plain(s);
export function placesOf(rows: readonly Arrival[]): { key: string; text: string; count: number }[] {
  const all = new Map<string, { key: string; text: string; count: number }>();
  for (const r of rows) for (const text of [r.from, r.to]) { const key = placeKey(text), p = all.get(key); if (p) p.count++; else if (key.length >= 3) all.set(key, { key, text, count: 1 }); }
  return [...all.values()].sort((a, b) => b.count - a.count);
}
