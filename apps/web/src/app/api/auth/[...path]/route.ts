import { isDriverPilot } from "@/lib/pilot-config";
import { getAuth } from "@/lib/neon-auth";

// Proxy vers Neon Auth : inscription, connexion, codes, session.
// L'instance est créée à la première requête : le site se construit même sans les variables Neon Auth.
type Handlers = ReturnType<ReturnType<typeof getAuth>["handler"]>;
type Method = keyof Handlers;
type Ctx = { params: Promise<{ path: string[] }> };

let handlers: Handlers | null = null;
const forward = (method: Method) => async (req: Request, ctx: Ctx) => {
  // Le pilote ne permet les SMS que via les actions serveur filtrées et limitées.
  if (isDriverPilot(process.env) && (await ctx.params).path.some(part=>!/^[a-zA-Z0-9_-]+$/.test(part)||part.toLowerCase()==="phone-number")) {
    return Response.json({ error: "Utilisez le formulaire de connexion téléphonique." }, { status: 403 });
  }
  handlers ??= getAuth().handler();
  return handlers[method](req, ctx);
};

export const GET = forward("GET");
export const POST = forward("POST");
export const PUT = forward("PUT");
export const PATCH = forward("PATCH");
export const DELETE = forward("DELETE");
