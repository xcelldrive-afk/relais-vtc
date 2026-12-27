import driverManifest from "@/lib/driver-manifest";

export const dynamic = "force-static";
export function GET() {
  return Response.json(driverManifest(), { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=300" } });
}
