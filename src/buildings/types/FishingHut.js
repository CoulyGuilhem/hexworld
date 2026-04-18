import { ProductionBuilding } from '../ProductionBuilding.js';
export class FishingHut extends ProductionBuilding {
  constructor() {
    super({
      id: 'fishing_hut', name: 'Cabane de pêche', weight: 1,
      description: 'Permet la pêche en eaux côtières.',
      allowedBiomes: ['Plage', 'Eau côtière'], resource: 'Poisson', productionRate: 2,
      minLevel: 0, maxLevel: 2,
    });
  }
}
