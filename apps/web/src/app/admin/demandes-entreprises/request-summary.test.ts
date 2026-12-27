import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { RequestSummary } from "./request-summary";

// Les composants partagés comptent sur la transformation JSX de Next.
vi.stubGlobal("React", React);

const request = {
  company:"Exemple Nantes", center:"OPS", pickup:"Gare de Nantes", dropoff:"Aéroport Nantes Atlantique",
  date:"2026-12-23T09:30", passengers:2, seen:false, past:false,
  quote:{ amount:4250, expires:"2026-12-22T13:00", published:true, response:"proceed" as const },
};

it("rend lisibles le trajet, le prix et la priorité, sans se fier à la couleur", () => {
  const html = renderToStaticMarkup(React.createElement(RequestSummary, { request, nowParis:"2026-12-22T13:00" }));
  for (const label of ["Gare de Nantes","Aéroport Nantes Atlantique","42,50","2 passagers","Poursuite demandée","Devis expiré","À lire"]) {
    expect(html).toContain(label);
  }
  expect(html).toContain('dateTime="2026-12-23T09:30"');
});

it("n’invente aucun prix si le devis n’existe pas", () => {
  const html = renderToStaticMarkup(React.createElement(RequestSummary, { request:{ ...request, quote:null }, nowParis:"2026-12-22T13:00" }));
  expect(html).toContain("À chiffrer");
  expect(html).not.toContain("€");
});
