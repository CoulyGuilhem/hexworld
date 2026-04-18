# HexWorld

Générateur de carte hexagonale procédurale avec Babylon.js.

## Lancer en local

Le projet utilise des modules ES — il faut un serveur HTTP (pas `file://`).

```bash
# Python (disponible par défaut sur Mac/Linux)
python3 -m http.server 8080
# → ouvrir http://localhost:8080

# Node.js
npx serve .

# VS Code : extension "Live Server" → clic droit index.html → Open with Live Server
```

## Déployer sur GitHub Pages

### 1. Créer le repository

```bash
cd hexgame
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/TON_USERNAME/hexworld.git
git push -u origin main
```

### 2. Activer GitHub Pages

Dans ton repository sur GitHub :
- **Settings** → **Pages**
- Source : **GitHub Actions**
- Sauvegarder

### 3. Déployer

Le workflow `.github/workflows/deploy.yml` se déclenche automatiquement
à chaque `git push` sur la branche `main`.

Ton site sera accessible à :
`https://TON_USERNAME.github.io/hexworld/`

### Déploiement manuel

Depuis l'onglet **Actions** de ton repo → workflow "Deploy to GitHub Pages" → **Run workflow**.

## Structure du projet

```
hexworld/
├── index.html
├── .github/
│   └── workflows/
│       └── deploy.yml       ← workflow de déploiement
└── src/
    ├── main.js              ← bootstrap Babylon.js
    ├── world/
    │   ├── HexMap.js        ← grille axiale + géométrie lissée
    │   └── HexCell.js       ← classe de base des cases
    ├── tiles/
    │   └── TileTypes.js     ← classes de terrain + factory + biomeRanges
    ├── utils/
    │   └── Perlin.js        ← bruit fractal multi-octaves
    └── ui/
        └── DebugPanel.js    ← panneau de debug
```
