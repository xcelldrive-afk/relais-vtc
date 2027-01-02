import { beforeEach, expect, it, vi } from "vitest";

const owner = vi.fn(), withUser = vi.fn();
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ sqlOwner: () => owner, withUser: (id: string, run: (sql: unknown) => unknown[]) => withUser(id, run) }));
const { answerAsAdmin, answerIssue, countAdminIssues, getClientIssue, IssueError, stepIssue, writeIssue } = await import("./issues");
const { issueKindsFor } = await import("./issue-kinds");

const token = "a".repeat(24), id = "11111111-1111-4111-8111-111111111111";
beforeEach(() => { owner.mockReset().mockResolvedValue([]); withUser.mockReset().mockResolvedValue([[]]); });

it("jeton ou course mal formés : refus sans interroger la base", async () => {
  await expect(writeIssue("court", "other", "Bonjour")).rejects.toMatchObject({ reason: "not_found" });
  await expect(stepIssue("court", "escalate")).rejects.toBeInstanceOf(IssueError);
  await expect(answerIssue(id, "x", "Bonjour")).rejects.toMatchObject({ reason: "not_found" });
  await expect(answerAsAdmin(id, "x", "Bonjour", true)).rejects.toMatchObject({ reason: "not_found" });
  expect(await getClientIssue("court")).toBeNull();
  expect(owner).not.toHaveBeenCalled();
  expect(withUser).not.toHaveBeenCalled();
});

it("traduit les refus de la base et laisse passer les vraies pannes", async () => {
  for (const [code, reason] of [["22023", "invalid"], ["P0001", "closed"], ["P0100", "limit"], ["P0002", "not_found"]]) {
    owner.mockRejectedValueOnce(Object.assign(new Error("refus"), { code }));
    await expect(writeIssue(token, "other", "Bonjour")).rejects.toMatchObject({ reason });
  }
  owner.mockRejectedValueOnce(Object.assign(new Error("panne"), { code: "57014" }));
  await expect(writeIssue(token, "other", "Bonjour")).rejects.toThrow("panne");
});

it("page de suivi : intacte avant la migration, échange daté ensuite", async () => {
  owner.mockRejectedValueOnce(Object.assign(new Error("absente"), { code: "42883" }));
  expect(await getClientIssue(token)).toBeNull();
  owner.mockResolvedValueOnce([{ can_write: true, can_escalate: false, kind: "price", status: "open", escalated: false, messages: [{ author: "client", company: null, body: "Bonjour", at: "2026-12-26T10:00:00Z" }] }]);
  const issue = await getClientIssue(token);
  expect(issue).toMatchObject({ canWrite: true, canEscalate: false, kind: "price", status: "open" });
  expect(issue!.messages[0]!.at.toISOString()).toBe("2026-12-26T10:00:00.000Z");
});

it("compteur illisible : l'accueil administrateur reste utilisable, sans détail au journal", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  withUser.mockRejectedValueOnce(Object.assign(new Error("secret"), { code: "57014" }));
  expect(await countAdminIssues(id)).toBeNull();
  expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  log.mockRestore();
});

it("motifs proposés selon la course", () => {
  expect(issueKindsFor("completed")).toEqual(["lost_item", "price", "service", "other"]);
  expect(issueKindsFor("accepted")).toEqual(["driver_absent", "price", "service", "other"]);
  expect(issueKindsFor("no_show")).toContain("driver_absent");
});
