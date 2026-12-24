export type ThemeChoice = "auto" | "jour" | "nuit";
export const THEME_KEY = "relais-theme";
export const THEME_ORDER: readonly ThemeChoice[] = ["auto", "jour", "nuit"];

export const parseTheme = (v: unknown): ThemeChoice => (v === "jour" || v === "nuit" ? v : "auto");
export const nextTheme = (v: ThemeChoice): ThemeChoice => THEME_ORDER[(THEME_ORDER.indexOf(v) + 1) % THEME_ORDER.length]!;
export const resolveTheme = (v: ThemeChoice, systemDark: boolean): "jour" | "nuit" => (v === "auto" ? (systemDark ? "nuit" : "jour") : v);

/** Exécuté dans <head> avant l'affichage : évite un éclair blanc la nuit. Aucune donnée extérieure n'y entre. */
export const THEME_SCRIPT = `(function(){var m=matchMedia("(prefers-color-scheme: dark)");function a(){var c="auto";try{c=localStorage.getItem("${THEME_KEY}")||"auto"}catch(e){}
var t=c==="nuit"||(c!=="jour"&&m.matches)?"nuit":"jour";document.documentElement.dataset.theme=t;
var x=document.querySelector('meta[name="theme-color"]');if(x)x.content=t==="nuit"?"#0D1215":"#F4F3EF"}
a();m.addEventListener&&m.addEventListener("change",a);addEventListener("relais-theme",a);document.addEventListener("DOMContentLoaded",a)})();`;
