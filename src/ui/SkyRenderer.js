/**
 * SkyRenderer — dessine sur un canvas 2D overlay :
 *   - étoiles scintillantes (nuit)
 *   - nuages procéduraux (météo)
 *   - pluie (particules diagonales)
 *   - brume (overlay semi-transparent)
 *
 * Le canvas est positionné en absolute sur #canvasWrapper,
 * pointer-events:none pour ne pas bloquer Babylon.
 */
export class SkyRenderer {
  /**
   * @param {HTMLElement} wrapper - le div parent (#canvasWrapper)
   */
  constructor(wrapper) {
    this._canvas = document.createElement('canvas');
    this._canvas.style.cssText = `
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      pointer-events: none;
      z-index: 1;
    `;
    wrapper.appendChild(this._canvas);
    this._ctx = this._canvas.getContext('2d');

    // Étoiles — générées une seule fois, positions fixes
    this._stars = this._generateStars(220);

    // Nuages — positions et propriétés pseudo-aléatoires
    this._clouds = this._generateClouds(12);

    // Gouttes de pluie
    this._drops = [];

    this._resize();
    window.addEventListener('resize', () => this._resize());
  }

  _resize() {
    this._canvas.width  = this._canvas.offsetWidth;
    this._canvas.height = this._canvas.offsetHeight;
    this._drops = this._generateDrops(200);
  }

  // ─── Génération des éléments ─────────────────────────────────────────────────

  _generateStars(n) {
    return Array.from({ length: n }, () => ({
      x:        Math.random(),          // fraction [0,1] de la largeur
      y:        Math.random() * 0.75,   // dans les 3/4 supérieurs
      r:        0.5 + Math.random() * 1.2,
      phase:    Math.random() * Math.PI * 2,
      speed:    0.5 + Math.random() * 1.5,
      base:     0.4 + Math.random() * 0.6,
    }));
  }

  _generateClouds(n) {
    return Array.from({ length: n }, (_, i) => ({
      x:      Math.random(),           // fraction [0,1]
      y:      0.05 + Math.random() * 0.35,
      w:      0.12 + Math.random() * 0.22,
      h:      0.04 + Math.random() * 0.08,
      speed:  0.000008 + Math.random() * 0.00002,  // dérive horizontale par frame
      puffs:  3 + Math.floor(Math.random() * 4),
    }));
  }

  _generateDrops(n) {
    const W = this._canvas.width, H = this._canvas.height;
    return Array.from({ length: n }, () => ({
      x:     Math.random() * W,
      y:     Math.random() * H,
      len:   8 + Math.random() * 16,
      speed: 6 + Math.random() * 8,
      alpha: 0.2 + Math.random() * 0.4,
    }));
  }

  // ─── Rendu principal ────────────────────────────────────────────────────────

  /**
   * @param {DayNightCycle} cycle
   * @param {WeatherSystem} weather
   * @param {number} t - timestamp en secondes (pour les animations)
   */
  render(cycle, weather, t) {
    const ctx = this._ctx;
    const W = this._canvas.width, H = this._canvas.height;
    ctx.clearRect(0, 0, W, H);

    this._drawStars(ctx, W, H, cycle.starOpacity, t);
    this._drawClouds(ctx, W, H, weather.cloudOpacity, t);
    if (weather.rainIntensity > 0) this._drawRain(ctx, W, H, weather.rainIntensity, t);
    if (weather.state === 'foggy') this._drawFog(ctx, W, H, weather.intensity);
    if (weather.isLightning)       this._drawLightning(ctx, W, H);
  }

  // ─── Étoiles ────────────────────────────────────────────────────────────────

  _drawStars(ctx, W, H, opacity, t) {
    if (opacity <= 0.01) return;
    for (const s of this._stars) {
      const twinkle = s.base + (1 - s.base) * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
      const a = opacity * twinkle;
      ctx.beginPath();
      ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255,255,240,${a.toFixed(3)})`;
      ctx.fill();
    }
  }

  // ─── Nuages ─────────────────────────────────────────────────────────────────

  _drawClouds(ctx, W, H, opacity, t) {
    if (opacity <= 0.02) return;
    for (const c of this._clouds) {
      c.x = (c.x + c.speed) % 1.2;  // dérive vers la droite, wraparound
      const cx = c.x * W, cy = c.y * H;
      const cw = c.w * W, ch = c.h * H;
      this._drawCloudShape(ctx, cx, cy, cw, ch, c.puffs, opacity);
    }
  }

  _drawCloudShape(ctx, cx, cy, w, h, puffs, opacity) {
    const gray = Math.floor(200 + opacity * 55);
    ctx.save();
    ctx.globalAlpha = 0.12 + opacity * 0.55;
    for (let i = 0; i < puffs; i++) {
      const px = cx + (i / (puffs - 1) - 0.5) * w;
      const py = cy - Math.sin(Math.PI * i / (puffs - 1)) * h * 0.5;
      const pr = h * (0.6 + 0.5 * Math.sin(Math.PI * i / (puffs - 1)));
      const grad = ctx.createRadialGradient(px, py, 0, px, py, pr);
      grad.addColorStop(0,   `rgba(${gray},${gray},${gray},0.9)`);
      grad.addColorStop(0.7, `rgba(${gray},${gray},${gray},0.5)`);
      grad.addColorStop(1,   `rgba(${gray},${gray},${gray},0)`);
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }
    ctx.restore();
  }

  // ─── Pluie ──────────────────────────────────────────────────────────────────

  _drawRain(ctx, W, H, intensity, t) {
    for (const d of this._drops) {
      d.y += d.speed * intensity;
      d.x -= d.speed * intensity * 0.25;  // légère diagonale
      if (d.y > H) { d.y = -20; d.x = Math.random() * W; }
      if (d.x < 0) d.x += W;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * 0.25 * intensity, d.y + d.len * intensity);
      ctx.strokeStyle = `rgba(180,200,230,${(d.alpha * intensity).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  // ─── Brume ───────────────────────────────────────────────────────────────────

  _drawFog(ctx, W, H, intensity) {
    const grad = ctx.createLinearGradient(0, H * 0.4, 0, H);
    grad.addColorStop(0, `rgba(200,210,215,0)`);
    grad.addColorStop(1, `rgba(200,210,215,${(0.25 * intensity).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  // ─── Éclair ──────────────────────────────────────────────────────────────────

  _drawLightning(ctx, W, H) {
    // Flash d'éclair : overlay blanc semi-transparent + trait en zigzag
    ctx.fillStyle = 'rgba(220, 230, 255, 0.15)';
    ctx.fillRect(0, 0, W, H);

    const x0 = W * 0.2 + Math.random() * W * 0.6;
    ctx.strokeStyle = 'rgba(255,255,220,0.9)';
    ctx.lineWidth = 1.5;
    ctx.shadowBlur = 12;
    ctx.shadowColor = 'rgba(200,200,255,0.8)';
    ctx.beginPath();
    let x = x0, y = 0;
    ctx.moveTo(x, y);
    while (y < H * 0.6) {
      x += (Math.random() - 0.5) * 40;
      y += 20 + Math.random() * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
}
