/**
 * Le trajet de nuit de l'accueil : une voiture part d'un aéroport au crépuscule et arrive devant une maison au lever du jour.
 * Dessin seul, sans horloge ni hasard : la même position de défilement donne toujours la même image. Aucun lieu réel, aucune course réelle.
 */
import { seeded } from "./fibres";

type RGB = readonly [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as unknown as RGB;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const range = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const css = (c: RGB, a = 1) => `rgba(${c.map(Math.round).join(",")},${a.toFixed(3)})`;

const INK = hex("#071719"), AMBER = hex("#f0a94a"), SAND = hex("#f3efe0"), MINT = hex("#c0ebd2");
/** Crépuscule, nuit, nuit, lever du jour. Le haut reste sombre partout : le texte y est posé. */
const SKY = [
  { at: 0, top: hex("#0f3534"), mid: hex("#235f59"), low: hex("#e0a467") },
  { at: .3, top: hex("#09262a"), mid: hex("#123f42"), low: hex("#3a6f68") },
  { at: .72, top: hex("#071d22"), mid: hex("#0f363b"), low: hex("#285a58") },
  { at: 1, top: hex("#103b3a"), mid: hex("#2f7168"), low: hex("#f1dcae") },
] as const;
export function skyAt(p: number) {
  const j = Math.max(1, SKY.findIndex((s) => s.at >= p)), a = SKY[j - 1]!, b = SKY[j]!, t = smooth(range(p, a.at, b.at));
  return { top: mix(a.top, b.top, t), mid: mix(a.mid, b.mid, t), low: mix(a.low, b.low, t), night: smooth(range(p, .06, .3)) * (1 - smooth(range(p, .76, .97))) };
}

/** La voiture ralentit à chaque étape sans jamais s'arrêter en route ; elle est à l'arrêt au départ et à l'arrivée. */
export function travel(p: number, last = 3): number {
  const s = clamp(p) * last, i = Math.min(last - 1, Math.floor(s)), t = s - i, eased = (i + smooth(t)) / last;
  const even = smooth(range(p, 0, 1));
  return clamp(eased * .55 + even * .45);
}

const rnd = seeded(23);
const STARS = Array.from({ length: 110 }, () => ({ x: rnd(), y: rnd() ** 1.4, r: .5 + rnd() * 1.1, a: .25 + rnd() * .7 }));
type Block = { x: number; w: number; h: number; lit: number[]; roof: number };
/** Une ville inventée : des immeubles serrés, quelques fenêtres allumées. */
const town = (seed: number, from: number, to: number, low: number, high: number): Block[] => {
  const r = seeded(seed), out: Block[] = [];
  for (let x = from; x < to;) {
    const w = 46 + r() * 66, edge = Math.sin(((x - from) / (to - from)) * Math.PI), h = low + (high - low) * (r() * .65 + .35) * (.35 + .65 * edge);
    out.push({ x, w, h, roof: r(), lit: Array.from({ length: 60 }, () => r()) }); x += w + (r() < .25 ? 14 : 2);
  }
  return out;
};
const FAR_TOWN = town(5, 0, 1900, 60, 250), NEAR_TOWN = town(11, 0, 1900, 70, 215);
const TREES = Array.from({ length: 70 }, () => ({ x: rnd() * 9000, h: 34 + rnd() * 62, w: .5 + rnd() * .5 }));
const BUSHES = Array.from({ length: 34 }, () => ({ x: rnd(), h: .5 + rnd() * .7, w: 90 + rnd() * 190 }));

/** Longueur de route parcourue, en unités de dessin. */
const ROAD = 6400;

export type Frame = { w: number; h: number; /** 0 à 1. */ p: number };

export function drawNightDrive(ctx: CanvasRenderingContext2D, { w, h, p }: Frame): void {
  const narrow = w < 700, k = narrow ? clamp(w / 520, .62, .95) : clamp(Math.min(h / 860, w / 1250), .72, 1.35);
  const ground = h * (narrow ? .85 : .85), sky = skyAt(p), cam = travel(p) * ROAD, W = w / k, base = ground / k;
  const { night } = sky, dawn = smooth(range(p, .78, 1)), dusk = 1 - smooth(range(p, 0, .22));

  // Ciel
  const g = ctx.createLinearGradient(0, 0, 0, ground);
  g.addColorStop(0, css(sky.top)); g.addColorStop(.52, css(sky.mid)); g.addColorStop(.8, css(mix(sky.mid, sky.low, .55))); g.addColorStop(1, css(sky.low));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, ground + 2);
  if (night > .02) for (const s of STARS) { ctx.fillStyle = css(SAND, s.a * night * (1 - s.y * .8)); ctx.fillRect(s.x * w, s.y * ground * .72, s.r, s.r); }

  ctx.save(); ctx.scale(k, k);
  // Soleil : il se couche derrière l'aéroport, il se lève derrière la maison.
  const sun = (x: number, y: number, a: number) => { if (a < .01) return; const r = ctx.createRadialGradient(x, y, 0, x, y, 420); r.addColorStop(0, css(SAND, .95 * a)); r.addColorStop(.09, css(hex("#ffd9a0"), .75 * a)); r.addColorStop(.3, css(AMBER, .28 * a)); r.addColorStop(1, css(AMBER, 0)); ctx.fillStyle = r; ctx.fillRect(x - 420, y - 420, 840, 840); };
  sun(W * .74, base - 70 + range(p, 0, .22) * 130, dusk); sun(W * .52, base - 30 - dawn * 74, dawn);

  const tone = (depth: number) => mix(mix(sky.low, sky.mid, .45), INK, depth);
  // Collines lointaines
  const hills = (f: number, y: number, amp: number, len: number, seed: number, colour: string) => {
    ctx.fillStyle = colour; ctx.beginPath(); ctx.moveTo(0, base + 2);
    for (let x = 0; x <= W + 24; x += 24) { const u = (x + cam * f) / len + seed; ctx.lineTo(x, base - y - amp * (Math.sin(u) * .6 + Math.sin(u * 2.3 + 1.7) * .28 + Math.sin(u * 4.9) * .12)); }
    ctx.lineTo(W + 24, base + 2); ctx.fill();
  };
  hills(.05, 104, 62, 310, 1.2, css(tone(.34), .8)); hills(.11, 58, 44, 230, 4.1, css(tone(.5)));

  const windows = (b: Block, x: number, y: number, cell: number, on: number, colour: RGB) => {
    const cols = Math.floor((b.w - 12) / cell), rows = Math.floor((b.h - 18) / (cell * 1.35));
    for (let i = 0; i < cols * rows && i < 60; i++) if (b.lit[i]! < on) { ctx.fillStyle = css(colour, .35 + b.lit[(i * 7) % 60]! * .6); ctx.fillRect(x + 8 + (i % cols) * cell, y + 12 + Math.floor(i / cols) * cell * 1.35, cell * .42, cell * .56); }
  };
  const blocks = (list: Block[], f: number, start: number, colour: RGB, cell: number, on: number) => {
    const shift = start - cam * f;
    for (const b of list) {
      const x = b.x + shift; if (x + b.w < 0 || x > W) continue;
      const y = base - b.h; ctx.fillStyle = css(colour); ctx.fillRect(x, y, b.w, b.h + 2);
      if (b.roof > .82) { ctx.beginPath(); ctx.moveTo(x, y + .5); ctx.lineTo(x + b.w / 2, y - 26 - b.roof * 14); ctx.lineTo(x + b.w, y + .5); ctx.fill(); } else if (b.roof > .7) ctx.fillRect(x + b.w * .45, y - 30, 2.5, 30);
      windows(b, x, y, cell, on, mix(AMBER, SAND, .35));
    }
  };
  // Chaque décor est centré à l'écran quand la voiture passe devant.
  const place = (f: number, at: number, screen: number) => screen + travel(at) * ROAD * f;
  blocks(FAR_TOWN, .3, Math.max(W, 1100) + 240, tone(.62), 13, .12 + night * .16);

  // Le pont à haubans, au loin, pendant la nuit
  const bx = place(.5, .36, W * .6) - cam * .5, deck = base - 78;
  // Il s'efface avant de passer sous le texte.
  const seen = 1 - smooth(range(p, .5, .64));
  if (bx > -760 && bx < W + 760 && seen > .01) {
    ctx.save(); ctx.globalAlpha = seen;
    // Le fleuve sous le pont, avec le reflet des lumières.
    const water = ctx.createLinearGradient(bx - 720, 0, bx + 720, 0), shine = mix(sky.mid, sky.low, .5); water.addColorStop(0, css(shine, 0)); water.addColorStop(.2, css(shine, .9)); water.addColorStop(.8, css(shine, .9)); water.addColorStop(1, css(shine, 0)); ctx.fillStyle = water; ctx.fillRect(bx - 720, base - 30, 1440, 32);
    for (let x = -480; x <= 480; x += 80) { const f = ctx.createLinearGradient(0, base - 28, 0, base); f.addColorStop(0, css(SAND, .5 * night)); f.addColorStop(1, css(SAND, 0)); ctx.fillStyle = f; ctx.fillRect(bx + x, base - 28, 3, 28); }
    const c = css(mix(tone(.5), MINT, .3)); ctx.strokeStyle = c; ctx.fillStyle = c;
    for (const t of [-250, 250]) {
      ctx.lineWidth = .9; ctx.beginPath(); for (let i = 1; i <= 11; i++) for (const s of [-1, 1]) { ctx.moveTo(bx + t, deck - 190 + i * 6); ctx.lineTo(bx + t + s * i * 22, deck); } ctx.stroke();
      ctx.beginPath(); ctx.moveTo(bx + t - 15, base); ctx.lineTo(bx + t - 2.5, deck - 206); ctx.lineTo(bx + t + 2.5, deck - 206); ctx.lineTo(bx + t + 15, base); ctx.lineTo(bx + t + 9, base); ctx.lineTo(bx + t, deck - 138); ctx.lineTo(bx + t - 9, base); ctx.fill();
      ctx.fillStyle = css(AMBER, .9 * night); ctx.beginPath(); ctx.arc(bx + t, deck - 210, 2.6, 0, 7); ctx.fill(); ctx.fillStyle = c;
    }
    ctx.fillRect(bx - 560, deck, 1120, 6); for (let x = -540; x <= 540; x += 90) ctx.fillRect(bx + x, deck, 4, 80);
    for (let x = -540; x <= 540; x += 36) { ctx.fillStyle = css(SAND, .75 * night); ctx.fillRect(bx + x, deck - 5, 1.8, 3.6); }
    ctx.restore();
  }

  // L'aéroport : tour de contrôle, aérogare, un avion qui décolle
  const ax = place(.5, 0, narrow ? W * .56 : W * .56) - cam * .5;
  if (ax > -1500 && ax < W + 900) {
    const c = css(tone(.74)), glass = css(mix(AMBER, SAND, .45), .85);
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(ax - 360, base); ctx.lineTo(ax - 360, base - 74); ctx.quadraticCurveTo(ax + 60, base - 138, ax + 480, base - 78); ctx.lineTo(ax + 480, base); ctx.fill();
    ctx.fillStyle = glass; for (let i = 0; i < 38; i++) { const x = ax - 338 + i * 21.2, top = 58 + Math.sin((i / 37) * Math.PI) * 22; ctx.fillRect(x, base - top, 15, top - 24); }
    ctx.fillStyle = c; ctx.fillRect(ax - 360, base - 24, 840, 26);
    const tx = ax + 566; ctx.beginPath(); ctx.moveTo(tx - 13, base); ctx.lineTo(tx - 8, base - 214); ctx.lineTo(tx + 8, base - 214); ctx.lineTo(tx + 13, base); ctx.fill();
    ctx.beginPath(); ctx.moveTo(tx - 15, base - 212); ctx.lineTo(tx - 29, base - 246); ctx.lineTo(tx + 29, base - 246); ctx.lineTo(tx + 15, base - 212); ctx.fill(); ctx.fillRect(tx - 24, base - 254, 48, 9); ctx.fillRect(tx - 1, base - 284, 2, 32);
    ctx.fillStyle = glass; ctx.beginPath(); ctx.moveTo(tx - 22, base - 226); ctx.lineTo(tx - 27, base - 241); ctx.lineTo(tx + 27, base - 241); ctx.lineTo(tx + 22, base - 226); ctx.fill();
  }
  const fly = smooth(range(p, 0, .3));
  if (p < .34) {
    const x = lerp(W * (narrow ? .3 : .6), W * 1.12, fly), y = base - lerp(narrow ? 300 : 250, 470, fly);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.2);
    const trail = ctx.createLinearGradient(-250, 0, -30, 0); trail.addColorStop(0, css(SAND, 0)); trail.addColorStop(1, css(SAND, .3)); ctx.fillStyle = trail; ctx.fillRect(-250, -1, 220, 2);
    ctx.fillStyle = css(mix(sky.mid, SAND, .82));
    ctx.beginPath(); ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-30, -4.5, -18, -5); ctx.lineTo(24, -5); ctx.quadraticCurveTo(37, -4, 40, 1); ctx.quadraticCurveTo(34, 5, 22, 5); ctx.lineTo(-20, 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-32, -2); ctx.lineTo(-42, -19); ctx.lineTo(-34, -19); ctx.lineTo(-20, -4); ctx.fill(); ctx.beginPath(); ctx.moveTo(8, 1); ctx.lineTo(-13, 19); ctx.lineTo(-6, 19); ctx.lineTo(20, 2); ctx.fill();
    ctx.restore();
  }
  blocks(NEAR_TOWN, .5, place(.5, .76, W * .5 - 950), tone(.8), 16, .1 + night * .22);

  // Brume au pied du décor
  const fog = ctx.createLinearGradient(0, base - 170, 0, base); fog.addColorStop(0, css(sky.low, 0)); fog.addColorStop(1, css(sky.low, .34)); ctx.fillStyle = fog; ctx.fillRect(0, base - 170, W, 172);

  // Arbres du bord de route
  ctx.fillStyle = css(tone(.9));
  for (const t of TREES) { const x = t.x - cam * .72 - 200; if (x < -80 || x > W + 80) continue; ctx.fillRect(x - 1.5, base - t.h * .5, 3, t.h * .5); ctx.beginPath(); ctx.ellipse(x, base - t.h * .72, t.h * .3 * t.w, t.h * .4, 0, 0, 7); ctx.fill(); }

  // Route
  const floor = mix(INK, sky.mid, .16), H = h / k;
  const r = ctx.createLinearGradient(0, base, 0, H); r.addColorStop(0, css(mix(floor, sky.low, .2))); r.addColorStop(.2, css(floor)); r.addColorStop(1, css(GROUND)); ctx.fillStyle = r; ctx.fillRect(0, base, W, H - base + 1);
  ctx.fillStyle = css(SAND, .16); ctx.fillRect(0, base + 3, W, 1.6);
  const lane = base + (narrow ? 46 : 58); ctx.fillStyle = css(SAND, .55); for (let x = -((cam) % 150); x < W; x += 150) ctx.fillRect(x, lane, 74, 3.2);

  const carX = narrow ? W * .5 - 182 - dawn * 50 : W * .3 - 100 + travel(p) * W * .1, wheels = base + 26;
  // La maison : elle entre par la droite et s'arrête devant la voiture.
  const hx = (narrow ? W + 14 : W * .64) + ROAD - cam, light = .35 + .65 * (1 - dawn * .35);
  // Au téléphone, la maison est retournée : la porte reste visible devant la voiture.
  if (narrow && hx < W + 520) { ctx.save(); ctx.translate(hx, 0); ctx.scale(-1, 1); house(ctx, 0, base + 4, tone(.86), light, sky.low); ctx.restore(); }
  else if (!narrow && hx < W + 60) house(ctx, hx, base + 4, tone(.86), light, sky.low);

  // Lampadaires : leur lumière s'éteint au lever du jour.
  const lamps = clamp(night * 1.1 + dusk * .2) * (1 - range(p, .84, .93));
  for (let i = 0; i < 9; i++) {
    const x = 1240 + i * 610 - cam + W * .3; if (x < -240 || x > W + 240) continue;
    ctx.strokeStyle = css(mix(INK, MINT, .2)); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, base + 6); ctx.lineTo(x, base - 214); ctx.quadraticCurveTo(x, base - 236, x + 24, base - 236); ctx.lineTo(x + 50, base - 233); ctx.stroke();
    if (lamps < .03) continue;
    const lx = x + 46, ly = base - 230, cone = ctx.createLinearGradient(0, ly, 0, base + 20); cone.addColorStop(0, css(hex("#ffdf9f"), .15 * lamps)); cone.addColorStop(1, css(AMBER, 0)); ctx.fillStyle = cone; for (const d of [130, 92, 54]) { ctx.beginPath(); ctx.moveTo(lx - 6, ly); ctx.lineTo(lx - d, base + 20); ctx.lineTo(lx + d, base + 20); ctx.lineTo(lx + 6, ly); ctx.fill(); }
    glow(ctx, lx, ly, 64, hex("#ffdf9f"), .85 * lamps); ctx.save(); ctx.translate(lx, base + 26); ctx.scale(1, .13); glow(ctx, 0, 0, 190, hex("#ffdf9f"), .5 * lamps); ctx.restore();
  }

  car(ctx, carX, wheels, cam, clamp(range(p, .05, .16)) * (1 - range(p, .975, 1) * .75), sky.low, clamp(.35 + night));

  // Premier plan, flou et rapide
  for (const b of BUSHES) { const span = ROAD * 1.7 + W * 1.4, x = ((b.x * span - cam * 1.55) % span + span) % span - 260; if (x > W + 200) continue; ctx.fillStyle = css(mix(INK, GROUND, .3), .96); ctx.beginPath(); ctx.ellipse(x, H + 14, b.w, 46 * b.h, 0, 0, 7); ctx.fill(); }
  // Le sol rejoint la couleur de la section suivante.
  const end = ctx.createLinearGradient(0, H - 70, 0, H); end.addColorStop(0, css(GROUND, 0)); end.addColorStop(1, css(GROUND)); ctx.fillStyle = end; ctx.fillRect(0, H - 70, W, 71);
  ctx.restore();
}

