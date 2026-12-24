// La tâche de position doit exister avant tout écran : le système peut relancer l'appli sans l'afficher.
import "./src/position-task";
import { registerRootComponent } from "expo";
import { App } from "./src/app";

registerRootComponent(App);
