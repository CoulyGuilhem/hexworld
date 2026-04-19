import { Perlin } from '../utils/Perlin.js';
import { createTile, DEFAULT_BIOME_RANGES } from '../tiles/TileTypes.js';
import { PropFactory } from './PropFactory.js';

/**
 * HexMap — grille hexagonale avec géométrie vertex lissée.
 *
 * ── Pipeline de génération de hauteur ────────────────────────────────────────
 *
 *  1. Perlin → float [0, 1]          (bruit multi-octaves)
 *  2. × falloff                       (forme d'île)
 *  3. × 10 → round → baseLevel [0,10] (quantification)
 *  4. + heightOffset                  (décalage global [-5, +5])
 *  5. → rawLevel [-5, 15]             (stocké dans cell.heightLevel)
 *
 *  Hauteur visuelle = max(0, rawLevel) × tileHeight
 *  Biome = lookup dans biomeTable[rawLevel]
 *
 * ── Lissage géométrique ──────────────────────────────────────────────────────
 * Chaque hexagone est construit avec VertexData : 7 vertices en haut
 * (centre + 6 coins), 6 en bas. Les coins sont lissés en moyennant la hauteur
 * avec les voisins partageant ce coin.
 */
export class HexMap {
  constructor(config) {
    this.BABYLON              = config.BABYLON;
    this.scene                = config.scene;
    this.radius               = config.radius            ?? 8;
    this.hexSize              = config.hexSize           ?? 1.0;
    this.hexGap               = config.hexGap            ?? 0.05;
    this.tileHeight           = config.tileHeight        ?? 0.5;
    this.noiseScale           = config.noiseScale        ?? 2.4;
    this.noiseOctaves         = config.noiseOctaves      ?? 5;
    this.noisePersistence     = config.noisePersistence  ?? 0.55;
    this.heightOffset         = config.heightOffset      ?? 0;    // [-5, +5]
    this.biomeRanges          = config.biomeRanges       ?? DEFAULT_BIOME_RANGES;
    this.seed                 = config.seed              ?? Math.random();

    this.cells        = new Map();
    this._propRoots   = [];  // noeuds racines des props décoratifs
    this._perlin      = new Perlin(this.seed);
    this._biomePerlin = new Perlin(this.seed + 0.31415);
    this._selectedCell = null;
    this._propFactory  = new PropFactory(config.BABYLON, config.scene);

    this._generate();
    this._computeCapacities();
    this._buildMeshes();
    this._buildProps();
  }

  // ─── Utilitaires ─────────────────────────────────────────────────────────────

  _key(q, r) { return `${q},${r}`; }

  _axialToWorld(q, r) {
    const s = this.hexSize - this.hexGap;
    return { x: s * Math.sqrt(3) * (q + r / 2), z: s * 1.5 * r };
  }

