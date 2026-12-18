/**
 * Prospection (module du Kit Business VTC Pro) : types d'établissements, statuts, messages et script d'appel.
 * Les textes vouvoient le prospect et ne promettent rien qu'on ne puisse vérifier (pas de note, pas de prix).
 */

export const PROSPECT_KINDS = [
  { id: "hotel", label: "Hôtel" },
  { id: "conciergerie", label: "Conciergerie" },
  { id: "entreprise", label: "Entreprise" },
  { id: "agence", label: "Agence de voyage" },
  { id: "restaurant", label: "Restaurant" },
  { id: "autre", label: "Autre" },
] as const;
export type ProspectKind = (typeof PROSPECT_KINDS)[number]["id"];

export const PROSPECT_STATUSES = [
  { id: "a_contacter", label: "À contacter" },
  { id: "contacte", label: "Contacté" },
  { id: "interesse", label: "Intéressé" },
  { id: "partenaire", label: "Partenaire" },
  { id: "refus", label: "A dit non" },
] as const;
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number]["id"];

export type ProspectStep = "first" | "followup1" | "followup2";
export type ProspectContext = { company: string; city: string | null; pageUrl: string; contactName: string | null };

/** Ce que le chauffeur apporte, selon l'établissement (une phrase, au vouvoiement). */
const PITCH: Record<ProspectKind, { who: string; offer: string }> = {
  hotel: {
    who: "vos clients",
    offer:
      "Je propose à votre réception un chauffeur de confiance pour les transferts de vos clients vers la gare, l'aéroport ou leurs rendez-vous, réservés à l'avance ou dans la journée.",
  },
  conciergerie: {
    who: "vos clients",
    offer:
      "Je peux prendre en charge les déplacements des clients de votre conciergerie : arrivées et départs, trajets vers les logements, sorties du soir, avec un accueil personnalisé.",
  },
  entreprise: {
    who: "vos collaborateurs",
    offer:
      "Je propose un service de chauffeur pour vos collaborateurs et vos visiteurs : trajets vers la gare et l'aéroport, rendez-vous clients, avec une facture claire pour chaque course.",
  },
  agence: {
    who: "vos clients",
    offer:
      "Je peux assurer les transferts de vos voyageurs, de l'arrivée en gare ou à l'aéroport jusqu'à leur hébergement, avec un accueil pancarte et un suivi de la course.",
  },
  restaurant: {
    who: "vos clients",
    offer:
      "Je propose à vos clients un retour en toute sécurité en fin de repas : vous m'appelez ou ils réservent en ligne, et je viens les chercher devant votre établissement.",
  },
  autre: {
    who: "vos clients",
    offer: "Je propose un service de chauffeur privé pour vos clients et vos équipes, réservé à l'avance, avec une facture pour chaque course.",
  },
};

const hello = (ctx: ProspectContext) => (ctx.contactName?.trim() ? `Bonjour ${ctx.contactName.trim()},` : "Bonjour,");

function subject(kind: ProspectKind, ctx: ProspectContext): string {
  const where = ctx.city ? ` à ${ctx.city}` : "";
  return `Chauffeur privé${where} pour ${PITCH[kind].who} – ${ctx.company}`;
}

/** E-mail ou message à envoyer : premier contact, relance à J+5, relance à J+14. */
export function prospectMessage(step: ProspectStep, kind: ProspectKind, ctx: ProspectContext): { subject: string; body: string } {
  const s = subject(kind, ctx);
  const sign = `${ctx.company}\n${ctx.pageUrl}`;
  if (step === "first") {
    const where = ctx.city ? ` à ${ctx.city} et dans les environs` : "";
    return {
      subject: s,
      body: [
        hello(ctx),
        "",
        `Je suis chauffeur privé VTC${where}, sous le nom ${ctx.company}. ${PITCH[kind].offer}`,
        "",
        `Mes tarifs et la réservation en ligne sont ici : ${ctx.pageUrl}`,
        "",
        "Seriez-vous d'accord pour en parler quelques minutes, par téléphone ou à votre établissement ?",
        "",
        "Bien cordialement,",
        sign,
      ].join("\n"),
    };
  }
  if (step === "followup1") {
    return {
      subject: `Re : ${s}`,
      body: [
        hello(ctx),
        "",
        `Je me permets de revenir vers vous au sujet de mon message de la semaine dernière. Je reste disponible pour ${PITCH[kind].who}, aux horaires qui vous conviennent.`,
        "",
        "Bien cordialement,",
        sign,
      ].join("\n"),
    };
  }
  return {
    subject: `Re : ${s}`,
    body: [
      hello(ctx),
      "",
      `C'est mon dernier message pour ne pas vous déranger. Si un jour vous avez besoin d'un chauffeur pour ${PITCH[kind].who}, la réservation reste ouverte ici : ${ctx.pageUrl}`,
      "",
      "Bien cordialement,",
      ctx.company,
    ].join("\n"),
  };
}

const KIND_WORD: Record<ProspectKind, string> = {
  hotel: "votre hôtel",
  conciergerie: "votre conciergerie",
  entreprise: "votre entreprise",
  agence: "votre agence",
  restaurant: "votre restaurant",
  autre: "votre établissement",
};

/** Script d'appel en quelques étapes, à lire ou adapter. */
export function phoneScript(kind: ProspectKind, ctx: ProspectContext): string[] {
  const where = ctx.city ? ` à ${ctx.city}` : "";
  return [
    `Bonjour, ${ctx.company}, chauffeur privé VTC${where}. Pourrais-je parler à la personne qui s'occupe des déplacements de ${PITCH[kind].who} ?`,
    `Je vous appelle car je propose mes services à des établissements comme ${KIND_WORD[kind]} : ${PITCH[kind].offer.charAt(0).toLowerCase()}${PITCH[kind].offer.slice(1)}`,
    "Comment faites-vous aujourd'hui quand un client a besoin d'un chauffeur ?",
    `Je peux vous envoyer mes tarifs et le lien de réservation par e-mail. À quelle adresse ?`,
    "Si ce n'est pas le bon moment : quand puis-je vous rappeler ? S'ils ne sont pas intéressés, remercier et noter « A dit non » (plus aucune relance).",
  ];
}
