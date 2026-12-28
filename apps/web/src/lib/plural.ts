/** « 1 gare », « 2 gares ». */
export const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
