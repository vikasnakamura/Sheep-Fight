import * as THREE from 'three';
import { FLOCK_SKINS, type FlockSkinId } from './progression';
import type { SheepKind, Team } from './types';

export interface SheepMeshRig {
  root: THREE.Group;
  actorGroup: THREE.Group;
  bodyGroup: THREE.Group;
  headGroup: THREE.Group;
  legs: [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D];
  contactShadow: THREE.Mesh;
  teamRing: THREE.Mesh;
  iceCube: THREE.Mesh;
  furyRing: THREE.Mesh;
  berryRing: THREE.Mesh;
  weightSprite: THREE.Sprite;
  lastFuryState: boolean;
  lastFrozenState: boolean;
  lastDisplayedWeight: number;
  baseWeight: number;
  fuseSpark: THREE.Mesh | null;
}

export class SheepAssetFactory {
  private geometries: THREE.BufferGeometry[] = [];
  private materials: THREE.Material[] = [];
  private textures: THREE.Texture[] = [];

  // Shared geometries
  private sphereGeo: THREE.SphereGeometry;
  private legGeo: THREE.CylinderGeometry;
  private hoofGeo: THREE.CylinderGeometry;
  private scarfGeo: THREE.TorusGeometry;
  private earGeo: THREE.SphereGeometry;
  private hornGeo: THREE.TorusGeometry;
  private crownBaseGeo: THREE.CylinderGeometry;
  private crownSpikeGeo: THREE.ConeGeometry;
  private helmGeo: THREE.SphereGeometry;
  private helmCrestGeo: THREE.BoxGeometry;
  private shieldGeo: THREE.CylinderGeometry;
  private bombCapGeo: THREE.CylinderGeometry;
  private iceGeo: THREE.BoxGeometry;
  private furyRingGeo: THREE.TorusGeometry;
  private shadowGeo: THREE.CircleGeometry;

  // Shared materials
  private whiteWoolMat: THREE.MeshStandardMaterial;
  private darkWoolMat: THREE.MeshStandardMaterial;
  private goldWoolMat: THREE.MeshStandardMaterial;
  private medicWoolMat: THREE.MeshStandardMaterial;
  private medicCrossMat: THREE.MeshStandardMaterial;
  private glacierWoolMat: THREE.MeshStandardMaterial;
  private glacierHornMat: THREE.MeshStandardMaterial;
  private medicCrossBarGeo: THREE.BoxGeometry;
  private whiteFaceMat: THREE.MeshStandardMaterial;
  private darkFaceMat: THREE.MeshStandardMaterial;
  private pinkEarMat: THREE.MeshStandardMaterial;
  private hoofMat: THREE.MeshStandardMaterial;
  private eyeWhiteMat: THREE.MeshStandardMaterial;
  private eyePupilMat: THREE.MeshStandardMaterial;
  private blueScarfMat: THREE.MeshStandardMaterial;
  private redScarfMat: THREE.MeshStandardMaterial;
  private hornMat: THREE.MeshStandardMaterial;
  private giantHornMat: THREE.MeshStandardMaterial;
  private crownMat: THREE.MeshStandardMaterial;
  private steelMat: THREE.MeshStandardMaterial;
  private bombBodyMat: THREE.MeshStandardMaterial;
  private fuseSparkMat: THREE.MeshBasicMaterial;
  private iceMat: THREE.MeshStandardMaterial;
  private furyMat: THREE.MeshStandardMaterial;
  private berryMat: THREE.MeshStandardMaterial;
  private teamBlueRingMat: THREE.MeshBasicMaterial;
  private teamRedRingMat: THREE.MeshBasicMaterial;
  private teamRingGeo: THREE.RingGeometry;
  private shadowMat: THREE.MeshBasicMaterial;
  private weightMatCache = new Map<string, THREE.SpriteMaterial>();
  private playerSkin: FlockSkinId;

