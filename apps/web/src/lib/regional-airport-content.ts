import type { Source } from "./city-guides";
import { TRANSPORT_HUBS } from "@relais/shared";
import { AIRPORT_TRANSFERS, NANTES_HOTEL_TRANSFERS } from "./airport-transfers";
type Profile={short:string;keywords:string;lead:string;tip:string;destinations:{label:string;note:string}[];source:Source};
/** Conseils spécifiques à chaque aéroport ; tarifs et disponibilités ne figurent pas dans ce contenu éditorial. */
export const REGIONAL_AIRPORT_CONTENT:Record<string,Profile>={
  "aeroport-paris-charles-de-gaulle": {
    "short": "Roissy-CDG",
    "keywords": "Paris, Disneyland Paris, Villepinte et gares",
    "lead": "Roissy dispose de plusieurs terminaux ; un rendez-vous à CDG ne s'organise pas comme un trajet depuis Orly. Pour un salon ou un parc, le nom seul ne suffit pas.",
    "tip": "Terminal exact et hall d'arrivée avant de choisir l'heure de départ.",
    "destinations": [
      {
        "label": "Paris et hôtels de la capitale",
        "note": "Adresse de l'hôtel ou de la gare, notamment Gare du Nord ou Gare de Lyon."
      },
      {
        "label": "Disneyland Paris / Marne-la-Vallée",
        "note": "Précisez le parc, la gare Chessy ou l'hôtel, et les sièges enfants."
      },
      {
        "label": "Parc des expositions de Villepinte",
        "note": "Indiquez le hall et l'entrée visiteurs figurant sur votre invitation."
      },
      {
        "label": "Paris-Orly",
        "note": "Préparez une correspondance distincte, sans supposer que les aéroports sont proches."
      }
    ],
    "source": {
      "label": "Paris je t’aime, accès et transferts aux aéroports",
      "url": "https://parisjetaime.com/article/venir-a-paris-en-avion-guide-aeroports-acces-transferts-a1961"
    }
  },
  "aeroport-paris-orly": {
    "short": "Paris-Orly",
    "keywords": "Paris sud, Versailles, Massy et Fontainebleau",
    "lead": "Orly se situe au sud de Paris : selon l'adresse, le trajet vers le centre, Massy TGV ou une résidence à Versailles change nettement.",
    "tip": "Gardez le terminal du vol retour et une marge pour le trafic du sud francilien.",
    "destinations": [
      {
        "label": "Paris et hôtels rive gauche",
        "note": "Choisissez l'adresse réelle, pas seulement Quartier Latin ou Montparnasse."
      },
      {
        "label": "Massy TGV",
        "note": "Vérifiez la correspondance et le nom de la gare sur le billet."
      },
      {
        "label": "Versailles",
        "note": "Précisez l'entrée du château ou l'adresse d'hébergement."
      },
      {
        "label": "Fontainebleau",
        "note": "Indiquez la réception ou le lieu de visite, et planifiez séparément le retour."
      }
    ],
    "source": {
      "label": "Paris je t’aime, accès et transferts aux aéroports",
      "url": "https://parisjetaime.com/article/venir-a-paris-en-avion-guide-aeroports-acces-transferts-a1961"
    }
  },
  "aeroport-lyon-saint-exupery": {
    "short": "Lyon Saint-Exupéry",
    "keywords": "Lyon, Eurexpo, Beaujolais et Alpes",
    "lead": "Depuis Saint-Exupéry, le trajet peut être urbain, professionnel vers Eurexpo ou longue distance vers un chalet alpin. Comparez les possibilités de train et de route.",
    "tip": "Pour les stations, donnez le village, l'altitude et le volume des skis avant la confirmation.",
    "destinations": [
      {
        "label": "Lyon Part-Dieu, Presqu'île",
        "note": "Distinguez la gare Part-Dieu de Perrache et l'adresse de l'hôtel."
      },
      {
        "label": "Eurexpo, Chassieu",
        "note": "Communiquez le hall et l'heure d'accès visiteurs."
      },
      {
        "label": "Beaujolais",
        "note": "Indiquez le domaine de rendez-vous, pas le nom de l'appellation."
      },
      {
        "label": "Annecy ou Alpes",
        "note": "Saisissez le chalet précis ou l'hôtel ; vérifiez les conditions hivernales."
      }
    ],
    "source": {
      "label": "Auvergne-Rhône-Alpes Tourisme, Lyon et alentours",
      "url": "https://www.inauvergnerhonealpes.com/les-destinations/lyon-et-ses-alentours/"
    }
  },
  "aeroport-bordeaux-merignac": {
    "short": "Bordeaux Mérignac",
    "keywords": "Bordeaux, Arcachon, Saint-Émilion et Médoc",
    "lead": "Mérignac est une porte d'entrée vers les hôtels bordelais, le bassin et les propriétés viticoles. Une visite de plusieurs domaines nécessite de définir les arrêts.",
    "tip": "Pour une dégustation ou un mariage, convenez d'une reprise adaptée et vérifiez les bagages.",
    "destinations": [
      {
        "label": "Bordeaux centre et gare Saint-Jean",
        "note": "Indiquez le quartier et l'entrée accessible de l'établissement."
      },
      {
        "label": "Arcachon / Cap Ferret",
        "note": "Précisez le côté du bassin et l'adresse de votre hébergement."
      },
      {
        "label": "Saint-Émilion",
        "note": "Donnez le nom du château ou de la propriété viticole et son adresse."
      },
      {
        "label": "Médoc",
        "note": "Fixez les étapes et heures de dégustation avec le chauffeur."
      }
    ],
    "source": {
      "label": "Bordeaux Tourisme, littoral et vignobles",
      "url": "https://www.bordeaux-tourisme.com/bordeaux-au-grand-air"
    }
  },
  "aeroport-toulouse-blagnac": {
    "short": "Toulouse Blagnac",
    "keywords": "Toulouse, Albi, Carcassonne et Gers",
    "lead": "Blagnac accueille des déplacements vers la métropole, les sites aéronautiques et les séjours dans les bastides. Le centre de Toulouse n'est pas forcément le bon point de dépose.",
    "tip": "Pour un rendez-vous aéronautique, confirmez l'accueil visiteurs et ne transmettez pas de badge ni de code d'accès public.",
    "destinations": [
      {
        "label": "Toulouse centre / Matabiau",
        "note": "Vérifiez la gare et la rue de votre hôtel."
      },
      {
        "label": "Blagnac et zones aéronautiques",
        "note": "Utilisez l'adresse d'entrée du site et le contact de votre rendez-vous."
      },
      {
        "label": "Albi ou Cordes-sur-Ciel",
        "note": "Fixez le lieu de dépose accessible aux voitures."
      },
      {
        "label": "Gers et Carcassonne",
        "note": "Pour un gîte ou une cité historique, précisez la commune et l'adresse réelle."
      }
    ],
    "source": {
      "label": "Tourisme Occitanie, grandes destinations",
      "url": "https://www.tourisme-occitanie.com/destinations/incontournables/"
    }
  },
  "aeroport-marseille-provence": {
    "short": "Marseille Provence",
    "keywords": "Marseille, Aix-en-Provence, Cassis et port de croisière",
    "lead": "L'aéroport se trouve à Marignane. Les arrivées vers Aix, Marseille et les installations portuaires s'organisent selon des itinéraires distincts.",
    "tip": "Si vous embarquez, lisez la convocation de votre compagnie pour le bon terminal et l'heure limite.",
    "destinations": [
      {
        "label": "Marseille, Vieux-Port, Saint-Charles",
        "note": "Donnez l'adresse du logement ou de la gare."
      },
      {
        "label": "Aix-en-Provence",
        "note": "Distinguez gare TGV et centre-ville."
      },
      {
        "label": "Port de croisière de Marseille",
        "note": "Renseignez navire, terminal et point de dépose autorisé."
      },
      {
        "label": "Cassis / La Ciotat",
        "note": "Précisez l'hôtel ou le lieu de rendez-vous en bord de mer."
      }
    ],
    "source": {
      "label": "Provence-Alpes-Côte d’Azur Tourisme, villes et villages",
      "url": "https://provence-alpes-cotedazur.com/decouvrir/villes/"
    }
  },
  "aeroport-nice-cote-d-azur": {
    "short": "Nice Côte d’Azur",
    "keywords": "Nice, Cannes, Antibes et Monaco",
    "lead": "À Nice, une arrivée vers les hôtels de la Promenade des Anglais n'a pas les mêmes contraintes qu'un congrès à Cannes ou un déplacement vers Monaco.",
    "tip": "Pour Monaco, vérifiez la possibilité du trajet transfrontalier avec le chauffeur avant la confirmation.",
    "destinations": [
      {
        "label": "Nice et hôtels du littoral",
        "note": "Indiquez terminal et adresse de l'établissement."
      },
      {
        "label": "Cannes, Palais des Festivals",
        "note": "Précisez l'entrée et tenez compte des restrictions événementielles."
      },
      {
        "label": "Antibes / Juan-les-Pins",
        "note": "Choisissez l'adresse de l'hôtel ou du port, pas uniquement la ville."
      },
      {
        "label": "Monaco",
        "note": "Indiquez le pays et vérifiez l'éligibilité de la course."
      }
    ],
    "source": {
      "label": "Provence-Alpes-Côte d’Azur Tourisme, villes et villages",
      "url": "https://provence-alpes-cotedazur.com/decouvrir/villes/"
    }
  },
  "aeroport-de-rennes": {
    "short": "Rennes Bretagne",
    "keywords": "Rennes, Saint-Malo, Dinard et Mont-Saint-Michel",
    "lead": "L'aéroport de Rennes est un point de départ pour le centre rennais, la côte d'Émeraude et la baie du Mont-Saint-Michel. Une arrivée à l'hôtel et une excursion se préparent différemment.",
    "tip": "Au Mont-Saint-Michel, choisissez une dépose continentale autorisée et prévoyez la navette vers le village.",
    "destinations": [
      {
        "label": "Rennes centre / gare",
        "note": "Précisez la réception ou l'accès à la gare."
      },
      {
        "label": "Saint-Malo intra-muros",
        "note": "Vérifiez les rues accessibles aux voitures et le rendez-vous."
      },
      {
        "label": "Dinard, Cancale, Dinan",
        "note": "Saisissez l'adresse de votre hébergement ou de la visite."
      },
      {
        "label": "Mont-Saint-Michel",
        "note": "Précisez parkings continentaux ou hôtel, puis planifiez le retour."
      }
    ],
    "source": {
      "label": "Tourisme Bretagne, destinations et itinéraires",
      "url": "https://voyagistes.tourismebretagne.com/nos-suggestions-ditineraires/les-caps-de-bretagne-patrimoine-naturel-et-activites-outdoor/"
    }
  },
  "aeroport-de-brest-bretagne": {
    "short": "Brest Bretagne",
    "keywords": "Brest, Roscoff, Crozon et Quimper",
    "lead": "Depuis Guipavas, les voyageurs rejoignent Brest, les établissements de la rade ou les pointes du Finistère. Une traversée maritime exige une heure de présentation propre au billet.",
    "tip": "Vers la presqu'île de Crozon, prévoyez la circulation saisonnière et l'accès final au logement.",
    "destinations": [
      {
        "label": "Brest centre, gare et port",
        "note": "Demandez l'adresse exacte du terminal ou de l'établissement."
      },
      {
        "label": "Roscoff",
        "note": "Précisez la gare maritime et l'heure d'embarquement."
      },
      {
        "label": "Crozon / Camaret-sur-Mer",
        "note": "Indiquez le camping ou la résidence dans la presqu'île."
      },
      {
        "label": "Quimper",
        "note": "Pour une visite ou une correspondance, renseignez le lieu d'arrivée."
      }
    ],
    "source": {
      "label": "Tourisme Bretagne, Brest",
      "url": "https://www.tourismebretagne.com/destinations/les-10-destinations/brest-terres-oceanes/brest/"
    }
  },
  "aeroport-de-caen-carpiquet": {
    "short": "Caen Carpiquet",
    "keywords": "Caen, Bayeux, plages du Débarquement et Ouistreham",
    "lead": "Depuis Carpiquet, les voyageurs se dispersent vers Caen, le Bessin et les sites du littoral. Une journée de mémoire comporte plusieurs arrêts et ne se confond pas avec un trajet simple.",
    "tip": "Pour les plages du Débarquement, choisissez le musée, le cimetière ou le village exact avant le calcul.",
    "destinations": [
      {
        "label": "Caen et gare",
        "note": "Précisez la résidence ou la gare."
      },
      {
        "label": "Bayeux",
        "note": "Indiquez votre hôtel, le musée ou l'adresse de rendez-vous."
      },
      {
        "label": "Omaha, Juno, Sword Beach",
        "note": "Renseignez le site de visite et les heures prévues."
      },
      {
        "label": "Ouistreham",
        "note": "Pour le ferry, vérifiez le point d'embarquement et la présentation."
      }
    ],
    "source": {
      "label": "Normandie Tourisme, les territoires",
      "url": "https://www.normandie-tourisme.fr/a-propos/quelques-reperes/les-departements/"
    }
  },
  "aeroport-de-deauville-normandie": {
    "short": "Deauville Normandie",
    "keywords": "Deauville, Trouville, Honfleur et Le Havre",
    "lead": "Le trajet depuis Saint-Gatien-des-Bois peut viser la Côte Fleurie, un hôtel de bord de mer ou une correspondance portuaire sur l'autre rive de l'estuaire.",
    "tip": "Vérifiez le calendrier des événements à Deauville et les éventuels frais liés à votre itinéraire.",
    "destinations": [
      {
        "label": "Deauville / Trouville",
        "note": "Précisez la réception, l'hippodrome ou le quartier."
      },
      {
        "label": "Honfleur",
        "note": "Pour le Vieux Bassin, convenez d'une dépose accessible."
      },
      {
        "label": "Cabourg",
        "note": "Utilisez la rue du logement ou du camping."
      },
      {
        "label": "Le Havre",
        "note": "Pour un départ maritime, renseignez le terminal et l'heure limite."
      }
    ],
    "source": {
      "label": "Normandie Tourisme, les territoires",
      "url": "https://www.normandie-tourisme.fr/a-propos/quelques-reperes/les-departements/"
    }
  },
  "aeroport-de-lille": {
    "short": "Lille Lesquin",
    "keywords": "Lille, Roubaix, Lens et Arras",
    "lead": "Lesquin dessert des déplacements vers la métropole lilloise et plusieurs villes du bassin minier. Les accès gare Lille-Flandres et Lille-Europe sont distincts.",
    "tip": "Vérifiez la gare du billet, spécialement pour un train international.",
    "destinations": [
      {
        "label": "Lille centre / Euralille",
        "note": "Choisissez précisément gare Europe, Flandres ou hôtel."
      },
      {
        "label": "Roubaix / Tourcoing",
        "note": "Donnez le bâtiment, la rue et l'heure de rendez-vous."
      },
      {
        "label": "Lens",
        "note": "Précisez l'entrée du musée ou l'adresse professionnelle."
      },
      {
        "label": "Arras",
        "note": "Renseignez l'hôtel ou le lieu de visite dans la commune."
      }
    ],
    "source": {
      "label": "Hauts-de-France Tourisme, villes et patrimoine",
      "url": "https://www.tourisme-en-hautsdefrance.com/decouvrir/les-villes-des-hauts-de-france/"
    }
  },
  "aeroport-de-paris-beauvais": {
    "short": "Paris Beauvais",
    "keywords": "Paris, Beauvais, Chantilly et Amiens",
    "lead": "L'aéroport de Beauvais se trouve dans l'Oise, et non dans Paris. Comparez le trajet routier jusqu'à votre hébergement avec les navettes officielles pour votre vol.",
    "tip": "Un transfert vers Disneyland ou un autre aéroport demande une marge spécifique, pas une simple correspondance parisienne.",
    "destinations": [
      {
        "label": "Beauvais centre",
        "note": "Indiquez l'hôtel ou la gare."
      },
      {
        "label": "Paris",
        "note": "Saisissez le quartier et comparez la navette selon vos horaires."
      },
      {
        "label": "Chantilly / Senlis",
        "note": "Donnez le château ou l'entrée de l'hôtel."
      },
      {
        "label": "Amiens",
        "note": "Précisez le lieu de visite ou la résidence."
      }
    ],
    "source": {
      "label": "Hauts-de-France Tourisme, villes et patrimoine",
      "url": "https://www.tourisme-en-hautsdefrance.com/decouvrir/les-villes-des-hauts-de-france/"
    }
  },
  "aeroport-de-strasbourg": {
    "short": "Strasbourg Entzheim",
    "keywords": "Strasbourg, Obernai, Colmar et route des vins",
    "lead": "Entzheim permet de rejoindre Strasbourg, les villages d'Alsace et les propriétés viticoles. Les villages ont parfois plusieurs parkings et des rues piétonnes.",
    "tip": "Pour un marché de Noël, vérifiez les accès temporaires et convenez d'une dépose hors zone fermée.",
    "destinations": [
      {
        "label": "Strasbourg centre et gare",
        "note": "Donnez l'adresse de l'hôtel, notamment près de la Petite France."
      },
      {
        "label": "Obernai / Molsheim",
        "note": "Précisez la commune et l'établissement."
      },
      {
        "label": "Colmar",
        "note": "Vérifiez la destination et le rendez-vous accessibles."
      },
      {
        "label": "Route des vins",
        "note": "Réservez les étapes et la durée de présence souhaitée."
      }
    ],
    "source": {
      "label": "Visit Alsace, route des vins et villes",
      "url": "https://www.visit.alsace/itineraires/itineraire-semaine-en-alsace/"
    }
  },
  "aeroport-de-bale-mulhouse": {
    "short": "EuroAirport Bâle-Mulhouse",
    "keywords": "Mulhouse, Colmar, Alsace et frontière suisse",
    "lead": "L'aéroport binational est situé en France. Clarifiez le côté français ou suisse de votre rendez-vous et le pays de la destination.",
    "tip": "Pour Bâle ou un trajet transfrontalier, vérifiez l'éligibilité et les conditions du chauffeur.",
    "destinations": [
      {
        "label": "Mulhouse",
        "note": "Indiquez hôtel, gare ou musée."
      },
      {
        "label": "Saint-Louis",
        "note": "Précisez l'adresse et le pays de destination."
      },
      {
        "label": "Colmar et vignoble",
        "note": "Choisissez le village ou le domaine exact."
      },
      {
        "label": "Bâle",
        "note": "Ne présumez pas qu'un VTC français assure tous les trajets en Suisse."
      }
    ],
    "source": {
      "label": "Visit Alsace, route des vins et villes",
      "url": "https://www.visit.alsace/itineraires/itineraire-semaine-en-alsace/"
    }
  },
  "aeroport-metz-nancy-lorraine": {
    "short": "Metz Nancy Lorraine",
    "keywords": "Metz, Nancy, Pont-à-Mousson et Vosges",
    "lead": "Lorraine Airport se trouve entre les deux agglomérations. Il faut distinguer Metz-Ville, Nancy-Ville et la gare Lorraine TGV pour une correspondance.",
    "tip": "Pour un séjour thermal ou en montagne, fournissez l'établissement précis et les bagages.",
    "destinations": [
      {
        "label": "Metz",
        "note": "Sélectionnez la gare, le centre ou l'entreprise."
      },
      {
        "label": "Nancy",
        "note": "Précisez la réception ou le quartier de la place Stanislas."
      },
      {
        "label": "Lorraine TGV / Pont-à-Mousson",
        "note": "Vérifiez la station sur le billet."
      },
      {
        "label": "Vosges",
        "note": "Donnez l'hôtel, le chalet et l'accès routier."
      }
    ],
    "source": {
      "label": "Explore Grand Est, Lorraine",
      "url": "https://www.explore-grandest.com/lorraine/"
    }
  },
  "aeroport-de-dole-jura": {
    "short": "Dole Jura",
    "keywords": "Dole, Arbois, Salins et Arc-et-Senans",
    "lead": "Depuis Dole, la route peut mener au centre ancien ou au vignoble jurassien. Les hébergements ruraux et les salines nécessitent de préciser la commune.",
    "tip": "Pour les dégustations, réservez une heure de reprise ou demandez les conditions d'une voiture à disposition.",
    "destinations": [
      {
        "label": "Dole centre",
        "note": "Indiquez hôtel ou gare."
      },
      {
        "label": "Arbois et Poligny",
        "note": "Saisissez le domaine ou le lieu de dégustation."
      },
      {
        "label": "Salins-les-Bains",
        "note": "Précisez l'établissement thermal ou l'hébergement."
      },
      {
        "label": "Arc-et-Senans",
        "note": "Donnez l'entrée de la saline royale ou le rendez-vous."
      }
    ],
    "source": {
      "label": "Jura Tourisme, pays de Dole et Val d’Amour",
      "url": "https://www.jura-tourism.com/essentiel-du-jura/situation-et-territoires/pays-de-dole-et-val-damour/"
    }
  },
  "aeroport-de-tours-val-de-loire": {
    "short": "Tours Val de Loire",
    "keywords": "Tours, Amboise, Chenonceau et Chambord",
    "lead": "Le centre de Tours et les châteaux s'étendent sur plusieurs directions. Préparez un transfert vers une entrée précise et une excursion séparée si plusieurs visites sont prévues.",
    "tip": "Distinguez gare de Tours et Saint-Pierre-des-Corps, notamment en correspondance ferroviaire.",
    "destinations": [
      {
        "label": "Tours centre / Saint-Pierre-des-Corps",
        "note": "Vérifiez la gare ou l'hôtel figurant dans votre confirmation."
      },
      {
        "label": "Amboise et Clos Lucé",
        "note": "Précisez l'entrée ou l'hôtel du centre."
      },
      {
        "label": "Chenonceau / Azay-le-Rideau",
        "note": "Indiquez le monument et le créneau de visite."
      },
      {
        "label": "Chambord et Blois",
        "note": "Planifiez les horaires de retour, surtout après une visite longue."
      }
    ],
    "source": {
      "label": "Val de Loire France, châteaux",
      "url": "https://www.valdeloire-france.com/decouvrir/les-chateaux-de-la-loire/"
    }
  },
  "aeroport-grenoble-alpes-isere": {
    "short": "Grenoble Alpes Isère",
    "keywords": "Grenoble, Alpe d’Huez, Les Deux Alpes et Vercors",
    "lead": "L'aéroport n'est pas dans le centre de Grenoble. L'arrivée vers les stations de l'Oisans ou du Vercors nécessite de calculer le dernier tronçon de route.",
    "tip": "Précisez l'altitude, le chalet et les skis ; vérifiez les conditions de route hivernales.",
    "destinations": [
      {
        "label": "Grenoble / Europole",
        "note": "Donnez l'adresse de la résidence ou du rendez-vous."
      },
      {
        "label": "Alpe d'Huez",
        "note": "Indiquez le quartier ou l'accès au chalet."
      },
      {
        "label": "Les Deux Alpes",
        "note": "Vérifiez le bâtiment et le nombre de housses de ski."
      },
      {
        "label": "Villard-de-Lans / Vercors",
        "note": "Précisez la station ou le village exact."
      }
    ],
    "source": {
      "label": "France Montagnes, accès aux stations",
      "url": "https://www.france-montagnes.com/experiences/comment-acceder-aux-stations-francaises/"
    }
  },
  "aeroport-de-chambery": {
    "short": "Chambéry Savoie",
    "keywords": "Chambéry, Aix-les-Bains, Tarentaise et stations",
    "lead": "Chambéry est une porte d'entrée des vacances alpines. Les villages d'une même station peuvent être éloignés ; une adresse de résidence est nécessaire.",
    "tip": "En période neigeuse, calculez le départ depuis le chalet, résistez aux estimations de temps trop optimistes et vérifiez l'équipement du véhicule.",
    "destinations": [
      {
        "label": "Chambéry et Aix-les-Bains",
        "note": "Distinguez hôtel, gare et établissement thermal."
      },
      {
        "label": "Courchevel / Méribel",
        "note": "Précisez le village et l'altitude."
      },
      {
        "label": "La Plagne / Les Arcs",
        "note": "Indiquez l'adresse complète de la résidence."
      },
      {
        "label": "Val Thorens / Les Menuires",
        "note": "Préparez les skis, les sièges enfants et une marge de circulation."
      }
    ],
    "source": {
      "label": "France Montagnes, accès aux stations",
      "url": "https://www.france-montagnes.com/experiences/comment-acceder-aux-stations-francaises/"
    }
  },
  "aeroport-clermont-ferrand-auvergne": {
    "short": "Clermont-Ferrand Auvergne",
    "keywords": "Clermont-Ferrand, Vulcania, Mont-Dore et Vichy",
    "lead": "Depuis Aulnat, les trajets vers les hôtels de Clermont et vers le Massif central se préparent selon des accès distincts. Ne confondez pas site de visite et commune de séjour.",
    "tip": "Pour un parc d'activités ou une journée volcanique, définissez la fin de votre visite et le point de reprise.",
    "destinations": [
      {
        "label": "Clermont-Ferrand",
        "note": "Précisez le quartier ou l'entrée de l'entreprise."
      },
      {
        "label": "Vulcania / Chaîne des Puys",
        "note": "Indiquez le site et le point de rendez-vous prévu."
      },
      {
        "label": "Le Mont-Dore / Super-Besse",
        "note": "Vérifiez l'accès à votre résidence et les équipements d'hiver."
      },
      {
        "label": "Vichy",
        "note": "Donnez l'établissement thermal ou l'adresse de l'hôtel."
      }
    ],
    "source": {
      "label": "Auvergne-Rhône-Alpes Tourisme, escapades en famille",
      "url": "https://www.inauvergnerhonealpes.com/nos-thematiques-phares/famille/"
    }
  },
  "aeroport-biarritz-pays-basque": {
    "short": "Biarritz Pays Basque",
    "keywords": "Biarritz, Bayonne, Saint-Jean-de-Luz et Hendaye",
    "lead": "Les transferts vers le littoral basque varient selon le logement, les plages et le trafic d'été. Pour le surf, indiquez la taille du matériel transporté.",
    "tip": "Si vous traversez la frontière espagnole, vérifiez la possibilité du trajet avant réservation.",
    "destinations": [
      {
        "label": "Biarritz",
        "note": "Précisez hôtel, centre ou plage."
      },
      {
        "label": "Bayonne / Anglet",
        "note": "Donnez l'entrée de l'hébergement, particulièrement pendant les fêtes."
      },
      {
        "label": "Saint-Jean-de-Luz",
        "note": "Saisissez la rue exacte ou le port."
      },
      {
        "label": "Hendaye",
        "note": "Vérifiez si votre destination est en France ou en Espagne."
      }
    ],
    "source": {
      "label": "Comité régional du tourisme Nouvelle-Aquitaine, destinations",
      "url": "https://trade.visit-nouvelle-aquitaine.com/fr/nos-destinations/"
    }
  },
  "aeroport-la-rochelle-ile-de-re": {
    "short": "La Rochelle Île de Ré",
    "keywords": "La Rochelle, île de Ré, Rochefort et Vendée",
    "lead": "À La Rochelle, une destination sur l'île de Ré suppose le franchissement du pont. Les hôtels du centre historique et les villages de l'île n'ont pas le même trajet.",
    "tip": "Précisez le village de l'île et vérifiez les frais routiers et l'heure de retour avant votre demande.",
    "destinations": [
      {
        "label": "La Rochelle Vieux-Port / gare",
        "note": "Indiquez le côté gare ou l'établissement."
      },
      {
        "label": "Île de Ré",
        "note": "Choisissez Saint-Martin, La Flotte, Ars ou votre résidence."
      },
      {
        "label": "Rochefort",
        "note": "Donnez l'adresse de visite ou d'hébergement."
      },
      {
        "label": "Sud Vendée / Marais poitevin",
        "note": "Précisez le gîte ou camping et la commune."
      }
    ],
    "source": {
      "label": "Comité régional du tourisme Nouvelle-Aquitaine, destinations",
      "url": "https://trade.visit-nouvelle-aquitaine.com/fr/nos-destinations/"
    }
  },
  "aeroport-de-limoges": {
    "short": "Limoges Bellegarde",
    "keywords": "Limoges, Oradour-sur-Glane et Dordogne",
    "lead": "Pour Limoges, un trajet peut mener à la gare des Bénédictins, un atelier porcelainier ou un hébergement dans le Limousin. Utilisez l'adresse complète pour les zones rurales.",
    "tip": "Pour une visite de manufacture, vérifiez les horaires d'accueil et le lieu de reprise.",
    "destinations": [
      {
        "label": "Limoges centre / gare",
        "note": "Précisez l'hôtel ou la gare."
      },
      {
        "label": "Manufactures et ateliers de porcelaine",
        "note": "Renseignez l'adresse exacte du site."
      },
      {
        "label": "Oradour-sur-Glane",
        "note": "Donnez le centre d'accueil ou votre lieu de rendez-vous."
      },
      {
        "label": "Campagne limousine / Dordogne",
        "note": "Indiquez la commune, le hameau et l'adresse du gîte."
      }
    ],
    "source": {
      "label": "Destination Limoges, porcelaine et savoir-faire",
      "url": "https://www.destination-limoges.com/la-destination/savoir-faire/porcelaine-de-limoges/"
    }
  },
  "aeroport-pau-pyrenees": {
    "short": "Pau Pyrénées",
    "keywords": "Pau, Jurançon, Oloron et vallées béarnaises",
    "lead": "Depuis Uzein, les déplacements vers Pau et le Béarn peuvent se prolonger vers des hébergements en vallée ou les stations pyrénéennes. Précisez l'adresse et les équipements de montagne.",
    "tip": "Vers la vallée d'Ossau ou d'Aspe, prévoyez une marge adaptée à la météo et aux routes de montagne.",
    "destinations": [
      {
        "label": "Pau et Palais Beaumont",
        "note": "Indiquez votre hôtel ou l'accueil du congrès."
      },
      {
        "label": "Jurançon",
        "note": "Précisez le domaine et l'horaire de visite."
      },
      {
        "label": "Oloron-Sainte-Marie",
        "note": "Donnez le logement ou la gare."
      },
      {
        "label": "Vallée d'Ossau / Aspe",
        "note": "Communiquez la résidence ou le point accessible au véhicule."
      }
    ],
    "source": {
      "label": "Pau Pyrénées Tourisme, Béarn",
      "url": "https://www.tourismepau.com/decouvrir/pau-bien-plus-que-ce-que-vous-attendiez/bearn/"
    }
  },
  "aeroport-bergerac-dordogne-perigord": {
    "short": "Bergerac Dordogne Périgord",
    "keywords": "Bergerac, Monbazillac, Sarlat et villages du Périgord",
    "lead": "Les gîtes et châteaux du Périgord sont répartis dans de nombreuses petites communes. Une adresse complète et un contact sur place sont utiles en cas d'accès rural.",
    "tip": "Pour plusieurs visites de vignobles ou de sites préhistoriques, définissez les arrêts et conditions de reprise.",
    "destinations": [
      {
        "label": "Bergerac",
        "note": "Précisez hôtel ou gare."
      },
      {
        "label": "Monbazillac",
        "note": "Indiquez le château ou le domaine exact."
      },
      {
        "label": "Sarlat-la-Canéda",
        "note": "Vérifiez les accès au centre ancien."
      },
      {
        "label": "Vallée de la Dordogne",
        "note": "Renseignez la commune et les instructions de réception de votre gîte."
      }
    ],
    "source": {
      "label": "Comité régional du tourisme Nouvelle-Aquitaine, destinations",
      "url": "https://trade.visit-nouvelle-aquitaine.com/fr/nos-destinations/"
    }
  },
  "aeroport-montpellier-mediterranee": {
    "short": "Montpellier Méditerranée",
    "keywords": "Montpellier, Palavas, La Grande-Motte et Sète",
    "lead": "L'aéroport est proche du littoral. Les trajets vers les deux gares de Montpellier et vers les stations balnéaires ne sont pas interchangeables.",
    "tip": "Pour un séjour en camping, vérifiez le créneau d'arrivée et le point de dépose à la réception.",
    "destinations": [
      {
        "label": "Montpellier centre et Saint-Roch",
        "note": "Donnez l'adresse précise ou la gare."
      },
      {
        "label": "Montpellier Sud de France",
        "note": "Vérifiez que le billet indique cette gare TGV."
      },
      {
        "label": "Palavas / La Grande-Motte",
        "note": "Précisez camping, résidence ou hôtel."
      },
      {
        "label": "Sète",
        "note": "Indiquez le port, la gare ou l'hébergement."
      }
    ],
    "source": {
      "label": "Tourisme Occitanie, littoral méditerranéen",
      "url": "https://www.tourisme-occitanie.com/destinations/nos-4-univers/mediterranee-occitanie/plages-ports-de-plaisance-occitanie/"
    }
  },
  "aeroport-tarbes-lourdes-pyrenees": {
    "short": "Tarbes Lourdes Pyrénées",
    "keywords": "Lourdes, Tarbes, Cauterets et Gavarnie",
    "lead": "Un déplacement vers Lourdes peut viser un pèlerinage, un hôtel ou un lieu médical. Les séjours en montagne exigent d'autres contraintes de bagages et d'accès.",
    "tip": "Si vous voyagez avec des besoins de mobilité spécifiques, vérifiez les équipements réellement proposés avant la course.",
    "destinations": [
      {
        "label": "Lourdes / sanctuaires",
        "note": "Précisez l'entrée accessible ou l'hôtel."
      },
      {
        "label": "Tarbes",
        "note": "Renseignez gare, résidence ou rendez-vous."
      },
      {
        "label": "Cauterets",
        "note": "Donnez le chalet et les bagages de montagne."
      },
      {
        "label": "Gavarnie / Luz-Saint-Sauveur",
        "note": "Planifiez l'accès et les conditions météo."
      }
    ],
    "source": {
      "label": "Tourisme Occitanie, grandes destinations",
      "url": "https://www.tourisme-occitanie.com/destinations/incontournables/"
    }
  },
  "aeroport-de-carcassonne": {
    "short": "Carcassonne",
    "keywords": "Cité de Carcassonne, canal du Midi, Narbonne et Limoux",
    "lead": "La Cité fortifiée n'est pas toujours accessible en voiture jusqu'à l'hôtel. Prévoyez une dépose autorisée et le trajet piéton final.",
    "tip": "Pour un séjour en péniche, demandez la commune, le port ou le point de rencontre de la loueur.",
    "destinations": [
      {
        "label": "Cité médiévale / Bastide",
        "note": "Précisez laquelle des deux zones correspond à votre destination."
      },
      {
        "label": "Canal du Midi",
        "note": "Indiquez le port ou la base nautique."
      },
      {
        "label": "Narbonne",
        "note": "Saisissez résidence, gare ou adresse professionnelle."
      },
      {
        "label": "Limoux et vignobles",
        "note": "Indiquez domaine, hameau et créneau de visite."
      }
    ],
    "source": {
      "label": "Tourisme Occitanie, grandes destinations",
      "url": "https://www.tourisme-occitanie.com/destinations/incontournables/"
    }
  },
  "aeroport-de-perpignan": {
    "short": "Perpignan Rivesaltes",
    "keywords": "Perpignan, Collioure, Argelès et Pyrénées",
    "lead": "Depuis Rivesaltes, les voyageurs gagnent la Côte Vermeille, les campings de bord de mer ou les reliefs. Le transport des vélos et grandes valises doit être précisé.",
    "tip": "Vers la frontière, vérifiez le pays de destination et l'éligibilité du chauffeur.",
    "destinations": [
      {
        "label": "Perpignan centre / gare",
        "note": "Saisissez l'adresse et le point de rencontre."
      },
      {
        "label": "Collioure",
        "note": "Précisez hôtel ou dépose accessible au centre."
      },
      {
        "label": "Argelès-sur-Mer",
        "note": "Donnez le nom et l'adresse du camping."
      },
      {
        "label": "Pyrénées catalanes",
        "note": "Précisez la station et l'adresse de séjour."
      }
    ],
    "source": {
      "label": "Tourisme Occitanie, littoral méditerranéen",
      "url": "https://www.tourisme-occitanie.com/destinations/nos-4-univers/mediterranee-occitanie/plages-ports-de-plaisance-occitanie/"
    }
  },
  "aeroport-de-beziers": {
    "short": "Béziers Cap d’Agde",
    "keywords": "Cap d’Agde, Vias, Valras et Béziers",
    "lead": "La zone de Béziers comprend de nombreuses résidences balnéaires et campings. Le nom commercial seul peut renvoyer à plusieurs établissements.",
    "tip": "Pour un séjour d'été, confirmez l'heure de remise des clés et le rendez-vous retour à la réception.",
    "destinations": [
      {
        "label": "Béziers centre / gare",
        "note": "Précisez l'adresse du séjour."
      },
      {
        "label": "Cap d'Agde",
        "note": "Indiquez résidence, port ou quartier."
      },
      {
        "label": "Vias et Portiragnes",
        "note": "Donnez l'entrée contrôlée du camping."
      },
      {
        "label": "Valras-Plage",
        "note": "Renseignez rue et établissement exacts."
      }
    ],
    "source": {
      "label": "Tourisme Occitanie, littoral méditerranéen",
      "url": "https://www.tourisme-occitanie.com/destinations/nos-4-univers/mediterranee-occitanie/plages-ports-de-plaisance-occitanie/"
    }
  },
  "aeroport-de-nimes": {
    "short": "Nîmes Alès Camargue",
    "keywords": "Nîmes, Pont du Gard, Uzès et Camargue",
    "lead": "Depuis Garons, l'itinéraire diverge entre la ville romaine, les villages du Gard et la Camargue. Prévoyez un point de rendez-vous adapté aux sites touristiques.",
    "tip": "Distinguez Nîmes centre de Nîmes Pont-du-Gard lorsque vous avez un train.",
    "destinations": [
      {
        "label": "Nîmes / arènes",
        "note": "Précisez hôtel, gare ou entrée accessible."
      },
      {
        "label": "Pont du Gard",
        "note": "Vérifiez rive et accès de visite."
      },
      {
        "label": "Uzès",
        "note": "Donnez l'adresse de l'hébergement ou du rendez-vous."
      },
      {
        "label": "Aigues-Mortes / Camargue",
        "note": "Indiquez l'entrée de votre résidence ou de la visite."
      }
    ],
    "source": {
      "label": "Tourisme Occitanie, grandes destinations",
      "url": "https://www.tourisme-occitanie.com/destinations/incontournables/"
    }
  },
  "aeroport-toulon-hyeres": {
    "short": "Toulon Hyères",
    "keywords": "Hyères, Toulon, Giens et Saint-Tropez",
    "lead": "Le littoral varois se rejoint à partir d'Hyères, avec des trajets de longueurs différentes selon la presqu'île, le port ou le golfe. Précisez les correspondances maritimes.",
    "tip": "Pour Porquerolles ou Port-Cros, choisissez l'embarcadère indiqué sur le billet et réservez le bateau séparément.",
    "destinations": [
      {
        "label": "Hyères et Giens",
        "note": "Indiquez résidence ou embarcadère."
      },
      {
        "label": "Toulon centre et port",
        "note": "Vérifiez le lieu de départ indiqué sur le billet."
      },
      {
        "label": "Le Lavandou / Bormes-les-Mimosas",
        "note": "Donnez l'adresse de votre hébergement."
      },
      {
        "label": "Saint-Tropez",
        "note": "Prévoyez une durée de trajet adaptée au trafic saisonnier."
      }
    ],
    "source": {
      "label": "Provence-Alpes-Côte d’Azur Tourisme, villes et villages",
      "url": "https://provence-alpes-cotedazur.com/decouvrir/villes/"
    }
  },
  "aeroport-avignon-provence": {
    "short": "Avignon Provence",
    "keywords": "Avignon, Luberon, Alpilles et Châteauneuf-du-Pape",
    "lead": "Depuis l'aéroport d'Avignon, le transfert peut viser les hôtels intra-muros, les villages du Luberon ou une propriété viticole. Le prix dépend de l'adresse finale.",
    "tip": "Distinguez Avignon TGV et Avignon Centre ; en festival, privilégiez un point de dépose autorisé.",
    "destinations": [
      {
        "label": "Avignon intra-muros",
        "note": "Précisez adresse ou accès hors remparts."
      },
      {
        "label": "Gordes / Roussillon",
        "note": "Choisissez le village et le parking de rendez-vous."
      },
      {
        "label": "Saint-Rémy-de-Provence / Alpilles",
        "note": "Donnez le mas, l'hôtel ou la visite."
      },
      {
        "label": "Châteauneuf-du-Pape",
        "note": "Indiquez le domaine et le créneau de dégustation."
      }
    ],
    "source": {
      "label": "Provence-Alpes-Côte d’Azur Tourisme, villes et villages",
      "url": "https://provence-alpes-cotedazur.com/decouvrir/villes/"
    }
  },
  "aeroport-d-ajaccio-napoleon-bonaparte": {
    "short": "Ajaccio Napoléon Bonaparte",
    "keywords": "Ajaccio, Porticcio, Propriano et Piana",
    "lead": "En Corse, la durée de route dépend du relief et des accès locaux. Depuis Ajaccio, les hôtels du golfe et les résidences de la côte ouest se préparent séparément.",
    "tip": "Pour les villages et calanques, vérifiez les limitations d'accès et choisissez un point de rencontre sûr.",
    "destinations": [
      {
        "label": "Ajaccio centre et port",
        "note": "Précisez le quai ou l'adresse de réception."
      },
      {
        "label": "Porticcio",
        "note": "Donnez l'hôtel ou la résidence."
      },
      {
        "label": "Propriano",
        "note": "Indiquez le logement ou point de départ maritime."
      },
      {
        "label": "Piana / Porto",
        "note": "Prévoyez une marge pour les routes sinueuses."
      }
    ],
    "source": {
      "label": "Agence du tourisme de la Corse, destinations",
      "url": "https://www.visit-corsica.com/fr/La-destination-Corse"
    }
  },
  "aeroport-de-bastia-poretta": {
    "short": "Bastia Poretta",
    "keywords": "Bastia, Saint-Florent, Cap Corse et côte orientale",
    "lead": "Poretta se situe au sud de Bastia. La direction de Saint-Florent et celle du Cap Corse diffèrent : choisissez l'adresse finale avant chaque estimation.",
    "tip": "Pour un ferry, indiquez le port exact, l'heure de présentation et la correspondance avec votre avion.",
    "destinations": [
      {
        "label": "Bastia et port",
        "note": "Précisez le quai, gare maritime ou hôtel."
      },
      {
        "label": "Saint-Florent",
        "note": "Donnez la réception ou le port."
      },
      {
        "label": "Cap Corse",
        "note": "Saisissez le village et le lieu accessible à la voiture."
      },
      {
        "label": "Côte orientale",
        "note": "Indiquez la commune et le camping ou la résidence."
      }
    ],
    "source": {
      "label": "Agence du tourisme de la Corse, destinations",
      "url": "https://www.visit-corsica.com/fr/La-destination-Corse"
    }
  },
  "aeroport-de-calvi": {
    "short": "Calvi Sainte-Catherine",
    "keywords": "Calvi, Île-Rousse, Balagne et Galéria",
    "lead": "En Balagne, un trajet vers la citadelle de Calvi diffère d'une montée vers les villages. Les résidences et gîtes doivent être distingués des centres-villes.",
    "tip": "Pour un village perché, vérifiez l'accès au logement et convenez d'un stationnement de rencontre.",
    "destinations": [
      {
        "label": "Calvi centre / marina",
        "note": "Précisez l'hôtel ou le port."
      },
      {
        "label": "L'Île-Rousse",
        "note": "Donnez le terminal de bateau ou l'hébergement."
      },
      {
        "label": "Pigna / Sant'Antonino",
        "note": "Renseignez le village, le parking et le contact."
      },
      {
        "label": "Galéria",
        "note": "Organisez le retour et les équipements de randonnée."
      }
    ],
    "source": {
      "label": "Agence du tourisme de la Corse, destinations",
      "url": "https://www.visit-corsica.com/fr/La-destination-Corse"
    }
  },
  "aeroport-de-figari": {
    "short": "Figari Sud Corse",
    "keywords": "Porto-Vecchio, Bonifacio, Palombaggia et Bavella",
    "lead": "L'aéroport de Figari sert des arrivées dispersées entre l'extrême sud de l'île, les plages et les villages de montagne. Une adresse détaillée évite de calculer vers la mauvaise baie.",
    "tip": "Pour les séjours estivaux, vérifiez l'accès à la résidence et planifiez le retour tôt en tenant compte du trafic.",
    "destinations": [
      {
        "label": "Porto-Vecchio",
        "note": "Indiquez la réception de votre hôtel ou résidence."
      },
      {
        "label": "Bonifacio",
        "note": "Précisez le port ou le point de dépose autorisé."
      },
      {
        "label": "Palombaggia / Santa Giulia",
        "note": "Donnez l'adresse réelle de l'hébergement."
      },
      {
        "label": "Zonza / Bavella",
        "note": "Précisez le village, l'équipement et le retour."
      }
    ],
    "source": {
      "label": "Agence du tourisme de la Corse, destinations",
      "url": "https://www.visit-corsica.com/fr/La-destination-Corse"
    }
  }
};
export function regionalAirportPath(slug:string):string|null{
 if(slug==="aeroport-nantes-atlantique")return NANTES_HOTEL_TRANSFERS;
 return Object.hasOwn(REGIONAL_AIRPORT_CONTENT,slug)?`${AIRPORT_TRANSFERS}/${slug.replace(/^aeroport-/,"")}`:null;
}
export const REGIONAL_AIRPORT_PATHS=TRANSPORT_HUBS.filter(h=>h.kind==="aeroport"&&Object.hasOwn(REGIONAL_AIRPORT_CONTENT,h.slug)).map(h=>regionalAirportPath(h.slug)!);
export function regionalAirportBySegment(segment:string){
 const slug=`aeroport-${segment}`;
 const profile=REGIONAL_AIRPORT_CONTENT[slug];
 const hub=TRANSPORT_HUBS.find(h=>h.slug===slug&&h.kind==="aeroport");
 return profile&&hub?{profile,hub,path:regionalAirportPath(slug)!}:null;
}
