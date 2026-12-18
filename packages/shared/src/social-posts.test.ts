import { describe, expect, it } from "vitest";
import { socialPosts } from "./social-posts";

const ctx = { company: "XCELL CARS", city: "Nantes", pageUrl: "https://relais-vtc.fr/xcell-cars", vehicle: "Peugeot 508" };

describe("socialPosts", () => {
  it("4 publications, une par semaine à partir du lundi de la semaine donnée", () => {
    const posts = socialPosts(ctx, new Date("2026-12-18T10:00:00Z"));
    expect(posts).toHaveLength(4);
    expect(posts.map((p) => p.weekOf)).toEqual(["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04"]);
  });
  it("chaque publication est différente, contient le lien et la ville, sans repère oublié", () => {
    const posts = socialPosts(ctx, new Date("2026-12-18T10:00:00Z"));
    expect(new Set(posts.map((p) => p.text)).size).toBe(4);
    for (const p of posts) {
      expect(p.text).toContain("https://relais-vtc.fr/xcell-cars");
      expect(p.text).toContain("Nantes");
      expect(p.text).not.toMatch(/[{}]/);
      expect(p.text.length).toBeLessThanOrEqual(500);
      expect(p.title.length).toBeGreaterThan(3);
    }
  });
  it("le thème tourne avec la semaine de l'année (pas toujours les mêmes 4)", () => {
    const a = socialPosts(ctx, new Date("2026-12-18T10:00:00Z")).map((p) => p.title);
    const b = socialPosts(ctx, new Date("2027-01-01T10:00:00Z")).map((p) => p.title);
    expect(b[0]).toBe(a[2]);
  });
  it("sans ville ni véhicule", () => {
    const posts = socialPosts({ ...ctx, city: null, vehicle: null }, new Date("2026-12-18T10:00:00Z"));
    for (const p of posts) expect(p.text).not.toMatch(/undefined|null| à \.|  /);
  });
});
