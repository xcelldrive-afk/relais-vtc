/** Téléchargement du PDF d'un document de course (facture, bon). La base décide qui peut le lire. */
import { requireDriverId } from "@/lib/auth";
import { getDocumentHead, getDocumentPdfData } from "@/lib/documents/data";
import { buildDocumentPdf } from "@/lib/documents/pdf";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  let driverId: string;
  try {
    driverId = await requireDriverId();
  } catch {
    return new Response("Connecte-toi pour télécharger ce document.", { status: 401, headers: { "cache-control": "no-store" } });
  }
  const { id } = await params;
  const data = await getDocumentPdfData(driverId, id);
  if (!data) return new Response("Document introuvable.", { status: 404, headers: { "cache-control": "no-store" } });
  const bytes = await buildDocumentPdf(data, await getDocumentHead(driverId, id).catch(() => null));
  const filename = data.number.replace(/[^A-Za-z0-9_-]/g, "_");
  return new Response(Buffer.from(bytes), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
