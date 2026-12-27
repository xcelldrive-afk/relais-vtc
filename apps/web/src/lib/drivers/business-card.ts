/** Carte de visite du chauffeur à imprimer : elle renvoie vers sa page de réservation (QR code et lien court). */

/** « +33612345678 » → « 06 12 34 56 78 » ; les numéros étrangers restent tels quels. */
export function displayPhone(e164: string): string {
  const m = /^\+33([1-9])(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]} ${m[3]} ${m[4]} ${m[5]}` : e164;
}

export function businessCard(
  p: { companyName: string; city: string | null; phone: string | null; slug: string },
  origin: string,
): { title: string; subtitle: string; phone: string | null; url: string; qrUrl: string; urlLabel: string } {
  const url = `${origin.replace(/\/+$/, "")}/${p.slug}`;
  return {
    title: p.companyName,
    subtitle: p.city ? `Chauffeur privé VTC · ${p.city}` : "Chauffeur privé VTC",
    phone: p.phone ? displayPhone(p.phone) : null,
    url,
    // Le QR code ajoute « ?o=qr » : les demandes venues des cartes sont comptées à part.
    qrUrl: `${url}?o=qr`,
    urlLabel: url.replace(/^https?:\/\//, ""),
  };
}
