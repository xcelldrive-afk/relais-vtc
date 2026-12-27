import { afterEach, beforeEach, expect, it, vi } from "vitest";

const owner = vi.fn(), withUser = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner, withUser: (id: string, run: (sql: (s: TemplateStringsArray, ...v: unknown[]) => unknown) => unknown[]) => withUser(id, run((s, ...v) => [s.join("?"), ...v])) }));
const { CalendarImportError, linkCalendar, listBusy, readCalendar, refreshCalendars, seal, unseal } = await import("./import");

const driver = "11111111-1111-4111-8111-111111111111", secret = "https://calendar.google.com/calendar/ical/moi%40exemple.test/private-secret/basic.ics";
const day = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10).replaceAll("-", "");
const ics = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:1\r\nSUMMARY:Rendez-vous privé\r\nLOCATION:Chez moi\r\nDTSTART:${day}T100000Z\r\nDTEND:${day}T110000Z\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`;
beforeEach(() => { vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "secret-fictif-de-test-assez-long-2026"); owner.mockReset().mockResolvedValue([]); withUser.mockReset().mockResolvedValue([[]]); });
afterEach(() => vi.unstubAllEnvs());

it("l'adresse est chiffrée, différente à chaque fois, et illisible si elle a été modifiée", () => {
  const a = seal(secret)!, b = seal(secret)!;
  expect(a).not.toBe(b);
  expect(Buffer.from(a, "base64url").toString("latin1")).not.toContain("private-secret");
  expect(unseal(a)).toBe(secret);
  const altered = Buffer.from(a, "base64url"); altered[altered.length - 1]! ^= 1;
  expect(unseal(altered.toString("base64url"))).toBeNull();
  vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "un-autre-secret-fictif-assez-long-2026");
  expect(unseal(a)).toBeNull();
});

it("relier : lu d'abord, puis seules les heures partent en base", async () => {
  const fetchFn = vi.fn().mockResolvedValue(new Response(ics));
  expect(await linkCalendar(driver, secret, fetchFn)).toBe(1);
  const sent = JSON.stringify([withUser.mock.calls, owner.mock.calls]);
  for (const t of ["private-secret", "Rendez-vous", "Chez moi"]) expect(sent).not.toContain(t);
  expect(sent).toContain("T10:00:00.000Z");
});

it("adresse refusée ou agenda illisible : rien n'est enregistré", async () => {
  const fetchFn = vi.fn().mockResolvedValue(new Response("<html>"));
  await expect(linkCalendar(driver, "https://exemple.test/a.ics", fetchFn)).rejects.toMatchObject({ reason: "address" });
  expect(fetchFn).not.toHaveBeenCalled();
  await expect(linkCalendar(driver, secret, fetchFn)).rejects.toMatchObject({ reason: "unreadable" });
  expect(withUser).not.toHaveBeenCalled();
});

it("une redirection ne sort jamais du fournisseur", async () => {
  const to = (location: string) => new Response(null, { status: 302, headers: { location } });
  for (const bad of ["http://169.254.169.254/latest", "https://pirate.test/a.ics", "https://outlook.live.com/a.ics"]) {
    const fetchFn = vi.fn().mockResolvedValueOnce(to(bad)).mockResolvedValue(new Response(ics));
    await expect(readCalendar(secret, fetchFn), bad).rejects.toBeInstanceOf(CalendarImportError);
    expect(fetchFn).toHaveBeenCalledOnce();
  }
  const ok = vi.fn().mockResolvedValueOnce(to("https://calendar.google.com/calendar/ical/b/basic.ics")).mockResolvedValueOnce(new Response(ics));
  expect(await readCalendar(secret, ok)).toContain("VCALENDAR");
});

it("relecture : une panne est notée sans effacer les heures connues ni journaliser l'adresse", async () => {
  const sealed = seal(secret)!, log = vi.spyOn(console, "error").mockImplementation(() => {});
  owner.mockResolvedValueOnce([{ driver_id: driver, sealed_url: sealed }]);
  expect(await refreshCalendars(null, vi.fn().mockRejectedValue(new Error(secret)))).toBe(0);
  expect(owner.mock.calls[1]!.slice(1)).toEqual([driver, sealed, null]);
  expect(JSON.stringify(log.mock.calls)).not.toContain("private-secret");
  owner.mockResolvedValueOnce([{ driver_id: driver, sealed_url: sealed }]);
  expect(await refreshCalendars(null, vi.fn().mockResolvedValue(new Response(ics)))).toBe(1);
  log.mockRestore();
});

it("lecture en panne : aucune heure, la page s'ouvre", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  withUser.mockRejectedValueOnce(Object.assign(new Error("x"), { code: "57014" }));
  expect(await listBusy(driver, new Date(), new Date())).toEqual([]);
  log.mockRestore();
});
