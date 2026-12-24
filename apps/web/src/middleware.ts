import { NextResponse, type NextRequest } from "next/server";
import { isDriverPilot } from "@/lib/pilot-config";
import { getAuth } from "@/lib/neon-auth";
import { isMobilePilotHost, mobilePilotGate, protectedRelaisPath } from "@/lib/mobile-pilot-gate";

// Espace chauffeur et administration réservés aux personnes connectées.
export default async function middleware(request: NextRequest) {
  const gate = await mobilePilotGate(request, process.env);
  if (gate) return gate;
  const path = request.nextUrl.pathname;
  const passenger = isDriverPilot(process.env) && (path === "/passager" || path.startsWith("/passager/"));
  const response = protectedRelaisPath(path)
    ? await getAuth().middleware({ loginUrl: passenger ? "/connexion?espace=passager" : "/connexion" })(request)
    : NextResponse.next();
  if (isMobilePilotHost(request, process.env)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

// La barrière dédiée doit s’appliquer aux pages ET aux requêtes API.
export const config = { matcher: ["/:path*"] };
