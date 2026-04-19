import { HexCell } from '../world/HexCell.js';

// ── Classes de terrain ────────────────────────────────────────────────────────

export class DeepWaterTile extends HexCell {
  getName()         { return "Eau profonde"; }
  getColor(B)       { return new B.Color3(0.06, 0.18, 0.52); }
  getBaseCapacity() { return 0; }
  getInfoData() { return [...super.getInfoData(), ["Navigable","Oui"],["Ressource","Poisson"]]; }
}
export class ShallowWaterTile extends HexCell {
  getName()         { return "Eau côtière"; }
  getColor(B)       { return new B.Color3(0.16, 0.42, 0.72); }
  getBaseCapacity() { return 0; }
  getInfoData() { return [...super.getInfoData(), ["Navigable","Oui"],["Ressource","Sel"]]; }
}
export class BeachTile extends HexCell {
  getName()         { return "Plage"; }
  getColor(B)       { return new B.Color3(0.87, 0.81, 0.56); }
  getBaseCapacity() { return 2; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Oui"],["Ressource","Sable"]]; }
}
export class PlainTile extends HexCell {
  getName()         { return "Plaine"; }
  getColor(B)       { return new B.Color3(0.44, 0.73, 0.28); }
  getBaseCapacity() { return 4; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Oui"],["Ressource","Nourriture"]]; }
}
export class ForestTile extends HexCell {
  getName()         { return "Forêt"; }
  getColor(B)       { return new B.Color3(0.13, 0.44, 0.16); }
  getBaseCapacity() { return 3; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Limité"],["Ressource","Bois"]]; }
}
export class MountainTile extends HexCell {
  getName()         { return "Montagne"; }
  getColor(B)       { return new B.Color3(0.50, 0.45, 0.38); }
  getBaseCapacity() { return 1; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Non"],["Ressource","Minerai"]]; }
}
export class SnowTile extends HexCell {
  getName()         { return "Sommet enneigé"; }
  getColor(B)       { return new B.Color3(0.91, 0.94, 0.97); }
  getBaseCapacity() { return 0; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Non"],["Ressource","Aucune"]]; }
}

export const TILE_CLASSES = {
  DeepWater: DeepWaterTile, ShallowWater: ShallowWaterTile,
  Beach: BeachTile, Plain: PlainTile, Forest: ForestTile,
  Mountain: MountainTile, Snow: SnowTile,
};

/**
 * Biomes par défaut.
 * Chaque biome = UN seul type de tile + range de rawLevel.
 * Les ranges PEUVENT se chevaucher : si un rawLevel est couvert par plusieurs
 * biomes, le biomeSeed [0,1) détermine lequel est choisi (tirage uniforme
 * parmi les candidats, pondéré par le champ `weight`).
 *
 * Exemple de chevauchement voulu :
 *   Forêt [2,6] et Montagne [5,9] se chevauchent sur [5,6]
 *   → aux niveaux 5 et 6, Forêt ou Montagne selon le biomeSeed
 */
export const DEFAULT_BIOME_RANGES = [
  { name: 'deep_water',  label: 'Eau profonde',   tileType: 'DeepWater',    min: -5, max:  0, weight: 1 },
  { name: 'shallow',     label: 'Eau côtière',    tileType: 'ShallowWater', min:  1, max:  1, weight: 1 },
  { name: 'beach',       label: 'Plage',          tileType: 'Beach',        min:  1, max:  2, weight: 1 },
  { name: 'plain',       label: 'Plaine',         tileType: 'Plain',        min:  2, max:  5, weight: 2 },
  { name: 'forest',      label: 'Forêt',          tileType: 'Forest',       min:  3, max:  7, weight: 2 },
  { name: 'mountain',    label: 'Montagne',       tileType: 'Mountain',     min:  6, max: 10, weight: 2 },
  { name: 'snow',        label: 'Sommet enneigé', tileType: 'Snow',         min:  9, max: 15, weight: 1 },
];

/**
 * Factory — sélectionne le biome parmi tous les biomes candidats pour ce rawLevel.
 * S'il y a plusieurs candidats, tirage pondéré via biomeSeed.
 */
export function createTile(rawLevel, coords, biomeSeed, biomeRanges = DEFAULT_BIOME_RANGES) {
  const heightLevel    = Math.max(0, Math.min(10, rawLevel));
  const effectiveLevel = Math.max(-5, Math.min(15, rawLevel));

  // Tous les biomes qui couvrent ce niveau
  const candidates = biomeRanges.filter(
    b => effectiveLevel >= b.min && effectiveLevel <= b.max
  );

  // Fallback si aucun biome ne couvre ce niveau
  if (candidates.length === 0) {
    const TileClass = rawLevel <= 0 ? DeepWaterTile : SnowTile;
    return new TileClass({ ...coords, heightLevel, rawLevel });
  }

  // Tirage pondéré parmi les candidats
  const totalWeight = candidates.reduce((s, c) => s + (c.weight ?? 1), 0);
  let pick = biomeSeed * totalWeight;
  let chosen = candidates[candidates.length - 1];
  for (const c of candidates) {
    pick -= (c.weight ?? 1);
    if (pick <= 0) { chosen = c; break; }
  }

  const TileClass = TILE_CLASSES[chosen.tileType];
  return new TileClass({ ...coords, heightLevel, rawLevel });
}
