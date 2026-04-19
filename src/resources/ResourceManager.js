/**
 * ResourceManager — gère le stock de ressources du joueur.
 */
export class ResourceManager {
  constructor() {
    this.resources = {
      population: { value: 0,  max: 50,  icon: '👥', label: 'Population', color: '#58a6ff' },
      or:         { value: 10, max: 999, icon: '✦',  label: 'Or',         color: '#e3b341' },
      bois:       { value: 5,  max: 500, icon: '▲',  label: 'Bois',       color: '#7ee787' },
      pierre:     { value: 5,  max: 500, icon: '⬡',  label: 'Pierre',     color: '#8b949e' },
      ble:        { value: 5,  max: 500, icon: '❋',  label: 'Blé',        color: '#d29922' },
      poisson:    { value: 0,  max: 200, icon: '◈',  label: 'Poisson',    color: '#40a9ff' },
    };

    this._resourceMap = {
      'Nourriture': 'ble', 'Bois': 'bois', 'Minerai': 'pierre',
      'Poisson': 'poisson', 'Sel': 'or', 'Sable': 'pierre',
    };

    this._tickAccum   = 0;
    this.tickInterval = 30;
    this._allBuildings = [];  // référence mise à jour depuis main
  }

  setBuildings(arr) { this._allBuildings = arr; }

  update(dtIngame) {
    this._tickAccum += dtIngame;
    if (this._tickAccum >= this.tickInterval) {
      this._tickAccum -= this.tickInterval;
      this._produce();
    }
  }

  _produce() {
    for (const b of this._allBuildings) {
      if (!b.resource || !b.productionRate) continue;
      const key = this._resourceMap[b.resource] ?? b.resource.toLowerCase();
      if (this.resources[key]) this.add(key, b.productionRate);
    }
  }

  add(key, amount) {
    const r = this.resources[key];
    if (r) r.value = Math.min(r.max, r.value + amount);
  }

  spend(key, amount) {
    const r = this.resources[key];
    if (!r || r.value < amount) return false;
    r.value -= amount; return true;
  }

  getAll() {
    return Object.entries(this.resources).map(([key, r]) => ({ key, ...r }));
  }
}
