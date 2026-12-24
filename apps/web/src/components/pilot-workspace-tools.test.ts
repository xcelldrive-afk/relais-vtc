import * as React from "react";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ADMIN_TOOL_GROUPS, DRIVER_TOOL_GROUPS } from "@/lib/pilot-workspace-tools";

const path = vi.fn();
vi.mock("next/navigation", () => ({ usePathname: () => path() }));
vi.mock("next/link", () => ({ default: ({ children, href, ...rest }: { children: ReactNode; href: string }) => createElement("a", { href, ...rest }, children) }));
const { PilotWorkspaceTools } = await import("./pilot-workspace-tools");
beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

it("montre le contexte courant même replié et une unique destination active", () => {
  path.mockReturnValue("/espace/propositions/partages");
  const h = renderToStaticMarkup(createElement(PilotWorkspaceTools, { groups: DRIVER_TOOL_GROUPS, label: "Outils chauffeur" }));
  expect(h).toContain("<details");
  expect(h).toContain("<summary");
  expect(h.match(/aria-current=/g)).toHaveLength(1);
  expect(h).toContain('href="/espace/propositions/partages" aria-current="page"');
  expect(h.split("</summary>")[0]).toContain("Mes partages");
  expect(h).not.toContain("/admin/");
});
it("donne un repère de section sans marquer les parents du lien le plus précis", () => {
  path.mockReturnValue("/admin/dispatch/vigilance");
  const h = renderToStaticMarkup(createElement(PilotWorkspaceTools, { groups: ADMIN_TOOL_GROUPS, label: "Outils administration" }));
  expect(h).toContain('aria-label="Outils administration"');
  expect(h.match(/aria-current=/g)).toHaveLength(1);
  expect(h).toContain('href="/admin/dispatch/vigilance" aria-current="page"');
  expect(h).not.toContain("/espace/");
});
it("ne signale pas une page fictive comme active", () => {
  path.mockReturnValue("/admin/paiements-plus");
  const h = renderToStaticMarkup(createElement(PilotWorkspaceTools, { groups: ADMIN_TOOL_GROUPS, label: "Outils administration" }));
  expect(h).not.toContain("aria-current=");
});
