import {beforeEach,afterEach,it,expect,vi} from "vitest";
const send=vi.fn(), makeClient=vi.fn();vi.mock("@aws-sdk/client-s3",()=>({S3Client:class {constructor(config:unknown){makeClient(config)}send=send},PutObjectCommand:class{},DeleteObjectCommand:class{},GetObjectCommand:class {constructor(public input:unknown){}}}));vi.mock("@aws-sdk/s3-request-presigner",()=>({getSignedUrl:vi.fn()}));
import {getPrivateObject,getPrivateObjectUpTo,storageConfigured} from "./storage";
beforeEach(()=>{vi.clearAllMocks();for(const k of ["NEON_STORAGE_ENDPOINT","NEON_STORAGE_REGION","NEON_STORAGE_BUCKET","NEON_STORAGE_ACCESS_KEY_ID","NEON_STORAGE_SECRET_ACCESS_KEY"])vi.stubEnv(k,"fixture");vi.stubEnv("NEON_STORAGE_ENDPOINT","https://storage.example");vi.stubEnv("VERCEL_ENV","");vi.stubEnv("RELAIS_PILOT","");vi.stubEnv("VERCEL_GIT_COMMIT_REF","");});
afterEach(()=>vi.unstubAllEnvs());
it("lecture bornée, résultat strictement de la taille autorisée",async()=>{const bytes=new Uint8Array([1,2]);const transformToByteArray=vi.fn().mockResolvedValue(bytes);send.mockResolvedValueOnce({ContentLength:2,ContentRange:"bytes 0-1/2",Body:{transformToByteArray}});expect(await getPrivateObject("private/key",2)).toBe(bytes);expect(send.mock.calls[0][0].input).toMatchObject({Bucket:"fixture",Key:"private/key",Range:"bytes=0-2"});});
it("refuse taille réelle divergente avant consommation",async()=>{const transformToByteArray=vi.fn(),destroy=vi.fn();send.mockResolvedValueOnce({ContentLength:3,ContentRange:"bytes 0-2/9",Body:{transformToByteArray,destroy}});expect(await getPrivateObject("private/key",2)).toBeNull();expect(transformToByteArray).not.toHaveBeenCalled();expect(destroy).toHaveBeenCalled();});
it("refuse taille excessive avant fournisseur",async()=>{expect(await getPrivateObject("private/key",4_000_001)).toBeNull();expect(send).not.toHaveBeenCalled();});

it.each(["http://storage.example","https://user:pass@storage.example","https://storage.example/path","https://storage.example?secret=private","https://storage.example:9443","https://storage.example/#x"])("refuse un endpoint de stockage inattendu %s",async(endpoint)=>{
 vi.stubEnv("NEON_STORAGE_ENDPOINT",endpoint);
 expect(storageConfigured()).toBe(false);
 await expect(getPrivateObject("private/key",2)).rejects.toThrow("Stockage non configuré");
 expect(send).not.toHaveBeenCalled();
});
it("une preview non isolée ne doit jamais utiliser des clés génériques",async()=>{
 vi.stubEnv("VERCEL_ENV","preview");
 expect(storageConfigured()).toBe(false);
 await expect(getPrivateObject("private/key",2)).rejects.toThrow("Stockage non configuré");
 expect(send).not.toHaveBeenCalled();
});
it("la production refuse le seau pilote connu",()=>{
 vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("NEON_STORAGE_BUCKET","relais-vtc-pilote-prive");
 expect(storageConfigured()).toBe(false);
});

