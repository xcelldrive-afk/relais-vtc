import { ImageResponse } from "next/og";

/** Icône de l'appli : un « R » blanc sur le vert Relais VTC (le même repère que l'en-tête du site). */
export const contentType = "image/png";

export function generateImageMetadata() {
  return [
    { id: "192", size: { width: 192, height: 192 }, contentType },
    { id: "512", size: { width: 512, height: 512 }, contentType },
    // Android découpe l'icône en cercle : marge de sécurité, fond plein jusqu'au bord.
    { id: "maskable", size: { width: 512, height: 512 }, contentType },
  ];
}

export default async function Icon({ id }: { id: Promise<string> | string }) {
  const key = await id;
  const size = key === "192" ? 192 : 512;
  const maskable = key === "maskable";
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: maskable ? "#0E6B66" : "transparent" }}>
        <div
          style={{
            width: maskable ? "100%" : "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center",
            background: "#0E6B66", borderRadius: maskable ? 0 : size * 0.22, color: "#FFFFFF",
            fontSize: size * (maskable ? 0.42 : 0.6), fontWeight: 700,
          }}
        >
          R
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