  constructor(playerSkin: FlockSkinId = 'classic') {
    this.playerSkin = playerSkin;
    this.sphereGeo = this.trackGeo(new THREE.SphereGeometry(1, 14, 12));
    this.legGeo = this.trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.42, 8));
    this.hoofGeo = this.trackGeo(new THREE.CylinderGeometry(0.095, 0.115, 0.14, 8));
    this.scarfGeo = this.trackGeo(new THREE.TorusGeometry(0.36, 0.11, 8, 18));
    this.earGeo = this.trackGeo(new THREE.SphereGeometry(0.18, 10, 8));
    this.hornGeo = this.trackGeo(new THREE.TorusGeometry(0.24, 0.075, 8, 16, Math.PI * 1.45));
    this.crownBaseGeo = this.trackGeo(new THREE.CylinderGeometry(0.24, 0.2, 0.14, 12));
    this.crownSpikeGeo = this.trackGeo(new THREE.ConeGeometry(0.065, 0.18, 6));
    this.helmGeo = this.trackGeo(new THREE.SphereGeometry(0.41, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56));
    this.helmCrestGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.24, 0.42));
    this.shieldGeo = this.trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14));
    this.bombCapGeo = this.trackGeo(new THREE.CylinderGeometry(0.1, 0.12, 0.12, 10));
    this.iceGeo = this.trackGeo(new THREE.BoxGeometry(1.5, 1.45, 1.8));
    this.furyRingGeo = this.trackGeo(new THREE.TorusGeometry(0.82, 0.06, 8, 24));
    this.teamRingGeo = this.trackGeo(new THREE.RingGeometry(0.68, 0.86, 24));
    this.shadowGeo = this.trackGeo(new THREE.CircleGeometry(0.75, 20));
    this.medicCrossBarGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.08));

    const skinCfg = FLOCK_SKINS[this.playerSkin] ?? FLOCK_SKINS.classic;
    this.whiteWoolMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: skinCfg.woolHex,
        roughness: skinCfg.woolRoughness,
        metalness: skinCfg.woolMetalness,
      }),
    );
    this.darkWoolMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x6b4b43,
        emissive: 0x26120f,
        emissiveIntensity: 0.25,
        roughness: 0.85,
        metalness: 0.0,
      }),
    );
    this.goldWoolMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.35 }),
    );
    this.medicWoolMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xa7f3d0,
        emissive: 0x059669,
        emissiveIntensity: 0.14,
        roughness: 0.78,
        metalness: 0.02,
      }),
    );
    this.medicCrossMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x059669,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.1,
      }),
    );
    this.glacierWoolMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xbae6fd,
        emissive: 0x0284c7,
        emissiveIntensity: 0.22,
        roughness: 0.42,
        metalness: 0.18,
      }),
    );
    this.glacierHornMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0369a1,
        emissiveIntensity: 0.35,
        roughness: 0.2,
        metalness: 0.35,
      }),
    );
    this.whiteFaceMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: skinCfg.faceHex, roughness: 0.62, metalness: 0.0 }),
    );
    this.darkFaceMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc29e8a, roughness: 0.62, metalness: 0.0 }),
    );
    this.pinkEarMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfda4af, roughness: 0.55, metalness: 0.0 }),
    );
    this.hoofMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.28, metalness: 0.1 }),
    );
    this.eyeWhiteMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.0 }),
    );
    this.eyePupilMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.1, metalness: 0.05 }),
    );
    this.blueScarfMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: skinCfg.scarfHex,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.22,
        roughness: 0.48,
        metalness: 0.05,
      }),
    );
    this.redScarfMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xb91c1c,
        emissiveIntensity: 0.35,
        roughness: 0.48,
        metalness: 0.0,
      }),
    );
    this.hornMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.35, metalness: 0.18 }),
    );
    this.giantHornMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.28, metalness: 0.28 }),
    );
    this.crownMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.2, metalness: 0.85 }),
    );
    this.steelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.22, metalness: 0.86 }),
    );
    this.bombBodyMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.6 }),
    );
    this.fuseSparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf97316 }),
    );
    this.iceMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.35,
        roughness: 0.12,
        metalness: 0.1,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      }),
    );
    this.furyMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.95,
        roughness: 0.25,
        metalness: 0.2,
      }),
    );
    this.berryMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.85,
        roughness: 0.25,
        metalness: 0.2,
      }),
    );

    this.teamBlueRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    this.teamRedRingMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );

    const shadowTex = this.createRadialShadowTexture();
    this.shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    );
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private createRadialShadowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.85)');
    grad.addColorStop(0.65, 'rgba(0, 0, 0, 0.35)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);
    return tex;
  }

  getWeightSpriteMaterial(
    weight: number,
    team: Team,
    fury: boolean,
    frozen = false,
  ): THREE.SpriteMaterial {
    const key = `${weight}-${team}-${fury ? 1 : 0}-${frozen ? 1 : 0}`;
    const existing = this.weightMatCache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 144;
    canvas.height = 68;
    const ctx = canvas.getContext('2d')!;

    // High-contrast rounded strength pill badge
    const x = 8;
    const y = 10;
    const w = 128;
    const h = 48;
    const r = 24;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    // Outer dark halo for readability over bright or dark turf
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.stroke();

    ctx.fillStyle = frozen
      ? '#0891b2'
      : fury
        ? '#d97706'
        : team === 'P1'
          ? '#1d4ed8'
          : '#dc2626';
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = frozen ? '#a5f3fc' : fury ? '#fef08a' : '#ffffff';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 28px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const prefix = frozen ? 'ICE ' : fury ? '⚡' : 'WT ';
    ctx.fillText(`${prefix}${weight}`, 72, 35);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textures.push(tex);

    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    this.materials.push(mat);
    this.weightMatCache.set(key, mat);
    return mat;
  }

  createSheepRig(
    kind: SheepKind,
    team: Team,
    weight: number,
    visualScale: number,
    castShadow: boolean,
    flipPerspective = false,
  ): SheepMeshRig {
    const root = new THREE.Group();
    const scale = 1.62 * visualScale;

    // Grounded soft contact shadow
    const contactShadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.y = 0.015;
    contactShadow.scale.setScalar(scale * 1.05);
    root.add(contactShadow);

    // High-contrast Team Ground Outline Ring so every animal pops off the grass
    const teamRing = new THREE.Mesh(
      this.teamRingGeo,
      team === 'P1' ? this.teamBlueRingMat : this.teamRedRingMat,
    );
    teamRing.rotation.x = -Math.PI / 2;
    teamRing.position.y = 0.028;
    teamRing.scale.setScalar(scale * 0.95);
    root.add(teamRing);

    const actorGroup = new THREE.Group();
    actorGroup.scale.setScalar(scale);
    // Face -Z (upfield) for bottom team, +Z (downfield) for top team
    const faceUpfield = flipPerspective ? team === 'P2' : team === 'P1';
    actorGroup.rotation.y = faceUpfield ? Math.PI : 0;
    root.add(actorGroup);

    const isKing = kind === 'king';
    const isBomber = kind === 'bomber';
    const isKnight = kind === 'knight';
    const isMedic = kind === 'medic';
    const isGlacier = kind === 'glacier';
    const woolMat = isKing
      ? this.goldWoolMat
      : isMedic
        ? this.medicWoolMat
        : isGlacier
          ? this.glacierWoolMat
          : team === 'P1'
            ? this.whiteWoolMat
            : this.darkWoolMat;
    const faceMat = team === 'P1' ? this.whiteFaceMat : this.darkFaceMat;
    const scarfMat = team === 'P1' ? this.blueScarfMat : this.redScarfMat;

    // 4 Articulated Legs pivoted at hip height
    const legOffsets: [number, number, number][] = [
      [-0.28, 0.44, 0.34],
      [0.28, 0.44, 0.34],
      [-0.28, 0.44, -0.34],
      [0.28, 0.44, -0.34],
    ];
    const legs: THREE.Object3D[] = [];
    for (const [lx, ly, lz] of legOffsets) {
      const legPivot = new THREE.Group();
      legPivot.position.set(lx, ly, lz);

      const legMesh = new THREE.Mesh(this.legGeo, faceMat);
      legMesh.position.y = -0.18;
      legMesh.castShadow = castShadow;
      legPivot.add(legMesh);

      const hoofMesh = new THREE.Mesh(this.hoofGeo, this.hoofMat);
      hoofMesh.position.y = -0.37;
      hoofMesh.castShadow = castShadow;
      legPivot.add(hoofMesh);

      actorGroup.add(legPivot);
      legs.push(legPivot);
    }

    // Sculpted Fluffy Wool Body Cluster
    const bodyGroup = new THREE.Group();
    bodyGroup.position.set(0, 0.72, 0);
    actorGroup.add(bodyGroup);

    const woolPuffs: [number, number, number, number][] = [
      [0, 0.02, 0, 0.56],
      [0, 0.08, 0.24, 0.44],
      [0, 0.06, -0.28, 0.45],
      [-0.3, 0.02, 0.06, 0.38],
      [0.3, 0.02, 0.06, 0.38],
      [-0.26, 0.02, -0.22, 0.36],
      [0.26, 0.02, -0.22, 0.36],
      [0, 0.28, 0.02, 0.4],
      [-0.18, 0.24, -0.12, 0.32],
      [0.18, 0.24, -0.12, 0.32],
    ];
    for (const [px, py, pz, pr] of woolPuffs) {
      const puff = new THREE.Mesh(this.sphereGeo, woolMat);
      puff.position.set(px, py, pz);
      puff.scale.setScalar(pr);
      puff.castShadow = castShadow;
      puff.receiveShadow = true;
      bodyGroup.add(puff);
    }

    // Cute Bouncing Tail Puff at back
    const tail = new THREE.Mesh(this.sphereGeo, woolMat);
    tail.position.set(0, 0.08, -0.68);
    tail.scale.setScalar(0.2);
    tail.castShadow = castShadow;
    bodyGroup.add(tail);

    // Team Scarf Collar
    const scarf = new THREE.Mesh(this.scarfGeo, scarfMat);
    scarf.position.set(0, 0.14, 0.46);
    scarf.rotation.x = Math.PI * 0.42;
    scarf.castShadow = castShadow;
    bodyGroup.add(scarf);

    // Wool Bomber: Iron bomb strapped on back with glowing spark
    let fuseSpark: THREE.Mesh | null = null;
    if (isBomber) {
      const bomb = new THREE.Mesh(this.sphereGeo, this.bombBodyMat);
      bomb.position.set(0, 0.62, -0.05);
      bomb.scale.setScalar(0.32);
      bomb.castShadow = castShadow;
      bodyGroup.add(bomb);

      const cap = new THREE.Mesh(this.bombCapGeo, this.steelMat);
      cap.position.set(0, 0.92, -0.05);
      bodyGroup.add(cap);

      fuseSpark = new THREE.Mesh(this.sphereGeo, this.fuseSparkMat);
      fuseSpark.position.set(0, 1.07, -0.05);
      fuseSpark.scale.setScalar(0.11);
      bodyGroup.add(fuseSpark);
    }

    // Shield Knight: Side Buckler Shield mounted on flank
    if (isKnight) {
      const shield = new THREE.Mesh(this.shieldGeo, this.steelMat);
      shield.rotation.z = Math.PI / 2;
      shield.position.set(0.56, 0.05, 0.12);
      shield.castShadow = castShadow;
      bodyGroup.add(shield);

      const boss = new THREE.Mesh(this.sphereGeo, scarfMat);
      boss.position.set(0.6, 0.05, 0.12);
      boss.scale.setScalar(0.13);
      bodyGroup.add(boss);
    }

    // Head & Expressive Face Group
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.94, 0.58);
    actorGroup.add(headGroup);

    const skull = new THREE.Mesh(this.sphereGeo, faceMat);
    skull.scale.set(0.35, 0.33, 0.38);
    skull.castShadow = castShadow;
    headGroup.add(skull);

    const snout = new THREE.Mesh(this.sphereGeo, faceMat);
    snout.position.set(0, -0.07, 0.25);
    snout.scale.set(0.24, 0.2, 0.24);
    snout.castShadow = castShadow;
    headGroup.add(snout);

    if (isKnight) {
      const helm = new THREE.Mesh(this.helmGeo, this.steelMat);
      helm.position.set(0, 0.06, 0.02);
      helm.castShadow = castShadow;
      headGroup.add(helm);

      const crest = new THREE.Mesh(this.helmCrestGeo, scarfMat);
      crest.position.set(0, 0.44, -0.02);
      crest.castShadow = castShadow;
      headGroup.add(crest);
    } else if (isMedic) {
      const medicCap = new THREE.Mesh(this.helmGeo, this.eyeWhiteMat);
      medicCap.position.set(0, 0.08, 0.02);
      medicCap.castShadow = castShadow;
      headGroup.add(medicCap);

      const crossH = new THREE.Mesh(this.medicCrossBarGeo, this.medicCrossMat);
      crossH.position.set(0, 0.36, 0.31);
      headGroup.add(crossH);

      const crossV = new THREE.Mesh(this.medicCrossBarGeo, this.medicCrossMat);
      crossV.position.set(0, 0.36, 0.31);
      crossV.rotation.z = Math.PI / 2;
      headGroup.add(crossV);
    } else {
      const tuftPositions: [number, number, number, number][] = [
        [0, 0.26, 0.02, 0.22],
        [-0.14, 0.22, 0.04, 0.16],
        [0.14, 0.22, 0.04, 0.16],
      ];
      for (const [tx, ty, tz, tr] of tuftPositions) {
        const tuft = new THREE.Mesh(this.sphereGeo, woolMat);
        tuft.position.set(tx, ty, tz);
        tuft.scale.setScalar(tr);
        tuft.castShadow = castShadow;
        headGroup.add(tuft);
      }
    }

    for (const side of [-1, 1]) {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.34, 0.06, 0.02);
      earPivot.rotation.z = -side * 0.35;
      earPivot.rotation.y = side * 0.25;

      const earOuter = new THREE.Mesh(this.earGeo, faceMat);
      earOuter.scale.set(1.25, 0.52, 0.72);
      earOuter.position.x = side * 0.12;
      earPivot.add(earOuter);

      const earInner = new THREE.Mesh(this.earGeo, this.pinkEarMat);
      earInner.scale.set(0.85, 0.32, 0.55);
      earInner.position.set(side * 0.12, -0.02, 0.05);
      earPivot.add(earInner);

      headGroup.add(earPivot);
    }

    for (const side of [-1, 1]) {
      const eyeWhite = new THREE.Mesh(this.sphereGeo, this.eyeWhiteMat);
      eyeWhite.position.set(side * 0.17, 0.06, 0.31);
      eyeWhite.scale.setScalar(0.095);
      headGroup.add(eyeWhite);

      const pupil = new THREE.Mesh(this.sphereGeo, this.eyePupilMat);
      pupil.position.set(side * 0.175, 0.06, 0.385);
      pupil.scale.setScalar(0.055);
      headGroup.add(pupil);

      const glint = new THREE.Mesh(this.sphereGeo, this.eyeWhiteMat);
      glint.position.set(side * 0.155, 0.085, 0.425);
      glint.scale.setScalar(0.022);
      headGroup.add(glint);
    }

    if (kind === 'ram' || kind === 'giant' || kind === 'king' || kind === 'glacier') {
      const hornMaterial =
        kind === 'glacier'
          ? this.glacierHornMat
          : kind === 'giant'
            ? this.giantHornMat
            : this.hornMat;
      const hornScale = kind === 'giant' ? 1.28 : kind === 'glacier' ? 1.08 : 0.96;
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(this.hornGeo, hornMaterial);
        horn.position.set(side * 0.26, 0.12, -0.02);
        horn.rotation.y = side * (Math.PI * 0.48);
        horn.rotation.x = Math.PI * 0.12;
        horn.scale.setScalar(hornScale);
        horn.castShadow = castShadow;
        headGroup.add(horn);
      }
    }

    if (isKing) {
      const crown = new THREE.Group();
      crown.position.set(0, 0.45, 0.02);
      const base = new THREE.Mesh(this.crownBaseGeo, this.crownMat);
      crown.add(base);
      for (let i = 0; i < 4; i++) {
        const angle = (i / 4) * Math.PI * 2;
        const spike = new THREE.Mesh(this.crownSpikeGeo, this.crownMat);
        spike.position.set(Math.cos(angle) * 0.18, 0.13, Math.sin(angle) * 0.18);
        crown.add(spike);
      }
      headGroup.add(crown);
    }

    const iceCube = new THREE.Mesh(this.iceGeo, this.iceMat);
    iceCube.position.set(0, 0.72, 0.1);
    iceCube.visible = false;
    actorGroup.add(iceCube);

    const furyRing = new THREE.Mesh(this.furyRingGeo, this.furyMat);
    furyRing.rotation.x = Math.PI / 2;
    furyRing.position.set(0, 0.14, 0);
    furyRing.visible = false;
    actorGroup.add(furyRing);

    const berryRing = new THREE.Mesh(this.furyRingGeo, this.berryMat);
    berryRing.rotation.x = Math.PI / 2;
    berryRing.position.set(0, 0.22, 0);
    berryRing.scale.setScalar(1.08);
    berryRing.visible = false;
    actorGroup.add(berryRing);

    const weightSprite = new THREE.Sprite(
      this.getWeightSpriteMaterial(weight, team, false, false),
    );
    weightSprite.scale.set(1.42, 0.68, 1);
    weightSprite.position.set(0, 1.56 * scale, 0);
    weightSprite.renderOrder = 10;
    root.add(weightSprite);

    return {
      root,
      actorGroup,
      bodyGroup,
      headGroup,
      legs: legs as [THREE.Object3D, THREE.Object3D, THREE.Object3D, THREE.Object3D],
      contactShadow,
      teamRing,
      iceCube,
      furyRing,
      berryRing,
      weightSprite,
      lastFuryState: false,
      lastFrozenState: false,
      lastDisplayedWeight: weight,
      baseWeight: weight,
      fuseSpark,
    };
  }

  dispose() {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
    for (const t of this.textures) t.dispose();
  }
}
