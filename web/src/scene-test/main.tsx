// Gate 4 test scene: every optimized prop in one candle-lit cellar, with a
// frame-rate, draw-call and triangle readout. Not the game; a load and perf probe.
import { StrictMode, Suspense, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useGLTF, useTexture, OrbitControls } from '@react-three/drei';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as THREE from 'three';

const M = (id: string) => `/assets/models/${id}.glb`;

function Prop({ id, position, rotation = 0, scale = 1 }: { id: string; position: [number, number, number]; rotation?: number; scale?: number }) {
  const { scene } = useGLTF(M(id), true, true, loader => loader.setMeshoptDecoder(MeshoptDecoder));
  const clone = scene.clone(true);
  clone.traverse(o => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return <primitive object={clone} position={position} rotation={[0, rotation, 0]} scale={scale} />;
}

function Floor() {
  const [map, normalMap, arm] = useTexture([
    '/assets/textures/oak_wood_planks_diff_1k.webp',
    '/assets/textures/oak_wood_planks_nor_gl_1k.webp',
    '/assets/textures/oak_wood_planks_arm_1k.webp',
  ]);
  for (const t of [map, normalMap, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); }
  map.colorSpace = THREE.SRGBColorSpace;
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[14, 14]} />
      <meshStandardMaterial map={map} normalMap={normalMap} roughnessMap={arm} aoMap={arm} color="#8a6a4e" />
    </mesh>
  );
}

function Wall() {
  const [map, normalMap] = useTexture(['/assets/textures/castle_brick_07_diff_1k.webp', '/assets/textures/castle_brick_07_nor_gl_1k.webp']);
  for (const t of [map, normalMap]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 2); }
  map.colorSpace = THREE.SRGBColorSpace;
  return (
    <mesh position={[0, 2.5, -3.5]} receiveShadow>
      <planeGeometry args={[14, 5]} />
      <meshStandardMaterial map={map} normalMap={normalMap} color="#6b5a4a" />
    </mesh>
  );
}

// One warm candle that breathes; the only real light in the room.
function Candle() {
  const light = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (light.current) light.current.intensity = 9 + Math.sin(t * 7.3) * 0.7 + Math.sin(t * 13.1) * 0.4;
  });
  // The flame lights the room (no shadow); a soft spot from the same point casts the
  // shadows. A point-light shadow would redraw the scene into 6 cube faces per frame.
  return (
    <>
      <pointLight ref={light} position={[0.2, 1.35, 0.6]} color="#ffb85c" distance={9} decay={1.6} />
      <spotLight position={[0.2, 3.2, 0.9]} angle={1.1} penumbra={1} intensity={14} color="#ffb85c" distance={10} decay={1.6}
        castShadow shadow-mapSize={[1024, 1024]} shadow-bias={-0.0004} target-position={[0, 0, 0]} />
    </>
  );
}

type Stats = { fps: number; calls: number; tris: number; ms: number };
function Probe({ onStats }: { onStats: (s: Stats) => void }) {
  const { gl } = useThree();
  const acc = useRef({ frames: 0, t0: performance.now() });
  useFrame(() => {
    const a = acc.current;
    a.frames++;
    const now = performance.now();
    if (now - a.t0 >= 1000) {
      const s = { fps: Math.round((a.frames * 1000) / (now - a.t0)), calls: gl.info.render.calls, tris: gl.info.render.triangles, ms: Math.round(now - start) };
      onStats(s);
      (window as unknown as { __sceneStats: Stats }).__sceneStats = s;
      a.frames = 0; a.t0 = now;
    }
  });
  return null;
}
const start = performance.now();

function App() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { document.title = ready ? 'Scene test: loaded' : 'Scene test: loading'; }, [ready]);
  return (
    <>
      <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 2.1, 5.2], fov: 42 }} gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.1 }}>
        <color attach="background" args={['#0c0a08']} />
        <fog attach="fog" args={['#0c0a08', 5, 12]} />
        <ambientLight intensity={0.06} color="#ffcf7a" />
        <Candle />
        <Suspense fallback={null}>
          <Floor />
          <Wall />
          <Prop id="round_wooden_table_01" position={[0, 0, 0.4]} />
          <Prop id="wooden_candlestick" position={[0.2, 0.75, 0.6]} />
          <Prop id="wine_barrel_01" position={[-1.9, 0, -0.6]} rotation={0.4} />
          <Prop id="wooden_barrels_01" position={[2.6, 0, -2.4]} rotation={-0.3} />
          <Prop id="treasure_chest" position={[1.6, 0, 0.9]} rotation={-0.6} scale={0.8} />
          <Prop id="wooden_lantern_01" position={[-0.6, 0.75, 0.2]} rotation={0.8} />
          <Prop id="garden_gnome" position={[-1.0, 0, 1.4]} rotation={0.5} />
          <Prop id="wooden_stool_02" position={[0.9, 0, 1.6]} />
          <Prop id="wooden_crate_01" position={[-3.0, 0, -2.4]} />
          <Prop id="wooden_crate_02" position={[-2.8, 0.55, -2.5]} rotation={0.3} />
          <Prop id="wooden_bucket_01" position={[2.2, 0, 1.9]} />
          <Prop id="wine_bottles_01" position={[0.55, 0.75, 0.2]} />
          <Loaded onReady={() => setReady(true)} />
        </Suspense>
        <Probe onStats={setStats} />
        <OrbitControls target={[0, 0.7, 0]} enablePan={false} maxPolarAngle={1.45} />
      </Canvas>
      <div style={{ position: 'fixed', left: 16, top: 16, font: '400 13px/1.6 var(--font-mono)', color: 'var(--parchment)', background: 'rgba(7,6,5,.7)', padding: '8px 12px', borderRadius: 4 }}>
        {ready ? 'loaded' : 'loading…'}
        {stats && <> · {stats.fps} fps · {stats.calls} draw calls · {(stats.tris / 1000).toFixed(0)}k tris</>}
      </div>
    </>
  );
}

function Loaded({ onReady }: { onReady: () => void }) {
  useEffect(() => { onReady(); (window as unknown as { __sceneLoadedMs: number }).__sceneLoadedMs = Math.round(performance.now() - start); }, [onReady]);
  return null;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
