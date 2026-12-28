/**
 * Guides des voyageurs : une vraie question, une réponse directe, puis le détail utile.
 * Les chiffres d'attente, d'absence et de places viennent des règles communes : ils changent ici en même temps que dans l'appli.
 * Les règles publiques citent leur source officielle et la date de relecture. Rien d'autre n'est affirmé.
 */
import { formatEuros, NO_SHOW_BP, noShowWaitMin, WAITING_SLICE_CENTS, WAITING_SLICE_MIN, waitingFreeMin, waitLabel } from "@relais/shared";
import type { Source } from "./city-guides";
import { CHOICE_GUIDES } from "./guides-choix";
import type { Faq } from "./local-content";

export type GuidePart = { title: string; text?: string; items?: string[]; table?: { head: [string, string]; rows: [string, string][] } };
export type Guide = {
  slug: string; /** Question posée, titre de la page. */ title: string; /** Titre dans les résultats de recherche, s'il gagne à commencer par les mots que les gens tapent. */ seoTitle?: string; /** Nom court, pour les liens. */ label: string; description: string;
  answer: string; parts: GuidePart[]; faq: Faq[]; sources: Source[]; published: string; checked: string; /** Cite des tarifs officiels, à relire chaque février. */ tariffs?: true;
};
export const GUIDES_PATH = "/guides";
export const guidePath = (slug: string) => `${GUIDES_PATH}/${slug}`;

const DGCCRF: Source = { label: "DGCCRF, taxis, VTC et motos-pro : ce qu'il faut savoir", url: "https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques-et-les-faq/taxis-vtc-motos-pro-ce-quil-faut-savoir" };
const DGCCRF_TRIP: Source = { label: "DGCCRF, voyager en taxi, en VTC ou en moto-pro", url: "https://www.economie.gouv.fr/dgccrf/consommation/conso-par-secteur/voyage/Voyager-en-taxi-en-Voiture-de-transport-avec-chauffeur-ou-en-Moto-pro" };
const SEAT: Source = { label: "Service Public, ceinture de sécurité et siège auto (3 octobre 2025)", url: "https://www.justice.fr/fiche/ceinture-securite-siege-auto-regles-circuler-voiture" };
const NTE: Source = { label: "Aéroport Nantes Atlantique, tarifs 2026 du dépose-minute (PDF)", url: "https://www.nantes.aeroport.fr/sites/default/files/2026-01/Brochure%20tarifs%20parkings%202026.pdf" };

const slice = `${formatEuros(WAITING_SLICE_CENTS)} par tranche de ${WAITING_SLICE_MIN} minutes entamée`;
const free = waitingFreeMin(""), freeAir = waitingFreeMin("Aéroport");
const day = "2026-12-28";

