/** Conseils rédigés pour les destinations du répertoire, à partir de leurs repères et lieux déjà documentés.
 * Les conseils portent sur la préparation du trajet, non sur la disponibilité ou les tarifs d'un chauffeur.
 * Pas de date de relecture de source inventée ni de durée fixe. */
export type TravelAdvice = { title: string; text: string };
export const DEPARTMENT_TRAVEL_ADVICE: Record<string, TravelAdvice> = {
  "01": {"title":"Pays de Gex ou Dombes : deux arrivées différentes","text":"Pour rejoindre le Parc des Oiseaux à Villars-les-Dombes, regardez le train vers Bourg-en-Bresse plutôt qu'un vol à Genève. Pour un rendez-vous côté Pays de Gex, précisez si la voiture doit franchir la frontière suisse et demandez les conditions avant de confirmer."},
  "02": {"title":"Des visites dispersées dans l'Aisne","text":"Pour une journée entre la Cité internationale de la langue française de Villers-Cotterêts et le Familistère de Guise, préparez un itinéraire avec plusieurs arrêts et une heure de retour. Un simple billet de train vers Laon ne règle pas les déplacements entre ces sites."},
  "03": {"title":"Une cure ou une visite dans l'Allier","text":"À Vichy, indiquez le nom de la résidence thermale, et non uniquement celui de l'établissement de soins. Pour Le Pal ou une visite à Moulins, comparez le point de départ ferroviaire et le trajet final, surtout si toute la famille voyage."},
  "04": {"title":"Du train aux villages du Verdon","text":"À Moustiers-Sainte-Marie, donnez l'adresse accessible de votre hébergement. Si vous continuez vers Gréoux-les-Bains ou Pra Loup, prévoyez un trajet distinct : ces destinations ne correspondent pas au même séjour."},
  "05": {"title":"Une voiture avec skis dans les Hautes-Alpes","text":"Pour un départ de Gap ou Briançon vers Serre Chevalier, Vars ou Serre-Ponçon, indiquez le nombre de skieurs et la longueur des housses. Vérifiez avec le conducteur l'équipement hivernal et le point de dépose de votre chalet."},
  "06": {"title":"Congrès à Cannes et rendez-vous à Sophia Antipolis","text":"Séparez l'aller au Palais des Festivals d'un déplacement vers votre entreprise à Valbonne. À l'aéroport de Nice, indiquez votre terminal et votre heure réelle d'arrivée ; au retour, choisissez un point de prise en charge compatible avec les restrictions du congrès."},
  "07": {"title":"Organiser une visite des gorges de l'Ardèche","text":"Pour Chauvet 2 et le Pont d'Arc, ne vous contentez pas d'indiquer Vallon-Pont-d'Arc : ces arrêts doivent être distingués. Un retour réservé à une heure convenue depuis le site peut être utile lorsque vous arrivez en train dans la Drôme."},
  "08": {"title":"Une excursion dans la vallée de la Meuse","text":"Si votre séjour associe Sedan et Fumay, comparez une prise en charge à chaque gare avec une voiture gardée entre les étapes. Fixez la fin de la visite au château avant de demander le trajet suivant."},
  "09": {"title":"Du train aux thermes et à la montagne","text":"Pour Ax-les-Thermes, indiquez si vous allez en ville, à votre hébergement ou vers la station. Pour Montségur, renseignez plutôt l'accès routier du site ; en cas de neige, ne calculez pas l'heure de retour sur la seule distance."},
  "10": {"title":"Magasins d'usine ou séjour autour de Troyes","text":"En sortant de la gare de Troyes, vérifiez l'adresse du magasin d'usine si votre destination est Pont-Sainte-Marie. Pour le lac d'Orient ou Nigloland, prévoyez aussi le retour avec les achats ou les bagages de la journée."},
  "11": {"title":"Carcassonne et le littoral de l'Aude","text":"Pour rejoindre la cité de Carcassonne, distinguez l'entrée de la ville fortifiée de votre hôtel en ville basse. Un séjour à Gruissan après une arrivée à Narbonne nécessite un autre point de rendez-vous : indiquez la résidence ou le port."},
  "12": {"title":"Entre Rodez, Conques et le sud de l'Aveyron","text":"Si vous combinez musée Soulages et visite de Conques, prévoyez les heures d'ouverture avant de réserver une voiture pour plusieurs étapes. Un déplacement vers Millau ou Roquefort mérite un itinéraire séparé selon votre arrivée."},
  "13": {"title":"Marseille, port et Aix : éviter la confusion","text":"Pour une croisière au départ de Marseille, donnez le navire et le terminal figurant sur votre convocation. Pour un rendez-vous à Aix, vérifiez d'abord si votre billet indique la gare du centre ou Aix TGV : ce détail change le trajet."},
  "14": {"title":"Les plages du Débarquement et la Côte fleurie","text":"Une visite du cimetière américain à Colleville-sur-Mer et un rendez-vous à Deauville demandent des trajets différents. Pour un circuit historique au départ de Bayeux ou Caen, communiquez les sites et les heures auxquelles vous souhaitez être repris."},
  "15": {"title":"Une arrivée au Lioran ou dans les villages du Cantal","text":"Depuis Aurillac, distinguez un transfert vers la station du Lioran d'une excursion à Salers ou Chaudes-Aigues. Les bagages de ski et le lieu exact de l'hébergement peuvent déterminer le véhicule et la marge retenue."},
  "16": {"title":"Visiter Cognac à partir d'Angoulême","text":"Si vous prenez le train TGV à Angoulême pour une visite d'une maison de cognac, notez l'heure de la réservation de visite. Donnez le nom de la maison et son adresse : votre retour doit être prévu indépendamment du train d'arrivée."},
  "17": {"title":"Rejoindre Ré, Oléron ou La Rochelle","text":"Précisez la commune de votre hébergement sur l'île avant d'estimer votre voiture. Depuis la gare de La Rochelle, un trajet jusqu'à Saint-Martin-de-Ré demande de vérifier le péage ; une visite à La Palmyre part dans une autre direction."},
  "18": {"title":"Du train aux vignobles du Cher","text":"Pour une dégustation à Sancerre, indiquez le domaine et la commune, puis prévoyez le retour à Bourges ou Vierzon. Si vous visitez Noirlac, fixez votre heure de départ au lieu de réserver seulement l'aller."},
  "19": {"title":"Une journée autour de Brive et Tulle","text":"Pour les villages de Turenne et Collonges-la-Rouge, comparez une arrivée à Brive avec votre train prévu pour Tulle. Si plusieurs visites sont prévues, communiquez les étapes et la durée de chacune afin de savoir si une mise à disposition est pertinente."},
  "2A": {"title":"Figari, Ajaccio et les routes du sud corse","text":"Pour un séjour à Palombaggia ou Bonifacio, comparez l'arrivée à Figari avec Ajaccio en tenant compte du dernier trajet routier. Précisez l'hôtel, la plage ou le port, et demandez comment organiser le retour si vous partez en bateau."},
  "2B": {"title":"Bastia, Balagne et Corte","text":"Si votre bateau accoste à Bastia, distinguez la gare maritime du terminal de l'aéroport à Lucciana. Pour Calvi ou Patrimonio, indiquez si votre rendez-vous est à la citadelle, à l'hébergement ou dans un domaine viticole."},
  "21": {"title":"Choisir son départ pour la route des vins","text":"Pour une visite du Clos de Vougeot suivie des Hospices de Beaune, communiquez les rendez-vous de dégustation. Une arrivée à Dijon ne signifie pas que chaque étape se trouve en ville ; prévoyez les déplacements et le retour."},
  "22": {"title":"De la gare à la côte bretonne","text":"Pour une traversée vers Bréhat, inscrivez l'embarcadère de Ploubazlanec et l'heure du bateau. Pour Perros-Guirec, utilisez l'adresse de l'hôtel ou de la plage plutôt que la seule mention de la Côte de Granit rose."},
  "23": {"title":"Les dernières étapes routières de la Creuse","text":"Un séjour au lac de Vassivière et une visite à Aubusson ne s'organisent pas depuis le même arrêt de train par défaut. Comparez les gares selon votre destination, puis prévoyez une heure de reprise pour le retour."},
  "24": {"title":"Un séjour dans le Périgord","text":"Utilisez Montignac-Lascaux comme destination pour la grotte, et Sarlat pour un séjour en ville. Si vous voulez rejoindre plusieurs châteaux de la Dordogne, réservez en tenant compte des créneaux de visite et de l'adresse de chaque entrée."},
  "25": {"title":"Bien choisir la gare du Doubs","text":"À Besançon, regardez la gare exacte sur le billet pour éviter une attente aux Auxons alors que vous descendez à Viotte. Pour Métabief, donnez le nom du chalet ou de la résidence et la quantité de matériel de ski."},
  "26": {"title":"Valence et les destinations de la Drôme","text":"Pour le Palais idéal à Hauterives ou le château de Grignan, réfléchissez au trajet depuis la gare correspondant à votre train. Si vous faites halte à Tain-l'Hermitage, précisez l'adresse et l'heure de dégustation."},
  "27": {"title":"Giverny et la vallée de la Seine","text":"Pour la maison de Monet, préparez le trajet entre Vernon-Giverny et votre entrée de visite. Si Château-Gaillard fait partie de la journée, indiquez séparément le lieu et l'heure de reprise afin de ne pas perdre votre train retour."},
  "28": {"title":"Chartres et les châteaux d'Eure-et-Loir","text":"Une visite de la cathédrale peut se faire depuis la gare de Chartres ; pour Maintenon, Anet ou Châteaudun, comparez les gares et la route qui restent à parcourir. Réservez les étapes en fonction de vos horaires de visite."},
  "29": {"title":"Brest ou Quimper selon votre destination","text":"Pour Roscoff, indiquez l'heure de départ du bateau si vous rejoignez la gare maritime. Pour la Pointe du Raz ou Concarneau, comparez votre arrivée ferroviaire à Quimper avec l'avion à Brest, en fonction de votre hébergement."},
  "30": {"title":"Nîmes et les accès du Pont du Gard","text":"Le choix entre Nîmes-Centre et Nîmes-Pont-du-Gard est important si votre journée commence aux Arènes. Pour le Pont du Gard, précisez l'entrée et le côté où vous voudrez retrouver la voiture après la visite."},
  "31": {"title":"Déplacements professionnels autour de Toulouse","text":"Pour Aeroscopia à Blagnac ou le parc MEETT à Aussonne, renseignez le site exact. Un passager qui arrive à Toulouse-Matabiau pour un congrès n'a pas le même point de rendez-vous qu'un passager débarquant à Blagnac."},
  "32": {"title":"Un rendez-vous à Marciac ou Nogaro","text":"Pour un festival rural à Marciac, convenez avant la soirée d'un endroit accessible à la voiture après le spectacle. Pour le circuit de Nogaro, communiquez le portail indiqué par l'organisateur et votre créneau d'arrivée."},
  "33": {"title":"Arriver à Bordeaux puis rejoindre le vignoble","text":"Un trajet entre Mérignac et Saint-Émilion ne se confond pas avec un trajet vers la dune du Pilat. Pour plusieurs châteaux du Médoc, donnez les heures de dégustation et demandez quelle formule convient à la journée."},
  "34": {"title":"Montpellier, Sète et les stations du littoral","text":"Indiquez Saint-Roch ou Sud de France sur votre demande, selon le billet. Si vous continuez vers le Cap d'Agde ou La Grande-Motte, précisez la résidence : un port et une plage d'une même commune peuvent être éloignés."},
  "35": {"title":"Rennes et la côte d'Émeraude","text":"Une visite dans Saint-Malo intra-muros ne signifie pas une prise en charge au terminal maritime. Si vous embarquez, notez le bateau et les horaires ; si vous allez à Dinard, renseignez plutôt l'hôtel ou le lieu de votre événement."},
  "36": {"title":"Le Berry après Châteauroux","text":"Pour visiter Nohant ou le château de Valençay, notez le créneau de visite avant de choisir la gare de départ. Le trajet retour vers Argenton-sur-Creuse, Issoudun ou Châteauroux se décide d'après votre train, pas la seule proximité du château."},
  "37": {"title":"Châteaux de la Loire depuis Tours","text":"Pour Amboise, Chenonceaux et Villandry le même jour, transmettez les heures de visite et la gare de reprise. Vous éviterez ainsi de prévoir une voiture vers Tours-centre si votre train repart en réalité de Saint-Pierre-des-Corps."},
  "38": {"title":"Un transfert vers les stations de l'Isère","text":"Pour l'Alpe d'Huez ou les Deux Alpes, indiquez votre résidence et votre matériel, puis comparez votre arrivée à Lyon, Grenoble ou à l'aéroport de Saint-Étienne-de-Saint-Geoirs. Demandez les conditions hivernales avant de confirmer le départ."},
  "39": {"title":"Du rendez-vous à Dole au Haut-Jura","text":"Si vous rejoignez Les Rousses, précisez le nom du logement et le nombre de bagages de sport. Pour une visite à Arbois ou Salins-les-Bains, planifiez la voiture à partir de la gare correspondant à votre horaire."},
  "40": {"title":"Les Landes : Dax, lacs ou côte","text":"Depuis Dax, indiquez le nom de votre établissement thermal si vous venez pour une cure. Un séjour à Hossegor ou Biscarrosse demande une autre destination : choisissez le logement exact et prévoyez le retour pour votre train."},
  "41": {"title":"Une tournée des châteaux et du zoo","text":"Pour Chambord, Cheverny ou Beauval, réservez d'abord vos créneaux de visite. Ensuite comparez les trajets depuis Blois ou Vendôme TGV et, si vous demandez plusieurs arrêts, donnez les heures de reprise à chacun."},
  "42": {"title":"Saint-Étienne et les rendez-vous du Forez","text":"Un match à Geoffroy-Guichard nécessite un point de dépose compatible avec les accès du stade. Pour Firminy ou Charlieu, renseignez le lieu du rendez-vous, et prévoyez séparément une éventuelle correspondance aérienne à Lyon."},
  "43": {"title":"Du Puy-en-Velay aux villages d'altitude","text":"Pour un départ sur les chemins de randonnée, dites si le transfert concerne les voyageurs avec leurs sacs ou seulement les personnes. Pour La Chaise-Dieu, communiquez le point de visite et la suite de votre itinéraire."},
  "44": {"title":"Nantes Atlantique, la côte et les déplacements professionnels","text":"Pour un transfert Nantes Atlantique–Saint-Nazaire, précisez l'adresse des chantiers ou de l'hôtel ; pour La Baule ou Pornic, renseignez la commune balnéaire exacte. À la gare de Nantes, indiquez Nord ou Sud. Un retour après une soirée au Zénith de Saint-Herblain doit tenir compte du point de rendez-vous fixé à l'extérieur."},
  "45": {"title":"Orléans, Les Aubrais et les bords de Loire","text":"Pour une visite à Sully-sur-Loire ou Gien, comparez le trajet restant depuis les deux gares d'Orléans. Donnez au conducteur celle qui figure sur le billet, puis l'entrée du château ou l'adresse d'hébergement."},
  "46": {"title":"Rocamadour et les villages du Lot","text":"Pour Rocamadour, nommez le lieu de dépose accessible que vous conseille votre hébergeur. Si Padirac ou Saint-Cirq-Lapopie figure au programme, prévoyez les heures de visite pour ne pas dépendre d'un véhicule de retour trouvé sur place."},
  "47": {"title":"Agen, vallée de la Garonne et Nérac","text":"Une arrivée en TGV à Agen et un rendez-vous à Nérac impliquent une étape routière à prévoir. Pour un séjour à Casteljaloux, communiquez l'établissement thermal exact, puis l'heure de reprise compatible avec votre train."},
  "48": {"title":"Des correspondances espacées en Lozère","text":"Pour atteindre les gorges du Tarn, indiquez le village précis plutôt que le nom de la vallée. Depuis Mende, organisez le retour dès la première demande si vous visitez le parc des loups ou un hébergement isolé."},
  "49": {"title":"Angers, Saumur et le Puy du Fou","text":"Au départ de Saint-Laud, donnez l'adresse de votre entreprise angevine, du domaine viticole saumurois ou du château. Pour le Puy du Fou, vérifiez une arrivée à Cholet : précisez l'entrée du parc et l'heure de retour après le spectacle."},
  "50": {"title":"Cherbourg, Granville et le Mont-Saint-Michel","text":"Pour le Mont-Saint-Michel, renseignez le point de dépose sur le continent et prévoyez le temps de navette jusqu'à l'abbaye. À Cherbourg, distinguez une arrivée au port et une arrivée en gare avant de fixer le rendez-vous."},
  "51": {"title":"Les deux gares de Reims et les caves","text":"Pour Épernay ou Hautvillers, indiquez la maison de champagne et l'heure de dégustation. Si votre train s'arrête à Champagne-Ardenne TGV à Bezannes, faites partir la demande de cette gare et non de Reims-centre."},
  "52": {"title":"Rejoindre la ville haute de Langres","text":"À Langres, prévoyez une arrivée près de l'hôtel plutôt qu'une simple dépose au pied des remparts si vous avez de gros bagages. Pour Colombey-les-Deux-Églises ou Bourbonne-les-Bains, notez la durée de visite et organisez le retour."},
  "53": {"title":"De Laval aux bourgs de la Mayenne","text":"Pour un congrès à Espace Mayenne, spécifiez le site plutôt qu'un hôtel de Laval. Si votre séjour se déroule à Sainte-Suzanne ou Château-Gontier, une réservation aller-retour depuis la gare peut éviter d'avoir à trouver une voiture tardivement."},
  "54": {"title":"Nancy et les voyages en Lorraine","text":"Pour rejoindre Lunéville ou Toul, comparez Nancy-centre avec Lorraine TGV d'après le billet. Si vous êtes attendu place Stanislas, indiquez le nom de l'hébergement ou la rue accessible à la voiture en centre-ville."},
  "55": {"title":"Verdun et les correspondances en Meuse","text":"Pour une visite des sites de Douaumont et Verdun après une arrivée à Meuse TGV, fixez la prise en charge et les étapes exactes. Évitez de prévoir le train retour sans avoir convenu de la voiture jusqu'à la gare."},
  "56": {"title":"Le golfe, Carnac et les ferries","text":"Pour Belle-Île, choisissez la gare maritime de Quiberon et notez l'heure limite d'embarquement. Pour Carnac ou Port du Crouesty, indiquez le lieu de séjour : selon la destination, comparez les départs depuis Vannes et Auray."},
  "57": {"title":"De Metz à Amnéville ou au pays des lacs","text":"Pour un train à Lorraine TGV, confirmez que la voiture doit venir à Louvigny, et pas à Metz-Ville. Pour une sortie à Amnéville ou au parc de Sainte-Croix, communiquez le lieu précis et l'heure de reprise."},
  "58": {"title":"Nevers, circuit et vignoble","text":"Lors d'un événement à Magny-Cours, indiquez l'entrée convenue par l'organisateur et fixez un rendez-vous de retour. Pour les caves de Pouilly-sur-Loire, renseignez le nom du domaine et comparez la gare la plus pratique pour votre train."},
  "59": {"title":"Lille, Roubaix et le littoral du Nord","text":"Pour un salon à Lille ou un match à Villeneuve-d'Ascq, choisissez la gare qui figure sur votre billet et le bon accès de l'événement. Pour Dunkerque, communiquez le port, l'hôtel ou la plage plutôt que la seule ville."},
  "60": {"title":"Beauvais, Roissy et le sud de l'Oise","text":"Avant un trajet depuis un aéroport, notez BVA ou CDG sur le billet. Si vous visitez Chantilly ou le Parc Astérix, demandez un point de prise en charge adapté à votre entrée et prévoyez l'heure de retour."},
  "61": {"title":"Un séjour dans l'Orne par train et voiture","text":"Si vous rejoignez Bagnoles de l'Orne ou le Haras du Pin, dites quel établissement est votre destination. À partir d'Argentan, Flers ou Alençon, comparez les correspondances disponibles plutôt que de choisir la préfecture automatiquement."},
  "62": {"title":"Calais, Lens et la Côte d'Opale","text":"Pour traverser la Manche, précisez ferry à Calais ou terminal du tunnel à Coquelles. Pour un séjour au Touquet ou à Boulogne-sur-Mer, indiquez le logement et votre gare d'arrivée afin de comparer le trajet routier."},
  "63": {"title":"Clermont-Ferrand et le massif du Sancy","text":"Pour Vulcania, le puy de Dôme ou Mont-Dore, communiquez votre destination précise et le créneau prévu. Si vous montez en station, indiquez aussi le matériel volumineux et demandez les conditions de route hivernales."},
  "64": {"title":"Deux aéroports entre Pays basque et Béarn","text":"Un séjour à Biarritz ou à Saint-Jean-Pied-de-Port ne commence pas forcément par Pau. Comparez les deux aéroports d'après le trajet final ; pour Gourette, précisez la résidence de montagne et l'espace nécessaire aux équipements."},
  "65": {"title":"Lourdes, vallées et stations pyrénéennes","text":"Pour rejoindre le sanctuaire de Lourdes, donnez l'entrée ou l'hôtel et signalez vos contraintes de mobilité. Pour Gavarnie, Saint-Lary ou La Mongie, fournissez une adresse accessible et anticipez les conditions météo de la montagne."},
  "66": {"title":"Perpignan, Collioure et la Cerdagne","text":"Pour une dépose au port de Collioure, convenez d'un emplacement accessible au véhicule selon la saison. Pour Font-Romeu, renseignez plutôt la résidence et le matériel ; comparez le trajet depuis Perpignan avant d'acheter votre billet."},
  "67": {"title":"Strasbourg et le nord de l'Alsace","text":"Pour un rendez-vous au Parlement européen, indiquez le bâtiment et l'accès visiteurs. Si vous continuez au Haut-Kœnigsbourg ou à Niederbronn-les-Bains, préparez les deux étapes en fonction de votre horaire de train ou de vol."},
  "68": {"title":"EuroAirport et les villages du Haut-Rhin","text":"À Bâle-Mulhouse, demandez au chauffeur de confirmer le côté France ou Suisse et les conditions du passage de frontière. Pour Eguisheim ou Ungersheim, renseignez la commune, le site et l'heure de votre visite."},
  "69": {"title":"Correspondances à Lyon et l'est lyonnais","text":"Pour Eurexpo à Chassieu ou le stade de Décines, indiquez l'accès souhaité plutôt que Lyon seul. Si vous arrivez à Saint-Exupéry, vérifiez si vous prenez le train à l'aéroport, Part-Dieu ou Perrache pour le retour."},
  "70": {"title":"La Haute-Saône au-delà des gares","text":"Pour la chapelle de Ronchamp ou une cure à Luxeuil, comparez Vesoul, Lure et les gares TGV des départements voisins selon les correspondances. À la Planche des Belles Filles, convenez du point de reprise avec votre conducteur."},
  "71": {"title":"Cluny, Taizé et les gares TGV rurales","text":"Pour un séjour à Taizé ou une visite de Cluny, précisez le lieu exact où vous êtes attendu. Si le billet indique Mâcon-Loché ou Le Creusot TGV, préparez le transfert depuis cette gare, sans passer par le centre par défaut."},
  "72": {"title":"Le circuit du Mans et la Sarthe","text":"Lors des 24 Heures, donnez le nom du parking ou de la porte conseillée par l'organisateur et prévoyez le retour. Pour le zoo de La Flèche ou Solesmes, programmez un trajet distinct depuis votre gare."},
  "73": {"title":"Une arrivée en station dans la Tarentaise","text":"Pour Courchevel, Val Thorens, Tignes ou Val-d'Isère, faites figurer le village ou le niveau de la station et l'adresse du chalet. Indiquez skis, poussettes et bagages pour vérifier la capacité du véhicule avant le départ."},
  "74": {"title":"Genève, Annecy et les stations de Haute-Savoie","text":"Pour Genève, précisez la sortie de l'aéroport et demandez si le conducteur accepte le trajet transfrontalier. Pour Chamonix ou Megève, renseignez la résidence exacte ; prévoyez également votre heure de départ vers le vol retour."},
  "75": {"title":"Correspondances et événements à Paris","text":"Pour passer de Gare du Nord à Gare de Lyon, indiquez les deux trains et l'heure limite de départ. Pour un salon à Porte de Versailles ou un concert à l'Accor Arena, fixez une adresse de reprise accessible plutôt qu'une porte fermée."},
  "76": {"title":"Rouen, Dieppe et les croisières au Havre","text":"Pour une croisière au Havre, communiquez le nom du navire et l'heure d'embarquement. Si vous prévoyez une excursion à Étretat, donnez votre point de retour au port et prévoyez la marge exigée par la compagnie."},
  "77": {"title":"Disneyland Paris ou Fontainebleau","text":"Pour les parcs, précisez l'hôtel choisi ou la gare Marne-la-Vallée-Chessy, selon votre billet. Un château de Fontainebleau ou de Vaux-le-Vicomte nécessite une autre arrivée : comparez le temps de route depuis Orly et les gares."},
  "78": {"title":"Versailles et les déplacements dans les Yvelines","text":"Pour visiter le château, lisez le nom exact de la gare sur le billet et l'accès réservé sur votre ticket de visite. Pour le vélodrome de Montigny, donnez l'entrée de l'événement, et prévoyez votre retour après la séance."},
  "79": {"title":"Niort et les villages du Marais poitevin","text":"Pour une promenade en barque à Coulon, notez l'embarcadère retenu par le prestataire. Si votre voyage est professionnel, communiquez le bureau niortais de destination et l'heure à laquelle vous devez reprendre le train."},
  "80": {"title":"Amiens ou la gare TGV Haute-Picardie","text":"Ne confondez pas la gare TGV au milieu du département et la gare centrale d'Amiens. Si vous visitez la baie de Somme ou Thiepval, fournissez les arrêts prévus et organisez votre retour avant le début de l'excursion."},
  "81": {"title":"Albi, Castres et les villages du Tarn","text":"Une visite à Cordes-sur-Ciel demande de connaître un point de dépose adapté au village. Comparez les gares d'Albi ou de Castres d'après l'ensemble du séjour plutôt que la seule proximité de Toulouse."},
  "82": {"title":"Montauban et les gorges de l'Aveyron","text":"Pour une visite à Moissac suivie d'un séjour à Saint-Antonin-Noble-Val, fournissez les deux adresses et vos horaires. Si vous atterrissez à Blagnac, prévoyez le trajet final avant de choisir l'heure du rendez-vous."},
  "83": {"title":"Côte varoise après un vol ou un train","text":"Pour Saint-Tropez, estimez votre départ depuis Saint-Raphaël ou Les Arcs selon votre billet. Pour Porquerolles, indiquez l'embarcadère et le bateau à prendre : la voiture s'arrête avant la traversée."},
  "84": {"title":"Avignon, Luberon et Ventoux","text":"Pendant le festival, demandez un rendez-vous hors des rues fermées d'Avignon. Pour Gordes ou Bédoin, donnez le nom du village et du logement, même si vous avez réservé un billet pour Avignon TGV."},
  "85": {"title":"Puy du Fou, littoral vendéen et îles","text":"Pour une journée au Puy du Fou, réservez votre retour en fonction des spectacles et comparez Cholet à La Roche-sur-Yon. Pour Noirmoutier, Les Sables-d'Olonne ou Saint-Jean-de-Monts, prévoyez un itinéraire distinct depuis votre gare ou Nantes Atlantique."},
  "86": {"title":"Le Futuroscope et les arrivées à Poitiers","text":"Si votre train s'arrête à la gare du Futuroscope, indiquez-la plutôt que Poitiers. Donnez le nom de l'hôtel ou du parc ; pour un séjour thermal à La Roche-Posay, planifiez une voiture à partir de votre véritable gare d'arrivée."},
  "87": {"title":"Limoges et la Haute-Vienne touristique","text":"Pour Oradour-sur-Glane, notez le lieu de visite et l'heure à laquelle vous souhaitez être repris. Si vous rejoignez le lac de Vassivière, indiquez la commune de votre hébergement plutôt que le seul nom du lac."},
  "88": {"title":"Du TGV aux stations vosgiennes","text":"Pour Gérardmer ou La Bresse, notez le lieu exact de votre résidence et le matériel de ski ou de randonnée. Pour une cure à Vittel, précisez l'établissement : une arrivée à Épinal ou Remiremont n'implique pas le même transfert."},
  "89": {"title":"Auxerre, Chablis et Vézelay","text":"Un circuit de caves à Chablis gagne à être calé sur les rendez-vous du domaine. Si vous continuez à Vézelay ou Guédelon, indiquez les créneaux de visite et comparez Auxerre, Sens et Laroche-Migennes selon votre train."},
  "90": {"title":"Belfort et sa gare TGV hors de la ville","text":"Pour le festival au Malsaucy, donnez votre point d'accès conseillé et votre heure de retour. Vérifiez si vous arrivez à Belfort-ville ou à Belfort-Montbéliard TGV avant de réserver la voiture."},
  "91": {"title":"Massy et les campus de Saclay","text":"Pour rejoindre une école ou un laboratoire, communiquez le nom du campus, du bâtiment et l'accès visiteurs. Si vous atterrissez à Orly ou descendez à Massy TGV, ne donnez pas Paris comme point de prise en charge."},
  "92": {"title":"Les accès voiture de La Défense","text":"Pour Puteaux ou Courbevoie, indiquez la tour et l'adresse de l'accès routier. Au départ d'un spectacle à la Paris La Défense Arena, convenez d'un rendez-vous à l'extérieur de la zone piétonne ou des accès fermés."},
  "93": {"title":"Parc des expositions, stade et Bourget","text":"Pour un salon à Villepinte ou au Bourget, communiquez le site et le hall de l'événement. Au Stade de France, fixez le point où retrouver la voiture avant de partir, loin des rues éventuellement fermées."},
  "94": {"title":"Orly, Rungis et Vincennes","text":"Pour une arrivée à Orly, renseignez le terminal puis le point de rendez-vous autorisé. Un rendez-vous professionnel au marché de Rungis exige plutôt la porte et l'adresse du bâtiment communiquées par votre contact."},
  "95": {"title":"Roissy et le Vexin","text":"À Charles-de-Gaulle, notez le terminal et le hall figurant sur le billet avant tout trajet. Pour une visite à Auvers-sur-Oise ou Écouen, renseignez votre destination touristique distinctement du nom de l'hôtel d'aéroport."},
};
export const REGION_TRAVEL_ADVICE: Record<string, TravelAdvice> = {
  "auvergne-rhone-alpes": {"title":"Préparer une correspondance vers les Alpes","text":"Un voyage vers Lyon, une station de Tarentaise ou la vallée de Chamonix ne commence pas par le même aéroport ou la même gare. Comparez les trajets terrestres restant à parcourir et les heures limites de correspondance. Pour un groupe avec skis, indiquez leur nombre, la longueur des housses et l'adresse du chalet."},
  "bourgogne-franche-comte": {"title":"Organiser une journée entre gares TGV et vignobles","text":"Besançon Franche-Comté, Mâcon-Loché et Le Creusot TGV sont des choix différents selon le lieu du séjour. Pour plusieurs caves autour de Beaune, un départ de Dijon ou de Beaune s'étudie avec les créneaux réservés. Fixez la reprise à chaque étape plutôt que seulement l'heure de départ."},
  "bretagne": {"title":"Train, avion ou traversée maritime ?","text":"Pour un séjour du côté de Saint-Malo, Rennes ou Brest, comparez le dernier trajet en voiture à partir de la gare ou de l'aéroport correspondant à votre billet. Si vous embarquez vers une île, renseignez le port précis et l'heure limite d'enregistrement ; la destination finale n'est pas le port de départ."},
  "centre-val-de-loire": {"title":"Construire votre itinéraire des châteaux","text":"Une journée à Chenonceaux, Chambord et Amboise dépend des horaires de visite et de la gare de retour. Indiquez si votre train passe par Tours-centre, Saint-Pierre-des-Corps ou Blois. Prévoyez chaque arrêt et demandez le prix d'une voiture qui attend par rapport à des transferts séparés."},
  "corse": {"title":"Choisir le point d'arrivée avant le reste du séjour","text":"Pour rejoindre Porto-Vecchio ou Bonifacio, comparez Figari avec Ajaccio ; pour la Balagne, regardez Calvi et Bastia. L'adresse du logement et l'heure de départ du bateau ou du vol comptent davantage qu'une distance en ligne droite. Demandez aussi comment organiser une reprise après une excursion."},
  "grand-est": {"title":"Organiser les correspondances entre Alsace et Lorraine","text":"Un rendez-vous à Strasbourg ne s'organise pas comme un séjour viticole près de Colmar ou un départ de Metz. À EuroAirport, vérifiez quel côté de la frontière utiliser ; à Lorraine TGV ou Meuse TGV, fixez la reprise loin des centres-villes avant votre départ."},
  "hauts-de-france": {"title":"Des déplacements d'affaires à la côte","text":"À Lille, communiquez le nom exact de la gare pour éviter les deux accès différents. Pour un vol à Beauvais ou une correspondance maritime à Calais, choisissez le terminal indiqué sur le billet. Si vous rejoignez la Côte d'Opale, renseignez le logement plutôt que la seule station."},
  "ile-de-france": {"title":"Une correspondance sans confondre gares et aéroports","text":"Un itinéraire CDG–Orly, une liaison vers Massy TGV ou une arrivée à Disneyland Paris sont des trajets distincts. Renseignez l'heure limite d'embarquement ou du train suivant et le terminal ou la gare exacte. Si plusieurs lieux se succèdent pour un salon, communiquez les accès de chacun."},
  "normandie": {"title":"De la gare au littoral et aux ports","text":"Pour Deauville, le Havre ou le Mont-Saint-Michel, comparez l'arrivée ferroviaire au trajet final et prévoyez l'heure de votre train retour. Si vous prenez un ferry ou une croisière, le terminal donné par l'armateur est plus utile que le seul nom de la ville."},
  "nouvelle-aquitaine": {"title":"Choisir l'arrivée selon la destination, pas seulement la capitale régionale","text":"Bordeaux, La Rochelle, Limoges, Pau et Biarritz correspondent à des séjours très différents. Pour l'île de Ré ou une visite du vignoble, indiquez l'adresse exacte et le retour. Comparez les gares et aéroports selon le temps de route restant et les péages éventuels."},
  "occitanie": {"title":"Relier la ville, le littoral et les Pyrénées","text":"Toulouse-Matabiau, Montpellier Saint-Roch, Montpellier Sud de France et Perpignan servent des trajets différents. Pour une station pyrénéenne, indiquez le logement et les bagages de sport ; pour un congrès près de Blagnac ou une plage de l'Hérault, préférez une adresse complète."},
  "pays-de-la-loire": {"title":"Nantes Atlantique, la côte, Angers et la Vendée","text":"Au départ de Nantes Atlantique, distinguez les transferts vers le centre, Saint-Nazaire et La Baule des longues distances vers Angers, le Puy du Fou ou Les Sables-d'Olonne. Pour des rendez-vous professionnels, indiquez le bâtiment et la porte visiteurs. Pour un départ en train à Nantes, précisez Nord ou Sud."},
  "provence-alpes-cote-d-azur": {"title":"Côte méditerranéenne, congrès et villages provençaux","text":"Pour un événement à Cannes ou un séjour à Cassis, comparez Nice et Marseille selon votre destination. À Avignon ou Aix, vérifiez la gare TGV plutôt que la gare du centre ; pour une visite de plusieurs villages du Luberon, donnez à chaque étape une heure et un lieu de reprise."},
};
export const CITY_TRAVEL_ADVICE: Record<string, string> = {
  "bourg-en-bresse": "Pour le monastère de Brou, indiquez l'entrée de visite ; si vous quittez ensuite la ville vers Pérouges ou la Dombes, prévoyez la reprise à Bourg-en-Bresse selon votre train.",
  "saint-quentin": "Si votre réunion est dans une zone industrielle près de l'A26, renseignez l'adresse du site plutôt que la basilique ou le centre-ville.",
  "vichy": "Pour une cure, communiquez le nom de votre résidence et vos bagages ; pour l'opéra, vérifiez l'heure de fin du spectacle avant de prévoir un retour.",
  "gap": "Pour un séjour dans le Champsaur, notez la commune de votre logement et les équipements de montagne à transporter dès votre arrivée en gare.",
  "nice": "À l'aéroport de Nice, indiquez terminal 1 ou 2 d'après votre billet ; pour un congrès à l'Arénas, précisez le bâtiment où l'on vous attend.",
  "cannes": "Pendant un événement au Palais des Festivals, demandez où la voiture peut vous déposer et vous reprendre sans franchir les zones d'accès restreint.",
  "antibes": "Vérifiez si votre billet indique Antibes ou Juan-les-Pins ; pour un rendez-vous à Sophia Antipolis, inscrivez le nom de l'entreprise et le campus.",
  "grasse": "Si vous visitez une maison de parfum, précisez laquelle et le créneau de rendez-vous : les visites historiques et les ateliers du Plan-de-Grasse sont des destinations différentes.",
  "charleville-mezieres": "Pour une représentation de marionnettes ou une visite à Sedan depuis la gare, préparez le second trajet à partir de l'heure réelle de fin de la visite.",
  "troyes": "Avec des achats aux magasins d'usine, anticipez le volume de bagages au retour et donnez l'adresse du village de marques exact.",
  "carcassonne": "Pour un hôtel dans la cité médiévale, demandez à l'hébergeur le point d'accès voiture le plus pratique avant de choisir la prise en charge.",
  "narbonne": "Une arrivée à Narbonne pour un séjour à Gruissan n'est pas une dépose dans le centre : communiquez le port ou l'adresse de l'hébergement.",
  "rodez": "Pour un rendez-vous au musée Soulages après votre train, indiquez aussi le trajet de retour vers la gare située au bas de la ville.",
  "marseille": "Pour une croisière, le nom du navire et le terminal sont indispensables ; pour Gare Saint-Charles, indiquez plutôt l'heure du train retour.",
  "aix-en-provence": "Confirmez si votre billet mentionne Aix-centre ou Aix-en-Provence TGV avant de réserver une voiture pour le Cours Mirabeau ou votre rendez-vous.",
  "arles": "Pour une journée de visites aux arènes, indiquez si vous souhaitez continuer vers un domaine de Camargue et fixez l'heure de reprise.",
  "caen": "Si vous partez de Caen vers les plages du Débarquement, fournissez le nom de chaque lieu de mémoire et les créneaux réservés.",
  "deauville": "Pour un rendez-vous sur les Planches ou à l'hippodrome, indiquez l'accès de l'événement ; prévoyez votre retour vers Trouville-Deauville après la fin des activités.",
  "angouleme": "Si vous êtes attendu à Cognac après votre TGV, planifiez la voiture jusqu'à la maison ou à l'entreprise précise, sans choisir le centre par défaut.",
  "la-rochelle": "Pour l'île de Ré, inscrivez la commune de destination, demandez si le péage est compris et confirmez l'accès voiture à votre hébergement.",
  "royan": "Pour une journée à la plage ou une traversée maritime, indiquez le lieu et l'heure auxquels vous souhaitez être repris, pas seulement la ville.",
  "bourges": "Pour un festival ou une visite de la cathédrale suivie d'un domaine à Sancerre, anticipez les heures d'accès et le dernier trajet vers votre train.",
  "brive-la-gaillarde": "Si votre séjour se déroule à Collonges-la-Rouge ou Turenne, comparez le train qui arrive à Brive avec le trajet routier restant jusqu'au logement.",
  "ajaccio": "Pour passer de l'aéroport au port d'Ajaccio, communiquez l'heure limite d'embarquement et le navire ; pour Piana, inscrivez l'adresse du logement.",
  "porto-vecchio": "Pour une arrivée par Figari, renseignez l'hôtel, la résidence ou le port de Porto-Vecchio ; une adresse de plage nécessite souvent un rendez-vous distinct.",
  "bastia": "Précisez si le départ se fait du port de Bastia ou de l'aéroport à Lucciana, surtout lorsque vous arrivez en Corse par ferry.",
  "calvi": "Si votre logement se trouve près de la citadelle, demandez l'accès voiture recommandé ; pour une excursion dans la Balagne, fixez l'heure de retour.",
  "dijon": "Pour une dégustation à Beaune ou au Clos de Vougeot après votre train, transmettez l'heure de réservation du domaine et la gare de retour.",
  "saint-brieuc": "Pour poursuivre vers la côte ou un embarcadère, indiquez la commune et l'horaire du bateau, à distinguer d'un rendez-vous à Saint-Brieuc même.",
  "dinan": "Près des remparts, vérifiez auprès de votre hôtel l'accès voiture le plus proche ; pour une sortie au bord de la Rance, précisez le quai.",
  "perigueux": "Une visite à Lascaux ou un séjour à Sarlat n'est pas un trajet dans Périgueux : prévoyez la voiture en fonction du lieu et de l'heure de visite.",
  "bergerac": "Pour être accueilli après un vol à Bergerac, précisez si votre rendez-vous est dans la vieille ville ou dans un domaine du vignoble.",
  "besancon": "Quand le billet indique Besançon Franche-Comté TGV, renseignez les Auxons ; pour la citadelle, vérifiez le point de dépose accessible.",
  "montbeliard": "Pour un rendez-vous industriel à Sochaux, communiquez l'entrée visiteurs de l'entreprise et vérifiez si votre train arrive à Belfort-Montbéliard TGV.",
  "valence": "Pour un départ vers la Drôme provençale, distinguez Valence-ville et Valence TGV ; inscrivez le château ou le domaine réservé.",
  "chartres": "Après une visite à la cathédrale, fixez la reprise en bordure des rues du centre si vous poursuivez vers le château de Maintenon.",
  "quimper": "Pour Concarneau ou la Pointe du Raz, choisissez le point d'arrivée ferroviaire et le retour selon la commune de votre hébergement.",
  "brest": "Si vous embarquez depuis Brest ou Roscoff, indiquez le port et l'heure limite ; un transfert depuis Guipavas se prépare autrement qu'une arrivée en gare.",
  "nimes": "Pour une visite aux Arènes, distinguez Nîmes-Centre de Nîmes-Pont-du-Gard indiquée sur le billet, puis donnez votre lieu de reprise.",
  "toulouse": "À Matabiau, précisez l'heure d'arrivée du train ; pour MEETT ou un rendez-vous aéronautique à Blagnac, donnez le hall ou le portail.",
  "bordeaux": "Un trajet entre Saint-Jean et Mérignac varie selon votre itinéraire ; pour plusieurs châteaux viticoles, fournissez les rendez-vous de visite.",
  "arcachon": "Pour la dune du Pilat, utilisez le lieu de départ exact depuis Arcachon ; fixez une reprise si vous souhaitez remonter après la visite.",
  "montpellier": "Confirmez Saint-Roch ou Sud de France avant le transfert ; si vous allez à Mauguio pour le vol retour, indiquez l'heure d'enregistrement.",
  "beziers": "Pour les écluses de Fonseranes, indiquez l'entrée que vous prévoyez de visiter et, si vous arrivez par avion, l'adresse du logement.",
  "sete": "Pour un séjour au bord de l'étang ou un départ en bateau depuis Sète, demandez à votre hébergeur ou organisateur le quai de rendez-vous.",
  "rennes": "Si votre train arrive à Rennes, convenez de l'accès de gare ; pour rejoindre le parc des expositions à Bruz, précisez le hall ou l'événement.",
  "saint-malo": "Distinguez le terminal maritime d'une dépose près d'Intra-muros ; en cas de traversée, renseignez votre bateau et son heure d'embarquement.",
  "chateauroux": "Pour une visite de Nohant après un train, inscrivez la destination rurale précise et prévoyez le véhicule de retour vers Châteauroux.",
  "tours": "Si vous avez un train au départ de Saint-Pierre-des-Corps, anticipez la reprise à cette gare après une visite de Chenonceaux ou Villandry.",
  "grenoble": "Pour monter vers l'Alpe d'Huez ou Les Deux Alpes, communiquez la résidence, le nombre de skieurs et les dimensions de vos housses.",
  "blois": "Pour relier Chambord et Cheverny depuis la gare de Blois, donnez les créneaux de visite afin de choisir entre deux transferts et une voiture à disposition.",
  "saint-etienne": "Après un match à Geoffroy-Guichard, fixez un emplacement de rencontre accessible ; pour un vol à Lyon, renseignez aussi l'heure limite.",
  "le-puy-en-velay": "Pour une randonnée sur les chemins de Compostelle, précisez combien de personnes et de sacs doivent être transportés jusqu'à l'étape suivante.",
  "nantes": "Pour Nantes Atlantique, donnez le numéro de vol ; à la gare, précisez Nord ou Sud. Pour un départ vers Saint-Nazaire, Angers ou La Baule, indiquez l'adresse réelle. Si vous êtes attendu à la Cité des Congrès, au Zénith ou à une entreprise de la périphérie, communiquez l'entrée visiteurs.",
  "la-baule-escoublac": "Pour un séjour en bord de mer, vérifiez le nom du train (Escoublac ou Les Pins), puis donnez l'hôtel plutôt que la baie dans son ensemble.",
  "saint-nazaire": "Pour rejoindre les chantiers navals ou une entreprise portuaire, renseignez le site et le portail visiteurs transmis par votre contact, pas le port seul.",
  "orleans": "Pour votre billet, distinguez Orléans-centre et Les Aubrais ; lors d'une visite à Sully-sur-Loire, prévoyez votre retour suivant cette gare.",
  "agen": "Si vous venez pour un match à Armandie, convenez de l'accès après l'événement ; pour une cure à Casteljaloux, notez l'établissement réservé.",
  "angers": "À Saint-Laud, indiquez l'accès choisi ; pour Terra Botanica, Saumur ou le Puy du Fou, présentez l'heure de visite et vos besoins en bagages.",
  "cholet": "Pour un départ vers le Puy du Fou, communiquez le lieu de dépose et l'heure du retour après spectacle ; séparez-le d'un trajet professionnel dans Cholet.",
  "saumur": "Pour une visite de caves ou du Cadre noir, renseignez votre créneau et l'entrée ; prévoyez la reprise vers la gare selon votre train.",
  "cherbourg-en-cotentin": "Pour une traversée, communiquez le nom du bateau et le terminal à Cherbourg ; n'utilisez pas la Cité de la Mer comme point de rendez-vous par défaut.",
  "reims": "Confirmez Reims-centre ou Champagne-Ardenne TGV à Bezannes, puis renseignez la maison de champagne si vous avez réservé une visite.",
  "nancy": "Pour un train à Lorraine TGV, donnez la gare hors de Nancy ; après un rendez-vous place Stanislas, vérifiez le point de reprise en centre-ville.",
  "vannes": "Pour un séjour dans le golfe, précisez où vous embarquez et l'heure ; Carnac, Quiberon et Port du Crouesty exigent des trajets distincts.",
  "lorient": "Si vous prenez un bateau ou rendez visite à une entreprise de la zone portuaire, indiquez le quai ou l'accès visiteurs plutôt que le port en général.",
  "metz": "Pour aller d'une arrivée Lorraine TGV au Centre Pompidou-Metz, vérifiez le lieu de prise en charge hors de la ville sur votre billet.",
  "lille": "Lille-Europe et Lille-Flandres sont deux points distincts ; renseignez aussi le hall du salon ou l'adresse du stade si vous poursuivez vers Villeneuve-d'Ascq.",
  "dunkerque": "Pour un rendez-vous industriel ou portuaire, demandez à votre contact le terminal et le portail ; pour Malo-les-Bains, inscrivez l'hébergement.",
  "valenciennes": "Un voyage professionnel vers un site automobile nécessite l'adresse de l'usine et le portail visiteurs : vérifiez-les avant de quitter la gare.",
  "beauvais": "Avant de prendre une voiture à Beauvais-Tillé, vérifiez le code BVA et votre terminal ; pour Paris, prévoyez un trajet distinct avec l'heure limite de correspondance.",
  "compiegne": "Pour visiter le palais impérial puis Pierrefonds, fixez les créneaux et le point de reprise de chaque étape avant votre arrivée en train.",
  "arras": "Après un rendez-vous sur les places d'Arras, choisissez un point de rencontre accessible ; pour un site de mémoire, indiquez le monument exact.",
  "calais": "Distinguez le port des ferries, la gare Calais-Fréthun et le terminal de Coquelles selon votre billet ou votre réservation maritime.",
  "boulogne-sur-mer": "Pour une visite de Nausicaá, précisez l'entrée et le créneau ; pour un déplacement portuaire, utilisez plutôt l'accès professionnel fourni.",
  "clermont-ferrand": "Pour Vulcania ou une station du Sancy, renseignez la destination et l'équipement de randonnée ou de ski après votre arrivée à Aulnat.",
  "pau": "Pour une réunion à Pau ou un séjour vers Gourette, indiquez l'adresse et la durée du séjour ; choisissez entre vol de Pau et trajet depuis la côte selon le besoin.",
  "bayonne": "Pour un séjour à Biarritz ou sur la côte basque après votre train à Bayonne, renseignez la plage ou l'hôtel, et anticipez le retour lors des fêtes.",
  "biarritz": "Si votre arrivée se fait en avion plutôt qu'en train, donnez le terminal de Biarritz ; pour une maison d'hôtes dans l'arrière-pays, communiquez le village exact.",
  "lourdes": "Pour une arrivée près du sanctuaire, indiquez votre hôtel ou une entrée accessible avec vos bagages et, si besoin, vos contraintes de mobilité.",
  "perpignan": "Si vous poursuivez vers Collioure ou Font-Romeu, précisez l'hébergement : une côte et une station de montagne n'appellent pas le même transfert.",
  "strasbourg": "Au Parlement européen, indiquez le bâtiment et son accès visiteurs ; à Entzheim, donnez plutôt le numéro de vol pour votre arrivée.",
  "colmar": "Pour les villages viticoles autour de Colmar, organisez les dégustations à l'avance et renseignez le domaine et l'heure de reprise de chacun.",
  "mulhouse": "À EuroAirport, vérifiez la sortie suisse ou française ; pour la cité de l'Automobile, indiquez le lieu de visite et votre train retour.",
  "lyon": "Vérifiez Part-Dieu, Perrache ou Lyon-Saint-Exupéry sur le billet ; pour un événement à Eurexpo, donnez le hall et l'heure de fin.",
  "macon": "Si le train s'arrête à Mâcon-Loché TGV, indiquez cette gare plutôt que Mâcon-ville ; pour une dégustation, renseignez le domaine.",
  "chalon-sur-saone": "Pour un séjour viticole après une arrivée à Chalon, communiquez la commune exacte du domaine et l'heure à laquelle vous devez reprendre le train.",
  "le-mans": "Pour les 24 Heures, fixez votre point de rendez-vous selon le portail et le parking conseillés par l'organisateur, distinct de la gare du Mans.",
  "chambery": "Pour un trajet de Chambéry vers un chalet, indiquez le nom de station, l'adresse et les équipements à charger, puis prévoyez le vol retour.",
  "moutiers": "Pour Courchevel ou Val Thorens, notez le village, le bâtiment et les skis à transporter ; fixez la reprise à Moûtiers selon l'heure du train.",
  "annecy": "Pour un séjour côté lac, inscrivez la commune de l'hébergement ; comparez une arrivée ferroviaire à Annecy avec les aéroports selon le trajet routier.",
  "chamonix-mont-blanc": "Pour la montée en vallée et le retour vers Genève, indiquez la résidence et le matériel ; demandez les conditions du passage de frontière.",
  "paris": "Donnez la gare complète et la sortie convenue, ou le terminal exact d'Orly et CDG. Pour deux trains dans des gares différentes, précisez l'heure du second départ.",
  "rouen": "À Rouen-Rive-Droite, précisez votre heure d'arrivée ; si vous continuez au Zénith ou vers Giverny, fournissez l'adresse et l'heure de reprise.",
  "le-havre": "Pour une croisière, donnez le terminal et le nom du navire ; pour Étretat, organisez l'heure de reprise au port avant la visite.",
  "dieppe": "Lorsque vous êtes attendu pour un ferry à Dieppe, choisissez le terminal indiqué sur le billet, pas simplement le port de plaisance.",
  "chessy": "Pour Disneyland Paris, distinguez la gare Marne-la-Vallée-Chessy, l'entrée des parcs et l'hôtel réservé avant de commander le trajet.",
  "versailles": "Vérifiez Chantiers, Rive-Gauche ou Rive-Droite sur le billet ; précisez au chauffeur l'accès de visite du château ou l'hôtel.",
  "niort": "Pour un rendez-vous dans une mutuelle, renseignez le bureau et l'entrée visiteurs ; pour Coulon, donnez l'embarcadère de votre promenade.",
  "amiens": "Si vous arrivez à Haute-Picardie TGV plutôt qu'à Amiens-centre, préparez la voiture depuis la gare exacte avant de poursuivre vers la baie de Somme.",
  "albi": "Après la cathédrale, si vous partez vers Cordes-sur-Ciel, indiquez l'emplacement où vous souhaitez être repris et la durée de visite.",
  "toulon": "Pour une traversée depuis Toulon, donnez le navire et l'heure d'enregistrement ; si vous arrivez d'Hyères, renseignez le numéro du vol.",
  "frejus": "Pour un séjour près du littoral, précisez Fréjus ou Saint-Raphaël d'après votre train et indiquez l'adresse du logement pour le dernier trajet.",
  "saint-tropez": "Depuis Saint-Raphaël ou Les Arcs, indiquez le quai ou la résidence tropézienne et anticipez le trajet retour en période estivale.",
  "avignon": "Ne confondez pas Avignon-Centre et Avignon TGV ; pendant le festival, demandez une prise en charge dans une rue accessible en dehors des remparts.",
  "la-roche-sur-yon": "Pour une visite au Puy du Fou, comparez Cholet avec votre arrivée à La Roche-sur-Yon ; si vous continuez vers la côte, vérifiez l'adresse d'hébergement.",
  "les-sables-d-olonne": "Donnez le nom du port ou l'adresse de votre location : la reprise après une soirée en bord de mer doit tenir compte de l'heure du dernier train.",
  "poitiers": "Pour le Futuroscope, regardez si votre billet indique sa gare dédiée ou Poitiers ; fournissez le nom de l'hôtel pour éviter une dépose à la mauvaise entrée.",
  "limoges": "Pour rejoindre Oradour-sur-Glane depuis Limoges, prévoyez la reprise à l'heure convenue ; pour l'aéroport, indiquez votre heure limite d'enregistrement.",
  "auxerre": "Après une arrivée à Laroche-Migennes, transmettez l'adresse exacte du domaine de Chablis ou de votre logement à Auxerre, selon la suite du séjour.",
  "belfort": "Pour Belfort-Montbéliard TGV, renseignez Meroux-Moval plutôt que la gare du centre ; pour une soirée au Malsaucy, donnez le rendez-vous convenu.",
  "massy": "Pour un rendez-vous scientifique ou universitaire à Saclay, indiquez le bâtiment et l'accès visiteurs ; vérifiez la gare Massy TGV figurant sur votre billet.",
  "nanterre": "Pour un spectacle à Paris La Défense Arena, choisissez un point de reprise accessible ; pour un bureau, renseignez la tour et l'adresse routière plutôt que la dalle.",
  "boulogne-billancourt": "Pour La Seine Musicale, indiquez l'heure du spectacle et le lieu de reprise convenu ; pour un rendez-vous d'affaires, précisez le bâtiment.",
  "saint-denis": "Si vous arrivez pour un match au Stade de France, définissez avant l'événement un point de rendez-vous accessible et gardez le numéro du chauffeur.",
  "roissy-en-france": "Pour un hébergement à Roissy-en-France, inscrivez l'adresse de l'hôtel ; pour un départ de CDG, communiquez le terminal, le hall et le vol.",
};

