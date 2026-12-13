import * as THREE from 'three';
import { BezelFinishId, Dynamic2ColorwayId } from '../types/studio';

export type SmartphoneVariantId = Dynamic2ColorwayId | 'Black' | 'Silver';

export function bezelFinishToVariant(finish: BezelFinishId): SmartphoneVariantId {
  if (finish === 'black') return 'Black';
  if (finish === 'silver') return 'Silver';
  return 'Grey';
}

export interface SmartphoneModelHandle {
  readonly root: THREE.Group;
  readonly isProcedural: boolean;
  readonly modelLabel: string;
  readonly variantNodes: Partial<Record<SmartphoneVariantId, THREE.Object3D>>;
  readonly displayMaterials: readonly THREE.Material[];
  readonly bezelNodes: readonly THREE.Object3D[];
  readonly detectedVariants: readonly SmartphoneVariantId[];
  readonly detectedDisplayMaterialNames: readonly string[];
}

interface ColorwayPbrPalette {
  readonly variantName: SmartphoneVariantId;
  readonly displayMaterialName: string;
  readonly metalMaterialName: string;
  readonly metalColor: number;
  readonly chamferColor: number;
  readonly backGlassColor: number;
  readonly cameraPlateauColor: number;
  readonly antennaColor: number;
}

const COLORWAY_PALETTES: readonly ColorwayPbrPalette[] = [
  {
    variantName: 'Grey',
    displayMaterialName: 'Display',
    metalMaterialName: 'Matte Metallic Grey',
    metalColor: 0x7b7e86,
    chamferColor: 0x9b9ea8,
    backGlassColor: 0x4f525a,
    cameraPlateauColor: 0x676a72,
    antennaColor: 0x35373d,
  },
  {
    variantName: 'Orange',
    displayMaterialName: 'Display orange',
    metalMaterialName: 'Matte Metallic Orange',
    metalColor: 0xc96834,
    chamferColor: 0xe38854,
    backGlassColor: 0xb15527,
    cameraPlateauColor: 0xba5d2d,
    antennaColor: 0x7c3c1c,
  },
  {
    variantName: 'Blue',
    displayMaterialName: 'Display Blue',
    metalMaterialName: 'Matte Metallic Blue',
    metalColor: 0x2e4564,
    chamferColor: 0x4c688f,
    backGlassColor: 0x20324b,
    cameraPlateauColor: 0x263b57,
    antennaColor: 0x162235,
  },
  {
    variantName: 'Black',
    displayMaterialName: 'Display Black',
    metalMaterialName: 'Matte Metallic Black',
    metalColor: 0x222328,
    chamferColor: 0x3f414a,
    backGlassColor: 0x141519,
    cameraPlateauColor: 0x1c1d22,
    antennaColor: 0x0e0f12,
  },
  {
    variantName: 'Silver',
    displayMaterialName: 'Display Silver',
    metalMaterialName: 'Matte Metallic Silver',
    metalColor: 0xc9ccd4,
    chamferColor: 0xe8eaef,
    backGlassColor: 0xb8bbc3,
    cameraPlateauColor: 0xc3c6ce,
    antennaColor: 0x8c8f98,
  },
];

const DEFAULT_PROCEDURAL_VARIANTS: readonly SmartphoneVariantId[] = ['Grey', 'Orange', 'Blue'];

// Physical flagship smartphone proportions (normalized so total height ≈ 3.16 world units)
const PHONE_W = 1.54;
const PHONE_H = 3.16;
const PHONE_CORNER_R = 0.24;
const FRAME_DEPTH = 0.145;
const BEVEL_SIZE = 0.022;
const BEVEL_THICKNESS = 0.022;
const SCREEN_W = 1.44;
const SCREEN_H = 3.06;
// Exact concentric inset: (PHONE_W - SCREEN_W) / 2 = 0.05 -> 0.24 - 0.05 = 0.19
const SCREEN_CORNER_R = 0.19;

