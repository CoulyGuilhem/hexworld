/**
 * BuildingMeshFactory — modèles 3D procéduraux détaillés.
 *
 * Système de slots : chaque case a jusqu'à 4 emplacements prédéfinis.
 * Le slot est passé à build() pour positionner le bâtiment correctement.
 *
 * Slots (offsets relatifs au centre de la case, avant rotation) :
 *   0 → centre légèrement décalé vers le bas-gauche
 *   1 → haut-droite
 *   2 → bas-gauche
 *   3 → haut-gauche
 *
 * Chaque bâtiment a une rotation de slot pour faire face vers l'extérieur.
 */
export class BuildingMeshFactory {
  constructor(BABYLON, scene) {
    this.B     = BABYLON;
    this.scene = scene;
    this._mat  = {};
  }

  // ── Slots de placement ────────────────────────────────────────────────────────
  // offset XZ + rotation Y selon le nombre de bâtiments déjà sur la case

  // Slots prédéfinis selon le nombre de bâtiments sur la case.
  // Layout par nombre total de bâtiments :
  //   1 bâtiment  → [0] centré
  //   2 bâtiments → [0] gauche, [1] droite
  //   3 bâtiments → triangle
  //   4 bâtiments → carré
  // ox/oz = offset depuis le centre de la case (unités monde, hexSize ≈ 1)
  // ry    = rotation Y du bâtiment (face vers l'extérieur de l'hex)
  static SLOT_LAYOUTS = [
    // 1 bâtiment
    [{ ox:  0.00, oz:  0.00, ry: 0 }],
    // 2 bâtiments
    [{ ox: -0.32, oz:  0.00, ry:  Math.PI * 0.08 },
     { ox:  0.32, oz:  0.00, ry: -Math.PI * 0.08 }],
    // 3 bâtiments
    [{ ox:  0.00, oz: -0.30, ry: 0 },
     { ox: -0.28, oz:  0.20, ry:  Math.PI * 0.33 },
     { ox:  0.28, oz:  0.20, ry: -Math.PI * 0.33 }],
    // 4 bâtiments
    [{ ox: -0.28, oz: -0.22, ry:  Math.PI * 0.12 },
     { ox:  0.28, oz: -0.22, ry: -Math.PI * 0.12 },
     { ox: -0.28, oz:  0.22, ry:  Math.PI * 0.88 },
     { ox:  0.28, oz:  0.22, ry: -Math.PI * 0.88 }],
  ];

  // ── Matériaux (cache) ─────────────────────────────────────────────────────────

  _getMat(key, r, g, b, spec = 0.04) {
    if (this._mat[key]) return this._mat[key];
    const mat = new this.B.StandardMaterial(key, this.scene);
    mat.diffuseColor  = new this.B.Color3(r, g, b);
    mat.specularColor = new this.B.Color3(spec, spec, spec);
    this._mat[key] = mat;
    return mat;
  }

  // Bois et boiseries
  get mWood()       { return this._getMat('mWood',      0.58, 0.34, 0.13); }
  get mDkWood()     { return this._getMat('mDkWood',    0.28, 0.15, 0.05); }
  get mLog()        { return this._getMat('mLog',        0.50, 0.30, 0.11); }
  get mPlank()      { return this._getMat('mPlank',      0.62, 0.40, 0.18); }
  // Pierres
  get mStone()      { return this._getMat('mStone',      0.60, 0.56, 0.50); }
  get mDkStone()    { return this._getMat('mDkStone',    0.35, 0.32, 0.28); }
  get mBrick()      { return this._getMat('mBrick',      0.68, 0.32, 0.20); }
  get mMortar()     { return this._getMat('mMortar',     0.70, 0.68, 0.63); }
  // Toits
  get mThatch()     { return this._getMat('mThatch',     0.70, 0.58, 0.20); }
  get mThatchDk()   { return this._getMat('mThatchDk',   0.52, 0.40, 0.12); }
  get mRoofTile()   { return this._getMat('mRoofTile',   0.60, 0.18, 0.10); }
  get mRoofTileDk() { return this._getMat('mRoofTileDk', 0.42, 0.10, 0.06); }
  get mSlate()      { return this._getMat('mSlate',      0.30, 0.30, 0.35); }
  // Détails
  get mWindow()     { return this._getMat('mWindow',     0.60, 0.75, 0.92, 0.3); }
  get mWindowFr()   { return this._getMat('mWindowFr',   0.22, 0.12, 0.05); }
  get mMetal()      { return this._getMat('mMetal',      0.60, 0.62, 0.65, 0.3); }
  get mRust()       { return this._getMat('mRust',       0.58, 0.28, 0.10); }
  get mGold()       { return this._getMat('mGold',       0.85, 0.70, 0.12, 0.4); }
  get mDirt()       { return this._getMat('mDirt',       0.45, 0.32, 0.18); }
  get mStraw()      { return this._getMat('mStraw',      0.80, 0.70, 0.30); }
  get mRope()       { return this._getMat('mRope',       0.55, 0.45, 0.28); }
  get mSmoke()      { return this._getMat('mSmoke',      0.75, 0.75, 0.78); }
  get mSand()       { return this._getMat('mSand',       0.82, 0.74, 0.50); }

