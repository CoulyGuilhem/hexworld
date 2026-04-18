import { ProductionBuilding } from '../ProductionBuilding.js';
export class Sawmill extends ProductionBuilding {
  constructor() {
    super({
      id: 'sawmill', name: 'Scierie', weight: 2,
      description: 'Transforme les arbres en bois de construction.',
      allowedBiomes: ['Forêt'], resource: 'Bois', productionRate: 3,
      minLevel: 2, maxLevel: 7,
    });
  }
}
