import { beforeEach, expect, it, vi } from "vitest";

const writeIssue = vi.fn(), stepIssue = vi.fn(), scheduleAlerts = vi.fn(), revalidatePath = vi.fn();
class IssueError extends Error { constructor(public reason: string) { super(reason); } }
vi.mock("@/lib/rides/issues", () => ({ writeIssue, stepIssue, IssueError }));
vi.mock("@/lib/alerts", () => ({ scheduleAlerts }));
vi.mock("next/cache", () => ({ revalidatePath }));
const { stepIssueAction, writeIssueAction } = await import("./issue-actions");

const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };
beforeEach(() => vi.clearAllMocks());

it("message envoyé : chauffeur alerté, page relue", async () => {
  expect(await writeIssueAction("t", null, form({ kind: "price", message: " Bonjour " }))).toMatchObject({ info: expect.any(String) });
  expect(writeIssue).toHaveBeenCalledWith("t", "price", "Bonjour");
  expect(scheduleAlerts).toHaveBeenCalledOnce();
  expect(revalidatePath).toHaveBeenCalledWith("/suivi/t");
});
it("refus : message clair, aucune alerte", async () => {
  writeIssue.mockRejectedValueOnce(new IssueError("limit"));
  expect(await writeIssueAction("t", null, form({ message: "x" }))).toMatchObject({ error: expect.stringContaining("beaucoup de messages") });
  expect(scheduleAlerts).not.toHaveBeenCalled();
});
it("aide ou clôture : une étape inconnue ne demande jamais l'aide", async () => {
  await stepIssueAction("t", null, form({ step: "escalate" }));
  await stepIssueAction("t", null, form({ step: "autre" }));
  expect(stepIssue.mock.calls.map((c) => c[1])).toEqual(["escalate", "resolved"]);
});
