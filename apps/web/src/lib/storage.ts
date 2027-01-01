import "server-only";
/**
 * Stockage Neon (compatible S3) des photos de véhicules. Variables : NEON_STORAGE_ENDPOINT, NEON_STORAGE_REGION,
 * NEON_STORAGE_BUCKET ; identifiants génériques hors pilote et RELAIS_PILOT_STORAGE_* pour le pilote isolé.
 * Seau privé : l'affichage passe par des adresses signées de courte durée.
 */
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { isDriverPilot, PILOT_BRANCH, pilotStorageErrors, productionUsesPilotStorage, storageEndpointOrigin } from "./pilot-config";

type Config = { endpoint: string; region: string; bucket: string; accessKeyId: string; secretAccessKey: string };

function config(): Config | null {
  const env = process.env;
  const origin = storageEndpointOrigin(env.NEON_STORAGE_ENDPOINT);
  if (!origin) return null;
  const pilot = env.VERCEL_ENV === "preview" || isDriverPilot(env);
  if (pilot) {
    if (env.VERCEL_ENV !== "preview" || !isDriverPilot(env) || env.VERCEL_GIT_COMMIT_REF !== PILOT_BRANCH || pilotStorageErrors(env).length) return null;
  } else if (env.VERCEL_ENV === "production" && productionUsesPilotStorage(env)) return null;
  const c = {
    endpoint: origin,
    region: env.NEON_STORAGE_REGION?.trim() ?? "",
    bucket: env.NEON_STORAGE_BUCKET?.trim() ?? "",
    accessKeyId: (pilot ? env.RELAIS_PILOT_STORAGE_ACCESS_KEY_ID : env.NEON_STORAGE_ACCESS_KEY_ID)?.trim() ?? "",
    secretAccessKey: (pilot ? env.RELAIS_PILOT_STORAGE_SECRET_ACCESS_KEY : env.NEON_STORAGE_SECRET_ACCESS_KEY)?.trim() ?? "",
  };
  return Object.values(c).every(Boolean) ? c : null;
}

export const storageConfigured = () => config() !== null;

let cached: { client: S3Client; bucket: string } | null = null;
function s3(): { client: S3Client; bucket: string } {
  const c = config();
  if (!c) throw new Error("Stockage non configuré");
  cached ??= {
    bucket: c.bucket,
    client: new S3Client({
      endpoint: c.endpoint, region: c.region, forcePathStyle: true,
      credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
      requestChecksumCalculation: "WHEN_REQUIRED",
    }),
  };
  return cached;
}

export async function putObject(key: string, body: Uint8Array, contentType: string): Promise<void> {
  const { client, bucket } = s3();
  await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType, CacheControl: "private, max-age=3600" }));
}

export async function deleteObject(key: string): Promise<void> {
  const { client, bucket } = s3();
  await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/** Adresse de lecture signée (1 h par défaut). */
export async function signedUrl(key: string, expiresIn = 3600): Promise<string> {
  const { client, bucket } = s3();
  return getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn });
}

/** Lecture serveur bornée d'un objet privé déjà autorisé, sans adresse signée client. */
export async function getPrivateObject(key: string, expectedBytes: number): Promise<Uint8Array | null> {
  if (!Number.isInteger(expectedBytes) || expectedBytes < 1 || expectedBytes > 4_000_000) return null;
  const {client,bucket}=s3();
  const object=await client.send(new GetObjectCommand({Bucket:bucket,Key:key,Range:`bytes=0-${expectedBytes}`}));
  if(!object.Body||object.ContentLength!==expectedBytes||object.ContentRange!==`bytes 0-${expectedBytes-1}/${expectedBytes}`){
    // Détruire le flux non consommé si disponible (pas de lecture d'un objet hors taille).
    const body=object.Body as {destroy?:()=>void}|undefined;body?.destroy?.();return null;
  }
  const bytes=await object.Body.transformToByteArray();return bytes.length===expectedBytes?bytes:null;
}

/** Lecture d'un ancien document sans taille en base : ne consomme jamais un objet tronqué ou hors borne. */
export async function getPrivateObjectUpTo(key:string,maxBytes:number):Promise<Uint8Array|null>{
 if(!Number.isInteger(maxBytes)||maxBytes<1||maxBytes>4_000_000)return null;
 const {client,bucket}=s3();
 const object=await client.send(new GetObjectCommand({Bucket:bucket,Key:key,Range:`bytes=0-${maxBytes}`}));
 const n=object.ContentLength;
 if(!object.Body||typeof n!=="number"||!Number.isInteger(n)||n<1||n>maxBytes||object.ContentRange!==`bytes 0-${n-1}/${n}`){
  const body=object.Body as {destroy?:()=>void}|undefined;body?.destroy?.();return null;
 }
 const bytes=await object.Body.transformToByteArray();return bytes.length===n?bytes:null;
}
