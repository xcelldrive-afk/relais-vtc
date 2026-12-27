import type { CurrentUser } from "@/lib/auth";
export function passengerIdentity(user:CurrentUser|null){
  if(!user)return null;
  const email=user.emailVerified===true&&typeof user.email==="string"&&user.email?user.email:null;
  const phone=typeof user.verifiedPhone==="string"&&/^\+[0-9]{8,15}$/.test(user.verifiedPhone)?user.verifiedPhone:null;
  return email||phone ? {id:user.id,email,phone} : null;
}
