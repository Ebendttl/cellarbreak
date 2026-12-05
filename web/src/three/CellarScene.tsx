// The cellar: one persistent canvas behind the Title and Cellar screens.
// Composed, not scattered: casks (the levels) lie on oak racks along both side
// walls, the table is the lit centrepiece and the Barkeep gnome stands beside it.
//
// Performance (Gate 4 feedback): frameloop="demand" so an idle cellar renders
// nothing; shadows are baked once after load; DPR capped at 1.5; the cask racks
// are one instanced mesh. The candle flicker and dust are a CSS layer on top
// (CellarAtmosphere), so they cost no WebGL frames.
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import { EffectComposer, Vignette, Bloom } from '@react-three/postprocessing';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as THREE from 'three';
import { LEVELS } from '../config';
import { Painterly } from './Painterly';
import { reached, useOpening } from '../ui/coldOpen';
import { useStore } from '../state/store';

const M = (id: string) => `/assets/models/${id}.glb`;
const load = (id: string) => useGLTF(M(id), true, true, l => l.setMeshoptDecoder(MeshoptDecoder));

/** A radial falloff, so the tapped-cask glow has no edges. */
const halo = (() => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
export type CellarMode = 'title' | 'cellar' | 'cask';
type Props = {
  mode: CellarMode;
  lit: Set<string>;
  focus?: string;
  onSelect?(slug: string): void;
  onHover?(slug: string | null): void;
  debug?: boolean;
};

// Camera stations: title at the cellar door, cellar overlooking table and racks.
const STATIONS: Record<CellarMode, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  title: { pos: new THREE.Vector3(0.4, 1.45, 8.2), look: new THREE.Vector3(0, 1.15, -0.5) },
  // shifted right of centre so the room composes left of the cask ledger panel
  cellar: { pos: new THREE.Vector3(1.35, 2.3, 5.6), look: new THREE.Vector3(1.05, 1.05, -1.4) },
  cask: { pos: new THREE.Vector3(1.35, 2.3, 5.6), look: new THREE.Vector3(1.05, 1.05, -1.4) },
};
// Where the cold open starts: back in the doorway, looking down the cellar.
const DOOR = { pos: new THREE.Vector3(0.2, 1.7, 12.8), look: new THREE.Vector3(0, 1.2, -0.5) };

const RACK_Z = -3.1;
/** Cask slot for level n: a two-tier rack along the back wall, four casks per tier. */
export function caskSlot(order: number): THREE.Vector3 {
  const col = order % 4, tier = order < 4 ? 1 : 0;
  return new THREE.Vector3(-2.4 + col * 1.6, 0.62 + tier * 1.08, RACK_Z);
}

/** Uniformly scales an object so its height is h and stands it on y=0. */
function normalize(obj: THREE.Object3D, h: number) {
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const s = h / size.y;
  obj.scale.setScalar(s);
  const box2 = new THREE.Box3().setFromObject(obj);
  obj.position.y -= box2.min.y;
  return obj;
}

function Prop({ id, height, position, rotation = 0 }: { id: string; height: number; position: [number, number, number]; rotation?: number }) {
  const { scene } = load(id);
  const obj = useMemo(() => {
    const c = normalize(scene.clone(true), height);
    c.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    return c;
  }, [scene, height]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <primitive object={obj} />
    </group>
  );
}

/** Mounts only once everything in its Suspense boundary has loaded. */
function Ready() {
  useEffect(() => { useStore.setState({ sceneReady: true }); }, []);
  return null;
}

/** The Barkeep gnome. On the title screen he turns to look up at the camera. */
function Barkeep3D({ mode }: { mode: CellarMode }) {
  const ref = useRef<THREE.Group>(null);
  const invalidate = useThree(s => s.invalidate);
  const beat = useOpening(s => s.beat);
  const facing = mode === 'title' && reached(beat, 'look');
  useEffect(() => { invalidate(); }, [facing, invalidate]);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const ry = facing ? -0.1 : -0.6, rx = facing ? -0.07 : 0;
    const k = 1 - Math.pow(0.02, dt);
    g.rotation.y += (ry - g.rotation.y) * k;
    g.rotation.x += (rx - g.rotation.x) * k;
    if (Math.abs(ry - g.rotation.y) + Math.abs(rx - g.rotation.x) > 0.002) invalidate();
  });
  return (
    <group ref={ref} position={[1.15, 0, 0.75]} rotation={[0, mode === 'title' && beat === 'done' ? -0.1 : -0.6, 0]}>
      <Prop id="garden_gnome" height={1.05} position={[0, 0, 0]} />
    </group>
  );
}

