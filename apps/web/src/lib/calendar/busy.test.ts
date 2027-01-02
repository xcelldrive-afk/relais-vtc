import { describe, expect, it } from "vitest";
import { busyTimes, CalendarFormatError } from "./busy";
import { calendarSource } from "./source";

const now = new Date("2026-12-26T08:00:00Z");
const PARIS = `BEGIN:VTIMEZONE
TZID:Europe/Paris
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`;
const cal = (...events: string[]) => ["BEGIN:VCALENDAR", "VERSION:2.0", PARIS, ...events.map((e, i) => `BEGIN:VEVENT\n${e.includes("UID:") ? "" : `UID:e${i}@exemple\n`}${e}\nEND:VEVENT`), "END:VCALENDAR"].join("\n").replace(/\n/g, "\r\n");
const show = (text: string, at = now) => busyTimes(text, at).map((b) => `${b.start.toISOString().slice(0, 16)}/${b.end.toISOString().slice(0, 16)}`);

describe("heures occupées", () => {
  it("fuseau nommé, UTC, durée, et heure sans fuseau lue à Paris", () => {
    expect(show(cal(
      "DTSTART;TZID=Europe/Paris:20261227T100000\nDTEND;TZID=Europe/Paris:20261227T113000",
      "DTSTART:20261228T100000Z\nDURATION:PT45M",
      "DTSTART:20261229T100000\nDTEND:20261229T110000",
    ))).toEqual(["2026-12-27T09:00/2026-12-27T10:30", "2026-12-28T10:00/2026-12-28T10:45", "2026-12-29T09:00/2026-12-29T10:00"]);
  });
  it("journées entières, « disponible », annulés, passés, trop lointains et nos propres courses : ignorés", () => {
    expect(show(cal(
      "DTSTART;VALUE=DATE:20261227\nDTEND;VALUE=DATE:20261228",
      "DTSTART:20261227T100000Z\nDTEND:20261227T110000Z\nTRANSP:TRANSPARENT",
      "DTSTART:20261227T120000Z\nDTEND:20261227T130000Z\nSTATUS:CANCELLED",
      "DTSTART:20261201T120000Z\nDTEND:20261201T130000Z",
      "DTSTART:20270601T120000Z\nDTEND:20270601T130000Z",
      "UID:b1@relais-vtc\nDTSTART:20261227T140000Z\nDTEND:20261227T150000Z",
    ))).toEqual([]);
  });
  it("série hebdomadaire ancienne : exception, déplacement et annulation d'une occurrence", () => {
    const serie = "UID:s@exemple\nDTSTART;TZID=Europe/Paris:20240101T180000\nDTEND;TZID=Europe/Paris:20240101T190000\nRRULE:FREQ=WEEKLY;UNTIL=20270125T235959Z\nEXDATE;TZID=Europe/Paris:20261228T180000";
    const moved = "UID:s@exemple\nRECURRENCE-ID;TZID=Europe/Paris:20270104T180000\nDTSTART;TZID=Europe/Paris:20270105T090000\nDTEND;TZID=Europe/Paris:20270105T100000";
    const cancelled = "UID:s@exemple\nRECURRENCE-ID;TZID=Europe/Paris:20270111T180000\nDTSTART;TZID=Europe/Paris:20270111T180000\nDTEND;TZID=Europe/Paris:20270111T190000\nSTATUS:CANCELLED";
    expect(show(cal(serie, moved, cancelled))).toEqual(["2027-01-05T08:00/2027-01-05T09:00", "2027-01-18T17:00/2027-01-18T18:00", "2027-01-25T17:00/2027-01-25T18:00"]);
  });
  it("le passage à l'heure d'été garde l'heure locale d'une série", () => {
    expect(show(cal("DTSTART;TZID=Europe/Paris:20270321T100000\nDTEND;TZID=Europe/Paris:20270321T110000\nRRULE:FREQ=WEEKLY;COUNT=2"), new Date("2027-03-20T08:00:00Z")))
      .toEqual(["2027-03-21T09:00/2027-03-21T10:00", "2027-03-28T08:00/2027-03-28T09:00"]);
  });
  it("créneaux qui se touchent : réunis ; série sans fin : bornée", () => {
    expect(show(cal("DTSTART:20261227T100000Z\nDTEND:20261227T110000Z", "DTSTART:20261227T110000Z\nDTEND:20261227T120000Z"))).toEqual(["2026-12-27T10:00/2026-12-27T12:00"]);
    const many = busyTimes(cal("DTSTART:20200101T100000Z\nDTEND:20200101T103000Z\nRRULE:FREQ=DAILY"), now);
    expect(many.length).toBeGreaterThan(55);
    expect(many.length).toBeLessThanOrEqual(64);
  });
  it("une page web ou un fichier abîmé est refusé, jamais lu comme un agenda vide", () => {
    for (const t of ["<html>Connexion</html>", "", "BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n"]) expect(() => busyTimes(t, now), t).toThrow(CalendarFormatError);
  });
});

describe("adresses acceptées", () => {
  it("Google, Apple et Outlook en iCal", () => {
    expect(calendarSource(" https://calendar.google.com/calendar/ical/moi%40gmail.com/private-abc/basic.ics ")?.source).toBe("google");
    expect(calendarSource("webcal://p42-caldav.icloud.com/published/2/abc")).toMatchObject({ source: "apple", url: "https://p42-caldav.icloud.com/published/2/abc" });
    expect(calendarSource("https://outlook.office365.com/owa/calendar/abc/def/calendar.ics")?.source).toBe("outlook");
  });
  it("tout le reste est refusé", () => {
    for (const u of ["", "bonjour", "http://calendar.google.com/calendar/ical/a/basic.ics", "https://calendar.google.com/calendar/u/0/r", "https://calendar.google.com.pirate.test/calendar/ical/a/basic.ics",
      "https://calendar.google.com:8443/calendar/ical/a/basic.ics", "https://a:b@calendar.google.com/calendar/ical/a/basic.ics", "https://127.0.0.1/a.ics", "https://metadata.google.internal/a.ics", "file:///etc/passwd", "https://www.icloud.com/published/2/a"]) {
      expect(calendarSource(u), u).toBeNull();
    }
  });
});
