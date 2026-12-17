import { ImageResponse } from "next/og";

/** Icône de l'écran d'accueil sur iPhone (180 px, iOS arrondit lui-même les coins). */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0E6B66", color: "#FFFFFF", fontSize: 108, fontWeight: 700 }}>
        R
      </div>
    ),
    size,
  );
}
