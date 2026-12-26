import { NextResponse, type NextRequest } from "next/server";
import { hasFullApp } from "@/lib/pilot-config";
import { getAuth } from "@/lib/neon-auth";
import { isMobilePilotHost, mobilePilotGate, mobilePilotNeedsAccount, protectedRelaisPath } from "@/lib/mobile-pilot-gate";

// Espace chauffeur et administration réservés aux personnes connectées.
export default async function middleware(request: NextRequest) {
  const gate = await mobilePilotGate(request, process.env);
  if (gate) return gate;
  const path = request.nextUrl.pathname;
  const passenger = hasFullApp(process.env) && (path === "/reserver" || path === "/passager" || path.startsWith("/passager/"));
  const admin = hasFullApp(process.env) && (path === "/admin" || path.startsWith("/admin/"));
  const business = hasFullApp(process.env) && (path === "/entreprises" || path.startsWith("/entreprises/"));
  const needsMobileAccount = mobilePilotNeedsAccount(request, process.env);
  const response = (protectedRelaisPath(path) || needsMobileAccount)
    ? await getAuth().middleware({ loginUrl: passenger ? "/connexion?espace=passager" : admin ? "/connexion?espace=admin" : business ? "/connexion?espace=entreprise" : "/connexion" })(request)
    : NextResponse.next();
  // En mode compte seul, les API privées ne renvoient jamais une page de connexion.
  if (needsMobileAccount && (path === "/api" || path.startsWith("/api/")) && response.status >= 300 && response.status < 400) {
    return NextResponse.json({ok:false},{status:401,headers:{"X-Robots-Tag":"noindex, nofollow","Cache-Control":"private, no-store"}});
  }
  if (isMobilePilotHost(request, process.env)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    // Les fichiers compilés portent une empreinte et aucune donnée : le téléphone peut les garder.
    if (!path.startsWith("/_next/static/")) response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

// La barrière dédiée doit s’appliquer aux pages ET aux requêtes API.
export const config = { matcher: ["/:path*"] };