/** Divise le conseil en phrases entières, sans raccourcir le texte affiché. */
export function editorialParagraphs(text: string): string[] {
  return text.trim().split(/(?<=[.!?])\s+(?=[A-ZÀÂÉÈÊËÎÏÔÖÛÜŒ«])/u).filter(Boolean);
}

/** Choix éditoriaux concis pour les destinations prioritaires. Aucun tarif ni horaire inventé. */
const SEARCH_SUMMARIES: Record<string, string> = {
  "region:pays-de-la-loire": "Nantes Atlantique, Angers, Saint-Nazaire, Puy du Fou et littoral vendéen : préparez vos transferts.",
  "region:bretagne": "Rennes, Brest, Saint-Malo et le Morbihan : comparez les gares, aéroports et départs en ferry.",
  "region:centre-val-de-loire": "Tours, Saint-Pierre-des-Corps, Blois et les châteaux de la Loire : choisissez votre arrivée.",
  "region:ile-de-france": "Préparez vos transferts CDG, Orly, gares parisiennes, Disneyland Paris et Massy TGV.",
  "region:nouvelle-aquitaine": "Bordeaux, La Rochelle, Limoges, Pau et Biarritz : choisissez votre arrivée selon la destination.",
  "departement:44": "Aéroport Nantes Atlantique, gare de Nantes, Saint-Nazaire, La Baule et trajets professionnels.",
  "departement:85": "Puy du Fou, Les Sables-d'Olonne, Noirmoutier et Saint-Jean-de-Monts : préparez votre arrivée.",
  "departement:49": "Angers-Saint-Laud, Saumur, Cholet, châteaux et déplacements d'affaires : préparez votre transfert.",
  "departement:35": "Rennes Bretagne, gare de Rennes, Saint-Malo, Dinard et le Mont-Saint-Michel : préparez vos transferts.",
  "departement:56": "Vannes, Auray, Carnac, golfe du Morbihan et embarcadère de Quiberon : choisissez votre départ.",
  "departement:29": "Brest Bretagne, Quimper, Concarneau, Roscoff et la Pointe du Raz : choisissez votre arrivée.",
  "departement:37": "Tours, Saint-Pierre-des-Corps, Amboise et Chenonceaux : préparez vos trajets vers les châteaux.",
  "departement:17": "Gare et aéroport de La Rochelle, île de Ré, Rochefort, Oléron : préparez vos transferts.",
  "city:nantes": "Transferts à Nantes Atlantique, gare Nord ou Sud, centre de Nantes et déplacements longue distance.",
  "city:saint-nazaire": "Gare, chantiers navals, port, hôtels et transferts vers Nantes Atlantique : organisez votre arrivée.",
  "city:la-baule-escoublac": "Gares La Baule-Escoublac et Les Pins, plages, hôtels et transfert depuis Nantes Atlantique.",
  "city:angers": "Gare Saint-Laud, Terra Botanica, rendez-vous professionnels et longs trajets vers Saumur.",
  "city:la-roche-sur-yon": "Gare, déplacements professionnels, Puy du Fou et côte vendéenne : choisissez votre arrivée.",
  "city:les-sables-d-olonne": "Gare, port du Vendée Globe, plages, hôtels et transfert depuis Nantes Atlantique.",
  "city:rennes": "Gare de Rennes, aéroport Rennes Bretagne, Bruz et déplacements vers Saint-Malo.",
  "city:tours": "Gares de Tours et Saint-Pierre-des-Corps, aéroport et excursions aux châteaux de la Loire.",
  "city:la-rochelle": "Gare, aéroport La Rochelle-Île de Ré, Vieux-Port, hôtels et trajets vers l'île de Ré.",
  "city:brest": "Gare de Brest, aéroport Brest Bretagne à Guipavas, port et trajets dans le Finistère.",
  "city:paris": "Gares parisiennes, Charles-de-Gaulle, Orly, correspondances et déplacements professionnels.",
  "hub:aeroport-nantes-atlantique": "Transferts de ou vers Bouguenais, Nantes, La Baule et Saint-Nazaire. Précisez votre vol.",
  "hub:gare-de-nantes": "Accès Nord boulevard de Stalingrad ou Sud rue de Lourmel, transferts vers Nantes Atlantique.",
  "hub:gare-de-saint-nazaire": "Transferts gare, chantiers navals, port, hôtels et littoral : indiquez l'adresse exacte.",
};

