// A live orrery (web): Mercury to Saturn at their real positions today
// (astronomy-engine), then time runs forward at three days a second. Round it,
// the zodiac as an engraved dial: 360 ticks and the twelve glyphs.
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import * as Astronomy from "astronomy-engine";
import type * as T from "three";
import { Text } from "@/components/text";
import { useReducedMotion } from "@/components/ui";
import { C, F } from "@/lib/theme";
import { additive, createStage, ease, glowTexture, range, type Stage, type Three } from "./stage";

const PLANETS = [
  { name: "Mercury", a: 0.39, r: 0.026 },
  { name: "Venus", a: 0.72, r: 0.036 },
  { name: "Earth", a: 1, r: 0.038 },
  { name: "Mars", a: 1.52, r: 0.03 },
  { name: "Jupiter", a: 5.2, r: 0.07 },
  { name: "Saturn", a: 9.54, r: 0.06 },
] as const;
const GLYPHS = ["♈︎", "♉︎", "♊︎", "♋︎", "♌︎", "♍︎", "♎︎", "♏︎", "♐︎", "♑︎", "♒︎", "♓︎"];
const DAYS_PER_SECOND = 3;
const orbit = (a: number) => 0.3 + 0.55 * Math.sqrt(a);
const RING = 2.12;

function lonNow(name: string, t: Date) {
  return Astronomy.Ecliptic(Astronomy.HelioVector(Astronomy.Body[name as keyof typeof Astronomy.Body], t)).elon;
}

export function Orrery({ height }: { height: number }) {
  const host = useRef<unknown>(null);
  const reduced = useReducedMotion();
  const [when, setWhen] = useState(() => ({ d: new Date(), live: true }));
  useEffect(() => {
    const el = host.current as HTMLElement | null;
    if (!el) return;
    let stage: Stage | null = null;
    let dead = false;
    (async () => {
      const s = await createStage(el, { fov: 32, reduced, env: true });
      if (!s || dead) { s?.dispose(); return; }
      stage = s;
      build(s, (d) => { if (!dead) setWhen({ d, live: Math.abs(d.getTime() - Date.now()) < 36e5 }); });
    })();
    return () => { dead = true; stage?.dispose(); };
  }, [reduced]);
  return (
    <View style={{ width: "100%", height }}>
      <View ref={host as never} style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} accessibilityRole="image" accessibilityLabel="The planets where they are today, running forward in time" />
      <Text style={{ position: "absolute", left: 0, bottom: 0, color: C.faint, fontSize: 10.5, fontFamily: F.mono, letterSpacing: 1 }}>
        {when.live ? "LIVE · " : `+${DAYS_PER_SECOND}D/S · `}{when.d.toISOString().slice(0, 10)} · HELIOCENTRIC
      </Text>
    </View>
  );
}

