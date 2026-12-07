import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LANE_COUNT } from './engine';
import {
  ARENA_THEMES,
  type ArenaThemeConfig,
  type ArenaThemeId,
  type FlockSkinId,
} from './progression';
import { SheepAssetFactory, type SheepMeshRig } from './sheepMesh';
import type { PickupKind, SimulationState, Team } from './types';

const LANE_WIDTH = 2.65;
const FIELD_WIDTH = LANE_COUNT * LANE_WIDTH; // 13.25
const FIELD_LENGTH = 27.5; // z from -13.75 (top) to +13.75 (bottom) — tall epic pasture!

const _vec2 = new THREE.Vector2();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createGrassLaneTexture(
  isEven: boolean,
  maxAniso: number,
  theme: ArenaThemeConfig,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isEven ? theme.laneEvenHex : theme.laneOddHex;
  ctx.fillRect(0, 0, 128, 512);

  // Stronger alternating lane shade so all 5 lanes are unmistakably distinct
  ctx.fillStyle = isEven ? 'rgba(255,255,255,0.12)' : 'rgba(15,65,32,0.14)';
  ctx.fillRect(0, 0, 128, 512);

  // Crisp mowed turf horizontal stripes
  const bands = 14;
  const bh = 512 / bands;
  ctx.fillStyle = isEven ? 'rgba(255,255,255,0.09)' : 'rgba(15,65,32,0.09)';
  for (let b = 0; b < bands; b += 2) {
    ctx.fillRect(0, b * bh, 128, bh);
  }

  // Distinct worn dirt march path down the center of each lane
  ctx.fillStyle = theme.pathTint;
  ctx.fillRect(38, 0, 52, 512);
  ctx.fillStyle = 'rgba(255,248,220,0.12)';
  ctx.fillRect(46, 0, 36, 512);

  // Subtle upward tactical chevrons showing lane direction
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let y = 76; y < 460; y += 92) {
    ctx.beginPath();
    ctx.moveTo(48, y + 12);
    ctx.lineTo(64, y);
    ctx.lineTo(80, y + 12);
    ctx.stroke();
  }

  // Crisp outer edge highlights along lane borders
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 0, 3, 512);
  ctx.fillRect(125, 0, 3, 512);

  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 === 0 ? theme.flowerA : theme.flowerB;
    const fx = i % 2 === 0 ? 12 + ((i * 19) % 20) : 96 + ((i * 23) % 20);
    const fy = 22 + ((i * 83) % 468);
    ctx.beginPath();
    ctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createDropPadTexture(laneNumber: number, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Soft glowing launch ring
  ctx.beginPath();
  ctx.arc(80, 88, 56, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(37, 99, 235, 0.28)';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke();

  // Upward aim chevron above ring
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(56, 36);
  ctx.lineTo(80, 14);
  ctx.lineTo(104, 36);
  ctx.stroke();

  // Bold lane number inside drop pad
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 54px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.strokeText(String(laneNumber), 80, 91);
  ctx.fillText(String(laneNumber), 80, 91);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createGoalZoneBannerTexture(
  label: string,
  sublabel: string,
  bgHex: string,
  borderHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 140;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 1024, 140);

  // Diagonal caution/goal chevrons at left and right ends
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  for (let x = -40; x < 1060; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 26, 0);
    ctx.lineTo(x - 10, 140);
    ctx.lineTo(x - 36, 140);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = borderHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 1014, 130);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 52px "Fredoka", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.strokeText(label, 512, 54);
  ctx.fillText(label, 512, 54);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(sublabel, 512, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBarnDoorTexture(team: Team, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = team === 'P1' ? '#1d4ed8' : '#b91c1c';
  ctx.fillRect(0, 0, 128, 128);

  // Wood plank seams
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 3;
  for (let x = 24; x < 128; x += 26) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }

  ctx.strokeStyle = team === 'P1' ? '#172554' : '#450a0a';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);

  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(114, 114);
  ctx.moveTo(114, 14);
  ctx.lineTo(14, 114);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createBarnRoofTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 128);

  // Horizontal overlapping wooden shingle rows
  for (let row = 0; row < 8; row++) {
    const y = row * 16;
    ctx.fillStyle = row % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(0, y, 256, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.fillRect(0, y + 14, 256, 2);

    const offset = (row % 2) * 16;
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let x = offset; x < 256; x += 32) {
      ctx.fillRect(x, y, 2, 16);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

function createOuterMeadowTexture(
  baseHex: number,
  flowerA: string,
  flowerB: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const baseColor = new THREE.Color(baseHex);
  ctx.fillStyle = `#${baseColor.getHexString()}`;
  ctx.fillRect(0, 0, 512, 512);

  // Organic dappled clover & meadow turf patches
  for (let i = 0; i < 65; i++) {
    const px = ((i * 97) % 512);
    const py = ((i * 151) % 512);
    const r = 18 + (i % 5) * 10;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 0, 0, 0.08)' : 'rgba(255, 255, 255, 0.06)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft grass blade tufts & wildflowers
  for (let i = 0; i < 120; i++) {
    const gx = (i * 73) % 512;
    const gy = (i * 137) % 512;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(15, 50, 20, 0.22)' : 'rgba(190, 242, 100, 0.16)';
    ctx.fillRect(gx, gy, 3, 7);
    if (i % 5 === 0) {
      ctx.fillStyle = i % 10 === 0 ? flowerA : flowerB;
      ctx.beginPath();
      ctx.arc(gx + 5, gy + 2, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.anisotropy = maxAniso;
  return tex;
}

const PICKUP_COLORS: Record<PickupKind, number> = {
  mana: 0x6366f1,
  heal: 0x22c55e,
  berry: 0xf43f5e,
  turbo: 0xf59e0b,
};

export class SheepArena3D {
  public readonly isSoftwareGl: boolean;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly scene: THREE.Scene;
  public readonly camera: THREE.OrthographicCamera;

  private container: HTMLElement;
  private themeConfig: ArenaThemeConfig;
  private sheepFactory: SheepAssetFactory;
  private sheepRigs = new Map<number, SheepMeshRig>();
  private sheepBirthTime = new Map<number, number>();
  private pickupGroups = new Map<number, THREE.Group>();
  private particleMeshes = new Map<number, THREE.Mesh>();
  private shockwaveMeshes = new Map<number, THREE.Mesh>();
  private spellEffectGroups = new Map<number, THREE.Group>();
  private calloutSprites = new Map<number, THREE.Sprite>();

  private lanePickMeshes: THREE.Mesh[] = [];
  private laneHighlightMeshes: THREE.Mesh[] = [];
  private laneDropPads: THREE.Mesh[] = [];
  private laneClashRings: THREE.Mesh[] = [];
  private tapRipples: Array<{
    mesh: THREE.Mesh;
    age: number;
    maxAge: number;
    baseScale: number;
  }> = [];
  private lastRenderSec = 0;

  private bottomGoalBanner: THREE.Mesh | null = null;
  private topGoalBanner: THREE.Mesh | null = null;
  private blueHomeBannerTex!: THREE.CanvasTexture;
  private redEnemyBannerTex!: THREE.CanvasTexture;
  private redHomeBannerTex!: THREE.CanvasTexture;
  private blueEnemyBannerTex!: THREE.CanvasTexture;
  private topBarnGroup!: THREE.Group;
  private bottomBarnGroup!: THREE.Group;
  private topFlagMat!: THREE.MeshStandardMaterial;
  private bottomFlagMat!: THREE.MeshStandardMaterial;
  private topFlags: THREE.Mesh[] = [];
  private bottomFlags: THREE.Mesh[] = [];
  private bottomGateDoors: THREE.Mesh[] = [];
  private topGateDoors: THREE.Mesh[] = [];
  private topWallMat!: THREE.MeshStandardMaterial;
  private topRoofMat!: THREE.MeshStandardMaterial;
  private bottomWallMat!: THREE.MeshStandardMaterial;
  private bottomRoofMat!: THREE.MeshStandardMaterial;
  private blueDoorTex!: THREE.CanvasTexture;
  private redDoorTex!: THREE.CanvasTexture;
  private lastFlippedState: boolean | null = null;

  private windmillBlades: THREE.Group | null = null;
  private clouds: Array<{ group: THREE.Group; speed: number; baseY: number; phase: number }> = [];
  private butterflies: Array<{
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    baseX: number;
    baseZ: number;
    phase: number;
  }> = [];
  private goldenBeacon: THREE.Group | null = null;
  private topBarnSmoke: THREE.Mesh[] = [];
  private bottomBarnSmoke: THREE.Mesh[] = [];

  private raycaster = new THREE.Raycaster();

  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];
  private sharedTexs: THREE.Texture[] = [];
  private calloutMatCache = new Map<string, THREE.SpriteMaterial>();

  private particleGeo: THREE.SphereGeometry;
  private shockwaveGeo: THREE.TorusGeometry;
  private icicleGeo: THREE.ConeGeometry;
  private fireballGeo: THREE.SphereGeometry;
  private emberGeo: THREE.BoxGeometry;
  private beamGeo: THREE.CylinderGeometry;
  private crystalGeo: THREE.OctahedronGeometry;
  private pickupBoxGeo: THREE.BoxGeometry;
  private pickupRingGeo: THREE.TorusGeometry;
  private vortexConeGeo: THREE.ConeGeometry;
  private windStreakGeo: THREE.BoxGeometry;
  private frostSheetGeo: THREE.PlaneGeometry;
  private envRT: THREE.WebGLRenderTarget;

  private baseCamPos = new THREE.Vector3(0, 33.0, 26.0);
  private camTarget = new THREE.Vector3(0, 0.35, 0.25);

  constructor(
    container: HTMLElement,
    options?: { arenaTheme?: ArenaThemeId; playerSkin?: FlockSkinId },
  ) {
    this.container = container;
    this.themeConfig = ARENA_THEMES[options?.arenaTheme ?? 'meadow'] ?? ARENA_THEMES.meadow;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.themeConfig.groundHex);
    this.scene.fog = new THREE.Fog(this.themeConfig.skyHex, 115, 240);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    // Keep studio reflections subtle on matte grass/barns so colors stay rich & saturated
    this.scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const aspect = Math.max(0.35, container.clientWidth / Math.max(1, container.clientHeight));
    this.camera = new THREE.OrthographicCamera(-10, 10, 10, -10, 1, 160);
    this.updateCameraForAspect(aspect);

    this.sheepFactory = new SheepAssetFactory(options?.playerSkin ?? 'classic');
    this.particleGeo = this.trackGeo(new THREE.SphereGeometry(0.14, 8, 6));
    this.shockwaveGeo = this.trackGeo(new THREE.TorusGeometry(1, 0.09, 8, 28));
    this.icicleGeo = this.trackGeo(new THREE.ConeGeometry(0.24, 1.35, 6));
    this.fireballGeo = this.trackGeo(new THREE.SphereGeometry(1, 16, 12));
    this.emberGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.24, 0.24));
    this.beamGeo = this.trackGeo(new THREE.CylinderGeometry(0.55, 0.72, 4.6, 14, 1, true));
    this.crystalGeo = this.trackGeo(new THREE.OctahedronGeometry(0.24, 0));
    this.pickupBoxGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.68, 0.68));
    this.pickupRingGeo = this.trackGeo(new THREE.TorusGeometry(0.65, 0.07, 8, 24));
    this.vortexConeGeo = this.trackGeo(new THREE.ConeGeometry(0.85, 2.8, 12, 1, true));
    this.windStreakGeo = this.trackGeo(new THREE.BoxGeometry(0.14, 0.12, 3.6));
    this.frostSheetGeo = this.trackGeo(new THREE.PlaneGeometry(FIELD_WIDTH, FIELD_LENGTH * 0.62));

    this.setupLighting();
    this.buildWorld();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.sharedGeos.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.sharedMats.push(m);
    return m;
  }

  private setupLighting() {
    const t = this.themeConfig;
    const hemi = new THREE.HemisphereLight(t.hemiSkyHex, t.hemiGroundHex, t.hemiIntensity);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(t.sunHex, t.sunIntensity);
    sun.position.set(11, 22, 12);
    if (!this.isSoftwareGl) {
      sun.castShadow = true;
      sun.shadow.mapSize.set(1024, 1024);
      sun.shadow.camera.near = 2;
      sun.shadow.camera.far = 55;
      sun.shadow.camera.left = -14;
      sun.shadow.camera.right = 14;
      sun.shadow.camera.top = 16;
      sun.shadow.camera.bottom = -16;
      sun.shadow.bias = -0.0005;
      sun.shadow.normalBias = 0.025;
    }
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(t.rimHex, t.rimIntensity);
    rim.position.set(-10, 10, -14);
    this.scene.add(rim);
  }

  private buildWorld() {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    const groundGeo = this.trackGeo(new THREE.PlaneGeometry(120, 120));
    const outerTex = createOuterMeadowTexture(
      this.themeConfig.groundHex,
      this.themeConfig.flowerA,
      this.themeConfig.flowerB,
      maxAniso,
    );
    this.sharedTexs.push(outerTex);
    const groundMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: outerTex, roughness: 0.96, metalness: 0 }),
    );
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Warm compacted earth & cobblestone pasture apron around the fenced arena
    const apronGeo = this.trackGeo(new THREE.BoxGeometry(FIELD_WIDTH + 1.5, 0.05, FIELD_LENGTH + 3.2));
    const apronMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c5c38, roughness: 0.95, metalness: 0 }),
    );
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.set(0, -0.045, 0);
    apron.receiveShadow = true;
    this.scene.add(apron);

    const laneGeo = this.trackGeo(new THREE.BoxGeometry(LANE_WIDTH - 0.05, 0.06, FIELD_LENGTH));
    const evenTex = createGrassLaneTexture(true, maxAniso, this.themeConfig);
    const oddTex = createGrassLaneTexture(false, maxAniso, this.themeConfig);
    this.sharedTexs.push(evenTex, oddTex);

    const evenMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: evenTex, roughness: 0.9, metalness: 0 }),
    );
    const oddMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: oddTex, roughness: 0.9, metalness: 0 }),
    );

    const innerPickGeo = this.trackGeo(new THREE.PlaneGeometry(LANE_WIDTH, FIELD_LENGTH + 3.6));
    const extraEdgeW = 1.15;
    const outerPickGeo = this.trackGeo(
      new THREE.PlaneGeometry(LANE_WIDTH + extraEdgeW, FIELD_LENGTH + 3.6),
    );
    const pickMat = this.trackMat(new THREE.MeshBasicMaterial({ visible: false }));
    const hiGeo = this.trackGeo(new THREE.PlaneGeometry(LANE_WIDTH - 0.08, FIELD_LENGTH));

    for (let i = 0; i < LANE_COUNT; i++) {
      const lx = (i - 2) * LANE_WIDTH;
      const laneMesh = new THREE.Mesh(laneGeo, i % 2 === 0 ? evenMat : oddMat);
      laneMesh.position.set(lx, -0.02, 0);
      laneMesh.receiveShadow = true;
      this.scene.add(laneMesh);

      // Generous touch hitbox: extends slightly past barn walls and widens outer lane edges
      const isOuterLeft = i === 0;
      const isOuterRight = i === LANE_COUNT - 1;
      const pick = new THREE.Mesh(isOuterLeft || isOuterRight ? outerPickGeo : innerPickGeo, pickMat);
      pick.rotation.x = -Math.PI / 2;
      pick.position.set(
        lx + (isOuterLeft ? -extraEdgeW * 0.5 : isOuterRight ? extraEdgeW * 0.5 : 0),
        0.02,
        0,
      );
      pick.userData = { lane: i };
      this.scene.add(pick);
      this.lanePickMeshes.push(pick);

      const hiMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      const hi = new THREE.Mesh(hiGeo, hiMat);
      hi.rotation.x = -Math.PI / 2;
      hi.position.set(lx, 0.025, 0);
      this.scene.add(hi);
      this.laneHighlightMeshes.push(hi);

      // Clear numbered drop pad near player's launch zone so players know where to tap/aim
      const padTex = createDropPadTexture(i + 1, maxAniso);
      this.sharedTexs.push(padTex);
      const padGeo = this.trackGeo(new THREE.PlaneGeometry(1.75, 1.75));
      const padMat = this.trackMat(
        new THREE.MeshBasicMaterial({
          map: padTex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        }),
      );
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(lx, 0.032, FIELD_LENGTH * 0.5 - 3.65);
      this.scene.add(pad);
      this.laneDropPads.push(pad);
    }

    // Crisp vertical chalk lane dividers between all 5 lanes
    const divGeo = this.trackGeo(new THREE.PlaneGeometry(0.11, FIELD_LENGTH));
    const divMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xfefce8, transparent: true, opacity: 0.52 }),
    );
    for (let d = 1; d < LANE_COUNT; d++) {
      const dx = (d - 2.5) * LANE_WIDTH;
      const divider = new THREE.Mesh(divGeo, divMat);
      divider.rotation.x = -Math.PI / 2;
      divider.position.set(dx, 0.02, 0);
      this.scene.add(divider);
    }

    // Midfield tug-of-war chalk line + center emblem ring
    const midGeo = this.trackGeo(new THREE.PlaneGeometry(FIELD_WIDTH, 0.2));
    const lineMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 }),
    );
    const midLine = new THREE.Mesh(midGeo, lineMat);
    midLine.rotation.x = -Math.PI / 2;
    midLine.position.set(0, 0.022, 0);
    this.scene.add(midLine);

    const centerRingGeo = this.trackGeo(new THREE.RingGeometry(1.45, 1.65, 32));
    const centerRing = new THREE.Mesh(centerRingGeo, lineMat);
    centerRing.rotation.x = -Math.PI / 2;
    centerRing.position.set(0, 0.022, 0);
    this.scene.add(centerRing);

    // Labeled Animated Goal Zone Banners in front of both barns (flips cleanly for P2 Online!)
    this.blueHomeBannerTex = createGoalZoneBannerTexture(
      'YOUR BARN · TAP ANY LANE',
      'DEFEND THIS LINE · PUSH UPFIELD TO SCORE',
      'rgba(30, 64, 175, 0.88)',
      '#93c5fd',
      maxAniso,
    );
    this.redEnemyBannerTex = createGoalZoneBannerTexture(
      'ENEMY BARN · PUSH SHEEP HERE',
      'BREAK THROUGH TO DEAL BARN DAMAGE',
      'rgba(153, 27, 27, 0.88)',
      '#fca5a5',
      maxAniso,
    );
    this.redHomeBannerTex = createGoalZoneBannerTexture(
      'YOUR BARN · TAP ANY LANE',
      'DEFEND THIS LINE · PUSH UPFIELD TO SCORE',
      'rgba(153, 27, 27, 0.88)',
      '#fca5a5',
      maxAniso,
    );
    this.blueEnemyBannerTex = createGoalZoneBannerTexture(
      'ENEMY BARN · PUSH SHEEP HERE',
      'BREAK THROUGH TO DEAL BARN DAMAGE',
      'rgba(30, 64, 175, 0.88)',
      '#93c5fd',
      maxAniso,
    );
    this.sharedTexs.push(
      this.blueHomeBannerTex,
      this.redEnemyBannerTex,
      this.redHomeBannerTex,
      this.blueEnemyBannerTex,
    );

    const goalBannerGeo = this.trackGeo(new THREE.PlaneGeometry(FIELD_WIDTH - 0.16, 1.25));
    const bottomBannerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.blueHomeBannerTex,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    this.bottomGoalBanner = new THREE.Mesh(goalBannerGeo, bottomBannerMat);
    this.bottomGoalBanner.rotation.x = -Math.PI / 2;
    // Positioned cleanly ahead of the bottom barn roof silhouette so text is 100% readable
    this.bottomGoalBanner.position.set(0, 0.036, FIELD_LENGTH * 0.5 - 1.9);
    this.scene.add(this.bottomGoalBanner);

    const topBannerMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: this.redEnemyBannerTex,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.topGoalBanner = new THREE.Mesh(goalBannerGeo, topBannerMat);
    this.topGoalBanner.rotation.x = -Math.PI / 2;
    this.topGoalBanner.position.set(0, 0.036, -FIELD_LENGTH * 0.5 + 1.0);
    this.scene.add(this.topGoalBanner);

    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: this.themeConfig.woodHex, roughness: 0.85, metalness: 0 }),
    );
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.26, 0.9, 0.26));
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 0.14, FIELD_LENGTH + 0.6));

    for (const side of [-1, 1]) {
      const fx = side * (FIELD_WIDTH * 0.5 + 0.22);
      for (const railY of [0.3, 0.65]) {
        const rail = new THREE.Mesh(railGeo, woodMat);
        rail.position.set(fx, railY, 0);
        rail.castShadow = !this.isSoftwareGl;
        this.scene.add(rail);
      }
      for (let p = 0; p <= 10; p++) {
        const pz = -FIELD_LENGTH * 0.5 + (p / 10) * FIELD_LENGTH;
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(fx, 0.43, pz);
        post.castShadow = !this.isSoftwareGl;
        this.scene.add(post);
      }
    }

    this.blueDoorTex = createBarnDoorTexture('P1', maxAniso);
    this.redDoorTex = createBarnDoorTexture('P2', maxAniso);
    this.sharedTexs.push(this.blueDoorTex, this.redDoorTex);

    this.buildBarn('top', -FIELD_LENGTH * 0.5 - 0.65);
    this.buildBarn('bottom', FIELD_LENGTH * 0.5 + 0.65);
    this.applyBarnTheme(false);
    this.buildCountrysideTrees();
    this.buildMeadowPropsAndClouds();
    this.buildWindmillAndButterflies();
    this.buildGoldenBeacon();
    this.buildBarnSmoke();
    this.buildLaneClashRings();
  }

  private buildBarn(slot: 'top' | 'bottom', zCenter: number) {
    const isTop = slot === 'top';
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const roofTex = createBarnRoofTexture(maxAniso);
    this.sharedTexs.push(roofTex);

    const barnGroup = new THREE.Group();
    barnGroup.position.set(0, 0, zCenter);
    this.scene.add(barnGroup);

    const wallMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.82 }));
    const roofMat = this.trackMat(
      new THREE.MeshStandardMaterial({ map: roofTex, color: 0x991b1b, roughness: 0.68 }),
    );
    const trimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.72 }));
    const stoneMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92 }));
    const flagMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: isTop ? 0xef4444 : 0x38bdf8,
        emissive: isTop ? 0x991b1b : 0x1d4ed8,
        emissiveIntensity: 0.25,
        roughness: 0.5,
        side: THREE.DoubleSide,
      }),
    );

    if (isTop) {
      this.topBarnGroup = barnGroup;
      this.topWallMat = wallMat;
      this.topRoofMat = roofMat;
      this.topFlagMat = flagMat;
    } else {
      this.bottomBarnGroup = barnGroup;
      this.bottomWallMat = wallMat;
      this.bottomRoofMat = roofMat;
      this.bottomFlagMat = flagMat;
    }

    // Stone foundation curb
    const baseGeo = this.trackGeo(new THREE.BoxGeometry(FIELD_WIDTH + 1.0, 0.26, 1.55));
    const base = new THREE.Mesh(baseGeo, stoneMat);
    base.position.set(0, 0.13, 0);
    base.receiveShadow = true;
    barnGroup.add(base);

    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(FIELD_WIDTH + 0.75, 1.25, 1.32));
    const body = new THREE.Mesh(bodyGeo, wallMat);
    body.position.set(0, 0.82, 0);
    body.castShadow = !this.isSoftwareGl;
    body.receiveShadow = true;
    barnGroup.add(body);

    // Crisp white corner timber posts + eave fascia beam
    const cornerGeo = this.trackGeo(new THREE.BoxGeometry(0.22, 1.32, 1.4));
    for (const side of [-1, 1]) {
      const corner = new THREE.Mesh(cornerGeo, trimMat);
      corner.position.set(side * (FIELD_WIDTH * 0.5 + 0.34), 0.82, 0);
      barnGroup.add(corner);
    }
    const fasciaGeo = this.trackGeo(new THREE.BoxGeometry(FIELD_WIDTH + 1.05, 0.14, 1.56));
    const fascia = new THREE.Mesh(fasciaGeo, trimMat);
    fascia.position.set(0, 1.45, 0);
    barnGroup.add(fascia);

    // Pitched shingled roof
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-0.92, 0);
    roofShape.lineTo(0.92, 0);
    roofShape.lineTo(0, 0.92);
    roofShape.closePath();

    const roofLen = FIELD_WIDTH + 1.0;
    const roofGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(roofShape, {
        depth: roofLen,
        bevelEnabled: false,
      }),
    );
    roofGeo.center();
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.rotation.y = Math.PI / 2;
    roof.position.set(0, 1.92, 0);
    roof.castShadow = !this.isSoftwareGl;
    barnGroup.add(roof);

    // White roof ridge beam
    const ridgeGeo = this.trackGeo(new THREE.BoxGeometry(roofLen + 0.08, 0.14, 0.18));
    const ridge = new THREE.Mesh(ridgeGeo, trimMat);
    ridge.position.set(0, 2.38, 0);
    barnGroup.add(ridge);

    // Cute central barn cupola turret & golden finial spire
    const cupolaBase = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.15, 0.58, 0.9)), trimMat);
    cupolaBase.position.set(0, 2.55, 0);
    barnGroup.add(cupolaBase);
    const cupolaRoof = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.82, 0.55, 4)), roofMat);
    cupolaRoof.rotation.y = Math.PI / 4;
    cupolaRoof.position.set(0, 3.08, 0);
    barnGroup.add(cupolaRoof);
    const spireMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.72, roughness: 0.25 }),
    );
    const spire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.03, 0.05, 0.45, 6)), spireMat);
    spire.position.set(0, 3.45, 0);
    barnGroup.add(spire);

    // Waving roof pennant flags on left & right eaves for lively team energy
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.055, 0.065, 1.35, 7));
    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 }));
    const pennantShape = new THREE.Shape();
    pennantShape.moveTo(0, 0.28);
    pennantShape.lineTo(0.95, 0.08);
    pennantShape.lineTo(0, -0.22);
    pennantShape.closePath();
    const pennantGeo = this.trackGeo(new THREE.ShapeGeometry(pennantShape));

    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(side * (FIELD_WIDTH * 0.5 - 0.35), 2.7, 0);
      barnGroup.add(pole);

      const flag = new THREE.Mesh(pennantGeo, flagMat);
      flag.position.set(side * (FIELD_WIDTH * 0.5 - 0.35), 3.12, 0);
      barnGroup.add(flag);
      if (isTop) this.topFlags.push(flag);
      else this.bottomFlags.push(flag);
    }

    const doorGeo = this.trackGeo(new THREE.BoxGeometry(LANE_WIDTH - 0.26, 1.04, 0.14));
    for (let i = 0; i < LANE_COUNT; i++) {
      const doorMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: isTop ? this.redDoorTex : this.blueDoorTex,
          roughness: 0.62,
          emissive: 0xffffff,
          emissiveIntensity: 0,
        }),
      );
      const door = new THREE.Mesh(doorGeo, doorMat);
      door.position.set((i - 2) * LANE_WIDTH, 0.66, isTop ? 0.68 : -0.68);
      barnGroup.add(door);
      if (isTop) this.topGateDoors.push(door);
      else this.bottomGateDoors.push(door);
    }
  }

  private applyBarnTheme(flipPerspective: boolean) {
    if (this.lastFlippedState === flipPerspective) return;
    this.lastFlippedState = flipPerspective;

    const topIsBlue = flipPerspective;
    this.topWallMat.color.setHex(topIsBlue ? 0x1e3a8a : 0x991b1b);
    this.topRoofMat.color.setHex(topIsBlue ? 0x1e40af : 0x7f1d1d);
    this.bottomWallMat.color.setHex(topIsBlue ? 0x991b1b : 0x1e3a8a);
    this.bottomRoofMat.color.setHex(topIsBlue ? 0x7f1d1d : 0x1e40af);

    this.topFlagMat.color.setHex(topIsBlue ? 0x38bdf8 : 0xef4444);
    this.topFlagMat.emissive.setHex(topIsBlue ? 0x1d4ed8 : 0x991b1b);
    this.bottomFlagMat.color.setHex(topIsBlue ? 0xef4444 : 0x38bdf8);
    this.bottomFlagMat.emissive.setHex(topIsBlue ? 0x991b1b : 0x1d4ed8);

    for (const door of this.topGateDoors) {
      const mat = door.material as THREE.MeshStandardMaterial;
      mat.map = topIsBlue ? this.blueDoorTex : this.redDoorTex;
      mat.needsUpdate = true;
    }
    for (const door of this.bottomGateDoors) {
      const mat = door.material as THREE.MeshStandardMaterial;
      mat.map = topIsBlue ? this.redDoorTex : this.blueDoorTex;
      mat.needsUpdate = true;
    }

    if (this.bottomGoalBanner) {
      const mat = this.bottomGoalBanner.material as THREE.MeshBasicMaterial;
      mat.map = topIsBlue ? this.redHomeBannerTex : this.blueHomeBannerTex;
      mat.needsUpdate = true;
    }
    if (this.topGoalBanner) {
      const mat = this.topGoalBanner.material as THREE.MeshBasicMaterial;
      mat.map = topIsBlue ? this.blueEnemyBannerTex : this.redEnemyBannerTex;
      mat.needsUpdate = true;
    }
  }

  private buildMeadowPropsAndClouds() {
    // Composite golden hay bales & mossy pasture boulders along the fences
    const hayGeo = this.trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 1.05, 10));
    const hayMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.9, metalness: 0 }),
    );
    const twineGeo = this.trackGeo(new THREE.TorusGeometry(0.57, 0.045, 6, 14));
    const twineMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.92 }),
    );
    const haySpots: Array<[number, number, number]> = [
      [-8.0, 8.2, 0.3],
      [-8.2, 9.7, -0.4],
      [-8.1, -9.8, 0.2],
      [8.0, -7.2, 0.5],
      [8.2, 8.8, -0.2],
    ];
    for (const [hx, hz, rotY] of haySpots) {
      const bale = new THREE.Group();
      bale.position.set(hx, 0.54, hz);
      bale.rotation.y = rotY;
      const body = new THREE.Mesh(hayGeo, hayMat);
      body.rotation.z = Math.PI / 2;
      body.castShadow = !this.isSoftwareGl;
      body.receiveShadow = true;
      bale.add(body);
      for (const offset of [-0.26, 0.26]) {
        const band = new THREE.Mesh(twineGeo, twineMat);
        band.rotation.y = Math.PI / 2;
        band.position.x = offset;
        bale.add(band);
      }
      this.scene.add(bale);
    }

    // Charming countryside pond with stone rim & lily pads on the right meadow flank
    const pondGroup = new THREE.Group();
    pondGroup.position.set(9.4, 0.01, 2.6);
    const pondRim = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.75, 1.9, 0.1, 16)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.92 })),
    );
    pondRim.scale.set(1.0, 1, 1.45);
    pondGroup.add(pondRim);
    const pondWater = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(1.48, 1.5, 0.12, 16)),
      this.trackMat(
        new THREE.MeshStandardMaterial({
          color: 0x0284c7,
          roughness: 0.18,
          metalness: 0.25,
          emissive: 0x0369a1,
          emissiveIntensity: 0.2,
        }),
      ),
    );
    pondWater.scale.set(1.0, 1, 1.42);
    pondWater.position.y = 0.02;
    pondGroup.add(pondWater);
    const lilyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75 }));
    for (const [lx, lz, lr] of [
      [-0.45, -0.65, 0.34],
      [0.55, 0.45, 0.28],
      [-0.2, 0.85, 0.24],
    ]) {
      const pad = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(lr, lr, 0.04, 10)), lilyMat);
      pad.position.set(lx, 0.09, lz);
      pondGroup.add(pad);
    }
    this.scene.add(pondGroup);

    const rockGeo = this.trackGeo(new THREE.DodecahedronGeometry(0.58, 0));
    const rockMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.9, metalness: 0.05 }),
    );
    const bushGeo = this.trackGeo(new THREE.SphereGeometry(0.54, 10, 8));
    const bushMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 }),
    );
    const flowerDotGeo = this.trackGeo(new THREE.SphereGeometry(0.12, 6, 6));
    const flowerDotMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.25 }),
    );

    const sideDecor: Array<[number, number, number]> = [
      [-7.9, -7.8, 1.0],
      [-8.0, 0.5, 1.2],
      [-7.9, 5.2, 0.95],
      [7.9, -2.4, 1.1],
      [8.0, 6.4, 1.0],
      [8.1, -11.4, 1.15],
    ];
    for (const [dx, dz, sc] of sideDecor) {
      const cluster = new THREE.Group();
      cluster.position.set(dx, 0, dz);
      cluster.scale.setScalar(sc);
      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(0.35, 0.35, 0.2);
      rock.scale.set(1.1, 0.72, 0.9);
      rock.castShadow = !this.isSoftwareGl;
      cluster.add(rock);

      const bush = new THREE.Mesh(bushGeo, bushMat);
      bush.position.set(-0.25, 0.42, -0.15);
      bush.scale.set(1.15, 0.85, 1.05);
      bush.castShadow = !this.isSoftwareGl;
      cluster.add(bush);

      for (const [fx, fy, fz] of [
        [-0.4, 0.78, -0.05],
        [-0.1, 0.82, -0.3],
        [-0.2, 0.72, 0.15],
      ]) {
        const dot = new THREE.Mesh(flowerDotGeo, flowerDotMat);
        dot.position.set(fx, fy, fz);
        cluster.add(dot);
      }
      this.scene.add(cluster);
    }

    // Soft sunlit clouds drifting gently behind the far barn horizon
    const cloudGeo = this.trackGeo(new THREE.SphereGeometry(1, 10, 8));
    const cloudMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      }),
    );
    const cloudAnchors: Array<[number, number, number, number]> = [
      [-11, 3.8, -18.0, 0.45],
      [-2, 4.1, -19.2, 0.36],
      [7, 3.7, -18.4, 0.42],
      [14, 4.0, -19.5, 0.34],
    ];
    cloudAnchors.forEach(([cx, cy, cz, speed], idx) => {
      const group = new THREE.Group();
      group.position.set(cx, cy, cz);
      const puffs: Array<[number, number, number, number]> = [
        [0, 0, 0, 1.25],
        [-1.05, -0.12, 0.2, 0.9],
        [1.05, -0.1, -0.15, 0.95],
        [0.2, 0.45, 0.1, 0.82],
      ];
      for (const [px, py, pz, pr] of puffs) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        puff.position.set(px, py, pz);
        puff.scale.set(pr * 1.2, pr * 0.72, pr);
        group.add(puff);
      }
      this.scene.add(group);
      this.clouds.push({ group, speed, baseY: cy, phase: idx * 1.7 });
    });
  }

  private buildLaneClashRings() {
    for (let i = 0; i < LANE_COUNT; i++) {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      const ring = new THREE.Mesh(this.shockwaveGeo, mat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set((i - 2) * LANE_WIDTH, 0.12, 0);
      ring.visible = false;
      this.scene.add(ring);
      this.laneClashRings.push(ring);
    }
  }

  public triggerTapRipple(lane: number, yNorm: number, team: Team, flipPerspective = false) {
    const mat = new THREE.MeshBasicMaterial({
      color: team === 'P1' ? 0x7dd3fc : 0xfda4af,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.shockwaveGeo, mat);
    mesh.rotation.x = Math.PI / 2;
    mesh.position.set((lane - 2) * LANE_WIDTH, 0.14, this.mapZ(yNorm, flipPerspective));
    mesh.scale.setScalar(0.32);
    this.scene.add(mesh);
    this.tapRipples.push({ mesh, age: 0, maxAge: 0.36, baseScale: 0.32 });
  }

  private buildCountrysideTrees() {
    const trunkGeo = this.trackGeo(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 7));
    const crownGeo = this.trackGeo(new THREE.ConeGeometry(1.1, 2.2, 7));
    const trunkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: this.themeConfig.treeTrunkHex, roughness: 0.92 }),
    );
    const leafMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: this.themeConfig.treeLeafHex, roughness: 0.85 }),
    );

    const spots: [number, number, number][] = [
      [-8.9, -12.4, 1.15],
      [-9.5, -5.8, 1.0],
      [-8.8, 2.6, 1.18],
      [-9.3, 11.4, 1.05],
      [-11.2, -1.5, 1.25],
      [-11.0, 7.0, 1.1],
      [8.9, -11.6, 1.08],
      [9.4, -4.6, 1.18],
      [8.9, 6.2, 0.98],
      [9.3, 12.0, 1.12],
      [11.2, -8.0, 1.22],
      [11.0, 9.2, 1.15],
    ];

    const altLeafMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.84 }),
    );

    spots.forEach(([tx, tz, sc], idx) => {
      const group = new THREE.Group();
      group.position.set(tx, 0, tz);
      group.scale.setScalar(sc);

      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.7;
      trunk.castShadow = !this.isSoftwareGl;
      group.add(trunk);

      const chosenLeaf = idx % 2 === 0 ? leafMat : altLeafMat;
      const crown1 = new THREE.Mesh(crownGeo, chosenLeaf);
      crown1.position.y = 2.0;
      crown1.castShadow = !this.isSoftwareGl;
      group.add(crown1);

      const crown2 = new THREE.Mesh(crownGeo, chosenLeaf);
      crown2.position.y = 2.95;
      crown2.scale.setScalar(0.75);
      crown2.castShadow = !this.isSoftwareGl;
      group.add(crown2);

      this.scene.add(group);
    });
  }

  private buildWindmillAndButterflies() {
    // Composite 6-part pastoral windmill on left hillside
    const mill = new THREE.Group();
    mill.position.set(-9.5, 0, -9.0);

    const baseGeo = this.trackGeo(new THREE.CylinderGeometry(1.15, 1.38, 1.1, 8));
    const baseMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.92, metalness: 0.05 }),
    );
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.55;
    base.castShadow = !this.isSoftwareGl;
    mill.add(base);

    const towerGeo = this.trackGeo(new THREE.CylinderGeometry(0.75, 1.1, 2.7, 8));
    const towerMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.85, metalness: 0 }),
    );
    const tower = new THREE.Mesh(towerGeo, towerMat);
    tower.position.y = 2.35;
    tower.castShadow = !this.isSoftwareGl;
    mill.add(tower);

    const capGeo = this.trackGeo(new THREE.ConeGeometry(0.95, 1.1, 8));
    const capMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72, metalness: 0.08 }),
    );
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 4.2;
    cap.castShadow = !this.isSoftwareGl;
    mill.add(cap);

    const blades = new THREE.Group();
    blades.position.set(0.82, 3.25, 0.25);
    blades.rotation.y = Math.PI * 0.38;

    const hubGeo = this.trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.35, 10));
    const woodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85, metalness: 0 }),
    );
    const sailMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.6, metalness: 0 }),
    );
    const hub = new THREE.Mesh(hubGeo, woodMat);
    hub.rotation.x = Math.PI / 2;
    blades.add(hub);

    const sparGeo = this.trackGeo(new THREE.BoxGeometry(0.12, 2.15, 0.08));
    const sailGeo = this.trackGeo(new THREE.BoxGeometry(0.52, 1.55, 0.04));

    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(sparGeo, woodMat);
      spar.position.y = 1.05;
      arm.add(spar);
      const sail = new THREE.Mesh(sailGeo, sailMat);
      sail.position.set(0.28, 1.28, 0.02);
      arm.add(sail);
      blades.add(arm);
    }

    mill.add(blades);
    this.windmillBlades = blades;
    this.scene.add(mill);

    // 3 fluttering meadow butterflies around pasture edges
    const wingGeo = this.trackGeo(new THREE.PlaneGeometry(0.32, 0.22));
    const butterflyColors = [0xfef08a, 0xfbcfe8, 0x93c5fd];
    const anchors: Array<[number, number]> = [
      [-5.6, -4.5],
      [5.5, 2.8],
      [-4.8, 7.6],
    ];
    anchors.forEach(([bx, bz], idx) => {
      const mat = this.trackMat(
        new THREE.MeshBasicMaterial({
          color: butterflyColors[idx % butterflyColors.length],
          side: THREE.DoubleSide,
        }),
      );
      const group = new THREE.Group();
      const leftWing = new THREE.Mesh(wingGeo, mat);
      leftWing.position.x = -0.15;
      const rightWing = new THREE.Mesh(wingGeo, mat);
      rightWing.position.x = 0.15;
      group.add(leftWing, rightWing);
      group.position.set(bx, 1.8, bz);
      this.scene.add(group);
      this.butterflies.push({ group, leftWing, rightWing, baseX: bx, baseZ: bz, phase: idx * 2.1 });
    });
  }

  private buildGoldenBeacon() {
    const group = new THREE.Group();
    group.visible = false;

    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const ring = new THREE.Mesh(this.shockwaveGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.scale.setScalar(1.05);
    ring.position.y = 0.14;
    ring.userData = { role: 'ring' };
    group.add(ring);

    const gemMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
        roughness: 0.2,
        metalness: 0.8,
      }),
    );
    const gem = new THREE.Mesh(this.crystalGeo, gemMat);
    gem.scale.setScalar(2.4);
    gem.position.y = 1.65;
    gem.userData = { role: 'gem' };
    group.add(gem);

    const beamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    const beam = new THREE.Mesh(this.beamGeo, beamMat);
    beam.scale.set(1.4, 1.35, 1.4);
    beam.position.y = 2.8;
    beam.userData = { role: 'beam' };
    group.add(beam);

    this.goldenBeacon = group;
    this.scene.add(group);
  }

  private buildBarnSmoke() {
    const puffGeo = this.trackGeo(new THREE.SphereGeometry(0.45, 8, 6));
    const makePuffs = (zBase: number) => {
      const list: THREE.Mesh[] = [];
      for (let i = 0; i < 4; i++) {
        const mat = this.trackMat(
          new THREE.MeshBasicMaterial({
            color: 0x475569,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          }),
        );
        const puff = new THREE.Mesh(puffGeo, mat);
        puff.position.set((i - 1.5) * 2.4, 2.2, zBase);
        puff.visible = false;
        this.scene.add(puff);
        list.push(puff);
      }
      return list;
    };
    this.topBarnSmoke = makePuffs(-FIELD_LENGTH * 0.5 - 0.65);
    this.bottomBarnSmoke = makePuffs(FIELD_LENGTH * 0.5 + 0.65);
  }

  private updateCameraForAspect(aspect: number) {
    const clampedAspect = Math.max(0.38, aspect);

    // Classic 56° 3/4 Orthographic Arcade Diorama camera:
    // - 100% straight, razor-parallel lanes with ZERO trapezoid slant
    // - Taller 27.5-unit arena + clear sightline over the bottom barn + full 3D sheep depth
    const pitchRad = THREE.MathUtils.degToRad(56);
    const camDir = new THREE.Vector3(0, Math.sin(pitchRad), Math.cos(pitchRad)).normalize();
    const camDist = 48;

    this.camTarget.set(0, 0.3, 0.1);
    this.baseCamPos.copy(this.camTarget).addScaledVector(camDir, camDist);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.camTarget);
    this.camera.updateMatrixWorld(true);

    const halfX = FIELD_WIDTH * 0.5 + 0.65;
    const halfZ = FIELD_LENGTH * 0.5 + 1.35;
    const boundsCorners = [
      new THREE.Vector3(-halfX, 0, halfZ),
      new THREE.Vector3(halfX, 0, halfZ),
      new THREE.Vector3(-halfX, 2.2, halfZ),
      new THREE.Vector3(halfX, 2.2, halfZ),
      new THREE.Vector3(-halfX, 0, -halfZ),
      new THREE.Vector3(halfX, 0, -halfZ),
      new THREE.Vector3(-halfX, 3.6, -halfZ),
      new THREE.Vector3(halfX, 3.6, -halfZ),
    ];

    const proj = new THREE.Vector3();
    let maxAbsX = 0;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of boundsCorners) {
      proj.copy(pt).applyMatrix4(this.camera.matrixWorldInverse);
      if (Math.abs(proj.x) > maxAbsX) maxAbsX = Math.abs(proj.x);
      if (proj.y < minY) minY = proj.y;
      if (proj.y > maxY) maxY = proj.y;
    }

    const midY = (minY + maxY) * 0.5;
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    this.camTarget.addScaledVector(camUp, midY);
    this.baseCamPos.copy(this.camTarget).addScaledVector(camDir, camDist);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.camTarget);
    this.camera.updateMatrixWorld(true);

    // Show lush framing scenery (trees, pond, windmill) on wider viewports while keeping lanes bold on phones
    const sidePad = clampedAspect > 0.7 ? 1.15 : 0.35;
    const requiredHalfW = maxAbsX + sidePad;
    const requiredHalfH = (maxY - minY) * 0.5 + 0.35;

    const halfH = Math.max(requiredHalfH, requiredHalfW / clampedAspect);
    const halfW = halfH * clampedAspect;

    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.renderer.setSize(w, h, false);
    this.updateCameraForAspect(w / h);
  }

  pickLane(
    clientX: number,
    clientY: number,
    flipPerspective = false,
  ): { lane: number; yNorm: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    _vec2.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _vec2.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(_vec2, this.camera);
    const hits = this.raycaster.intersectObjects(this.lanePickMeshes, false);
    if (hits.length === 0) return null;

    const hit = hits[0];
    const lane = Number(hit.object.userData.lane);
    const screenY = THREE.MathUtils.clamp((hit.point.z + FIELD_LENGTH * 0.5) / FIELD_LENGTH, 0, 1);
    return { lane, yNorm: flipPerspective ? 1 - screenY : screenY };
  }

  private getCalloutSpriteMaterial(text: string, color: string): THREE.SpriteMaterial {
    const key = `${text}|${color}`;
    const cached = this.calloutMatCache.get(key);
    if (cached) return cached;

    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.font = '700 40px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText(text, 160, 48);
    ctx.fillStyle = color;
    ctx.fillText(text, 160, 48);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.sharedTexs.push(tex);

    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    this.sharedMats.push(mat);
    this.calloutMatCache.set(key, mat);
    return mat;
  }

  private mapZ(yNorm: number, flipPerspective: boolean): number {
    return flipPerspective ? (0.5 - yNorm) * FIELD_LENGTH : (yNorm - 0.5) * FIELD_LENGTH;
  }

  syncAndRender(sim: SimulationState, hoveredLane: number | null, flipPerspective = false) {
    this.applyBarnTheme(flipPerspective);

    const nowSec = performance.now() / 1000;
    const renderDt = this.lastRenderSec > 0 ? Math.min(0.08, Math.max(0.001, nowSec - this.lastRenderSec)) : 0.016;
    this.lastRenderSec = nowSec;

    // Tactile orthographic camera shake + subtle arcade zoom punch on heavy impacts
    if (sim.screenShake > 0.01) {
      const mag = sim.screenShake * 0.36;
      this.camera.position.set(
        this.baseCamPos.x + (Math.random() - 0.5) * mag,
        this.baseCamPos.y + (Math.random() - 0.5) * mag * 0.55,
        this.baseCamPos.z,
      );
      const targetZoom = 1 + sim.screenShake * 0.032;
      if (Math.abs(this.camera.zoom - targetZoom) > 0.001) {
        this.camera.zoom = targetZoom;
        this.camera.updateProjectionMatrix();
      }
    } else {
      this.camera.position.copy(this.baseCamPos);
      if (Math.abs(this.camera.zoom - 1) > 0.001) {
        this.camera.zoom = 1;
        this.camera.updateProjectionMatrix();
      }
    }
    this.camera.lookAt(this.camTarget);

    const bottomFlash = flipPerspective ? sim.p2.gateFlash : sim.p1.gateFlash;
    const topFlash = flipPerspective ? sim.p1.gateFlash : sim.p2.gateFlash;
    const bottomTeam: Team = flipPerspective ? 'P2' : 'P1';
    const topTeam: Team = flipPerspective ? 'P1' : 'P2';

    // Barn recoil & impact squash when struck!
    const topBaseZ = -FIELD_LENGTH * 0.5 - 0.65;
    const bottomBaseZ = FIELD_LENGTH * 0.5 + 0.65;
    this.topBarnGroup.position.z = topBaseZ - topFlash * 0.45;
    this.topBarnGroup.scale.set(1 + topFlash * 0.03, 1 - topFlash * 0.09, 1 + topFlash * 0.04);
    this.bottomBarnGroup.position.z = bottomBaseZ + bottomFlash * 0.45;
    this.bottomBarnGroup.scale.set(
      1 + bottomFlash * 0.03,
      1 - bottomFlash * 0.09,
      1 + bottomFlash * 0.04,
    );

    // Animate barn roof pennant flags waving in the breeze
    const flagWaveSpeed = sim.activeEvent?.kind === 'tailwind' ? 11 : 5.2;
    this.topFlags.forEach((flag, idx) => {
      flag.rotation.y = Math.sin(sim.elapsedSec * flagWaveSpeed + idx * 1.4) * 0.42;
    });
    this.bottomFlags.forEach((flag, idx) => {
      flag.rotation.y = Math.sin(sim.elapsedSec * flagWaveSpeed + idx * 1.4 + 0.9) * 0.42;
    });

    // Gate doors flash on hit AND physically kick open when launching sheep in that lane!
    this.bottomGateDoors.forEach((door, i) => {
      const eff = sim.laneEffects[i];
      const launchKick = eff && eff.team === bottomTeam ? eff.flash : 0;
      (door.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.max(
        bottomFlash * 0.95,
        launchKick * 0.72,
      );
      door.rotation.x = launchKick * 0.55;
      door.position.y = 0.55 + launchKick * 0.16;
    });
    this.topGateDoors.forEach((door, i) => {
      const eff = sim.laneEffects[i];
      const launchKick = eff && eff.team === topTeam ? eff.flash : 0;
      (door.material as THREE.MeshStandardMaterial).emissiveIntensity = Math.max(
        topFlash * 0.95,
        launchKick * 0.72,
      );
      door.rotation.x = -launchKick * 0.55;
      door.position.y = 0.55 + launchKick * 0.16;
    });

    // Animate drifting clouds, windmill sails & butterflies
    for (const cl of this.clouds) {
      cl.group.position.x += cl.speed * renderDt;
      if (cl.group.position.x > 16) cl.group.position.x = -16;
      cl.group.position.y = cl.baseY + Math.sin(sim.elapsedSec * 0.8 + cl.phase) * 0.18;
    }
    if (this.windmillBlades) {
      const windSpeed = sim.activeEvent?.kind === 'tailwind' ? 2.8 : 1.05;
      this.windmillBlades.rotation.z = -sim.elapsedSec * windSpeed;
    }
    for (const bf of this.butterflies) {
      const t = sim.elapsedSec + bf.phase;
      bf.group.position.set(
        bf.baseX + Math.sin(t * 0.9) * 1.35,
        1.65 + Math.sin(t * 2.1) * 0.38,
        bf.baseZ + Math.cos(t * 0.75) * 1.6,
      );
      bf.group.rotation.y = Math.atan2(Math.cos(t * 0.9), -Math.sin(t * 0.75));
      const flap = Math.sin(t * 16) * 0.78;
      bf.leftWing.rotation.y = flap;
      bf.rightWing.rotation.y = -flap;
    }

    // Animate instant local tap ripple rings
    for (let i = this.tapRipples.length - 1; i >= 0; i--) {
      const rp = this.tapRipples[i];
      rp.age += renderDt;
      const p = rp.age / rp.maxAge;
      if (p >= 1) {
        this.scene.remove(rp.mesh);
        (rp.mesh.material as THREE.Material).dispose();
        this.tapRipples.splice(i, 1);
      } else {
        const ease = 1 - (1 - p) * (1 - p);
        rp.mesh.scale.setScalar(rp.baseScale + ease * 1.25);
        rp.mesh.position.y = 0.12 + ease * 0.25;
        (rp.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.9;
      }
    }

    // Animate damaged barn roof smoke (< 55% HP)
    const topHpRatio = flipPerspective ? sim.p1.hp / sim.p1.maxHp : sim.p2.hp / sim.p2.maxHp;
    const bottomHpRatio = flipPerspective ? sim.p2.hp / sim.p2.maxHp : sim.p1.hp / sim.p1.maxHp;
    const updateSmoke = (puffs: THREE.Mesh[], hpRatio: number, zBase: number) => {
      const show = hpRatio < 0.55;
      const severity = Math.max(0, (0.55 - hpRatio) / 0.55);
      puffs.forEach((puff, i) => {
        puff.visible = show;
        if (!show) return;
        const cycle = (sim.elapsedSec * (0.55 + severity * 0.45) + i * 0.25) % 1;
        puff.position.set(
          (i - 1.5) * 2.5 + Math.sin(sim.elapsedSec * 2 + i) * 0.35,
          2.1 + cycle * 2.3,
          zBase,
        );
        puff.scale.setScalar(0.55 + cycle * 1.15);
        const mat = puff.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.sin(cycle * Math.PI) * (0.28 + severity * 0.32);
        mat.color.setHex(hpRatio < 0.28 ? 0x1e293b : 0x64748b);
      });
    };
    updateSmoke(this.topBarnSmoke, topHpRatio, topBaseZ);
    updateSmoke(this.bottomBarnSmoke, bottomHpRatio, bottomBaseZ);

    const nowPulse = Math.sin(sim.elapsedSec * 7) * 0.5 + 0.5;
    const dangerPulse = Math.sin(sim.elapsedSec * 12) * 0.5 + 0.5;
    const goldenLane =
      sim.activeEvent?.kind === 'golden_lane' ? sim.activeEvent.lane : -1;

    if (this.goldenBeacon) {
      this.goldenBeacon.visible = goldenLane >= 0;
      if (goldenLane >= 0) {
        this.goldenBeacon.position.set((goldenLane - 2) * LANE_WIDTH, 0, 0);
        for (const child of this.goldenBeacon.children) {
          if (child.userData.role === 'gem') {
            child.rotation.y = sim.elapsedSec * 2.4;
            child.position.y = 1.65 + Math.sin(sim.elapsedSec * 4.5) * 0.22;
          } else if (child.userData.role === 'ring') {
            const sc = 0.95 + nowPulse * 0.22;
            child.scale.setScalar(sc);
          }
        }
      }
    }

    const myTeamReady = flipPerspective
      ? sim.p2.cooldown <= 0.01
      : sim.p1.cooldown <= 0.01;
    const padPulse = Math.sin(sim.elapsedSec * 4.5) * 0.5 + 0.5;

    if (this.bottomGoalBanner) {
      const mat = this.bottomGoalBanner.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.78 + padPulse * 0.18;
    }
    if (this.topGoalBanner) {
      const mat = this.topGoalBanner.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.74 + (1 - padPulse) * 0.18;
    }

    // Compute per-lane danger warnings & live clash seams so the arena feels tactically alive
    for (let i = 0; i < LANE_COUNT; i++) {
      let laneDanger = false;
      let clashSeamZSum = 0;
      let clashCount = 0;
      let myWinningSum = 0;

      for (const s of sim.sheep) {
        if (s.lane !== i) continue;
        if (s.team === topTeam && (flipPerspective ? s.y <= 0.34 : s.y >= 0.66)) {
          laneDanger = true;
        }
        if (s.clashing) {
          clashSeamZSum += this.mapZ(s.y, flipPerspective);
          clashCount += 1;
          if (s.team === bottomTeam) {
            myWinningSum += s.winningPush;
          }
        }
      }

      const clashRing = this.laneClashRings[i];
      if (clashRing) {
        if (clashCount > 0) {
          clashRing.visible = true;
          clashRing.position.set((i - 2) * LANE_WIDTH, 0.14, clashSeamZSum / clashCount);
          const clashScale = 0.95 + Math.sin(sim.elapsedSec * 14 + i) * 0.18;
          clashRing.scale.setScalar(clashScale);
          clashRing.rotation.z = sim.elapsedSec * 3.5;
          const rMat = clashRing.material as THREE.MeshBasicMaterial;
          rMat.color.setHex(
            myWinningSum > 0 ? 0x38bdf8 : myWinningSum < 0 ? 0xfb7185 : 0xfacc15,
          );
          rMat.opacity = 0.55 + dangerPulse * 0.35;
        } else {
          clashRing.visible = false;
        }
      }

      const pad = this.laneDropPads[i];
      if (pad) {
        const padMat = pad.material as THREE.MeshBasicMaterial;
        const isHovered = hoveredLane === i && sim.winner === null;
        const isGolden = goldenLane === i;
        padMat.color.setHex(laneDanger ? 0xfca5a5 : isGolden ? 0xfef08a : 0xffffff);
        padMat.opacity = isHovered
          ? 0.98
          : laneDanger
            ? 0.72 + dangerPulse * 0.28
            : isGolden
              ? 0.92
              : myTeamReady
                ? 0.58 + padPulse * 0.24
                : 0.28;
        const padScale = isHovered
          ? 1.16
          : laneDanger
            ? 1.04 + dangerPulse * 0.12
            : myTeamReady
              ? 0.98 + padPulse * 0.06
              : 0.9;
        pad.scale.setScalar(padScale);
      }

      const hiMat = this.laneHighlightMeshes[i].material as THREE.MeshBasicMaterial;
      const eff = sim.laneEffects[i];
      const turbo = sim.laneTurbo[i];
      if (eff && eff.flash > 0.02) {
        hiMat.color.setHex(eff.team === 'P1' ? 0x60a5fa : 0xf87171);
        hiMat.opacity = eff.flash * 0.42;
      } else if (laneDanger && sim.winner === null) {
        hiMat.color.setHex(0xef4444);
        hiMat.opacity = 0.12 + dangerPulse * 0.22;
      } else if (goldenLane === i) {
        hiMat.color.setHex(0xfacc15);
        hiMat.opacity = 0.22 + nowPulse * 0.16;
      } else if (turbo && turbo.timer > 0) {
        hiMat.color.setHex(turbo.team === 'P1' ? 0x38bdf8 : 0xfbbf24);
        hiMat.opacity = 0.16 + nowPulse * 0.14;
      } else if (hoveredLane === i && sim.winner === null) {
        hiMat.color.setHex(0xffffff);
        hiMat.opacity = 0.26;
      } else {
        hiMat.opacity = 0;
      }
    }

    // Sync Meadow Pickups
    const activePickupIds = new Set<number>();
    for (const p of sim.pickups) {
      activePickupIds.add(p.id);
      let group = this.pickupGroups.get(p.id);
      if (!group) {
        group = this.createPickupGroup(p.kind);
        this.scene.add(group);
        this.pickupGroups.set(p.id, group);
      }
      const px = (p.lane - 2) * LANE_WIDTH;
      const pz = this.mapZ(p.y, flipPerspective);
      group.position.set(px, 0.55 + Math.sin(p.bobPhase) * 0.2, pz);
      group.rotation.y = p.bobPhase * 0.75;
      const blink = p.life < 2.5 ? 0.55 + Math.abs(Math.sin(p.life * 10)) * 0.45 : 1;
      group.scale.setScalar(blink);
    }
    for (const [id, group] of this.pickupGroups) {
      if (!activePickupIds.has(id)) {
        this.disposeMeshGroup(group);
        this.pickupGroups.delete(id);
      }
    }

    // Sync Sheep 3D Models with Elastic Spawn Leap-In & Rhythmic Headbutt Lunges
    const activeSheepIds = new Set<number>();
    for (const s of sim.sheep) {
      activeSheepIds.add(s.id);
      let rig = this.sheepRigs.get(s.id);
      if (!rig) {
        rig = this.sheepFactory.createSheepRig(
          s.kind,
          s.team,
          s.weight,
          s.visualScale,
          !this.isSoftwareGl,
          flipPerspective,
        );
        this.scene.add(rig.root);
        this.sheepRigs.set(s.id, rig);
        this.sheepBirthTime.set(s.id, sim.elapsedSec);
      }

      const faceUpfield = flipPerspective ? s.team === 'P2' : s.team === 'P1';
      const scaled = 1.62 * s.visualScale;
      const birth = this.sheepBirthTime.get(s.id) ?? sim.elapsedSec;
      const age = Math.max(0, sim.elapsedSec - birth);

      // Elastic cartoon leap-in & squash-and-stretch on spawn (first 0.34s)
      let spawnJumpY = 0;
      let stretchX = 1;
      let stretchY = 1;
      if (age < 0.34) {
        const t = age / 0.34;
        if (t < 0.65) {
          const airT = t / 0.65;
          spawnJumpY = Math.sin(airT * Math.PI) * 0.72;
          stretchY = 1 + Math.sin(airT * Math.PI) * 0.18;
          stretchX = 1 - Math.sin(airT * Math.PI) * 0.09;
        } else {
          // Bouncy landing squash
          const landT = (t - 0.65) / 0.35;
          const squash = Math.sin(landT * Math.PI) * 0.18;
          stretchY = 1 - squash;
          stretchX = 1 + squash * 0.85;
        }
      }

      const isFrozen = s.frozenTimer > 0;
      const isFury = s.furyTimer > 0;

      // Rhythmic headbutt lunge forward & impact squash when clashing!
      let clashLungeZ = 0;
      if (!isFrozen && s.clashing) {
        const beat = Math.max(0, Math.sin(s.phase * 2.1));
        const slam = beat * beat;
        const forwardSign = faceUpfield ? -1 : 1;
        clashLungeZ = forwardSign * slam * 0.22;
        stretchX *= 1 + slam * 0.1;
        stretchY *= 1 - slam * 0.08;
      }

      rig.actorGroup.rotation.y = faceUpfield ? Math.PI : 0;
      rig.actorGroup.scale.set(scaled * stretchX, scaled * stretchY, scaled * stretchX);
      rig.contactShadow.scale.setScalar(scaled * Math.max(0.68, 1.05 - spawnJumpY * 0.28));
      rig.teamRing.scale.setScalar(scaled * (0.95 + (s.clashing ? Math.sin(s.phase * 4) * 0.05 : 0)));
      rig.weightSprite.position.y = 1.56 * scaled + spawnJumpY * 0.35;

      const worldX = (s.lane - 2) * LANE_WIDTH;
      const worldZ = this.mapZ(s.y, flipPerspective);

      const bounceY = isFrozen
        ? 0
        : Math.abs(Math.sin(s.phase)) * (s.clashing ? 0.05 : 0.11);
      const jitterX = !isFrozen && s.clashing ? Math.sin(s.phase * 5.2) * 0.055 : 0;

      rig.root.position.set(worldX + jitterX, bounceY + spawnJumpY, worldZ + clashLungeZ);

      const swing = isFrozen ? 0 : Math.sin(s.phase) * (s.clashing ? 0.62 : 0.78);
      rig.legs[0].rotation.x = swing;
      rig.legs[1].rotation.x = -swing;
      rig.legs[2].rotation.x = -swing;
      rig.legs[3].rotation.x = swing;

      rig.headGroup.rotation.x = isFrozen
        ? 0
        : s.clashing
          ? 0.28 + Math.max(0, Math.sin(s.phase * 2.1)) * 0.22
          : Math.sin(s.phase * 0.5) * 0.07;
      // Forward charge lean when winning clash, strained tilt when pushed back
      rig.bodyGroup.rotation.x = isFrozen
        ? 0
        : s.clashing
          ? s.winningPush > 0
            ? 0.2
            : s.winningPush < 0
              ? -0.24
              : 0.08
          : isFury
            ? 0.1
            : 0;
      rig.bodyGroup.rotation.z = isFrozen ? 0 : Math.cos(s.phase) * 0.06;

      rig.iceCube.visible = isFrozen;
      rig.furyRing.visible = isFury;
      rig.berryRing.visible = s.berryBuffed;
      if (isFury) {
        rig.furyRing.rotation.z += 0.1;
      }
      if (s.berryBuffed) {
        rig.berryRing.rotation.z -= 0.07;
      }
      if (rig.fuseSpark) {
        const sparkPulse = 0.09 + Math.abs(Math.sin(s.phase * 1.4)) * 0.09;
        rig.fuseSpark.scale.setScalar(sparkPulse);
      }

      const gravityBonus = sim.activeEvent?.kind === 'heavy_gravity' && s.weight >= 3 ? 2 : 0;
      const displayWeight = s.weight + (isFury ? 1 : 0) + gravityBonus;
      const buffed = isFury || s.berryBuffed || gravityBonus > 0;
      if (
        rig.lastFuryState !== buffed ||
        rig.lastFrozenState !== isFrozen ||
        rig.lastDisplayedWeight !== displayWeight
      ) {
        rig.lastFuryState = buffed;
        rig.lastFrozenState = isFrozen;
        rig.lastDisplayedWeight = displayWeight;
        rig.weightSprite.material = this.sheepFactory.getWeightSpriteMaterial(
          displayWeight,
          s.team,
          buffed,
          isFrozen,
        );
      }
    }

    for (const [id, rig] of this.sheepRigs) {
      if (!activeSheepIds.has(id)) {
        this.scene.remove(rig.root);
        this.sheepRigs.delete(id);
        this.sheepBirthTime.delete(id);
      }
    }

    // Sync 3D Dust & Spell Particles
    const activeParticleIds = new Set<number>();
    for (const p of sim.particles) {
      activeParticleIds.add(p.id);
      let mesh = this.particleMeshes.get(p.id);
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          color: p.color,
          transparent: true,
          opacity: p.alpha,
        });
        mesh = new THREE.Mesh(this.particleGeo, mat);
        this.scene.add(mesh);
        this.particleMeshes.set(p.id, mesh);
      }
      mesh.position.set(
        (p.x - 0.5) * FIELD_WIDTH,
        0.35 + (1 - p.alpha) * 0.65,
        this.mapZ(p.y, flipPerspective),
      );
      mesh.scale.setScalar(Math.max(0.3, p.radius * 0.16));
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(1, p.alpha));
    }
    for (const [id, mesh] of this.particleMeshes) {
      if (!activeParticleIds.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.particleMeshes.delete(id);
      }
    }

    // Sync Expanding 3D Spell Shockwaves
    const activeSwIds = new Set<number>();
    for (const sw of sim.shockwaves) {
      activeSwIds.add(sw.id);
      let mesh = this.shockwaveMeshes.get(sw.id);
      if (!mesh) {
        const mat = new THREE.MeshBasicMaterial({
          color: sw.color,
          transparent: true,
          opacity: sw.alpha,
        });
        mesh = new THREE.Mesh(this.shockwaveGeo, mat);
        mesh.rotation.x = Math.PI / 2;
        this.scene.add(mesh);
        this.shockwaveMeshes.set(sw.id, mesh);
      }
      mesh.position.set((sw.x - 0.5) * FIELD_WIDTH, 0.25, this.mapZ(sw.y, flipPerspective));
      mesh.scale.setScalar(Math.max(0.2, sw.radius * FIELD_WIDTH * 1.1));
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(1, sw.alpha));
    }
    for (const [id, mesh] of this.shockwaveMeshes) {
      if (!activeSwIds.has(id)) {
        this.scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
        this.shockwaveMeshes.delete(id);
      }
    }

    // Sync Floating 3D Callouts
    const activeCalloutIds = new Set<number>();
    for (const c of sim.callouts) {
      activeCalloutIds.add(c.id);
      let sprite = this.calloutSprites.get(c.id);
      if (!sprite) {
        sprite = new THREE.Sprite(this.getCalloutSpriteMaterial(c.text, c.color));
        sprite.renderOrder = 20;
        this.scene.add(sprite);
        this.calloutSprites.set(c.id, sprite);
      }
      const progress = 1 - c.life / c.maxLife;
      sprite.position.set(
        (c.x - 0.5) * FIELD_WIDTH,
        1.4 + progress * 1.4,
        this.mapZ(c.y, flipPerspective),
      );
      sprite.scale.set(2.6 * c.scale, 0.9 * c.scale, 1);
      sprite.material.opacity = Math.max(0, Math.min(1, c.life / Math.min(0.4, c.maxLife)));
    }
    for (const [id, sprite] of this.calloutSprites) {
      if (!activeCalloutIds.has(id)) {
        this.scene.remove(sprite);
        this.calloutSprites.delete(id);
      }
    }

    // Sync Dedicated 3D Spell Animations
    const activeSpellIds = new Set<number>();
    for (const se of sim.spellEffects) {
      activeSpellIds.add(se.id);
      let group = this.spellEffectGroups.get(se.id);
      if (!group) {
        group = this.createSpellEffectGroup(se, flipPerspective);
        this.scene.add(group);
        this.spellEffectGroups.set(se.id, group);
      }
      const t = THREE.MathUtils.clamp(1 - se.life / se.maxLife, 0, 1);
      this.animateSpellEffectGroup(group, se, t);
    }
    for (const [id, group] of this.spellEffectGroups) {
      if (!activeSpellIds.has(id)) {
        this.disposeMeshGroup(group);
        this.spellEffectGroups.delete(id);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  private createPickupGroup(kind: PickupKind): THREE.Group {
    const group = new THREE.Group();
    const color = PICKUP_COLORS[kind];

    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.78,
    });
    const ring = new THREE.Mesh(this.pickupRingGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.3;
    group.add(ring);

    const coreMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.35,
    });
    const core = new THREE.Mesh(
      kind === 'mana' || kind === 'turbo' ? this.crystalGeo : this.pickupBoxGeo,
      coreMat,
    );
    if (kind === 'mana' || kind === 'turbo') {
      core.scale.setScalar(2.1);
    }
    core.castShadow = !this.isSoftwareGl;
    group.add(core);

    return group;
  }

  private createSpellEffectGroup(
    se: SimulationState['spellEffects'][number],
    flipPerspective: boolean,
  ): THREE.Group {
    const group = new THREE.Group();
    const wx = (se.x - 0.5) * FIELD_WIDTH;
    const wz = this.mapZ(se.y, flipPerspective);
    group.userData = { kind: se.kind, team: se.team, wx, wz };

    if (se.kind === 'freeze') {
      const sheetMat = new THREE.MeshBasicMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      });
      const sheet = new THREE.Mesh(this.frostSheetGeo, sheetMat);
      sheet.rotation.x = -Math.PI / 2;
      sheet.position.set(0, 0.08, wz);
      sheet.userData = { role: 'sheet' };
      group.add(sheet);

      const targets = se.targets.slice(0, 14);
      for (let i = 0; i < targets.length; i++) {
        const tgt = targets[i];
        const tx = (tgt.x - 0.5) * FIELD_WIDTH;
        const tz = this.mapZ(tgt.y, flipPerspective);
        const shardMat = new THREE.MeshStandardMaterial({
          color: 0xa5f3fc,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.65,
          roughness: 0.15,
          metalness: 0.1,
          transparent: true,
          opacity: 0.92,
        });
        const shard = new THREE.Mesh(this.icicleGeo, shardMat);
        shard.rotation.x = Math.PI;
        shard.position.set(tx, 5.5, tz);
        shard.userData = { role: 'icicle', delay: (i % 5) * 0.04, tx, tz };
        group.add(shard);
      }
    } else if (se.kind === 'bomb') {
      const outerMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      });
      const fireball = new THREE.Mesh(this.fireballGeo, outerMat);
      fireball.position.set(wx, 0.6, wz);
      fireball.userData = { role: 'fireball' };
      group.add(fireball);

      const coreMat = new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      const core = new THREE.Mesh(this.fireballGeo, coreMat);
      core.position.set(wx, 0.6, wz);
      core.userData = { role: 'core' };
      group.add(core);

      const pillarMat = new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const pillar = new THREE.Mesh(this.beamGeo, pillarMat);
      pillar.position.set(wx, 2.2, wz);
      pillar.userData = { role: 'pillar' };
      group.add(pillar);

      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const speed = 2.8 + (i % 3) * 1.1;
        const emberMat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xfacc15 : 0xea580c,
          transparent: true,
          opacity: 0.95,
        });
        const ember = new THREE.Mesh(this.emberGeo, emberMat);
        ember.position.set(wx, 0.6, wz);
        ember.userData = {
          role: 'ember',
          wx,
          wz,
          vx: Math.cos(angle) * speed,
          vz: Math.sin(angle) * speed,
          vy: 5.2 + (i % 4) * 1.3,
        };
        group.add(ember);
      }
    } else if (se.kind === 'vanish') {
      const targets = se.targets.length > 0 ? se.targets : [{ x: se.x, y: se.y }];
      for (const tgt of targets) {
        const tx = (tgt.x - 0.5) * FIELD_WIDTH;
        const tz = this.mapZ(tgt.y, flipPerspective);

        const ringMat = new THREE.MeshBasicMaterial({
          color: 0xc084fc,
          transparent: true,
          opacity: 0.95,
        });
        const ring = new THREE.Mesh(this.shockwaveGeo, ringMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(tx, 0.18, tz);
        ring.userData = { role: 'portalRing' };
        group.add(ring);

        const beamMat = new THREE.MeshBasicMaterial({
          color: 0xe879f9,
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const beam = new THREE.Mesh(this.beamGeo, beamMat);
        beam.position.set(tx, 2.3, tz);
        beam.userData = { role: 'portalBeam' };
        group.add(beam);

        for (let k = 0; k < 2; k++) {
          const cMat = new THREE.MeshBasicMaterial({
            color: k === 0 ? 0xf0abfc : 0xffffff,
            transparent: true,
            opacity: 0.95,
          });
          const crystal = new THREE.Mesh(this.crystalGeo, cMat);
          crystal.position.set(tx, 0.5 + k * 1.1, tz);
          crystal.userData = { role: 'crystal', tx, tz, offset: k * Math.PI };
          group.add(crystal);
        }
      }
    } else if (se.kind === 'gust') {
      const baseDir = se.team === 'P1' ? -1 : 1;
      const dir = flipPerspective ? -baseDir : baseDir;
      for (let i = 0; i < 3; i++) {
        const fx = (i - 1) * 3.5;
        const funnelMat = new THREE.MeshBasicMaterial({
          color: 0x99f6e4,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const funnel = new THREE.Mesh(this.vortexConeGeo, funnelMat);
        funnel.rotation.x = Math.PI;
        funnel.position.set(fx, 1.45, 0);
        funnel.userData = { role: 'funnel', fx, dir, laneShift: i };
        group.add(funnel);
      }
      for (let i = 0; i < 10; i++) {
        const sx = (i / 9 - 0.5) * (FIELD_WIDTH - 0.6);
        const streakMat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xe2e8f0 : 0x5eead4,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        });
        const streak = new THREE.Mesh(this.windStreakGeo, streakMat);
        streak.position.set(sx, 0.55 + (i % 3) * 0.4, 0);
        streak.userData = { role: 'streak', dir, phase: (i % 5) * 0.14 };
        group.add(streak);
      }
    } else if (se.kind === 'fury') {
      const isBottomBarn = flipPerspective ? se.team === 'P2' : se.team === 'P1';
      const barnZ = isBottomBarn ? FIELD_LENGTH * 0.5 : -FIELD_LENGTH * 0.5;
      const healMat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const healBeam = new THREE.Mesh(this.beamGeo, healMat);
      healBeam.position.set(0, 2.2, barnZ);
      healBeam.scale.set(2.4, 1, 1.2);
      healBeam.userData = { role: 'barnHeal' };
      group.add(healBeam);

      for (const tgt of se.targets.slice(0, 14)) {
        const tx = (tgt.x - 0.5) * FIELD_WIDTH;
        const tz = this.mapZ(tgt.y, flipPerspective);
        const rayMat = new THREE.MeshBasicMaterial({
          color: 0xfde047,
          transparent: true,
          opacity: 0.75,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        const ray = new THREE.Mesh(this.beamGeo, rayMat);
        ray.position.set(tx, 2.0, tz);
        ray.userData = { role: 'furyPillar' };
        group.add(ray);

        const haloMat = new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.9,
        });
        const halo = new THREE.Mesh(this.shockwaveGeo, haloMat);
        halo.rotation.x = Math.PI / 2;
        halo.position.set(tx, 0.25, tz);
        halo.userData = { role: 'furyHalo' };
        group.add(halo);
      }
    }

    return group;
  }

  private animateSpellEffectGroup(
    group: THREE.Group,
    se: SimulationState['spellEffects'][number],
    t: number,
  ) {
    const fade = 1 - t;
    for (const child of group.children) {
      const mesh = child as THREE.Mesh;
      const mat = mesh.material as THREE.Material & { opacity: number };
      const ud = mesh.userData;

      if (se.kind === 'freeze') {
        if (ud.role === 'sheet') {
          mat.opacity = Math.sin(t * Math.PI) * 0.42;
        } else if (ud.role === 'icicle') {
          const lt = THREE.MathUtils.clamp((t - ud.delay) / (1 - ud.delay), 0, 1);
          const fall = Math.min(1, lt * 2.8);
          mesh.position.y = THREE.MathUtils.lerp(6.5, 0.68, fall * fall);
          mesh.rotation.y += 0.14;
          mat.opacity = lt < 0.75 ? 0.92 : (1 - lt) * 3.6;
        }
      } else if (se.kind === 'bomb') {
        if (ud.role === 'fireball') {
          const sc = 0.5 + Math.sin(Math.min(1, t * 1.45) * Math.PI * 0.5) * 2.9;
          mesh.scale.setScalar(sc);
          mat.opacity = Math.max(0, 0.85 * (1 - t));
        } else if (ud.role === 'core') {
          const sc = 0.35 + Math.sin(Math.min(1, t * 1.8) * Math.PI * 0.5) * 1.7;
          mesh.scale.setScalar(sc);
          mat.opacity = Math.max(0, 0.95 * (1 - t * 1.15));
        } else if (ud.role === 'pillar') {
          const sc = 0.6 + t * 1.8;
          mesh.scale.set(sc, 0.5 + t * 1.2, sc);
          mat.opacity = Math.max(0, 0.72 * (1 - t));
        } else if (ud.role === 'ember') {
          const elapsed = t * se.maxLife;
          mesh.position.set(
            ud.wx + ud.vx * elapsed,
            Math.max(0.15, 0.6 + ud.vy * elapsed - 7.5 * elapsed * elapsed),
            ud.wz + ud.vz * elapsed,
          );
          mesh.rotation.x += 0.22;
          mesh.rotation.y += 0.18;
          mat.opacity = fade;
        }
      } else if (se.kind === 'vanish') {
        if (ud.role === 'portalRing') {
          const pulse = 0.85 + Math.sin(t * Math.PI * 3) * 0.25;
          mesh.scale.setScalar(pulse * (1 - t * 0.45));
          mesh.rotation.z += 0.18;
          mat.opacity = fade;
        } else if (ud.role === 'portalBeam') {
          const width = Math.max(0.08, (1 - t) * 0.95);
          mesh.scale.set(width, 0.7 + t * 0.9, width);
          mat.opacity = Math.sin(t * Math.PI) * 0.78;
        } else if (ud.role === 'crystal') {
          const angle = t * 9 + ud.offset;
          const r = 0.55 * (1 - t * 0.5);
          mesh.position.set(ud.tx + Math.cos(angle) * r, 0.4 + t * 3.4, ud.tz + Math.sin(angle) * r);
          mesh.rotation.y += 0.25;
          mat.opacity = fade;
        }
      } else if (se.kind === 'gust') {
        if (ud.role === 'funnel') {
          const zStart = -ud.dir * (FIELD_LENGTH * 0.42);
          const zEnd = ud.dir * (FIELD_LENGTH * 0.48);
          mesh.position.z = THREE.MathUtils.lerp(zStart, zEnd, t);
          mesh.position.x = ud.fx + Math.sin(t * 14 + ud.laneShift) * 0.65;
          mesh.rotation.y += 0.35;
          mesh.scale.setScalar(0.85 + Math.sin(t * Math.PI) * 0.45);
          mat.opacity = Math.sin(t * Math.PI) * 0.68;
        } else if (ud.role === 'streak') {
          const lt = (t + ud.phase) % 1;
          const zStart = -ud.dir * (FIELD_LENGTH * 0.46);
          const zEnd = ud.dir * (FIELD_LENGTH * 0.5);
          mesh.position.z = THREE.MathUtils.lerp(zStart, zEnd, lt);
          mat.opacity = Math.sin(t * Math.PI) * 0.78;
        }
      } else if (se.kind === 'fury') {
        if (ud.role === 'barnHeal') {
          mesh.scale.set(2.4 + t * 0.8, 0.8 + t * 0.6, 1.2 + t * 0.4);
          mat.opacity = Math.sin(t * Math.PI) * 0.72;
        } else if (ud.role === 'furyPillar') {
          const w = Math.max(0.15, (1 - t) * 0.85);
          mesh.scale.set(w, 0.6 + t * 0.8, w);
          mat.opacity = Math.sin(t * Math.PI) * 0.78;
        } else if (ud.role === 'furyHalo') {
          mesh.position.y = 0.2 + t * 2.4;
          mesh.scale.setScalar(0.7 + t * 0.75);
          mat.opacity = fade * 0.9;
        }
      }
    }
  }

  private disposeMeshGroup(group: THREE.Group) {
    this.scene.remove(group);
    for (const child of group.children) {
      const mat = (child as THREE.Mesh).material;
      if (Array.isArray(mat)) {
        for (const m of mat) m.dispose();
      } else if (mat) {
        mat.dispose();
      }
    }
  }

  dispose() {
    for (const [, group] of this.pickupGroups) {
      this.disposeMeshGroup(group);
    }
    this.pickupGroups.clear();
    for (const [, mesh] of this.particleMeshes) {
      this.scene.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    for (const [, mesh] of this.shockwaveMeshes) {
      this.scene.remove(mesh);
      (mesh.material as THREE.Material).dispose();
    }
    for (const [, group] of this.spellEffectGroups) {
      this.disposeMeshGroup(group);
    }
    this.spellEffectGroups.clear();
    for (const rp of this.tapRipples) {
      this.scene.remove(rp.mesh);
      (rp.mesh.material as THREE.Material).dispose();
    }
    this.tapRipples = [];
    this.sheepBirthTime.clear();
    this.sheepFactory.dispose();
    for (const g of this.sharedGeos) g.dispose();
    for (const m of this.sharedMats) m.dispose();
    for (const t of this.sharedTexs) t.dispose();
    this.envRT.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    this.renderer.dispose();
  }
}
