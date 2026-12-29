"use client";

/** Premier contrôle clavier : évite tous les menus sans créer un second landmark main. */
export function SkipToMain() {
  function focusMain() {
    const main = document.querySelector<HTMLElement>("main, [role='main']");
    if (!main) return;
    if (!main.hasAttribute("tabindex")) main.setAttribute("tabindex", "-1");
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: "start", behavior: "auto" });
  }
  return <button type="button" onClick={focusMain} className="relais-skip-link print:hidden">Aller au contenu principal</button>;
}
