/**
 * Envoi d'e-mails transactionnels par l'API Brevo (un e-mail par destinataire, 1 000 au plus par appel).
 * Rien n'est journalisé du contenu ni des adresses.
 */
export const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

export type BrevoBatch = {
  subject: string;
  text: string;
  html: string;
  to: { email: string; name: string }[];
};

/** Renvoie le nombre d'e-mails acceptés par Brevo (0 si non configuré ou en cas d'échec). */
export async function sendBrevoBatch(batch: BrevoBatch, fetchFn: typeof fetch = fetch): Promise<number> {
  const apiKey = process.env.BREVO_API_KEY;
  const from = process.env.NOTIFY_FROM_EMAIL;
  if (!apiKey || !from || batch.to.length === 0) return 0;
  let sent = 0;
  for (let i = 0; i < batch.to.length; i += 1000) {
    const chunk = batch.to.slice(i, i + 1000);
    try {
      const res = await fetchFn(BREVO_URL, {
        method: "POST",
        headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({
          sender: { email: from, name: "Relais VTC" },
          subject: batch.subject,
          textContent: batch.text,
          htmlContent: batch.html,
          messageVersions: chunk.map((r) => ({ to: [r] })),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      sent += chunk.length;
    } catch (e) {
      console.error("[e-mail] envoi Brevo impossible :", (e as Error).message);
    }
  }
  return sent;
}