function stubPilotStorage(){
 const endpoint="https://br-pilot-fixture.storage.c-1.eu-central-1.aws.neon.tech";
 for(const [key,value] of Object.entries({VERCEL_ENV:"preview",VERCEL_GIT_COMMIT_REF:"release/pilote-chauffeurs-v1",RELAIS_PILOT:"1",NEON_STORAGE_ENDPOINT:endpoint,RELAIS_PILOT_STORAGE_ENDPOINT:endpoint,NEON_STORAGE_BUCKET:"pilot",RELAIS_PILOT_STORAGE_BUCKET:"pilot",NEON_STORAGE_REGION:"eu-central-1",NEON_STORAGE_ACCESS_KEY_ID:"",NEON_STORAGE_SECRET_ACCESS_KEY:"",RELAIS_PILOT_STORAGE_ACCESS_KEY_ID:"pilot-id",RELAIS_PILOT_STORAGE_SECRET_ACCESS_KEY:"pilot-secret"}))vi.stubEnv(key,value);
}
it("le client S3 du pilote utilise exclusivement la paire dédiée",async()=>{
 stubPilotStorage();vi.resetModules();
 const storage=await import("./storage");
 expect(storage.storageConfigured()).toBe(true);
 send.mockResolvedValueOnce({ContentLength:2,ContentRange:"bytes 0-1/2",Body:{transformToByteArray:async()=>new Uint8Array([1,2])}});
 await expect(storage.getPrivateObject("fixture/key",2)).resolves.toEqual(new Uint8Array([1,2]));
 expect(makeClient).toHaveBeenCalledWith(expect.objectContaining({credentials:{accessKeyId:"pilot-id",secretAccessKey:"pilot-secret"}}));
});
it("une clé générique résiduelle bloque le coffre du pilote",async()=>{
 stubPilotStorage();vi.stubEnv("NEON_STORAGE_ACCESS_KEY_ID","unexpected-generic");vi.stubEnv("NEON_STORAGE_SECRET_ACCESS_KEY","unexpected-generic-secret");vi.resetModules();
 const storage=await import("./storage");
 expect(storage.storageConfigured()).toBe(false);
 await expect(storage.getPrivateObject("private/key",2)).rejects.toThrow("Stockage non configuré");
 expect(send).not.toHaveBeenCalled();
});
it("production ignore les clés dédiées seules et jamais les utilise en secours",async()=>{
 stubPilotStorage();vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("VERCEL_GIT_COMMIT_REF","main");vi.stubEnv("RELAIS_PILOT","");vi.stubEnv("NEON_STORAGE_ENDPOINT","https://storage.example");vi.resetModules();
 const storage=await import("./storage");
 expect(storage.storageConfigured()).toBe(false);
 await expect(storage.getPrivateObject("private/key",2)).rejects.toThrow("Stockage non configuré");
 expect(send).not.toHaveBeenCalled();
});

it("lecture bornée d'un ancien justificatif sans taille en base",async()=>{const bytes=new Uint8Array([1,2,3]);const transformToByteArray=vi.fn().mockResolvedValue(bytes);send.mockResolvedValueOnce({ContentLength:3,ContentRange:"bytes 0-2/3",Body:{transformToByteArray}});expect(await getPrivateObjectUpTo("private/key",4)).toBe(bytes);expect(send.mock.calls[0][0].input).toMatchObject({Bucket:"fixture",Key:"private/key",Range:"bytes=0-4"});});
it.each([{ContentLength:5,ContentRange:"bytes 0-4/5"},{ContentLength:3,ContentRange:"bytes 0-2/8"},{ContentLength:3,ContentRange:undefined}])("attestation tronquée ou excessive jamais consommée %o",async meta=>{const transformToByteArray=vi.fn(),destroy=vi.fn();send.mockResolvedValueOnce({...meta,Body:{transformToByteArray,destroy}});expect(await getPrivateObjectUpTo("private/key",4)).toBeNull();expect(send).toHaveBeenCalled();expect(transformToByteArray).not.toHaveBeenCalled();expect(destroy).toHaveBeenCalled();});
it("refuse limite invalide avant fournisseur",async()=>{expect(await getPrivateObjectUpTo("private/key",4_000_001)).toBeNull();expect(send).not.toHaveBeenCalled()});
