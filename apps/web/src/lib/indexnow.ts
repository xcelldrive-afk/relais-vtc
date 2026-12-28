/** IndexNow : prévient Bing et les moteurs partenaires d'une page changée. Google ne l'utilise pas. Une réponse 200 veut dire « reçu », pas « indexé ». */
export const INDEXNOW_KEY = "de880ff6280ee1e193f25dd02aceb006";
const ANSWERS: Record<number, string> = {
  200: "Adresses reçues.", 202: "Adresses reçues, clé en cours de vérification.", 400: "Demande mal formée.",
  403: "Clé refusée : le fichier de la clé n’est pas lisible.", 422: "Adresses refusées : elles ne sont pas de ce site.", 429: "Trop d’envois : réessaie demain.",
};
export type IndexNowResult = { ok: boolean; status: number | null; message: string };
export async function submitIndexNow(origin: string, urls: string[], fetcher: typeof fetch = fetch): Promise<IndexNowResult> {
  const host = new URL(origin).host, list = [...new Set(urls)].filter((u) => { try { return new URL(u).host === host; } catch { return false; } }).slice(0, 10_000);
  if (list.length === 0) return { ok: false, status: null, message: "Aucune adresse à envoyer." };
  try {
    const res = await fetcher("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, signal: AbortSignal.timeout(8000), cache: "no-store",
      body: JSON.stringify({ host, key: INDEXNOW_KEY, keyLocation: `${origin}/${INDEXNOW_KEY}.txt`, urlList: list }) });
    const ok = res.status === 200 || res.status === 202;
    return { ok, status: res.status, message: `${ANSWERS[res.status] ?? "Réponse inattendue."} ${ok ? `${list.length} adresse${list.length > 1 ? "s" : ""}, ` : ""}réponse ${res.status}.` };
  } catch { return { ok: false, status: null, message: "IndexNow ne répond pas. Rien n’a été confirmé." }; }
}
