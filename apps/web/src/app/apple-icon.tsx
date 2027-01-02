import { ImageResponse } from "next/og";

/** Icône de l'écran d'accueil sur iPhone (180 px, iOS arrondit lui-même les coins). */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0E6B66" }}>
        <svg width={150} height={150} viewBox="0 0 48 48" fill="none">
          <path d="M12 14H27C39 14 39 34 27 34H36" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="12" cy="14" r="4.5" fill="#FFFFFF" />
          <circle cx="36" cy="34" r="5.5" fill="#F0A94A" />
        </svg>
      </div>
    ),
    size,
  );
}
