/** Faux withUser pour les tests : enregistre les requêtes et renvoie les réponses prévues, dans l'ordre. */
export type Query = { text: string; values: unknown[] };
export const fakeSql = (strings: TemplateStringsArray, ...values: unknown[]): Query => ({ text: strings.join("?"), values });

export function createFakeDb() {
  const calls: { userId: string; queries: Query[] }[] = [];
  const replies: Array<unknown[] | Error> = [];
  const withUser = async (userId: string, build: (sql: typeof fakeSql) => Query[]) => {
    const queries = build(fakeSql);
    calls.push({ userId, queries });
    const r = replies.shift() ?? queries.map(() => []);
    if (r instanceof Error) throw r;
    return r;
  };
  return { calls, replies, withUser, reset: () => ((calls.length = 0), (replies.length = 0)) };
}
