/**
 * Le film de Relais VTC, entièrement en images de synthèse (Blender) : aucun lieu, trajet ni véhicule réel.
 * Sources et mode d'emploi : docs/release/film.md. Voiture : « Car Concept », Unity Fan et Khronos Group, CC BY 4.0, modifiée.
 */
import type { StaticImageData } from "next/image";
import type { FilmSource } from "@/components/film";
import accueil from "./accueil.mp4";
import accueilEtroit from "./accueil-etroit.mp4";
import accueilImage from "./accueil.webp";
import accueilImageEtroite from "./accueil-etroit.webp";
import nantes from "./nantes.mp4";
import nantesEtroit from "./nantes-etroit.mp4";
import nantesImage from "./nantes.webp";
import nantesImageEtroite from "./nantes-etroit.webp";
import chauffeur from "./chauffeur.mp4";
import chauffeurEtroit from "./chauffeur-etroit.mp4";
import chauffeurImage from "./chauffeur.webp";
import chauffeurImageEtroite from "./chauffeur-etroit.webp";
import ville from "./plan-ville.mp4";
import villeImage from "./plan-ville.webp";
import phares from "./plan-phares.mp4";
import pharesImage from "./plan-phares.webp";
import route from "./plan-route.mp4";
import routeImage from "./plan-route.webp";
import arrivee from "./plan-arrivee.mp4";
import arriveeImage from "./plan-arrivee.webp";

import partage from "./partage.jpg";

const url = (i: StaticImageData | string) => (typeof i === "string" ? i : i.src);

export const FILM_ACCUEIL: FilmSource = { wide: accueil, narrow: accueilEtroit, poster: url(accueilImage), posterNarrow: url(accueilImageEtroite) };
/** Image des liens partagés : en JPEG, lu par toutes les messageries. */
export const SHARE_IMAGE = url(partage);
export const FILM_NANTES: FilmSource = { wide: nantes, narrow: nantesEtroit, poster: url(nantesImage), posterNarrow: url(nantesImageEtroite) };
export const FILM_CHAUFFEUR: FilmSource = { wide: chauffeur, narrow: chauffeurEtroit, poster: url(chauffeurImage), posterNarrow: url(chauffeurImageEtroite) };
export const PLANS = {
  ville: { clip: ville, poster: url(villeImage) },
  phares: { clip: phares, poster: url(pharesImage) },
  route: { clip: route, poster: url(routeImage) },
  arrivee: { clip: arrivee, poster: url(arriveeImage) },
};
