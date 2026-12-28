import assert from "node:assert/strict";
import test from "node:test";
import { readPage, uniqueness } from "./seo-audit.mjs";

const page = (faq) => `<html lang="fr"><head><title>Arriver &amp; repartir</title><meta name="description" content="d"/><meta name="robots" content="index, follow"/><link rel="canonical" href="https://x.fr/a"/>
<script type="application/ld+json">{"@graph":[{"@type":"FAQPage","mainEntity":[{"name":"${faq}","acceptedAnswer":{"text":"Oui, l'été."}}]}]}</script></head><body><main><h1>Arriver</h1><p>Où aller ?</p><p>Oui, l&#x27;été.</p><a href="/b#ici">B</a><img src="i.jpg"></main></body></html>`;
test("lit le titre, la canonique, les liens et les images", () => {
  const p = readPage(page("Où aller ?"), "https://x.fr/a");
  assert.equal(p.title, "Arriver & repartir"); assert.deepEqual(p.canonical, ["https://x.fr/a"]); assert.deepEqual(p.h1, ["Arriver"]);
  assert.deepEqual(p.links, [{ to: "/b", hash: "#ici", label: "B" }]); assert.equal(p.imagesSansAlt, 1); assert.deepEqual(p.hidden, []);
});
test("signale une donnée structurée absente du texte visible", () => assert.equal(readPage(page("Question cachée ?"), "https://x.fr/a").hidden.length, 1));
test("mesure la part de texte propre à une page", () => {
  const same = "un deux trois quatre cinq six sept huit", u = uniqueness([{ path: "a", visible: same }, { path: "b", visible: same }, { path: "c", visible: "tout autre texte qui ne ressemble à rien" }]);
  assert.equal(u.get("a").part, 0); assert.equal(u.get("c").part, 100);
});
