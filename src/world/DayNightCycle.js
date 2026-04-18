/**
 * DayNightCycle — gère le cycle jour/nuit en 24h simulées.
 *
 * L'heure tourne de 0.0 (minuit) à 24.0 (minuit suivant).
 * La vitesse est configurable : speed=1 → 24 min réelles = 24h ingame
 *                               speed=60 → 24 sec réelles = 24h ingame
 *
 * Phases (hour) :
 *   0–4   nuit profonde
 *   4–6   aube
 *   6–8   matin
 *   8–17  journée
 *   17–19 après-midi / golden hour
 *   19–21 crépuscule
 *   21–24 nuit
 *
 * Expose :
 *   .hour          → float [0, 24)
 *   .phase         → string
 *   .sunIntensity  → [0,1] pour les lumières Babylon
 *   .skyColor      → { r,g,b } interpolé selon la phase
 *   .update(dt)    → à appeler chaque frame (dt en secondes)
 */
export class DayNightCycle {
  /**
   * @param {object} opts
   * @param {number} opts.speed     - secondes réelles pour 1h ingame (défaut: 4)
   * @param {number} opts.startHour - heure de départ (défaut: 8)
   */
  constructor({ speed = 4, startHour = 8 } = {}) {
    this.speed    = speed;      // 4s réels = 1h ingame → 96s réels = 1 jour
    this.hour     = startHour;  // float [0, 24)
    this._paused  = false;
  }

  get paused() { return this._paused; }
  pause()  { this._paused = true; }
  resume() { this._paused = false; }
  toggle() { this._paused = !this._paused; }

  /** Avance le temps. dt = delta en secondes réelles. */
  update(dt) {
    if (this._paused) return;
    this.hour = (this.hour + dt / this.speed) % 24;
  }

  /** Phase textuelle courante */
  get phase() {
    const h = this.hour;
    if (h < 4)   return 'nuit';
    if (h < 6)   return 'aube';
    if (h < 8)   return 'matin';
    if (h < 12)  return 'journée';
    if (h < 17)  return 'après-midi';
    if (h < 19)  return 'golden hour';
    if (h < 21)  return 'crépuscule';
    return 'nuit';
  }

  /** Intensité lumineuse [0,1] — soleil */
  get sunIntensity() {
    const h = this.hour;
    if (h < 4)   return 0;
    if (h < 6)   return this._smooth((h - 4) / 2) * 0.4;
    if (h < 8)   return 0.4 + this._smooth((h - 6) / 2) * 0.3;
    if (h < 17)  return 0.7 + Math.sin(Math.PI * (h - 8) / 9) * 0.3;
    if (h < 19)  return 0.7 - this._smooth((h - 17) / 2) * 0.3;
    if (h < 21)  return 0.4 - this._smooth((h - 19) / 2) * 0.4;
    return 0;
  }

  /** Intensité lumineuse ambiante [0,1] */
  get ambientIntensity() {
    const s = this.sunIntensity;
    return 0.08 + s * 0.67;  // jamais totalement noir
  }

  /**
   * Couleur du ciel interpolée selon l'heure.
   * Retourne { r, g, b } en [0,1].
   */
  get skyColor() {
    const h = this.hour;
    // Keyframes : [heure, r, g, b]
    const keys = [
      [0,   0.02, 0.02, 0.08],   // minuit
      [4,   0.03, 0.04, 0.12],   // fin de nuit
      [5,   0.18, 0.08, 0.18],   // aube violette
      [6,   0.55, 0.28, 0.18],   // lever orange
      [7,   0.62, 0.45, 0.38],   // matin chaud
      [8,   0.42, 0.62, 0.80],   // matin clair
      [12,  0.30, 0.55, 0.85],   // zénith bleu
      [17,  0.42, 0.62, 0.80],   // après-midi
      [18,  0.72, 0.45, 0.22],   // golden hour
      [19,  0.55, 0.22, 0.12],   // coucher
      [20,  0.18, 0.08, 0.18],   // crépuscule violet
      [21,  0.04, 0.04, 0.12],   // nuit tombée
      [24,  0.02, 0.02, 0.08],   // minuit
    ];
    return this._lerpKeys(keys, h);
  }

  /**
   * Couleur de la lumière solaire (teintée selon la position).
   */
  get sunColor() {
    const h = this.hour;
    const keys = [
      [0,  0.3,  0.3,  0.5],
      [6,  1.0,  0.5,  0.2],
      [8,  1.0,  0.85, 0.6],
      [12, 1.0,  1.0,  0.95],
      [17, 1.0,  0.85, 0.6],
      [19, 1.0,  0.45, 0.2],
      [21, 0.3,  0.3,  0.5],
      [24, 0.3,  0.3,  0.5],
    ];
    return this._lerpKeys(keys, h);
  }

  /** Opacité des étoiles [0,1] */
  get starOpacity() {
    const h = this.hour;
    if (h >= 6 && h <= 19) return 0;
    if (h < 4)  return 1;
    if (h < 6)  return 1 - (h - 4) / 2;
    if (h > 21) return (h - 21) / 3;
    return 0;
  }

  // ─── Utilitaires ────────────────────────────────────────────────────────────

  _smooth(t) { return t * t * (3 - 2 * t); }  // smoothstep

  _lerpKeys(keys, h) {
    for (let i = 0; i < keys.length - 1; i++) {
      const [h0, r0, g0, b0] = keys[i];
      const [h1, r1, g1, b1] = keys[i + 1];
      if (h >= h0 && h < h1) {
        const t = this._smooth((h - h0) / (h1 - h0));
        return {
          r: r0 + (r1 - r0) * t,
          g: g0 + (g1 - g0) * t,
          b: b0 + (b1 - b0) * t,
        };
      }
    }
    const last = keys[keys.length - 1];
    return { r: last[1], g: last[2], b: last[3] };
  }

  /** Formatage de l'heure pour l'affichage */
  get timeString() {
    const h = Math.floor(this.hour);
    const m = Math.floor((this.hour % 1) * 60);
    return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
  }
}
