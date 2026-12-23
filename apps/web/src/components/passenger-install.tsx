"use client";
import {useEffect,useState} from "react";
import Link from "next/link";

type InstallEvent=Event&{prompt():Promise<{outcome?:"accepted"|"dismissed"}>;userChoice?:Promise<{outcome:"accepted"|"dismissed"}>};
export function PassengerInstall({showPageLink=true}:{showPageLink?:boolean}={}){
 const [prompt,setPrompt]=useState<InstallEvent|null>(null);
 const [installed,setInstalled]=useState(false);
 const [notice,setNotice]=useState<string|null>(null);
 useEffect(()=>{
  const standalone=window.matchMedia("(display-mode: standalone)");
  const detect=()=>setInstalled(standalone.matches||(navigator as Navigator&{standalone?:boolean}).standalone===true);
  detect();standalone.addEventListener("change",detect);
  const capture=(ev:Event)=>{const event=ev as InstallEvent;if(typeof event.prompt!=="function")return;event.preventDefault();setPrompt(event);};
  const done=()=>{setInstalled(true);setPrompt(null);};
  window.addEventListener("beforeinstallprompt",capture);window.addEventListener("appinstalled",done);
  return ()=>{standalone.removeEventListener("change",detect);window.removeEventListener("beforeinstallprompt",capture);window.removeEventListener("appinstalled",done);};
 },[]);
 async function install(){
  if(!prompt)return;
  const event=prompt;setPrompt(null);setNotice(null);
  try{const response=await event.prompt();const choice=response?.outcome?response:await event.userChoice;
   if(choice?.outcome==="accepted")setInstalled(true);else setNotice("Vous pouvez installer Relais VTC plus tard depuis votre navigateur.");
  }catch{setNotice("Utilisez le menu de votre navigateur pour installer Relais VTC.");}
 }
 if(installed)return null;
 return <section className="grid min-w-0 grid-cols-1 gap-4 rounded-[1.5rem] border border-hairline bg-raised p-5" aria-labelledby="installer-relais">
  <div className="flex items-start gap-3"><span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand text-xl font-bold text-brand-ink">R</span><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-brand">À portée de main</p><h2 id="installer-relais" className="mt-1 font-display text-xl font-bold">Installer Relais VTC</h2><p className="mt-1 text-sm text-muted">Retrouvez votre espace client directement sur votre téléphone ou votre ordinateur, sans passer par un magasin d’applications.</p></div></div>
  {prompt&&<button type="button" onClick={install} className="min-h-12 rounded-xl bg-brand px-4 font-bold text-brand-ink">Installer l’application</button>}
  {notice&&<p role="status" className="rounded-xl bg-brand-soft p-3 text-sm">{notice}</p>}
  <details className="rounded-xl bg-sunken p-3"><summary className="min-h-10 cursor-pointer content-center font-semibold text-ink">Comment installer sur mon appareil ?</summary><ul className="mt-2 grid gap-3 text-sm text-muted"><li><strong className="text-ink">iPhone / iPad :</strong> ouvrez la page dans Safari, puis Partager → Ajouter à l’écran d’accueil.</li><li><strong className="text-ink">Android :</strong> dans Chrome, menu ⋮ → Installer l’application ou Ajouter à l’écran d’accueil.</li><li><strong className="text-ink">Ordinateur :</strong> Chrome ou Edge, utilisez l’icône d’installation dans la barre d’adresse ou le menu Applications. Sur Mac, Safari → Fichier → Ajouter au Dock, si disponible.</li></ul></details>
  {!prompt&&showPageLink&&<Link href="/installer-passager" className="min-h-11 content-center text-sm font-semibold text-brand underline">Ouvrir la page d’installation</Link>}
  <p className="text-xs text-muted">Installation facultative. Vous pouvez continuer dans votre navigateur. Connexion internet nécessaire ; la disponibilité dépend du navigateur.</p>
 </section>;
}
