import { DEFAULT_BIOME_RANGES } from '../tiles/TileTypes.js';
import { BuildingRegistry }     from '../buildings/BuildingRegistry.js';

/**
 * DebugPanel — panneau latéral complet :
 *   - Horloge & météo (live)
 *   - Paramètres de génération (debug, masquable)
 *   - Info case sélectionnée
 *   - Gestion des bâtiments (placement / suppression)
 */
export class DebugPanel {
  constructor({ container, initialConfig, cycle, weather,
                onRebuild, onRegenerate, onPlaceBuilding, onRemoveBuilding }) {
    this.container        = container;
    this.config           = { ...initialConfig };
    this.cycle            = cycle;
    this.weather          = weather;
    this.onRebuild        = onRebuild;
    this.onRegenerate     = onRegenerate;
    this.onPlaceBuilding  = onPlaceBuilding;
    this.onRemoveBuilding = onRemoveBuilding;
    this._registry        = new BuildingRegistry();
    this._currentCell     = null;
    this._biomeRanges     = (initialConfig.biomeRanges ?? DEFAULT_BIOME_RANGES).map(r => ({ ...r }));

    this._render();
    this._injectStyles();
  }

  // ── Labels biomes ─────────────────────────────────────────────────────────────
  static BIOME_LABELS = {
    deep_water: { label: 'Eau profonde',    color: '#0f2f85' },
    coastal:    { label: 'Zone côtière',    color: '#296bba' },
    lowland:    { label: 'Plaine / Forêt',  color: '#70ba48' },
    highland:   { label: 'Forêt / Montagne',color: '#217328' },
    mountain:   { label: 'Montagne / Neige',color: '#807260' },
    snow:       { label: 'Neige',           color: '#dceaf8' },
  };

  // ── Rendu HTML ────────────────────────────────────────────────────────────────
  _render() {
    this.container.innerHTML = `
      <div class="panel-header">
        <span class="panel-title">⬡ HexWorld</span>
        <button class="toggle-btn" id="toggleDebug" title="Masquer/Afficher le debug">⚙</button>
      </div>

      <!-- Horloge & météo -->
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
          <button class="time-btn" id="btnPause" title="Pause/Reprendre">⏸</button>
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

      <!-- Debug (masquable) -->
      <div id="debugContent" class="debug-content">

        <div class="section-label">Carte</div>
        ${this._slider('radius', 'Rayon', 3, 20, 1, this.config.radius)}

        <div class="section-label" style="margin-top:14px;">
          Bruit de Perlin
          <span class="help-btn" id="helpNoise">?</span>
        </div>
        <div id="noiseHelp" class="help-box" style="display:none">
          <p><strong>Échelle</strong> — zoom. Petite → grandes régions. Grande → terrain morcelé.</p>
          <p><strong>Octaves</strong> — couches superposées. 1 = lisse, 6 = très détaillé.</p>
          <p><strong>Persistence</strong> — force des détails fins. 0.1 = lisse, 0.9 = rugueux.</p>
        </div>
        ${this._slider('noiseScale',       'Échelle du bruit',  0.5, 6,   0.1,  this.config.noiseScale)}
        ${this._slider('noiseOctaves',     'Octaves',           1,   8,   1,    this.config.noiseOctaves)}
        ${this._slider('noisePersistence', 'Persistence',       0.1, 0.9, 0.05, this.config.noisePersistence)}

        <div class="section-label" style="margin-top:14px;">Hauteur</div>
        ${this._slider('tileHeight',   'Taille commune (×niveau)', 0.1, 1.5, 0.05, this.config.tileHeight)}
        ${this._slider('heightOffset', 'Décalage global',          -5,  5,   1,    this.config.heightOffset ?? 0)}
        <div class="help-box" style="margin-top:4px;margin-bottom:0">
          Niveaux &lt;0 = au sol (eau profonde). Niveaux &gt;10 = neige haute.
        </div>

        <div class="section-label" style="margin-top:14px;">Rendu</div>
        ${this._slider('hexSize', 'Taille des cases',   0.4, 2.5, 0.05, this.config.hexSize)}
        ${this._slider('hexGap',  'Espace entre cases', 0,   0.3, 0.01, this.config.hexGap)}

        <div class="section-label" style="margin-top:14px;">
          Biomes
          <span class="help-btn" id="helpBiomes">?</span>
        </div>
        <div id="biomesHelp" class="help-box" style="display:none">
          Range [min, max] de rawLevel [-5–15] pour chaque biome.<br>
          Chevauchements = tirage au sort pondéré.
        </div>
        <div id="biomeEditor" class="biome-editor"></div>

        <div class="btn-row">
          <button class="btn-primary"   id="btnApply">Appliquer</button>
          <button class="btn-secondary" id="btnRegen">Nouvelle carte</button>
        </div>
      </div>

      <!-- Info case -->
      <div class="section-label" style="padding:12px 16px 4px;">Case sélectionnée</div>
      <div id="infoPanel" class="info-panel">
        <span class="info-empty">Cliquez sur une case</span>
      </div>

      <!-- Bâtiments -->
      <div id="buildSection" style="display:none">
        <div class="section-label" style="padding:10px 16px 6px;">
          Bâtiments
          <span class="capacity-badge" id="capacityBadge"></span>
        </div>
        <div id="existingBuildings" class="existing-buildings"></div>
        <div class="section-label" style="padding:6px 16px 4px;font-size:9px;">Construire</div>
        <div id="buildList" class="build-list"></div>
      </div>
    `;

    this._infoEl  = document.getElementById('infoPanel');
    this._buildEl = document.getElementById('buildSection');
    this._renderBiomeEditor();
    this._bindEvents();
  }

