"""Réduit les polices aux lettres du français. À lancer depuis apps/web : python3 src/fonts/reduire.py (pip install fonttools brotli)."""
import re, subprocess
from fontTools.ttLib import TTFont

css = open("src/fonts/francais.css").read()
plage = re.search(r"unicode-range: ([^;]+);", css).group(1)
for nom, graisse in [("inter", 400), ("inter", 500), ("inter", 600), ("space-grotesk", 500), ("space-grotesk", 700)]:
    sortie = f"src/fonts/{nom}-{graisse}.woff2"
    subprocess.run(["pyftsubset", f"node_modules/@fontsource/{nom}/files/{nom}-latin-{graisse}-normal.woff2", f"--unicodes={plage}",
                    "--layout-features=kern,mark,mkmk,ccmp,locl,tnum", "--flavor=woff2", f"--output-file={sortie}"], check=True)
    # Absents des fichiers d'origine : sans eux, le navigateur irait chercher la police complète pour un seul signe.
    police = TTFont(sortie)
    for table in police["cmap"].tables:
        if table.isUnicode():
            table.cmap.setdefault(0x2011, table.cmap[0x2D])  # trait d'union insécable
            table.cmap.setdefault(0x202F, table.cmap[0xA0])  # espace fine insécable
    manque = [hex(p) for a in plage.split(",") for p in range(int(a[2:].split("-")[0], 16), int(a[2:].split("-")[-1], 16) + 1) if p not in police.getBestCmap() and p != 0xAD]
    assert not manque, (sortie, manque)
    police.save(sortie)
