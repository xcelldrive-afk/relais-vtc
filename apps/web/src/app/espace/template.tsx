/** Transition courte entre les écrans de l'espace (Next recrée ce bloc à chaque changement de page). */
export default function SpaceTemplate({ children }: { children: React.ReactNode }) {
  return <div className="relais-page-enter">{children}</div>;
}
