/**
 * WeatherSystem — machine à états pour la météo.
 *
 * États :
 *   sunny    → clair, ciel bleu
 *   cloudy   → nuageux, lumière atténuée
 *   overcast → couvert, gris
 *   rain     → pluie légère
 *   storm    → orage (éclairs aléatoires)
 *   foggy    → brumeux
 *
 * Transitions probabilistes : chaque état a une durée (en heures ingame)
 * et des probabilités de transition vers les états suivants.
 *
 * Expose :
 *   .state           → string (état courant)
 *   .intensity       → float [0,1] (intensité de la météo, 0=neutre, 1=max)
 *   .cloudOpacity    → float [0,1]
 *   .lightModifier   → float [0.3, 1.0] multiplicateur lumière Babylon
 *   .skyTint         → { r,g,b } teinte additionnelle sur le ciel
 *   .isLightning     → bool (éclair en cours)
 *   .update(dt)      → dt en secondes réelles
 */
export class WeatherSystem {
  constructor({ dayNightCycle, speed = 4 } = {}) {
    this._cycle   = dayNightCycle;  // référence au cycle jour/nuit (pour la vitesse)
    this._speed   = speed;         // même unité que DayNightCycle.speed

    this.state     = 'sunny';
    this.intensity = 0;
    this._timer    = 0;       // temps restant dans l'état actuel (en heures ingame)
    this._nextTimer = 0;

    this._lightningTimer    = 0;
    this._lightningDuration = 0;
    this.isLightning        = false;

    this._transitionTo('sunny');
  }

  // ─── Table des transitions ───────────────────────────────────────────────────

  static STATES = {
    sunny:    { duration: [3, 8],  next: { sunny: 0.4, cloudy: 0.4, foggy: 0.2 } },
    cloudy:   { duration: [2, 5],  next: { sunny: 0.3, overcast: 0.4, cloudy: 0.3 } },
    overcast: { duration: [2, 4],  next: { rain: 0.5, cloudy: 0.3, storm: 0.2 } },
    rain:     { duration: [1, 4],  next: { cloudy: 0.4, overcast: 0.3, storm: 0.2, sunny: 0.1 } },
    storm:    { duration: [0.5, 2],next: { rain: 0.5, overcast: 0.3, cloudy: 0.2 } },
    foggy:    { duration: [1, 3],  next: { sunny: 0.5, cloudy: 0.4, overcast: 0.1 } },
  };

  _transitionTo(state) {
    this.state = state;
    const cfg = WeatherSystem.STATES[state];
    const [min, max] = cfg.duration;
    this._timer = min + Math.random() * (max - min);  // durée en heures ingame
  }

  _pickNext() {
    const transitions = WeatherSystem.STATES[this.state].next;
    const roll = Math.random();
    let acc = 0;
    for (const [s, p] of Object.entries(transitions)) {
      acc += p;
      if (roll < acc) return s;
    }
    return Object.keys(transitions)[0];
  }

  // ─── Propriétés dérivées ────────────────────────────────────────────────────

  /** Opacité des nuages [0,1] */
  get cloudOpacity() {
    switch (this.state) {
      case 'sunny':    return 0.0 + this.intensity * 0.15;
      case 'cloudy':   return 0.3 + this.intensity * 0.3;
      case 'overcast': return 0.6 + this.intensity * 0.3;
      case 'rain':     return 0.7 + this.intensity * 0.2;
      case 'storm':    return 0.85 + this.intensity * 0.1;
      case 'foggy':    return 0.2 + this.intensity * 0.2;
      default:         return 0;
    }
  }

  /** Multiplicateur sur l'intensité des lumières Babylon [0.2, 1.0] */
  get lightModifier() {
    switch (this.state) {
      case 'sunny':    return 1.0;
      case 'cloudy':   return 0.8 - this.intensity * 0.1;
      case 'overcast': return 0.6 - this.intensity * 0.1;
      case 'rain':     return 0.5 - this.intensity * 0.1;
      case 'storm':    return this.isLightning ? 1.5 : 0.35 - this.intensity * 0.1;
      case 'foggy':    return 0.7;
      default:         return 1.0;
    }
  }

  /**
   * Teinte additionnelle sur la couleur du ciel.
   * Retourne { r,g,b } à additionner (ou mélanger) à skyColor.
   */
  get skyTint() {
    switch (this.state) {
      case 'overcast': return { r: -0.05 * this.intensity, g: -0.04 * this.intensity, b: -0.02 * this.intensity };
      case 'rain':     return { r: -0.08 * this.intensity, g: -0.05 * this.intensity, b:  0.05 * this.intensity };
      case 'storm':    return this.isLightning
        ? { r: 0.3, g: 0.3, b: 0.4 }
        : { r: -0.12 * this.intensity, g: -0.10 * this.intensity, b: -0.05 * this.intensity };
      case 'foggy':    return { r: 0.08, g: 0.10, b: 0.10 };
      default:         return { r: 0, g: 0, b: 0 };
    }
  }

  /** Intensité de la pluie [0,1] pour le rendu CSS */
  get rainIntensity() {
    if (this.state === 'rain')  return 0.4 + this.intensity * 0.4;
    if (this.state === 'storm') return 0.8 + this.intensity * 0.2;
    return 0;
  }

  /** Texte descriptif pour l'UI */
  get label() {
    const icons = { sunny:'☀', cloudy:'⛅', overcast:'☁', rain:'🌧', storm:'⛈', foggy:'🌫' };
    const names = { sunny:'Ensoleillé', cloudy:'Nuageux', overcast:'Couvert', rain:'Pluie', storm:'Orage', foggy:'Brume' };
    return `${icons[this.state]} ${names[this.state]}`;
  }

  // ─── Mise à jour ────────────────────────────────────────────────────────────

  update(dt) {
    // Conversion dt réel → heures ingame
    const dtHours = dt / this._speed;
    this._timer -= dtHours;

    // Montée progressive de l'intensité
    const targetIntensity = ['storm','rain','overcast'].includes(this.state) ? 1.0 : 0.5;
    this.intensity += (targetIntensity - this.intensity) * Math.min(1, dt * 0.3);

    // Transition vers le prochain état
    if (this._timer <= 0) {
      this.intensity = 0;
      this._transitionTo(this._pickNext());
    }

    // Éclairs (orage uniquement)
    this.isLightning = false;
    if (this.state === 'storm') {
      this._lightningTimer -= dt;
      if (this._lightningTimer <= 0) {
        this.isLightning = true;
        this._lightningTimer = 2 + Math.random() * 6;      // prochain éclair dans 2–8s
        this._lightningDuration = 0.08 + Math.random() * 0.1;
      }
      if (this.isLightning) {
        this._lightningDuration -= dt;
        if (this._lightningDuration <= 0) this.isLightning = false;
      }
    }
  }
}