function Surfaces() {
  const [floorMap, floorNor] = useTexture(['/assets/textures/oak_wood_planks_diff_1k.webp', '/assets/textures/oak_wood_planks_nor_gl_1k.webp']);
  const [brick, brickNor] = useTexture(['/assets/textures/castle_brick_07_diff_1k.webp', '/assets/textures/castle_brick_07_nor_gl_1k.webp']);
  useLayoutEffect(() => {
    for (const t of [floorMap, floorNor]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); }
    for (const t of [brick, brickNor]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1.6); }
    floorMap.colorSpace = brick.colorSpace = THREE.SRGBColorSpace;
  }, [floorMap, floorNor, brick, brickNor]);
  const wall = <meshStandardMaterial map={brick} normalMap={brickNor} color="#8a7460" roughness={0.95} />;
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial map={floorMap} normalMap={floorNor} color="#7a5a40" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.5, -4]} receiveShadow><planeGeometry args={[12, 5]} />{wall}</mesh>
      <mesh position={[-6, 2.5, 0]} rotation-y={Math.PI / 2} receiveShadow><planeGeometry args={[12, 5]} />{wall}</mesh>
      <mesh position={[6, 2.5, 0]} rotation-y={-Math.PI / 2} receiveShadow><planeGeometry args={[12, 5]} />{wall}</mesh>
    </group>
  );
}

/** The oak rack along the back wall: two shelves of beams on posts. */
function Rack() {
  const [map] = useTexture(['/assets/textures/oak_wood_planks_diff_1k.webp']);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map, color: '#6a4a30', roughness: 0.85 }), [map]);
  const beams: [number, number, number, number, number, number][] = [];
  // shelf rails (front and back) under each tier, posts at both ends and between pairs
  for (const y of [0.14, 1.22]) for (const dz of [-0.36, 0.36]) beams.push([0, y, RACK_Z + dz, 6.8, 0.1, 0.12]);
  for (const x of [-3.3, -0.0, 3.3]) for (const dz of [-0.36, 0.36]) beams.push([x, 1.1, RACK_Z + dz, 0.14, 2.2, 0.14]);
  return (
    <group>
      {beams.map((b, i) => (
        <mesh key={i} position={[b[0], b[1], b[2]]} material={mat} castShadow receiveShadow>
          <boxGeometry args={[b[3], b[4], b[5]]} />
        </mesh>
      ))}
    </group>
  );
}

/** All eight level casks as one instanced mesh, lying on their sides on the racks. */
function Casks({ lit, focus, onSelect, onHover }: Pick<Props, 'lit' | 'focus' | 'onSelect' | 'onHover'>) {
  const { scene } = load('wine_barrel_01');
  const invalidate = useThree(s => s.invalidate);
  const [hover, setHover] = useState<number | null>(null);
  const { geometry, material, scale } = useMemo(() => {
    let mesh: THREE.Mesh | undefined;
    scene.traverse(o => { if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh; });
    const g = mesh!.geometry.clone();
    g.computeBoundingBox();
    const size = g.boundingBox!.getSize(new THREE.Vector3());
    g.center();
    const m = (mesh!.material as THREE.MeshStandardMaterial).clone();
    return { geometry: g, material: m, scale: 0.92 / size.y };
  }, [scene]);
  const ref = useRef<THREE.InstancedMesh>(null);
  // Per-cask spring state: lift (0..1) and its velocity. Hover anticipation.
  const spring = useRef(LEVELS.map(() => ({ x: 0, v: 0 })));

  const place = (im: THREE.InstancedMesh) => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    LEVELS.forEach((l, i) => {
      const k = spring.current[i].x;
      p.copy(caskSlot(l.order)).add(new THREE.Vector3(0, 0.06 * k, 0.12 * k));
      q.setFromEuler(new THREE.Euler(Math.PI / 2 - 0.12 * k, 0, 0.04 * k)); // on its side, rocking toward the room
      s.setScalar(scale * (1 + 0.05 * k));
      m.compose(p, q, s);
      im.setMatrixAt(i, m);
    });
    im.instanceMatrix.needsUpdate = true;
  };

  useLayoutEffect(() => {
    const im = ref.current!;
    LEVELS.forEach((l, i) => {
      const solved = lit.has(l.slug);
      im.setColorAt(i, new THREE.Color(solved ? '#ffe2b0' : hover === i || focus === l.slug ? '#ffffff' : '#c8b49c'));
    });
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    place(im);
    invalidate();
  }, [lit, hover, focus, scale, invalidate]); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((_, dt) => {
    const im = ref.current;
    if (!im) return;
    let moving = false;
    spring.current.forEach((sp, i) => {
      const target = hover === i || focus === LEVELS[i].slug ? 1 : 0;
      // stiffness 420, damping 26 (DESIGN.md tactile spring), unit mass
      const a = 420 * (target - sp.x) - 26 * sp.v;
      sp.v += a * Math.min(dt, 1 / 30);
      sp.x += sp.v * Math.min(dt, 1 / 30);
      if (Math.abs(target - sp.x) > 0.001 || Math.abs(sp.v) > 0.001) moving = true;
    });
    place(im);
    if (moving) invalidate();
  });

  const pick = (e: ThreeEvent<PointerEvent>) => (e.instanceId !== undefined ? e.instanceId : null);
  return (
    <>
      <instancedMesh ref={ref} args={[geometry, material, LEVELS.length]} castShadow receiveShadow
        onPointerMove={e => { e.stopPropagation(); const i = pick(e); if (i !== hover) { setHover(i); onHover?.(i === null ? null : LEVELS[i].slug); document.body.style.cursor = 'pointer'; } }}
        onPointerOut={() => { setHover(null); onHover?.(null); document.body.style.cursor = ''; }}
        onClick={e => { e.stopPropagation(); const i = e.instanceId; if (i !== undefined) onSelect?.(LEVELS[i].slug); }} />
      {/* a soft warm glow on the brick behind every tapped cask */}
      {LEVELS.filter(l => lit.has(l.slug)).map(l => {
        const p = caskSlot(l.order);
        return (
          <mesh key={l.slug} position={[p.x, p.y, p.z - 0.55]}>
            <planeGeometry args={[1.8, 1.8]} />
            <meshBasicMaterial map={halo} color="#ffb347" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
          </mesh>
        );
      })}
    </>
  );
}

