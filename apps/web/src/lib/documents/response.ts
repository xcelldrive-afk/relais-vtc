/** Réponse PDF : jamais gardée par un cache partagé, nom de fichier limité aux caractères sûrs. */
export const pdfResponse = (bytes: Uint8Array, name: string): Response => new Response(Buffer.from(bytes), {
  headers: {
    "content-type": "application/pdf", "content-disposition": `attachment; filename="${name.replace(/[^A-Za-z0-9_-]/g, "_")}.pdf"`,
    "cache-control": "private, no-store", "x-robots-tag": "noindex, nofollow",
  },
});
