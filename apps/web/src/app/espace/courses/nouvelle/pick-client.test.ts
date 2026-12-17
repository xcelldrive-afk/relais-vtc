import { describe, expect, it } from "vitest";
import { pickClient } from "./pick-client";

const known = { kind: "existing" as const, client: { id: "c1", fullName: "Mme Fictive", rideCount: 4 } };
const other = { id: "c2", fullName: "M. Exemple", rideCount: 1 };

describe("pickClient (après un collage)", () => {
  it("client reconnu par son téléphone : il remplace le choix", () => {
    expect(pickClient(known, other, { clientName: null, clientPhone: "0600000001" })).toEqual({ kind: "existing", client: other });
  });

  it("message sans nom ni téléphone : le client déjà choisi reste", () => {
    expect(pickClient(known, null, { clientName: null, clientPhone: null })).toBe(known);
  });

  it("message avec un autre nom : nouveau client à créer", () => {
    expect(pickClient(known, null, { clientName: "Mme Durand", clientPhone: null })).toEqual({ kind: "new", fullName: "Mme Durand", phone: "" });
  });

  it("aucun client choisi, message sans nom : client vide", () => {
    expect(pickClient({ kind: "new", fullName: "", phone: "" }, null, { clientName: null, clientPhone: null })).toEqual({ kind: "new", fullName: "", phone: "" });
  });
});