/** The candle: an unshadowed point light for the room, a soft spot for baked shadows. */
function Lights() {
  const spot = useRef<THREE.SpotLight>(null);
  useEffect(() => { spot.current?.target.position.set(0, 0, 0); spot.current?.target.updateMatrixWorld(); }, []);
  return (
    <>
      <hemisphereLight args={['#ffb870', '#2a1a10', 0.42]} />
      <pointLight position={[0.15, 1.35, 0.15]} color="#ffb85c" intensity={10} distance={10} decay={1.6} />
      <spotLight ref={spot} position={[0.3, 3.4, 0.9]} angle={1.15} penumbra={1} intensity={16} color="#ffb85c" distance={11} decay={1.5}
        castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} />
      {/* faint warm bounce off the side walls so racks and stone read in the dark */}
      <pointLight position={[-2.4, 2.6, -1.6]} color="#c98a4a" intensity={3.2} distance={5.5} decay={1.7} />
      <pointLight position={[2.4, 2.6, -1.6]} color="#c98a4a" intensity={3.2} distance={5.5} decay={1.7} />
    </>
  );
}

/** Renders the shadow map once, after everything inside Suspense has loaded. */
function BakeShadows() {
  const gl = useThree(s => s.gl);
  const invalidate = useThree(s => s.invalidate);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, invalidate]);
  return null;
}

/** Moves the camera between stations, rendering only while it moves. */
function Rig({ mode, focus }: { mode: CellarMode; focus?: string }) {
  const camera = useThree(s => s.camera);
  const invalidate = useThree(s => s.invalidate);
  const beat = useOpening(s => s.beat);
  const snapped = useOpening(s => s.snapped);
  const look = useRef((beat === 'done' ? STATIONS.title : DOOR).look.clone());
  const intro = mode === 'title' && beat !== 'done';
  const target = useMemo(() => {
    if (mode === 'title' && !reached(beat, 'bloom')) return DOOR;
    if (mode === 'cask' && focus) {
      const l = LEVELS.find(x => x.slug === focus);
      if (l) {
        const p = caskSlot(l.order);
        return { pos: new THREE.Vector3(p.x * 0.7, p.y + 0.35, p.z + 2.6), look: p.clone() };
      }
    }
    return STATIONS[mode];
  }, [mode, focus, beat]);
  useEffect(() => { invalidate(); }, [target, invalidate]);
  useEffect(() => { // a skipped cold open jumps straight to the final frame
    if (!snapped) return;
    camera.position.copy(STATIONS.title.pos); look.current.copy(STATIONS.title.look); camera.lookAt(look.current); invalidate();
  }, [snapped, camera, invalidate]);
  useFrame((_, dt) => {
    // the cold open's dolly is slow; every other move is quick
    const k = 1 - Math.pow(intro ? 0.42 : 0.0018, dt);
    camera.position.lerp(target.pos, k);
    look.current.lerp(target.look, k);
    camera.lookAt(look.current);
    if (camera.position.distanceTo(target.pos) > 0.002 || look.current.distanceTo(target.look) > 0.002) invalidate();
  });
  return null;
}

