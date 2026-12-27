/** Photo d'un ticket réduite dans le navigateur : JPEG lisible, sans position GPS ni autre donnée cachée. null si l'image est illisible ou reste trop lourde. */
export const RECEIPT_MAX_BYTES = 300_000;

export async function shrinkReceipt(file: Blob, max = RECEIPT_MAX_BYTES): Promise<Blob | null> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return null;
  try {
    for (const [side, quality] of [[1600, 0.75], [1400, 0.65], [1200, 0.6], [1000, 0.5], [800, 0.45]] as const) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height)), canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const g = canvas.getContext("2d");
      if (!g) return null;
      g.fillStyle = "#fff";
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", quality));
      if (blob && blob.type === "image/jpeg" && blob.size <= max) return blob;
    }
    return null;
  } finally {
    bitmap.close();
  }
}
