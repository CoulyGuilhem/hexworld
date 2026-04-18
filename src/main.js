import { HexMap }         from './world/HexMap.js';
import { DayNightCycle }  from './world/DayNightCycle.js';
import { WeatherSystem }  from './world/WeatherSystem.js';
import { SkyRenderer }    from './ui/SkyRenderer.js';
import { DebugPanel }     from './ui/DebugPanel.js';
import { BuildingRegistry } from './buildings/BuildingRegistry.js';
import { DEFAULT_BIOME_RANGES } from './tiles/TileTypes.js';

function waitForBabylon() {
  return new Promise(resolve => {
    if (window.BABYLON) return resolve(window.BABYLON);
    const t = setInterval(() => {
      if (window.BABYLON) { clearInterval(t); resolve(window.BABYLON); }
    }, 50);
  });
}

const DEFAULT_CONFIG = {
  radius:           8,
  hexSize:          1.0,
  hexGap:           0.05,
  tileHeight:       0.5,
  noiseScale:       2.4,
  noiseOctaves:     5,
  noisePersistence: 0.55,
  heightOffset:     0,
  biomeRanges:      DEFAULT_BIOME_RANGES,
};

async function init() {
  const BABYLON = await waitForBabylon();

  const canvas  = document.getElementById('renderCanvas');
  const wrapper = document.getElementById('canvasWrapper');
  const engine  = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true });
  const scene   = new BABYLON.Scene(engine);

  // ── Systèmes jour/nuit & météo ───────────────────────────────────────────────
  const cycle   = new DayNightCycle({ speed: 4, startHour: 10 });
  const weather = new WeatherSystem({ dayNightCycle: cycle, speed: 4 });
  const sky     = new SkyRenderer(wrapper);

  // ── Caméra ───────────────────────────────────────────────────────────────────
  const camera = new BABYLON.ArcRotateCamera(
    'cam', -Math.PI / 4, Math.PI / 3.5, 35, BABYLON.Vector3.Zero(), scene
  );
  camera.lowerRadiusLimit = 5;
  camera.upperRadiusLimit = 80;
  camera.upperBetaLimit   = Math.PI / 2.05;
  camera.wheelPrecision   = 3;
  camera.attachControl(canvas, true);

  // ── Lumières ─────────────────────────────────────────────────────────────────
  const hemi = new BABYLON.HemisphericLight('hemi', new BABYLON.Vector3(0, 1, 0), scene);
  hemi.groundColor = new BABYLON.Color3(0.05, 0.08, 0.12);

  const sun = new BABYLON.DirectionalLight('sun', new BABYLON.Vector3(-1, -1.8, -0.5), scene);

  // ── Carte ────────────────────────────────────────────────────────────────────
  const hexMap   = new HexMap({ BABYLON, scene, ...DEFAULT_CONFIG });
  const registry = new BuildingRegistry();

  // ── Panneau debug ─────────────────────────────────────────────────────────────
  const debugPanel = new DebugPanel({
    container:     document.getElementById('sidePanel'),
    initialConfig: { ...DEFAULT_CONFIG },
    cycle,
    weather,
    onRebuild: (cfg) => {
      hexMap.rebuild(cfg);
      camera.radius = cfg.radius * 3.5 + 10;
      debugPanel.showCellInfo(null);
    },
    onRegenerate: () => {
      hexMap.regenerate();
      debugPanel.showCellInfo(null);
    },
    onPlaceBuilding: (cell, buildingId) => {
      const building = registry.create(buildingId);
      const check    = building.canPlaceOn(cell);
      if (!check.ok) return;
      cell.usedWeight += building.weight;
      building.cell = cell;
      cell.buildings.push(building);
      // Mise à jour visuelle de la case (légère surbrillance si bâtiment présent)
      if (cell.mesh) {
        cell.mesh.material.emissiveColor = new BABYLON.Color3(0.06, 0.06, 0.02);
      }
      debugPanel.showCellInfo(cell);
    },
    onRemoveBuilding: (cell, index) => {
      const b = cell.buildings[index];
      if (!b) return;
      cell.usedWeight -= b.weight;
      cell.buildings.splice(index, 1);
      b.dispose?.();
      if (cell.buildings.length === 0 && cell.mesh) {
        cell.mesh.material.emissiveColor = new BABYLON.Color3(0, 0, 0);
      }
      debugPanel.showCellInfo(cell);
    },
  });

  // ── Sélection de case ─────────────────────────────────────────────────────────
  scene.onPointerDown = (_evt, pick) => {
    if (!pick.hit || !pick.pickedMesh?._hexCell) return;
    const cell = hexMap.selectMesh(pick.pickedMesh);
    debugPanel.showCellInfo(cell);
  };

  // ── Boucle de rendu ───────────────────────────────────────────────────────────
  let lastTime = performance.now();

  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt  = Math.min((now - lastTime) / 1000, 0.1); // secondes, max 100ms
    lastTime  = now;
    const t   = now / 1000;

    // Mise à jour des systèmes
    cycle.update(dt);
    weather.update(dt);

    // Couleur de fond Babylon (ciel + teinte météo)
    const sky_c = cycle.skyColor;
    const tint  = weather.skyTint;
    scene.clearColor = new BABYLON.Color4(
      Math.max(0, Math.min(1, sky_c.r + tint.r)),
      Math.max(0, Math.min(1, sky_c.g + tint.g)),
      Math.max(0, Math.min(1, sky_c.b + tint.b)),
      1
    );

    // Lumières
    const lm = weather.lightModifier;
    hemi.intensity = cycle.ambientIntensity * lm;
    sun.intensity  = cycle.sunIntensity * lm;
    const sc = cycle.sunColor;
    sun.diffuse = new BABYLON.Color3(sc.r, sc.g, sc.b);

    // Canvas 2D overlay (étoiles, nuages, pluie…)
    sky.render(cycle, weather, t);

    // Mise à jour de l'horloge dans le panel
    debugPanel.updateTimeDisplay(cycle, weather);

    scene.render();
  });

  window.addEventListener('resize', () => engine.resize());
}

init();
