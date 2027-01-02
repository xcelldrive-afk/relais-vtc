#!/usr/bin/env node
/**
 * Robot d'audit SEO, sans dépendance. Lecture seule : il visite les pages publiques comme un moteur.
 *   node scripts/seo-audit.mjs http://localhost:3000 sortie.json [--plan liste.txt]
 * --plan : adresses à contrôler en plus du plan du site (comparaison avant/après).
 */
import { readFile, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const decode = (s) => s.replace(/&nbsp;|&#160;/g, " ").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
  .replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const text = (html) => decode(html.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")).replace(/[\s\u00a0\u202f]+/g, " ").trim();
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`, "i").exec(tag); return m ? decode(m[1]) : null; };
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, "gi")) ?? [];
const meta = (html, key) => { const t = tags(html, "meta").find((x) => attr(x, "name") === key || attr(x, "property") === key); return t ? attr(t, "content") : null; };
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Tout ce qu'on lit d'une page, à partir du HTML envoyé par le serveur. */
export function readPage(html, url) {
  const u = new URL(url), main = /<main\b[\s\S]*<\/main>/i.exec(html)?.[0] ?? html, visible = text(main), flat = ` ${norm(text(html))} `;
  const jsonLd = [], jsonErrors = [];
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { const j = JSON.parse(m[1]); jsonLd.push(...(j["@graph"] ?? [j])); } catch (e) { jsonErrors.push(String(e.message)); } }
  const seen = (s) => flat.includes(` ${norm(s)} `), of = (t) => jsonLd.filter((x) => x["@type"] === t);
  const hidden = [
    ...of("FAQPage").flatMap((x) => x.mainEntity ?? []).filter((q) => !seen(q.name) || !seen(q.acceptedAnswer?.text ?? "")).map((q) => `question ${q.name}`),
    ...of("Event").filter((x) => !seen(x.name)).map((x) => `événement ${x.name}`),
    ...of("BreadcrumbList").flatMap((x) => x.itemListElement).filter((i) => !seen(i.name)).map((i) => `fil d'Ariane ${i.name}`),
    ...of("ItemList").flatMap((x) => x.itemListElement ?? []).map((i) => i.item?.name ?? i.name).filter((n) => n && !seen(n)).map((n) => `élément ${n}`),
  ];
  const links = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)].map((m) => ({ href: attr(m[0].slice(0, m[0].indexOf(">") + 1), "href"), label: text(m[0]) }))
    .filter((l) => l.href && !/^(mailto|tel|javascript):/.test(l.href)).map((l) => ({ ...l, url: new URL(l.href, url) })).filter((l) => l.url.origin === u.origin).map((l) => ({ to: l.url.pathname, hash: l.url.hash, label: l.label }));
  const h1 = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map((m) => text(m[1]));
  return {
    title: decode(/<title>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? ""), description: meta(html, "description") ?? "", robots: meta(html, "robots"),
    canonical: tags(html, "link").filter((t) => attr(t, "rel") === "canonical").map((t) => attr(t, "href")), lang: attr(tags(html, "html")[0] ?? "", "lang"),
    h1, types: jsonLd.map((x) => x["@type"]).flat(), jsonErrors, hidden, words: visible.split(" ").length, visible, links,
    crumbs: of("BreadcrumbList").flatMap((x) => x.itemListElement.map((i) => new URL(i.item, url).pathname)),
    imagesSansAlt: tags(html, "img").filter((t) => attr(t, "alt") === null).length, bytes: Buffer.byteLength(html), ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => decode(m[1]))),
  };
}

/** Part du texte qu'on ne retrouve sur aucune autre page du même type : suites de six mots. */
export function uniqueness(pages) {
  const shingles = (t) => { const w = norm(t).split(" "); return new Set(w.slice(0, Math.max(0, w.length - 5)).map((_, i) => w.slice(i, i + 6).join(" "))); };
  const sets = new Map(pages.map((p) => [p.path, shingles(p.visible)])), count = new Map();
  for (const s of sets.values()) for (const x of s) count.set(x, (count.get(x) ?? 0) + 1);
  return new Map(pages.map((p) => { const s = [...sets.get(p.path)], own = s.filter((x) => count.get(x) === 1).length; return [p.path, { part: s.length ? Math.round((own / s.length) * 100) : 0, own }]; }));
}

