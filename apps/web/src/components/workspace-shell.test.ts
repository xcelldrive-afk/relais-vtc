import * as React from "react";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ADMIN_MAIN, ADMIN_TOOL_GROUPS, DRIVER_MAIN, DRIVER_TOOL_GROUPS } from "@/lib/pilot-workspace-tools";

const path = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => path() }));
vi.mock("next/link", () => ({ default: ({ children, href, prefetch: _p, ...rest }: { children: ReactNode; href: string; prefetch?: boolean }) => createElement("a", { href, ...rest }, children) }));
const { WorkspaceShell } = await import("./workspace-shell");
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

const driver = (at: string) => { path.mockReturnValue(at); return renderToStaticMarkup(createElement(WorkspaceShell, { home: "/espace", name: "Relais VTC", main: DRIVER_MAIN, groups: DRIVER_TOOL_GROUPS, label: "Navigation chauffeur", menuHref: "/espace/menu", actions: null } as never, "contenu")); };
const parts = (h: string) => { const i = h.lastIndexOf("<nav"); return [h.slice(0, i), h.slice(i)] as const; };
const current = (h: string) => [...h.matchAll(/href="([^"]+)" aria-current="(\w+)"/g)].map((m) => [m[1], m[2]]);

it("accueil : un seul repère dans le menu latéral et dans la barre du bas", () => {
  const [side, bar] = parts(driver("/espace"));
  expect(current(side)).toEqual([["/espace", "page"]]);
  expect(current(bar)).toEqual([["/espace", "page"]]);
  for (const l of ["Courses", "Agenda", "Clients", "Menu"]) expect(bar).toContain(l);
  expect(side + bar).not.toContain('href="/admin');
});
it("outil précis actif, son groupe ouvert, onglet Menu sur téléphone", () => {
  const [side, bar] = parts(driver("/espace/propositions/partages"));
  expect(current(side)).toEqual([["/espace/propositions/partages", "page"]]);
  expect(side.match(/<details[^>]* open=""/g)).toHaveLength(1);
  expect(current(bar)).toEqual([["/espace/menu", "location"]]);
});
it("sous-page d'une course : outil précis à gauche, onglet Courses en bas", () => {
  const [side, bar] = parts(driver("/espace/courses/devis"));
  expect(current(side)).toEqual([["/espace/courses/devis", "page"]]);
  expect(current(bar)).toEqual([["/espace/courses", "location"]]);
});
it("route ressemblante : aucun outil marqué", () => expect(current(parts(driver("/espace/profil-old"))[0])).toEqual([]));
it("plein écran : la navigation disparaît, le contenu reste", () => expect(driver("/espace/conduite")).toBe("contenu"));
it("administration : aucun lien vers l'espace chauffeur dans les menus", () => {
  path.mockReturnValue("/admin/dispatch/vigilance");
  const h = renderToStaticMarkup(createElement(WorkspaceShell, { home: "/admin", name: "Administration", main: ADMIN_MAIN, groups: ADMIN_TOOL_GROUPS, label: "Navigation administration", menuHref: "/admin/menu", actions: null } as never));
  expect(current(parts(h)[0])).toEqual([["/admin/dispatch/vigilance", "page"]]);
  expect(h).not.toContain('href="/espace');
});