  // ── Slider ────────────────────────────────────────────────────────────────────
  _slider(id, label, min, max, step, value) {
    return `
      <div class="control-row">
        <div class="control-label">
          <span>${label}</span>
          <span class="control-value" id="val_${id}">${value}</span>
        </div>
        <input type="range" id="ctrl_${id}" min="${min}" max="${max}" step="${step}" value="${value}"/>
      </div>`;
  }

  // ── Éditeur biomes ────────────────────────────────────────────────────────────
  _renderBiomeEditor() {
    const el = document.getElementById('biomeEditor');
    if (!el) return;
    el.innerHTML = this._biomeRanges.map((range, idx) => {
      const info = DebugPanel.BIOME_LABELS[range.name] ?? { label: range.name, color: '#888' };
      return `
        <div class="biome-row">
          <span class="biome-swatch" style="background:${info.color}"></span>
          <span class="biome-name">${info.label}</span>
          <div class="biome-inputs">
            <div class="biome-field">
              <span class="biome-field-label">min</span>
              <input type="number" class="biome-input" data-field="min" data-idx="${idx}"
                min="-5" max="15" step="1" value="${range.min}" />
            </div>
            <div class="biome-field">
              <span class="biome-field-label">max</span>
              <input type="number" class="biome-input" data-field="max" data-idx="${idx}"
                min="-5" max="15" step="1" value="${range.max}" />
            </div>
          </div>
        </div>`;
    }).join('');
    el.querySelectorAll('.biome-input').forEach(input => {
      input.addEventListener('change', () => {
        const idx = parseInt(input.dataset.idx);
        let val = Math.max(-5, Math.min(15, parseInt(input.value) || 0));
        input.value = val;
        this._biomeRanges[idx][input.dataset.field] = val;
      });
    });
  }

  // ── Événements ────────────────────────────────────────────────────────────────
  _bindEvents() {
    // Toggle debug
    document.getElementById('toggleDebug').addEventListener('click', () => {
      const c = document.getElementById('debugContent');
      c.classList.toggle('hidden');
      document.getElementById('toggleDebug').textContent =
        c.classList.contains('hidden') ? '⚙' : '✕';
    });

    // Tooltips
    const toggleHelp = (btnId, boxId) => {
      document.getElementById(btnId)?.addEventListener('click', () => {
        const b = document.getElementById(boxId);
        if (b) b.style.display = b.style.display === 'none' ? 'block' : 'none';
      });
    };
    toggleHelp('helpNoise',  'noiseHelp');
    toggleHelp('helpBiomes', 'biomesHelp');

    // Sliders
    for (const id of ['radius','noiseScale','noiseOctaves','noisePersistence',
                       'hexSize','hexGap','tileHeight','heightOffset']) {
      const el = document.getElementById(`ctrl_${id}`);
      const vl = document.getElementById(`val_${id}`);
      if (!el) continue;
      el.addEventListener('input', () => {
        const v = parseFloat(el.value);
        vl.textContent = v;
        this.config[id] = v;
      });
    }

    document.getElementById('btnApply').addEventListener('click', () => {
      this.config.biomeRanges = this._biomeRanges.map(r => ({ ...r }));
      this.onRebuild({ ...this.config });
    });
    document.getElementById('btnRegen').addEventListener('click', () => this.onRegenerate());

    // Pause / vitesse
    document.getElementById('btnPause').addEventListener('click', () => {
      this.cycle.toggle();
      document.getElementById('btnPause').textContent = this.cycle.paused ? '▶' : '⏸';
    });
    document.getElementById('speedSelect').addEventListener('change', e => {
      const sp = parseFloat(e.target.value);
      this.cycle.speed    = sp;
      this.weather._speed = sp;
    });
  }

