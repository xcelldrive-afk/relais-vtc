import "server-only";
import {cookies} from "next/headers";
import {INVITATION_COOKIE,parsePendingInvite,serializePendingInvite,type ClientInvitation} from "./client-invitation";
export async function readPendingClientInvite(){return parsePendingInvite((await cookies()).get(INVITATION_COOKIE)?.value);}
export async function storePendingClientInvite(invitation:ClientInvitation){
 (await cookies()).set(INVITATION_COOKIE,serializePendingInvite(invitation),{httpOnly:true,sameSite:"lax",secure:process.env.VERCEL_ENV==="preview"||process.env.NODE_ENV==="production",path:"/",maxAge:86400});
}
export async function clearPendingClientInvite(){(await cookies()).delete(INVITATION_COOKIE);}
