/** Only pass a verified identity derived on the server, never form-supplied identity. */
export type BookingContactPrefill={clientName:string;phone:string;email:string};
export function bookingContactPrefill(identity:{email:string|null;phone:string|null}|null,name:unknown):BookingContactPrefill|undefined{
 if(!identity)return undefined;
 const cleanName=typeof name==="string"?name.trim():"";
 const mail=identity.email?.trim()??"";
 const phone=identity.phone??"";
 return {clientName:cleanName.length>=2&&cleanName.length<=80&&!/[\u0000-\u001f\u007f]/.test(cleanName)?cleanName:"",
  email:mail.length<=120&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)?mail:"",
  phone:/^\+[0-9]{8,15}$/.test(phone)?phone:""};
}