  // ── Horloge (appelée chaque frame) ───────────────────────────────────────────
  updateTimeDisplay(cycle, weather) {
    const clock = document.getElementById('timeClock');
    if (!clock) return;
    clock.textContent = cycle.timeString;
    document.getElementById('timePhase').textContent   = cycle.phase;
    document.getElementById('timeWeather').textContent = weather.label;
    document.getElementById('timeFill').style.width    = `${(cycle.hour / 24 * 100).toFixed(1)}%`;
  }

  // ── Info case ─────────────────────────────────────────────────────────────────
  showCellInfo(cell) {
    this._currentCell = cell;
    if (!cell) {
      this._infoEl.innerHTML = `<span class="info-empty">Cliquez sur une case</span>`;
      this._buildEl.style.display = 'none';
      return;
    }

    // Infos de base
    const rows = cell.getInfoData();
    this._infoEl.innerHTML = `
      <div class="info-title">${cell.getName()}</div>
      <table class="info-table">
        ${rows.map(([k,v]) => `
          <tr><td class="info-key">${k}</td><td class="info-val">${v}</td></tr>
        `).join('')}
      </table>`;

    // Section bâtiments
    this._buildEl.style.display = 'block';
    document.getElementById('capacityBadge').textContent =
      `${cell.getRemainingCapacity()} / ${cell.buildCapacity}`;

    this._renderExistingBuildings(cell);
    this._renderBuildList(cell);
  }

