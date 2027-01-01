import {beforeEach,afterEach,it,expect,vi} from "vitest";
const send=vi.fn();vi.mock("@aws-sdk/client-s3",()=>({S3Client:class {send=send},PutObjectCommand:class{},DeleteObjectCommand:class{},GetObjectCommand:class {constructor(public input:unknown){}}}));vi.mock("@aws-sdk/s3-request-presigner",()=>({getSignedUrl:vi.fn()}));
import {getPrivateObject,storageConfigured} from "./storage";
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
