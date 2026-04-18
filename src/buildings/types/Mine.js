import { ProductionBuilding } from '../ProductionBuilding.js';
export class Mine extends ProductionBuilding {
  constructor() {
    super({
      id: 'mine', name: 'Mine', weight: 3,
      description: 'Extrait du minerai des flancs rocheux.',
      allowedBiomes: ['Montagne', 'Sommet enneigé'], resource: 'Minerai', productionRate: 2,
      minLevel: 5, maxLevel: 10,
    });
  }
}
