import { describe, expect, it } from "vitest";
import { nextLiveState } from "./live-count";

describe("nextLiveState", () => {
  it("nouvelle notification : la page se met à jour", () => {
    expect(nextLiveState(1, 2)).toEqual({ count: 2, refresh: true });
  });
  it("rien de neuf : pas de rechargement", () => {
    expect(nextLiveState(2, 2)).toEqual({ count: 2, refresh: false });
  });
  it("notifications lues ailleurs : le compteur baisse sans recharger", () => {
    expect(nextLiveState(3, 0)).toEqual({ count: 0, refresh: false });
  });
  it("réponse invalide : on garde le compteur", () => {
    expect(nextLiveState(2, Number.NaN)).toEqual({ count: 2, refresh: false });
    expect(nextLiveState(2, -1)).toEqual({ count: 2, refresh: false });
  });
});
