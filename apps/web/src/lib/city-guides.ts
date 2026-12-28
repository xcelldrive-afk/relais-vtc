/**
 * Repères et questions propres à une ville du Grand Ouest. Phase 1 de la stratégie de contenu (docs/release/strategie-contenu.md).
 * Règle : un fait = une source publique relue à la date indiquée. Pas de fait, pas de phrase. Les règles de l'appli sont dans les guides, pas répétées ici.
 * Une ville sans chauffeur garde sa page, en noindex et hors du plan du site ; elle s'ouvre seule dès qu'un chauffeur vérifié la couvre.
 */
import type { Fact, Faq } from "./local-content";

export type Source = { label: string; url: string };
export type CityGuide = {
  /** Date de relecture des faits, AAAA-MM-JJ. */ checked: string;
  /** Phrase d'ouverture sans chauffeur : le repère le plus utile. */ lead: string;
  facts: Fact[]; faq: Faq[];
  /** Trajets dont la durée est calculée par l'IGN : adresses connues de `bookingPlace`. */ roads: [from: string, to: string][];
  sources: Source[];
};

const sncf = (label: string, slug: string): Source => ({ label: `SNCF Gares & Connexions, ${label}`, url: `https://www.garesetconnexions.sncf/fr/gares-services/${slug}` });
const NAVETTE: Source = { label: "Aéroport Nantes Atlantique, navette", url: "https://www.nantes.aeroport.fr/en/acces-and-transports/airport-shuttle" };
const CHECKED = "2026-12-28";

