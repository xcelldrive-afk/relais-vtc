/**
 * Nantes à l'aube, dessinée en vectoriel : la Loire, la grue, le pont, une voiture qui part et un avion qui décolle.
 * Décor seulement (aucune position réelle). Les mouvements durent moins de cinq secondes et s'arrêtent ; sans animation, la scène est complète.
 */
export function NantesScene({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 1440 720" preserveAspectRatio="xMidYMax slice" fill="none" className={`scene ${className}`}>
      <defs>
        <linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a2827" /><stop offset=".52" stopColor="#14504b" /><stop offset=".8" stopColor="#6c9478" /><stop offset=".95" stopColor="#edbd77" />
        </linearGradient>
        <linearGradient id="loire" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c99f63" /><stop offset=".35" stopColor="#4d7f6e" /><stop offset="1" stopColor="#123e3c" /></linearGradient>
        <linearGradient id="phare" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fbe7bd" stopOpacity=".85" /><stop offset="1" stopColor="#fbe7bd" stopOpacity="0" /></linearGradient>
        <radialGradient id="halo"><stop offset="0" stopColor="#ffd894" stopOpacity=".75" /><stop offset="1" stopColor="#ffd894" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="1440" height="470" fill="url(#ciel)" />
      <g className="scene-etoiles" fill="#f3efe0">
        {[[150, 70], [330, 130], [520, 60], [690, 150], [820, 48], [980, 120], [1130, 60], [1290, 140], [1390, 40], [610, 210], [240, 220]].map(([x, y], i) => <circle key={x} cx={x} cy={y} r={i % 3 ? 1.6 : 2.4} />)}
      </g>
      <g className="scene-soleil"><circle cx="930" cy="432" r="230" fill="url(#halo)" /><circle cx="930" cy="432" r="62" fill="#fbd796" /></g>
      {/* Avion au départ */}
      <path className="scene-trainee" pathLength="1" d="M1200 372C1270 330 1330 262 1420 118" stroke="#f3efe0" strokeWidth="2.5" strokeLinecap="round" opacity=".55" />
      <g className="scene-avion"><path d="M-22 5 4 1l12-13 6 1-6 13 14 0 5-6h4l-3 9 3 9h-4l-5-6-14 0 6 13-6 1L4 9z" transform="scale(.9)" fill="#f3efe0" /></g>
      {/* La ville, au loin */}
      <g className="scene-ville" fill="#0f3b38">
        <path d="M0 470V418h60v-14h46v22h38v-34h30l14-16 14 16h26v30h52v-18h44v26h40v-40h34v24h56v-14h38v30h24v-26h30v-48l10-16 10 16v26h30v-26l10-16 10 16v48h34v26h20V322h52v118h40v-16h42v22h70v-12h54v20h300v-14h40v20h200v10z" />
        <path d="M678 336h36v5h-36zm0 18h36v5h-36zm0 18h36v5h-36zm0 18h36v5h-36z" fill="#2b665d" />
      </g>
      {/* Grue sur l'île */}
      <g stroke="#0b2e2c" strokeWidth="7" strokeLinecap="round"><path d="m1046 470 20-120m36 120-20-120M1054 424h40m-34-36h28M1062 350h24M980 338h196M1074 338v-44M1074 294 988 336M1074 294l96 42" /><path d="M1160 340v44" strokeWidth="3" /></g>
      <rect x="1056" y="326" width="38" height="26" fill="#0b2e2c" />
      {/* Loire */}
      <rect y="468" width="1440" height="130" fill="url(#loire)" />
      <g className="scene-reflets" stroke="#fbe0ad" strokeWidth="3" strokeLinecap="round" opacity=".6"><path d="M850 486h160M884 502h96M800 520h84M930 526h120M700 544h70M980 552h60M560 508h50M1160 512h70M420 538h64" /></g>
      {/* Pont */}
      <g fill="#0b2e2c"><path d="M1130 438c110-46 210-58 330-58v14c-116 0-214 12-326 56z" /><path d="M1196 424h9v60h-9zm74-20h9v80h-9zm76-13h9v93h-9zm72-6h9v99h-9z" /></g>
      {/* Quai et route */}
      <path d="M0 592c260-34 520 22 760 6s420-46 680-18v140H0z" fill="#0a2827" />
      <path d="M-40 668c280-52 520 6 780-8s430-44 740-20" stroke="#1d5a53" strokeWidth="46" strokeLinecap="round" />
      <path className="scene-route" pathLength="1" d="M-40 668c280-52 520 6 780-8s430-44 740-20" stroke="#c0ebd2" strokeWidth="4" strokeLinecap="round" />
      <g className="scene-voiture">
        <path d="M58 -14 260 -44v62L58 2z" fill="url(#phare)" />
        <path d="M-62 4c-3-14 2-22 16-25l20-4c10-14 22-21 42-21 22 0 33 8 45 23 10 2 17 5 19 13l1 14z" fill="#f3efe0" />
        <path d="M-20-26c8-9 16-13 28-13v13zm34-13c14 0 22 5 31 14l-31-1z" fill="#14504b" />
        <circle cx="-34" cy="6" r="13" fill="#0a2827" stroke="#f3efe0" strokeWidth="4" /><circle cx="44" cy="6" r="13" fill="#0a2827" stroke="#f3efe0" strokeWidth="4" />
        <rect x="-64" y="-12" width="7" height="7" rx="2" fill="#e08a1e" />
      </g>
    </svg>
  );
}
