import { ImageResponse } from "next/og";

/** Icône de l'appli : le ruban de relais sur le vert Relais VTC (le même repère que l'en-tête du site). */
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
            background: "#0E6B66", borderRadius: maskable ? 0 : size * 0.22,
          }}
        >
          <svg width={size * (maskable ? 0.72 : 1)} height={size * (maskable ? 0.72 : 1)} viewBox="0 0 48 48" fill="none">
          <path d="M12 14H27C39 14 39 34 27 34H36" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="14" r="4.5" fill="#FFFFFF" />
          <circle cx="36" cy="34" r="5.5" fill="#F0A94A" />
        </svg>
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
