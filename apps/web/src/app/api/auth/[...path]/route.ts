import { hasFullApp, isPilotMagicLinkEnabled } from "@/lib/pilot-config";
import { getAuth } from "@/lib/neon-auth";
import { isPrivateStage } from "@/lib/private-access";

// Proxy vers Neon Auth : inscription, connexion, codes, session.
// L'instance est créée à la première requête : le site se construit même sans les variables Neon Auth.
type Handlers = ReturnType<ReturnType<typeof getAuth>["handler"]>;
type Method = keyof Handlers;
type Ctx = { params: Promise<{ path: string[] }> };

let handlers: Handlers | null = null;
const forward = (method: Method) => async (req: Request, ctx: Ctx) => {
  // Le pilote ne permet les SMS que via les actions serveur filtrées et limitées.
  if (hasFullApp(process.env)) {
    const path=(await ctx.params).path;
    if(path.some(part=>!/^[a-zA-Z0-9_-]+$/.test(part)||part.toLowerCase()==="phone-number"))
      return Response.json({ error: "Utilisez le formulaire de connexion téléphonique." }, { status: 403 });
    const endpoint=path.join("/").toLowerCase();
    // Phase privée : aucun compte créé en contournant le formulaire (adresse directe, Google…).
    if(isPrivateStage(process.env)&&/^(sign-up|callback|oauth2|sign-in\/(social|oauth2|anonymous))(\/|$)/.test(endpoint))
      return Response.json({error:"Comptes ouverts sur invitation."},{status:403});
    if(["sign-in/magic-link","sign-in/email-otp","email-otp/send-verification-otp"].includes(endpoint)
      ||(endpoint==="magic-link/verify"&&(!isPilotMagicLinkEnabled(process.env)||method!=="GET")))
      return Response.json({error:"Utilisez le formulaire de connexion par e-mail."},{status:403});
  }
  handlers ??= getAuth().handler();
  return handlers[method](req, ctx);
};

export const GET = forward("GET");
export const POST = forward("POST");
export const PUT = forward("PUT");
export const PATCH = forward("PATCH");
export const DELETE = forward("DELETE");
