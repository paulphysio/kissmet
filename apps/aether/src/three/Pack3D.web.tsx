// The 3D lì xì (web). Red lacquer with gilt edges, engraved guilloche, a struck
// gold seal; it follows the pointer (or phone tilt), and when torn it splits
// along a ragged seam that lights up in the pull's rarity colour.
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type * as T from "three";
import type { Sign } from "@kissmet/engine";
import { Envelope, GLYPH } from "@/components/packs";
import { useReducedMotion } from "@/components/ui";
import { additive, createStage, ease, easeInOut, glowTexture, range, rgbOf, rng, type Stage } from "./stage";
import { envelopeCanvases, fontsReady, SEAL_Y, sealCanvases } from "./envelopeArt";

export interface Pack3DProps {
  sign: Sign;
  height: number;
  /** Rarity colour: lights the pack from behind. */
  glow?: string;
  shake?: boolean;
  /** Start the tear; `onTorn` fires when it's finished. */
  tearing?: boolean;
  onTorn?: () => void;
  /** Width of the flat pack shown if WebGL isn't available. */
  fallbackW?: number;
}

const PW = 1, PH = 1.42, DEPTH = 0.034, R = 0.06, SEAM = -0.085;

export function Pack3D(props: Pack3DProps) {
  const { sign, height, fallbackW = 180 } = props;
  const host = useRef<unknown>(null);
  const live = useRef(props);
  useEffect(() => { live.current = props; });
  const reduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = host.current as HTMLElement | null;
    if (!el) return;
    let stage: Stage | null = null;
    let dead = false;
    (async () => {
      await fontsReady();
      const s = await createStage(el, { fov: 26, reduced });
      if (!s) { if (!dead) setFailed(true); return; }
      if (dead) { s.dispose(); return; }
      stage = s;
      build(s, sign, live);
    })();
    return () => { dead = true; stage?.dispose(); };
  }, [sign, reduced]);

  // No WebGL: the flat pack, and a short pause standing in for the tear.
  useEffect(() => {
    if (!failed || !props.tearing) return;
    const id = setTimeout(() => live.current.onTorn?.(), 350);
    return () => clearTimeout(id);
  }, [failed, props.tearing]);

  if (failed) {
    return <View style={{ height, alignItems: "center", justifyContent: "center" }}><Envelope sign={sign} w={fallbackW} glow={props.glow} shake={props.shake} label="LÌ XÌ · MMXXVII" /></View>;
  }
  return <View ref={host as never} style={{ width: "100%", height, position: "relative" }} accessibilityRole="image" accessibilityLabel={`${sign} lì xì pack`} />;
}