export const CITY_GUIDES: Record<string, CityGuide> = {
  "saint-nazaire": {
    checked: CHECKED, lead: "La gare reçoit des TGV et des TER. L'avion arrive à Nantes Atlantique, de l'autre côté de Nantes.",
    facts: [
      { term: "Gare de Saint-Nazaire", text: "Place Pierre-Sémard. C'est la gare de la ville pour les TGV comme pour les TER." },
      { term: "Venir de l'aéroport", text: "Nantes Atlantique n'a pas de gare. En transport public, une navette rejoint la gare de Nantes, puis un train continue vers Saint-Nazaire. En voiture avec chauffeur, le trajet est direct." },
      { term: "Port et chantiers", text: "Donnez l'adresse de l'entrée prévue par votre contact, pas seulement le nom du site : le chauffeur suit l'adresse que vous indiquez." },
    ],
    faq: [
      { question: "Quel aéroport pour Saint-Nazaire ?", answer: "Nantes Atlantique (NTE), à Bouguenais, au sud-ouest de Nantes. Il n'a pas de gare : comptez une navette et un train, ou une voiture jusqu'à votre adresse." },
      { question: "Faut-il changer à Nantes pour rejoindre Saint-Nazaire depuis l'aéroport ?", answer: "En transport public, oui : la navette s'arrête à la gare de Nantes, accès Sud, et le train part de là. Un VTC réservé vous prend à l'aéroport et vous dépose à votre adresse." },
    ],
    roads: [["aeroport-nantes-atlantique", "gare-de-saint-nazaire"], ["gare-de-nantes", "gare-de-saint-nazaire"], ["gare-de-saint-nazaire", "la-baule"]],
    sources: [sncf("Saint-Nazaire", "saint-nazaire"), NAVETTE],
  },
  "la-baule-escoublac": {
    checked: CHECKED, lead: "Deux gares portent le nom de La Baule. Vérifiez la vôtre avant de donner rendez-vous à votre chauffeur.",
    facts: [
      { term: "Gare de La Baule-Escoublac", text: "Place Rhin-et-Danube. C'est la gare principale de la station, desservie par des TGV et des TER." },
      { term: "Gare de La Baule-les-Pins", text: "Une autre gare, plus à l'est. Le nom exact est écrit sur votre billet : recopiez-le dans votre demande." },
      { term: "Venir de l'aéroport", text: "L'avion arrive à Nantes Atlantique, qui n'a pas de gare. La navette de l'aéroport rejoint la gare de Nantes, d'où partent les trains pour La Baule. Un VTC fait le trajet sans changement." },
    ],
    faq: [
      { question: "Quelle gare choisir à La Baule ?", answer: "La Baule-Escoublac, place Rhin-et-Danube, est la gare principale. La Baule-les-Pins dessert l'est de la station. Prenez la plus proche de votre hôtel, et indiquez son nom exact au chauffeur." },
      { question: "Comment aller de l'aéroport de Nantes à La Baule ?", answer: "Soit la navette jusqu'à la gare de Nantes puis un train, soit une voiture avec chauffeur réservée, de l'aéroport à votre adresse. Avec des bagages ou un vol tardif, vérifiez d'abord l'heure du dernier train." },
    ],
    roads: [["aeroport-nantes-atlantique", "gare-de-la-baule-escoublac"], ["gare-de-nantes", "gare-de-la-baule-escoublac"], ["gare-de-saint-nazaire", "gare-de-la-baule-escoublac"]],
    sources: [{ label: "TER Pays de la Loire, gare de La Baule-Escoublac", url: "https://www.ter.sncf.com/pays-de-la-loire/se-deplacer/gares/la-baule-escoublac-87481754" }, { label: "Ville de La Baule, venir en train", url: "https://labaule.fr/mobilites/train/pdf" }, NAVETTE],
  },
  angers: {
    checked: CHECKED, lead: "Les TGV s'arrêtent à Angers-Saint-Laud, dans le centre. Pour l'avion, l'aéroport le plus proche à vols réguliers est Nantes Atlantique.",
    facts: [
      { term: "Gare d'Angers-Saint-Laud", text: "1 esplanade de la Gare. Les lignes A et C du tramway s'y arrêtent, à la station Les Gares." },
      { term: "Prendre l'avion", text: "Nantes Atlantique est à l'ouest, après Nantes. Comptez la traversée du périphérique nantais dans votre heure de départ." },
      { term: "Aller au Puy du Fou", text: "Cholet est la grande ville la plus proche du parc. Depuis Angers, la route évite un changement de train." },
    ],
    faq: [
      { question: "Où arrive le TGV à Angers ?", answer: "À la gare d'Angers-Saint-Laud, 1 esplanade de la Gare. Convenez avec votre chauffeur du point exact : son numéro figure sur votre page de suivi." },
      { question: "Quel aéroport depuis Angers ?", answer: "Nantes Atlantique est l'aéroport à vols réguliers le plus proche. Tours Val de Loire est à l'opposé, vers l'est. Vérifiez votre code : NTE pour Nantes, TUF pour Tours." },
    ],
    roads: [["gare-d-angers-saint-laud", "aeroport-nantes-atlantique"], ["gare-d-angers-saint-laud", "gare-de-nantes"], ["gare-d-angers-saint-laud", "puy-du-fou"]],
    sources: [sncf("Angers Saint-Laud", "angers-saint-laud"), { label: "SNCF Connect, gare d'Angers Saint-Laud", url: "https://www.sncf-connect.com/gares/angers-saint-laud" }],
  },
  "la-roche-sur-yon": {
    checked: CHECKED, lead: "La gare relie Nantes, Les Sables-d'Olonne et Paris. Le Puy du Fou, lui, n'est pas à côté.",
    facts: [
      { term: "Gare de La Roche-sur-Yon", text: "75 boulevard Louis-Blanc. Elle est ouverte plus tard en début de semaine que le samedi : vérifiez l'horaire si vous arrivez par le dernier train." },
      { term: "Prendre l'avion", text: "L'aéroport à vols réguliers le plus proche est Nantes Atlantique, au nord. Il est du même côté de Nantes : pas besoin de traverser la ville." },
      { term: "Aller au Puy du Fou", text: "Le parc est aux Epesses, à l'est du département. La gare de Cholet, dans le Maine-et-Loire, en est plus proche que celle de La Roche-sur-Yon." },
    ],
    faq: [
      { question: "La Roche-sur-Yon est-elle la bonne gare pour le Puy du Fou ?", answer: "Pas toujours. Le parc est aux Epesses et la gare de Cholet en est plus proche. Comparez les horaires des deux gares avant d'acheter votre billet, puis le trajet en voiture jusqu'au parc." },
      { question: "Comment rejoindre Les Sables-d'Olonne ?", answer: "Le train continue jusqu'aux Sables-d'Olonne. Un VTC se justifie surtout le soir, à plusieurs ou avec des bagages encombrants." },
    ],
    roads: [["gare-de-la-roche-sur-yon", "aeroport-nantes-atlantique"], ["gare-de-la-roche-sur-yon", "gare-des-sables-d-olonne"], ["gare-de-la-roche-sur-yon", "puy-du-fou"]],
    sources: [{ label: "TER Pays de la Loire, gare de La Roche-sur-Yon", url: "https://www.ter.sncf.com/pays-de-la-loire/se-deplacer/gares/la-roche-sur-yon-87486019" }, { label: "SNCF Connect, gare de La Roche-sur-Yon", url: "https://www.sncf-connect.com/gares/la-roche-sur-yon" }],
  },
  "les-sables-d-olonne": {
    checked: CHECKED, lead: "Le TGV va jusqu'aux Sables-d'Olonne, au terminus de la ligne. L'avion s'arrête à Nantes.",
    facts: [
      { term: "Gare des Sables-d'Olonne", text: "Rue de la Bauduère, près du centre. Des TGV viennent de Paris-Montparnasse par Nantes, Angers et La Roche-sur-Yon." },
      { term: "Arriver le soir", text: "Le hall ferme en début de soirée. Donnez rendez-vous à votre chauffeur dehors, devant la gare, et gardez son numéro sous la main." },
      { term: "Venir de l'aéroport", text: "Nantes Atlantique est l'aéroport le plus proche à vols réguliers. Il n'a pas de gare : en train, il faut d'abord rejoindre la gare de Nantes." },
    ],
    faq: [
      { question: "Le TGV va-t-il jusqu'aux Sables-d'Olonne ?", answer: "Oui, des TGV directs relient Paris-Montparnasse aux Sables-d'Olonne. Si votre train s'arrête à La Roche-sur-Yon ou à Nantes, le reste se fait en TER ou en voiture." },
      { question: "Comment aller de l'aéroport de Nantes aux Sables-d'Olonne ?", answer: "En transport public : navette jusqu'à la gare de Nantes, puis train. En VTC : un trajet direct, réservé à l'avance, avec un prix connu avant la demande." },
    ],
    roads: [["aeroport-nantes-atlantique", "gare-des-sables-d-olonne"], ["gare-de-nantes", "gare-des-sables-d-olonne"], ["gare-de-la-roche-sur-yon", "gare-des-sables-d-olonne"]],
    sources: [{ label: "TER Pays de la Loire, gare des Sables-d'Olonne", url: "https://www.ter.sncf.com/pays-de-la-loire/se-deplacer/gares/les-sables-d-olonne-87486449" }, { label: "SNCF Connect, gare des Sables-d'Olonne", url: "https://www.sncf-connect.com/gares/les-sables-d-olonne" }, NAVETTE],
  },
  rennes: {
    checked: CHECKED, lead: "La gare est au bord du centre, l'aéroport à Saint-Jacques-de-la-Lande. Le dépose-minute de la gare est côté Sud.",
    facts: [
      { term: "Gare de Rennes", text: "19 place de la Gare. Les deux lignes de métro s'y croisent. Le dépose-minute, de 90 places, est côté Sud." },
      { term: "Aéroport de Rennes Bretagne", text: "À Saint-Jacques-de-la-Lande, au sud-ouest de la ville. Son code est RNS : ne le confondez pas avec Nantes, NTE." },
      { term: "Continuer vers la côte", text: "Saint-Malo a sa propre gare. Pour le Mont-Saint-Michel, beaucoup de voyageurs arrivent par Rennes puis terminent par la route." },
    ],
    faq: [
      { question: "Où retrouver son chauffeur à la gare de Rennes ?", answer: "Le dépose-minute est côté Sud. Proposez ce côté dans le message de votre demande, puis convenez du point exact avec le chauffeur. La file des taxis ne sert pas aux VTC." },
      { question: "Aéroport de Rennes ou de Nantes ?", answer: "Rennes (RNS) est à la porte de la ville. Nantes Atlantique (NTE) est au sud-ouest de Nantes, bien plus loin par la route. Regardez le code sur votre billet avant de réserver la voiture." },
    ],
    roads: [["aeroport-de-rennes", "gare-de-rennes"], ["gare-de-rennes", "gare-de-saint-malo"], ["gare-de-rennes", "aeroport-nantes-atlantique"]],
    sources: [{ label: "TER Bretagne, gare de Rennes", url: "https://www.ter.sncf.com/bretagne/se-deplacer/gares/rennes-87471003" }, sncf("Rennes", "rennes")],
  },
  tours: {
    checked: CHECKED, lead: "Deux gares à cinq minutes de train : le centre, et Saint-Pierre-des-Corps, où s'arrêtent la plupart des TGV.",
    facts: [
      { term: "Gare de Tours", text: "Place du Général-Leclerc, dans le centre. Des travaux d'accessibilité y sont annoncés jusqu'au 31 janvier 2027 : l'accès peut changer." },
      { term: "Gare de Saint-Pierre-des-Corps", text: "67 rue Fabienne-Landy, dans la commune voisine. Une navette ferroviaire la relie à Tours en cinq minutes environ." },
      { term: "Aéroport Tours Val de Loire", text: "Au nord de la Loire. Son code est TUF." },
    ],
    faq: [
      { question: "Tours ou Saint-Pierre-des-Corps ?", answer: "Lisez votre billet : beaucoup de TGV s'arrêtent seulement à Saint-Pierre-des-Corps. Si c'est votre cas, demandez au chauffeur de venir là, sans prendre la navette vers Tours." },
      { question: "Peut-on aller directement aux châteaux depuis la gare ?", answer: "Oui, en voiture avec chauffeur, vers Amboise, Chenonceaux ou Villandry. Pour un aller-retour avec visite, précisez l'heure de retour dans votre message : le chauffeur dit s'il attend ou s'il revient." },
    ],
    roads: [["gare-de-saint-pierre-des-corps", "gare-de-tours"], ["aeroport-de-tours-val-de-loire", "gare-de-tours"], ["aeroport-de-tours-val-de-loire", "gare-de-saint-pierre-des-corps"]],
    sources: [sncf("Tours", "tours"), { label: "TER Centre-Val de Loire, gare de Saint-Pierre-des-Corps", url: "https://www.ter.sncf.com/centre-val-de-loire/se-deplacer/gares/st-pierre-des-corps-87571240" }, { label: "SNCF Connect, gare de Saint-Pierre-des-Corps", url: "https://www.sncf-connect.com/gares/saint-pierre-des-corps" }],
  },
  "la-rochelle": {
    checked: CHECKED, lead: "La gare est à deux pas du Vieux-Port. Pour l'île de Ré, il faut passer un pont à péage.",
    facts: [
      { term: "Gare de La Rochelle", text: "Place Pierre-Sémard, à environ 500 mètres de la vieille ville. Les parkings sont au sud, avec une entrée avenue Jean-Moulin." },
      { term: "Aéroport La Rochelle-Île de Ré", text: "Au nord-ouest de la ville, du côté du pont. Son code est LRH." },
      { term: "Pont de l'île de Ré", text: "Le péage change selon trois saisons, la plus chère allant de mi-juin à mi-septembre. Demandez au chauffeur si le péage est compris dans son prix." },
    ],
    faq: [
      { question: "Le péage du pont de l'île de Ré est-il compris dans le prix ?", answer: "Cela dépend du chauffeur. Posez la question dans le message de votre demande, avant sa confirmation. Le tarif officiel du pont dépend de la saison et du véhicule." },
      { question: "Gare ou aéroport pour l'île de Ré ?", answer: "L'aéroport est plus près du pont, la gare plus proche du centre de La Rochelle. Dans les deux cas, le trajet se termine par la route : aucun train ne va sur l'île." },
    ],
    roads: [["aeroport-la-rochelle-ile-de-re", "gare-de-la-rochelle"], ["gare-de-la-rochelle", "saint-martin-de-re"], ["aeroport-la-rochelle-ile-de-re", "saint-martin-de-re"]],
    sources: [{ label: "OUIGO, gare de La Rochelle", url: "https://www.ouigo.com/gares/la-rochelle" }, { label: "SNCF Connect, gare de La Rochelle", url: "https://www.sncf-connect.com/gares/la-rochelle" }, { label: "Pont de Ré, règlement et saisons", url: "https://pont-iledere.fr/wp-content/uploads/2024/12/Reglement-2025-passage-du-pont-de-Re.pdf" }],
  },
  brest: {
    checked: CHECKED, lead: "Brest est un terminus : la gare est face à la rade, l'aéroport à Guipavas, au nord-est.",
    facts: [
      { term: "Gare de Brest", text: "8 place du 19e-Régiment-d'Infanterie. Tous les trains s'y arrêtent, puisque la ligne s'y termine." },
      { term: "Aéroport Brest Bretagne", text: "Sur la commune de Guipavas. Son code est BES." },
      { term: "Aller vers le sud du Finistère", text: "Quimper est sur une autre branche de la ligne. Pour la Cornouaille, comparez les deux gares avant de choisir votre train." },
    ],
    faq: [
      { question: "Où se trouve l'aéroport de Brest ?", answer: "À Guipavas, au nord-est de la ville. Il n'a pas de gare : la fin du trajet se fait par la route ou en transport public." },
      { question: "Brest ou Quimper pour arriver dans le Finistère ?", answer: "Brest pour le nord et la rade, Quimper pour le sud et la baie de Douarnenez. Les deux villes sont des terminus du TGV en Bretagne." },
    ],
    roads: [["aeroport-de-brest-bretagne", "gare-de-brest"], ["gare-de-brest", "gare-de-quimper"]],
    sources: [sncf("Brest", "brest"), { label: "Aéroport Brest Bretagne, accès routier", url: "https://www.brest.aeroport.bzh/en/situation-et-acces-routier" }],
  },
};
export const cityGuide = (slug: string): CityGuide | null => CITY_GUIDES[slug] ?? null;
/** Nom d'usage d'une ville, vers sa vraie adresse. */
export const CITY_ALIASES: Record<string, string> = { "la-baule": "la-baule-escoublac", "sables-d-olonne": "les-sables-d-olonne" };
