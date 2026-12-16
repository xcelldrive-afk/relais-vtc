import { getAuth } from "@/lib/neon-auth";

// Proxy vers Neon Auth : inscription, connexion, codes, session.
export const { GET, POST, PUT, PATCH, DELETE } = getAuth().handler();
