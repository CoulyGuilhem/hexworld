import { DEFAULT_BIOME_RANGES } from '../tiles/TileTypes.js';

/**
 * DebugPanel — panneau droit : horloge/météo + paramètres de génération.
 * La gestion des bâtiments et les infos de case sont dans le panneau bas (main.js).
 */
export class DebugPanel {
  constructor({ container, initialConfig, cycle, weather, onRebuild, onRegenerate }) {
    this.container    = container;
    this.config       = { ...initialConfig };
    this.cycle        = cycle;
    this.weather      = weather;
    this.onRebuild    = onRebuild;
    this.onRegenerate = onRegenerate;
    this._biomeRanges = (initialConfig.biomeRanges ?? DEFAULT_BIOME_RANGES).map(r => ({ ...r }));
    this._render();
  }

  static BIOME_LABELS = {
    deep_water: { label: 'Eau profonde',   color: '#0f2f85' },
    shallow:    { label: 'Eau côtière',    color: '#296bba' },
    beach:      { label: 'Plage',          color: '#c8b560' },
    plain:      { label: 'Plaine',         color: '#70ba48' },
    forest:     { label: 'Forêt',          color: '#217328' },
    mountain:   { label: 'Montagne',       color: '#807260' },
    snow:       { label: 'Sommet enneigé', color: '#dceaf8' },
  };

  _render() {
    this.container.innerHTML = `
      <div class="panel-header">
        <span class="panel-title">⬡ HexWorld</span>
        <button class="toggle-btn" id="toggleDebug">⚙</button>
      </div>

      <div class="time-bar">
        <div class="time-top">
          <div class="time-clock" id="timeClock">10:00</div>
          <div class="time-meta">
            <span class="time-phase"   id="timePhase">journée</span>
            <span class="time-weather" id="timeWeather">☀ Ensoleillé</span>
          </div>
        </div>
        <div class="time-track"><div class="time-fill" id="timeFill" style="width:41%"></div></div>
        <div class="time-controls">
          <button class="time-btn" id="btnPause">⏸</button>
          <label class="speed-label">Vitesse
            <select id="speedSelect" class="speed-select">
              <option value="120">×¼</option>
              <option value="60">×½</option>
              <option value="12">×2</option>
              <option value="4" selected>×6</option>
              <option value="2">×12</option>
              <option value="1">×24</option>
            </select>
          </label>
        </div>
      </div>

      <div id="debugContent" class="debug-content">
        <div class="section-label">Carte</div>
        ${this._slider('radius', 'Rayon', 3, 20, 1, this.config.radius)}

        <div class="section-label" style="margin-top:12px;">
          Bruit de Perlin
          <span class="help-btn" id="helpNoise">?</span>
        </div>
        <div id="noiseHelp" class="help-box" style="display:none">
          <p><strong>Échelle</strong> — zoom. Petite → grandes zones. Grande → morcelé.</p>
          <p><strong>Octaves</strong> — couches superposées (1=lisse, 6=détaillé).</p>
          <p><strong>Persistence</strong> — poids des détails fins (0.1=lisse, 0.9=rugueux).</p>
        </div>
        ${this._slider('noiseScale',       'Échelle du bruit',  0.5, 6,   0.1,  this.config.noiseScale)}
        ${this._slider('noiseOctaves',     'Octaves',           1,   8,   1,    this.config.noiseOctaves)}
        ${this._slider('noisePersistence', 'Persistence',       0.1, 0.9, 0.05, this.config.noisePersistence)}

        <div class="section-label" style="margin-top:12px;">Hauteur</div>
        ${this._slider('tileHeight',   'Taille commune (×niv.)', 0.1, 1.5, 0.05, this.config.tileHeight)}
        ${this._slider('heightOffset', 'Décalage global',        -5,  5,   1,    this.config.heightOffset ?? 0)}

        <div class="section-label" style="margin-top:12px;">Rendu</div>
        ${this._slider('hexSize', 'Taille des cases',   0.4, 2.5, 0.05, this.config.hexSize)}
        ${this._slider('hexGap',  'Espace entre cases', 0,   0.3, 0.01, this.config.hexGap)}

        <div class="section-label" style="margin-top:12px;">
          Biomes
          <span class="help-btn" id="helpBiomes">?</span>
        </div>
        <div id="biomesHelp" class="help-box" style="display:none">
          Chaque biome a un range [min, max] de rawLevel [-5–15].<br>
          Les ranges qui se chevauchent → tirage pondéré (champ Poids).
        </div>
        <div id="biomeEditor" class="biome-editor"></div>

        <div class="btn-row">
          <button class="btn-primary"   id="btnApply">Appliquer</button>
          <button class="btn-secondary" id="btnRegen">Nouvelle carte</button>
        </div>
      </div>
    `;
    this._renderBiomeEditor();
    this._bindEvents();
  }

