# ctrlpierre.github.io

Portfolio de Pierre Parodi - élève ingénieur à l'ENSEEIHT (Image & Multimédia) et compositeur.
Site statique écrit à la main (HTML, CSS, JavaScript), sans framework ni étape de construction.

## Structure
- `index.html` - la page, en anglais (langue principale) ; les traductions françaises sont dans `js/i18n.js`.
- `css/style.css` - styles (blanc et gris foncé, couleur seulement au survol ; polices Helvetica et IBM Plex Mono).
- `js/main.js` - langue FR/EN, menu, titre lettre par lettre, apparitions, couleurs aléatoires au survol, CV agrandissable.
- `js/code-rain.js` - fond : lignes de code DSP qui s'écrivent et s'effacent.
- `js/ascii-td3.js` - fond : le TD-3 en 3D rendu en ASCII (three.js r128, `td3.glb`).
- `js/visuals.js` - visuels des projets à partir des vrais résultats : matrices de confusion du CNN, vidéo HRNet + vitesse du poignet (`assets/video/`), fonction Γ.
- `assets/img/` - signature (masque), logos, favicons, image de partage `og.png`.

## Voir en local
```bash
python3 -m http.server 8000   # puis http://localhost:8000
```

## Notes
- Les bibliothèques three.js viennent de cdnjs / jsDelivr avec contrôle d'intégrité (SRI).
- Respecte « réduire les animations » : fonds et visuels figés, pas d'effet de défilement.
- `Speaker.glb` n'est pas utilisé par la page (gardé pour de futurs essais).
