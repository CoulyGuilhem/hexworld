/**
 * Building — classe de base pour tous les bâtiments.
 * Utilise cell.buildCapacity (propriété) et cell.getRemainingCapacity() (méthode).
 */
export class Building {
  constructor({ id, name, description, weight, allowedBiomes = [], minLevel = 0, maxLevel = 10 }) {
    this.id            = id;
    this.name          = name;
    this.description   = description;
    this.weight        = weight;
    this.allowedBiomes = allowedBiomes;
    this.minLevel      = minLevel;
    this.maxLevel      = maxLevel;
    this.mesh          = null;
    this.cell          = null;
  }

  getName()        { return this.name; }
  getDescription() { return this.description; }

  /**
   * Vérifie si ce bâtiment peut être placé sur une case.
   * @param {import('../world/HexCell.js').HexCell} cell
   * @returns {{ ok: boolean, reason: string }}
   */
  canPlaceOn(cell) {
    const remaining = cell.getRemainingCapacity();
    if (this.weight > remaining) {
      return { ok: false, reason: `Capacité insuffisante (besoin ${this.weight}, dispo ${remaining})` };
    }
    if (this.allowedBiomes.length > 0 && !this.allowedBiomes.includes(cell.getName())) {
      return { ok: false, reason: `Biome incompatible (${cell.getName()})` };
    }
    if (cell.heightLevel < this.minLevel || cell.heightLevel > this.maxLevel) {
      return { ok: false, reason: `Niveau hors plage (niveau ${cell.heightLevel})` };
    }
    return { ok: true, reason: '' };
  }

  getInfoData() {
    return [
      ['Bâtiment', this.getName()],
      ['Poids',    this.weight],
      ['Biomes',   this.allowedBiomes.length ? this.allowedBiomes.join(', ') : 'Tous'],
    ];
  }

  dispose() {
    if (this.mesh) {
      this.mesh.material?.dispose();
      this.mesh.dispose();
      this.mesh = null;
    }
  }
}
