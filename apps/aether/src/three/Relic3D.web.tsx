// The relic (web): a one-of-a-kind object generated from the pull's seed, so no
// two pulls look the same. Glass crystal for Common, steel prism for Rare,
// iridescent knots for Epic and gold knots with orbit rings for Legend.
import { useEffect, useRef } from "react";
import { View } from "react-native";
import type * as T from "three";
import type { Rarity } from "@/lib/gacha";
import { RARITY_COLOR } from "@/lib/gacha";
import { useReducedMotion } from "@/components/ui";
import { additive, createStage, ease, glowTexture, range, rng, type Stage, type Three } from "./stage";

export function Relic3D({ seed, rarity, height }: { seed: string; rarity: Rarity; height: number }) {
  const host = useRef<unknown>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = host.current as HTMLElement | null;
    if (!el) return;
    let stage: Stage | null = null;
    let dead = false;
    (async () => {
      const s = await createStage(el, { fov: 30, z: 4, reduced });
      if (!s || dead) { s?.dispose(); return; }
      stage = s;
      build(s, seed, rarity);
    })();
    return () => { dead = true; stage?.dispose(); };
  }, [seed, rarity, reduced]);
  return <View ref={host as never} style={{ width: "100%", height, position: "relative" }} accessibilityRole="image" accessibilityLabel={`${rarity} relic, unique to this pull`} />;
}

/** Turn the seed's hex into a number stream. */
function seedRng(hex: string) {
  let h = 2166136261;
  for (let i = 0; i < hex.length; i++) { h ^= hex.charCodeAt(i); h = Math.imul(h, 16777619); }
  return rng(h);
}

function relicGeometry(THREE: Three, rarity: Rarity, r: () => number): T.BufferGeometry {
  if (rarity === "Common") {
    // A cut crystal: an icosahedron with every vertex nudged by the seed.
    const g = new THREE.IcosahedronGeometry(0.62, 1);
    const p = g.attributes.position as T.BufferAttribute;
    const seen = new Map<string, number>();
    for (let i = 0; i < p.count; i++) {
      const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!seen.has(k)) seen.set(k, 0.82 + r() * 0.36);
      const f = seen.get(k)!;
      p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 1.18, p.getZ(i) * f);
    }
    g.computeVertexNormals();
    return g;
  }
  if (rarity === "Rare") {
    // A twisted prism of polished steel.
    const sides = 5 + Math.floor(r() * 3);
    const g = new THREE.CylinderGeometry(0.42, 0.42, 1.3, sides, 24, false);
    const p = g.attributes.position as T.BufferAttribute;
    const twist = 1.2 + r() * 1.6;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i), a = y * twist;
      const x = p.getX(i), z = p.getZ(i);
      const taper = 1 - Math.abs(y) * 0.45;
      p.setXYZ(i, (x * Math.cos(a) - z * Math.sin(a)) * taper, y, (x * Math.sin(a) + z * Math.cos(a)) * taper);
    }
    g.computeVertexNormals();
    return g;
  }
  const pairs: [number, number][] = rarity === "Legend" ? [[3, 7], [5, 8], [4, 9], [7, 10]] : [[2, 3], [3, 4], [2, 5], [3, 5]];
  const [pp, qq] = pairs[Math.floor(r() * pairs.length)];
  return new THREE.TorusKnotGeometry(0.5, rarity === "Legend" ? 0.09 : 0.13 + r() * 0.04, 360, 40, pp, qq);
}

