import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/neon-auth";

// Espace chauffeur et administration réservés aux personnes connectées.
export default function middleware(request: NextRequest) {
  return getAuth().middleware({ loginUrl: "/connexion" })(request);
}

export const config = { matcher: ["/espace/:path*", "/bienvenue", "/admin/:path*", "/entreprises/:path*", "/passager/:path*"] };
