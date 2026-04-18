import { HexCell } from '../world/HexCell.js';

/**
 * Classes de terrain — héritent toutes de HexCell.
 * Chaque classe surcharge : getName(), getColor(), getBaseCapacity(), getInfoData()
 *
 * Système de biomes :
 *   rawLevel [-5, 15] → lookup dans biomeRanges → tirage pondéré → TileClass
 *   heightLevel = clamp(rawLevel, 0, 10) → hauteur visuelle
 */

// ── Classes de terrain ────────────────────────────────────────────────────────

export class DeepWaterTile extends HexCell {
  getName()           { return "Eau profonde"; }
  getColor(B)         { return new B.Color3(0.06, 0.18, 0.52); }
  getBaseCapacity()   { return 0; }
  getInfoData() { return [...super.getInfoData(), ["Navigable","Oui"], ["Ressource","Poisson"]]; }
}

export class ShallowWaterTile extends HexCell {
  getName()           { return "Eau côtière"; }
  getColor(B)         { return new B.Color3(0.16, 0.42, 0.72); }
  getBaseCapacity()   { return 0; }
  getInfoData() { return [...super.getInfoData(), ["Navigable","Oui"], ["Ressource","Sel"]]; }
}

export class BeachTile extends HexCell {
  getName()           { return "Plage"; }
  getColor(B)         { return new B.Color3(0.87, 0.81, 0.56); }
  getBaseCapacity()   { return 2; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Oui"], ["Ressource","Sable"]]; }
}

export class PlainTile extends HexCell {
  getName()           { return "Plaine"; }
  getColor(B)         { return new B.Color3(0.44, 0.73, 0.28); }
  getBaseCapacity()   { return 4; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Oui"], ["Ressource","Nourriture"]]; }
}

export class ForestTile extends HexCell {
  getName()           { return "Forêt"; }
  getColor(B)         { return new B.Color3(0.13, 0.44, 0.16); }
  getBaseCapacity()   { return 3; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Limité"], ["Ressource","Bois"]]; }
}

export class MountainTile extends HexCell {
  getName()           { return "Montagne"; }
  getColor(B)         { return new B.Color3(0.50, 0.45, 0.38); }
  getBaseCapacity()   { return 1; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Non"], ["Ressource","Minerai"]]; }
}

export class SnowTile extends HexCell {
  getName()           { return "Sommet enneigé"; }
  getColor(B)         { return new B.Color3(0.91, 0.94, 0.97); }
  getBaseCapacity()   { return 0; }
  getInfoData() { return [...super.getInfoData(), ["Constructible","Non"], ["Ressource","Aucune"]]; }
}

// ── Map nom → classe ──────────────────────────────────────────────────────────

export const TILE_CLASSES = {
  DeepWater:    DeepWaterTile,
  ShallowWater: ShallowWaterTile,
  Beach:        BeachTile,
  Plain:        PlainTile,
  Forest:       ForestTile,
  Mountain:     MountainTile,
  Snow:         SnowTile,
};

// ── Ranges de biomes par défaut ───────────────────────────────────────────────

/**
 * Chaque entrée : { name, label, min, max, tiles: [{type, weight}] }
 *   min/max  : bornes inclusives de rawLevel [-5, 15]
 *   type     : clé dans TILE_CLASSES
 *   weight   : poids du tirage aléatoire (relatif)
 */
export const DEFAULT_BIOME_RANGES = [
  {
    name: 'deep_water', label: 'Eau profonde', min: -5, max: 0,
    tiles: [{ type: 'DeepWater', weight: 1 }],
  },
  {
    name: 'coastal', label: 'Zone côtière', min: 1, max: 1,
    tiles: [
      { type: 'ShallowWater', weight: 2 },
      { type: 'Beach',        weight: 1 },
      { type: 'Plain',        weight: 1 },
    ],
  },
  {
    name: 'lowland', label: 'Plaine / Forêt', min: 2, max: 4,
    tiles: [{ type: 'Plain', weight: 2 }, { type: 'Forest', weight: 1 }],
  },
  {
    name: 'highland', label: 'Forêt / Montagne', min: 5, max: 6,
    tiles: [{ type: 'Forest', weight: 1 }, { type: 'Mountain', weight: 2 }],
  },
  {
    name: 'mountain', label: 'Montagne / Neige', min: 7, max: 9,
    tiles: [{ type: 'Mountain', weight: 2 }, { type: 'Snow', weight: 1 }],
  },
  {
    name: 'snow', label: 'Neige', min: 10, max: 15,
    tiles: [{ type: 'Snow', weight: 1 }],
  },
];

// ── Factory ───────────────────────────────────────────────────────────────────

/**
 * Crée la bonne instance de tile selon le rawLevel et les biomeRanges.
 *
 * @param {number} rawLevel    - entier [-5, 15]
 * @param {{ q:number, r:number }} coords
 * @param {number} biomeSeed   - float [0,1) déterministe
 * @param {Array}  biomeRanges - table configurable
 * @returns {HexCell}
 */
export function createTile(rawLevel, coords, biomeSeed, biomeRanges = DEFAULT_BIOME_RANGES) {
  // Hauteur visuelle : clampée à [0, 10]
  const heightLevel = Math.max(0, Math.min(10, rawLevel));
  // Niveau effectif pour le biome : clampé à [-5, 15]
  const effectiveLevel = Math.max(-5, Math.min(15, rawLevel));

  // Premier biome dont le range couvre effectiveLevel
  const biome = biomeRanges.find(b => effectiveLevel >= b.min && effectiveLevel <= b.max)
             ?? biomeRanges[biomeRanges.length - 1];

  // Tirage pondéré
  const totalWeight = biome.tiles.reduce((s, t) => s + t.weight, 0);
  let pick = biomeSeed * totalWeight;
  let chosen = biome.tiles[biome.tiles.length - 1].type;
  for (const t of biome.tiles) {
    pick -= t.weight;
    if (pick <= 0) { chosen = t.type; break; }
  }

  const TileClass = TILE_CLASSES[chosen];
  return new TileClass({ ...coords, heightLevel, rawLevel });
}