  // ── Primitives ────────────────────────────────────────────────────────────────

  _box(n, w, h, d, mat, par, x=0, y=0, z=0, ry=0, rx=0) {
    const m = this.B.MeshBuilder.CreateBox(n, { width:w, height:h, depth:d }, this.scene);
    m.material = mat; m.parent = par;
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    return m;
  }

  _cyl(n, dT, dB, h, t, mat, par, x=0, y=0, z=0, ry=0, rx=0) {
    const m = this.B.MeshBuilder.CreateCylinder(n,
      { diameterTop:dT, diameterBottom:dB, height:h, tessellation:t }, this.scene);
    m.material = mat; m.parent = par;
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    return m;
  }

  _sph(n, d, mat, par, x=0, y=0, z=0, sx=1, sy=1, sz=1) {
    const m = this.B.MeshBuilder.CreateSphere(n, { diameter:d, segments:6 }, this.scene);
    m.material = mat; m.parent = par;
    m.position.set(x, y, z);
    m.scaling.set(sx, sy, sz);
    return m;
  }

  _torus(n, dia, thick, t, mat, par, x=0, y=0, z=0, rx=0, ry=0) {
    const m = this.B.MeshBuilder.CreateTorus(n, { diameter:dia, thickness:thick, tessellation:t }, this.scene);
    m.material = mat; m.parent = par;
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    return m;
  }

  // Root positionné + orienté selon slot
  _root(id, wx, topY, wz, slot) {
    const s    = slot ?? { ox: 0, oz: 0, ry: 0 };
    const root = new this.B.TransformNode(`bld_${id}`, this.scene);
    root.position.set(wx + s.ox, topY, wz + s.oz);
    root.rotation.y = s.ry;
    return root;
  }

  // ── Sous-composants réutilisables ─────────────────────────────────────────────

  /** Toit à 2 pans, orienté selon l'axe Z */
  _roofGabled(n, w, d, h, mat, par, y0) {
    const base = Math.sqrt(w*w + d*d) * 0.5;
    const r = this.B.MeshBuilder.CreateCylinder(n,
      { diameterTop:0, diameterBottom: base*2*1.04, height:h, tessellation:4 }, this.scene);
    r.material = mat; r.parent = par;
    r.position.set(0, y0 + h/2, 0);
    r.rotation.y = Math.PI/4;
    r.scaling.set(w/base/Math.SQRT2, 1, d/base/Math.SQRT2);
    return r;
  }

  /** Fenêtre avec encadrement (4 boîtes autour d'une vitre) */
  _window(n, par, x, y, z, w=0.10, h=0.09, axis='z') {
    const thick = 0.012, fw = 0.015;
    // Vitre
    const glass = this._box(`${n}_g`, axis==='z'?w:0.01, h, axis==='z'?0.008:w,
      this.mWindow, par, x, y, z);
    // Encadrements
    for (const [lx,ly,lz,lw,lh,ld] of [
      // haut
      [x, y+h/2+fw/2, z, axis==='z'?w+fw*2:0.01, fw, axis==='z'?thick:w+fw*2],
      // bas
      [x, y-h/2-fw/2, z, axis==='z'?w+fw*2:0.01, fw, axis==='z'?thick:w+fw*2],
      // gauche
      [axis==='z'?x-w/2-fw/2:x, y, axis==='z'?z:z-w/2-fw/2, axis==='z'?fw:0.01, h+fw*2, axis==='z'?thick:fw],
      // droite
      [axis==='z'?x+w/2+fw/2:x, y, axis==='z'?z:z+w/2+fw/2, axis==='z'?fw:0.01, h+fw*2, axis==='z'?thick:fw],
      // croisillon vertical
      [x, y, z, axis==='z'?0.008:0.008, h, axis==='z'?thick:w],
    ]) {
      this._box(`${n}_fr${lx}`, lw, lh, ld, this.mWindowFr, par, lx, ly, lz);
    }
    return glass;
  }