export function localSearchSummary(kind: "region" | "departement" | "city" | "hub", key: string, fallback: string): string {
  return SEARCH_SUMMARIES[`${kind}:${key}`] ?? fallback;
}

/** Un extrait local, une phrase entière si possible, et l'état de la réservation. */
export function localDescription(subject: string, detail: string, bookable: boolean): string {
  const prefix = `${subject} : `;
  const suffix = bookable ? " Prix avant demande." : " VTC non réservable ici.";
  const budget = 158 - prefix.length - suffix.length;
  const clean = detail.trim().replace(/[.?!]+$/, "");
  const full = clean + ".";
  if (full.length <= budget) return prefix + full + suffix;
  const pages = editorialParagraphs(detail);
  let complete = "";
  for (const sentence of pages) {
    const next = [complete, sentence.replace(/[.?!]+$/, "") + "."].filter(Boolean).join(" ");
    if (next.length > budget) break;
    complete = next;
  }
  if (complete && prefix.length + complete.length + suffix.length >= 70) return prefix + complete + suffix;
  // Le mot entier reste prioritaire si la première phrase ne tient pas.
  return prefix + clean.slice(0, Math.max(0, budget - 1)).replace(/\s+\S*$/, "").replace(/[,;:]$/, "") + "…" + suffix;
}

