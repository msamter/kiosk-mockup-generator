import { BezelFinishId, FreefallRotation } from '../types/studio';

interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

interface StudioLightFormer {
  readonly id: 'overhead' | 'key' | 'rim' | 'fill';
  /** Unit direction FROM origin TOWARD the studio light former in CSS 3D world space (+X right, -Y up, +Z toward viewer). */
  readonly dir: Vec3;
  /** Precomputed Blinn-Phong half-vector normalize(dir + VIEW_DIR). */
  readonly halfVec: Vec3;
  readonly colorRgb: string;
  readonly intensity: number;
  /** Broadness of the softbox panel (lower = broader softbox, higher = sharper specular strip). */
  readonly focus: number;
}

interface FinishMaterialProfile {
  readonly roughness: number;
  readonly metalness: number;
  readonly clearcoat: number;
  readonly envIntensity: number;
  readonly maxGlassAlpha: number;
  readonly maxBezelAlpha: number;
  readonly maxRailHighlight: number;
  readonly maxBackplateAlpha: number;
}

const DEG_TO_RAD = Math.PI / 180;

function normalize(x: number, y: number, z: number): Vec3 {
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function fmt(value: number, decimals = 3): string {
  return clamp(value, 0, 1).toFixed(decimals);
}

const VIEW_DIR: Vec3 = { x: 0, y: 0, z: 1 };

function makeLightFormer(
  id: StudioLightFormer['id'],
  x: number,
  y: number,
  z: number,
  colorRgb: string,
  intensity: number,
  focus: number
): StudioLightFormer {
  const dir = normalize(x, y, z);
  return {
    id,
    dir,
    halfVec: normalize(dir.x + VIEW_DIR.x, dir.y + VIEW_DIR.y, dir.z + VIEW_DIR.z),
    colorRgb,
    intensity,
    focus,
  };
}

/**
 * Calibrated 4-light procedural studio HDRI softbox rig (no external .hdr assets).
 * Coordinates follow CSS 3D world axes: +X right, -Y up, +Z toward camera.
 */
const STUDIO_LIGHT_FORMERS: readonly StudioLightFormer[] = [
  makeLightFormer('overhead', -0.18, -0.88, 0.44, '246, 249, 255', 1.0, 5.5),
  makeLightFormer('key', -0.68, -0.34, 0.65, '255, 252, 246', 0.92, 6.5),
  makeLightFormer('rim', 0.78, -0.28, -0.56, '216, 231, 255', 0.85, 8.0),
  makeLightFormer('fill', 0.46, 0.68, 0.56, '230, 236, 246', 0.46, 3.2),
];

/**
 * Physically-calibrated material response per chassis finish.
 * Capped peaks keep silver bezels crisp without blowing out and dark bezels deep without washing out.
 */
const FINISH_MATERIALS: Record<BezelFinishId, FinishMaterialProfile> = {
  black: {
    roughness: 0.28,
    metalness: 0.88,
    clearcoat: 0.92,
    envIntensity: 0.86,
    maxGlassAlpha: 0.19,
    maxBezelAlpha: 0.46,
    maxRailHighlight: 0.44,
    maxBackplateAlpha: 0.22,
  },
  grey: {
    roughness: 0.34,
    metalness: 0.92,
    clearcoat: 0.86,
    envIntensity: 0.94,
    maxGlassAlpha: 0.20,
    maxBezelAlpha: 0.54,
    maxRailHighlight: 0.50,
    maxBackplateAlpha: 0.25,
  },
  silver: {
    roughness: 0.18,
    metalness: 0.96,
    clearcoat: 0.95,
    envIntensity: 0.90,
    maxGlassAlpha: 0.18,
    maxBezelAlpha: 0.60,
    maxRailHighlight: 0.52,
    maxBackplateAlpha: 0.26,
  },
};

interface RotationTrig {
  readonly cx: number;
  readonly sx: number;
  readonly cy: number;
  readonly sy: number;
  readonly cz: number;
  readonly sz: number;
}

function getRotationTrig(rotation: FreefallRotation): RotationTrig {
  const rx = rotation.x * DEG_TO_RAD;
  const ry = rotation.y * DEG_TO_RAD;
  const rz = rotation.z * DEG_TO_RAD;
  return {
    cx: Math.cos(rx),
    sx: Math.sin(rx),
    cy: Math.cos(ry),
    sy: Math.sin(ry),
    cz: Math.cos(rz),
    sz: Math.sin(rz),
  };
}

/**
 * Rotates a local vector by CSS transform order: rotateZ(z) rotateX(x) rotateY(y).
 */
function rotateLocalToWorld(v: Vec3, t: RotationTrig): Vec3 {
  // 1. rotateY(y)
  const x1 = v.x * t.cy + v.z * t.sy;
  const y1 = v.y;
  const z1 = -v.x * t.sy + v.z * t.cy;
  // 2. rotateX(x)
  const x2 = x1;
  const y2 = y1 * t.cx - z1 * t.sx;
  const z2 = y1 * t.sx + z1 * t.cx;
  // 3. rotateZ(z)
  return {
    x: x2 * t.cz - y2 * t.sz,
    y: x2 * t.sz + y2 * t.cz,
    z: z2,
  };
}

/**
 * Inverse rotation: transforms a world-space vector into device-local space
 * so surface gradients align directly with the studio light formers.
 */
function rotateWorldToLocal(v: Vec3, t: RotationTrig): Vec3 {
  // 1. inverse rotateZ(-z)
  const x1 = v.x * t.cz + v.y * t.sz;
  const y1 = -v.x * t.sz + v.y * t.cz;
  const z1 = v.z;
  // 2. inverse rotateX(-x)
  const x2 = x1;
  const y2 = y1 * t.cx + z1 * t.sx;
  const z2 = -y1 * t.sx + z1 * t.cx;
  // 3. inverse rotateY(-y)
  return {
    x: x2 * t.cy - z2 * t.sy,
    y: y2,
    z: x2 * t.sy + z2 * t.cy,
  };
}

interface SurfaceIrradiance {
  readonly diffuse: number;
  readonly specular: number;
  readonly rim: number;
  readonly fresnel: number;
}

/**
 * Evaluates view-dependent Blinn-Phong / Fresnel response of a world-space surface normal
 * against the 4 calibrated studio light formers.
 */
function evaluateSurface(
  normal: Vec3,
  roughness: number,
  envScale: number
): SurfaceIrradiance {
  const nDotV = Math.abs(dot(normal, VIEW_DIR));
  const fresnel = Math.pow(1 - clamp(nDotV, 0, 1), 2.5);
  const glossExponent = Math.max(4, Math.round(6 + (1 - roughness) * 28));

  let diffuse = 0;
  let specular = 0;
  let rim = 0;

  for (const light of STUDIO_LIGHT_FORMERS) {
    const nDotL = Math.max(0, dot(normal, light.dir));
    const nDotH = Math.max(0, dot(normal, light.halfVec));
    const specTerm = Math.pow(nDotH, glossExponent * (light.focus / 6));

    if (light.id === 'rim') {
      rim += (nDotL * 0.45 + specTerm * 0.9) * light.intensity;
    } else {
      diffuse += nDotL * light.intensity * 0.48;
      specular += specTerm * light.intensity;
    }
  }

  return {
    diffuse: clamp(diffuse * envScale, 0, 1),
    specular: clamp(specular * envScale, 0, 1),
    rim: clamp(rim * envScale, 0, 1),
    fresnel: clamp(fresnel, 0, 1),
  };
}

function buildRailHdriGradient(
  axis: 'vertical' | 'horizontal',
  irradiance: SurfaceIrradiance,
  shiftPct: number,
  profile: FinishMaterialProfile
): string {
  const angle = axis === 'vertical' ? 180 : 90;
  const bandCenter = clamp(32 + shiftPct, 14, 68);
  const horizonDark = clamp(bandCenter + 24, 34, 84);
  const bounceEdge = clamp(horizonDark + 14, 52, 96);

  const keyPeak = clamp(
    (0.14 + irradiance.specular * 0.36 + irradiance.diffuse * 0.16) * profile.envIntensity,
    0.08,
    profile.maxRailHighlight
  );
  const rimPeak = clamp(
    (0.08 + irradiance.rim * 0.34 + irradiance.fresnel * 0.14) * profile.envIntensity,
    0.05,
    profile.maxRailHighlight * 0.85
  );
  const shadowDip = clamp(0.14 + (1 - irradiance.diffuse) * 0.24, 0.12, 0.38);

  return `linear-gradient(${angle}deg, rgba(248, 250, 255, ${fmt(keyPeak * 0.55)}) 0%, rgba(255, 253, 248, ${fmt(keyPeak)}) ${bandCenter.toFixed(1)}%, rgba(255, 255, 255, ${fmt(keyPeak * 0.18)}) ${(bandCenter + 11).toFixed(1)}%, rgba(8, 10, 14, ${fmt(shadowDip)}) ${horizonDark.toFixed(1)}%, rgba(216, 231, 255, ${fmt(rimPeak)}) ${bounceEdge.toFixed(1)}%, rgba(246, 249, 255, ${fmt(rimPeak * 0.45)}) 100%)`;
}

export interface StudioLightingRig {
  /** Front sapphire glass clearcoat reflection (softbox strip + Fresnel rim, never washes out screen). */
  readonly frontGlassBackground: string;
  /** Subtle specular rim inset shadow around the front glass & bezel lip. */
  readonly frontBezelRimShadow: string;
  /** Angle-locked metallic chamfer highlight sweep for the outer CNC bezel ring. */
  readonly chamferReflectionBackground: string;
  /** Directional shadow tint across extruded chassis core slices. */
  readonly extrusionEdgeHighlight: string;
  /** Per-rail HDRI reflection overlays for the 4 perpendicular brushed-titanium rails. */
  readonly railOverlays: {
    readonly left: string;
    readonly right: string;
    readonly top: string;
    readonly bottom: string;
  };
  /** Dynamic metallic glare overlay on extruded hardware buttons. */
  readonly buttonGlintOpacity: number;
  /** Rear frosted-glass softbox + rim reflection overlay. */
  readonly backplateReflectionBackground: string;
  /** Dynamic specular glint offset (%) inside the 3 sapphire rear camera lenses. */
  readonly lensGlintPosition: { readonly xPct: number; readonly yPct: number };
  /** Camera plateau metallic rim reflection gradient. */
  readonly cameraPlateauHighlight: string;
  /** Grounded directional studio shadow (shifted opposite the key/overhead lights). */
  readonly castShadow: string;
  /** Decomposed shadow offset & alpha for GPU-composited translate3d shadow planes. */
  readonly castShadowOffset: {
    readonly x: number;
    readonly y: number;
    readonly alpha: number;
  };
  /** World-space Z component of the front face normal (> 0 facing camera, < 0 facing away). */
  readonly frontFacingZ: number;
  /** Subtle ambient studio dome glow behind the device (empty when transparent backdrop). */
  readonly ambientStageGlow: string;
}

/**
 * Pure, lightweight procedural HDRI studio lighting solver.
 * Zero DOM/WebGL texture allocations — safe to call inside useMemo during 60fps orbit drags.
 */
export function computeStudioLighting(
  rotation: FreefallRotation,
  bezelFinish: BezelFinishId,
  backgroundTone: number,
  isTransparentBackdrop: boolean
): StudioLightingRig {
  const profile = FINISH_MATERIALS[bezelFinish];
  const trig = getRotationTrig(rotation);

  // Calibrate environment bounce gently to the active studio backdrop tone
  const toneNormalized = clamp(backgroundTone, 0, 100) / 100;
  const envScale =
    profile.envIntensity * (isTransparentBackdrop ? 0.96 : 0.84 + toneNormalized * 0.24);

  // Transform all 6 device face normals into world space
  const frontN = rotateLocalToWorld({ x: 0, y: 0, z: 1 }, trig);
  const backN = { x: -frontN.x, y: -frontN.y, z: -frontN.z };
  const leftN = rotateLocalToWorld({ x: -1, y: 0, z: 0 }, trig);
  const rightN = { x: -leftN.x, y: -leftN.y, z: -leftN.z };
  const topN = rotateLocalToWorld({ x: 0, y: -1, z: 0 }, trig);
  const bottomN = { x: -topN.x, y: -topN.y, z: -topN.z };

  // Evaluate material-calibrated irradiance per surface
  const frontGlass = evaluateSurface(frontN, 0.08, envScale);
  const backGlass = evaluateSurface(backN, 0.44, envScale);
  const leftRail = evaluateSurface(leftN, profile.roughness, envScale);
  const rightRail = evaluateSurface(rightN, profile.roughness, envScale);
  const topRail = evaluateSurface(topN, profile.roughness, envScale);
  const bottomRail = evaluateSurface(bottomN, profile.roughness, envScale);

  // Transform primary overhead & key softbox directions into device-local XY plane
  // so reflection bands physically track the studio rig as you rotate X, Y, Z!
  const localOverhead = rotateWorldToLocal(STUDIO_LIGHT_FORMERS[0].dir, trig);
  const localKey = rotateWorldToLocal(STUDIO_LIGHT_FORMERS[1].dir, trig);
  const localRim = rotateWorldToLocal(STUDIO_LIGHT_FORMERS[2].dir, trig);

  // Combined front-plane light angle in CSS gradient degrees (0deg = up, 90deg = right)
  const keyAngleDeg = Math.round(
    (Math.atan2(localKey.x + localOverhead.x * 0.65, -(localKey.y + localOverhead.y * 0.65)) /
      DEG_TO_RAD +
      360) %
      360
  );
  const stripAngleDeg = (keyAngleDeg + 154) % 360;

  // Reflection band position glides smoothly across the screen as the phone pitches/yaws
  const stripCenterPct = clamp(24 + localOverhead.x * 24 - localOverhead.y * 16 + frontN.x * 20, 8, 62);
  const secondaryCenterPct = clamp(stripCenterPct + 42, 46, 90);

  // Calibrated front sapphire glass reflection:
  // Minimal at dead-flat (preserves UI legibility), rich softbox reflection at oblique 3D angles
  const glassStripAlpha = clamp(
    (0.045 + frontGlass.specular * 0.09 + frontGlass.fresnel * 0.14) * profile.clearcoat,
    0.04,
    profile.maxGlassAlpha
  );
  const glassBroadAlpha = clamp(glassStripAlpha * 0.42, 0.015, 0.085);
  const glassRimAlpha = clamp(
    (0.02 + frontGlass.rim * 0.075 + frontGlass.fresnel * 0.09) * profile.clearcoat,
    0.02,
    0.14
  );

  const frontGlassBackground = [
    // Primary overhead studio softbox strip reflection (crisp, non-clipping)
    `linear-gradient(${stripAngleDeg}deg, rgba(255, 255, 255, 0) ${Math.max(0, stripCenterPct - 18).toFixed(1)}%, rgba(248, 251, 255, ${fmt(glassBroadAlpha)}) ${Math.max(2, stripCenterPct - 7).toFixed(1)}%, rgba(255, 255, 255, ${fmt(glassStripAlpha)}) ${stripCenterPct.toFixed(1)}%, rgba(244, 248, 255, ${fmt(glassBroadAlpha * 0.85)}) ${Math.min(96, stripCenterPct + 8).toFixed(1)}%, rgba(255, 255, 255, 0) ${Math.min(100, stripCenterPct + 21).toFixed(1)}%)`,
    // Secondary cool rim reflection band near opposite glazing edge
    `linear-gradient(${(stripAngleDeg + 172) % 360}deg, rgba(216, 231, 255, ${fmt(glassRimAlpha)}) 0%, rgba(216, 231, 255, ${fmt(glassRimAlpha * 0.25)}) 14%, rgba(216, 231, 255, 0) 32%)`,
    // Subtle studio bounce veil across lower edge at steep grazing angles
    `linear-gradient(${stripAngleDeg}deg, transparent ${Math.max(35, secondaryCenterPct - 16).toFixed(1)}%, rgba(232, 238, 248, ${fmt(glassBroadAlpha * 0.55)}) ${secondaryCenterPct.toFixed(1)}%, transparent 100%)`,
  ].join(', ');

  // Directional bezel lip rim highlight (shifts around perimeter as phone orbits)
  const rimOffsetX = clamp(Math.round(localKey.x * 2.2), -2, 2);
  const rimOffsetY = clamp(Math.round(localKey.y * 2.2), -2, 2);
  const rimKeyAlpha = clamp(
    (0.14 + frontGlass.diffuse * 0.24 + frontGlass.fresnel * 0.26) * profile.metalness,
    0.12,
    profile.maxBezelAlpha
  );
  const rimKickerAlpha = clamp(
    (0.08 + frontGlass.rim * 0.26 + frontGlass.fresnel * 0.18) * profile.metalness,
    0.06,
    profile.maxBezelAlpha * 0.78
  );

  const frontBezelRimShadow = `inset ${rimOffsetX}px ${rimOffsetY}px 0 1px rgba(255, 253, 248, ${fmt(rimKeyAlpha)}), inset ${-rimOffsetX}px ${-rimOffsetY}px 0 1px rgba(216, 231, 255, ${fmt(rimKickerAlpha)})`;

  // Chamfer ring HDRI metallic sweep (conic + linear studio horizon)
  const chamferPeak = clamp(
    (0.16 + (frontGlass.specular + leftRail.specular + rightRail.specular) * 0.18) *
      profile.metalness,
    0.14,
    profile.maxBezelAlpha
  );
  const chamferReflectionBackground = `linear-gradient(${(keyAngleDeg + 135) % 360}deg, rgba(255, 253, 248, ${fmt(chamferPeak)}) 0%, rgba(255, 255, 255, ${fmt(chamferPeak * 0.22)}) 26%, rgba(10, 12, 16, ${fmt(0.18 + (1 - profile.metalness) * 0.2)}) 54%, rgba(216, 231, 255, ${fmt(chamferPeak * 0.72)}) 82%, rgba(255, 255, 255, ${fmt(chamferPeak * 0.35)}) 100%)`;

  const extrusionEdgeHighlight = `rgba(244, 248, 255, ${fmt(
    clamp(
      (bezelFinish === 'silver' ? 0.56 : bezelFinish === 'grey' ? 0.34 : 0.2) +
        (frontGlass.fresnel + leftRail.specular + rightRail.specular) * 0.14,
      0.16,
      bezelFinish === 'silver' ? 0.82 : bezelFinish === 'grey' ? 0.52 : 0.36
    )
  )})`;

  // Per-rail anisotropic brushed titanium HDRI reflections
  const railOverlays = {
    left: buildRailHdriGradient('vertical', leftRail, localOverhead.y * 22 + localKey.z * 12, profile),
    right: buildRailHdriGradient('vertical', rightRail, localOverhead.y * 22 - localKey.z * 12, profile),
    top: buildRailHdriGradient('horizontal', topRail, localOverhead.x * 24 + localRim.x * 10, profile),
    bottom: buildRailHdriGradient('horizontal', bottomRail, localKey.x * 20 - localRim.x * 12, profile),
  };

  const buttonGlintOpacity = clamp(
    0.25 + Math.max(leftRail.specular, rightRail.specular) * 0.55 + (leftRail.rim + rightRail.rim) * 0.15,
    0.2,
    0.82
  );

  // Rear frosted-glass softbox + rim reflection
  const backAngleDeg = (360 - stripAngleDeg + 180) % 360;
  const backPeak = clamp(
    (0.08 + backGlass.diffuse * 0.12 + backGlass.specular * 0.14 + backGlass.fresnel * 0.12) *
      profile.envIntensity,
    0.07,
    profile.maxBackplateAlpha
  );
  const backRim = clamp(
    (0.05 + backGlass.rim * 0.16 + backGlass.fresnel * 0.1) * profile.envIntensity,
    0.04,
    profile.maxBackplateAlpha * 0.8
  );
  const backShift = clamp(Math.round(localOverhead.x * 18 - localKey.y * 12), -20, 20);

  const backplateReflectionBackground = [
    `linear-gradient(${backAngleDeg}deg, rgba(255, 253, 248, ${fmt(backPeak)}) ${12 + backShift}%, rgba(255, 255, 255, ${fmt(backPeak * 0.25)}) ${38 + backShift}%, rgba(0, 0, 0, 0.14) ${72 + backShift * 0.5}%, rgba(216, 231, 255, ${fmt(backRim)}) 100%)`,
    `radial-gradient(ellipse 75% 52% at ${clamp(34 - backShift, 14, 78)}% ${clamp(22 + backShift * 0.6, 10, 56)}%, rgba(255, 255, 255, ${fmt(backPeak * 0.72)}) 0%, rgba(255, 255, 255, 0) 68%)`,
  ].join(', ');

  // Sapphire camera lens optical glint shifts dynamically with angle
  const lensGlintPosition = {
    xPct: clamp(Math.round(34 - localOverhead.x * 18 - localKey.x * 10), 16, 68),
    yPct: clamp(Math.round(30 + localOverhead.y * 16 + localKey.y * 8), 16, 66),
  };

  const cameraPlateauHighlight = `linear-gradient(${(backAngleDeg + 20) % 360}deg, rgba(255, 253, 248, ${fmt(backPeak * 1.15)}) 0%, rgba(255, 255, 255, 0) 46%, rgba(216, 231, 255, ${fmt(backRim * 1.1)}) 100%)`;

  // Grounded studio drop shadow shifts softly opposite the overhead/key light vector
  const shadowX = Math.round(12 + frontN.x * 16);
  const shadowY = Math.round(30 + Math.abs(frontN.y) * 12);
  const shadowAlpha = isTransparentBackdrop ? 0.24 : 0.15 + (1 - toneNormalized) * 0.24;
  const castShadow = `${shadowX}px ${shadowY}px 62px rgba(0, 0, 0, ${fmt(shadowAlpha, 2)})`;

  // Subtle calibrated studio cyclorama softbox falloff behind the 3D device (fades cleanly to 0 inside stage bounds)
  const ambientStageGlow = isTransparentBackdrop
    ? 'none'
    : toneNormalized >= 0.92
      ? 'none'
      : toneNormalized >= 0.52
        ? `radial-gradient(ellipse 42% 32% at 46% 36%, rgba(255, 255, 255, 0.32) 0%, rgba(255, 255, 255, 0) 100%), radial-gradient(ellipse 34% 30% at 62% 46%, rgba(226, 236, 252, 0.16) 0%, rgba(226, 236, 252, 0) 100%)`
        : `radial-gradient(ellipse 44% 34% at 46% 36%, rgba(235, 242, 255, 0.08) 0%, rgba(235, 242, 255, 0) 100%), radial-gradient(ellipse 36% 32% at 62% 46%, rgba(196, 216, 255, 0.055) 0%, rgba(196, 216, 255, 0) 100%)`;

  return {
    frontGlassBackground,
    frontBezelRimShadow,
    chamferReflectionBackground,
    extrusionEdgeHighlight,
    railOverlays,
    buttonGlintOpacity,
    backplateReflectionBackground,
    lensGlintPosition,
    cameraPlateauHighlight,
    castShadow,
    castShadowOffset: {
      x: shadowX,
      y: shadowY,
      alpha: Number(fmt(shadowAlpha, 2)),
    },
    frontFacingZ: frontN.z,
    ambientStageGlow,
  };
}