  _slider(id, label, min, max, step, value) {
    return `<div class="control-row">
      <div class="control-label">
        <span>${label}</span>
        <span class="control-value" id="val_${id}">${value}</span>
      </div>
      <input type="range" id="ctrl_${id}" min="${min}" max="${max}" step="${step}" value="${value}"/>
    </div>`;
  }

  _renderBiomeEditor() {
    const el = document.getElementById('biomeEditor');
    if (!el) return;
    el.innerHTML = this._biomeRanges.map((range, idx) => {
      const info = DebugPanel.BIOME_LABELS[range.name] ?? { label: range.name, color: '#888' };
      return `<div class="biome-row">
        <span class="biome-swatch" style="background:${info.color}"></span>
        <span class="biome-name">${info.label}</span>
        <div class="biome-inputs">
          <div class="biome-field">
            <span class="biome-field-label">min</span>
            <input type="number" class="biome-input" data-field="min" data-idx="${idx}" min="-5" max="15" step="1" value="${range.min}"/>
          </div>
          <div class="biome-field">
            <span class="biome-field-label">max</span>
            <input type="number" class="biome-input" data-field="max" data-idx="${idx}" min="-5" max="15" step="1" value="${range.max}"/>
          </div>
          <div class="biome-field">
            <span class="biome-field-label">poids</span>
            <input type="number" class="biome-input" data-field="weight" data-idx="${idx}" min="1" max="10" step="1" value="${range.weight ?? 1}"/>
          </div>
        </div>
      </div>`;
    }).join('');
    el.querySelectorAll('.biome-input').forEach(inp => {
      inp.addEventListener('change', () => {
        const idx = parseInt(inp.dataset.idx);
        let val = parseInt(inp.value);
        if (inp.dataset.field === 'weight') val = Math.max(1, Math.min(10, val || 1));
        else val = Math.max(-5, Math.min(15, val || 0));
        inp.value = val;
        this._biomeRanges[idx][inp.dataset.field] = val;
      });
    });
  }

  _bindEvents() {
    document.getElementById('toggleDebug').addEventListener('click', () => {
      const c = document.getElementById('debugContent');
      c.classList.toggle('hidden');
      document.getElementById('toggleDebug').textContent =
        c.classList.contains('hidden') ? '⚙' : '✕';
    });
    const toggleHelp = (btn, box) => {
      document.getElementById(btn)?.addEventListener('click', () => {
        const b = document.getElementById(box);
        if (b) b.style.display = b.style.display === 'none' ? 'block' : 'none';
      });
    };
    toggleHelp('helpNoise', 'noiseHelp');
    toggleHelp('helpBiomes', 'biomesHelp');

    for (const id of ['radius','noiseScale','noiseOctaves','noisePersistence',
                       'hexSize','hexGap','tileHeight','heightOffset']) {
      const el = document.getElementById(`ctrl_${id}`);
      const vl = document.getElementById(`val_${id}`);
      if (!el) continue;
      el.addEventListener('input', () => { const v=parseFloat(el.value); vl.textContent=v; this.config[id]=v; });
    }
    document.getElementById('btnApply').addEventListener('click', () => {
      this.config.biomeRanges = this._biomeRanges.map(r => ({ ...r }));
      this.onRebuild({ ...this.config });
    });
    document.getElementById('btnRegen').addEventListener('click', () => this.onRegenerate());
    document.getElementById('btnPause').addEventListener('click', () => {
      this.cycle.toggle();
      document.getElementById('btnPause').textContent = this.cycle.paused ? '▶' : '⏸';
    });
    document.getElementById('speedSelect').addEventListener('change', e => {
      const sp = parseFloat(e.target.value);
      this.cycle.speed = sp;
      this.weather._speed = sp;
    });
  }

  updateTimeDisplay(cycle, weather) {
    const c = document.getElementById('timeClock');
    if (!c) return;
    c.textContent = cycle.timeString;
    document.getElementById('timePhase').textContent   = cycle.phase;
    document.getElementById('timeWeather').textContent = weather.label;
    document.getElementById('timeFill').style.width    = `${(cycle.hour/24*100).toFixed(1)}%`;
  }
}
