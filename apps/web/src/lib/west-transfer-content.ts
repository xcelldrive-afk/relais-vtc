import type { Source } from "./city-guides";
import type { Fact, Faq } from "./local-content";

export const WEST_TRANSFER_KEYS = ["campings-vendee","fromentine","ports-saint-nazaire-montoir","chateaux-loire"] as const;
export type WestTransferKey = typeof WEST_TRANSFER_KEYS[number];
export const westTransferPath = (key: WestTransferKey) => `/trajets/aeroport-nantes-atlantique-${key}`;
export const WEST_TRANSFER_PATHS = WEST_TRANSFER_KEYS.map(westTransferPath);
type WestContent = { title:string; heading:string; description:string; lead:string; facts:Fact[]; faq:Faq[]; sources:Source[]; choices:{ label:string; note:string }[] };
const yeu:Source={label:"Yeu Continent, accès à la gare maritime",url:"https://www.yeu-continent.fr/peut-on-se-garer-a-fromentine-pour-aller-a-lile-dyeu/"};
const port:Source={label:"Nantes Saint-Nazaire Port, accès aux sites portuaires",url:"https://www.nantes.port.fr/fr/le-port-pour-les-pros/acceder-au-port"};
export const WEST_CONTENT:Record<WestTransferKey,WestContent>={
 "campings-vendee":{
  title:"Transfert aéroport Nantes vers les campings de Vendée",heading:"Aéroport de Nantes → campings de Vendée",description:"Taxi ou VTC réservé de Nantes Atlantique vers un camping en Vendée : Saint-Jean-de-Monts, Saint-Gilles-Croix-de-Vie, Les Sables ou Noirmoutier.",
  lead:"Arrivez à Nantes Atlantique, rejoignez directement votre camping et prévoyez le trajet retour vers le terminal. La destination est votre hébergement, pas le centre de la commune.",
  facts:[
   {term:"Adresse de réception",text:"Indiquez le nom du camping, sa rue, sa commune et les horaires de réception. Certains domaines ont une barrière ou plusieurs accès différents."},
   {term:"Vacances en famille",text:"Renseignez le nombre de passagers, l'âge des enfants si un siège est demandé, les valises, poussettes et bagages volumineux avant de choisir un véhicule."},
   {term:"Retour de séjour",text:"Pour un vol matinal, calculez le départ depuis le camping et prévoyez une marge les jours de chassé-croisé. Le temps de route dépend de l'adresse, de l'heure et de la circulation."}
  ],
  choices:[{label:"Saint-Jean-de-Monts et Notre-Dame-de-Monts",note:"Précisez la réception du camping et l'accès depuis la route."},{label:"Saint-Gilles-Croix-de-Vie, Saint-Hilaire-de-Riez",note:"Indiquez l'établissement sur le littoral ou dans les terres."},{label:"Les Sables-d'Olonne, Brétignolles, Jard-sur-Mer",note:"Ne choisissez pas automatiquement la gare ou le centre-ville."},{label:"Noirmoutier et La Barre-de-Monts",note:"Pour Noirmoutier, renseignez la commune exacte ; ne comptez pas sur le passage du Gois sans vérifier les conditions."}],
  faq:[
   {question:"Combien coûte un transfert Nantes aéroport–camping en Vendée ?",answer:"Il dépend du camping précis, de la date, de la distance et du véhicule. Saisissez les deux adresses pour consulter le prix et les disponibilités réels."},
   {question:"Peut-on réserver un van pour une famille au camping ?",answer:"Indiquez toutes les personnes, les bagages et les équipements enfants. Vérifiez la capacité du véhicule proposé et les options avant de confirmer."},
   {question:"Le chauffeur peut-il entrer dans un camping ?",answer:"Selon le règlement de l'établissement. Si les voitures ne sont pas autorisées, organisez la rencontre avec la réception au point accessible."}
  ],sources:[{label:"Vendée Tourisme, circuit Saint-Jean-de-Monts et Notre-Dame-de-Monts",url:"https://vendeevelo.vendee-tourisme.com/itineraire/10998-circuit-de-notre-dame-de-monts-a-saint-jean-de-monts.html"},{label:"Vendée Tourisme, Saint-Gilles-Croix-de-Vie et Les Sables-d'Olonne",url:"https://vendeevelo.vendee-tourisme.com/itineraire-tour/103676-st-gilles-croix-de-vie-les-sables-d-olonne.html"}]
 },
 "fromentine":{
  title:"Transfert aéroport Nantes Fromentine | Île d’Yeu",heading:"Aéroport Nantes Atlantique → Fromentine",description:"Préparez un taxi ou VTC réservé vers Port Fromentine, gare maritime de La Barre-de-Monts pour l’Île d’Yeu. Adresse, embarquement et retour.",
  lead:"Un vol, puis un bateau : le transfert routier entre Nantes Atlantique et Fromentine se prépare à partir de l'heure de départ du ferry.",
  choices:[{label:"Gare maritime de Port Fromentine",note:"Avenue de l’Estacade, 85550 La Barre-de-Monts. Vérifiez la zone de dépose sur les instructions du transporteur."},{label:"Île d’Yeu – Port-Joinville",note:"Le transport maritime se réserve séparément ; le VTC vous conduit jusqu'à l'embarcadère continental."},{label:"Retour vers Nantes Atlantique",note:"Choisissez une heure de prise en charge après le débarquement, avec une marge de correspondance."}],
  facts:[
   {term:"Billet de bateau",text:"La compagnie Yeu Continent dessert l'Île d'Yeu depuis Fromentine. Vérifiez votre départ, les délais de présentation et les règles de bagages directement auprès du transporteur."},
   {term:"Prise en charge à l'aéroport",text:"Indiquez le numéro du vol et son arrivée prévue. Prévoyez le temps de récupérer les bagages en plus du trajet jusqu'à La Barre-de-Monts."},
   {term:"Plan B",text:"Si le vol ou la traversée est décalé, contactez le transporteur maritime et votre chauffeur attribué. Les deux réservations restent distinctes."}
  ],
  faq:[
   {question:"Où prendre le bateau pour l’Île d’Yeu depuis Nantes ?",answer:"Pour la traversée depuis Fromentine, rendez-vous à la gare maritime de Port Fromentine, avenue de l'Estacade à La Barre-de-Monts. Vérifiez que cette adresse correspond à votre billet."},
   {question:"Le transfert comprend-il le billet de bateau ?",answer:"Non. Relais VTC propose le trajet routier. Réservez et vérifiez séparément le passage maritime."},
   {question:"Quel délai prévoir entre l'avion et le bateau ?",answer:"Tenez compte du débarquement, du retrait des bagages, de la circulation et de l'heure limite de présentation indiquée par la compagnie. Évitez les correspondances trop serrées."}
  ],sources:[yeu,{label:"Yeu Continent, points de départ vers l'Île d'Yeu",url:"https://www.yeu-continent.fr/ou-prendre-le-bateau-pour-lile-dyeu/"}]
 },
 "ports-saint-nazaire-montoir":{
  title:"Transfert aéroport Nantes : ports Saint-Nazaire et Montoir",heading:"Aéroport de Nantes → ports de Saint-Nazaire et Montoir",description:"Transfert VTC réservé pour équipages, techniciens et visiteurs vers Saint-Nazaire, Montoir-de-Bretagne et terminaux portuaires. Entrée à confirmer.",
  lead:"Un déplacement professionnel vers le port, les chantiers ou un rendez-vous maritime exige une adresse d'accueil précise et une coordination avec le site.",
  choices:[{label:"Saint-Nazaire : chantiers et zone portuaire",note:"Demandez le nom de l'entreprise ou du navire et le point d'accueil autorisé."},{label:"Montoir-de-Bretagne : terminaux et entreprises",note:"Précisez terminal roulier, conteneurs ou autre établissement selon votre convocation, sans supposer un accès au quai."},{label:"Hôtel ou gare de Saint-Nazaire",note:"Pour un trajet avant ou après une mission, donnez l'adresse de l'hébergement ou de la gare."}],
  facts:[
   {term:"Accès aux installations",text:"Les sites portuaires ont des règles d'accès propres. Organisez le point de rencontre avec le contact de l'entreprise ou l'agent maritime. Un trajet VTC ne donne pas une autorisation d'entrer en zone contrôlée."},
   {term:"Équipage ou équipe technique",text:"Renseignez le nombre de personnes et les valises, sacs de travail ou matériel. Vérifiez que la capacité du véhicule couvre les équipements."},
   {term:"Trajet maritime distinct",text:"Le Grand Port indique qu'il n'exploite pas de liaison maritime publique pour voyageurs au départ de Nantes Saint-Nazaire. Ne confondez pas cette arrivée professionnelle avec la traversée touristique depuis Fromentine."}
  ],
  faq:[
   {question:"Un VTC peut-il déposer un équipage au port de Montoir-de-Bretagne ?",answer:"Organisez la dépose avec l'agent maritime ou le responsable du site. La course doit se terminer à une entrée autorisée si l'accès au terminal est limité."},
   {question:"Comment réserver vers les chantiers à Saint-Nazaire ?",answer:"Saisissez Nantes Atlantique et l'adresse complète de l'accueil visiteurs. Précisez l'heure de rendez-vous, les passagers et le matériel ; comparez le prix et attendez la confirmation."},
   {question:"Le chauffeur peut-il attendre la relève d'équipage ?",answer:"Indiquez la durée souhaitée et demandez les conditions au chauffeur avant confirmation. Deux trajets distincts peuvent être plus adaptés si l'horaire de retour est incertain."}
  ],sources:[port,{label:"Nantes Saint-Nazaire Port, site de Montoir",url:"https://www.nantes.port.fr/fr/nantes-saint-nazaire-port/sites-et-activites/montoir-de-bretagne"},{label:"Nantes Saint-Nazaire Port, site de Saint-Nazaire",url:"https://www.nantes.port.fr/fr/nantes-saint-nazaire-port/sites-et-activites/saint-nazaire"},{label:"Nantes Saint-Nazaire Port, questions-réponses",url:"https://www.nantes.port.fr/fr/questionsreponses"}]
 },
 "chateaux-loire":{
  title:"Transfert aéroport Nantes vers les châteaux de la Loire",heading:"Aéroport de Nantes → châteaux de la Loire",description:"Préparez votre transfert privé de Nantes Atlantique vers Angers, Saumur, Tours, Amboise, Chenonceau ou Chambord. Trajet et étapes à organiser.",
  lead:"Le Val de Loire s'étend sur plusieurs territoires. Choisissez le château ou l'adresse de séjour exacte, puis préparez les déplacements et les créneaux de visite.",
  choices:[{label:"Angers et Saumur",note:"Précisez le château, l'hôtel ou le domaine viticole souhaité."},{label:"Tours, Amboise et Chenonceau",note:"Ces sites sont distincts : indiquez l'entrée de votre première visite."},{label:"Chambord, Blois et Cheverny",note:"Organisez les étapes plutôt que de réserver vers une destination appelée simplement « châteaux de la Loire »."}],
  facts:[
   {term:"Un transfert ou une excursion",text:"Une demande simple couvre le départ et l'arrivée renseignés. Pour plusieurs visites et des périodes d'attente, demandez une mise à disposition ou convenez de courses séparées."},
   {term:"Billets et horaires",text:"Réservez les entrées auprès des châteaux. Vérifiez les horaires d'ouverture, les accès et les créneaux de visite avant de fixer le retour."},
   {term:"Aller et retour",text:"Depuis Nantes Atlantique, plusieurs heures de route peuvent être nécessaires selon le château. Comparez aussi une arrivée par Tours ou Angers si votre itinéraire de vol et de train le permet."}
  ],
  faq:[
   {question:"Combien coûte un transfert Nantes aéroport–châteaux de la Loire ?",answer:"Il n'existe pas de tarif unique pour la vallée. Renseignez la destination exacte et la date pour le trajet ; des arrêts ou une voiture gardée plusieurs heures nécessitent des conditions distinctes."},
   {question:"Peut-on visiter plusieurs châteaux dans la même journée ?",answer:"Cela dépend de la distance entre les lieux, de leurs créneaux d'ouverture et du temps de visite. Convenez des étapes et de l'attente avec le chauffeur avant la réservation."},
   {question:"Le billet du château est-il inclus dans le transport ?",answer:"Non. Le transfert routier ne comprend pas les entrées des monuments. Vérifiez les conditions de chaque visite séparément."}
  ],sources:[{label:"Val de Loire France, les châteaux de la Loire",url:"https://www.valdeloire-france.com/decouvrir/les-chateaux-de-la-loire/"},{label:"Val de Loire France, Amboise",url:"https://www.valdeloire-france.com/decouvrir/les-chateaux-de-la-loire/chateau-royal-amboise/"},{label:"Val de Loire France, Chambord",url:"https://www.valdeloire-france.com/decouvrir/les-chateaux-de-la-loire/domaine-national-chambord/"}]
 }
};
export const WEST_ROUTE_CARDS = [
 {path:"/trajets/aeroport-nantes-atlantique-mont-saint-michel",title:"Mont-Saint-Michel",detail:"Dépose continentale, navette et retour."},
 {path:"/trajets/aeroport-nantes-atlantique-puy-du-fou",title:"Puy du Fou",detail:"Parc, hôtels et spectacles en soirée."},
 {path:westTransferPath("campings-vendee"),title:"Campings de Vendée",detail:"Littoral, Noirmoutier et séjours en famille."},
 {path:westTransferPath("fromentine"),title:"Fromentine – Île d’Yeu",detail:"Correspondance entre avion et bateau."},
 {path:westTransferPath("ports-saint-nazaire-montoir"),title:"Ports de Saint-Nazaire et Montoir",detail:"Équipages, techniciens et accès visiteurs."},
 {path:westTransferPath("chateaux-loire"),title:"Châteaux de la Loire",detail:"Angers, Saumur, Amboise, Chenonceau et Chambord."}
] as const;