/** Couleur du sol, reprise par la section qui suit (globals.css, --nuit). */
const GROUND = hex("#0a2526");

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: RGB, a: number) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(mix(c, SAND, .7), a)); g.addColorStop(.12, css(c, a * .62)); g.addColorStop(.45, css(c, a * .14)); g.addColorStop(1, css(c, 0)); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function house(ctx: CanvasRenderingContext2D, x: number, y: number, wall: RGB, light: number, low: RGB) {
  ctx.fillStyle = css(wall); ctx.fillRect(x, y - 178, 300, 180); ctx.fillRect(x + 300, y - 104, 126, 106); ctx.fillRect(x + 214, y - 292, 26, 80);
  ctx.beginPath(); ctx.moveTo(x - 20, y - 176); ctx.lineTo(x + 150, y - 284); ctx.lineTo(x + 320, y - 176); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + 296, y - 102); ctx.lineTo(x + 312, y - 134); ctx.lineTo(x + 440, y - 134); ctx.lineTo(x + 440, y - 102); ctx.fill();
  ctx.strokeStyle = css(mix(low, SAND, .4), .5); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 20, y - 176); ctx.lineTo(x + 150, y - 284); ctx.lineTo(x + 320, y - 176); ctx.stroke();
  const pane = (px: number, py: number, w: number, h: number, a = 1) => { ctx.fillStyle = css(mix(AMBER, SAND, .42), light * a); ctx.fillRect(px, py, w, h); ctx.fillStyle = css(wall); ctx.fillRect(px + w / 2 - 1.2, py, 2.4, h); ctx.fillRect(px, py + h * .45, w, 2.4); };
  pane(x + 30, y - 154, 44, 50); pane(x + 128, y - 154, 44, 50, .35); pane(x + 226, y - 154, 44, 50); pane(x + 128, y - 82, 60, 56); pane(x + 218, y - 82, 56, 56, .8); pane(x + 330, y - 76, 70, 48, .5);
  glow(ctx, x + 52, y - 40, 150, AMBER, .5 * light); ctx.fillStyle = css(hex("#ffd9a0"), light); ctx.fillRect(x + 30, y - 88, 44, 90); ctx.fillStyle = css(wall); ctx.fillRect(x + 66, y - 46, 3, 7);
  ctx.save(); ctx.translate(x + 52, y + 10); ctx.scale(1, .14); glow(ctx, 0, 0, 170, AMBER, .75 * light); ctx.restore();
}

