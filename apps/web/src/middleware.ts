import type { NextRequest } from "next/server";
import { getAuth } from "@/lib/neon-auth";

// Espace chauffeur réservé aux personnes connectées.
export default function middleware(request: NextRequest) {
  return getAuth().middleware({ loginUrl: "/connexion" })(request);
}

export const config = { matcher: ["/espace/:path*", "/bienvenue"] };
