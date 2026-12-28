/** L'appli Android remise aux chauffeurs. Le fichier est une version publiée du dépôt : son adresse n'expire pas et son contenu ne change plus. */
import release from "../../../driver/publication.json";
import { DRIVER_HOME } from "./site-space";

export const DRIVER_APP_PATH = `${DRIVER_HOME}/application`;
export const DRIVER_APP = {
  version: release.version, date: release.date, sha256: release.sha256, megabytes: release.megabytes,
  url: `https://github.com/xcelldrive-afk/relais-vtc/releases/download/chauffeurs-v${release.version}/relais-vtc-chauffeurs-${release.version}.apk`,
};
/** Mots des écrans Android : ils changent un peu d'une marque à l'autre. */
export const INSTALL_STEPS: readonly (readonly [string, string])[] = [
  ["Télécharge le fichier", "Ouvre cette page sur ton téléphone Android, puis touche le bouton. Si le navigateur demande de confirmer, accepte."],
  ["Autorise l’installation", "Ouvre le fichier téléchargé. Android demande d’autoriser ton navigateur à installer des applis : accepte, puis reviens en arrière."],
  ["Ouvre Relais VTC", "Choisis « Je suis chauffeur » et connecte-toi avec ton compte habituel."],
  ["Retire l’autorisation", "Dans les réglages d’Android, enlève à ton navigateur le droit d’installer des applis. Tu le remettras pour une mise à jour."],
];
