import { describe, expect, it, vi } from "vitest";

type Query = { text: string; values: unknown[] };
const queries: Query[] = [];
const fakeSql = (strings: TemplateStringsArray, ...values: unknown[]): Query => ({ text: strings.join("?"), values });
const reply = vi.fn();
vi.mock("@/lib/db", () => ({
  withUser: async (_id: string, build: (sql: typeof fakeSql) => Query[]) => {
    queries.push(...build(fakeSql));
    return reply();
  },
}));
const { findClientByPhone } = await import("./match-client");

describe("findClientByPhone", () => {
  it("compare les 9 derniers chiffres et renvoie le client", async () => {
    reply.mockReturnValue([[{ id: "c1", full_name: "Sophie Leroy", rides: "3" }]]);
    await expect(findClientByPhone("u1", "+33612345678")).resolves.toEqual({ id: "c1", fullName: "Sophie Leroy", rideCount: 3 });
    expect(queries[0]!.values).toContain("612345678");
    expect(queries[0]!.text).toContain("app.clients");
  });

  it("aucun client : null", async () => {
    reply.mockReturnValue([[]]);
    await expect(findClientByPhone("u1", "+33612345678")).resolves.toBeNull();
  });
});
