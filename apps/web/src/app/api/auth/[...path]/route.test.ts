import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@neon/auth/next/server", () => ({
  createNeonAuth: () => {
    throw new Error("créée trop tôt");
  },
}));

describe("route proxy /api/auth", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("le proxy du pilote bloque les endpoints téléphone bruts, même si les SMS sont activés",async()=>{
    vi.stubEnv("RELAIS_PILOT","1");
    vi.stubEnv("RELAIS_PILOT_PHONE_AUTH","1");
    const { POST }=await import("./route");
    for(const path of [["phone-number","send-otp"],["phone-number","verify"],["sign-in","phone-number"],["phone-number/send-otp"],["phone%2dnumber","send-otp"]]){
      const response=await POST(new Request("http://localhost/api/auth/"+path.join("/"),{method:"POST"}),{params:Promise.resolve({path})});
      expect(response.status).toBe(403);
    }
  });
  it("bloque les envois directs de liens et codes de connexion dans le pilote",async()=>{
    vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_MAGIC_LINK","1");
    const {POST}=await import("./route");
    for(const path of [["sign-in","magic-link"],["sign-in","email-otp"],["email-otp","send-verification-otp"]]){
      const response=await POST(new Request("http://localhost/api/auth/"+path.join("/"),{method:"POST"}),{params:Promise.resolve({path})});
      expect(response.status).toBe(403);
    }
  });
  it("essai privé : ni inscription directe ni compte Google",async()=>{
    vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("RELAIS_APP_COMPLETE","1");
    const {POST,GET}=await import("./route");
    for(const path of [["sign-up","email"],["sign-in","social"],["sign-in","oauth2"],["callback","google"],["Sign-Up","email"]])
      for(const call of [POST,GET])expect((await call(new Request("http://localhost/api/auth/"+path.join("/"),{method:call===POST?"POST":"GET"}),{params:Promise.resolve({path})})).status).toBe(403);
  });
  it("ne transmet pas les vérifications de lien lorsque la méthode est désactivée",async()=>{
    vi.stubEnv("RELAIS_PILOT","1");vi.stubEnv("RELAIS_PILOT_MAGIC_LINK","0");
    const {GET}=await import("./route");
    const response=await GET(new Request("http://localhost/api/auth/magic-link/verify?token=fixture"),{params:Promise.resolve({path:["magic-link","verify"]})});
    expect(response.status).toBe(403);
  });
  it("se charge même sans variables Neon Auth (le build du site ne casse pas)", async () => {
    vi.stubEnv("NEON_AUTH_BASE_URL", "");
    vi.stubEnv("NEON_AUTH_COOKIE_SECRET", "");
    await expect(import("./route")).resolves.toHaveProperty("POST");
  });
});
