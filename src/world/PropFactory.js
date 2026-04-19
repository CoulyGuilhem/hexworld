/**
 * PropFactory — génère des éléments décoratifs naturels 3D procéduraux.
 *
 * Chaque prop est un groupe de meshes Babylon assemblés hiérarchiquement.
 * Les positions sur la case sont légèrement aléatoires mais reproductibles
 * via un seed dérivé des coordonnées (q, r).
 *
 * Catalogue :
 *   Forêt        → grands arbres, petits arbres, buissons
 *   Plaine       → fleurs variées, herbes hautes, buissons bas
 *   Plage        → palmiers, rochers arrondis
 *   Eau côtière  → roseaux, rochers affleurants
 *   Montagne     → rochers anguleux, petits pins
 *   Neige        → sapins enneigés, rochers enneigés
 *   Eau profonde → aucun prop
 */
export class PropFactory {
  /**
   * @param {BABYLON} BABYLON
   * @param {BABYLON.Scene} scene
   */
  constructor(BABYLON, scene) {
    this.B     = BABYLON;
    this.scene = scene;
    this._mat  = {};   // cache des matériaux
  }

  // ── Matériaux (mis en cache) ──────────────────────────────────────────────────

  _getMat(key, r, g, b, specR = 0.02, specG = 0.02, specB = 0.02) {
    if (this._mat[key]) return this._mat[key];
    const mat = new this.B.StandardMaterial(key, this.scene);
    mat.diffuseColor  = new this.B.Color3(r, g, b);
    mat.specularColor = new this.B.Color3(specR, specG, specB);
    this._mat[key] = mat;
    return mat;
  }

  get matDarkGreen()    { return this._getMat('propDarkGreen',   0.10, 0.32, 0.10); }
  get matMidGreen()     { return this._getMat('propMidGreen',    0.18, 0.48, 0.15); }
  get matLightGreen()   { return this._getMat('propLightGreen',  0.38, 0.65, 0.22); }
  get matPineGreen()    { return this._getMat('propPineGreen',   0.08, 0.25, 0.12); }
  get matSnowPine()     { return this._getMat('propSnowPine',    0.82, 0.88, 0.92); }
  get matBrown()        { return this._getMat('propBrown',       0.38, 0.22, 0.10); }
  get matDarkBrown()    { return this._getMat('propDarkBrown',   0.25, 0.14, 0.06); }
  get matGray()         { return this._getMat('propGray',        0.50, 0.48, 0.44); }
  get matLightGray()    { return this._getMat('propLightGray',   0.72, 0.70, 0.66); }
  get matSnow()         { return this._getMat('propSnow',        0.88, 0.90, 0.94); }
  get matSand()         { return this._getMat('propSand',        0.80, 0.72, 0.48); }
  get matYellow()       { return this._getMat('propYellow',      0.95, 0.85, 0.15); }
  get matRed()          { return this._getMat('propRed',         0.85, 0.18, 0.18); }
  get matPurple()       { return this._getMat('propPurple',      0.55, 0.18, 0.75); }
  get matWhite()        { return this._getMat('propWhite',       0.92, 0.92, 0.92); }
  get matPalmGreen()    { return this._getMat('propPalmGreen',   0.20, 0.55, 0.12); }
  get matReed()         { return this._getMat('propReed',        0.55, 0.48, 0.20); }

  // ── LCG pseudo-random depuis seed ────────────────────────────────────────────

  _lcg(seed) {
    return () => {
      seed = (seed * 1664525 + 1013904223) & 0xffffffff;
      return ((seed >>> 0) / 0xffffffff);
    };
  }

  // ── Point helpers ─────────────────────────────────────────────────────────────

