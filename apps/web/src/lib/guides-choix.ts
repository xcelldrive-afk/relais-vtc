/**
 * Guides pour ceux qui cherchent un taxi, un Uber ou un chauffeur privé : on répond à leur question, puis on dit ce que Relais VTC fait et ne fait pas.
 * Relais VTC ne réserve pas de taxis et n'a aucun lien avec Uber : c'est écrit sur chaque page concernée. Demande mesurée le 28/12/2026 (docs/release/mots-cles.md).
 * Les seuls montants sont ceux de Service Public. À relire chaque année en février, quand les tarifs des taxis changent.
 */
import type { Source } from "./city-guides";
import type { Guide } from "./guides";

const day = "2026-12-28";
const TAXI: Source = { label: "Service Public, tarifs et obligations des taxis (vérifié le 13 août 2026)", url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F34349" };
const RULES: Source = { label: "DGCCRF, voyager en taxi, en VTC ou en moto-pro", url: "https://www.economie.gouv.fr/dgccrf/consommation/conso-par-secteur/voyage/Voyager-en-taxi-en-Voiture-de-transport-avec-chauffeur-ou-en-Moto-pro" };
const STATE: Source = { label: "Ministère des Transports, réglementation des taxis et des VTC", url: "https://www.ecologie.gouv.fr/politiques-publiques/taxi-vtc-reglementation-transports-publics-particuliers-personnes" };
const UBER_SURGE: Source = { label: "Uber, fonctionnement de la tarification dynamique", url: "https://www.uber.com/fr/fr/drive/partner-app/how-surge-works/" };
const UBER_PRICE: Source = { label: "Uber, prix affiché à l'avance", url: "https://www.uber.com/fr/fr/ride/how-it-works/upfront-pricing/" };
const UBER_RESERVE: Source = { label: "Uber, réservation à l'avance", url: "https://www.uber.com/ma/fr/ride/how-it-works/reserve" };

export const CHOICE_GUIDES: readonly Guide[] = [
  {
    slug: "chauffeur-prive", title: "Comment réserver un chauffeur privé ?", seoTitle: "Chauffeur privé : réservation, prix et déroulement", label: "Chauffeur privé", published: day, checked: day,
    description: "Chauffeur privé pour un aéroport, une gare, une soirée ou un long trajet : ce que le mot recouvre, comment réserver, comment le prix est fixé.",
    answer: "Pour un trajet, un chauffeur privé est un VTC : un professionnel qui vient vous chercher avec sa voiture, sur réservation. Vous donnez le départ, l'arrivée et l'heure, et vous connaissez le prix avant de monter.",
    parts: [
      { title: "Un métier, plusieurs noms", items: ["Chauffeur privé, chauffeur particulier, VTC : pour un trajet réservé, c'est le même service.", "Voiture avec chauffeur : vous ne louez pas la voiture, vous réservez un trajet conduit par un professionnel.", "Chauffeur de maître : le terme désigne plutôt un conducteur au service d'une personne ou d'une entreprise, dans la durée."] },
      { title: "Pour quels trajets", items: ["Un vol tôt le matin ou un train tard le soir.", "Un dîner, un mariage ou un concert, quand personne ne veut conduire au retour.", "Un rendez-vous professionnel, un client à accueillir.", "Un lieu loin d'une gare, avec des bagages ou des enfants."] },
      { title: "À la course ou à l'heure", text: "Relais VTC réserve des trajets, d'une adresse à une autre. Pour une soirée, réservez l'aller, puis le retour. Garder un chauffeur plusieurs heures s'appelle une mise à disposition : certains la proposent, demandez-le à celui que vous choisissez avant de réserver." },
    ],
    faq: [
      { question: "Combien coûte un chauffeur privé ?", answer: "Il fixe lui-même son prix, selon la distance, l'heure et le véhicule. Il n'existe pas de barème national. Comparez le prix du trajet complet, pour toute la voiture, et non un tarif au kilomètre." },
      { question: "Un chauffeur privé est-il un taxi ?", answer: "Non. Il ne peut ni attendre à une station, ni prendre un passager dans la rue. En échange, vous choisissez la personne et vous savez ce que vous paierez." },
      { question: "Peut-on garder le même chauffeur d'une fois à l'autre ?", answer: "Oui, s'il est disponible. Chaque chauffeur de Relais VTC a sa propre page de réservation, et un compte permet de retrouver le vôtre." },
    ],
    sources: [RULES],
  },
  {
    slug: "prix-taxi", title: "Combien coûte une course de taxi ?", seoTitle: "Prix d'un taxi en 2026 : tarifs et forfaits aéroport", label: "Prix d'un taxi", published: day, checked: day, tariffs: true,
    description: "Prix d'un taxi en 2026 : minimum, prise en charge, kilomètre, suppléments et forfaits des aéroports de Paris, Nice et Toulouse, d'après Service Public.",
    answer: "Au moins 8 €, quelle que soit la ville. Le compteur additionne la prise en charge, les kilomètres et l'attente, dans des limites fixées par l'État. Entre Paris et ses aéroports, le prix est un forfait.",
    parts: [
      { title: "Les limites nationales", items: ["Prise en charge : 4,48 € au plus.", "Kilomètre : 1,30 € au plus, avant majorations.", "Heure d'attente : 42,15 € au plus.", "Chaque préfecture fixe ensuite les tarifs de son département, dont les majorations de nuit et de dimanche."] },
      { title: "Forfaits des aéroports", text: "Pour une course directe entre l'aéroport et la destination indiquée. Aucun frais ni majoration ne peut s'ajouter à un forfait, indique Service Public.", table: { head: ["Trajet en taxi", "Forfait 2026"], rows: [["Paris-Charles-de-Gaulle, Paris rive droite", "56 €"], ["Paris-Charles-de-Gaulle, Paris rive gauche", "65 €"], ["Paris-Orly, Paris rive droite", "45 €"], ["Paris-Orly, Paris rive gauche", "36 €"], ["Nice-Côte d'Azur, centre de Nice", "32 €"], ["Nice-Côte d'Azur, Cannes", "85 €"], ["Nice-Côte d'Azur, Monaco", "95 €"], ["Toulouse-Blagnac, Toulouse selon la zone", "15 à 47 €"]] } },
      { title: "Les suppléments possibles", items: ["Taxi parisien, course au compteur : 4 € pour une réservation immédiate, 7 € pour une réservation à l'avance.", "À partir du cinquième passager : 5,50 € par personne à Paris, 4 € ailleurs.", "Bagage encombrant : 2 € hors de Paris, rien pour un taxi parisien."] },
    ],
    faq: [
      { question: "Comment estimer le prix d'un taxi avant de partir ?", answer: "Ajoutez la prise en charge et la distance multipliée par le tarif affiché dans votre département, puis prévoyez une marge pour les ralentissements. Le montant exact n'est connu qu'à l'arrivée, sauf forfait." },
      { question: "Peut-on payer un taxi par carte ?", answer: "Oui, quel que soit le montant : un terminal de paiement en état de marche est obligatoire à bord. Une note est remise d'office à partir de 25 €, et sur demande en dessous." },
      { question: "Et le prix d'un VTC ?", answer: "Il n'a ni compteur ni barème : le chauffeur l'annonce avant la réservation. Relais VTC réserve des VTC, pas des taxis. Comparez les deux montants pour le même trajet, à la même heure." },
    ],
    sources: [TAXI],
  },
  {
    slug: "taxi-pres-de-moi", title: "Comment trouver un taxi près de chez soi ?", seoTitle: "Taxi près de moi : en trouver un ou réserver à l'avance", label: "Trouver un taxi", published: day, checked: day,
    description: "Taxi autour de vous : station, rue, téléphone ou application. Ce qui marche tout de suite, ce qu'il vaut mieux réserver, et quand un VTC convient aussi.",
    answer: "Pour partir maintenant : la station la plus proche, un taxi au lumineux vert dans la rue, ou la compagnie locale par téléphone ou application. Pour demain, réservez un taxi ou un VTC. Relais VTC réserve des VTC, pas des taxis.",
    parts: [
      { title: "Tout de suite", items: ["Cherchez « station de taxis » sur le plan de votre téléphone : il y en a presque toujours devant les grandes gares et les aéroports.", "Dans la rue, le lumineux vert signale un taxi libre, le rouge un taxi occupé ou réservé.", "Appelez la mairie ou un hôtel dans une petite commune : ils connaissent les taxis du secteur."] },
      { title: "Le service public le.taxi", text: "Beaucoup de pages le conseillent encore. Ce registre national des taxis disponibles est suspendu depuis le 12 juin 2026, indique Service Public. Passez par l'application ou le numéro d'une compagnie." },
      { title: "Pour une heure précise", text: "Un départ à l'aube, un dimanche ou à la campagne ne s'improvise pas : les voitures libres y sont rares. Réservez la veille au plus tard. Un taxi peut l'accepter ; un VTC ne travaille que de cette façon." },
    ],
    faq: [
      { question: "Comment réserver un taxi à l'avance ?", answer: "Auprès d'une compagnie ou d'un artisan de votre commune, avec l'adresse, l'heure et le nombre de passagers. Demandez le supplément de réservation : il varie selon les villes." },
      { question: "Où trouver un taxi la nuit ?", answer: "Devant une gare, un aéroport ou un grand hôtel, ou auprès d'une compagnie ouverte la nuit. Le tarif de nuit s'applique au compteur." },
      { question: "Un VTC peut-il venir tout de suite ?", answer: "Pas sur Relais VTC : la réservation se fait au moins une heure avant le départ. Pour une envie soudaine, le taxi reste la bonne réponse." },
    ],
    sources: [TAXI, STATE],
  },
  {
    slug: "taxi-aeroport", title: "Taxi, VTC ou navette : que prendre pour l'aéroport ?", seoTitle: "Taxi aéroport, VTC ou navette : comment choisir", label: "Taxi ou VTC à l'aéroport", published: day, checked: day,
    description: "Taxi aéroport ou VTC réservé : comparez les prix et les solutions pour votre transfert aéroport–hôtel, selon le vol, les bagages et le nombre de voyageurs.",
    answer: "Seul et léger, la navette ou le train. À plusieurs, tôt le matin ou chargé, une voiture : le taxi si vous partez sans prévenir, le VTC si vous voulez une heure et un prix fixés d'avance.",
    parts: [
      { title: "En un coup d'œil", table: { head: ["Votre situation", "Le plus simple"], rows: [["Vous atterrissez sans rien avoir réservé", "La station de taxis"], ["Votre vol part avant les premiers transports", "Un VTC ou un taxi réservé la veille"], ["Vous êtes trois ou plus", "Une voiture, à diviser entre vous"], ["Vous voyagez seul avec un sac", "La navette ou le train"], ["Vous êtes cinq à huit", "Un van avec chauffeur"]] } },
      { title: "Calculer son heure de départ", items: ["Partez de l'heure limite d'enregistrement, pas de l'heure du vol.", "Ajoutez la route aux heures de pointe, puis vingt minutes de marge.", "Au retour, donnez l'heure d'atterrissage et le numéro du vol."] },
      { title: "Un transfert aéroport–hôtel sur réservation", text: "Relais VTC réserve des VTC, pas des taxis. Comparez une voiture réservée en donnant l'adresse de l'hôtel, le terminal, le numéro du vol et les besoins en bagages. À l'arrivée, suivez le point de rendez-vous confirmé." },
      { title: "Éviter les faux chauffeurs", text: "Dans les halls d'arrivée, refusez toute personne qui vous propose une voiture. Un taxi attend à sa station, un VTC attend quelqu'un qu'il connaît déjà : dans les deux cas, personne ne vous aborde." },
    ],
    faq: [
      { question: "Le taxi est-il au forfait depuis l'aéroport ?", answer: "Oui entre Paris et ses deux grands aéroports, à Nice et à Toulouse pour certaines destinations. Ailleurs, le compteur tourne. Les montants sont dans notre guide sur le prix d'un taxi." },
      { question: "Combien de temps à l'avance réserver un transfert ?", answer: "La veille suffit souvent. Prévoyez plus tôt pour un départ de nuit, un groupe, un siège enfant ou une période de vacances." },
      { question: "Que faire si l'avion atterrit en avance ?", answer: "Prévenez votre chauffeur dès que vous rallumez votre téléphone. Il est peut-être encore en route : convenez avec lui d'un point où patienter." },
    ],
    sources: [TAXI, RULES],
  },
  {
    slug: "taxi-gare", title: "Taxi gare ou VTC : comment organiser votre arrivée en train ?", seoTitle: "Taxi gare : transfert en train, taxi ou VTC", label: "Taxi ou VTC à la gare", published: day, checked: day,
    description: "Taxi gare, transfert SNCF ou VTC réservé : comparez les solutions à l'arrivée, les points de rendez-vous, les bagages et le prix avant votre départ.",
    answer: "À la descente du train, la station de taxis est une option pour partir sans réservation. Pour un trajet planifié, comparez un VTC à l'avance. Relais VTC réserve des VTC, pas des taxis.",
    parts: [
      { title: "Taxi ou voiture réservée à la gare", table: { head: ["Votre besoin", "Le transport à envisager"], rows: [["Départ immédiat sans réservation", "Station de taxis de la gare, selon présence"], ["Arrivée tardive ou trajet professionnel", "Taxi ou VTC réservé avant le train"], ["Plusieurs passagers avec valises", "Véhicule adapté au groupe"], ["Hôtel proche et bagages légers", "Marche ou transports en commun"]] } },
      { title: "À Nantes, bien choisir la sortie", text: "SNCF Gares & Connexions indique les taxis côté Sud, au niveau inférieur de la gare routière. Pour votre VTC, convenez d'un rendez-vous distinct, en précisant l'accès Nord ou Sud. Si votre destination est l'aéroport Nantes Atlantique, saisissez son nom exact." },
      { title: "Préparer un transfert gare–hôtel ou gare–aéroport", items: ["Indiquez le numéro du train et l'heure prévue de son arrivée.", "Vérifiez la gare complète : Paris Gare de Lyon n'est pas Lyon Part-Dieu, et Tours-centre n'est pas Saint-Pierre-des-Corps.", "Renseignez l'adresse exacte, la date, les passagers, les bagages et les besoins en siège enfant.", "Comparez le prix du trajet puis vérifiez la confirmation avant le départ."] },
    ],
    faq: [
      { question: "Faut-il réserver un taxi gare à l'avance ?", answer: "Un taxi peut être pris en station sans réservation si un véhicule est présent. Avant un train tardif, une correspondance courte ou un départ en groupe, il est prudent de prévoir une voiture." },
      { question: "Où retrouver son chauffeur VTC à la gare ?", answer: "Au lieu de rendez-vous convenu avec le chauffeur, pas automatiquement dans la file des taxis. Précisez le hall, le numéro de sortie ou le point de dépose autorisé." },
      { question: "Comment rejoindre mon hôtel ou l'aéroport depuis la gare ?", answer: "Vérifiez les transports locaux, comparez le trajet en voiture avec les adresses exactes, puis réservez si une offre convient. Le VTC ne constitue pas un service SNCF." },
      { question: "Combien coûte un taxi ou un VTC à la gare ?", answer: "Un taxi applique les tarifs réglementaires de sa zone. Le VTC fixe librement son prix. Comparez les conditions et le tarif pour l'intégralité du trajet avant de confirmer." },
    ],
    sources: [TAXI, RULES, { label: "SNCF Gares & Connexions, accès aux gares", url: "https://www.garesetconnexions.sncf/fr/vos-gares-services/acceder-gare" }, { label: "SNCF Gares & Connexions, taxis à Nantes", url: "https://www.garesetconnexions.sncf/fr/gares-services/nantes/intermodalites/taxis" }],
  },
  {
    slug: "prix-uber", title: "Combien coûte un Uber ?", seoTitle: "Prix d'un Uber : comment il est calculé, pourquoi il varie", label: "Prix d'un Uber", published: day, checked: day,
    description: "Prix d'un Uber en France : ce qui entre dans le calcul, pourquoi il monte certains soirs, et comment comparer avec un taxi ou un VTC réservé à l'avance.",
    answer: "Il n'y a pas de tarif fixe. L'application calcule un prix selon le trajet, sa durée et la demande du moment, puis l'affiche avant la commande. Le même trajet peut donc coûter plus ou moins cher d'une heure à l'autre.",
    parts: [
      { title: "Ce qui entre dans le calcul", items: ["La distance et la durée estimées.", "La demande au moment où vous réservez.", "Les courses passées et la circulation habituelle sur des trajets semblables.", "La catégorie de voiture choisie, de la berline au van."] },
      { title: "Pourquoi le prix monte", text: "Uber appelle cela la tarification dynamique. Quand les demandes dépassent le nombre de chauffeurs, aux heures de pointe, par mauvais temps ou à la sortie d'un événement, le prix augmente. Attendre quelques minutes suffit parfois à le voir baisser." },
      { title: "Comparer sans se tromper", items: ["Relevez les prix pour la même heure et le même trajet, le même jour.", "Regardez le prix final, tous frais compris.", "Pour un départ dans plusieurs jours, comparez avec un prix ferme, pas avec celui affiché maintenant."] },
    ],
    faq: [
      { question: "Uber est-il plus économique qu'un taxi ?", answer: "Cela dépend de l'heure. Quand la demande est faible, souvent oui. Quand elle est forte, le taxi, dont les tarifs sont plafonnés, peut revenir moins cher." },
      { question: "Le prix d'un VTC indépendant varie-t-il aussi ?", answer: "Sur Relais VTC, le prix vient de la grille du chauffeur : il ne suit pas la demande de l'instant. Une fois la course confirmée, il reste le même jusqu'au jour du départ." },
      { question: "Relais VTC travaille-t-il avec Uber ?", answer: "Non. Relais VTC est un site indépendant, sans lien avec Uber, dont le nom est une marque déposée. Cette page explique, à partir des informations publiées par Uber." },
    ],
    sources: [UBER_PRICE, UBER_SURGE],
  },
  {
    slug: "alternative-uber", title: "Quelle alternative à Uber en France ?", seoTitle: "Alternative à Uber en France : applis, taxis, chauffeurs", label: "Alternative à Uber", published: day, checked: day,
    description: "Les alternatives à Uber en France : autres applications de VTC, taxis, chauffeur indépendant réservé à l'avance. Laquelle choisir selon le trajet.",
    answer: "Trois familles : une autre application de VTC, comme Bolt ou Heetch, un taxi, ou un chauffeur indépendant réservé à l'avance. Les deux premières conviennent pour partir maintenant, la troisième pour un trajet prévu.",
    parts: [
      { title: "Selon votre besoin", table: { head: ["Vous cherchez", "Regardez plutôt"], rows: [["Une voiture dans dix minutes, en grande ville", "Une application de VTC ou un taxi"], ["Une voiture dans une petite ville", "Un taxi local ou un VTC indépendant"], ["Un départ demain à 5 heures", "Un chauffeur réservé à l'avance"], ["Un chauffeur que vous pourrez rappeler", "Un VTC indépendant"]] } },
      { title: "Les applications", text: "Elles attribuent la voiture libre la plus proche. Elles couvrent surtout les grandes agglomérations, et la même recherche peut donner des prix différents d'une application à l'autre : en ouvrir deux prend une minute." },
      { title: "Le chauffeur indépendant", text: "Vous réservez une personne, pas seulement une voiture. C'est ce que propose Relais VTC : des chauffeurs dont la fiche est vérifiée, le prix du trajet affiché, une réservation au moins une heure avant. Le site ouvre région par région et indique quand personne n'y est encore réservable." },
    ],
    faq: [
      { question: "Peut-on réserver un Uber à l'avance ?", answer: "Oui, Uber le propose dans certaines villes, jusqu'à 90 jours avant. Uber précise qu'un chauffeur doit encore accepter la demande, et que les frais d'annulation sont plus élevés que pour une course immédiate." },
      { question: "Faut-il une application pour réserver un VTC ?", answer: "Pas forcément. Relais VTC s'utilise dans le navigateur du téléphone ou de l'ordinateur, sans rien installer ni créer de compte." },
      { question: "Relais VTC appartient-il à Uber ou à Bolt ?", answer: "Non, à aucun des deux. Le site est édité à Nantes par une société française. Uber, Bolt et Heetch sont des marques de leurs propriétaires, citées ici pour comparer." },
    ],
    sources: [UBER_RESERVE, RULES],
  },
  {
    slug: "definition-vtc", title: "C'est quoi un VTC ?", seoTitle: "VTC : définition, règles et différence avec un taxi", label: "Définition d'un VTC", published: day, checked: day,
    description: "VTC veut dire voiture de transport avec chauffeur. Définition simple, règles à connaître, comment en reconnaître un et ce qui le distingue d'un taxi.",
    answer: "VTC signifie « voiture de transport avec chauffeur ». C'est une voiture conduite par un professionnel, que l'on réserve avant de monter. On dit aussi chauffeur privé.",
    parts: [
      { title: "Ce que la loi impose", items: ["Une réservation préalable, toujours, même faite quelques minutes avant.", "Une carte professionnelle pour le conducteur, obtenue après un examen ou par équivalence.", "Un véhicule signalé par une vignette, sans lumineux sur le toit."] },
      { title: "Ce qu'un VTC ne peut pas faire", text: "Chercher des clients en roulant ou stationner dans l'attente d'une course sans réservation : ce droit, la maraude, est réservé aux taxis. Après sa course, un VTC qui n'en a pas d'autre doit repartir à sa base ou se garer hors de la chaussée." },
      { title: "VTC et applications", text: "Les conducteurs que l'on commande sur une application comme Uber ou Bolt sont en général des VTC. Beaucoup travaillent aussi pour leur propre clientèle : c'est à eux que s'adresse Relais VTC." },
    ],
    faq: [
      { question: "Que veut dire VTC ?", answer: "Voiture de transport avec chauffeur. On lit encore parfois « tourisme » à la place de « transport » : c'est l'ancienne appellation." },
      { question: "Comment savoir si un VTC est en règle ?", answer: "Regardez la vignette rouge à l'avant et à l'arrière, et la carte professionnelle, qui doit être visible. La plaque et le prénom doivent correspondre à votre réservation." },
    ],
    sources: [STATE, RULES],
  },
];
