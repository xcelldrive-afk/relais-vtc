/**
 * Trajets du reste de la France : gares et aéroports loin de la ville qu'ils portent, îles et stations sans gare, changements d'aéroport.
 * Même règle que trips.ts : une vraie difficulté, une source officielle relue le 28/12/2026, aucun prix ni délai écrit à la main.
 * Volumes mensuels relevés ce jour-là (OpenSEO, France) : taxi orly paris 1 900, taxi aéroport marseille et taxi cdg paris 1 300, taxi aéroport nice 1 000, taxi avignon tgv 720.
 */
import type { Trip } from "./trips";

const checked = "2026-12-28";
const PARIS_AVION = { label: "Office du tourisme de Paris, venir en avion", url: "https://parisjetaime.com/article/venir-a-paris-en-avion-guide-aeroports-acces-transferts-a1961" };
const gare = (label: string, slug: string) => ({ label: `SNCF Connect, gare ${label}`, url: `https://www.sncf-connect.com/gares/${slug}` });
const SKI = { label: "Eurostar, gares des stations de ski", url: "https://www.eurostar.com/fr-fr/voyage/en-route/en-gare/gares-ski" };

export const FRANCE_TRIPS: readonly Trip[] = [
  // Paris et Île-de-France
  {
    slug: "aeroport-charles-de-gaulle-paris", from: "aeroport-paris-charles-de-gaulle", to: "paris-centre", city: "paris", checked,
    name: "Aéroport CDG, Paris", title: "De l'aéroport Charles-de-Gaulle à Paris",
    lead: "Trois terminaux, et des halls très éloignés dans le terminal 2. Le bon point de rendez-vous compte autant que l'heure.",
    facts: [
      { term: "Prise en charge", text: "Donnez le terminal et sa lettre : 1, 2A, 2B, 2C, 2D, 2E, 2F, 2G ou 3. Ils figurent sur le billet, et peuvent changer le jour du vol." },
      { term: "L'autre solution", text: "Le RER B part des gares CDG 1 et CDG 2 TGV et traverse Paris. Il convient bien avec peu de bagages et une adresse proche d'une station." },
      { term: "Arrivée", text: "L'exemple de cette page s'arrête au centre de Paris. Une adresse à l'ouest ou au sud de la ville change nettement la durée aux heures chargées." },
    ],
    faq: [
      { question: "Mon terminal a changé, que faire ?", answer: "Prévenez votre chauffeur par téléphone dès l'atterrissage : son numéro est sur votre page de suivi. D'un terminal à l'autre, il doit reprendre la voiture." },
      { question: "Combien de temps après l'atterrissage retrouver son chauffeur ?", answer: "Cela dépend du contrôle des passeports et des bagages. À l'aéroport, les 60 premières minutes d'attente sont gratuites sur Relais VTC." },
    ],
    sources: [PARIS_AVION],
  },
  {
    slug: "aeroport-orly-paris", from: "aeroport-paris-orly", to: "paris-centre", city: "paris", checked,
    name: "Aéroport d'Orly, Paris", title: "De l'aéroport d'Orly à Paris",
    lead: "Orly est au sud de Paris, avec quatre terminaux qui se suivent. Donnez le numéro du vôtre, pas seulement « Orly ».",
    facts: [
      { term: "Prise en charge", text: "Orly 1, 2, 3 ou 4 : chacun a sa sortie. Les anciens noms, Orly Sud et Orly Ouest, ne sont plus affichés dans l'aéroport." },
      { term: "L'autre solution", text: "La ligne 14 du métro relie l'aéroport au centre de Paris. Un VTC garde l'avantage avec des valises, à plusieurs, ou loin d'une station." },
      { term: "Vers la banlieue", text: "Pour Massy, Versailles ou Saclay, inutile d'entrer dans Paris : indiquez directement l'adresse finale pour obtenir le bon trajet." },
    ],
    faq: [
      { question: "Où se trouve Orly par rapport à Paris ?", answer: "Au sud, sur les communes d'Orly et de Paray-Vieille-Poste. L'aéroport Charles-de-Gaulle est à l'opposé, au nord-est : vérifiez le code, ORY ou CDG." },
      { question: "Peut-on partir d'Orly très tôt le matin ?", answer: "Oui, un VTC se réserve pour toute heure. Certains chauffeurs majorent la nuit : le montant est déjà compris dans le prix affiché avant votre demande." },
    ],
    sources: [{ label: "Office du tourisme de Paris, les aéroports", url: "https://parisjetaime.com/paris-pratique/se-rendre-a-paris/venir-a-paris-en-avion-i239" }],
  },
  {
    slug: "aeroport-beauvais-paris", from: "aeroport-de-paris-beauvais", to: "paris-centre", city: "beauvais", checked,
    name: "Aéroport de Beauvais, Paris", title: "De l'aéroport de Beauvais à Paris",
    lead: "L'aéroport s'appelle Paris-Beauvais, mais il est dans l'Oise, à Tillé. Comptez un vrai trajet de route, pas une course de ville.",
    facts: [
      { term: "L'autre solution", text: "Un autocar officiel, la ligne A01, rejoint la Porte Maillot. L'office du tourisme de Paris annonce environ une heure et demie de route." },
      { term: "Prise en charge", text: "Les deux terminaux sont côte à côte, reliés à pied. Précisez quand même le vôtre, écrit sur la carte d'embarquement." },
      { term: "Au retour", text: "Beaucoup de vols partent tôt. Calculez l'heure de départ à partir de la fermeture de l'enregistrement, puis ajoutez la durée de cette page." },
    ],
    faq: [
      { question: "Un VTC vaut-il la peine depuis Beauvais ?", answer: "Surtout à trois ou quatre : le prix est pour toute la voiture. Seul et sans bagage, l'autocar coûte moins cher s'il vous dépose près de votre adresse." },
      { question: "Faut-il passer par Paris pour rejoindre Disneyland ou La Défense ?", answer: "Non. Donnez l'adresse finale dans votre demande : le chauffeur choisit la route la plus adaptée, sans vous faire traverser la capitale." },
    ],
    sources: [{ label: "Office du tourisme de Paris, aéroport de Beauvais", url: "https://parisjetaime.com/article/depuis-l-aeroport-paris-beauvais-a540" }, { label: "Aéroport Paris-Beauvais, venir en bus ou en train", url: "https://aeroportparisbeauvais.com/en/access-parking/reach-the-airport-by-shuttle-bus-or-train" }],
  },
  {
    slug: "aeroport-charles-de-gaulle-disneyland-paris", from: "aeroport-paris-charles-de-gaulle", to: "gare-de-marne-la-vallee-chessy", city: "paris", checked,
    name: "Aéroport CDG, Disneyland Paris", title: "De l'aéroport Charles-de-Gaulle à Disneyland Paris",
    lead: "Les parcs sont à l'est de Paris : depuis Roissy, on les rejoint sans entrer dans la capitale. L'arrivée change selon votre hôtel.",
    facts: [
      { term: "Arrivée", text: "L'exemple s'arrête à la gare de Marne-la-Vallée Chessy, à l'entrée des parcs. Pour un hôtel, donnez son nom complet : plusieurs se ressemblent." },
      { term: "L'autre solution", text: "Des TGV relient la gare de l'aéroport, au terminal 2, à celle de Chessy en une dizaine de minutes. Ils sont peu nombreux : regardez l'heure avant de choisir." },
      { term: "Avec des enfants", text: "Indiquez l'âge de chaque enfant pour obtenir le bon siège. Une poussette pliée compte comme un bagage : signalez-la." },
    ],
    faq: [
      { question: "Le train est-il plus rapide qu'un VTC vers Disneyland ?", answer: "Oui, une fois à bord. Ajoutez l'attente du prochain train, la marche jusqu'à la gare de l'aéroport, puis la navette vers votre hôtel : l'écart se réduit avec des enfants." },
      { question: "Peut-on réserver le retour vers Roissy en même temps ?", answer: "Réservez une deuxième course avec l'heure de départ de l'hôtel. Depuis la page de suivi de l'aller, le retour reprend vos adresses en sens inverse." },
    ],
    sources: [{ label: "Choose Paris Region, accès à Roissy et à Disneyland Paris (PDF)", url: "https://pro.visitparisregion.com/download/pdf/256447" }],
  },
  {
    slug: "aeroport-charles-de-gaulle-aeroport-orly", from: "aeroport-paris-charles-de-gaulle", to: "aeroport-paris-orly", city: "paris", checked,
    name: "Aéroport CDG, aéroport d'Orly", title: "De l'aéroport Charles-de-Gaulle à Orly",
    lead: "Un aéroport est au nord-est de Paris, l'autre au sud. Entre deux vols, c'est la circulation du périphérique ou de l'A86 qui décide.",
    facts: [
      { term: "Avant de réserver", text: "Deux billets séparés ? Vous récupérez vos valises à Roissy et les enregistrez de nouveau à Orly. Comptez ces deux étapes en plus de la route." },
      { term: "L'autre solution", text: "En transports, l'office du tourisme conseille le RER B puis la ligne 14 du métro, avec un changement à Châtelet-Les Halles." },
      { term: "À donner au chauffeur", text: "Les deux numéros de vol et les deux terminaux. Il saura où vous attendre, et devant quelle porte vous déposer." },
    ],
    faq: [
      { question: "Quelle marge prévoir entre les deux vols ?", answer: "Partez de l'heure limite d'enregistrement à Orly, retirez la durée de route, puis une marge large en semaine le matin et le soir. En cas de doute, demandez à votre compagnie." },
      { question: "Que se passe-t-il si le premier vol est en retard ?", answer: "Annoncez la nouvelle heure sur votre page de suivi : le chauffeur est prévenu et l'attente repart de là. Il ne peut pas retenir le second avion : prévenez aussi la compagnie." },
    ],
    sources: [PARIS_AVION],
  },
  // Alpes
  {
    slug: "aeroport-lyon-saint-exupery-part-dieu", from: "aeroport-lyon-saint-exupery", to: "gare-lyon-part-dieu", city: "lyon", checked,
    name: "Aéroport de Lyon, Part-Dieu", title: "De l'aéroport de Lyon à la gare Part-Dieu",
    lead: "Lyon-Saint-Exupéry a sa propre gare TGV. Vérifiez votre billet : votre train part peut-être de l'aéroport, sans aller en ville.",
    facts: [
      { term: "L'autre solution", text: "Le tram express Rhônexpress rejoint la Part-Dieu en moins de 30 minutes, sans bouchons. Il coûte moins cher que la voiture pour une personne seule." },
      { term: "Quand choisir la voiture", text: "À plusieurs, avec des skis ou des valises, ou pour une adresse loin de la Part-Dieu : Confluence, Vaise, Écully, ou l'est lyonnais." },
      { term: "Dépose à la gare", text: "La Part-Dieu a deux côtés, Béraudier et Villette. Donnez le vôtre : faire le tour en voiture prend du temps." },
    ],
    faq: [
      { question: "Où est l'aéroport de Lyon ?", answer: "À Colombier-Saugnieu, à l'est de Lyon. La gare Lyon Saint-Exupéry TGV est reliée aux terminaux à pied, par une passerelle." },
      { question: "Peut-on aller directement dans une station de ski depuis l'aéroport ?", answer: "Oui, en indiquant l'adresse de la station dans la demande. Le prix et la durée changent complètement : regardez-les avant d'envoyer, et prévoyez large le samedi en hiver." },
    ],
    sources: [{ label: "Aéroport de Lyon, gare TGV et Rhônexpress", url: "https://www.lyonaeroports.com/acces-transports/gare-tgv-lyon-saint-exupery" }, { label: "Ville de Lyon, l'aéroport", url: "https://www.lyon.fr/node/29652" }],
  },
  {
    slug: "gare-de-moutiers-courchevel", from: "gare-de-moutiers", to: "courchevel-1850", city: "moutiers", checked,
    name: "Gare de Moûtiers, Courchevel", title: "De la gare de Moûtiers à Courchevel",
    lead: "Courchevel, ce sont plusieurs villages étagés le long de la même route. Le nom de l'hôtel ne suffit pas toujours : donnez aussi le niveau.",
    facts: [
      { term: "Arrivée", text: "L'exemple va jusqu'à Courchevel 1850, tout en haut. Le Praz, Village et Moriond sont avant, sur la montée : la course est alors plus courte." },
      { term: "L'autre solution", text: "Des cars réguliers partent de la gare routière, à côté des trains. Ils suivent un horaire fixe et s'arrêtent dans plusieurs villages." },
      { term: "Matériel", text: "Déclarez les skis et les housses dans vos bagages. Une berline ne prend pas quatre personnes avec quatre paires de skis." },
    ],
    faq: [
      { question: "Quelle est la gare de Courchevel ?", answer: "Moûtiers - Salins - Brides-les-Bains. Elle sert aussi Méribel, Les Menuires et Val Thorens : dites bien la station au chauffeur." },
      { question: "Faut-il réserver longtemps à l'avance en hiver ?", answer: "Oui, surtout pour un samedi de vacances scolaires : tout le monde arrive et repart le même jour. Réservez aussi le retour, avec une marge pour la descente." },
    ],
    sources: [SKI, { label: "OUIGO, gare de Moûtiers", url: "https://www.ouigo.com/gares/moutiers-salins-brides-les-bains" }],
  },
  {
    slug: "gare-de-moutiers-val-thorens", from: "gare-de-moutiers", to: "val-thorens", city: "moutiers", checked,
    name: "Gare de Moûtiers, Val Thorens", title: "De la gare de Moûtiers à Val Thorens",
    lead: "Val Thorens est au bout de la vallée des Belleville, au-dessus de 2 000 mètres. C'est la plus longue montée depuis Moûtiers.",
    facts: [
      { term: "La route", text: "Une seule route remonte la vallée par Saint-Martin-de-Belleville et Les Menuires. Après une chute de neige, la circulation y ralentit pour tout le monde." },
      { term: "Arrivée", text: "La station limite les voitures en hiver. Demandez à votre hébergement où un véhicule peut vous déposer, puis transmettez le nom de la résidence." },
      { term: "L'autre solution", text: "La ligne de car Moûtiers, Les Menuires, Val Thorens part de la gare. Elle revient moins cher seul, avec des arrêts en chemin." },
    ],
    faq: [
      { question: "Que se passe-t-il si la route est coupée par la neige ?", answer: "Le chauffeur suit les consignes de la préfecture et vous appelle. Gardez votre téléphone allumé, et évitez de placer un train juste après une descente en pleine chute de neige." },
      { question: "Val Thorens et Courchevel sont-elles sur la même route ?", answer: "Non. Les pistes se touchent, mais les routes montent de deux vallées différentes. Se tromper de station oblige à redescendre presque jusqu'à Moûtiers." },
    ],
    sources: [{ label: "Altibus, lignes au départ de Moûtiers", url: "https://www.altibus.com/en/arriving-by-train/moutiers/" }, SKI],
  },
  {
    slug: "gare-de-bourg-saint-maurice-val-d-isere", from: "gare-de-bourg-saint-maurice", to: "val-d-isere", city: "moutiers", checked,
    name: "Bourg-Saint-Maurice, Val-d'Isère", title: "De la gare de Bourg-Saint-Maurice à Val-d'Isère",
    lead: "Bourg-Saint-Maurice est le terminus du train en Tarentaise. Val-d'Isère et Tignes sont encore plus haut, par la même route au départ.",
    facts: [
      { term: "Prise en charge", text: "La gare est place de la Gare, au pied du funiculaire des Arcs. Le parvis se remplit d'un coup à l'arrivée d'un train : convenez d'un point." },
      { term: "Val-d'Isère ou Tignes", text: "Les routes se séparent au barrage de Tignes. Vérifiez le nom de la station sur votre réservation : les domaines skiables sont reliés, pas les rues." },
      { term: "En été", text: "Le col de l'Iseran, au-dessus de Val-d'Isère, n'ouvre qu'à la belle saison. Le reste de l'année, on repart par la même vallée." },
    ],
    faq: [
      { question: "Quelle gare pour Val-d'Isère et Tignes ?", answer: "Bourg-Saint-Maurice. Descendre à Moûtiers oblige à remonter toute la vallée par la route, avec une circulation dense les samedis d'hiver." },
      { question: "Peut-on aller aux Arcs avec le même chauffeur ?", answer: "Oui, mais regardez d'abord le funiculaire : il part de la gare et monte à Arc 1600. La voiture sert surtout pour Arc 1950 et Arc 2000, ou avec beaucoup de bagages." },
    ],
    sources: [SKI, { label: "Altibus, trains et navettes vers les stations", url: "https://www.altibus.com/en/arriving-by-train/train-neige-et-navettes-altibus/" }],
  },
  // Provence et Côte d'Azur
  {
    slug: "aeroport-de-nice-cannes", from: "aeroport-nice-cote-d-azur", to: "gare-de-cannes", city: "nice", checked,
    name: "Aéroport de Nice, Cannes", title: "De l'aéroport de Nice à Cannes",
    lead: "L'aéroport est déjà du bon côté de Nice : on part vers l'ouest sans traverser la ville. Donnez votre terminal, 1 ou 2.",
    facts: [
      { term: "Prise en charge", text: "Les deux terminaux sont séparés, reliés gratuitement par le tramway. Un chauffeur qui attend au mauvais terminal perd du temps : vérifiez votre billet." },
      { term: "L'autre solution", text: "La gare de Nice Saint-Augustin est proche du terminal 1, avec des trains régionaux vers Cannes. Un bus régional part aussi de l'aéroport." },
      { term: "Pendant un congrès", text: "Festival du film, MIPIM, Cannes Lions : les abords du Palais ferment en partie aux voitures. Demandez à votre hôtel où une dépose reste possible." },
    ],
    faq: [
      { question: "Le trajet passe-t-il par l'autoroute ?", answer: "Le plus souvent par l'A8, qui est payante. Demandez au chauffeur si le péage est compris : posez la question dans votre message et gardez sa réponse." },
      { question: "Peut-on réserver pour Antibes ou Juan-les-Pins ?", answer: "Oui, elles sont sur la route. Indiquez l'adresse exacte comme arrivée : le prix affiché sera celui de ce trajet, plus court que jusqu'à Cannes." },
    ],
    sources: [{ label: "Aéroport de Nice, transports en commun", url: "https://www.nice.aeroport.fr/acces/transports-en-commun" }, { label: "Aéroport de Nice, tramway entre les terminaux", url: "https://www.nice.aeroport.fr/acces/navettes-t1-t2" }],
  },
  {
    slug: "gare-de-saint-raphael-saint-tropez", from: "gare-de-saint-raphael", to: "saint-tropez", city: "frejus", checked,
    name: "Gare de Saint-Raphaël, Saint-Tropez", title: "De la gare de Saint-Raphaël à Saint-Tropez",
    lead: "Saint-Tropez n'a pas de gare. Saint-Raphaël-Valescure est l'une des plus proches, puis la route suit la mer par Sainte-Maxime.",
    facts: [
      { term: "Choisir sa gare", text: "L'office de tourisme cite Saint-Raphaël, Les Arcs-Draguignan, Toulon et Nice. Pour l'arrière-pays, Les Arcs évite le bord de mer." },
      { term: "En été", text: "Une seule route longe le golfe, et elle se remplit dès la fin de matinée. Une arrivée tôt le matin ou tard le soir change vraiment le trajet." },
      { term: "L'autre solution", text: "Un car régional part derrière la gare de Saint-Raphaël et passe par Sainte-Maxime. L'été, des bateaux traversent aussi le golfe." },
    ],
    faq: [
      { question: "La durée affichée est-elle fiable en août ?", answer: "Non, prenez-la comme un minimum : elle est calculée sans circulation. Ne prévoyez pas un train juste après le départ de Saint-Tropez en pleine saison." },
      { question: "Le chauffeur peut-il aller jusqu'aux plages de Pampelonne ?", answer: "Oui. Elles sont sur la commune de Ramatuelle, pas à Saint-Tropez : donnez le nom de la plage ou de l'établissement comme arrivée." },
    ],
    sources: [{ label: "Saint-Tropez Tourisme, gares", url: "https://www.sainttropeztourisme.com/fr/venir-transport/gares-sncf" }, { label: "Saint-Tropez Tourisme, venir sans voiture", url: "https://www.sainttropeztourisme.com/fr/une-destination-eco-responsable/mobilite-durable-saint-tropez/venir-saint-tropez-sans-voiture/" }],
  },
  {
    slug: "aeroport-marseille-provence-gare-saint-charles", from: "aeroport-marseille-provence", to: "gare-marseille-saint-charles", city: "marseille", checked,
    name: "Aéroport de Marseille, Saint-Charles", title: "De l'aéroport de Marseille à la gare Saint-Charles",
    lead: "L'aéroport est à Marignane, au nord-ouest de Marseille. La gare Saint-Charles, elle, domine le centre-ville.",
    facts: [
      { term: "L'autre solution", text: "La navette A1 relie l'aéroport au pôle d'échanges Saint-Charles, du petit matin à la nuit. Seul et sans trop de bagages, elle est difficile à battre." },
      { term: "Quand choisir la voiture", text: "Pour une adresse loin de la gare : Prado, Vélodrome, Pointe-Rouge, L'Estaque. Vous évitez un métro ou un second taxi à l'arrivée." },
      { term: "Prise en charge", text: "Les terminaux 1 et 2 sont voisins, mais pas confondus. Donnez le numéro, puis le nom de la compagnie si vous hésitez." },
    ],
    faq: [
      { question: "Peut-on aller directement au port de croisière ?", answer: "Oui. Donnez le nom du bateau et du terminal : le port s'étend sur plusieurs kilomètres, et l'entrée des croisières n'est pas celle des ferries." },
      { question: "Le tunnel ou la circulation peuvent-ils retarder la course ?", answer: "Aux heures de bureau, l'entrée nord de Marseille est chargée. Pour un train, ajoutez une marge à la durée affichée, qui ne compte pas les bouchons." },
    ],
    sources: [{ label: "Aéroport de Marseille, navette A1, horaires 2026 (PDF)", url: "https://www.marseille.aeroport.fr/fileadmin/user_upload/Bus/FH-2026-A1.pdf" }],
  },
  {
    slug: "aeroport-marseille-provence-aix-en-provence", from: "aeroport-marseille-provence", to: "aix-en-provence-centre", city: "marseille", checked,
    name: "Aéroport de Marseille, Aix", title: "De l'aéroport de Marseille à Aix-en-Provence",
    lead: "Aix est à l'est de l'aéroport : inutile de passer par Marseille. Attention seulement à ne pas confondre le centre et la gare TGV.",
    facts: [
      { term: "Arrivée", text: "L'exemple s'arrête à la gare du centre. La gare d'Aix-en-Provence TGV est ailleurs, sur le plateau de l'Arbois, entre l'aéroport et la ville." },
      { term: "L'autre solution", text: "La navette A2 dessert la gare TGV puis la gare routière d'Aix. SNCF Gares & Connexions indique une trentaine de minutes depuis le centre." },
      { term: "Dans la vieille ville", text: "Beaucoup de rues du centre sont piétonnes. Demandez à votre hôtel l'accès voiture le plus proche, et transmettez-le au chauffeur." },
    ],
    faq: [
      { question: "Je prends un TGV à Aix : quelle gare donner ?", answer: "Celle de votre billet. Si elle indique Aix-en-Provence TGV, n'allez pas en ville : plus de dix kilomètres séparent les deux gares." },
      { question: "Peut-on continuer vers le Luberon ?", answer: "Oui, en indiquant le village comme arrivée. Aucun train ne dessert Lourmarin ou Gordes : pensez à réserver aussi le retour." },
    ],
    sources: [{ label: "SNCF Gares & Connexions, Aix, navette aéroport", url: "https://www.garesetconnexions.sncf/fr/gares-services/aix-provence/intermodalites/navettes-gare-tgv-aeroport" }, { label: "SNCF Gares & Connexions, Aix-en-Provence TGV", url: "https://www.garesetconnexions.sncf/fr/gares-services/aix-provence-tgv/intermodalites" }],
  },
  {
    slug: "gare-d-avignon-tgv-avignon-centre", from: "gare-d-avignon-tgv", to: "avignon-centre", city: "avignon", checked,
    name: "Gare d'Avignon TGV, centre", title: "De la gare d'Avignon TGV au centre d'Avignon",
    lead: "La gare TGV est au sud de la ville, hors des remparts. Un petit trajet, qui dépend surtout de la porte par laquelle vous entrez.",
    facts: [
      { term: "Prise en charge", text: "Place de l'Europe. Le parvis a deux côtés : demandez à votre chauffeur s'il vous attend au nord ou au sud des voies." },
      { term: "L'autre solution", text: "Un TER rejoint la gare d'Avignon Centre en 6 minutes. Elle est face aux remparts : c'est imbattable si votre hôtel est à deux pas." },
      { term: "Entrer dans les remparts", text: "Les rues sont étroites et parfois fermées. Donnez le nom de la porte la plus proche de votre adresse, par exemple Saint-Lazare ou de l'Oulle." },
    ],
    faq: [
      { question: "Comment faire pendant le festival ?", answer: "En juillet, une partie du centre est interdite aux voitures. Fixez une dépose devant une porte des remparts, et prévoyez de finir à pied." },
      { question: "Et pour les villages du Luberon ou les Baux ?", answer: "La gare TGV est mieux placée que celle du centre pour partir vers le sud ou l'est. Indiquez le village comme arrivée pour voir la vraie durée." },
    ],
    sources: [gare("d'Avignon TGV", "avignon/avignon-tgv"), gare("d'Avignon Centre", "avignon/avignon-centre")],
  },
  // Sud-Ouest
  {
    slug: "aeroport-bordeaux-merignac-gare-saint-jean", from: "aeroport-bordeaux-merignac", to: "gare-bordeaux-saint-jean", city: "bordeaux", checked,
    name: "Aéroport de Bordeaux, Saint-Jean", title: "De l'aéroport de Bordeaux à la gare Saint-Jean",
    lead: "L'aéroport est à l'ouest, la gare au sud-est du centre. Entre les deux, la rocade ou les boulevards, selon l'heure.",
    facts: [
      { term: "L'autre solution", text: "Depuis décembre 2025, le tram F relie l'aéroport à la gare Saint-Jean sans changement. L'aéroport annonce 45 minutes d'un bout à l'autre." },
      { term: "Quand choisir la voiture", text: "Pour un train serré, un départ avant le premier tram, ou une arrivée dans le Médoc, à Pessac ou à Arcachon." },
      { term: "Dépose à la gare", text: "La gare a une entrée côté ville et une côté Belcier. La deuxième est souvent plus simple en voiture : demandez la vôtre au chauffeur." },
    ],
    faq: [
      { question: "Quelle route prend le chauffeur ?", answer: "Il choisit selon la circulation : la rocade ou les boulevards. Le prix accepté ne change pas s'il prend une route plus longue pour éviter un bouchon." },
      { question: "Peut-on aller à Saint-Émilion depuis l'aéroport ?", answer: "Oui. Le village est à l'est de Bordeaux, à l'opposé : indiquez le château ou l'hôtel précis, car le vignoble s'étend sur plusieurs communes." },
    ],
    sources: [{ label: "Aéroport de Bordeaux, tram F", url: "https://www.bordeaux.aeroport.fr/tram" }],
  },
  {
    slug: "aeroport-toulouse-blagnac-gare-matabiau", from: "aeroport-toulouse-blagnac", to: "gare-de-toulouse-matabiau", city: "toulouse", checked,
    name: "Aéroport de Toulouse, Matabiau", title: "De l'aéroport de Toulouse à la gare Matabiau",
    lead: "Blagnac touche Toulouse, au nord-ouest. Le trajet est court, mais le périphérique se bloque vite aux heures de bureau.",
    facts: [
      { term: "L'autre solution", text: "La navette de l'aéroport s'arrête à la gare routière, à côté de Matabiau. L'office de tourisme annonce de 20 à 45 minutes selon la circulation." },
      { term: "Autour de la gare", text: "Le quartier est en travaux pour le métro. Fixez un point de dépose précis avec le chauffeur, et gardez quelques minutes pour marcher." },
      { term: "Pour le travail", text: "Airbus a de nombreux sites à Blagnac, Colomiers et Toulouse. Donnez le bâtiment et la porte d'accueil, pas seulement le nom de l'entreprise." },
    ],
    faq: [
      { question: "Faut-il un VTC pour un trajet aussi court ?", answer: "Cela se discute : seul, la navette suffit souvent. À trois avec des valises, tôt le matin ou pour une autre adresse que la gare, la voiture reprend l'avantage." },
      { question: "Existe-t-il un prix minimum ?", answer: "Oui, chaque chauffeur en fixe un. Sur un trajet court, c'est souvent lui qui s'applique : il est déjà dans le prix affiché avant votre demande." },
    ],
    sources: [{ label: "Office de tourisme de Toulouse, venir à Toulouse", url: "https://www.toulouse-tourisme.com/venir-a-toulouse" }, { label: "Aéroport de Toulouse, transports en commun", url: "https://www.toulouse.aeroport.fr/en/transports/public-transport" }],
  },
  // Est et Nord : gares TGV en pleine campagne
  {
    slug: "gare-lorraine-tgv-metz", from: "gare-lorraine-tgv", to: "gare-de-metz", city: "metz", checked,
    name: "Gare Lorraine TGV, Metz", title: "De la gare Lorraine TGV à Metz",
    lead: "Cette gare n'est ni à Metz ni à Nancy : elle est à Louvigny, en pleine campagne, à une trentaine de kilomètres des deux.",
    facts: [
      { term: "Prise en charge", text: "Route départementale 910, à Louvigny. Il n'y a pas de quartier autour : réservez la voiture avant de monter dans le train." },
      { term: "L'autre solution", text: "Des navettes partent vers Metz, Nancy et Pont-à-Mousson. SNCF Connect annonce 30 minutes jusqu'à Metz et 35 jusqu'à Nancy." },
      { term: "Vers Nancy", text: "La gare est presque à égale distance. Mettez simplement votre adresse à Nancy comme arrivée : le temps de route est proche." },
    ],
    faq: [
      { question: "Comment savoir si mon train va à Metz-Ville ou à Lorraine TGV ?", answer: "Lisez le nom complet sur le billet. Les TGV directs depuis Paris vont en général jusqu'en ville ; ceux qui traversent la France s'arrêtent souvent à Lorraine TGV." },
      { question: "L'aéroport Metz-Nancy-Lorraine est-il à côté ?", answer: "Oui, à moins de dix kilomètres. Pour une correspondance entre le train et l'avion, la voiture est la solution la plus simple." },
    ],
    sources: [gare("Lorraine TGV", "lorraine-tgv")],
  },
  {
    slug: "gare-champagne-ardenne-tgv-reims", from: "gare-champagne-ardenne-tgv", to: "reims-centre", city: "reims", checked,
    name: "Gare Champagne-Ardenne TGV, Reims", title: "De la gare Champagne-Ardenne TGV à Reims",
    lead: "La gare est à Bezannes, à environ 8 kilomètres du centre de Reims. Votre billet peut aussi indiquer Reims, en pleine ville.",
    facts: [
      { term: "L'autre solution", text: "Le tramway B et des trains régionaux relient la gare au centre. Avec peu de bagages et une adresse sur la ligne, ils suffisent." },
      { term: "Vers les maisons de champagne", text: "Donnez le nom de la maison et l'heure de la visite. Plusieurs ont des entrées différentes pour les caves, la boutique et les bureaux." },
      { term: "Vers Épernay", text: "Épernay est au sud de Reims, de l'autre côté de la Montagne. Depuis Bezannes, on part déjà du bon côté, sans retraverser la ville." },
    ],
    faq: [
      { question: "Peut-on visiter plusieurs caves avec le même chauffeur ?", answer: "Demandez-le dans votre message, avec la liste et les horaires. Le prix affiché couvre un trajet simple : le chauffeur vous propose alors un prix pour la durée." },
      { question: "Combien de temps faut-il garder avant le train du retour ?", answer: "Ajoutez une marge à la durée affichée le soir en semaine. Et vérifiez de nouveau la gare : les deux noms se confondent facilement au retour." },
    ],
    sources: [gare("Champagne-Ardenne TGV", "champagne-ardenne-tgv")],
  },
  {
    slug: "gare-meuse-tgv-verdun", from: "gare-meuse-tgv", to: "verdun", city: "bar-le-duc", checked,
    name: "Gare Meuse TGV, Verdun", title: "De la gare Meuse TGV à Verdun",
    lead: "Meuse TGV est isolée, aux Trois-Domaines, entre Verdun et Bar-le-Duc. Une course sans voiture réservée s'y termine souvent par une attente.",
    facts: [
      { term: "L'autre solution", text: "Des cars partent vers Verdun, Bar-le-Duc et Commercy, calés sur les trains. Si vous en manquez un, le suivant peut être loin." },
      { term: "Vers les lieux de mémoire", text: "Douaumont, le Mémorial et les forts sont au nord-est de Verdun, hors de la ville. Donnez le premier site comme arrivée si vous y allez directement." },
      { term: "Pour la journée", text: "Les sites sont éloignés les uns des autres et peu desservis. Expliquez votre programme dans le message pour obtenir un prix à la demi-journée." },
    ],
    faq: [
      { question: "Verdun a-t-elle une gare en ville ?", answer: "Oui, mais les TGV n'y passent pas : elle reçoit des trains régionaux. Depuis Paris ou Strasbourg, Meuse TGV est en général la plus rapide." },
      { question: "Y a-t-il des taxis devant Meuse TGV ?", answer: "Ne comptez pas dessus sans réservation : la gare est loin de toute ville. Réservez l'aller et le retour avant de partir." },
    ],
    sources: [{ label: "SNCF Connect, gare Meuse TGV", url: "https://www.sncf-connect.com/fr-be/gares/meuse-tgv" }],
  },
  {
    slug: "gare-tgv-haute-picardie-amiens", from: "gare-tgv-haute-picardie", to: "gare-d-amiens", city: "amiens", checked,
    name: "Gare TGV Haute-Picardie, Amiens", title: "De la gare TGV Haute-Picardie à Amiens",
    lead: "Surnommée la gare des betteraves, elle est au milieu des champs, à une quarantaine de kilomètres d'Amiens et de Saint-Quentin.",
    facts: [
      { term: "Accès", text: "La gare est au croisement des autoroutes A1 et A29, à Ablaincourt-Pressoir. Pour Amiens, on suit presque tout le temps l'A29 vers l'ouest." },
      { term: "L'autre solution", text: "Une navette en autocar relie Amiens et Saint-Quentin en 45 minutes environ. Réservez votre voiture si votre train arrive en dehors de ses horaires." },
      { term: "Vers les champs de bataille", text: "Péronne, Albert et Thiepval sont tout autour. Pour une visite de la Somme, cette gare est mieux placée que celle d'Amiens." },
    ],
    faq: [
      { question: "Pourquoi mon train ne va-t-il pas à Amiens ?", answer: "La ligne à grande vitesse passe à l'est du département. Certains trains qui relient Lille au reste de la France s'arrêtent ici, sans entrer en ville." },
      { question: "Faut-il demander si le péage est compris ?", answer: "Oui, posez la question dans votre message : une partie du trajet se fait sur autoroute. Le chauffeur vous dit avant la course s'il l'inclut." },
    ],
    sources: [{ label: "SNCF Connect, gare TGV Haute-Picardie", url: "https://www.sncf-connect.com/fr-fr/gares/haute-picardie-tgv" }],
  },
  // Bretagne et Normandie
  {
    slug: "gare-de-rennes-mont-saint-michel", from: "gare-de-rennes", to: "mont-saint-michel-parking", city: "rennes", checked,
    name: "Gare de Rennes, Mont-Saint-Michel", title: "De la gare de Rennes au Mont-Saint-Michel",
    lead: "Aucune voiture ne va jusqu'au pied du Mont. Votre chauffeur vous dépose sur le continent, puis une navette gratuite fait la fin.",
    facts: [
      { term: "Dépose", text: "Aux parkings, à environ 2,5 kilomètres du Mont. La navette « Le Passeur » part de là et s'arrête à 350 mètres de l'entrée du village." },
      { term: "L'autre solution", text: "Un train régional va à Pontorson, la gare la plus proche, puis une navette payante continue. Vérifiez les deux horaires ensemble." },
      { term: "Une nuit sur place", text: "Si votre hôtel est dans le village, prévoyez un petit sac : la fin se fait à pied, avec des marches, et les valises pèsent vite." },
    ],
    faq: [
      { question: "Combien de temps prévoir sur place pour réserver le retour ?", answer: "Comptez la navette dans les deux sens, en plus de la visite de l'abbaye. Donnez au chauffeur une heure de rendez-vous au parking, pas au village." },
      { question: "Les grandes marées changent-elles l'accès ?", answer: "Quelques heures par an, la mer peut entourer le Mont. Regardez le calendrier de l'office de tourisme avant de fixer l'heure du retour." },
    ],
    sources: [{ label: "Office de tourisme du Mont-Saint-Michel, guide 2026 (PDF)", url: "https://www.ot-montsaintmichel.com/wp-content/uploads/2026/06/Guide-de-laccessibilit%C3%A9-2026.pdf" }, { label: "TER Normandie, le Mont-Saint-Michel", url: "https://www.ter.sncf.com/normandie/decouvrir/offres-estivales/mont-saint-michel" }],
  },
  {
    slug: "gare-d-auray-quiberon", from: "gare-d-auray", to: "quiberon", city: "vannes", checked,
    name: "Gare d'Auray, Quiberon", title: "De la gare d'Auray à Quiberon",
    lead: "Pour Belle-Île, le bateau n'attend pas. Une seule route mène à la presqu'île, et elle sature les week-ends d'été.",
    facts: [
      { term: "Arrivée", text: "L'exemple s'arrête au centre de Quiberon. Pour le bateau, indiquez la gare maritime, à Port-Maria ; pour un hôtel, son adresse : la presqu'île est longue." },
      { term: "L'autre solution", text: "Le train Tire-Bouchon ne circule que de juin à septembre. Le reste de l'année, un car régional relie Auray à Quiberon." },
      { term: "L'heure du bateau", text: "Partez de l'heure limite d'embarquement, pas de celle du départ. En été, ajoutez une marge large pour l'isthme de Penthièvre." },
    ],
    faq: [
      { question: "Vannes ou Auray pour aller à Quiberon ?", answer: "Auray est plus proche. Si votre train ne s'arrête qu'à Vannes, comparez un changement de train et un trajet direct en voiture." },
      { question: "Que faire si mon train est en retard et que je risque le bateau ?", answer: "Prévenez le chauffeur depuis votre page de suivi, puis la compagnie maritime. Le chauffeur adapte l'heure, mais la place à bord dépend du port." },
    ],
    sources: [{ label: "TER Bretagne, Auray - Quiberon", url: "https://www.ter.sncf.com/bretagne/trajet-auray-quiberon" }, { label: "Région Bretagne, gare maritime de Quiberon (PDF)", url: "https://www.bretagne.bzh/app/uploads/365-CP-ouverture-gare-mar-Quiberon.pdf" }],
  },
  {
    slug: "gare-de-vernon-giverny", from: "gare-de-vernon-giverny", to: "giverny", city: "evreux", checked,
    name: "Gare de Vernon, Giverny", title: "De la gare de Vernon à la maison de Monet",
    lead: "La gare s'appelle Vernon-Giverny, mais le village est de l'autre côté de la Seine. Un trajet court, à bien caler sur l'heure de visite.",
    facts: [
      { term: "Quand venir", text: "En 2026, la maison et les jardins ont ouvert du 1er avril au 1er novembre. Vérifiez les dates de l'année sur leur site avant de réserver." },
      { term: "L'autre solution", text: "Une navette attend les trains de Paris pendant la saison. Hors saison, elle ne circule pas : la voiture devient presque indispensable." },
      { term: "Arrivée", text: "84 rue Claude-Monet, à Giverny. Le village a des parkings gratuits : le chauffeur peut vous y attendre, si vous en avez convenu avant." },
    ],
    faq: [
      { question: "Peut-on venir directement de Paris en VTC ?", answer: "Oui, en mettant votre adresse parisienne au départ. Comparez : le train depuis Saint-Lazare est rapide, et la voiture ne sert alors qu'aux derniers kilomètres." },
      { question: "Combien de temps dure une visite ?", answer: "Prévoyez au moins la matinée ou l'après-midi avec les jardins et le village. Réservez le retour avec une heure fixe, un peu après la fin prévue." },
    ],
    sources: [{ label: "Maison et jardins de Claude Monet, informations pratiques", url: "https://claudemonetgiverny.fr/en/useful-information/" }, { label: "Train Nomad, aller à Giverny", url: "https://www.ter.sncf.com/normandie/decouvrir/top-destinations-paris-normandie/giverny" }],
  },
  // Corse
  {
    slug: "aeroport-de-figari-porto-vecchio", from: "aeroport-de-figari", to: "porto-vecchio", city: "figari", checked,
    name: "Aéroport de Figari, Porto-Vecchio", title: "De l'aéroport de Figari à Porto-Vecchio",
    lead: "Figari est l'aéroport du sud de la Corse. Atterrir à Ajaccio ou à Bastia pour Porto-Vecchio ajoute une longue route sinueuse.",
    facts: [
      { term: "L'autre solution", text: "Une navette relie l'aéroport à Porto-Vecchio toute l'année. Pour Bonifacio, il faut ensuite changer à la gare routière de Porto-Vecchio." },
      { term: "Arrivée", text: "Les villas et les plages, comme Palombaggia ou Santa-Giulia, sont loin du centre. Donnez l'adresse exacte, et un repère si la maison n'a pas de numéro." },
      { term: "En saison", text: "Plusieurs vols arrivent en même temps le samedi. Une voiture réservée évite la file des loueurs, surtout avec un vol du soir." },
    ],
    faq: [
      { question: "Et pour aller à Bonifacio ?", answer: "Mettez Bonifacio comme arrivée : la ville est au sud de l'aéroport, dans l'autre direction. L'été, l'accès de la citadelle en voiture est limité : prévoyez une dépose plus bas." },
      { question: "Le téléphone passe-t-il bien pour joindre le chauffeur ?", answer: "Pas partout hors des villes. Fixez le point de rendez-vous avant le décollage, et gardez une capture d'écran de votre page de suivi." },
    ],
    sources: [{ label: "Aéroport de Figari, navettes", url: "https://figari-aeroport.cci.corsica/en/?p=554" }, { label: "Office de tourisme de Porto-Vecchio, venir en avion", url: "https://www.portovecchio-tourisme.corsica/par-avion" }],
  },
];