function build(s: Stage, seed: string, rarity: Rarity) {
  const { THREE, scene, camera } = s;
  const r = seedRng(seed);
  const color = new THREE.Color(RARITY_COLOR[rarity]);

  const mat = rarity === "Common"
    ? new THREE.MeshPhysicalMaterial({ color: "#D9DCE3", metalness: 1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.25, iridescenceIOR: 1.3, flatShading: true })
    : rarity === "Rare"
      ? new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, flatShading: true })
      : new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness: rarity === "Legend" ? 0.18 : 0.12, iridescence: 1, iridescenceIOR: 1.25 + r() * 0.4, iridescenceThicknessRange: [120, 700], clearcoat: 0.6 });
  const relic = new THREE.Mesh(relicGeometry(THREE, rarity, r), mat);
  const spinAxis = new THREE.Vector3(r() - 0.5, 1, r() - 0.5).normalize();
  const group = new THREE.Group();
  group.add(relic);
  scene.add(group);

  // Orbit rings for Legend; an engraved dial for all.
  const rings: T.Mesh[] = [];
  if (rarity === "Legend") {
    const gold = new THREE.MeshPhysicalMaterial({ color: "#E9C77F", metalness: 1, roughness: 0.22 });
    for (let i = 0; i < 2; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95 + i * 0.16, 0.008, 12, 200), gold);
      ring.rotation.set(Math.PI / 2 + (r() - 0.5) * 0.9, (r() - 0.5) * 0.9, 0);
      group.add(ring);
      rings.push(ring);
    }
  }
  const dialPts: number[] = [];
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2, r0 = 1.28, r1 = i % 10 === 0 ? 1.36 : 1.31;
    dialPts.push(Math.cos(a) * r0, Math.sin(a) * r0, 0, Math.cos(a) * r1, Math.sin(a) * r1, 0);
  }
  const dialGeo = new THREE.BufferGeometry();
  dialGeo.setAttribute("position", new THREE.Float32BufferAttribute(dialPts, 3));
  const dialMat = new THREE.LineBasicMaterial({ color: "#ECEAE4", transparent: true, opacity: 0 });
  const dial = new THREE.LineSegments(dialGeo, dialMat);
  scene.add(dial);

  // Dust in a slow disc.
  const N = rarity === "Legend" ? 520 : rarity === "Epic" ? 380 : 240;
  const dust = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = r() * Math.PI * 2, d = 0.9 + r() * 0.9;
    dust.set([Math.cos(a) * d, (r() - 0.5) * 0.25, Math.sin(a) * d], i * 3);
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute("position", new THREE.BufferAttribute(dust, 3));
  const dm = new THREE.PointsMaterial({ size: 0.028, map: glowTexture(THREE, "255,255,255"), color, opacity: 0, ...additive(THREE) });
  const disc = new THREE.Points(dg, dm);
  disc.rotation.x = 0.35;
  scene.add(disc);

  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE, "255,255,255"), color, opacity: 0, ...additive(THREE) }));
  halo.scale.set(3.2, 3.2, 1);
  halo.position.z = -1;
  scene.add(halo);

  const key = new THREE.DirectionalLight("#FFF1DE", 2.4);
  key.position.set(-2, 3, 3);
  scene.add(key);
  const rim = new THREE.PointLight(color, 14, 0, 0);
  rim.position.set(1.2, -0.6, -1.6);
  scene.add(rim);
  scene.environmentIntensity = 0.9;
  camera.position.z = 4.1;

  let born = -1;
  const q = new THREE.Quaternion();
  s.onFrame((t, dt) => {
    if (born < 0) born = t;
    const k = s.reduced ? 1 : (t - born) / 1.6;
    // Rises out of nothing with a spin, then settles into a slow turn.
    const grow = ease(range(k, 0, 1));
    const over = 1 + 0.08 * Math.sin(range(k, 0.4, 1) * Math.PI);
    group.scale.setScalar(Math.max(0.001, grow * over));
    q.setFromAxisAngle(spinAxis, dt * (s.reduced ? 0 : 0.5 + 5 * (1 - grow)));
    relic.quaternion.premultiply(q);
    group.rotation.y = s.pointer.x * 0.45;
    group.rotation.x = s.pointer.y * 0.3;
    for (const [i, ring] of rings.entries()) ring.rotation.z += dt * (i ? -0.3 : 0.22);
    disc.rotation.y += dt * 0.08;
    dm.opacity = 0.85 * range(k, 0.3, 1);
    dialMat.opacity = 0.22 * range(k, 0.5, 1);
    dial.rotation.z -= dt * 0.03;
    halo.material.opacity = (0.22 + 0.06 * Math.sin(t * 2)) * grow;
    const vis = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (camera.position.z + 1);
    const hs = Math.min(3.2, vis * Math.min(1, s.size.w / s.size.h) * 0.8);
    halo.scale.set(hs, hs, 1);
    camera.position.z = Math.max(4.1, 1.75 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, s.size.w / s.size.h)));
    key.position.x = -2 + Math.sin(t * 0.35) * 1.5;
  });
}
