/** Le lien public contient le code dans le fragment : jamais dans la query ou le référent HTTP. */
export type InviteKind="email"|"phone";
export type ClientInvitation={code:string;kind:InviteKind};
export const INVITATION_COOKIE="relais_client_invitation";
export function validClientInvitation(input:unknown):ClientInvitation|null{
 if(typeof input!=="object"||input===null)return null;
 const {code,kind}=input as {code?:unknown;kind?:unknown};
 if(typeof code!=="string"||!(/^[a-f0-9]{48}$/i.test(code))||(kind!=="email"&&kind!=="phone"))return null;
 return {code:code.toLowerCase(),kind};
}
export function buildClientInvitationUrl(origin:string,invitation:ClientInvitation){
 const url=new URL(origin),valid=validClientInvitation(invitation);
 if(!valid||url.pathname!=="/"||url.search||url.hash||url.username||url.password||!(url.protocol==="https:"||(url.protocol==="http:"&&["localhost","127.0.0.1"].includes(url.hostname))))throw Error("Lien d’invitation invalide");
 return `${url.origin}/invitation#${new URLSearchParams({code:valid.code,kind:valid.kind})}`;
}
export function parseClientInvitationFragment(fragment:string):ClientInvitation|null{
 if(!fragment.startsWith("#")||fragment.length>120)return null;
 const params=new URLSearchParams(fragment.slice(1));
 if([...params.keys()].length!==2||params.getAll("code").length!==1||params.getAll("kind").length!==1)return null;
 return validClientInvitation({code:params.get("code"),kind:params.get("kind")});
}
export function serializePendingInvite(input:ClientInvitation){return `${input.kind}.${input.code}`;}
export function parsePendingInvite(value:unknown):ClientInvitation|null{
 if(typeof value!=="string"||value.length>60)return null;
 const [kind,code,...rest]=value.split(".");return rest.length?null:validClientInvitation({kind,code});
}
export function invitationDestination(kind:InviteKind,verified:boolean){
 return verified?"/passager":kind==="phone"?"/connexion/telephone?mode=invitation":"/inscription?espace=passager";
}