const kind = (p) => p === "/" ? "accueil" : p.startsWith("/chauffeurs/region/") ? "région" : p.startsWith("/chauffeurs/departement/") ? "département" : /^\/chauffeurs\/[^/]+\/[^/]+$/.test(p) ? "gare ou aéroport" : /^\/chauffeurs\/[^/]+$/.test(p) ? "ville" : "autre";

async function get(url) {
  for (let n = 0; ; n++) {
    try { const r = await fetch(url, { redirect: "manual", headers: { "user-agent": "RelaisVTC-audit" } }); return { status: r.status, location: r.headers.get("location"), xRobots: r.headers.get("x-robots-tag"), type: r.headers.get("content-type") ?? "", cache: r.headers.get("cache-control"), html: await r.text() }; }
    catch (e) { if (n === 2) return { status: 0, error: String(e), html: "", type: "" }; await new Promise((r) => setTimeout(r, 1500)); }
  }
}
async function pool(list, size, work) { const q = [...list]; await Promise.all(Array.from({ length: size }, async () => { for (let e; (e = q.shift()) !== undefined;) await work(e); })); }
const EMPTY = { links: [], ids: new Set(), types: [], visible: "", hidden: [], jsonErrors: [], h1: [], canonical: [], crumbs: [], title: "", description: "", words: 0 };
const PRIVATE = /^\/(espace|admin|api|devis|bienvenue|suivi|partenaire|entreprises|_next|passager)(\/|$)/;

