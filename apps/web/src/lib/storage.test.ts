import {beforeEach,afterEach,it,expect,vi} from "vitest";
const send=vi.fn();vi.mock("@aws-sdk/client-s3",()=>({S3Client:class {send=send},PutObjectCommand:class{},DeleteObjectCommand:class{},GetObjectCommand:class {constructor(public input:unknown){}}}));vi.mock("@aws-sdk/s3-request-presigner",()=>({getSignedUrl:vi.fn()}));
import {getPrivateObject} from "./storage";
beforeEach(()=>{vi.clearAllMocks();for(const k of ["NEON_STORAGE_ENDPOINT","NEON_STORAGE_REGION","NEON_STORAGE_BUCKET","NEON_STORAGE_ACCESS_KEY_ID","NEON_STORAGE_SECRET_ACCESS_KEY"])vi.stubEnv(k,"fixture");});
afterEach(()=>vi.unstubAllEnvs());
it("lecture bornée, résultat strictement de la taille autorisée",async()=>{const bytes=new Uint8Array([1,2]);const transformToByteArray=vi.fn().mockResolvedValue(bytes);send.mockResolvedValueOnce({ContentLength:2,ContentRange:"bytes 0-1/2",Body:{transformToByteArray}});expect(await getPrivateObject("private/key",2)).toBe(bytes);expect(send.mock.calls[0][0].input).toMatchObject({Bucket:"fixture",Key:"private/key",Range:"bytes=0-2"});});
it("refuse taille réelle divergente avant consommation",async()=>{const transformToByteArray=vi.fn(),destroy=vi.fn();send.mockResolvedValueOnce({ContentLength:3,ContentRange:"bytes 0-2/9",Body:{transformToByteArray,destroy}});expect(await getPrivateObject("private/key",2)).toBeNull();expect(transformToByteArray).not.toHaveBeenCalled();expect(destroy).toHaveBeenCalled();});
it("refuse taille excessive avant fournisseur",async()=>{expect(await getPrivateObject("private/key",4_000_001)).toBeNull();expect(send).not.toHaveBeenCalled();});