  /** Position aléatoire dans un hex de rayon r, via rng */
  _randPos(rng, hexRadius, y) {
    const angle = rng() * Math.PI * 2;
    const dist  = rng() * hexRadius * 0.72;
    return new this.B.Vector3(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
  }

  // ── Primitives ────────────────────────────────────────────────────────────────

  _box(name, w, h, d, mat, parent, pos) {
    const m = this.B.MeshBuilder.CreateBox(name, { width:w, height:h, depth:d }, this.scene);
    m.material = mat;
    m.parent   = parent;
    m.position = pos;
    return m;
  }

  _cyl(name, dTop, dBot, h, tess, mat, parent, pos) {
    const m = this.B.MeshBuilder.CreateCylinder(name, { diameterTop:dTop, diameterBottom:dBot, height:h, tessellation:tess }, this.scene);
    m.material = mat;
    m.parent   = parent;
    m.position = pos;
    return m;
  }

  _sphere(name, d, mat, parent, pos) {
    const m = this.B.MeshBuilder.CreateSphere(name, { diameter:d, segments:5 }, this.scene);
    m.material = mat;
    m.parent   = parent;
    m.position = pos;
    return m;
  }

  // ── Root invisible ────────────────────────────────────────────────────────────

  _root(name, wx, topY, wz) {
    const root = new this.B.TransformNode(name, this.scene);
    root.position = new this.B.Vector3(wx, topY, wz);
    return root;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // ARBRES
  // ═══════════════════════════════════════════════════════════════════════════════

  /** Grand arbre feuillu */
  _treeBig(name, wx, topY, wz, rng) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.7 + rng() * 0.5;
    const lean  = (rng() - 0.5) * 0.08;
    // Tronc
    const trunk = this._cyl(`${name}_trunk`, 0.06*scale, 0.10*scale, 0.55*scale, 6, this.matBrown, root,
      new this.B.Vector3(0, 0.27*scale, 0));
    trunk.rotation.z = lean;
    // Feuillage (3 sphères étagées)
    const gc = [this.matDarkGreen, this.matMidGreen, this.matLightGreen];
    const hs = [0.48, 0.62, 0.72];
    const rs = [0.32, 0.28, 0.20];
    for (let i = 0; i < 3; i++) {
      this._sphere(`${name}_leaf${i}`, rs[i]*scale*2, gc[i % gc.length], root,
        new this.B.Vector3(lean*1.5, hs[i]*scale, 0));
    }
    return root;
  }

  /** Petit arbre */
  _treeSmall(name, wx, topY, wz, rng) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.4 + rng() * 0.3;
    this._cyl(`${name}_trunk`, 0.04*scale, 0.07*scale, 0.35*scale, 5, this.matBrown, root,
      new this.B.Vector3(0, 0.17*scale, 0));
    this._sphere(`${name}_leaf`, 0.28*scale*2, this.matMidGreen, root,
      new this.B.Vector3(0, 0.42*scale, 0));
    return root;
  }

