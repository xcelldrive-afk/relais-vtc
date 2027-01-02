/** Dessin PDF (A4) d'un document à l'en-tête du chauffeur : logo et société à gauche, titre et dates à droite, tableau, totaux, identité légale en pied. */
import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from "pdf-lib";
import { pdfSafe } from "./layout";
import { sellerLines } from "./letterhead";
import type { Paper } from "./paper";
import { wrap } from "./render";

const W = 595.28, H = 841.89, M = 48, RIGHT = W - M, FOOT = 74;
const INK = rgb(0.07, 0.09, 0.11), MUTED = rgb(0.36, 0.4, 0.44), LINE = rgb(0.85, 0.85, 0.82), PAPER = rgb(0.965, 0.963, 0.95), AMBER = rgb(0.6, 0.33, 0.02);
const COLS = { qty: 330, unit: 402, vat: 446, total: RIGHT };
const LABEL_W = COLS.qty - 40 - M;

export async function paperPdf(p: Paper, createdAt: Date): Promise<PDFDocument> {
  const pdf = await PDFDocument.create();
  const regular = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const full = `${p.title}${p.number ? ` n° ${p.number}` : ""}`;
  pdf.setTitle(pdfSafe(full)); pdf.setAuthor(pdfSafe(p.seller.name)); pdf.setCreator("Relais VTC"); pdf.setProducer("Relais VTC"); pdf.setCreationDate(createdAt);
  const pages: PDFPage[] = [];
  let page!: PDFPage, y = 0;
  const add = () => { page = pdf.addPage([W, H]); pages.push(page); y = H - M; };
  const room = (h: number, again?: () => void) => { if (y - h < FOOT) { add(); again?.(); } };
  const put = (s: string, x: number, at: number, size: number, font: PDFFont = regular, color = INK) => page.drawText(pdfSafe(s), { x, y: at - size, size, font, color });
  const putRight = (s: string, x: number, at: number, size: number, font: PDFFont = regular, color = INK) => put(s, x - font.widthOfTextAtSize(pdfSafe(s), size), at, size, font, color);
  const block = (lines: string[], x: number, top: number, width: number, size: number, font: PDFFont = regular, color = INK): number => {
    let at = top;
    for (const l of lines.flatMap((s) => s.split("\n")).flatMap((s) => wrap(s, font, size, width))) { put(l, x, at, size, font, color); at -= size * 1.42; }
    return at;
  };
  add();

  // Société
  let left = y;
  if (p.logo) {
    // Un logo illisible ne doit pas empêcher d'obtenir le document.
    const img = await (p.logo.type === "image/png" ? pdf.embedPng(p.logo.bytes) : pdf.embedJpg(p.logo.bytes)).catch(() => null);
    if (img) {
      const { width, height } = img.scaleToFit(150, 62);
      page.drawImage(img, { x: M, y: left - height, width, height });
      left -= height + 12;
    }
  }
  left = block([p.seller.name], M, left, 240, 15, bold) - 2;
  left = block(sellerLines(p.seller).lines, M, left, 240, 9, regular, MUTED);

  // Titre, dates, client
  const x2 = 322, w2 = RIGHT - x2;
  let r = block([p.title], x2, y, w2, p.title.length > 26 ? 15 : 22, bold);
  if (p.number) r = block([`N° ${p.number}`], x2, r, w2, 11, bold, MUTED);
  if (p.warning) r = block([p.warning], x2, r - 3, w2, 9, bold, AMBER);
  r -= 4;
  for (const [k, v] of p.meta) { put(k, x2, r, 9, regular, MUTED); r = Math.min(block([v], x2 + 92, r, w2 - 92, 9), r - 13); }
  y = Math.min(left, r) - 16;
  const clientLines = p.client.lines.flatMap((s, i) => s.split("\n").flatMap((l) => wrap(l, i === 0 ? bold : regular, i === 0 ? 11 : 9.5, w2 - 24)).map((l) => ({ l, first: i === 0 })));
  const boxH = 30 + clientLines.reduce((h, c) => h + (c.first ? 15 : 13.5), 0);
  page.drawRectangle({ x: x2, y: y - boxH, width: w2, height: boxH, color: PAPER });
  put(p.client.heading, x2 + 12, y - 10, 8.5, regular, MUTED);
  let c = y - 24;
  for (const { l, first } of clientLines) { put(l, x2 + 12, c, first ? 11 : 9.5, first ? bold : regular); c -= first ? 15 : 13.5; }
  let dy = y;
  for (const [k, v] of p.details) { put(k, M, dy, 9, regular, MUTED); dy = Math.min(block([v], M + 84, dy, x2 - M - 84 - 20, 9), dy - 13) - 2; }
  y = Math.min(y - boxH, dy) - 24;

  // Lignes
  const head = () => {
    put("Désignation", M, y, 8.5, regular, MUTED); putRight("Quantité", COLS.qty, y, 8.5, regular, MUTED); putRight("Prix unit. HT", COLS.unit, y, 8.5, regular, MUTED);
    putRight("TVA", COLS.vat, y, 8.5, regular, MUTED); putRight("Total TTC", COLS.total, y, 8.5, regular, MUTED);
    y -= 15; page.drawLine({ start: { x: M, y }, end: { x: RIGHT, y }, thickness: 1, color: INK }); y -= 9;
  };
  if (p.lines.length) {
    room(70); head();
    for (const l of p.lines) {
      const label = l.label.split("\n").flatMap((s) => wrap(s, regular, 10, LABEL_W));
      const h = label.length * 14 + 12;
      room(h, head);
      putRight(l.qty, COLS.qty, y, 10); putRight(l.unitHt, COLS.unit, y, 10); putRight(l.vat, COLS.vat, y, 10); putRight(l.total, COLS.total, y, 10);
      let at = y;
      for (const t of label) { put(t, M, at, 10); at -= 14; }
      y -= h - 6;
      page.drawLine({ start: { x: M, y }, end: { x: RIGHT, y }, thickness: 0.6, color: LINE }); y -= 8;
    }
    room(p.totals.length * 16 + 20);
    y -= 4;
    for (const t of p.totals) {
      const size = t.strong ? 14 : 10;
      if (t.strong) { page.drawLine({ start: { x: x2, y }, end: { x: RIGHT, y }, thickness: 1, color: INK }); y -= 8; }
      put(t.label, x2, y, size, t.strong ? bold : regular, t.strong ? INK : MUTED); putRight(t.value, RIGHT, y, size, t.strong ? bold : regular);
      y -= size + 6;
    }
    y -= 12;
  }

  const para = (lines: string[], size: number, color = INK, font: PDFFont = regular) => {
    for (const l of lines.flatMap((s) => s.split("\n")).flatMap((s) => wrap(s, font, size, RIGHT - M))) { room(size * 1.42); put(l, M, y, size, font, color); y -= size * 1.42; }
    if (lines.length) y -= 8;
  };
  if (p.note) para([p.note], 10);
  para(p.payment, 10, INK, bold);
  para(p.mentions, 8, MUTED);
  if (p.agreement) {
    room(92);
    if (p.agreement === "to_sign") {
      page.drawRectangle({ x: x2, y: y - 84, width: w2, height: 84, borderColor: LINE, borderWidth: 1 });
      put("Bon pour accord", x2 + 12, y - 10, 9.5, bold); put("Date, nom et signature du client", x2 + 12, y - 25, 8.5, regular, MUTED);
    } else para([p.agreement.signed], 10, INK, bold);
  }

  // Pied : identité légale sur chaque page
  const { legal } = sellerLines(p.seller);
  pages.forEach((pg, i) => {
    page = pg;
    page.drawLine({ start: { x: M, y: FOOT - 14 }, end: { x: RIGHT, y: FOOT - 14 }, thickness: 0.6, color: LINE });
    block([...(p.seller.footer ? [p.seller.footer] : []), legal], M, FOOT - 20, RIGHT - M - 50, 7.5, regular, MUTED);
    putRight(`${i + 1}/${pages.length}`, RIGHT, FOOT - 20, 7.5, regular, MUTED);
  });
  return pdf;
}
