import * as React from "react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AppError from "../app/error";
import GlobalError from "../app/global-error";

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

it.each([AppError, GlobalError])("propose une simple reprise d'affichage, sans exposer l'erreur brute", Component => {
  const reset = vi.fn();
  const html = renderToStaticMarkup(createElement(Component, { reset, error: Object.assign(new Error("détails privés de test"), { digest: "valeur-interne" }) }));
  expect(html).toContain('role="alert"');
  expect(html).toContain('type="button"');
  expect(html).toContain("Réessayer l’affichage");
  expect(html).toContain("vérifiez d’abord son état");
  expect(html).not.toContain("détails privés de test");
  expect(html).not.toContain("valeur-interne");
  expect(html).not.toContain("signalée");
  expect(reset).not.toHaveBeenCalled();
});
