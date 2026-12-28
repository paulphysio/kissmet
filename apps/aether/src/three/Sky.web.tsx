// The night sky behind every page (web): a few thousand stars that twinkle and
// drift with the pointer, and now and then a meteor.
import { useEffect, useRef } from "react";
import { View, type ViewStyle } from "react-native";
import { useReducedMotion } from "@/components/ui";
import { additive, createStage, rng, type Stage } from "./stage";

const VERT = `
attribute float size;
attribute float phase;
attribute vec3 tone;
uniform float time;
uniform float ratio;
varying float vA;
varying vec3 vC;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float tw = 0.65 + 0.35 * sin(time * (0.6 + phase * 1.8) + phase * 40.0);
  vA = tw;
  vC = tone;
  gl_PointSize = size * ratio * (0.8 + 0.2 * tw);
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = `
varying float vA;
varying vec3 vC;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float a = smoothstep(0.5, 0.0, d);
  a = a * a * vA;
  gl_FragColor = vec4(vC, a);
}`;

export function Sky() {
  const host = useRef<unknown>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = host.current as HTMLElement | null;
    if (!el) return;
    let stage: Stage | null = null;
    let dead = false;
    (async () => {
      const s = await createStage(el, { fov: 60, z: 0, env: false, reduced, fixed: true });
      if (!s || dead) { s?.dispose(); return; }
      stage = s;
      const { THREE, scene, camera } = s;
      const r = rng(2027);
      const N = 2600;
      const pos = new Float32Array(N * 3), size = new Float32Array(N), phase = new Float32Array(N), tone = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        // Even on a sphere, with more stars near a tilted band (our galaxy).
        let u = r() * 2 - 1;
        const th = r() * Math.PI * 2;
        if (r() < 0.35) u *= 0.18;
        const sq = Math.sqrt(1 - u * u);
        const v = new THREE.Vector3(sq * Math.cos(th), u, sq * Math.sin(th)).applyAxisAngle(new THREE.Vector3(1, 0, 0.4).normalize(), 1.05).multiplyScalar(50);
        pos.set([v.x, v.y, v.z], i * 3);
        const b = Math.pow(r(), 6);
        size[i] = 1.1 + b * 4.2;
        phase[i] = r();
        const warm = r();
        tone.set(warm < 0.15 ? [1, 0.9, 0.78] : warm > 0.88 ? [0.8, 0.87, 1] : [0.95, 0.95, 0.97], i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      g.setAttribute("size", new THREE.BufferAttribute(size, 1));
      g.setAttribute("phase", new THREE.BufferAttribute(phase, 1));
      g.setAttribute("tone", new THREE.BufferAttribute(tone, 3));
      const uniforms = { time: { value: 0 }, ratio: { value: s.renderer.getPixelRatio() } };
      const stars = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, ...additive(THREE) }));
      scene.add(stars);

      // A meteor: a thin streak that crosses part of the sky every so often.
      const mc = document.createElement("canvas");
      mc.width = 256; mc.height = 4;
      const mg = mc.getContext("2d")!;
      const grd = mg.createLinearGradient(0, 0, 256, 0);
      grd.addColorStop(0, "rgba(255,255,255,0)");
      grd.addColorStop(1, "rgba(255,255,255,1)");
      mg.fillStyle = grd;
      mg.fillRect(0, 0, 256, 4);
      const mMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(mc), opacity: 0, ...additive(THREE) });
      const meteor = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.035), mMat);
      scene.add(meteor);
      let next = 6, mStart = -1, from = new THREE.Vector3(), dir = new THREE.Vector3();

      s.onFrame((t, dt) => {
        uniforms.time.value = t;
        if (!s.reduced) {
          stars.rotation.y += dt * 0.004;
          camera.rotation.y = -s.pointer.x * 0.035;
          camera.rotation.x = -s.pointer.y * 0.025;
          if (t > next && mStart < 0) {
            mStart = t;
            from = new THREE.Vector3(-8 + r() * 16, 4 + r() * 6, -30);
            dir = new THREE.Vector3(1 + r(), -0.6 - r() * 0.5, 0).normalize();
            meteor.rotation.z = Math.atan2(dir.y, dir.x);
          }
          if (mStart >= 0) {
            const k = (t - mStart) / 0.9;
            meteor.position.copy(from).addScaledVector(dir, k * 14);
            mMat.opacity = Math.sin(Math.min(1, k) * Math.PI) * 0.7;
            if (k >= 1) { mStart = -1; mMat.opacity = 0; next = t + 9 + r() * 14; }
          }
        }
      });
    })();
    return () => { dead = true; stage?.dispose(); };
  }, [reduced]);
  return <View ref={host as never} pointerEvents="none" style={FIXED} />;
}

const FIXED = { position: "fixed", top: 0, left: 0, right: 0, bottom: 0, zIndex: 0 } as unknown as ViewStyle;