export const PHONE_SCREEN_DIMS = {
  width: SCREEN_W,
  height: SCREEN_H,
  cornerRadius: SCREEN_CORNER_R,
  frontSurfaceZ: FRAME_DEPTH / 2 + 0.0045,
} as const;

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.absarc(hw - r, -hh + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(hw, hh - r);
  shape.absarc(hw - r, hh - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-hw + r, hh);
  shape.absarc(-hw + r, hh - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-hw, -hh + r);
  shape.absarc(-hw + r, -hh + r, r, Math.PI, Math.PI * 1.5, false);
  shape.closePath();
  return shape;
}

function createNormalizedUvShapeGeometry(
  shape: THREE.Shape,
  width: number,
  height: number,
  curveSegments = 48
): THREE.ShapeGeometry {
  const geometry = new THREE.ShapeGeometry(shape, curveSegments);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const hw = width / 2;
  const hh = height / 2;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x + hw) / width, (y + hh) / height);
  }
  uv.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function createMicroBrushedRoughnessTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#c8c8c8';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 1) {
      const shade = 186 + Math.round(Math.sin(y * 0.9) * 10 + ((y * 37) % 19) - 9);
      ctx.fillStyle = `rgb(${shade}, ${shade}, ${shade})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.needsUpdate = true;
  return tex;
}

interface SharedSmartphoneGeometries {
  readonly body: THREE.BufferGeometry;
  readonly border: THREE.BufferGeometry;
  readonly screen: THREE.BufferGeometry;
  readonly island: THREE.BufferGeometry;
  readonly frontCamRing: THREE.BufferGeometry;
  readonly frontCamGlass: THREE.BufferGeometry;
  readonly rearGlass: THREE.BufferGeometry;
  readonly magsafeRing: THREE.BufferGeometry;
  readonly plateau: THREE.BufferGeometry;
  readonly lensOuterRing: THREE.BufferGeometry;
  readonly lensRimTorus: THREE.BufferGeometry;
  readonly lensBaffle: THREE.BufferGeometry;
  readonly lensPupil: THREE.BufferGeometry;
  readonly lensGlass: THREE.BufferGeometry;
  readonly flash: THREE.BufferGeometry;
  readonly mic: THREE.BufferGeometry;
  readonly lidar: THREE.BufferGeometry;
  readonly btnAction: THREE.BufferGeometry;
  readonly btnVolume: THREE.BufferGeometry;
  readonly btnPower: THREE.BufferGeometry;
  readonly btnCameraControl: THREE.BufferGeometry;
  readonly antenna: THREE.BufferGeometry;
  readonly usbPort: THREE.BufferGeometry;
  readonly usbTongue: THREE.BufferGeometry;
  readonly speakerHole: THREE.BufferGeometry;
}

function createSharedSmartphoneGeometries(): SharedSmartphoneGeometries {
  const bodyShape = createRoundedRectShape(
    PHONE_W - BEVEL_SIZE * 2,
    PHONE_H - BEVEL_SIZE * 2,
    PHONE_CORNER_R - BEVEL_SIZE
  );
  const body = new THREE.ExtrudeGeometry(bodyShape, {
    depth: FRAME_DEPTH - BEVEL_THICKNESS * 2,
    bevelEnabled: true,
    bevelSegments: 12,
    steps: 1,
    bevelSize: BEVEL_SIZE,
    bevelThickness: BEVEL_THICKNESS,
    curveSegments: 48,
  });
  body.translate(0, 0, -(FRAME_DEPTH - BEVEL_THICKNESS * 2) / 2);
  body.computeVertexNormals();

  // Exact concentric inset: 0.036 / 2 = 0.018 per side
  const borderOuterShape = createRoundedRectShape(
    PHONE_W - 0.036,
    PHONE_H - 0.036,
    PHONE_CORNER_R - 0.018
  );
  const border = new THREE.ShapeGeometry(borderOuterShape, 48);

  const screenShape = createRoundedRectShape(SCREEN_W, SCREEN_H, SCREEN_CORNER_R);
  const screen = createNormalizedUvShapeGeometry(screenShape, SCREEN_W, SCREEN_H, 48);

  const islandShape = createRoundedRectShape(0.36, 0.105, 0.0525);
  const island = new THREE.ShapeGeometry(islandShape, 36);

  const frontCamRing = new THREE.RingGeometry(0.017, 0.024, 40);
  const frontCamGlass = new THREE.CircleGeometry(0.017, 40);

  // Exact concentric inset: 0.068 / 2 = 0.034 per side
  const rearGlassShape = createRoundedRectShape(
    PHONE_W - 0.068,
    PHONE_H - 0.068,
    PHONE_CORNER_R - 0.034
  );
  const rearGlass = new THREE.ShapeGeometry(rearGlassShape, 44);
  rearGlass.rotateY(Math.PI);

  const magsafeRing = new THREE.RingGeometry(0.245, 0.275, 64);
  magsafeRing.rotateY(Math.PI);

  const plateauShape = createRoundedRectShape(1.32 - 0.02, 0.66 - 0.02, 0.16);
  const plateau = new THREE.ExtrudeGeometry(plateauShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 8,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    curveSegments: 36,
  });
  plateau.translate(0, 0, -0.048);
  plateau.computeVertexNormals();

  const lensOuterRing = new THREE.CylinderGeometry(0.165, 0.172, 0.068, 56);
  lensOuterRing.rotateX(Math.PI / 2);

  const lensRimTorus = new THREE.TorusGeometry(0.158, 0.011, 20, 56);

  const lensBaffle = new THREE.CylinderGeometry(0.138, 0.138, 0.04, 48);
  lensBaffle.rotateX(Math.PI / 2);

  const lensPupil = new THREE.CylinderGeometry(0.056, 0.056, 0.02, 36);
  lensPupil.rotateX(Math.PI / 2);

  const lensGlass = new THREE.CircleGeometry(0.142, 48);
  lensGlass.rotateY(Math.PI);

  const flash = new THREE.CylinderGeometry(0.052, 0.052, 0.018, 32);
  flash.rotateX(Math.PI / 2);

  const mic = new THREE.CylinderGeometry(0.018, 0.018, 0.016, 24);
  mic.rotateX(Math.PI / 2);

  const lidar = new THREE.CylinderGeometry(0.056, 0.056, 0.018, 32);
  lidar.rotateX(Math.PI / 2);

  const btnAction = new THREE.CapsuleGeometry(0.022, 0.13 - 0.044, 10, 20);
  const btnVolume = new THREE.CapsuleGeometry(0.022, 0.24 - 0.044, 10, 20);
  const btnPower = new THREE.CapsuleGeometry(0.022, 0.34 - 0.044, 10, 20);
  const btnCameraControl = new THREE.CapsuleGeometry(0.022, 0.22 - 0.044, 10, 20);

  const antenna = new THREE.BoxGeometry(0.01, 0.022, FRAME_DEPTH - 0.026);

  const usbShape = createRoundedRectShape(0.2, 0.056, 0.028);
  const usbPort = new THREE.ShapeGeometry(usbShape, 24);
  usbPort.rotateX(Math.PI / 2);

  const usbTongue = new THREE.BoxGeometry(0.13, 0.006, 0.014);
  const speakerHole = new THREE.CylinderGeometry(0.014, 0.014, 0.008, 18);

  return {
    body,
    border,
    screen,
    island,
    frontCamRing,
    frontCamGlass,
    rearGlass,
    magsafeRing,
    plateau,
    lensOuterRing,
    lensRimTorus,
    lensBaffle,
    lensPupil,
    lensGlass,
    flash,
    mic,
    lidar,
    btnAction,
    btnVolume,
    btnPower,
    btnCameraControl,
    antenna,
    usbPort,
    usbTongue,
    speakerHole,
  };
}

function createCameraLensAssembly(
  x: number,
  y: number,
  zBase: number,
  geos: SharedSmartphoneGeometries,
  ringMaterial: THREE.Material,
  baffleMaterial: THREE.Material,
  sapphireMaterial: THREE.Material,
  coreMaterial: THREE.Material
): THREE.Group {
  const lensGroup = new THREE.Group();
  lensGroup.name = 'Camera_Lens_Cylinder';
  lensGroup.position.set(x, y, zBase);

  const outerRing = new THREE.Mesh(geos.lensOuterRing, ringMaterial);
  outerRing.position.z = -0.034;
  outerRing.castShadow = true;
  lensGroup.add(outerRing);

  const rimTorus = new THREE.Mesh(geos.lensRimTorus, ringMaterial);
  rimTorus.position.z = -0.064;
  lensGroup.add(rimTorus);

  const baffle = new THREE.Mesh(geos.lensBaffle, baffleMaterial);
  baffle.position.z = -0.052;
  lensGroup.add(baffle);

  const pupil = new THREE.Mesh(geos.lensPupil, coreMaterial);
  pupil.position.z = -0.063;
  lensGroup.add(pupil);

  const glass = new THREE.Mesh(geos.lensGlass, sapphireMaterial);
  glass.position.z = -0.072;
  lensGroup.add(glass);

  return lensGroup;
}

function buildVariantGroup(
  palette: ColorwayPbrPalette,
  geos: SharedSmartphoneGeometries,
  brushedTex: THREE.CanvasTexture,
  sharedDisplayBordersMat: THREE.MeshPhysicalMaterial,
  sharedDynamicIslandMat: THREE.MeshPhysicalMaterial,
  sharedCameraBaffleMat: THREE.MeshStandardMaterial,
  sharedSapphireLensMat: THREE.MeshPhysicalMaterial,
  sharedLensCoreMat: THREE.MeshPhysicalMaterial,
  sharedFlashMat: THREE.MeshPhysicalMaterial,
  sharedLidarMat: THREE.MeshPhysicalMaterial,
  displayMaterialsOut: THREE.Material[],
  bezelNodesOut: THREE.Object3D[]
): THREE.Group {
  const variantGroup = new THREE.Group();
  variantGroup.name = palette.variantName;

  const hardwareGroup = new THREE.Group();
  hardwareGroup.name = `${palette.variantName}_Chassis`;
  bezelNodesOut.push(hardwareGroup);
  variantGroup.add(hardwareGroup);

  // Matte Metallic chassis material (mirrors glTF KHR_materials_clearcoat / specular / ior)
  const matteMetallicMat = new THREE.MeshPhysicalMaterial({
    name: palette.metalMaterialName,
    color: palette.metalColor,
    metalness: 0.9,
    roughness: 0.25,
    roughnessMap: brushedTex,
    clearcoat: 0.34,
    clearcoatRoughness: 0.28,
    ior: 1.5,
    specularIntensity: 1.0,
    envMapIntensity: 1.15,
  });

  const chamferTrimMat = new THREE.MeshPhysicalMaterial({
    name: `${palette.metalMaterialName} Trim`,
    color: palette.chamferColor,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.52,
    clearcoatRoughness: 0.16,
    ior: 1.52,
    specularIntensity: 1.0,
    envMapIntensity: 1.25,
  });

  const backGlassMat = new THREE.MeshPhysicalMaterial({
    name: `Rear Frosted Glass ${palette.variantName}`,
    color: palette.backGlassColor,
    metalness: 0.14,
    roughness: 0.42,
    clearcoat: 0.55,
    clearcoatRoughness: 0.18,
    ior: 1.52,
    specularIntensity: 0.85,
    envMapIntensity: 0.9,
  });

  const cameraPlateauMat = new THREE.MeshPhysicalMaterial({
    name: `Camera Plateau ${palette.variantName}`,
    color: palette.cameraPlateauColor,
    metalness: 0.84,
    roughness: 0.28,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
    ior: 1.5,
    specularIntensity: 0.95,
    envMapIntensity: 1.1,
  });

  const antennaMat = new THREE.MeshStandardMaterial({
    name: `Antenna Inlay ${palette.variantName}`,
    color: palette.antennaColor,
    metalness: 0.18,
    roughness: 0.55,
  });

  // 1. Primary Unibody Chamfered Titanium Chassis
  const bodyMesh = new THREE.Mesh(geos.body, matteMetallicMat);
  bodyMesh.name = 'Unibody_Chassis';
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  hardwareGroup.add(bodyMesh);

  const frontZ = FRAME_DEPTH / 2;
  const rearZ = -FRAME_DEPTH / 2;

  // 2. Front Obsidian Glass Bezel Surround ("Display Borders")
  const borderMesh = new THREE.Mesh(geos.border, sharedDisplayBordersMat);
  borderMesh.name = 'Display_Borders_Mesh';
  borderMesh.position.z = frontZ + 0.0025;
  hardwareGroup.add(borderMesh);

  // 3. Active OLED Display Mesh ("Display" / "Display orange" / "Display Blue")
  const displayMat = new THREE.MeshPhysicalMaterial({
    name: palette.displayMaterialName,
    color: 0x16181e,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.94,
    metalness: 0.0,
    roughness: 0.09,
    clearcoat: 0.78,
    clearcoatRoughness: 0.05,
    ior: 1.5,
    specularIntensity: 0.36,
    envMapIntensity: 0.22,
  });
  displayMaterialsOut.push(displayMat);

  const displayMesh = new THREE.Mesh(geos.screen, displayMat);
  displayMesh.name = `${palette.displayMaterialName}_Mesh`;
  displayMesh.position.z = frontZ + 0.0045;
  variantGroup.add(displayMesh);

  // 4. Dynamic Island ("Dynamic Iceland") Pill + Front Camera Optic
  const islandMesh = new THREE.Mesh(geos.island, sharedDynamicIslandMat);
  islandMesh.name = 'Dynamic_Iceland_Mesh';
  islandMesh.position.set(0, SCREEN_H / 2 - 0.135, frontZ + 0.0075);
  hardwareGroup.add(islandMesh);

  const frontCamRing = new THREE.Mesh(geos.frontCamRing, sharedCameraBaffleMat);
  frontCamRing.position.set(0.115, SCREEN_H / 2 - 0.135, frontZ + 0.0085);
  hardwareGroup.add(frontCamRing);

  const frontCamGlass = new THREE.Mesh(geos.frontCamGlass, sharedSapphireLensMat);
  frontCamGlass.position.set(0.115, SCREEN_H / 2 - 0.135, frontZ + 0.009);
  hardwareGroup.add(frontCamGlass);

  // 5. Rear Frosted Ceramic Glass Backplate + Subtle MagSafe Alignment Ring
  const rearGlassMesh = new THREE.Mesh(geos.rearGlass, backGlassMat);
  rearGlassMesh.name = 'Rear_Backplate_Glass';
  rearGlassMesh.position.z = rearZ - 0.002;
  hardwareGroup.add(rearGlassMesh);

  const magsafeMat = new THREE.MeshPhysicalMaterial({
    color: palette.chamferColor,
    metalness: 0.6,
    roughness: 0.35,
    transparent: true,
    opacity: 0.24,
  });
  const magsafeRing = new THREE.Mesh(geos.magsafeRing, magsafeMat);
  magsafeRing.position.set(0, -0.14, rearZ - 0.0035);
  hardwareGroup.add(magsafeRing);

  // 6. Full-Width Sculpted Pro Camera Plateau (rear upper section)
  const plateauMesh = new THREE.Mesh(geos.plateau, cameraPlateauMat);
  plateauMesh.name = 'Camera_Plateau';
  plateauMesh.position.set(0, PHONE_H / 2 - 0.45, rearZ);
  plateauMesh.castShadow = true;
  hardwareGroup.add(plateauMesh);

  const plateauTopZ = rearZ - 0.048;

  // Triangular Pro Triple Camera Cylinders (on viewer-left when looking at rear = +X in front coordinates)
  const cameraCoords: Array<[number, number]> = [
    [0.42, PHONE_H / 2 - 0.29],
    [0.42, PHONE_H / 2 - 0.61],
    [0.12, PHONE_H / 2 - 0.45],
  ];
  cameraCoords.forEach(([cx, cy]) => {
    hardwareGroup.add(
      createCameraLensAssembly(
        cx,
        cy,
        plateauTopZ,
        geos,
        chamferTrimMat,
        sharedCameraBaffleMat,
        sharedSapphireLensMat,
        sharedLensCoreMat
      )
    );
  });

  // Flash, Studio Mic & LiDAR Cylinders on opposite end of plateau (-X in front coords)
  const flashMesh = new THREE.Mesh(geos.flash, sharedFlashMat);
  flashMesh.name = 'Camera_Flash_Cylinder';
  flashMesh.position.set(-0.46, PHONE_H / 2 - 0.29, plateauTopZ - 0.008);
  hardwareGroup.add(flashMesh);

  const micMesh = new THREE.Mesh(geos.mic, sharedCameraBaffleMat);
  micMesh.name = 'Rear_Mic_Cylinder';
  micMesh.position.set(-0.46, PHONE_H / 2 - 0.45, plateauTopZ - 0.008);
  hardwareGroup.add(micMesh);

  const lidarMesh = new THREE.Mesh(geos.lidar, sharedLidarMat);
  lidarMesh.name = 'LiDAR_Sensor_Cylinder';
  lidarMesh.position.set(-0.46, PHONE_H / 2 - 0.61, plateauTopZ - 0.008);
  hardwareGroup.add(lidarMesh);

  // 7. Side Hardware Buttons (Left: Action + Vol Up/Down; Right: Power + Camera Control)
  const addSideButton = (
    name: string,
    geo: THREE.BufferGeometry,
    sideX: number,
    centerY: number,
    protrusion: number,
    mat: THREE.Material
  ) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = name;
    mesh.scale.set(protrusion / 0.022, 1, 0.85);
    mesh.position.set(sideX, centerY, 0);
    hardwareGroup.add(mesh);
  };

  addSideButton('Action_Button', geos.btnAction, -PHONE_W / 2 - 0.01, 0.88, 0.018, chamferTrimMat);
  addSideButton('Volume_Up_Button', geos.btnVolume, -PHONE_W / 2 - 0.01, 0.56, 0.018, chamferTrimMat);
  addSideButton('Volume_Down_Button', geos.btnVolume, -PHONE_W / 2 - 0.01, 0.24, 0.018, chamferTrimMat);
  addSideButton('Power_Button', geos.btnPower, PHONE_W / 2 + 0.01, 0.48, 0.018, chamferTrimMat);
  addSideButton(
    'Camera_Control_Button',
    geos.btnCameraControl,
    PHONE_W / 2 + 0.004,
    -0.66,
    0.012,
    sharedCameraBaffleMat
  );

  // PVD Antenna Break Inlays on left & right rails
  const antennaYPositions = [1.22, -1.22];
  antennaYPositions.forEach((ay, idx) => {
    const leftAnt = new THREE.Mesh(geos.antenna, antennaMat);
    leftAnt.name = `Antenna_Left_${idx}`;
    leftAnt.position.set(-PHONE_W / 2 + 0.002, ay, 0);
    hardwareGroup.add(leftAnt);

    const rightAnt = new THREE.Mesh(geos.antenna, antennaMat);
    rightAnt.name = `Antenna_Right_${idx}`;
    rightAnt.position.set(PHONE_W / 2 - 0.002, ay, 0);
    hardwareGroup.add(rightAnt);
  });

  // 8. Bottom USB-C Port Cavity, Contact Tongue & Acoustic Speaker Holes
  const usbMesh = new THREE.Mesh(geos.usbPort, sharedCameraBaffleMat);
  usbMesh.name = 'USBC_Port';
  usbMesh.position.set(0, -PHONE_H / 2 - 0.001, 0);
  hardwareGroup.add(usbMesh);

  const usbTongue = new THREE.Mesh(geos.usbTongue, chamferTrimMat);
  usbTongue.position.set(0, -PHONE_H / 2 + 0.004, 0);
  hardwareGroup.add(usbTongue);

  const speakerHoleOffsets = [-0.44, -0.38, -0.32, 0.28, 0.34, 0.4, 0.46, 0.52];
  speakerHoleOffsets.forEach((sx, idx) => {
    const hole = new THREE.Mesh(geos.speakerHole, sharedCameraBaffleMat);
    hole.name = `Speaker_Hole_${idx}`;
    hole.position.set(sx, -PHONE_H / 2 + 0.001, 0);
    hardwareGroup.add(hole);
  });

  return variantGroup;
}

/**
 * Builds the zero-404 photorealistic procedural Three.js flagship smartphone
 * using the exact glTF scene graph (`Grey`, `Orange`, `Blue` node variants)
 * and material naming (`Display`, `Display orange`, `Display Blue`,
 * `Display Borders`, `Dynamic Iceland`, `Matte Metallic ...`).
 */
export function buildProceduralSmartphoneScene(
  variantIds: readonly SmartphoneVariantId[] = DEFAULT_PROCEDURAL_VARIANTS
): SmartphoneModelHandle {
  const root = new THREE.Group();
  root.name = 'Smartphone_Dynamic2_Root';

  const brushedTex = createMicroBrushedRoughnessTexture();

  const sharedDisplayBordersMat = new THREE.MeshPhysicalMaterial({
    name: 'Display Borders',
    color: 0x050507,
    metalness: 0.05,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.52,
    specularIntensity: 1.0,
    envMapIntensity: 0.9,
  });

  const sharedDynamicIslandMat = new THREE.MeshPhysicalMaterial({
    name: 'Dynamic Iceland',
    color: 0x020203,
    metalness: 0.02,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    ior: 1.52,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const sharedCameraBaffleMat = new THREE.MeshStandardMaterial({
    name: 'Camera_Baffle_Black',
    color: 0x07080b,
    metalness: 0.35,
    roughness: 0.45,
  });

  const sharedSapphireLensMat = new THREE.MeshPhysicalMaterial({
    name: 'Sapphire_Lens_Glass',
    color: 0x0d1526,
    metalness: 0.15,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    ior: 1.77,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0x88a8ff),
    envMapIntensity: 1.45,
  });

  const sharedLensCoreMat = new THREE.MeshPhysicalMaterial({
    name: 'Lens_Aperture_Core',
    color: 0x03050a,
    metalness: 0.2,
    roughness: 0.15,
    clearcoat: 0.8,
  });

  const sharedFlashMat = new THREE.MeshPhysicalMaterial({
    name: 'TrueTone_LED_Flash',
    color: 0xf4ebd6,
    emissive: new THREE.Color(0x4a402c),
    emissiveIntensity: 0.25,
    metalness: 0.1,
    roughness: 0.18,
    clearcoat: 0.9,
    clearcoatRoughness: 0.06,
  });

  const sharedLidarMat = new THREE.MeshPhysicalMaterial({
    name: 'LiDAR_Optic',
    color: 0x0d0e13,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.54,
  });

  const sharedGeometries = createSharedSmartphoneGeometries();
  const variantNodes: Partial<Record<SmartphoneVariantId, THREE.Object3D>> = {};
  const displayMaterials: THREE.Material[] = [];
  const bezelNodes: THREE.Object3D[] = [];

  const requestedSet = new Set<SmartphoneVariantId>(variantIds);
  const selectedPalettes = COLORWAY_PALETTES.filter((p) => requestedSet.has(p.variantName));
  const palettesToBuild = selectedPalettes.length > 0 ? selectedPalettes : [COLORWAY_PALETTES[0]];

  for (const palette of palettesToBuild) {
    const group = buildVariantGroup(
      palette,
      sharedGeometries,
      brushedTex,
      sharedDisplayBordersMat,
      sharedDynamicIslandMat,
      sharedCameraBaffleMat,
      sharedSapphireLensMat,
      sharedLensCoreMat,
      sharedFlashMat,
      sharedLidarMat,
      displayMaterials,
      bezelNodes
    );
    variantNodes[palette.variantName] = group;
    root.add(group);
  }

  return {
    root,
    isProcedural: true,
    modelLabel: 'Studio Flagship PBR',
    variantNodes,
    displayMaterials,
    bezelNodes,
    detectedVariants: palettesToBuild.map((p) => p.variantName),
    detectedDisplayMaterialNames: palettesToBuild.map((p) => p.displayMaterialName),
  };
}

/**
 * Isolates the active smartphone finish variant by toggling
 * node visibility across detected variant nodes.
 */
export function applyColorwayVariant(
  handle: SmartphoneModelHandle,
  colorway: SmartphoneVariantId
): void {
  const keys = Object.keys(handle.variantNodes) as SmartphoneVariantId[];
  if (keys.length === 0) return;

  const targetNode = handle.variantNodes[colorway] ?? handle.variantNodes[keys[0]];
  for (const key of keys) {
    const node = handle.variantNodes[key];
    if (node) {
      node.visible = node === targetNode;
    }
  }
}

/**
 * Applies frameless / bezel visibility on the built-in procedural smartphone model.
 */
export function applyBezelVisibility(
  handle: SmartphoneModelHandle,
  showBezel: boolean
): void {
  if (!handle.isProcedural) return;
  for (const node of handle.bezelNodes) {
    node.visible = showBezel;
  }
}

/**
 * Binds the active sRGB screen CanvasTexture onto all discovered display materials
 * (`Display`, `Display orange`, `Display Blue`) while keeping reflections balanced so
 * studio lights never wash out screen artwork.
 */
export function bindScreenTextureToModel(
  handle: SmartphoneModelHandle,
  screenTexture: THREE.Texture
): void {
  for (const mat of handle.displayMaterials) {
    if (
      mat instanceof THREE.MeshStandardMaterial ||
      mat instanceof THREE.MeshPhysicalMaterial
    ) {
      mat.map = screenTexture;
      mat.emissiveMap = screenTexture;
      mat.emissive.setHex(0xffffff);
      mat.emissiveIntensity = 0.94;
      mat.color.setHex(0x16181e);
      mat.metalness = 0.0;
      mat.roughness = 0.09;
      mat.envMapIntensity = 0.22;
      if (mat instanceof THREE.MeshPhysicalMaterial) {
        mat.clearcoat = 0.78;
        mat.clearcoatRoughness = 0.05;
        mat.ior = 1.5;
        mat.specularIntensity = 0.36;
      }
      mat.needsUpdate = true;
    } else if (mat instanceof THREE.MeshBasicMaterial) {
      mat.map = screenTexture;
      mat.color.setHex(0xffffff);
      mat.needsUpdate = true;
    }
  }
}

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'bumpMap',
  'displacementMap',
  'alphaMap',
  'clearcoatMap',
  'clearcoatRoughnessMap',
  'clearcoatNormalMap',
  'specularIntensityMap',
  'specularColorMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'transmissionMap',
  'thicknessMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'anisotropyMap',
] as const;

/**
 * Recursively disposes geometries, materials, and owned textures inside an Object3D,
 * skipping any externally managed texture (such as the shared screen CanvasTexture).
 */
export function disposeObject3D(
  root: THREE.Object3D,
  externalTextureToPreserve?: THREE.Texture | null
): void {
  const disposedGeometries = new Set<THREE.BufferGeometry>();
  const disposedMaterials = new Set<THREE.Material>();
  const disposedTextures = new Set<THREE.Texture>();

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !disposedGeometries.has(mesh.geometry)) {
      disposedGeometries.add(mesh.geometry);
      mesh.geometry.dispose();
    }

    if (!mesh.material) return;
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of materials) {
      if (!mat || disposedMaterials.has(mat)) continue;
      disposedMaterials.add(mat);

      const record = mat as unknown as Record<string, unknown>;
      for (const key of MATERIAL_TEXTURE_KEYS) {
        const tex = record[key];
        if (
          tex instanceof THREE.Texture &&
          tex !== externalTextureToPreserve &&
          !disposedTextures.has(tex)
        ) {
          disposedTextures.add(tex);
          tex.dispose();
        }
      }
      mat.dispose();
    }
  });
}