const BODY = "M7-24C4-33 4-45 9-53C24-60 48-64 78-67C104-84 134-96 178-97C218-98 244-87 274-69C308-66 342-60 355-49C361-43 362-32 357-24L327-20A29 29 0 0 0 269-20L104-20A29 29 0 0 0 46-20Z";
const GLASS = "M99-69C118-82 142-90 172-91L172-69ZM180-91C212-91 232-83 253-69L180-69Z";
let shapes: { body: Path2D; glass: Path2D; top: Path2D } | null = null;

function car(ctx: CanvasRenderingContext2D, x: number, y: number, way: number, on: number, low: RGB, night: number) {
  shapes ??= { body: new Path2D(BODY), glass: new Path2D(GLASS), top: new Path2D("M9-53C24-60 48-64 78-67C104-84 134-96 178-97C218-98 244-87 274-69C308-66 342-60 355-49") };
  ctx.save(); ctx.translate(x, y);
  // Phares sur la route
  if (on > .01) {
    for (const [spread, a] of [[1, .13], [.62, .15], [.3, .2]] as const) {
      const beam = ctx.createLinearGradient(354, 0, 800, 0); beam.addColorStop(0, css(SAND, a * on * night)); beam.addColorStop(.4, css(SAND, a * .42 * on * night)); beam.addColorStop(1, css(SAND, 0)); ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(354, -46 - 3 * spread); ctx.lineTo(800, -30 - 66 * spread); ctx.lineTo(800, -30 + 66 * spread); ctx.lineTo(354, -44 + 6 * spread); ctx.fill();
    }
    ctx.save(); ctx.translate(540, 2); ctx.scale(1, .07); glow(ctx, 0, 0, 230, SAND, .75 * on * night); ctx.restore();
  }
  ctx.save(); ctx.translate(182, 1); ctx.scale(1, .06); const s = ctx.createRadialGradient(0, 0, 70, 0, 0, 200); s.addColorStop(0, "rgba(2,10,11,.85)"); s.addColorStop(1, "rgba(2,10,11,0)"); ctx.fillStyle = s; ctx.fillRect(-200, -200, 400, 400); ctx.restore();
  const paint = ctx.createLinearGradient(0, -102, 0, -18); paint.addColorStop(0, css(mix(hex("#2b5a57"), low, .2))); paint.addColorStop(.42, css(hex("#14393a"))); paint.addColorStop(.46, css(hex("#0c2829"))); paint.addColorStop(1, css(hex("#061516"))); ctx.fillStyle = paint; ctx.fill(shapes.body);
  const pane = ctx.createLinearGradient(70, -94, 220, -66); pane.addColorStop(0, css(hex("#0a2223"))); pane.addColorStop(1, css(mix(hex("#0a2223"), AMBER, .34 * night))); ctx.fillStyle = pane; ctx.fill(shapes.glass);
  ctx.lineJoin = ctx.lineCap = "round"; ctx.strokeStyle = css(mix(MINT, low, .35), .85); ctx.lineWidth = 1.8; ctx.stroke(shapes.top);
  ctx.strokeStyle = css(MINT, .2); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(22, -47); ctx.quadraticCurveTo(180, -57, 342, -46); ctx.moveTo(176, -67); ctx.lineTo(173, -24); ctx.moveTo(258, -66); ctx.quadraticCurveTo(262, -44, 256, -24); ctx.stroke();
  ctx.fillStyle = css(MINT, .4); ctx.fillRect(150, -57, 15, 2); ctx.fillRect(234, -57, 15, 2);
  for (const c of [75, 298]) {
    ctx.fillStyle = "#040e0f"; ctx.beginPath(); ctx.arc(c, -22, 24, 0, 7); ctx.fill(); ctx.fillStyle = css(hex("#2a4c4b")); ctx.beginPath(); ctx.arc(c, -22, 15.5, 0, 7); ctx.fill();
    ctx.strokeStyle = "#071719"; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = way / 24 + (i * Math.PI * 2) / 5; ctx.moveTo(c, -22); ctx.lineTo(c + Math.cos(a) * 15, -22 + Math.sin(a) * 15); } ctx.stroke(); ctx.fillStyle = css(MINT, .7); ctx.beginPath(); ctx.arc(c, -22, 2.8, 0, 7); ctx.fill();
  }
  ctx.fillStyle = css(SAND, .35 + .65 * on); ctx.beginPath(); ctx.ellipse(348, -46, 9, 3.6, .28, 0, 7); ctx.fill(); if (on > .01) glow(ctx, 352, -45, 60, SAND, .9 * on * night);
  ctx.fillStyle = css(AMBER, .5 + .5 * on); ctx.fillRect(9, -51, 9, 5); if (on > .01) glow(ctx, 10, -48, 34, AMBER, .6 * on * night);
  ctx.restore();
}
