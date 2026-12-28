// A small three.js stage for the web: renderer, camera, studio lighting for
// reflections, pointer/gyro tilt, and a render loop that sleeps when the canvas
// is off screen. three.js is loaded on demand so first paint stays fast.
import type * as T from "three";

export type Three = typeof T;

export interface Stage {
  THREE: Three;
  renderer: T.WebGLRenderer;
  scene: T.Scene;
  camera: T.PerspectiveCamera;
  /** Smoothed pointer (or phone tilt), each axis −1…1. */
  pointer: { x: number; y: number };
  reduced: boolean;
  onFrame(fn: (time: number, dt: number) => void): void;
  /** Size of the canvas in CSS pixels. */
  size: { w: number; h: number };
  dispose(): void;
}

let threeP: Promise<Three> | null = null;
export const loadThree = () => (threeP ??= import("three"));

/** True when this browser can draw WebGL at all. */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

// iPhone Safari only sends motion events after the page asks, inside a tap.
// Ask once, on the first tap anywhere; other browsers need no permission.
let motionAsked = false;
function askMotionOnFirstTap() {
  const DOE = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
  if (motionAsked || typeof DOE?.requestPermission !== "function") return;
  motionAsked = true;
  const ask = () => {
    window.removeEventListener("touchend", ask);
    DOE.requestPermission?.().catch(() => undefined);
  };
  window.addEventListener("touchend", ask, { passive: true });
}

export async function createStage(host: HTMLElement, opts: { fov?: number; z?: number; env?: boolean; reduced?: boolean; fixed?: boolean } = {}): Promise<Stage | null> {
  if (!hasWebGL()) return null;
  const THREE = await loadThree();
  let renderer: T.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;";
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.fov ?? 30, 1, 0.05, 200);
  camera.position.set(0, 0, opts.z ?? 4);

  if (opts.env !== false) {
    const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
  }

  const size = { w: 1, h: 1 };
  const resize = () => {
    const r = host.getBoundingClientRect();
    size.w = Math.max(1, r.width);
    size.h = Math.max(1, r.height);
    renderer.setSize(size.w, size.h, false);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(host);

  // Pointer anywhere on the page tilts the scene; on phones the gyro does.
  const target = { x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    const r = opts.fixed ? { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight } : host.getBoundingClientRect();
    target.x = clamp(((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1, -1.4, 1.4);
    target.y = clamp(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1, -1.4, 1.4);
  };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return;
    target.x = clamp(e.gamma / 30, -1, 1);
    target.y = clamp((e.beta - 45) / 30, -1, 1);
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("deviceorientation", onTilt, { passive: true });
  askMotionOnFirstTap();

  // Sleep when off screen or when the tab is hidden.
  let visible = true;
  const io = new IntersectionObserver((es) => { visible = es.some((x) => x.isIntersecting); });
  io.observe(host);

  const frames: ((t: number, dt: number) => void)[] = [];
  let last = performance.now();
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible || document.hidden) return;
    const k = opts.reduced ? 1 : 1 - Math.pow(0.002, dt);
    pointer.x += (target.x - pointer.x) * k;
    pointer.y += (target.y - pointer.y) * k;
    for (const f of frames) f(now / 1000, dt);
    renderer.render(scene, camera);
  });

  return {
    THREE, renderer, scene, camera, pointer, size, reduced: Boolean(opts.reduced),
    onFrame: (fn) => { frames.push(fn); },
    dispose: () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("deviceorientation", onTilt);
      scene.traverse((o) => {
        const m = o as T.Mesh;
        m.geometry?.dispose?.();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) {
          for (const v of Object.values(mat)) if (v && typeof v === "object" && "isTexture" in v) (v as T.Texture).dispose();
          mat.dispose();
        }
      });
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

/**
 * Additive light for a see-through canvas: adds colour without adding alpha,
 * so glows brighten what is behind the canvas instead of painting a dark box.
 */
export function additive(THREE: Three) {
  return {
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    transparent: true, depthWrite: false,
  } as const;
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const ease = (t: number) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
export const easeInOut = (t: number) => { const x = clamp(t, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const range = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);

/** A soft round glow texture for sprites. */
export function glowTexture(THREE: Three, rgb: string): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, `rgba(${rgb},1)`);
  grd.addColorStop(0.25, `rgba(${rgb},0.45)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** "#rrggbb" → "r,g,b". */
export const rgbOf = (hex: string) => { const n = parseInt(hex.slice(1), 16); return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`; };

/** A seeded random stream, so the same seed always draws the same thing. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
