import { expect, it, vi } from "vitest";
import { parseSession, revokeFix, sendFix } from "./position";

const s = { bookingId: "b", token: "a.b" }, f = { lat: 47, lon: -1, at: 0 };
const reply = (status: number) => vi.fn(async (..._args: unknown[]) => new Response(null, { status })) as unknown as typeof fetch & { mock: { calls: [string, RequestInit][] } };

it("envoie seulement la position, avec le jeton de la course", async () => {
  const fetchFn = reply(200);
  expect(await sendFix("https://x.test", s, f, fetchFn)).toBe("sent");
  const [url, init] = fetchFn.mock.calls[0]!;
  expect(url).toBe("https://x.test/api/position");
  expect(init.body).toBe('{"lat":47,"lon":-1}');
  expect(init.credentials).toBe("omit");
  expect(init.headers).toEqual({ "content-type": "application/json", authorization: "Bearer a.b" });
});
it("course finie ou jeton refusé : arrêt. Panne : nouvel essai", async () => {
  expect(await sendFix("https://x.test", s, f, reply(409))).toBe("stop");
  expect(await sendFix("https://x.test", s, f, reply(401))).toBe("stop");
  expect(await sendFix("https://x.test", s, f, reply(503))).toBe("retry");
  expect(await sendFix("https://x.test", s, f, vi.fn().mockRejectedValue(new Error("réseau")) as unknown as typeof fetch)).toBe("retry");
});
it("session illisible : rien n'est envoyé", () => { for (const r of [null, "", "{", "{}", "[]"]) expect(parseSession(r)).toBeNull(); });

it("révoque uniquement le jeton de la session, sans coordonnées",async()=>{const fn=reply(200);expect(await revokeFix("https://x.test",s,fn)).toBe(true);const [url,init]=fn.mock.calls[0]!;expect(url).toBe("https://x.test/api/position");expect(init.method).toBe("DELETE");expect(init.headers).toEqual({authorization:"Bearer a.b"});expect(init.body).toBeUndefined();expect(await revokeFix("https://x.test",s,reply(409))).toBe(true);expect(await revokeFix("https://x.test",s,reply(503))).toBe(false);});