export type PageSection = { id: string; label: string; show?: boolean };
/** N'affiche jamais une ancre vers une section conditionnelle absente. */
export function visibleSections(sections: readonly PageSection[]): PageSection[] {
  const seen = new Set<string>();
  return sections.filter(s => {
    if (s.show === false || seen.has(s.id)) return false;
    seen.add(s.id);
    return true;
  });
}

/** Questions locales et générales sans double question visible ni double entrée JSON-LD. */
export function distinctFaqs<T extends { question: string }>(...groups: T[][]): T[] {
  const seen = new Set<string>();
  return groups.flat().filter(f => {
    const key = f.question.normalize("NFC").trim().replace(/\s+/g," ").toLocaleLowerCase("fr");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Jeux de données indiqués dans la documentation du répertoire, pas une preuve des horaires du jour. */
export const LOCAL_DATA_SOURCES = [
  { label: "INSEE, géographie administrative", url: "https://www.insee.fr/fr/information/8064273" },
  { label: "Trainline, référentiel des gares (ODbL)", url: "https://github.com/trainline-eu/stations" },
  { label: "OurAirports, données aéroportuaires", url: "https://ourairports.com/data/" },
];
export const localCitations = () => LOCAL_DATA_SOURCES.map((s) => s.url);

/** Les trois lieux qui figurent au plan du site le 28/12/2026. */
export const HUB_TRAVEL_ADVICE: Record<string, TravelAdvice> = {
  "aeroport-nantes-atlantique": { title: "De Nantes Atlantique à votre destination", text: "De Bouguenais, le trajet vers le centre de Nantes diffère d'une course vers Angers, le littoral ou le Puy du Fou. Renseignez le numéro du vol et l'adresse complète de destination. Après avoir récupéré vos bagages, contactez votre chauffeur via le suivi pour convenir du lieu de rendez-vous. La file réservée aux taxis n'est pas le rendez-vous d'un VTC." },
  "gare-de-nantes": { title: "Gare de Nantes : faire le bon choix entre Nord et Sud", text: "Choisissez l'accès qui convient à votre trajet : côté Nord vers le Jardin des plantes, côté Sud près de la Cité des Congrès. Indiquez celui que vous utiliserez, avec votre numéro de train et l'adresse de dépose. Pour une correspondance à Nantes Atlantique, calculez le temps de route et la marge d'enregistrement du vol avant de réserver." },
  "gare-de-saint-nazaire": { title: "De la gare de Saint-Nazaire au port, aux hôtels ou aux chantiers", text: "Pour un déplacement professionnel, renseignez le nom de l'entreprise, l'adresse du site et le portail visiteurs. Pour aller vers La Baule ou le littoral, précisez plutôt votre logement. Si vous avez un train au retour depuis Saint-Nazaire, fixez votre heure de reprise en tenant compte de son départ." },
};
