/**
 * Heures occupées d'un agenda iCalendar (RFC 5545), répétitions et fuseaux compris.
 * Rien d'autre n'est gardé : ni titre, ni lieu, ni participant. Journées entières, événements « disponible » ou annulés : ignorés.
 */
import ICAL from "ical.js";
import { parisLocalToUtc } from "@relais/shared";

export type Busy = { start: Date; end: Date };
export const HORIZON_DAYS = 62;
const DAY = 86_400_000, MAX_EVENTS = 5000, MAX_STEPS = 4000, MAX_BUSY = 1000;

const pad = (n: number) => String(n).padStart(2, "0");
/** Heure sans fuseau : celle de Paris, pas celle du serveur. */
function instant(t: ICAL.Time): number {
  if (t.zone === ICAL.Timezone.localTimezone) return +(parisLocalToUtc(`${t.year}-${pad(t.month)}-${pad(t.day)}T${pad(t.hour)}:${pad(t.minute)}`) ?? NaN);
  return t.toUnixTime() * 1000;
}

export class CalendarFormatError extends Error {}

export function busyTimes(text: string, now: Date = new Date()): Busy[] {
  if (!/^\uFEFF?\s*BEGIN:VCALENDAR/i.test(text)) throw new CalendarFormatError("Pas un agenda");
  let root: ICAL.Component;
  try {
    root = new ICAL.Component(ICAL.parse(text) as unknown as unknown[]);
  } catch {
    throw new CalendarFormatError("Agenda illisible");
  }
  const from = +now - DAY, to = +now + HORIZON_DAYS * DAY;
  const found: [number, number][] = [];
  const add = (c: ICAL.Component, start: ICAL.Time, end: ICAL.Time) => {
    if (start.isDate || c.getFirstPropertyValue("transp") === "TRANSPARENT" || c.getFirstPropertyValue("status") === "CANCELLED") return;
    const a = instant(start), b = instant(end);
    if (b > a && a < to && b > from) found.push([a, b]);
  };
  const parts = root.getAllSubcomponents("vevent").slice(0, MAX_EVENTS);
  // Les courses de Relais VTC recopiées dans cet agenda ne doivent pas se bloquer elles-mêmes.
  const ours = (c: ICAL.Component) => String(c.getFirstPropertyValue("uid") ?? "").endsWith("@relais-vtc");
  const moved = new Map<string, ICAL.Component[]>();
  for (const c of parts) if (c.hasProperty("recurrence-id")) { const uid = String(c.getFirstPropertyValue("uid")); moved.set(uid, [...(moved.get(uid) ?? []), c]); }
  const seen = new Set<string>();
  let steps = 0;
  for (const c of parts) {
    if (ours(c) || !c.hasProperty("dtstart")) continue;
    const uid = String(c.getFirstPropertyValue("uid"));
    try {
      if (c.hasProperty("recurrence-id")) {
        // Une occurrence déplacée dont la série n'est pas dans le fichier compte seule.
        if (!parts.some((p) => !p.hasProperty("recurrence-id") && String(p.getFirstPropertyValue("uid")) === uid)) { const e = new ICAL.Event(c); add(c, e.startDate, e.endDate); }
        continue;
      }
      const event = new ICAL.Event(c, { exceptions: moved.get(uid) ?? [], strictExceptions: false });
      if (!event.isRecurring()) { add(c, event.startDate, event.endDate); continue; }
      if (seen.has(uid)) continue;
      seen.add(uid);
      const it = event.iterator();
      for (let next = it.next(); next && steps < MAX_STEPS * 10; next = it.next()) {
        steps += 1;
        if (instant(next) > to) break;
        if (instant(next) < from - 31 * DAY) continue;
        const d = event.getOccurrenceDetails(next);
        add(d.item.component, d.startDate, d.endDate);
      }
      // Une occurrence avancée depuis l'après-horizon n'est pas vue par la boucle : on relit les déplacements.
      for (const m of moved.get(uid) ?? []) { const e = new ICAL.Event(m); add(m, e.startDate, e.endDate); }
    } catch {
      // Un événement mal formé ne doit pas masquer les autres.
    }
  }
  found.sort((x, y) => x[0] - y[0]);
  const merged: [number, number][] = [];
  for (const [a, b] of found) {
    const last = merged.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b); else merged.push([a, b]);
  }
  return merged.slice(0, MAX_BUSY).map(([a, b]) => ({ start: new Date(a), end: new Date(b) }));
}