function build(s: Stage, sign: Sign, live: { current: Pack3DProps }) {
  const { THREE, scene, camera } = s;

  // The ragged seam both halves share, so they fit together until torn.
  const r = rng(sign.length * 977 + 13);
  const seam: [number, number][] = [];
  for (let i = 0; i <= 30; i++) seam.push([-PW / 2 + (i / 30) * PW, SEAM + (i === 0 || i === 30 ? 0 : (r() - 0.5) * 0.028)]);

  const top = new THREE.Shape();
  top.moveTo(seam[0][0], seam[0][1]);
  for (const [x, y] of seam.slice(1)) top.lineTo(x, y);
  top.lineTo(PW / 2, PH / 2 - R);
  top.quadraticCurveTo(PW / 2, PH / 2, PW / 2 - R, PH / 2);
  top.lineTo(-PW / 2 + R, PH / 2);
  top.quadraticCurveTo(-PW / 2, PH / 2, -PW / 2, PH / 2 - R);
  top.closePath();

  const bottom = new THREE.Shape();
  bottom.moveTo(seam[0][0], seam[0][1]);
  bottom.lineTo(-PW / 2, -PH / 2 + R);
  bottom.quadraticCurveTo(-PW / 2, -PH / 2, -PW / 2 + R, -PH / 2);
  bottom.lineTo(PW / 2 - R, -PH / 2);
  bottom.quadraticCurveTo(PW / 2, -PH / 2, PW / 2, -PH / 2 + R);
  for (const [x, y] of seam.slice().reverse()) bottom.lineTo(x, y);
  bottom.closePath();

  const extrude = { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 3, curveSegments: 10 };

  const art = envelopeCanvases(sign);
  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set(1 / PW, 1 / PH);
    t.offset.set(0.5, 0.5);
    t.anisotropy = 8;
    return t;
  };
  const face = new THREE.MeshPhysicalMaterial({
    map: tex(art.color, true), roughnessMap: tex(art.orm, false), metalnessMap: tex(art.orm, false), bumpMap: tex(art.bump, false),
    roughness: 1, metalness: 1, bumpScale: 1.6, clearcoat: 0.55, clearcoatRoughness: 0.14, specularIntensity: 0.4,
  });
  const gilt = new THREE.MeshPhysicalMaterial({ color: "#C9A25E", metalness: 1, roughness: 0.32, clearcoat: 0.4 });

  const pack = new THREE.Group();
  scene.add(pack);
  const half = (shape: T.Shape) => {
    const g = new THREE.ExtrudeGeometry(shape, extrude);
    g.translate(0, 0, -DEPTH / 2);
    const m = new THREE.Mesh(g, [face, gilt]);
    const holder = new THREE.Group();
    holder.add(m);
    pack.add(holder);
    return holder;
  };
  const topH = half(top);
  const botH = half(bottom);

  // The struck gold seal rides on the top half.
  const sealArt = sealCanvases(GLYPH[sign]);
  const sealTex = new THREE.CanvasTexture(sealArt.color);
  sealTex.colorSpace = THREE.SRGBColorSpace;
  const sealFace = new THREE.MeshPhysicalMaterial({ map: sealTex, bumpMap: new THREE.CanvasTexture(sealArt.bump), bumpScale: 2.2, metalness: 1, roughness: 0.3, clearcoat: 0.3 });
  const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, 0.026, 72), [gilt, sealFace, gilt]);
  seal.rotation.x = Math.PI / 2;
  seal.rotation.y = Math.PI;
  seal.position.set(0, PH / 2 - PH * SEAL_Y, DEPTH / 2 + 0.02);
  topH.add(seal);

  // Light: warm key that drifts (so reflections slide), cool fill, coloured back light.
  const key = new THREE.DirectionalLight("#FFF0DA", 1.7);
  key.position.set(-2, 3, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight("#9DB0D6", 0.5);
  fill.position.set(3, -1.5, 2);
  scene.add(fill);
  scene.environmentIntensity = 0.3;

  const glowRGB = () => rgbOf(live.current.glow ?? "#D8B46E");
  let haloKey = glowRGB();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE, "255,255,255"), color: new THREE.Color(live.current.glow ?? "#D8B46E"), opacity: 0.3, ...additive(THREE) }));
  halo.scale.set(3.4, 3.4, 1);
  halo.position.z = -0.6;
  scene.add(halo);
  const back = new THREE.PointLight(live.current.glow ?? "#D8B46E", 3, 0, 0);
  back.position.set(0, 0.1, -0.9);
  scene.add(back);

  // The seam of light and the burst.
  const seamMat = new THREE.MeshBasicMaterial({ color: "#FFFFFF", opacity: 0, ...additive(THREE) });
  const seamLine = new THREE.Mesh(new THREE.PlaneGeometry(PW * 1.1, 0.014), seamMat);
  seamLine.position.set(0, SEAM, DEPTH / 2 + 0.03);
  scene.add(seamLine);
  const seamGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE, "255,255,255"), opacity: 0, ...additive(THREE) }));
  seamGlow.position.set(0, SEAM, 0.1);
  seamGlow.scale.set(1.6, 0.35, 1);
  scene.add(seamGlow);

  const N = 320;
  const pos = new Float32Array(N * 3);
  const vel: [number, number, number][] = [];
  for (let i = 0; i < N; i++) {
    const x = (r() - 0.5) * PW;
    pos.set([x, SEAM, 0.05], i * 3);
    vel.push([x * 0.9 + (r() - 0.5) * 0.6, (r() - 0.5) * 2.2, 0.3 + r() * 1.6]);
  }
  const start = pos.slice();
  const pg = new THREE.BufferGeometry();
  pg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const pm = new THREE.PointsMaterial({ size: 0.05, map: glowTexture(THREE, "255,255,255"), opacity: 0, ...additive(THREE), color: live.current.glow ?? "#FFFFFF" });
  const sparks = new THREE.Points(pg, pm);
  scene.add(sparks);

  const fit = () => {
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const aspect = s.size.w / s.size.h;
    return Math.max((PH * 1.32) / 2 / half, (PW * 1.5) / 2 / (half * aspect));
  };

  let tearAt = -1;
  let done = false;
  s.onFrame((t) => {
    const p = live.current;
    const still = s.reduced;
    if (glowRGB() !== haloKey) {
      haloKey = glowRGB();
      const c = new THREE.Color(p.glow ?? "#D8B46E");
      halo.material.color = c;
      back.color = c;
      pm.color = c;
    }
    if (p.tearing && tearAt < 0) {
      tearAt = t;
      face.transparent = gilt.transparent = sealFace.transparent = true;
    }
    const k = tearAt < 0 ? 0 : (t - tearAt) / 1.3;

    // Follow the pointer, float, and breathe the light.
    const tremble = (p.shake && !still ? 0.012 * Math.max(0, Math.sin(t * 2.4)) ** 12 : 0) + 0.03 * range(k, 0, 0.3) * (1 - range(k, 0.3, 0.4));
    pack.rotation.y = s.pointer.x * 0.5 + (still ? 0 : Math.sin(t * 0.5) * 0.14) + Math.sin(t * 61) * tremble;
    pack.rotation.x = s.pointer.y * 0.32 + (still ? 0 : Math.sin(t * 0.37) * 0.05);
    pack.rotation.z = Math.sin(t * 47) * tremble * 0.6;
    pack.position.y = still ? 0 : Math.sin(t * 1.1) * 0.03;
    key.position.x = -2 + Math.sin(t * 0.4) * 1.6;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.2);
    halo.material.opacity = (p.glow ? 0.34 + 0.16 * pulse : 0.16) * (1 - range(k, 0.6, 1));
    back.intensity = (p.glow ? 4 + 3 * pulse : 1.5) + 30 * range(k, 0.25, 0.45) * (1 - range(k, 0.45, 0.9));

    // The tear: seam lights, halves wrench apart, sparks fly, the camera leans in.
    seamLine.scale.x = ease(range(k, 0.04, 0.3));
    seamMat.opacity = range(k, 0.04, 0.16) * (1 - range(k, 0.5, 0.75));
    seamGlow.material.opacity = 0.9 * range(k, 0.1, 0.32) * (1 - range(k, 0.55, 0.9));
    seamGlow.material.color = halo.material.color;
    const sep = easeInOut(range(k, 0.28, 1));
    topH.position.set(-0.04 * sep, 0.78 * sep, 0.3 * sep);
    topH.rotation.set(-0.95 * sep, 0.15 * sep, -0.2 * sep);
    botH.position.set(0.05 * sep, -0.72 * sep, 0.15 * sep);
    botH.rotation.set(0.75 * sep, -0.1 * sep, 0.14 * sep);
    const fade = 1 - range(k, 0.62, 0.98);
    face.opacity = gilt.opacity = sealFace.opacity = fade;
    const b = range(k, 0.3, 1);
    pm.opacity = b > 0 ? 1 - b : 0;
    if (b > 0) {
      const e = ease(b) * 1.4;
      for (let i = 0; i < N; i++) {
        pos[i * 3] = start[i * 3] + vel[i][0] * e;
        pos[i * 3 + 1] = start[i * 3 + 1] + vel[i][1] * e - 0.25 * b * b;
        pos[i * 3 + 2] = start[i * 3 + 2] + vel[i][2] * e;
      }
      pg.attributes.position.needsUpdate = true;
    }
    camera.position.z = fit() - 0.5 * ease(range(k, 0.2, 1));
    // Keep the halo inside the canvas so its edge never shows.
    const vis = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z + 0.6);
    const hs = Math.min(3.4, vis * Math.min(1, s.size.w / s.size.h) * 0.85);
    halo.scale.set(hs, hs, 1);
    if (k >= 1 && !done) { done = true; p.onTorn?.(); }
  });
}