  // Bâtiments déjà placés sur la case
  _renderExistingBuildings(cell) {
    const el = document.getElementById('existingBuildings');
    if (!cell.buildings.length) { el.innerHTML = ''; return; }
    el.innerHTML = cell.buildings.map((b, i) => `
      <div class="existing-building">
        <div class="existing-building-info">
          <span class="existing-building-name">${b.getName()}</span>
          <span class="existing-building-meta">poids ${b.weight} · ${b.resource ?? b.storageCapacity ?? '—'}</span>
        </div>
        <button class="remove-btn" data-idx="${i}" title="Démolir">✕</button>
      </div>`).join('');
    el.querySelectorAll('.remove-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.onRemoveBuilding?.(cell, parseInt(btn.dataset.idx));
      });
    });
  }

  // Catalogue des bâtiments disponibles
  _renderBuildList(cell) {
    const list = document.getElementById('buildList');
    const compatible = this._registry.getCompatible(cell);
    list.innerHTML = compatible.map(({ building: b, check }) => `
      <div class="build-item ${check.ok ? '' : 'disabled'}" data-id="${b.id}">
        <div class="build-item-header">
          <span class="build-item-name">${b.getName()}</span>
          <span class="build-item-weight">⚖ ${b.weight}</span>
        </div>
        <div class="build-item-desc">${b.getDescription()}</div>
        ${!check.ok ? `<div class="build-item-reason">✗ ${check.reason}</div>` : ''}
      </div>`).join('');
    list.querySelectorAll('.build-item:not(.disabled)').forEach(el => {
      el.addEventListener('click', () => {
        this.onPlaceBuilding?.(this._currentCell, el.dataset.id);
      });
    });
  }

  // ── Styles ────────────────────────────────────────────────────────────────────
  _injectStyles() {
    if (document.getElementById('_panelStyles')) return;
    const s = document.createElement('style');
    s.id = '_panelStyles';
    s.textContent = `
      /* Horloge */
      .time-bar { padding:12px 14px; border-bottom:1px solid var(--border); background:var(--bg3); }
      .time-top { display:flex; align-items:flex-start; justify-content:space-between; }
      .time-clock { font-size:30px; font-weight:700; color:var(--accent);
        font-variant-numeric:tabular-nums; letter-spacing:.04em; line-height:1; }
      .time-meta { display:flex; flex-direction:column; align-items:flex-end; gap:2px; margin-top:4px; }
      .time-phase { font-size:11px; color:var(--text2); text-transform:capitalize; }
      .time-weather { font-size:11px; color:var(--text); }
      .time-track { margin:10px 0 8px; height:3px; background:var(--border);
        border-radius:2px; overflow:hidden; }
      .time-fill { height:100%; background:var(--accent); border-radius:2px;
        transition:width 0.5s linear; }
      .time-controls { display:flex; justify-content:space-between; align-items:center; }
      .time-btn { background:var(--bg2); border:1px solid var(--border); color:var(--text2);
        cursor:pointer; border-radius:var(--radius); width:28px; height:28px;
        font-size:13px; display:flex; align-items:center; justify-content:center;
        transition:border-color .15s,color .15s; }
      .time-btn:hover { border-color:var(--accent); color:var(--accent); }
      .speed-label { font-size:10px; color:var(--text2); display:flex; align-items:center; gap:5px; }
      .speed-select { background:var(--bg2); border:1px solid var(--border); color:var(--text);
        border-radius:var(--radius); padding:2px 5px; font-size:11px; cursor:pointer; }

      /* Debug */
      .debug-content { padding:12px 16px 16px; border-bottom:1px solid var(--border); }
      .debug-content.hidden { display:none; }
      .section-label { display:flex; align-items:center; gap:6px; font-size:10px;
        font-weight:600; letter-spacing:.1em; text-transform:uppercase;
        color:var(--text2); padding:10px 16px 4px; }
      .help-btn { display:inline-flex; align-items:center; justify-content:center;
        width:14px; height:14px; border-radius:50%; background:var(--bg3);
        border:1px solid var(--border); color:var(--text2); font-size:9px;
        font-weight:700; cursor:pointer; flex-shrink:0;
        transition:border-color .15s,color .15s; }
      .help-btn:hover { border-color:var(--accent); color:var(--accent); }
      .help-box { font-size:11px; color:var(--text2); line-height:1.6;
        background:var(--bg3); border-left:2px solid var(--accent2);
        padding:8px 10px; border-radius:0 var(--radius) var(--radius) 0; margin-bottom:8px; }
      .help-box p { margin:0 0 4px; }
      .help-box p:last-child { margin:0; }
      .help-box strong { color:var(--text); font-weight:600; }

      /* Biomes */
      .biome-editor { display:flex; flex-direction:column; gap:5px; margin-top:6px; }
      .biome-row { display:grid; grid-template-columns:12px 1fr auto;
        align-items:center; gap:8px; padding:5px 8px;
        background:var(--bg3); border-radius:var(--radius); border:1px solid var(--border); }
      .biome-swatch { width:12px; height:12px; border-radius:3px;
        border:1px solid rgba(255,255,255,.1); }
      .biome-name { font-size:11px; color:var(--text2); }
      .biome-inputs { display:flex; gap:5px; }
      .biome-field { display:flex; flex-direction:column; align-items:center; gap:1px; }
      .biome-field-label { font-size:9px; color:var(--text2); text-transform:uppercase; letter-spacing:.05em; }
      .biome-input { width:40px; background:var(--bg2); border:1px solid var(--border);
        color:var(--text); border-radius:4px; padding:3px 4px; font-size:11px;
        text-align:center; -moz-appearance:textfield; }
      .biome-input::-webkit-inner-spin-button,
      .biome-input::-webkit-outer-spin-button { -webkit-appearance:none; }
      .biome-input:focus { outline:none; border-color:var(--accent); }

      /* Info case */
      .capacity-badge { background:var(--bg3); border:1px solid var(--border);
        border-radius:10px; padding:1px 7px; font-size:10px; color:var(--accent);
        font-weight:600; letter-spacing:.03em; }

      /* Bâtiments existants */
      .existing-buildings { padding:4px 16px 6px; display:flex; flex-direction:column; gap:4px; }
      .existing-building { display:flex; align-items:center; justify-content:space-between;
        padding:6px 8px; background:var(--bg3); border-radius:var(--radius);
        border:1px solid var(--border); }
      .existing-building-info { display:flex; flex-direction:column; gap:1px; }
      .existing-building-name { font-size:12px; font-weight:600; color:var(--text); }
      .existing-building-meta { font-size:10px; color:var(--text2); }
      .remove-btn { background:none; border:1px solid var(--border); color:var(--text2);
        border-radius:4px; width:22px; height:22px; cursor:pointer; font-size:11px;
        display:flex; align-items:center; justify-content:center; flex-shrink:0;
        transition:border-color .15s,color .15s; }
      .remove-btn:hover { border-color:#e05c5c; color:#e05c5c; }

      /* Catalogue bâtiments */
      .build-list { padding:4px 16px 14px; display:flex; flex-direction:column; gap:5px; }
      .build-item { padding:8px 10px; background:var(--bg3); border-radius:var(--radius);
        border:1px solid var(--border); cursor:pointer; transition:border-color .15s; }
      .build-item:hover:not(.disabled) { border-color:var(--accent); }
      .build-item.disabled { opacity:.4; cursor:not-allowed; }
      .build-item-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:2px; }
      .build-item-name { font-size:12px; font-weight:600; color:var(--text); }
      .build-item-weight { font-size:11px; color:var(--accent); }
      .build-item-desc { font-size:11px; color:var(--text2); }
      .build-item-reason { font-size:10px; color:#e05c5c; margin-top:2px; }
    `;
    document.head.appendChild(s);
  }
}
