import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PastePanel } from "./paste-panel";

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());
const html = (reader?: "anthropic" | "mistral") => renderToStaticMarkup(createElement(PastePanel, { onDraft: () => {}, reader }));

it("annonce Anthropic et accepte les captures par défaut", () => {
  expect(html()).toContain("Anthropic");
  expect(html()).toContain("Une capture");
});
it("en secours Mistral : le bon service est annoncé et les captures, non lues, ne sont pas proposées", () => {
  const h = html("mistral");
  expect(h).toContain("Mistral");
  expect(h).not.toContain("Anthropic");
  expect(h).not.toContain("Une capture");
  expect(h).toContain("Un vocal");
});
