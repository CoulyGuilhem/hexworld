import { StorageBuilding } from '../StorageBuilding.js';
export class Warehouse extends StorageBuilding {
  constructor() {
    super({
      id: 'warehouse', name: 'Entrepôt', weight: 1,
      description: 'Stocke des ressources variées.',
      allowedBiomes: [], storageCapacity: 20,
      minLevel: 1, maxLevel: 8,
    });
  }
}
