import type { NextRequest } from "next/server";
import { isDriverPilot } from "@/lib/pilot-config";
import { getAuth } from "@/lib/neon-auth";

// Espace chauffeur et administration réservés aux personnes connectées.
export default function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const passenger = isDriverPilot(process.env) && (path === "/passager" || path.startsWith("/passager/"));
  return getAuth().middleware({ loginUrl: passenger ? "/connexion?espace=passager" : "/connexion" })(request);
}

export const config = { matcher: ["/espace/:path*", "/bienvenue", "/admin/:path*", "/entreprises/:path*", "/passager/:path*"] };
