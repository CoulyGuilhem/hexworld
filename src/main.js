import { HexMap }           from './world/HexMap.js';
import { DayNightCycle }    from './world/DayNightCycle.js';
import { WeatherSystem }    from './world/WeatherSystem.js';
import { SkyRenderer }      from './ui/SkyRenderer.js';
import { DebugPanel }       from './ui/DebugPanel.js';
import { BuildingRegistry } from './buildings/BuildingRegistry.js';
import { BuildingMeshFactory } from './buildings/BuildingMeshFactory.js';
import { ResourceManager }  from './resources/ResourceManager.js';
import { DEFAULT_BIOME_RANGES } from './tiles/TileTypes.js';

function waitForBabylon() {
  return new Promise(resolve => {
    if (window.BABYLON) return resolve(window.BABYLON);
    const t = setInterval(() => { if (window.BABYLON) { clearInterval(t); resolve(window.BABYLON); } }, 50);
  });
}

const DEFAULT_CONFIG = {
  radius: 8, hexSize: 1.0, hexGap: 0.05, tileHeight: 0.5,
  noiseScale: 2.4, noiseOctaves: 5, noisePersistence: 0.55,
  heightOffset: 0, biomeRanges: DEFAULT_BIOME_RANGES,
};

async function init() {
  const BABYLON = await waitForBabylon();
  const canvas  = document.getElementById('renderCanvas');
  const wrapper = document.getElementById('canvasWrapper');
  const engine  = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true });
  const scene   = new BABYLON.Scene(engine);

  // ── Systèmes ──────────────────────────────────────────────────────────────────
  const cycle    = new DayNightCycle({ speed: 4, startHour: 10 });
  const weather  = new WeatherSystem({ dayNightCycle: cycle, speed: 4 });
  const sky      = new SkyRenderer(wrapper);
  const resMgr   = new ResourceManager();
  const registry = new BuildingRegistry();
  const bldMeshF = new BuildingMeshFactory(BABYLON, scene);

  // ── Caméra ───────────────────────────────────────────────────────────────────
  const camera = new BABYLON.ArcRotateCamera('cam', -Math.PI/4, Math.PI/3.5, 35, BABYLON.Vector3.Zero(), scene);
  camera.lowerRadiusLimit = 5; camera.upperRadiusLimit = 80;
  camera.upperBetaLimit = Math.PI/2.05; camera.wheelPrecision = 3;
  camera.attachControl(canvas, true);

  // ── Lumières principales ──────────────────────────────────────────────────────
  // Lumière ambiante — plancher plus élevé la nuit pour voir le plateau
  const hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0, 1, 0), scene);
  hemi.groundColor = new BABYLON.Color3(0.05, 0.08, 0.14);
  // Soleil
  const sun = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-1, -1.8, -0.5), scene);
  // Lumière de remplissage nocturne — éclaire le plateau même la nuit
  const nightFill = new BABYLON.HemisphericLight('nightFill', new BABYLON.Vector3(0, 1, 0), scene);
  nightFill.diffuse   = new BABYLON.Color3(0.15, 0.20, 0.35);
  nightFill.intensity = 0.30;  // toujours allumée

  // ── Carte ────────────────────────────────────────────────────────────────────
  const hexMap = new HexMap({ BABYLON, scene, ...DEFAULT_CONFIG });

  // Pool de PointLights pour les bâtiments (créées une fois, repositionnées)
  const buildingLights = [];
  function getOrCreateBuildingLight(idx) {
    if (buildingLights[idx]) return buildingLights[idx];
    const pl = new BABYLON.PointLight(`bldLight${idx}`, BABYLON.Vector3.Zero(), scene);
    pl.diffuse   = new BABYLON.Color3(1.0, 0.75, 0.35);
    pl.specular  = new BABYLON.Color3(0.3, 0.20, 0.05);
    pl.range     = 3.5;
    pl.intensity = 0;
    buildingLights[idx] = pl;
    return pl;
  }

  function refreshBuildingLights() {
    // Collecte tous les bâtiments actifs avec leur position
    let idx = 0;
    for (const cell of hexMap.cells.values()) {
      for (const b of cell.buildings) {
        const pl = getOrCreateBuildingLight(idx);
        if (b.meshRoot) {
          pl.position = b.meshRoot.position.clone();
          pl.position.y += 0.5;
        }
        idx++;
      }
    }
    // Eteindre les lights inutilisées
    for (let i = idx; i < buildingLights.length; i++) {
      if (buildingLights[i]) buildingLights[i].intensity = 0;
    }
    return idx; // nb de lights actives
  }

  // ── Debug panel (droite) ──────────────────────────────────────────────────────
  const debugPanel = new DebugPanel({
    container: document.getElementById('sidePanel'),
    initialConfig: { ...DEFAULT_CONFIG },
    cycle, weather,
    onRebuild: (cfg) => {
      hexMap.rebuild(cfg);
      camera.radius = cfg.radius * 3.5 + 10;
      showCellInfo(null);
    },
    onRegenerate: () => { hexMap.regenerate(); showCellInfo(null); },
  });

  // ── Panneau bas : info case + bâtiments ───────────────────────────────────────
  let currentCell   = null;
  let activeTab     = 'placed';

  function showCellInfo(cell) {
    currentCell = cell;
    const cellInfoEl   = document.getElementById('cellInfo');
    const buildSection = document.getElementById('buildSection');

    if (!cell) {
      cellInfoEl.innerHTML = '<span class="info-empty">Sélectionnez une case pour voir ses informations</span>';
      buildSection.style.display = 'none';
      hexMap.selectMesh(null);
      return;
    }

    // Infos case
    const rows = cell.getInfoData();
    cellInfoEl.innerHTML = `
      <div class="info-title">
        ${cell.getName()}
        <span class="info-badge">${cell.getRemainingCapacity()} / ${cell.buildCapacity}</span>
      </div>
      <table class="info-table">
        ${rows.map(([k,v]) => `<tr><td class="info-key">${k}</td><td class="info-val">${v}</td></tr>`).join('')}
      </table>`;

    buildSection.style.display = 'flex';
    renderBuildTab(activeTab);
  }

  function renderBuildTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.build-tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === tab);
    });
    const content = document.getElementById('buildTabContent');
    if (!currentCell) { content.innerHTML = ''; return; }

    if (tab === 'placed') {
      if (!currentCell.buildings.length) {
        content.innerHTML = '<div style="padding:14px 12px;font-size:12px;color:var(--text2);font-style:italic;">Aucun bâtiment sur cette case.</div>';
        return;
      }
      content.innerHTML = `<div style="padding:8px 10px;display:flex;flex-direction:column;gap:4px;">` +
        currentCell.buildings.map((b, i) => `
          <div class="existing-building">
            <div>
              <div class="existing-building-name">${b.getName()}</div>
              <div class="existing-building-meta">Poids ${b.weight}${b.resource ? ` · ${b.resource} +${b.productionRate}/tick` : ''}</div>
            </div>
            <button class="remove-btn" data-idx="${i}">✕</button>
          </div>`).join('') + `</div>`;
      content.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', () => removeBuilding(currentCell, parseInt(btn.dataset.idx)));
      });
    } else {
      const compatible = registry.getCompatible(currentCell);
      content.innerHTML = `<div style="padding:8px 10px;display:flex;flex-direction:column;gap:4px;">` +
        compatible.map(({ building: b, check }) => `
          <div class="build-item ${check.ok ? '' : 'disabled'}" data-id="${b.id}">
            <div class="build-item-header">
              <span class="build-item-name">${b.getName()}</span>
              <span class="build-item-weight">⚖ ${b.weight}</span>
            </div>
            <div class="build-item-desc">${b.getDescription()}</div>
            ${!check.ok ? `<div class="build-item-reason">✗ ${check.reason}</div>` : ''}
          </div>`).join('') + `</div>`;
      content.querySelectorAll('.build-item:not(.disabled)').forEach(el => {
        el.addEventListener('click', () => placeBuilding(currentCell, el.dataset.id));
      });
    }
  }

  document.querySelectorAll('.build-tab').forEach(t => {
    t.addEventListener('click', () => renderBuildTab(t.dataset.tab));
  });

  function placeBuilding(cell, buildingId) {
    const building = registry.create(buildingId);
    const check    = building.canPlaceOn(cell);
    if (!check.ok) return;
    cell.usedWeight += building.weight;
    building.cell = cell;
    cell.buildings.push(building);

    // Masquer les props naturels
    if (cell.propRoots) cell.propRoots.forEach(p => p.setEnabled(false));

    // Mesh 3D avec le bon slot
    const { x: wx, z: wz } = hexMap._axialToWorld(cell.q, cell.r);
    const topY = cell.getExtrudeHeight(hexMap.tileHeight);
    const total = cell.buildings.length;
    const slotIdx = total - 1;
    building.meshRoot = bldMeshF.build(buildingId, wx, topY, wz, total, slotIdx);

    // Emissive sur la tuile
    if (cell.mesh) cell.mesh.material.emissiveColor = new BABYLON.Color3(0.06, 0.06, 0.02);

    // Mise à jour lights + ressources
    refreshBuildingLights();
    resMgr.setBuildings(getAllBuildings());

    showCellInfo(cell);
    renderBuildTab('placed');
  }

  function removeBuilding(cell, index) {
    const b = cell.buildings[index];
    if (!b) return;
    cell.usedWeight -= b.weight;
    cell.buildings.splice(index, 1);

    // Dispose mesh SANS disposer les matériaux partagés
    if (b.meshRoot) {
      b.meshRoot.getChildMeshes().forEach(m => {
        // Ne pas dispose le matériau — il est partagé dans le cache de bldMeshF
        m.dispose();
      });
      b.meshRoot.dispose();
      b.meshRoot = null;
    }

    if (cell.buildings.length === 0) {
      if (cell.propRoots) cell.propRoots.forEach(p => p.setEnabled(true));
      if (cell.mesh) cell.mesh.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
      // Rebuild les meshes des bâtiments restants (réorganisation des slots)
    } else {
      rebuildCellBuildings(cell);
    }

    refreshBuildingLights();
    resMgr.setBuildings(getAllBuildings());
    showCellInfo(cell);
    renderBuildTab('placed');
  }

  /** Reconstruit tous les meshes des bâtiments d'une case après suppression */
  function rebuildCellBuildings(cell) {
    const { x: wx, z: wz } = hexMap._axialToWorld(cell.q, cell.r);
    const topY = cell.getExtrudeHeight(hexMap.tileHeight);
    const total = cell.buildings.length;
    cell.buildings.forEach((b, i) => {
      if (b.meshRoot) {
        b.meshRoot.getChildMeshes().forEach(m => m.dispose());
        b.meshRoot.dispose();
        b.meshRoot = null;
      }
      b.meshRoot = bldMeshF.build(b.id, wx, topY, wz, total, i);
    });
  }

  function getAllBuildings() {
    const all = [];
    for (const cell of hexMap.cells.values()) all.push(...cell.buildings);
    return all;
  }

  // ── Sélection ────────────────────────────────────────────────────────────────
  scene.onPointerDown = (_evt, pick) => {
    if (!pick.hit || !pick.pickedMesh?._hexCell) return;
    const cell = hexMap.selectMesh(pick.pickedMesh);
    showCellInfo(cell);
  };

  // ── Ressources UI ─────────────────────────────────────────────────────────────
  function renderResources() {
    const container = document.getElementById('resourceItems');
    if (!container) return;
    container.style.cssText = 'display:flex;align-items:center;gap:6px;';
    container.innerHTML = resMgr.getAll().map(r => `
      <div class="res-item">
        <span class="res-icon" style="color:${r.color}">${r.icon}</span>
        <span class="res-value" id="res_${r.key}">${Math.floor(r.value)}</span>
        <span class="res-label">${r.label}</span>
      </div>`).join('');
  }

  function updateResourceUI() {
    resMgr.getAll().forEach(r => {
      const el = document.getElementById(`res_${r.key}`);
      if (el) el.textContent = Math.floor(r.value);
    });
  }

  renderResources();

  // ── FPS counter ───────────────────────────────────────────────────────────────
  const fpsEl = document.getElementById('fpsCounter');
  let fpsFrames = 0, fpsAccum = 0, fpsDisplay = 0;

  // ── Boucle de rendu ───────────────────────────────────────────────────────────
  let lastTime = performance.now();

  engine.runRenderLoop(() => {
    const now = performance.now();
    const dtMs  = now - lastTime;
    const dt    = Math.min(dtMs / 1000, 0.1);
    lastTime    = now;
    const t     = now / 1000;

    cycle.update(dt);
    weather.update(dt);

    // dt ingame (pour la production de ressources)
    const dtIngame = dt / cycle.speed * 3600; // approximation heures → secondes ingame
    resMgr.update(dtIngame);
    updateResourceUI();

    // FPS
    fpsFrames++; fpsAccum += dtMs;
    if (fpsAccum >= 500) {
      fpsDisplay = Math.round(fpsFrames / fpsAccum * 1000);
      fpsFrames = 0; fpsAccum = 0;
      if (fpsEl) {
        fpsEl.textContent = `${fpsDisplay} FPS`;
        fpsEl.className = fpsDisplay >= 50 ? 'fps-ok' : fpsDisplay >= 30 ? 'fps-mid' : 'fps-low';
      }
    }

    // Couleur du ciel
    const skyC = cycle.skyColor;
    const tint  = weather.skyTint;
    scene.clearColor = new BABYLON.Color4(
      Math.max(0, Math.min(1, skyC.r + tint.r)),
      Math.max(0, Math.min(1, skyC.g + tint.g)),
      Math.max(0, Math.min(1, skyC.b + tint.b)), 1
    );

    // Lumières
    const lm = weather.lightModifier;
    // Plancher minimum de 0.25 pour la nuit (plateau toujours visible)
    hemi.intensity = Math.max(0.25, cycle.ambientIntensity * lm);
    sun.intensity  = cycle.sunIntensity * lm;
    const sc = cycle.sunColor;
    sun.diffuse = new BABYLON.Color3(sc.r, sc.g, sc.b);

    // Lumières des bâtiments : s'allument la nuit
    const nightFactor = Math.max(0, 1 - cycle.sunIntensity * 2);
    const activeLightCount = refreshBuildingLights();
    for (let i = 0; i < activeLightCount; i++) {
      buildingLights[i].intensity = nightFactor * 1.2;
    }

    sky.render(cycle, weather, t);
    debugPanel.updateTimeDisplay(cycle, weather);
    scene.render();
  });

  window.addEventListener('resize', () => engine.resize());
}

init();
