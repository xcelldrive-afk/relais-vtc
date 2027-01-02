import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const guard = vi.fn(), create = vi.fn();
vi.mock("@/lib/driver-guard", () => ({ driverIdOrRedirect: () => guard() }));
vi.mock("@/lib/clients", async orig => ({ ...(await orig<typeof import("@/lib/clients")>()), createClient: (...args: unknown[]) => create(...args) }));
vi.mock("next/navigation", () => ({ redirect: (url: string) => { throw new Error("REDIRECT:" + url); } }));
const { addClientAction } = await import("./actions");
const ID = "22222222-2222-2222-2222-222222222222";
const f = () => { const data = new FormData(); data.set("fullName", "Fictif"); data.set("ownerDriverId", "untrusted"); return data; };
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("RELAIS_PILOT", "1"); guard.mockResolvedValue("driver"); });
afterEach(() => vi.unstubAllEnvs());
describe("action ajouter un client", () => {
  it("identité issue de la session et redirection vers la fiche", async () => {
    create.mockResolvedValue({status:"saved",id:ID});
    await expect(addClientAction(ID,null,f())).rejects.toThrow("REDIRECT:/espace/clients/" + ID);
    expect(create).toHaveBeenCalledWith("driver", ID, {fullName:"Fictif", phone:"", email:"",company:"",notes:""});
  });
  it("refuse hors pilote avant la lecture et l'écriture", async () => {
    vi.stubEnv("RELAIS_PILOT","0"); vi.stubEnv("VERCEL_GIT_COMMIT_REF","main");
    expect(await addClientAction(ID,null,f())).toMatchObject({error:expect.any(String)});
    expect(guard).not.toHaveBeenCalled(); expect(create).not.toHaveBeenCalled();
  });
  it("ne fusionne pas de client ressemblant", async () => {
    create.mockResolvedValue({status:"duplicate"});
    expect(await addClientAction(ID,null,f())).toMatchObject({error:expect.stringContaining("déjà")});
  });
});
