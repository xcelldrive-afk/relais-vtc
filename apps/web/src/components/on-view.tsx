"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Lance une animation une seule fois, quand le bloc arrive à l'écran. Le contenu est toujours visible sans script. */
export function OnView({ children, className = "" }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches || el.getBoundingClientRect().top < innerHeight) return;
    el.dataset.vue = "attente";
    const seen = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { el.dataset.vue = "lancee"; seen.disconnect(); } }, { threshold: .2 });
    seen.observe(el);
    return () => { seen.disconnect(); delete el.dataset.vue; };
  }, []);
  return <div ref={box} className={className}>{children}</div>;
}
