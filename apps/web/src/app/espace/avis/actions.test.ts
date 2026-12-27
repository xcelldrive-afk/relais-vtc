import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: async () => "d1" }));
vi.mock("@/lib/db", () => ({ withUser: vi.fn(), sqlOwner: vi.fn() }));
const setShow = vi.fn();
vi.mock("@/lib/reviews", () => ({ setShowReviews: (...a: unknown[]) => setShow(...a) }));
const { showReviewsAction } = await import("./actions");

beforeEach(() => vi.clearAllMocks());

describe("showReviewsAction", () => {
  it("publie", async () => {
    await showReviewsAction(true);
    expect(setShow).toHaveBeenCalledWith("d1", true);
  });
  it("retire", async () => {
    await showReviewsAction(false);
    expect(setShow).toHaveBeenCalledWith("d1", false);
  });
});
