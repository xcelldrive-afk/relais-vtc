import { beforeEach, describe, expect, it, vi } from "vitest";

const feed = { rides: null as unknown[] | null, calls: [] as string[] };
vi.mock("@/lib/calendar/feed", () => ({
  getFeedRides: async (t: string) => {
    feed.calls.push(t);
    return feed.rides;
  },
}));
const { GET } = await import("./route");

const TOKEN = "A".repeat(43);
const call = (token: string) => GET(new Request(`https://relais.example/api/agenda/${token}`), { params: Promise.resolve({ token }) });

beforeEach(() => {
  feed.rides = null;
  feed.calls.length = 0;
});

describe("GET /api/agenda/<jeton>", () => {
  it("jeton inconnu ou révoqué : 404, jamais mis en cache", async () => {
    const res = await call(TOKEN);
    expect(res.status).toBe(404);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it("le suffixe .ics est accepté", async () => {
    feed.rides = [];
    const res = await call(`${TOKEN}.ics`);
    expect(res.status).toBe(200);
    expect(feed.calls).toEqual([TOKEN]);
  });

  it("calendrier iCalendar, privé, non indexé", async () => {
    feed.rides = [{
      id: "b1", reference: "RV-1", pickupAt: new Date("2026-12-18T07:30:00Z"), durationS: 1800, pickupAddress: "A",
      dropoffAddress: "B", status: "confirmed", clientName: "Jeanne", drivenByMe: true,
    }];
    const res = await call(TOKEN);
    expect(res.headers.get("content-type")).toBe("text/calendar; charset=utf-8");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(res.headers.get("x-robots-tag")).toBe("noindex");
    const body = await res.text();
    expect(body).toContain("UID:b1@relais-vtc");
    expect(body).toContain("URL:https://relais.example/espace/courses/b1");
  });
});
