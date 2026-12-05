import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { TopBar, CommandPalette } from './ui/Shell';
import { CellarAtmosphere, type CellarMode } from './three/CellarScene';
import { useSolves } from './chain/hooks';
import { useViewer, reducedMotion } from './state/store';
import { Title } from './screens/Title';
import { Cellar } from './screens/Cellar';
import { setDrone } from './audio/sfx';
import { DebugFps } from './ui/DebugFps';
import { useStore } from './state/store';

import { FEATURES } from './features';
let scoreLoaded = false;

const CellarScene = lazy(() => import('./three/CellarScene').then(m => ({ default: m.CellarScene })));
const Workbench = lazy(() => import('./screens/Workbench').then(m => ({ default: m.Workbench })));
const Heist = lazy(() => import('./screens/Heist').then(m => ({ default: m.Heist })));
const Codex = lazy(() => import('./screens/Codex').then(m => ({ default: m.Codex })));
const Wanted = lazy(() => import('./screens/Wanted').then(m => ({ default: m.Wanted })));
const Hall = lazy(() => import('./screens/Hall').then(m => ({ default: m.Hall })));
const Profile = lazy(() => import('./screens/Profile').then(m => ({ default: m.Profile })));
const Agents = lazy(() => import('./screens/Agents').then(m => ({ default: m.Agents })));

/** WebGL2 available and the viewer hasn't asked for less motion. */
function use3D() {
  return useMemo(() => {
    if (reducedMotion()) return false;
    try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
  }, []);
}

export function App() {
  const loc = useLocation();
  const nav = useNavigate();
  const viewer = useViewer();
  const solves = useSolves(viewer);
  const lit = useMemo(() => new Set(solves.data ?? []), [solves.data]);
  const three = use3D();
  const debug = useMemo(() => {
    const on = new URLSearchParams(loc.search).has('debug');
    try { if (on) sessionStorage.setItem('th.debug', '1'); return on || sessionStorage.getItem('th.debug') === '1'; } catch { return on; }
  }, [loc.search]);
  // ?poster renders only the 3D cellar, for capturing the 2D-fallback posters.
  const poster = new URLSearchParams(loc.search).has('poster');
  const [hover, setHover] = useState<string | null>(null);
  const sound = useStore(s => s.sound);
  const sceneReady = useStore(s => s.sceneReady);

  const mode: CellarMode | null = loc.pathname === '/' ? 'title' : loc.pathname === '/cellar' ? 'cellar' : null;
  // The score (lazy: its code loads only once sound is on) or, with the flag off, the old drone.
  const scene = !sound ? 'off' : loc.pathname.startsWith('/cask/') ? 'bench' : 'cellar';
  useEffect(() => {
    if (!FEATURES.score) { setDrone(mode !== null && sound); return; }
    if (scene !== 'off' || scoreLoaded) import('./audio/score').then(s => { scoreLoaded = true; s.setScene(scene); });
  }, [mode, sound, scene]);

  return (
    <>
      {!poster && <a className="skip" href="#main">Skip to content</a>}
      {!poster && <TopBar />}
      {!poster && <CommandPalette />}
      {debug && !poster && <DebugFps />}
      {three && mode && (
        <div className={`cellar-stage ${sceneReady ? 'ready' : ''}`} data-mode={mode}>
          <Suspense fallback={null}>
            <CellarScene mode={mode} lit={lit} debug={debug} onHover={setHover} onSelect={s => nav(`/cask/${s}`)} />
          </Suspense>
          <CellarAtmosphere />
          {debug && <div id="cellar-debug" className="cellar-debug" />}
        </div>
      )}
      <main id="main" style={{ position: 'relative', zIndex: 1, height: '100%', visibility: poster ? 'hidden' : undefined }}>
        <Suspense fallback={<p className="screen" role="status">Lighting the candles…</p>}>
          <Routes>
            <Route path="/" element={<Title three={three} />} />
            <Route path="/cellar" element={<Cellar three={three} hover={hover} lit={lit} />} />
            <Route path="/cask/:slug" element={<Workbench />} />
            <Route path="/heist/:slug" element={<Heist />} />
            <Route path="/codex" element={<Codex />} />
            <Route path="/wanted" element={<Wanted />} />
            <Route path="/hall" element={<Hall />} />
            <Route path="/profile/:addr" element={<Profile />} />
            <Route path="/agents" element={<Agents />} />
            <Route path="*" element={<section className="screen"><h1>Wrong door</h1><p className="lede">Nothing down that passage.</p></section>} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}
