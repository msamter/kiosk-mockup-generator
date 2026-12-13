import React from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { RotateCcw } from 'lucide-react';
import { computePerspectiveMatrix3d } from '../utils/perspectiveHomography';
import { PHONE_SCREEN_DIMS } from './smartphoneModel';

// Exact 250 px/world-unit planar mapping matching smartphoneModel.ts (1.44 × 3.06 → 360 × 765)
export const OVERLAY_SCREEN_WIDTH = 360;
export const OVERLAY_SCREEN_HEIGHT = Math.round(
  (OVERLAY_SCREEN_WIDTH * PHONE_SCREEN_DIMS.height) / PHONE_SCREEN_DIMS.width
);
export const OVERLAY_SCREEN_RADIUS = Number(
  ((OVERLAY_SCREEN_WIDTH * PHONE_SCREEN_DIMS.cornerRadius) / PHONE_SCREEN_DIMS.width).toFixed(2)
);

export const OVERLAY_BASE_STYLE: React.CSSProperties = {
  width: `${OVERLAY_SCREEN_WIDTH}px`,
  height: `${OVERLAY_SCREEN_HEIGHT}px`,
  borderRadius: `${OVERLAY_SCREEN_RADIUS}px`,
  transformOrigin: '0 0',
  colorScheme: 'dark',
  isolation: 'isolate',
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
  backgroundClip: 'padding-box',
  outline: '1px solid transparent',
};

export const OVERLAY_GLARE_STYLE: React.CSSProperties = {
  background:
    'linear-gradient(126deg, rgba(255,255,255,0.11) 0%, rgba(255,255,255,0.025) 36%, transparent 60%)',
};

// Reusable module-scope math vectors for zero-GC 3D-to-2D screen projection
const _cornerTL = new THREE.Vector3();
const _cornerTR = new THREE.Vector3();
const _cornerBR = new THREE.Vector3();
const _cornerBL = new THREE.Vector3();
const _screenCenter = new THREE.Vector3();
const _screenNormal = new THREE.Vector3();
const _toCamera = new THREE.Vector3();
const _worldQuat = new THREE.Quaternion();

let cachedIsSoftwareWebGL: boolean | null = null;
let rectAreaUniformsInitialized = false;

export function detectSoftwareWebGL(): boolean {
  if (cachedIsSoftwareWebGL !== null) return cachedIsSoftwareWebGL;
  if (typeof document === 'undefined') return true;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl');
    if (!gl) {
      cachedIsSoftwareWebGL = true;
      return true;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    cachedIsSoftwareWebGL = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererStr
    );
    return cachedIsSoftwareWebGL;
  } catch {
    cachedIsSoftwareWebGL = true;
    return true;
  }
}

export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isLightSurface: boolean
): THREE.WebGLRenderTarget {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = isLightSurface ? 0.96 : 0.84;
  roomEnv.dispose();
  pmremGenerator.dispose();
  return envRT;
}

export function createStudioLightingRig(
  scene: THREE.Scene,
  isSoftwareGl: boolean
): THREE.Light[] {
  // Balanced 3-Point Studio Lighting Rig (Warm Key + Cool Hemisphere Fill + Crisp Rim)
  const hemiFill = new THREE.HemisphereLight(0xebf2ff, 0x1a1c22, 0.68);
  scene.add(hemiFill);

  const keyLight = new THREE.DirectionalLight(0xfff7ee, 1.85);
  keyLight.position.set(3.8, 4.6, 5.2);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 16;
  keyLight.shadow.camera.left = -3;
  keyLight.shadow.camera.right = 3;
  keyLight.shadow.camera.top = 3;
  keyLight.shadow.camera.bottom = -3;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xd9e8ff, 1.35);
  rimLight.position.set(-4.2, 2.8, -4.4);
  scene.add(rimLight);

  const lowerKickLight = new THREE.DirectionalLight(0xf3f5fa, 0.52);
  lowerKickLight.position.set(1.6, -3.5, 2.5);
  scene.add(lowerKickLight);

  const disposableLights: THREE.Light[] = [hemiFill, keyLight, rimLight, lowerKickLight];

  // Studio Softbox Area Lights for elongated specular bevel highlights (GPU only)
  if (!isSoftwareGl) {
    if (!rectAreaUniformsInitialized) {
      RectAreaLightUniformsLib.init();
      rectAreaUniformsInitialized = true;
    }
    const topSoftbox = new THREE.RectAreaLight(0xffffff, 2.6, 4.6, 1.8);
    topSoftbox.position.set(0, 3.8, 2.4);
    topSoftbox.lookAt(0, 0, 0);
    scene.add(topSoftbox);

    const sideSoftbox = new THREE.RectAreaLight(0xeef4ff, 1.9, 1.8, 4.4);
    sideSoftbox.position.set(-3.9, 0.4, 2.1);
    sideSoftbox.lookAt(0, 0, 0);
    scene.add(sideSoftbox);

    disposableLights.push(topSoftbox, sideSoftbox);
  }

  return disposableLights;
}

