import { afterEach, describe, expect, it, vi } from "vitest";
import { startSentry } from "./sentry-lazy";

afterEach(() => vi.unstubAllGlobals());
describe("suivi des erreurs différé", () => {
  it("n'arrive qu'après l'affichage, et envoie les erreurs survenues avant", async () => {
    const on = new Map<string, ((e: unknown) => void)[]>(), fire = (n: string, e: unknown) => on.get(n)?.slice().forEach((f) => f(e));
    vi.stubGlobal("addEventListener", (n: string, f: (e: unknown) => void) => on.set(n, [...(on.get(n) ?? []), f]));
    vi.stubGlobal("removeEventListener", (n: string, f: (e: unknown) => void) => on.set(n, (on.get(n) ?? []).filter((x) => x !== f)));
    vi.stubGlobal("document", { readyState: "loading" });
    vi.stubGlobal("requestIdleCallback", (f: () => void) => f());
    const captureException = vi.fn(), init = vi.fn(), load = vi.fn(async () => ({ captureException }) as never);
    startSentry(load, init);
    expect(load).not.toHaveBeenCalled();
    const error = new Error("tôt");
    fire("unhandledrejection", { reason: error });
    fire("load", {});
    await vi.waitFor(() => expect(captureException).toHaveBeenCalledWith(error));
    expect(init).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledOnce();
  });
});