const TRAVEL_GUIDES: readonly Guide[] = [
  {
    slug: "reserver-un-vtc", title: "Comment réserver un VTC ?", seoTitle: "Réserver un VTC en ligne : étapes, prix, confirmation", label: "Réserver un VTC", published: day, checked: day,
    description: "Les étapes pour réserver un VTC en ligne : trajet, choix du chauffeur, prix affiché, confirmation. Ce qu'il faut préparer, et quand la course est vraiment réservée.",
    answer: "Indiquez le départ, l'arrivée, la date et le nombre de passagers. Comparez les prix des chauffeurs, envoyez votre demande, puis vérifiez la confirmation : elle est immédiate si le chauffeur est libre, sinon il vous répond.",
    parts: [
      { title: "Les quatre étapes", items: ["Saisissez les deux adresses et choisissez-les dans la liste proposée.", "Donnez la date et l'heure, au moins une heure à l'avance.", "Comparez les chauffeurs : le prix du trajet s'affiche pour chacun.", "Laissez votre nom et votre téléphone, puis envoyez. Aucun paiement n'est demandé à cette étape."] },
      { title: "Quand la course est confirmée", text: "Aussitôt, si le chauffeur choisi est libre, ou si Relais VTC vous en attribue un. Sinon, le chauffeur accepte ou décline votre demande. Vous suivez la réponse, puis la course, sur une page personnelle dont le lien vous est donné à l'envoi." },
      { title: "Sans chauffeur dans votre ville", text: "Relais VTC ouvre territoire par territoire. Quand aucun chauffeur vérifié ne couvre une ville, le site l'écrit. Si Relais VTC attribue les courses au départ de votre ville, vous voyez un prix ferme et la course est confirmée dès la réservation. Sinon, ni prix ni réservation ne sont proposés." },
    ],
    faq: [
      { question: "Faut-il créer un compte ?", answer: "Non. Un nom et un téléphone suffisent. Un compte sert à retrouver ses trajets et son chauffeur habituel." },
      { question: "Peut-on annuler ?", answer: "Oui, gratuitement et en ligne, jusqu'à 2 heures avant la prise en charge, depuis la page de suivi." },
      { question: "Peut-on prendre un VTC dans la rue ?", answer: "Non. La loi impose une réservation avant la prise en charge. Seuls les taxis peuvent être hélés ou attendre en station." },
    ],
    sources: [DGCCRF],
  },
  {
    slug: "retrouver-son-chauffeur-aeroport", title: "Où retrouver son chauffeur à l'aéroport ou à la gare ?", label: "Retrouver son chauffeur", published: day, checked: day,
    description: "Point de rendez-vous avec un VTC à l'aéroport ou à la gare : quoi convenir avant, pourquoi éviter la file des taxis, combien de temps il attend.",
    answer: "Au point convenu avec lui, avant l'arrivée. Ce n'est pas la station de taxis : elle est réservée aux taxis. Son numéro de téléphone est sur votre page de suivi.",
    parts: [
      { title: "À décider avant de partir", items: ["Le hall ou l'accès : Nord, Sud, arrivées, départs.", "Dedans ou dehors : certains chauffeurs proposent un accueil avec une pancarte, en option.", "Le numéro du vol ou du train, écrit dans votre demande.", "Un téléphone allumé à l'arrivée, avec le numéro du chauffeur enregistré."] },
      { title: "Pourquoi pas à la station de taxis", text: "Un VTC ne peut pas stationner dans une station de taxis. Il s'arrête au dépose-minute ou dans un parking, pour une durée limitée. À Nantes Atlantique, l'aéroport conseille moins de dix minutes au dépose-minute." },
      { title: "Combien de temps il attend", text: `${freeAir} minutes sont gratuites à l'aéroport, ${free} à la gare ou à une adresse. Le chauffeur peut déclarer un client absent après ${waitLabel(noShowWaitMin("Aéroport"))} à l'aéroport, ${waitLabel(noShowWaitMin("Gare"))} à la gare et ${waitLabel(noShowWaitMin(""))} à une adresse.` },
    ],
    faq: [
      { question: "Je ne trouve pas mon chauffeur, que faire ?", answer: "Appelez-le depuis votre page de suivi et décrivez ce que vous voyez : numéro de porte, enseigne, arrêt de bus. Restez sur place plutôt que de changer de côté." },
      { question: "Comment reconnaître un vrai VTC ?", answer: "Une vignette rouge est apposée à l'avant et à l'arrière du véhicule. N'acceptez pas une personne qui vous propose une course sans réservation : le racolage est interdit." },
    ],
    sources: [DGCCRF, DGCCRF_TRIP, NTE],
  },
  {
    slug: "vtc-7-personnes-van", title: "Quel véhicule pour 7 personnes ?", seoTitle: "Taxi van ou VTC 7 places : que réserver pour un groupe", label: "Voyager à 7 ou 8", published: day, checked: day,
    description: "Taxi van ou VTC van pour 5 à 8 passagers : combien de places, quoi vérifier pour les bagages et les enfants, et que faire à neuf ou plus.",
    answer: "Un van. Un VTC a neuf places au maximum, chauffeur compris : il transporte donc huit passagers au plus. Une berline en prend en général quatre.",
    parts: [
      { title: "Compter juste", items: ["Comptez les enfants, même en bas âge : chacun occupe une place.", "Ajoutez les bagages : un van plein de passagers a parfois un petit coffre.", "Signalez une poussette, un fauteuil pliant, des skis ou un vélo dans votre message."] },
      { title: "Réserver un van", text: "Indiquez le nombre de passagers dans le formulaire : seuls les véhicules assez grands restent affichés. Le nombre de places vient de la fiche du chauffeur ; indiquez aussi vos bagages, pour qu'une voiture au coffre trop petit ne soit pas confirmée." },
      { title: "À neuf ou plus", text: "Il faut deux véhicules, ou un autocar avec un transporteur spécialisé. Pour deux véhicules, envoyez deux demandes avec la même heure et le même lieu." },
    ],
    faq: [
      { question: "Un van coûte-t-il plus cher qu'une berline ?", answer: "Souvent, car chaque chauffeur fixe son prix selon son véhicule. Le prix est pour toute la voiture, pas par personne : comparez avec deux berlines." },
      { question: "Et si aucun van n'est affiché ?", answer: "Aucun chauffeur réservable n'a la capacité demandée dans cette ville aujourd'hui. Essayez une ville voisine ou réduisez le nombre de passagers par véhicule." },
    ],
    sources: [DGCCRF_TRIP],
  },
  {
    slug: "bagages-vtc", title: "Combien de bagages dans un VTC ?", label: "Bagages", published: day, checked: day,
    description: "Bagages en VTC : aucun nombre fixé par la loi, tout dépend du véhicule. Comment décrire vos valises pour éviter une surprise au départ.",
    answer: "Aucune règle nationale ne fixe un nombre : tout dépend du coffre. Déclarez vos bagages dans la demande, avec leur taille. Au-delà de trois grandes valises, demandez plutôt un van.",
    parts: [
      { title: "Ce qu'il faut écrire", items: ["Le nombre de grandes valises et de bagages de cabine.", "Les objets longs ou fragiles : skis, planche, instrument, poussette.", "Les cartons ou le matériel professionnel, avec leurs dimensions."] },
      { title: "Qui décide", text: "La course est confirmée aussitôt quand vos bagages tiennent dans le coffre déclaré par le chauffeur. Au-delà, il vous répond lui-même. Sans précision de votre part, il peut arriver avec un véhicule trop petit, et rien ne l'oblige alors à tout emporter." },
      { title: "Y a-t-il un supplément ?", text: "Certains chauffeurs proposent un bagage supplémentaire en option payante. Le montant apparaît avant l'envoi de votre demande, jamais à l'arrivée." },
    ],
    faq: [
      { question: "Peut-on voyager avec un vélo ?", answer: "Oui, si le chauffeur l'accepte et si le véhicule s'y prête. Précisez s'il est démonté ou dans une housse, avant la confirmation." },
      { question: "Et avec un animal ?", answer: "C'est une option que chaque chauffeur propose ou non. Demandez-la dans le formulaire quand elle apparaît, ou posez la question dans votre message." },
    ],
    sources: [],
  },
  {
    slug: "prix-vtc-frais", title: "Combien coûte un VTC, et quels frais prévoir ?", seoTitle: "Prix d'un VTC ou chauffeur privé : calcul et frais", label: "Prix et frais", published: day, checked: day,
    description: "Prix d'un VTC : fixé par le chauffeur et connu avant la réservation. Ce qui le compose, ce qui peut s'ajouter (attente, options, absence) et ce qui ne change pas.",
    answer: "Le prix est libre, fixé par le chauffeur, et vous le connaissez avant de réserver. Une fois la course confirmée, il ne change plus. Seule une attente au-delà du temps gratuit peut s'y ajouter.",
    parts: [
      { title: "Ce qui fait le prix", items: ["La distance et, chez certains chauffeurs, la durée du trajet.", "Un minimum de course, utile à connaître pour un trajet court.", "Les options choisies : siège enfant, accueil avec pancarte, bagage.", "Une majoration de nuit, de dimanche ou de jour férié chez certains chauffeurs, déjà comprise dans le prix affiché."] },
      { title: "Ce qui peut s'ajouter", text: `L'attente. Elle est gratuite ${free} minutes, ${freeAir} à l'aéroport, puis coûte ${slice}. Le chauffeur peut choisir de l'offrir.` },
      { title: "Et si vous ne venez pas", text: `Après le délai d'attente prévu, ${NO_SHOW_BP / 100} % du prix reste dû. Une annulation en ligne est gratuite jusqu'à 2 heures avant le départ.` },
    ],
    faq: [
      { question: "Le prix est-il par personne ?", answer: "Non, il est pour toute la voiture, toutes taxes comprises." },
      { question: "Les péages sont-ils compris ?", answer: "Demandez-le quand votre trajet passe par une autoroute ou un pont à péage, et gardez la réponse. Faites-le préciser avant la confirmation." },
      { question: "Pourquoi le site n'affiche-t-il pas de prix dans ma ville ?", answer: "Parce qu'aucune course ne peut encore y être confirmée. Nous ne publions pas de moyenne ni de tarif indicatif." },
    ],
    sources: [DGCCRF],
  },
  {
    slug: "retard-vol-train", title: "Que se passe-t-il si mon vol ou mon train a du retard ?", label: "Vol ou train en retard", published: day, checked: day,
    description: "Retard d'avion ou de train avec un VTC réservé : annoncer la nouvelle heure, garder son prix, et savoir quand l'attente devient payante.",
    answer: "Annoncez la nouvelle heure d'arrivée depuis votre page de suivi. Le chauffeur est prévenu, l'attente gratuite repart de cette heure et le prix de la course ne change pas.",
    parts: [
      { title: "Que faire, dans l'ordre", items: ["Ouvrez le lien de suivi reçu à la réservation.", "Indiquez la nouvelle heure d'arrivée dès que vous la connaissez.", "Si le retard dépasse plusieurs heures, appelez aussi le chauffeur : il a peut-être une autre course ensuite."] },
      { title: "L'attente gratuite", text: `${freeAir} minutes à l'aéroport, ${free} à la gare, comptées à partir de l'heure annoncée. Ensuite, ${slice}, sauf si le chauffeur décide de l'offrir.` },
      { title: "Vol ou train annulé", text: "Annulez la course depuis la page de suivi, sans frais jusqu'à 2 heures avant la prise en charge. Passé ce délai, appelez le chauffeur : la règle de l'absence s'applique si personne ne le prévient." },
    ],
    faq: [
      { question: "Le chauffeur suit-il mon vol tout seul ?", answer: "Ne comptez pas dessus. Votre annonce sur la page de suivi est le seul signal sûr : elle le prévient et décale l'attente." },
      { question: "Quelle heure donner à la réservation ?", answer: "L'heure d'arrivée prévue du vol ou du train, pas l'heure à laquelle vous pensez sortir. L'attente gratuite couvre les bagages." },
    ],
    sources: [],
  },
  {
    slug: "siege-enfant-vtc", title: "Faut-il un siège enfant dans un VTC ?", label: "Siège enfant", published: day, checked: day,
    description: "Siège auto en VTC : la règle des moins de 10 ans, l'exception écrite pour les taxis, et comment demander le bon siège à la réservation.",
    answer: "Prévoyez-en un. La règle générale impose un siège adapté avant 10 ans. La fiche officielle cite une exception pour les taxis, pas pour les VTC. Demandez l'option à la réservation, ou apportez le vôtre.",
    parts: [
      { title: "La règle", text: "Un enfant de moins de 10 ans voyage à l'arrière, dans un dispositif homologué adapté à sa taille et à son poids. Le conducteur est responsable, avec une amende forfaitaire de 135 € en général." },
      { title: "Les exceptions citées", items: ["L'enfant dont la taille permet de bien porter la ceinture.", "L'enfant qui a un certificat médical d'exemption.", "Le transport en taxi ou en transport en commun."] },
      { title: "Bien le demander", text: "Donnez l'âge, la taille et le poids de l'enfant. Trois options existent chez les chauffeurs équipés : siège bébé, siège enfant et rehausseur. Leur prix s'affiche avant l'envoi." },
    ],
    faq: [
      { question: "Puis-je apporter mon propre siège ?", answer: "Oui. Dites-le dans votre message, avec le type de fixation, pour que le chauffeur prévoie la place." },
      { question: "Et si l'option n'apparaît pas ?", answer: "Le chauffeur n'a pas déclaré ce siège. Choisissez-en un autre, ou apportez le vôtre." },
    ],
    sources: [SEAT],
  },
  {
    slug: "taxi-ou-vtc", title: "Taxi, VTC ou Uber : que choisir ?", seoTitle: "Taxi, VTC ou Uber : différences et comment choisir", label: "Taxi ou VTC", published: day, checked: day,
    description: "Taxi, VTC ou Uber : réservation, prix, stations, signalement. Les différences fixées par la réglementation, et dans quel cas chacun convient mieux.",
    answer: "Un taxi si vous partez tout de suite, depuis une station ou la rue. Un VTC si vous réservez à l'avance et voulez connaître le prix avant de monter.",
    parts: [
      { title: "Le taxi", items: ["Peut être hélé ou pris en station, et aussi réservé.", "Son prix suit un compteur et des tarifs fixés par l'État.", "Se reconnaît au lumineux « taxi » sur le toit."] },
      { title: "Le VTC", items: ["Se réserve toujours avant : ni station, ni prise en charge dans la rue.", "Son prix est libre, annoncé à la réservation.", "Se reconnaît à une vignette rouge à l'avant et à l'arrière."] },
      { title: "Et Uber ?", text: "Uber est une application, pas un troisième statut : elle propose surtout des VTC, et des taxis dans certaines villes. Son prix suit la demande du moment. Un VTC indépendant, lui, annonce le sien selon sa propre grille." },
      { title: "Cas par cas", text: "Pour un transport remboursé par l'Assurance maladie, renseignez-vous d'abord : c'est un circuit à part, avec des taxis conventionnés, que Relais VTC ne propose pas. Pour un vol à l'aube, un groupe ou un long trajet, une réservation évite l'incertitude." },
    ],
    faq: [
      { question: "Un VTC est-il moins cher qu'un taxi ?", answer: "Pas toujours. Le prix d'un VTC est libre : il peut être plus bas ou plus haut. L'avantage est de le connaître avant de partir." },
      { question: "Les deux métiers demandent-ils un examen ?", answer: "Oui. Les conducteurs de taxi et de VTC doivent réussir un examen avant d'exercer." },
    ],
    sources: [DGCCRF, DGCCRF_TRIP],
  },
  {
    slug: "vtc-longue-distance", title: "Un VTC pour un long trajet, est-ce une bonne idée ?", seoTitle: "Taxi ou VTC longue distance : quand et comment réserver", label: "Longue distance", published: day, checked: day,
    description: "Taxi ou VTC longue distance : quand une voiture avec chauffeur a du sens face au train, comment comparer les prix, et ce qu'il faut préciser avant de réserver.",
    answer: "Oui, dans trois cas : à plusieurs, de porte à porte loin des gares, ou quand il n'y a plus de train. Seul et entre deux grandes gares, le train reste en général moins cher et plus rapide.",
    parts: [
      { title: "Comparer honnêtement", items: ["Divisez le prix de la voiture par le nombre de passagers.", "Ajoutez au train le trajet jusqu'à la gare et depuis la gare.", "Regardez l'heure du dernier train, surtout le dimanche."] },
      { title: "À préciser dans la demande", items: ["Les arrêts prévus et leur durée.", "L'aller simple ou l'aller-retour, avec l'heure du retour.", "Les péages : demandez s'ils sont compris."] },
      { title: "Pourquoi le chauffeur peut décliner", text: "Un long trajet l'éloigne de sa base et de ses autres clients. Prévenez plusieurs jours avant : il a plus de chances de pouvoir s'organiser." },
    ],
    faq: [
      { question: "Le retour à vide du chauffeur est-il facturé ?", answer: "Le prix affiché est le prix de votre course. S'il tient compte de l'éloignement, c'est déjà dedans : rien ne s'ajoute à l'arrivée pour cette raison." },
      { question: "Peut-on réserver la nuit ?", answer: "Oui, si le chauffeur est disponible. Certains appliquent une majoration de nuit, comprise dans le prix affiché." },
    ],
    sources: [DGCCRF],
  },
  {
    slug: "transfert-aeroport-booking", title: "Hôtel réservé sur Booking.com : comment organiser le transfert ?", seoTitle: "Transfert aéroport après hôtel Booking.com : guide", label: "Transfert après réservation d'hôtel", published: day, checked: day,
    description: "Hôtel réservé sur Booking.com ? Vérifiez si un transfert est déjà réservé, puis comparez un trajet indépendant de l'aéroport à l'adresse de votre hébergement.",
    answer: "Une réservation d'hôtel et une réservation de transport sont deux prestations distinctes. Vérifiez d'abord le récapitulatif de votre réservation. Si aucun transfert n'est inclus ou réservé, vous pouvez comparer un VTC indépendant pour rejoindre l'établissement.",
    parts: [
      { title: "Vérifier la réservation existante", items: ["Consultez la confirmation d'hébergement et les services inclus.", "Si un transfert aéroport a déjà été commandé, vérifiez son prestataire, le point de rencontre et ses conditions avant de réserver une deuxième voiture.", "Pour un changement ou une annulation de transport déjà réservé sur Booking.com, contactez le service indiqué dans cette réservation."] },
      { title: "Préparer un transport séparé", text: "Le nom de l'établissement ne suffit pas toujours : copiez son adresse complète, le code de l'aéroport et la date du trajet. Renseignez le nombre de passagers et les bagages. Pour l'arrivée, gardez le numéro de votre vol. Pour le départ, choisissez votre heure de prise en charge à l'hôtel." },
      { title: "Relais VTC est un service indépendant", text: "Nous ne sommes pas Booking.com et ne gérons ni ses réservations ni ses paiements. Si vous choisissez Relais VTC, vous concluez une réservation distincte selon les disponibilités et les conditions du trajet indiqué. Aucun identifiant de compte Booking.com ni numéro de carte n'est nécessaire pour obtenir le prix d'un VTC." },
    ],
    faq: [
      { question: "Mon hôtel propose-t-il forcément un transfert aéroport ?", answer: "Non. L'offre dépend de l'établissement et des conditions de votre réservation. Certains hôtels proposent une navette ; demandez à la réception les horaires et le prix éventuel avant de choisir une voiture privée." },
      { question: "Puis-je utiliser Relais VTC après avoir réservé mon hôtel sur Booking.com ?", answer: "Oui, vous pouvez demander un trajet séparé en saisissant l'adresse exacte de votre hôtel. Le transport n'est pas ajouté à votre dossier Booking.com ; vous devez vérifier la confirmation de la course sur Relais VTC." },
      { question: "Relais VTC peut-il modifier une course déjà réservée sur Booking.com ?", answer: "Non. Pour modifier ce transport, suivez les coordonnées et instructions indiquées par le prestataire de la réservation initiale." },
    ],
    sources: [DGCCRF, { label: "Booking.com, service de transferts aéroport", url: "https://www.booking.com/taxi/index.fr.html" }],
  },
];
/** D'abord choisir son transport, puis préparer sa course. */
export const GUIDES: readonly Guide[] = [...CHOICE_GUIDES, ...TRAVEL_GUIDES];
export const guideBySlug = (slug: string): Guide | null => GUIDES.find((g) => g.slug === slug) ?? null;
/** Trois lectures utiles avant de partir, selon l'arrivée. */
export const guidesFor = (kind: "avion" | "train" | "ville"): Guide[] =>
  (kind === "ville" ? ["reserver-un-vtc", "prix-vtc-frais", "taxi-ou-vtc"] : ["retrouver-son-chauffeur-aeroport", "retard-vol-train", kind === "avion" ? "transfert-aeroport-booking" : "prix-vtc-frais"]).map((s) => guideBySlug(s)!);

/** Pour qui hésite encore entre taxi, Uber et chauffeur privé. */
export const choiceGuides = (n = CHOICE_GUIDES.length): Guide[] => ["chauffeur-prive", "taxi-ou-vtc", "alternative-uber", "prix-taxi", "taxi-aeroport", "taxi-pres-de-moi"].slice(0, n).map((s) => guideBySlug(s)!);
