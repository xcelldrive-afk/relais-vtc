/** « 1 gare », « 2 gares ». */
export const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;
/** « ? », « ! », « : » et « ; » restent collés au mot qui précède, au lieu de partir seuls à la ligne. */
export const glued = (s: string): string => s.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");