  /** Sapin / pin */
  _treePine(name, wx, topY, wz, rng, snowy = false) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.55 + rng() * 0.5;
    const mat   = snowy ? this.matSnowPine : this.matPineGreen;
    this._cyl(`${name}_trunk`, 0.03*scale, 0.07*scale, 0.4*scale, 5, this.matBrown, root,
      new this.B.Vector3(0, 0.2*scale, 0));
    // 3 étages de cônes
    const hs = [0.28, 0.48, 0.64];
    const rs = [0.28, 0.20, 0.12];
    for (let i = 0; i < 3; i++) {
      this._cyl(`${name}_layer${i}`, 0, rs[i]*scale*2, (0.22-i*0.04)*scale, 6, mat, root,
        new this.B.Vector3(0, hs[i]*scale, 0));
    }
    return root;
  }

  /** Palmier */
  _treePalm(name, wx, topY, wz, rng) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.6 + rng() * 0.4;
    const lean  = (rng() - 0.5) * 0.3;
    const trunk = this._cyl(`${name}_trunk`, 0.05*scale, 0.09*scale, 0.7*scale, 6, this.matSand, root,
      new this.B.Vector3(0, 0.35*scale, 0));
    trunk.rotation.z = lean;
    // Feuilles en étoile
    for (let i = 0; i < 5; i++) {
      const a   = (i / 5) * Math.PI * 2;
      const lx  = Math.cos(a) * 0.22*scale;
      const lz  = Math.sin(a) * 0.22*scale;
      const leaf = this._box(`${name}_leaf${i}`, 0.28*scale, 0.04*scale, 0.08*scale,
        this.matPalmGreen, root, new this.B.Vector3(lx, 0.68*scale, lz));
      leaf.rotation.y = a;
      leaf.rotation.z = 0.4;
    }
    return root;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // VÉGÉTAUX BAS
  // ═══════════════════════════════════════════════════════════════════════════════

  /** Buisson */
  _bush(name, wx, topY, wz, rng) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.3 + rng() * 0.2;
    const mats  = [this.matDarkGreen, this.matMidGreen, this.matLightGreen];
    for (let i = 0; i < 3; i++) {
      const ox = (rng()-0.5)*0.12*scale, oz = (rng()-0.5)*0.12*scale;
      this._sphere(`${name}_b${i}`, (0.18+rng()*0.10)*scale*2, mats[i], root,
        new this.B.Vector3(ox, 0.10*scale, oz));
    }
    return root;
  }

  /** Fleur (tige + pétales) */
  _flower(name, wx, topY, wz, rng, color) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.15 + rng() * 0.10;
    // Tige
    this._cyl(`${name}_stem`, 0.015*scale, 0.015*scale, 0.25*scale, 4, this.matLightGreen, root,
      new this.B.Vector3(0, 0.12*scale, 0));
    // Centre
    this._sphere(`${name}_center`, 0.06*scale*2, this.matYellow, root,
      new this.B.Vector3(0, 0.26*scale, 0));
    // Pétales
    const mats = { yellow: this.matYellow, red: this.matRed, purple: this.matPurple, white: this.matWhite };
    const pMat = mats[color] ?? this.matWhite;
    for (let i = 0; i < 5; i++) {
      const a  = (i / 5) * Math.PI * 2;
      const px = Math.cos(a) * 0.08*scale;
      const pz = Math.sin(a) * 0.08*scale;
      this._sphere(`${name}_petal${i}`, 0.055*scale*2, pMat, root,
        new this.B.Vector3(px, 0.26*scale, pz));
    }
    return root;
  }

  /** Roseau */
  _reed(name, wx, topY, wz, rng) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.3 + rng() * 0.2;
    this._cyl(`${name}_stem`, 0.02*scale, 0.025*scale, 0.45*scale, 4, this.matReed, root,
      new this.B.Vector3(0, 0.22*scale, 0));
    this._cyl(`${name}_head`, 0.03*scale, 0.04*scale, 0.10*scale, 5, this.matDarkBrown, root,
      new this.B.Vector3(0, 0.42*scale, 0));
    return root;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // ROCHERS
  // ═══════════════════════════════════════════════════════════════════════════════

  /** Rocher arrondi */
  _rockRound(name, wx, topY, wz, rng) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.15 + rng() * 0.18;
    const ry    = rng() * Math.PI * 2;
    const rock  = this._sphere(`${name}_rock`, scale*2, this.matGray, root,
      new this.B.Vector3(0, scale*0.5, 0));
    rock.scaling.y = 0.5 + rng() * 0.4;
    rock.rotation.y = ry;
    return root;
  }

  /** Rocher anguleux (montagne) */
  _rockAngular(name, wx, topY, wz, rng) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.18 + rng() * 0.22;
    const rock  = this._cyl(`${name}_rock`, scale*0.4, scale, scale*1.1, 5, this.matLightGray, root,
      new this.B.Vector3(0, scale*0.55, 0));
    rock.rotation.y = rng() * Math.PI * 2;
    // Petit sommet
    this._cyl(`${name}_top`, 0, scale*0.5, scale*0.4, 5, this.matGray, root,
      new this.B.Vector3(0, scale*1.15, 0));
    return root;
  }

  /** Rocher enneigé */
  _rockSnowy(name, wx, topY, wz, rng) {
    const root  = this._root(name, wx, topY, wz);
    const scale = 0.18 + rng() * 0.20;
    this._cyl(`${name}_rock`, scale*0.5, scale, scale*0.9, 5, this.matGray, root,
      new this.B.Vector3(0, scale*0.45, 0));
    this._sphere(`${name}_snow`, scale*0.9*2, this.matSnow, root,
      new this.B.Vector3(0, scale*0.85, 0));
    return root;
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // ENTRÉE PUBLIQUE — génère les props d'une case
  // ═══════════════════════════════════════════════════════════════════════════════

  /**
   * Génère et place les props décoratifs d'une case.
   * @param {HexCell} cell
   * @param {number}  wx      - position monde X du centre de la case
   * @param {number}  topY    - hauteur du dessus de la case
   * @param {number}  wz      - position monde Z du centre de la case
   * @param {number}  hexRadius - rayon de l'hexagone (pour scatterring)
   * @returns {BABYLON.TransformNode[]} liste des roots créés (pour dispose)
   */
  generate(cell, wx, topY, wz, hexRadius) {
    const biome = cell.getName();
    const seed  = (cell.q * 73856093) ^ (cell.r * 19349663);
    const rng   = this._lcg(seed);
    const props = [];

    const add = (fn) => { const p = fn(); if (p) props.push(p); };
    const pos = (margin = 0.85) => {
      const a = rng() * Math.PI * 2;
      const d = rng() * hexRadius * margin;
      return [wx + Math.cos(a)*d, wz + Math.sin(a)*d];
    };

    switch (biome) {

      case 'Forêt': {
        // 2-4 grands arbres
        const nBig = 2 + Math.floor(rng() * 3);
        for (let i = 0; i < nBig; i++) {
          const [px, pz] = pos();
          add(() => this._treeBig(`prop_${cell.q}_${cell.r}_tb${i}`, px, topY, pz, rng));
        }
        // 1-2 petits arbres
        const nSm = 1 + Math.floor(rng() * 2);
        for (let i = 0; i < nSm; i++) {
          const [px, pz] = pos();
          add(() => this._treeSmall(`prop_${cell.q}_${cell.r}_ts${i}`, px, topY, pz, rng));
        }
        // 1 buisson
        const [bx, bz] = pos(0.6);
        add(() => this._bush(`prop_${cell.q}_${cell.r}_bush`, bx, topY, bz, rng));
        break;
      }

      case 'Plaine': {
        // 0-1 petit arbre
        if (rng() > 0.5) {
          const [px, pz] = pos();
          add(() => this._treeSmall(`prop_${cell.q}_${cell.r}_ts`, px, topY, pz, rng));
        }
        // 2-4 fleurs
        const colors = ['yellow','red','purple','white'];
        const nFlowers = 2 + Math.floor(rng() * 3);
        for (let i = 0; i < nFlowers; i++) {
          const [px, pz] = pos(0.8);
          const color = colors[Math.floor(rng() * colors.length)];
          add(() => this._flower(`prop_${cell.q}_${cell.r}_fl${i}`, px, topY, pz, rng, color));
        }
        // 1 buisson
        if (rng() > 0.4) {
          const [bx, bz] = pos(0.7);
          add(() => this._bush(`prop_${cell.q}_${cell.r}_bu`, bx, topY, bz, rng));
        }
        break;
      }

      case 'Plage': {
        // 0-1 palmier
        if (rng() > 0.35) {
          const [px, pz] = pos(0.6);
          add(() => this._treePalm(`prop_${cell.q}_${cell.r}_palm`, px, topY, pz, rng));
        }
        // 1-2 rochers ronds
        const nR = 1 + Math.floor(rng() * 2);
        for (let i = 0; i < nR; i++) {
          const [px, pz] = pos(0.75);
          add(() => this._rockRound(`prop_${cell.q}_${cell.r}_rr${i}`, px, topY, pz, rng));
        }
        break;
      }

      case 'Eau côtière': {
        // 1-3 roseaux
        const nReed = 1 + Math.floor(rng() * 3);
        for (let i = 0; i < nReed; i++) {
          const [px, pz] = pos(0.7);
          add(() => this._reed(`prop_${cell.q}_${cell.r}_rd${i}`, px, topY, pz, rng));
        }
        // 0-1 petit rocher
        if (rng() > 0.5) {
          const [px, pz] = pos(0.6);
          add(() => this._rockRound(`prop_${cell.q}_${cell.r}_rw`, px, topY, pz, rng));
        }
        break;
      }

      case 'Montagne': {
        // 2-3 rochers anguleux
        const nRock = 2 + Math.floor(rng() * 2);
        for (let i = 0; i < nRock; i++) {
          const [px, pz] = pos(0.8);
          add(() => this._rockAngular(`prop_${cell.q}_${cell.r}_ra${i}`, px, topY, pz, rng));
        }
        // 0-1 petit pin
        if (rng() > 0.55) {
          const [px, pz] = pos(0.65);
          add(() => this._treePine(`prop_${cell.q}_${cell.r}_pine`, px, topY, pz, rng, false));
        }
        break;
      }

      case 'Sommet enneigé': {
        // 1-2 sapins enneigés
        const nPine = 1 + Math.floor(rng() * 2);
        for (let i = 0; i < nPine; i++) {
          const [px, pz] = pos(0.7);
          add(() => this._treePine(`prop_${cell.q}_${cell.r}_sp${i}`, px, topY, pz, rng, true));
        }
        // 1-2 rochers enneigés
        const nSnow = 1 + Math.floor(rng() * 2);
        for (let i = 0; i < nSnow; i++) {
          const [px, pz] = pos(0.75);
          add(() => this._rockSnowy(`prop_${cell.q}_${cell.r}_rs${i}`, px, topY, pz, rng));
        }
        break;
      }

      // Eau profonde → rien
      default: break;
    }

    return props;
  }

  /** Dispose tous les matériaux cachés */
  disposeMaterials() {
    for (const mat of Object.values(this._mat)) mat.dispose();
    this._mat = {};
  }
}
