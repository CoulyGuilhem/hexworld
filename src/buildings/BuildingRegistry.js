import { Sawmill }      from './types/Sawmill.js';
import { Farm }         from './types/Farm.js';
import { Mine }         from './types/Mine.js';
import { Warehouse }    from './types/Warehouse.js';
import { FishingHut }   from './types/FishingHut.js';

/**
 * BuildingRegistry — catalogue centralisé de tous les types de bâtiments.
 *
 * Permet de :
 *   - lister tous les bâtiments disponibles
 *   - filtrer ceux qui sont compatibles avec une case donnée
 *   - instancier un bâtiment par son id
 */
export class BuildingRegistry {
  constructor() {
    /** @type {Map<string, function(): Building>} id → factory */
    this._factories = new Map([
      ['sawmill',      () => new Sawmill()],
      ['farm',         () => new Farm()],
      ['mine',         () => new Mine()],
      ['warehouse',    () => new Warehouse()],
      ['fishing_hut',  () => new FishingHut()],
    ]);
  }

  /** Crée une nouvelle instance d'un bâtiment par son id */
  create(id) {
    const factory = this._factories.get(id);
    if (!factory) throw new Error(`Bâtiment inconnu : ${id}`);
    return factory();
  }

  /** Retourne toutes les instances (pour afficher le catalogue) */
  getAll() {
    return [...this._factories.keys()].map(id => this.create(id));
  }

  /**
   * Retourne les bâtiments compatibles avec une case donnée.
   * @param {import('../world/HexCell.js').HexCell} cell
   * @returns {{ building: Building, check: {ok,reason} }[]}
   */
  getCompatible(cell) {
    return this.getAll().map(b => ({
      building: b,
      check:    b.canPlaceOn(cell),
    }));
  }
}