export function createSoftContactShadowPlane(): {
  mesh: THREE.Mesh;
  texture: THREE.CanvasTexture;
} {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
    grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.24)');
    grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.06)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;

  const geo = new THREE.PlaneGeometry(3.2, 1.85);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Studio_Contact_Shadow';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -1.98, -0.15);
  return { mesh, texture };
}

function projectCorner(
  localX: number,
  localY: number,
  localZ: number,
  pivot: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  containerWidth: number,
  containerHeight: number,
  target: THREE.Vector3
): readonly [number, number] {
  target.set(localX, localY, localZ).applyMatrix4(pivot.matrixWorld).project(camera);
  return [
    (target.x * 0.5 + 0.5) * containerWidth,
    (-target.y * 0.5 + 0.5) * containerHeight,
  ];
}

export function projectPhoneScreenToContainer(
  pivot: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  containerWidth: number,
  containerHeight: number
): { visible: boolean; matrix3d: string } {
  pivot.updateMatrixWorld(true);

  const halfW = PHONE_SCREEN_DIMS.width / 2;
  const halfH = PHONE_SCREEN_DIMS.height / 2;
  const surfaceZ = PHONE_SCREEN_DIMS.frontSurfaceZ;

  _screenCenter.set(0, 0, surfaceZ).applyMatrix4(pivot.matrixWorld);
  pivot.getWorldQuaternion(_worldQuat);
  _screenNormal.set(0, 0, 1).applyQuaternion(_worldQuat).normalize();
  _toCamera.copy(camera.position).sub(_screenCenter).normalize();

  // Hide projected DOM plane once turned nearly edge-on or facing rear camera plateau
  const facingDot = _screenNormal.dot(_toCamera);
  if (facingDot <= 0.035) {
    return { visible: false, matrix3d: 'none' };
  }

  const tl = projectCorner(-halfW, halfH, surfaceZ, pivot, camera, containerWidth, containerHeight, _cornerTL);
  const tr = projectCorner(halfW, halfH, surfaceZ, pivot, camera, containerWidth, containerHeight, _cornerTR);
  const br = projectCorner(halfW, -halfH, surfaceZ, pivot, camera, containerWidth, containerHeight, _cornerBR);
  const bl = projectCorner(-halfW, -halfH, surfaceZ, pivot, camera, containerWidth, containerHeight, _cornerBL);

  const matrix3d = computePerspectiveMatrix3d(
    OVERLAY_SCREEN_WIDTH,
    OVERLAY_SCREEN_HEIGHT,
    [tl, tr, br, bl]
  );
  if (matrix3d === 'none') {
    return { visible: false, matrix3d: 'none' };
  }

  return { visible: true, matrix3d };
}

interface WebGLErrorBoundaryProps {
  isLightSurface: boolean;
  widthPx?: number;
  heightPx?: number;
  children: React.ReactNode;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

export class WebGLErrorBoundary extends React.Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  state: WebGLErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  private handleRetry = () => {
    this.setState({ hasError: false });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      const { isLightSurface, widthPx = 920, heightPx = 960 } = this.props;
      const surface = isLightSurface
        ? 'bg-[#f8f8fa] border-black/12 text-neutral-900'
        : 'bg-[#1c1c20] border-white/14 text-neutral-100';
      return (
        <div
          style={{ width: `${widthPx}px`, height: `${heightPx}px` }}
          className="flex items-center justify-center"
        >
          <div className={`max-w-sm rounded-[24px] border p-6 text-center shadow-2xl ${surface}`}>
            <p className="text-sm font-semibold tracking-tight">3D WebGL Stage Unavailable</p>
            <p className="mt-1.5 text-xs opacity-75 leading-relaxed">
              The 3D smartphone renderer hit a graphics context error. Reset the model to reload the
              studio scene cleanly.
            </p>
            <button
              type="button"
              onClick={this.handleRetry}
              className="mt-4 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-full text-xs font-semibold bg-neutral-900 text-white dark:bg-white dark:text-neutral-950 studio-focus-ring"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reload 3D Stage</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
