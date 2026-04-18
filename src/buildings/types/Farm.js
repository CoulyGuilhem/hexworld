import { ProductionBuilding } from '../ProductionBuilding.js';
export class Farm extends ProductionBuilding {
  constructor() {
    super({
      id: 'farm', name: 'Ferme', weight: 2,
      description: 'Cultive des terres pour produire de la nourriture.',
      allowedBiomes: ['Plaine', 'Plage'], resource: 'Nourriture', productionRate: 4,
      minLevel: 1, maxLevel: 5,
    });
  }
}
