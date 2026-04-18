import { Building } from './Building.js';

/**
 * ProductionBuilding — bâtiment qui produit des ressources au fil du temps.
 * Hérite de Building et ajoute la notion de production par tour.
 */
export class ProductionBuilding extends Building {
  /**
   * @param {object} opts - tous les params de Building, plus :
   * @param {string} opts.resource      - nom de la ressource produite
   * @param {number} opts.productionRate - unités produites par tour
   */
  constructor(opts) {
    super(opts);
    this.resource       = opts.resource       ?? 'Inconnu';
    this.productionRate = opts.productionRate ?? 1;
  }

  getInfoData() {
    return [
      ...super.getInfoData(),
      ['Ressource', this.resource],
      ['Production', `${this.productionRate} / tour`],
    ];
  }
}