function label(THREE: Three, text: string, size: number, color: string) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = color;
  g.font = `${size}px ${F.mono}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  sp.scale.set(0.56, 0.14, 1);
  return sp;
}

function build(s: Stage, onTime: (d: Date) => void) {
  const { THREE, scene, camera } = s;
  const ink = new THREE.Color(C.ink);
  const sys = new THREE.Group();
  scene.add(sys);

  // The Sun: a small hot core and a wide soft glow.
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.09, 48, 24), new THREE.MeshBasicMaterial({ color: "#FFF4E0" }));
  sys.add(sun);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(THREE, "255,226,180"), opacity: 0.85, ...additive(THREE) }));
  glow.scale.set(1.1, 1.1, 1);
  sys.add(glow);
  const light = new THREE.PointLight("#FFF1DC", 6, 0, 0.6);
  sys.add(light);

  // Orbits as hairlines; planets as small polished spheres with name tags.
  const line = (pts: T.Vector3[], opacity: number, loop = true) => {
    const g = new THREE.BufferGeometry().setFromPoints(pts);
    const m = new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity });
    return loop ? new THREE.LineLoop(g, m) : new THREE.LineSegments(g, m);
  };
  const bodies = PLANETS.map((pl) => {
    const R = orbit(pl.a);
    const pts = Array.from({ length: 160 }, (_, i) => { const a = (i / 160) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * R, 0, -Math.sin(a) * R); });
    sys.add(line(pts, pl.name === "Earth" ? 0.32 : 0.14));
    const mat = new THREE.MeshPhysicalMaterial({
      color: pl.name === "Earth" ? "#9FB9D9" : pl.name === "Mars" ? "#C98A6E" : pl.name === "Jupiter" ? "#D8C3A0" : "#D9D6CE",
      roughness: 0.5, metalness: 0.1, clearcoat: 0.5,
    });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(pl.r, 32, 16), mat);
    sys.add(mesh);
    if (pl.name === "Saturn") {
      const ring = new THREE.Mesh(new THREE.RingGeometry(pl.r * 1.4, pl.r * 2.2, 64), new THREE.MeshBasicMaterial({ color: "#D9D6CE", transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
      ring.rotation.x = Math.PI / 2.4;
      mesh.add(ring);
    }
    const tag = label(THREE, pl.name.toUpperCase(), 21, pl.name === "Earth" ? "#E5533D" : "rgba(236,234,228,0.55)");
    sys.add(tag);
    return { ...pl, R, mesh, tag };
  });

  // The zodiac dial: 360 ticks, longer every 10°, longest every 30°, and the glyphs.
  const ticks: T.Vector3[] = [];
  for (let d = 0; d < 360; d++) {
    const a = THREE.MathUtils.degToRad(d);
    const len = d % 30 === 0 ? 0.16 : d % 10 === 0 ? 0.08 : 0.04;
    ticks.push(new THREE.Vector3(Math.cos(a) * RING, 0, -Math.sin(a) * RING), new THREE.Vector3(Math.cos(a) * (RING + len), 0, -Math.sin(a) * (RING + len)));
  }
  sys.add(line(ticks, 0.3, false));
  sys.add(line(Array.from({ length: 240 }, (_, i) => { const a = (i / 240) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * RING, 0, -Math.sin(a) * RING); }), 0.25));
  GLYPHS.forEach((gl, i) => {
    const a = THREE.MathUtils.degToRad(i * 30 + 15);
    const sp = label(THREE, gl, 40, "rgba(236,234,228,0.8)");
    sp.scale.set(0.8, 0.2, 1);
    sp.position.set(Math.cos(a) * (RING + 0.34), 0, -Math.sin(a) * (RING + 0.34));
    sys.add(sp);
  });

  const t0 = Date.now();
  let shown = 0;
  let born = -1;
  const place = (d: Date) => {
    for (const b of bodies) {
      const a = THREE.MathUtils.degToRad(lonNow(b.name, d));
      b.mesh.position.set(Math.cos(a) * b.R, 0, -Math.sin(a) * b.R);
      b.tag.position.set(b.mesh.position.x, 0.12, b.mesh.position.z);
    }
  };
  place(new Date(t0));

  s.onFrame((t) => {
    if (born < 0) born = t;
    const age = t - born;
    // Time starts running two seconds in, once the eye has found today's sky.
    const run = s.reduced ? 0 : Math.max(0, age - 2);
    const d = new Date(t0 + run * DAYS_PER_SECOND * 864e5);
    place(d);
    if (t - shown > 0.25) { shown = t; onTime(d); }
    const intro = ease(range(age, 0, 2.2));
    const tilt = 0.5 + 0.12 * intro + s.pointer.y * 0.08;
    const aspect = s.size.w / s.size.h;
    const fitDist = 2.75 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect);
    const dist = Math.max(5.8, fitDist) + 1.1 * (1 - intro);
    camera.position.set(Math.sin(s.pointer.x * 0.2) * dist * 0.3, Math.sin(tilt) * dist, Math.cos(tilt) * dist);
    camera.lookAt(0, -0.15, 0);
    sys.rotation.y = s.reduced ? 0 : age * 0.02 + s.pointer.x * 0.15;
    glow.material.opacity = 0.75 + 0.1 * Math.sin(t * 1.7);
  });
}