  /** Cheminée avec chapeau et fumée */
  _chimney(n, par, x, z, baseY, h=0.18) {
    // Corps
    this._box(`${n}_body`, 0.07, h, 0.07, this.mBrick, par, x, baseY+h/2, z);
    // Chapeau (débord)
    this._box(`${n}_cap`,  0.10, 0.025, 0.10, this.mDkStone, par, x, baseY+h+0.012, z);
    // Fumée (sphères légères semi-transparentes)
    for (let i = 0; i < 3; i++) {
      const sm = this._sph(`${n}_smoke${i}`, 0.05+i*0.02, this.mSmoke, par,
        x + (i-1)*0.015, baseY+h+0.06+i*0.06, z + i*0.01);
      sm.scaling.y = 0.7 + i*0.2;
    }
  }

  /** Clôture en bois le long d'un côté */
  _fence(n, par, x0, z0, x1, z1, nPosts=4) {
    for (let i = 0; i <= nPosts; i++) {
      const t = i / nPosts;
      const px = x0 + (x1-x0)*t, pz = z0 + (z1-z0)*t;
      this._box(`${n}_post${i}`, 0.02, 0.10, 0.02, this.mDkWood, par, px, 0.05, pz);
    }
    // Latte horizontale
    const dx = x1-x0, dz = z1-z0, len = Math.sqrt(dx*dx+dz*dz);
    const mx = (x0+x1)/2, mz = (z0+z1)/2;
    const ry = Math.atan2(dx, dz);
    this._box(`${n}_rail`, len, 0.015, 0.015, this.mLog, par, mx, 0.08, mz, ry);
    this._box(`${n}_rail2`, len, 0.015, 0.015, this.mLog, par, mx, 0.05, mz, ry);
  }

  /** Porte avec encadrement */
  _door(n, par, x, z, w=0.12, h=0.18, axis='z') {
    this._box(`${n}_d`, axis==='z'?w:0.012, h, axis==='z'?0.012:w, this.mDkWood, par, x, h/2, z);
    // Montants
    for (const side of [-1,1]) {
      const ox = axis==='z' ? x+side*(w/2+0.01) : x;
      const oz = axis==='z' ? z : z+side*(w/2+0.01);
      this._box(`${n}_post${side}`, axis==='z'?0.018:0.012, h+0.02, axis==='z'?0.012:0.018,
        this.mDkWood, par, ox, h/2, oz);
    }
    // Linteau
    this._box(`${n}_lintel`, axis==='z'?w+0.04:0.012, 0.018, axis==='z'?0.012:w+0.04,
      this.mDkWood, par, x, h+0.01, z);
  }

  /** Mur en planches (boîtes horizontales alternées) */
  _plankWall(n, par, x, z, w, h, d, axis='z') {
    const nPlanks = Math.round(h / 0.045);
    for (let i = 0; i < nPlanks; i++) {
      const py = (i+0.5) * (h/nPlanks);
      const darker = (i % 2 === 0);
      this._box(`${n}_p${i}`,
        axis==='z'?w:d, h/nPlanks - 0.005, axis==='z'?d:w,
        darker ? this.mDkWood : this.mPlank,
        par, x, py, z);
    }
  }

