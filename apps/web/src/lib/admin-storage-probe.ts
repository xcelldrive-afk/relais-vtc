import "server-only";
export type StorageProbeResult={status:"blocked"|"passed"|"failed"|"cleanup_unverified";written:boolean;read:boolean;anonymousDenied:boolean;signedRead:boolean;deleted:boolean};
export async function runAdminStorageProbe(_adminId:string,_env:Record<string,string|undefined>=process.env):Promise<StorageProbeResult>{return {status:"blocked",written:false,read:false,anonymousDenied:false,signedRead:false,deleted:false};}
