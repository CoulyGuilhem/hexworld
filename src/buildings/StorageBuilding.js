import { Building } from './Building.js';

/**
 * StorageBuilding — bâtiment de stockage de ressources.
 * Hérite de Building et ajoute une capacité de stockage.
 */
export class StorageBuilding extends Building {
  /**
   * @param {object} opts - tous les params de Building, plus :
   * @param {string[]} opts.storedResources - ressources acceptées ([] = toutes)
   * @param {number}   opts.storageCapacity - nb d'unités stockables
   */
  constructor(opts) {
    super(opts);
    this.storedResources = opts.storedResources ?? [];
    this.storageCapacity = opts.storageCapacity ?? 10;
    this._stored         = {};  // { nomRessource: quantité }
  }

  getInfoData() {
    return [
      ...super.getInfoData(),
      ['Capacité',  this.storageCapacity],
      ['Accepte',   this.storedResources.length ? this.storedResources.join(', ') : 'Tout'],
    ];
  }
}
