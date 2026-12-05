# Gate 4 — assets (2026-12-05)

**Route:** CC0 now, Meshy later (user decision 2026-12-05). Meshy's API refused task creation on the
free plan (HTTP 402); no credits were charged. A rigged Meshy Barkeep (~26 credits) can replace the
static gnome later without other changes.

| Check | Result |
|---|---|
| Optimized | 12 GLBs (meshopt + WebP) 3.8 MB; textures 1.2 MB WebP; every hero prop ≤ 1.07 MB (cap 1.5 MB) |
| Initial 3D payload | 4.6 MB measured in the browser (3.74 MB models + 0.86 MB textures; cap 6 MB). HDRI (1.6 MB) is lazy and optional. |
| Geometry | ~108k triangles for the whole set after per-asset decimation (was 244k) |
| Credited | every file has a row in `docs/ASSETS.md`; game-icons glyphs are CC BY 3.0 and need the credits line |
| Loads in a test scene | `/scene-test/`: all 12 props, floor and wall load in 1.9 s from a local preview, no failed requests (`web/scripts/scene-probe.mjs`) |
| 60 fps on a mid laptop | **Not verifiable here.** WSL's headless Chromium renders with SwiftShader (CPU), which reports ~1 fps for any WebGL scene. Measured instead: 73 draw calls, ~108k scene triangles. Must be re-measured on real hardware (open `/scene-test/`, read the overlay) before Gate 5. |
| Posters for the 2D fallback | `web/public/assets/posters/cellar-{1440,390}.png`, provisional (test layout). Regenerated from the composed cellar in Phase 5. |

**Lessons for Phase 5:** a shadow-casting point light redraws the scene into 6 cube faces each frame,
so the candle lights the room with an unshadowed point light and casts shadows from one soft spotlight.
Poly Haven props are realistic scans; the painterly look comes from lighting, palette and a stylized
post pass. Props need a common scale and a composed layout.

**Open:** cork pop, candle blow-out and cellar drone sounds (Freesound CC0 or WebAudio synthesis).
