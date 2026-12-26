/** Adresses d'agenda acceptées : l'adresse iCal privée de Google, Apple ou Outlook, rien d'autre (jamais une adresse libre lue par nos serveurs). */
export const CALENDAR_SOURCES = { google: "Google Agenda", apple: "Calendrier Apple", outlook: "Outlook" } as const;
export type CalendarSource = keyof typeof CALENDAR_SOURCES;

const HOSTS: readonly [CalendarSource, RegExp][] = [
  ["google", /^calendar\.google\.com$/],
  ["apple", /^p\d{1,3}-(caldav|calendars|calendarws)\.icloud\.com$/],
  ["outlook", /^outlook\.(live|office365|office)\.com$/],
];

export function calendarSource(raw: string): { source: CalendarSource; url: string } | null {
  const value = raw.trim().replace(/^webcals?:\/\//i, "https://");
  if (value.length > 2000) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  const source = HOSTS.find(([, host]) => host.test(url.hostname))?.[0];
  if (!source) return null;
  // Les pages normales de l'agenda ne sont pas des fichiers : seules les adresses iCal le sont.
  const ical = source === "google" ? /^\/calendar\/ical\/.+\.ics$/ : source === "apple" ? /^\/published\// : /\.ics$/;
  if (!ical.test(url.pathname)) return null;
  url.hash = "";
  return { source, url: url.href };
}