  static HEX_DIRS = [[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];

  _neighbors(q, r) {
    return HexMap.HEX_DIRS
      .map(([dq, dr]) => this.cells.get(this._key(q + dq, r + dr)))
      .filter(Boolean);
  }

  _cornerOffsets() {
    const r = this.hexSize - this.hexGap;
    return Array.from({ length: 6 }, (_, i) => {
      const a = (Math.PI / 180) * (30 + 60 * i);
      return { x: r * Math.cos(a), z: r * Math.sin(a) };
    });
  }

  // ─── Génération ──────────────────────────────────────────────────────────────

  _generate() {
    const { radius, noiseScale, noiseOctaves, noisePersistence, seed, heightOffset } = this;
    const ox = seed * 100, oy = (seed * 7919) % 100;

    for (let q = -radius; q <= radius; q++) {
      const rMin = Math.max(-radius, -q - radius);
      const rMax = Math.min(radius,  -q + radius);
      for (let r = rMin; r <= rMax; r++) {
        // ── Falloff d'île ─────────────────────────────────────────
        const dist    = Math.sqrt(q*q + r*r + q*r) / radius;
        const falloff = 1 - Math.pow(Math.max(0, (dist - 0.35) / 0.65), 2.2);

        // ── Bruit → baseLevel [0, 10] ─────────────────────────────
        const nx  = (q / radius) * noiseScale + ox;
        const ny  = (r / radius) * noiseScale + oy;
        const raw = this._perlin.octave(nx, ny, noiseOctaves, noisePersistence);
        const baseLevel = Math.round(Math.max(0, Math.min(1, raw * falloff)) * 10);

        // ── Application de l'offset → rawLevel [-5, 15] ───────────
        const rawLevel = Math.max(-5, Math.min(15, baseLevel + heightOffset));

        // ── Bruit de biome ────────────────────────────────────────
        const bx = (q / radius) * noiseScale * 3 + oy;
        const by = (r / radius) * noiseScale * 3 + ox;
        const biomeSeed = (this._biomePerlin.octave(bx, by, 2, 0.5) + 0.0001) % 1;

        this.cells.set(this._key(q, r), createTile(rawLevel, { q, r }, biomeSeed, this.biomeRanges));
      }
    }
  }

  _computeCapacities() {
    for (const cell of this.cells.values()) {
      cell.computeBuildCapacity(this._neighbors(cell.q, cell.r));
    }
  }

  /**
   * Construit le mesh d'un hexagone = prisme droit (dessus plat).
   * Vertices :
   *   [0]      centre haut
   *   [1..6]   coins haut (tous à topY)
   *   [7..12]  coins bas latéraux (y=0)
   *   [13]     centre bas
   *   [14..19] coins bas fond (dupliqués pour normales séparées)
   */
  _buildHexMesh(cell) {
    const { BABYLON, scene, tileHeight } = this;
    const corners = this._cornerOffsets();
    const { x: cx, z: cz } = this._axialToWorld(cell.q, cell.r);
    const topY = cell.getExtrudeHeight(tileHeight);
    const s    = this.hexSize - this.hexGap;

    const positions = [], normals = [], uvs = [], indices = [];

    // [0] centre haut
    positions.push(0, topY, 0); uvs.push(0.5, 0.5);
    // [1..6] coins haut — tous à topY (prisme droit)
    for (let i = 0; i < 6; i++) {
      positions.push(corners[i].x, topY, corners[i].z);
      uvs.push(0.5 + corners[i].x / (2*s), 0.5 + corners[i].z / (2*s));
    }
    // [7..12] coins bas latéraux
    for (let i = 0; i < 6; i++) {
      positions.push(corners[i].x, 0, corners[i].z);
      uvs.push(i / 6, 0);
    }
    // [13] centre bas
    positions.push(0, 0, 0); uvs.push(0.5, 0.5);
    // [14..19] coins bas fond
    for (let i = 0; i < 6; i++) {
      positions.push(corners[i].x, 0, corners[i].z);
      uvs.push(0.5 + corners[i].x / (2*s), 0.5 + corners[i].z / (2*s));
    }

    // Babylon.js utilise le winding CW vu de face (right-hand, Y-up, left-hand indices)
    // Dessus — vu du dessus (+Y), CW = ordre (0, i+1, i+2)
    for (let i = 0; i < 6; i++) {
      indices.push(0, 1 + i, 1 + ((i+1)%6));
    }
    // Côtés — vu de l'extérieur, CW
    for (let i = 0; i < 6; i++) {
      const tA = 1+i, tB = 1+((i+1)%6), bA = 7+i, bB = 7+((i+1)%6);
      indices.push(tA, bA, tB);
      indices.push(bA, bB, tB);
    }
    // Dessous — vu du dessous (-Y), CW
    for (let i = 0; i < 6; i++) {
      indices.push(13, 14+((i+1)%6), 14+i);
    }

    const vCount = positions.length / 3;
    for (let i = 0; i < vCount; i++) normals.push(0, 1, 0);
    BABYLON.VertexData.ComputeNormals(positions, indices, normals);

    const mesh = new BABYLON.Mesh(`hex_${cell.q}_${cell.r}`, scene);
    const vd = new BABYLON.VertexData();
    vd.positions = positions; vd.indices = indices;
    vd.normals = normals; vd.uvs = uvs;
    vd.applyToMesh(mesh);

    mesh.position.set(cx, 0, cz);
    const mat = new BABYLON.StandardMaterial(`mat_${cell.q}_${cell.r}`, scene);
    mat.diffuseColor  = cell.getColor(BABYLON);
    mat.specularColor = new BABYLON.Color3(0.04, 0.04, 0.04);
    mat.backFaceCulling = true;
    mesh.material = mat;
    mesh._hexCell = cell;
    cell.mesh = mesh;
  }

  _buildProps() {
    const hexRadius = this.hexSize - this.hexGap;
    for (const cell of this.cells.values()) {
      const { x: wx, z: wz } = this._axialToWorld(cell.q, cell.r);
      const topY = cell.getExtrudeHeight(this.tileHeight);
      const props = this._propFactory.generate(cell, wx, topY, wz, hexRadius);
      this._propRoots.push(...props);
      cell.propRoots = props;  // référence pour dispose
    }
  }

  _buildMeshes() {
    for (const cell of this.cells.values()) this._buildHexMesh(cell);
  }

  // ─── Sélection ───────────────────────────────────────────────────────────────

  selectMesh(pickedMesh) {
    const { BABYLON } = this;
    const cell = pickedMesh?._hexCell ?? null;
    if (!cell) return null;
    if (this._selectedCell === cell) {
      cell.deselect(BABYLON); this._selectedCell = null; return null;
    }
    if (this._selectedCell) this._selectedCell.deselect(BABYLON);
    cell.select(BABYLON);
    this._selectedCell = cell;
    return cell;
  }

  get selectedCell() { return this._selectedCell; }

  // ─── Rebuild ─────────────────────────────────────────────────────────────────

  rebuild(newConfig = {}) {
    this._selectedCell = null;
    for (const cell of this.cells.values()) cell.dispose();
    this.cells.clear();
    // Dispose tous les props
    for (const root of this._propRoots) {
      root.getChildMeshes().forEach(m => { m.material?.dispose(); m.dispose(); });
      root.dispose();
    }
    this._propRoots = [];

    Object.assign(this, newConfig);
    if (newConfig.seed !== undefined) {
      this._perlin      = new Perlin(newConfig.seed);
      this._biomePerlin = new Perlin(newConfig.seed + 0.31415);
    }

    this._generate();
    this._computeCapacities();
    this._buildMeshes();
    this._buildProps();
  }

  regenerate() {
    this.seed = Math.random();
    this.rebuild({ seed: this.seed });
  }
}