export async function audit(base, extra = []) {
  const origin = new URL(base).origin, robots = await get(`${origin}/robots.txt`), map = await get(`${origin}/sitemap.xml`);
  const planned = [...map.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => decode(m[1])), plan = new Set(planned.map((l) => new URL(l).pathname)), pages = new Map();
  const visit = async (path) => { const r = await get(origin + path); pages.set(path, { path, type: kind(path), plan: plan.has(path), status: r.status, location: r.location ?? null, xRobots: r.xRobots ?? null, cache: r.cache ?? null, ...(r.type.includes("text/html") ? readPage(r.html, origin + path) : EMPTY) }); };
  await pool(new Set([...plan, ...extra]), 6, visit);
  // Puis les pages publiques atteintes par un lien, jusqu'à épuisement. Les espaces privés ne sont pas visités.
  for (let turn = 0; turn < 6; turn++) {
    const next = new Set([...pages.values()].filter((p) => p.status === 200).flatMap((p) => p.links.map((l) => l.to)).filter((p) => !pages.has(p) && !PRIVATE.test(p)));
    if (!next.size) break;
    await pool(next, 6, visit);
  }
  const all = [...pages.values()], incoming = new Map(all.map((p) => [p.path, new Set()]));
  for (const p of all) for (const l of p.links) if (l.to !== p.path) incoming.get(l.to)?.add(p.path);
  const depth = new Map([["/", 0]]), queue = ["/"];
  while (queue.length) { const at = queue.shift(); for (const l of pages.get(at)?.links ?? []) if (pages.has(l.to) && !depth.has(l.to)) { depth.set(l.to, depth.get(at) + 1); queue.push(l.to); } }
  const own = new Map(["région", "département", "ville", "gare ou aéroport"].flatMap((t) => [...uniqueness(all.filter((p) => p.type === t && p.status === 200))]));
  const hiddenFromSearch = (p) => /noindex/.test(`${p.robots ?? ""} ${p.xRobots ?? ""}`);
  const twice = (key) => { const m = new Map(); for (const p of all) if (p.status === 200 && !hiddenFromSearch(p)) m.set(p[key], (m.get(p[key]) ?? 0) + 1); return m; };
  const titles = twice("title"), descriptions = twice("description");
  const rows = all.map((p) => {
    const noindex = hiddenFromSearch(p), problems = [], add = (when, what) => { if (when) problems.push(what); };
    add(p.plan && p.status !== 200, `plan du site : réponse ${p.status}`); add(p.plan && noindex, "plan du site : page noindex");
    if (p.status === 200) {
      add(p.canonical[0] && new URL(p.canonical[0], origin).pathname !== p.path, `canonique vers ${p.canonical[0]}`); add(p.h1.length !== 1, `${p.h1.length} H1`); add(p.lang !== "fr", "langue absente");
      if (!noindex) {
        add(p.canonical.length !== 1, `${p.canonical.length} adresse canonique`); add(p.title.length > 65, `titre long (${p.title.length})`); add(p.title.length < 15, `titre court (${p.title.length})`);
        add(p.description.length > 165, `description longue (${p.description.length})`); add(p.description.length < 70, `description courte (${p.description.length})`);
        add(titles.get(p.title) > 1, "titre en double"); add(descriptions.get(p.description) > 1, "description en double"); add(!incoming.get(p.path).size && p.path !== "/", "page orpheline"); add(!p.plan, "indexable mais absente du plan du site");
        add(p.type !== "accueil" && p.type !== "autre" && !p.crumbs.length, "fil d'Ariane absent");
      }
      add(p.jsonErrors.length, "JSON-LD invalide"); for (const h of p.hidden) problems.push(`donnée structurée non visible : ${h}`); add(p.imagesSansAlt, `${p.imagesSansAlt} image sans alt`);
      for (const c of p.crumbs) { const t = pages.get(c); if (t && (t.status !== 200 || (hiddenFromSearch(t) && !noindex))) problems.push(`fil d'Ariane vers ${c} (${t.status}${t.status === 200 ? ", noindex" : ""})`); }
      for (const l of p.links) { const t = pages.get(l.to); if (t && t.status >= 300) problems.push(`lien vers ${l.to} (${t.status})`); if (l.hash && t?.status === 200 && !t.ids.has(decodeURIComponent(l.hash.slice(1)))) problems.push(`ancre absente ${l.to}${l.hash}`); }
    }
    return { path: p.path, type: p.type, plan: p.plan, status: p.status, location: p.location, noindex, canonical: p.canonical[0] ?? null, title: p.title, description: p.description, h1: p.h1.join(" | "), words: p.words, unique: own.get(p.path)?.part ?? null, uniqueWords: own.get(p.path)?.own ?? null,
      incoming: incoming.get(p.path).size, depth: depth.get(p.path) ?? null, crumbs: p.crumbs, types: [...new Set(p.types)], bytes: p.bytes ?? 0, problems: [...new Set(problems)] };
  }).sort((a, b) => Number(b.plan) - Number(a.plan) || a.path.localeCompare(b.path));
  return { origin, date: new Date().toISOString(), robots: robots.html, sitemap: { status: map.status, count: planned.length, doublons: planned.length - plan.size }, rows };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [base, out = "seo-audit.json"] = process.argv.slice(2), i = process.argv.indexOf("--plan");
  const extra = i > 0 ? (await readFile(process.argv[i + 1], "utf8")).split("\n").map((l) => l.trim()).filter(Boolean) : [];
  const r = await audit(base, extra); await writeFile(out, JSON.stringify(r, null, 1));
  const plan = r.rows.filter((x) => x.plan), bad = r.rows.filter((x) => x.problems.length), count = new Map();
  for (const x of bad) for (const k of new Set(x.problems.map((p) => p.replace(/\s*\(.*?\)/g, "").replace(/ : .*/, "").replace(/ (vers |absente )?\/\S*/g, " …")))) count.set(k, (count.get(k) ?? 0) + 1);
  console.log(`${r.origin} : ${plan.length} adresses dans le plan, ${r.rows.length} pages visitées, ${plan.filter((x) => x.status === 200 && !x.noindex).length} indexables, ${bad.length} avec une anomalie`);
  for (const [k, n] of [...count].sort((a, b) => b[1] - a[1])) console.log(`${String(n).padStart(5)}  ${k}`);
}