  /** Mur en pierre avec joints (boîtes alternées) */
  _stoneWall(n, par, x, z, w, h, d, axis='z') {
    const rows = Math.round(h / 0.06);
    for (let r = 0; r < rows; r++) {
      const py = (r+0.5) * (h/rows);
      const offset = (r%2===0) ? 0 : 0.03;
      const cols = Math.round(w / 0.08);
      for (let c = 0; c < cols; c++) {
        const frac = (c+0.5)/cols - 0.5 + offset/w;
        const bx = axis==='z' ? x + frac*w : x;
        const bz = axis==='z' ? z : z + frac*w;
        this._box(`${n}_s${r}_${c}`,
          axis==='z'?w/cols-0.005:d, h/rows-0.006, axis==='z'?d:w/cols-0.005,
          this.mStone, par, bx, py, bz);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════════
  // BÂTIMENTS
  // ═══════════════════════════════════════════════════════════════════════════════

  buildFarm(wx, topY, wz, slot = null) {
    const s = 0.82; // scale global
    const root = this._root(`farm_${wx}_${wz}`, wx, topY, wz, slot);

    // ── Sol / base ──────────────────────────────────────────────────────────────
    this._box('f_ground', 0.52*s, 0.015, 0.44*s, this.mDirt, root, 0, 0.007, 0);

    // ── Maison principale ────────────────────────────────────────────────────────
    const W=0.40*s, H=0.26*s, D=0.30*s;
    // Murs en planches
    this._plankWall('f_front',  root,  0,        -D/2, W, H, 0.012, 'z');
    this._plankWall('f_back',   root,  0,         D/2, W, H, 0.012, 'z');
    this._plankWall('f_left',   root, -W/2,       0,   D, H, 0.012, 'x');
    this._plankWall('f_right',  root,  W/2,       0,   D, H, 0.012, 'x');
    // Toit à 2 pans
    this._roofGabled('f_roof', W+0.02*s, D+0.03*s, 0.16*s, this.mThatch, root, H);
    // Bande de faîtage
    this._box('f_ridge', W+0.02*s, 0.02*s, 0.02*s, this.mThatchDk, root, 0, H+0.16*s, 0);
    // Porte
    this._door('f_door', root, 0, -D/2, 0.10*s, 0.16*s, 'z');
    // Fenêtres (2)
    this._window('f_winL', root, -0.10*s, H*0.62, -D/2);
    this._window('f_winR', root,  0.10*s, H*0.62, -D/2);
    // Cheminée
    this._chimney('f_chim', root, 0.08*s, -0.06*s, H+0.08*s, 0.14*s);

    // ── Grange ──────────────────────────────────────────────────────────────────
    const bx = 0.28*s, GW=0.20*s, GH=0.22*s, GD=0.22*s;
    this._plankWall('fb_front', root, bx,      -GD/2, GW, GH, 0.012, 'z');
    this._plankWall('fb_back',  root, bx,       GD/2, GW, GH, 0.012, 'z');
    this._plankWall('fb_left',  root, bx-GW/2,  0,   GD, GH, 0.012, 'x');
    this._plankWall('fb_right', root, bx+GW/2,  0,   GD, GH, 0.012, 'x');
    this._roofGabled('fb_roof', GW+0.01*s, GD+0.02*s, 0.14*s, this.mThatchDk, root, GH, bx);
    // Grande porte de grange
    this._door('fb_door', root, bx, -GD/2, 0.13*s, 0.18*s, 'z');

    // ── Clôture ──────────────────────────────────────────────────────────────────
    this._fence('f_fen1', root, -0.24*s, -0.20*s,  0.18*s, -0.20*s, 4);
    this._fence('f_fen2', root, -0.24*s, -0.20*s, -0.24*s,  0.20*s, 3);

    // ── Meule de foin ────────────────────────────────────────────────────────────
    this._cyl('f_hay', 0.10*s, 0.10*s, 0.14*s, 8, this.mStraw, root, -0.22*s, 0.07*s, 0.14*s);
    this._sph('f_haytop', 0.10*s, this.mStraw, root, -0.22*s, 0.15*s, 0.14*s, 1, 0.6, 1);

    return root;
  }

  buildSawmill(wx, topY, wz, slot = null) {
    const s = 0.80;
    const root = this._root(`saw_${wx}_${wz}`, wx, topY, wz, slot);

    // Sol
    this._box('s_ground', 0.54*s, 0.015, 0.44*s, this.mDirt, root, 0, 0.007, 0);

    // ── Corps en rondins ────────────────────────────────────────────────────────
    const W=0.36*s, H=0.24*s, D=0.28*s;
    // Murs en rondins (logs empilés)
    for (let i = 0; i < 5; i++) {
      const py = (i+0.5)*H/5;
      this._cyl(`s_logFr${i}`, 0, 0, 0, 0, this.mLog, root); // dummy
      this._box(`s_wF${i}`, W, H/5-0.006, 0.012, i%2?this.mLog:this.mDkWood, root, 0, py, -D/2);
      this._box(`s_wB${i}`, W, H/5-0.006, 0.012, i%2?this.mLog:this.mDkWood, root, 0, py,  D/2);
      this._box(`s_wL${i}`, 0.012, H/5-0.006, D, i%2?this.mDkWood:this.mLog, root, -W/2, py, 0);
      this._box(`s_wR${i}`, 0.012, H/5-0.006, D, i%2?this.mDkWood:this.mLog, root,  W/2, py, 0);
    }
    // Toit en ardoise
    this._roofGabled('s_roof', W+0.02*s, D+0.03*s, 0.15*s, this.mSlate, root, H);
    this._box('s_ridge', W+0.02*s, 0.018*s, 0.018*s, this.mDkStone, root, 0, H+0.15*s, 0);
    // Porte
    this._door('s_door', root, 0.06*s, -D/2, 0.10*s, 0.16*s, 'z');

    // ── Grande roue ─────────────────────────────────────────────────────────────
    const rwx = -W/2 - 0.08*s;
    this._torus('s_wheel', 0.28*s, 0.03*s, 18, this.mMetal, root, rwx, 0.18*s, 0, 0, Math.PI/2);
    // Rayons (6)
    for (let i = 0; i < 6; i++) {
      const a = i/6 * Math.PI;
      const ry2 = Math.cos(a) * 0.13*s, rz2 = Math.sin(a) * 0.13*s;
      this._box(`s_spoke${i}`, 0.012*s, 0.26*s, 0.012*s, this.mDkWood, root,
        rwx, 0.18*s+ry2*0, 0, Math.PI/2, a);
    }
    // Axe de la roue
    this._cyl('s_axle', 0.04*s, 0.04*s, 0.12*s, 8, this.mMetal, root,
      rwx, 0.18*s, 0, 0, Math.PI/2);
    // Lame de scie (disque métallique)
    this._cyl('s_blade', 0.22*s, 0.22*s, 0.012*s, 16, this.mMetal, root,
      0, 0.14*s, 0, 0, Math.PI/2);
    // Dents (approximation)
    this._torus('s_teeth', 0.22*s, 0.014*s, 24, this.mRust, root, 0, 0.14*s, 0, 0, Math.PI/2);

    // ── Pile de bûches ───────────────────────────────────────────────────────────
    for (let i = 0; i < 4; i++) {
      this._cyl(`s_stack${i}`, 0.06*s, 0.06*s, 0.28*s, 6, i%2?this.mWood:this.mLog,
        root, 0.20*s, 0.04*s + Math.floor(i/2)*0.07*s, (i%2-0.5)*0.08*s, 0, Math.PI/2);
    }
    // Scie sur établi
    this._box('s_bench', 0.24*s, 0.04*s, 0.12*s, this.mDkWood, root, 0.10*s, H*0.5, -0.04*s);

    return root;
  }

  buildMine(wx, topY, wz, slot = null) {
    const s = 0.80;
    const root = this._root(`mine_${wx}_${wz}`, wx, topY, wz, slot);

    // Sol en gravier
    this._box('m_ground', 0.54*s, 0.015, 0.48*s, this.mDkStone, root, 0, 0.007, 0);

    // ── Entrée de mine taillée dans la pierre ────────────────────────────────────
    const ez = -0.20*s;
    // Voûte : deux montants + linteau arrondi
    this._stoneWall('m_pilL', root, -0.14*s, ez, 0.06*s, 0.26*s, 0.06*s, 'z');
    this._stoneWall('m_pilR', root,  0.14*s, ez, 0.06*s, 0.26*s, 0.06*s, 'z');
    this._stoneWall('m_lintl', root, 0, ez, 0.32*s, 0.05*s, 0.06*s, 'z');
    // Voûte arrondie au-dessus
    this._sph('m_arch', 0.30*s, this.mDkStone, root, 0, 0.26*s, ez, 1, 0.35, 0.20);
    // Intérieur sombre
    this._box('m_inside', 0.22*s, 0.22*s, 0.06*s, this.mDkStone, root, 0, 0.11*s, ez-0.01*s);

    // ── Bâtiment principal en pierre ─────────────────────────────────────────────
    const W=0.30*s, H=0.22*s, D=0.28*s, bz=0.06*s;
    this._stoneWall('m_wF', root, 0,     -D/2+bz, W, H, 0.012, 'z');
    this._stoneWall('m_wB', root, 0,      D/2+bz, W, H, 0.012, 'z');
    this._stoneWall('m_wL', root, -W/2,   bz,     D, H, 0.012, 'x');
    this._stoneWall('m_wR', root,  W/2,   bz,     D, H, 0.012, 'x');
    this._roofGabled('m_roof', W+0.02*s, D+0.02*s, 0.13*s, this.mSlate, root, H);
    this._window('m_win', root, 0.08*s, H*0.65, -D/2+bz);

    // ── Tour de treuil ───────────────────────────────────────────────────────────
    const tx = 0.20*s, tz = -0.08*s;
    for (let i = 0; i < 4; i++) {
      const a = i/4 * Math.PI*2;
      this._cyl(`m_tp${i}`, 0.025*s, 0.025*s, 0.32*s, 5, this.mDkWood,
        root, tx+Math.cos(a)*0.07*s, 0.16*s, tz+Math.sin(a)*0.07*s);
    }
    // Plateforme de la tour
    this._box('m_tplat', 0.18*s, 0.03*s, 0.18*s, this.mDkWood, root, tx, 0.32*s, tz);
    // Tambour de treuil
    this._cyl('m_drum', 0.06*s, 0.06*s, 0.14*s, 8, this.mMetal, root, tx, 0.38*s, tz, 0, Math.PI/2);
    this._torus('m_handle', 0.04*s, 0.008*s, 8, this.mMetal, root, tx+0.08*s, 0.38*s, tz);
    // Corde descendante
    this._box('m_rope', 0.008*s, 0.24*s, 0.008*s, this.mRope, root, tx, 0.22*s, tz);

    // ── Rails ────────────────────────────────────────────────────────────────────
    for (const rx of [-0.05*s, 0.05*s]) {
      this._box(`m_rail${rx}`, 0.008*s, 0.008*s, 0.42*s, this.mMetal, root, rx, 0.004*s, -0.02*s);
    }
    // Traverses
    for (let i = 0; i < 4; i++) {
      this._box(`m_tie${i}`, 0.14*s, 0.01*s, 0.03*s, this.mDkWood, root, 0, 0.005*s, -0.18*s+i*0.09*s);
    }
    // Wagonnet
    this._box('m_cart', 0.14*s, 0.07*s, 0.10*s, this.mMetal, root, -0.04*s, 0.04*s, -0.14*s);
    this._box('m_cartB', 0.12*s, 0.04*s, 0.08*s, this.mRust, root, -0.04*s, 0.07*s, -0.14*s);

    return root;
  }

  buildWarehouse(wx, topY, wz, slot = null) {
    const s = 0.85;
    const root = this._root(`wh_${wx}_${wz}`, wx, topY, wz, slot);

    // Sol pavé
    const nc = 4;
    for (let r = 0; r < nc; r++) for (let c = 0; c < nc; c++) {
      this._box(`wh_pave${r}_${c}`, 0.56*s/nc-0.004, 0.015, 0.48*s/nc-0.004,
        (r+c)%2===0?this.mStone:this.mMortar, root,
        -0.28*s+(c+0.5)*0.56*s/nc, 0.007, -0.24*s+(r+0.5)*0.48*s/nc);
    }

    // ── Corps en pierres ─────────────────────────────────────────────────────────
    const W=0.50*s, H=0.32*s, D=0.42*s;
    this._stoneWall('wh_wF', root, 0,    -D/2, W, H, 0.013, 'z');
    this._stoneWall('wh_wB', root, 0,     D/2, W, H, 0.013, 'z');
    this._stoneWall('wh_wL', root, -W/2,  0,   D, H, 0.013, 'x');
    this._stoneWall('wh_wR', root,  W/2,  0,   D, H, 0.013, 'x');

    // Toit en tuiles
    this._roofGabled('wh_roof', W+0.03*s, D+0.03*s, 0.18*s, this.mRoofTile, root, H);
    // Faîtage
    this._box('wh_rid', W+0.03*s, 0.025*s, 0.025*s, this.mRoofTileDk, root, 0, H+0.18*s, 0);
    // Débord de toit (avant + arrière)
    this._box('wh_eaveF', W+0.06*s, 0.02*s, 0.04*s, this.mDkWood, root, 0, H, -D/2-0.01*s);
    this._box('wh_eaveB', W+0.06*s, 0.02*s, 0.04*s, this.mDkWood, root, 0, H,  D/2+0.01*s);

    // ── Façade détaillée ─────────────────────────────────────────────────────────
    // Grandes doubles portes
    this._door('wh_doorL', root, -0.08*s, -D/2, 0.09*s, 0.20*s, 'z');
    this._door('wh_doorR', root,  0.08*s, -D/2, 0.09*s, 0.20*s, 'z');
    // Contrefort central
    this._box('wh_ctrf', 0.03*s, H, 0.02*s, this.mDkStone, root, 0, H/2, -D/2);
    // Fenêtres (4 côtés)
    this._window('wh_wFL', root, -0.18*s, H*0.68, -D/2);
    this._window('wh_wFR', root,  0.18*s, H*0.68, -D/2);
    this._window('wh_wBL', root, -0.15*s, H*0.68,  D/2);
    this._window('wh_wBR', root,  0.15*s, H*0.68,  D/2);
    this._window('wh_wLL', root, -W/2, H*0.65, -0.10*s, 0.09, 0.08, 'x');
    this._window('wh_wLR', root, -W/2, H*0.65,  0.10*s, 0.09, 0.08, 'x');
    this._window('wh_wRL', root,  W/2, H*0.65, -0.10*s, 0.09, 0.08, 'x');
    this._window('wh_wRR', root,  W/2, H*0.65,  0.10*s, 0.09, 0.08, 'x');

    // Corniche
    this._box('wh_corn', W+0.03*s, 0.022*s, D+0.03*s, this.mDkStone, root, 0, H+0.01*s, 0);

    // Lanterne sur la façade
    this._box('wh_lanBase', 0.04*s, 0.04*s, 0.04*s, this.mDkWood, root, 0, H*0.72, -D/2-0.06*s);
    this._box('wh_lanGlass', 0.05*s, 0.06*s, 0.05*s, this.mWindow, root, 0, H*0.80, -D/2-0.06*s);
    this._cyl('wh_lanTop', 0, 0.06*s, 0.04*s, 4, this.mRoofTile, root, 0, H*0.87, -D/2-0.06*s);
    // Drapeau
    this._cyl('wh_flag_pole', 0.008*s, 0.008*s, 0.14*s, 4, this.mMetal, root, 0.22*s, H+0.02*s, -D/2-0.01*s);
    this._box('wh_flag', 0.07*s, 0.04*s, 0.005*s, this.mBrick, root, 0.26*s, H+0.10*s, -D/2-0.01*s);

    return root;
  }

  buildFishingHut(wx, topY, wz, slot = null) {
    const s = 0.78;
    const root = this._root(`fh_${wx}_${wz}`, wx, topY, wz, slot);

    // ── Pilotis ──────────────────────────────────────────────────────────────────
    const pilotis = [[-0.14,-0.11],[0.14,-0.11],[-0.14,0.09],[0.14,0.09]];
    for (const [px,pz] of pilotis) {
      this._cyl(`fh_pil${px}`, 0.035*s, 0.04*s, 0.22*s, 5, this.mDkWood,
        root, px*s, -0.11*s, pz*s);
      // Entaille horizontale décorative
      this._box(`fh_band${px}`, 0.05*s, 0.012*s, 0.05*s, this.mLog,
        root, px*s, -0.04*s, pz*s);
    }

    // ── Plancher ─────────────────────────────────────────────────────────────────
    for (let i = 0; i < 5; i++) {
      this._box(`fh_floor${i}`, 0.32*s, 0.025*s, 0.04*s,
        i%2?this.mWood:this.mPlank, root, 0, 0, -0.08*s+i*0.04*s);
    }

    // ── Corps ────────────────────────────────────────────────────────────────────
    const W=0.30*s, H=0.20*s, D=0.24*s;
    this._plankWall('fh_wF', root, 0,    -D/2, W, H, 0.011, 'z');
    this._plankWall('fh_wB', root, 0,     D/2, W, H, 0.011, 'z');
    this._plankWall('fh_wL', root, -W/2,  0,   D, H, 0.011, 'x');
    this._plankWall('fh_wR', root,  W/2,  0,   D, H, 0.011, 'x');
    // Toit de chaume à débord
    this._roofGabled('fh_roof', W+0.04*s, D+0.05*s, 0.14*s, this.mThatch, root, H);
    this._box('fh_ridge', W+0.04*s, 0.018*s, 0.018*s, this.mThatchDk, root, 0, H+0.14*s, 0);
    // Porte
    this._door('fh_door', root, 0, -D/2, 0.09*s, 0.14*s, 'z');
    this._window('fh_win', root, 0.09*s, H*0.65, -D/2, 0.07, 0.06);

    // ── Embarcadère ──────────────────────────────────────────────────────────────
    for (let i = 0; i < 4; i++) {
      this._box(`fh_dock${i}`, 0.32*s, 0.02*s, 0.03*s, this.mDkWood,
        root, 0, -0.01*s, D/2+0.04*s+i*0.04*s);
    }
    // Poteaux d'embarcadère
    for (const px of [-0.13*s, 0.13*s]) {
      this._cyl(`fh_dockpil${px}`, 0.025*s, 0.025*s, 0.12*s, 5, this.mDkWood,
        root, px, -0.06*s, D/2+0.12*s);
    }

    // ── Barque ───────────────────────────────────────────────────────────────────
    const boat = this._sph('fh_boat', 0.24*s, this.mDkWood, root, 0.20*s, -0.06*s, D/2+0.10*s);
    boat.scaling.set(0.6, 0.22, 1);
    // Rame
    this._box('fh_oar', 0.005*s, 0.005*s, 0.22*s, this.mWood, root, 0.22*s, 0.01*s, D/2+0.10*s);
    this._box('fh_oarBlade', 0.012*s, 0.04*s, 0.06*s, this.mDkWood, root, 0.22*s, 0.01*s, D/2+0.21*s);

    // ── Filets suspendus ─────────────────────────────────────────────────────────
    this._cyl('fh_pole', 0.012*s, 0.012*s, 0.22*s, 4, this.mDkWood, root, -W/2-0.04*s, 0.11*s, 0);
    // Filet (grille de boîtes plates)
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      if ((r+c)%2===0)
        this._box(`fh_net${r}${c}`, 0.04*s, 0.002*s, 0.04*s, this.mRope,
          root, -W/2-0.04*s+0.02*s+(c-1.5)*0.038*s, 0.05*s+r*0.04*s, -0.04*s);
    }

    return root;
  }

  // ── Dispatch ──────────────────────────────────────────────────────────────────

  /**
   * @param {string} id
   * @param {number} wx, topY, wz  — position monde
   * @param {number} slotIndex     — index dans SLOTS (0 = seul, 1-3 = multi)
   */
  /**
   * @param {string} id
   * @param {number} wx, topY, wz — position monde du centre de la case
   * @param {number} totalOnCell   — nombre total de bâtiments sur la case APRÈS placement
   * @param {number} slotIndex     — index de ce bâtiment dans la case (0-based)
   */
  build(id, wx, topY, wz, totalOnCell = 1, slotIndex = 0) {
    const layouts = BuildingMeshFactory.SLOT_LAYOUTS;
    const layout  = layouts[Math.min(totalOnCell - 1, layouts.length - 1)];
    const slot    = layout[Math.min(slotIndex, layout.length - 1)];
    switch (id) {
      case 'farm':        return this.buildFarm(wx, topY, wz, slot);
      case 'sawmill':     return this.buildSawmill(wx, topY, wz, slot);
      case 'mine':        return this.buildMine(wx, topY, wz, slot);
      case 'warehouse':   return this.buildWarehouse(wx, topY, wz, slot);
      case 'fishing_hut': return this.buildFishingHut(wx, topY, wz, slot);
      default: {
        const root = this._root(`${id}_${wx}_${wz}`, wx, topY, wz, slot);
        this._box('fb', 0.18, 0.18, 0.18, this.mStone, root, 0, 0.09, 0);
        return root;
      }
    }
  }

  disposeMaterials() {
    for (const mat of Object.values(this._mat)) mat.dispose();
    this._mat = {};
  }
}