/** Triangles actually in the scene graph (instances counted), independent of passes. */
function sceneTriangles(root: THREE.Object3D) {
  let tris = 0;
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const g = m.geometry;
    const per = (g.index ? g.index.count : g.attributes.position.count) / 3;
    tris += per * ((o as THREE.InstancedMesh).isInstancedMesh ? (o as THREE.InstancedMesh).count : 1);
  });
  return tris;
}

function Debug() {
  const gl = useThree(s => s.gl);
  const scene = useThree(s => s.scene);
  const [txt, setTxt] = useState('');
  const frames = useRef({ n: 0, t: performance.now() });
  // The composer makes several render calls per frame; accumulate them, and
  // read the previous frame's totals at the start of the next one.
  useEffect(() => { gl.info.autoReset = false; return () => { gl.info.autoReset = true; }; }, [gl]);
  useFrame(() => {
    const calls = gl.info.render.calls;
    gl.info.reset();
    frames.current.n++;
    const now = performance.now();
    if (now - frames.current.t > 1000) {
      const n = frames.current.n;
      setTxt(`3D: ${n} frames rendered in the last second ${n >= 20 ? '(moving: this is the 3D frame rate)' : '(idle: renders only on change)'}; ${calls} draw calls; ${(sceneTriangles(scene) / 1000).toFixed(0)}k triangles`);
      frames.current = { n: 0, t: now };
    }
  });
  useEffect(() => { document.getElementById('cellar-debug')?.replaceChildren(txt); }, [txt]);
  return null;
}

export function CellarScene(props: Props) {
  return (
    <Canvas className="cellar-canvas" frameloop="demand" dpr={[1, 1.5]} shadows
      camera={{ position: (props.mode === 'title' && useOpening.getState().beat !== 'done' ? DOOR : STATIONS.title).pos.toArray(), fov: 46, near: 0.1, far: 40 }}
      gl={{ antialias: false, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, powerPreference: 'high-performance' }}
      onPointerMissed={() => props.onHover?.(null)}>
      <color attach="background" args={['#0c0a08']} />
      <fog attach="fog" args={['#0c0a08', 7, 16]} />
      <Lights />
      <Rig mode={props.mode} focus={props.focus} />
      <Suspense fallback={null}>
        <Surfaces />
        <Rack />
        <Casks lit={props.lit} focus={props.focus} onSelect={props.onSelect} onHover={props.onHover} />
        <Prop id="round_wooden_table_01" height={0.78} position={[0, 0, 0.4]} />
        <Prop id="wooden_candlestick" height={0.34} position={[0.12, 0.78, 0.5]} />
        <Prop id="wine_bottles_01" height={0.3} position={[-0.32, 0.78, 0.25]} rotation={0.5} />
        <Barkeep3D mode={props.mode} />
        <Prop id="wooden_stool_02" height={0.48} position={[-1.05, 0, 0.2]} rotation={0.3} />
        <Prop id="wooden_lantern_01" height={0.42} position={[-4.1, 0.62, -2.2]} rotation={0.6} />
        <Prop id="wooden_crate_01" height={0.62} position={[-4.1, 0, -2.2]} rotation={0.4} />
        <Prop id="wooden_crate_02" height={0.5} position={[-4.6, 0, -1.2]} rotation={-0.2} />
        <Prop id="treasure_chest" height={0.55} position={[3.9, 0, -1.6]} rotation={-0.5} />
        <Prop id="wooden_bucket_01" height={0.36} position={[3.4, 0, -0.5]} />
        <BakeShadows />
        <Ready />
      </Suspense>
      <EffectComposer multisampling={0}>
        <Painterly radius={2} />
        <Bloom intensity={0.35} luminanceThreshold={0.72} luminanceSmoothing={0.2} mipmapBlur />
        <Vignette offset={0.25} darkness={0.75} />
      </EffectComposer>
      {props.debug && <Debug />}
    </Canvas>
  );
}

/** The candle flicker and dust motes, as CSS over the canvas: zero GPU frames. */
export function CellarAtmosphere() {
  return (
    <div className="cellar-atmo" aria-hidden="true">
      <div className="flicker" />
      {Array.from({ length: 18 }, (_, i) => <span key={i} className="mote" style={{ ['--i' as string]: i }} />)}
    </div>
  );
}
