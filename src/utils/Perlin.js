/**
 * Perlin noise 2D — implémentation classique avec permutation table
 */
export class Perlin {
  constructor(seed = Math.random()) {
    this.perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    for (let i = 0; i < 256; i++) p[i] = i;

    // Fisher-Yates shuffle with seed-based LCG
    let s = (seed * 2147483647) | 0;
    for (let i = 255; i > 0; i--) {
      s = (s * 1664525 + 1013904223) & 0xffffffff;
      const j = ((s >>> 0) % (i + 1));
      [p[i], p[j]] = [p[j], p[i]];
    }
    for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
  }

  _fade(t) { return t * t * t * (t * (t * 6 - 15) + 10); }
  _lerp(a, b, t) { return a + t * (b - a); }

  _grad(hash, x, y) {
    const h = hash & 3;
    const u = h < 2 ? x : y;
    const v = h < 2 ? y : x;
    return ((h & 1) ? -u : u) + ((h & 2) ? -v : v);
  }

  noise2D(x, y) {
    const X = Math.floor(x) & 255;
    const Y = Math.floor(y) & 255;
    x -= Math.floor(x);
    y -= Math.floor(y);
    const u = this._fade(x);
    const v = this._fade(y);
    const a = this.perm[X] + Y;
    const b = this.perm[X + 1] + Y;
    return this._lerp(
      this._lerp(this._grad(this.perm[a], x, y), this._grad(this.perm[b], x - 1, y), u),
      this._lerp(this._grad(this.perm[a + 1], x, y - 1), this._grad(this.perm[b + 1], x - 1, y - 1), u),
      v
    );
  }

  /**
   * Bruit fractal multi-octaves — retourne un float [0, 1]
   * @param {number} x
   * @param {number} y
   * @param {number} octaves
   * @param {number} persistence
   * @param {number} lacunarity
   * @returns {number} valeur dans [0, 1]
   */
  octave(x, y, octaves = 5, persistence = 0.55, lacunarity = 2.0) {
    let value = 0, amplitude = 1, frequency = 1, maxValue = 0;
    for (let i = 0; i < octaves; i++) {
      value += this.noise2D(x * frequency, y * frequency) * amplitude;
      maxValue += amplitude;
      amplitude *= persistence;
      frequency *= lacunarity;
    }
    const raw = value / maxValue;
    return Math.max(0, Math.min(1, (raw + 0.7) / 1.4));
  }

  /**
   * Bruit multi-octaves quantifié — retourne un entier [0, 10].
   * Le falloff (0–1) est appliqué avant la quantification pour créer
   * une forme d'île (bords → niveau 0, centre → niveaux hauts).
   *
   * @param {number} x
   * @param {number} y
   * @param {number} falloff   - coefficient d'île [0, 1], 1 = plein centre
   * @param {number} octaves
   * @param {number} persistence
   * @returns {number} entier dans [0, 10]
   */
  octaveInt(x, y, falloff = 1, octaves = 5, persistence = 0.55) {
    const raw = this.octave(x, y, octaves, persistence);
    // Application du falloff puis quantification sur 11 niveaux (0–10)
    const scaled = raw * falloff;
    return Math.round(Math.max(0, Math.min(1, scaled)) * 10);
  }
}
