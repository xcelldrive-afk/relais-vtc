/** Adresses d'abonnement au flux d'agenda : lien https, webcal (iPhone, Mac, Outlook) et Google Agenda. */
export const feedUrl = (origin: string, token: string) => `${origin.replace(/\/+$/, "")}/api/agenda/${token}.ics`;

export function subscriptionLinks(url: string): { https: string; webcal: string; google: string } {
  const webcal = url.replace(/^https?:\/\//, "webcal://");
  return { https: url, webcal, google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}` };
}
