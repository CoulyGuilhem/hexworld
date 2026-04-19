/**
 * HexCell — classe de base pour toutes les cases hexagonales.
 *
 * Système de hauteur :
 *   heightLevel : entier [0, 10] (clampé), utilisé pour la hauteur visuelle
 *   rawLevel    : entier [-5, 15] (avec offset), stocké pour affichage
 *   hauteur visuelle = max(0, heightLevel) × tileHeight
 *                      (niveau 0 → plancher = tileHeight × 0.25)
 *
 * Système de construction :
 *   buildCapacity : calculée après génération via computeBuildCapacity()
 *   usedWeight    : poids total des bâtiments déjà placés
 *   buildings     : liste des bâtiments sur cette case
 */
export class HexCell {
  constructor({ q, r, heightLevel, rawLevel }) {
    this.q             = q;
    this.r             = r;
    this.heightLevel   = heightLevel;            // entier [0, 10]
    this.rawLevel      = rawLevel ?? heightLevel; // entier [-5, 15]
    this.mesh          = null;
    this.isSelected    = false;
    this.buildCapacity = 0;
    this.usedWeight    = 0;
    /** @type {Array} */
    this.buildings     = [];
    /** @type {BABYLON.TransformNode[]} props décoratifs (arbres, rochers…) */
    this.propRoots     = [];
  }

  // ── À surcharger dans les sous-classes ───────────────────────────────────────

  getName()            { return "Case"; }
  getColor(BABYLON)    { return new BABYLON.Color3(0.5, 0.5, 0.5); }
  /** Capacité de base selon le type de terrain (0 = inconstructible) */
  getBaseCapacity()    { return 0; }

  // ── Hauteur ──────────────────────────────────────────────────────────────────

  /**
   * Hauteur visuelle = heightLevel × tileHeight
   * Niveau 0 → plancher minimal pour rester visible
   * @param {number} tileHeight
   */
  getExtrudeHeight(tileHeight = 0.5) {
    if (this.heightLevel === 0) return tileHeight * 0.25;
    return this.heightLevel * tileHeight;
  }

  // ── Construction ─────────────────────────────────────────────────────────────

  /**
   * Calcule buildCapacity à partir des voisins.
   * Appelé par HexMap après que toutes les cells sont générées.
   * @param {HexCell[]} neighbors
   */
  computeBuildCapacity(neighbors) {
    let cap = this.getBaseCapacity();
    for (const n of neighbors) {
      if (n.getName()     === this.getName())     cap += 0.5;
      if (n.heightLevel   === this.heightLevel)   cap += 0.3;
    }
    this.buildCapacity = Math.min(10, Math.round(cap));
  }

  getRemainingCapacity() { return this.buildCapacity - this.usedWeight; }

  // ── Info panel ───────────────────────────────────────────────────────────────

  getInfoData() {
    return [
      ["Type",      this.getName()],
      ["Q / R",     `${this.q} / ${this.r}`],
      ["Niveau",    `${this.heightLevel} (brut : ${this.rawLevel})`],
      ["Capacité",  `${this.getRemainingCapacity()} / ${this.buildCapacity}`],
    ];
  }

  // ── Sélection visuelle ───────────────────────────────────────────────────────

  select(BABYLON) {
    if (!this.mesh) return;
    this.isSelected = true;
    this.mesh.material.emissiveColor = new BABYLON.Color3(0.28, 0.28, 0.12);
  }

  deselect(BABYLON) {
    if (!this.mesh) return;
    this.isSelected = false;
    this.mesh.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
  }

  dispose() {
    if (this.mesh) {
      this.mesh.material?.dispose();
      this.mesh.dispose();
      this.mesh = null;
    }
    for (const b of this.buildings) {
      if (b.meshRoot) {
        b.meshRoot.getChildMeshes?.().forEach(m => { m.material?.dispose(); m.dispose(); });
        b.meshRoot.dispose?.();
      }
      b.dispose?.();
    }
    this.buildings = [];
    // Les propRoots sont gérés par HexMap._propRoots, on les null ici seulement
    this.propRoots = [];
  }
}
