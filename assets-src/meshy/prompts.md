# Meshy prompts (Phase 4)

Every reference image uses the same style suffix so the props read as one set:

> **STYLE:** hand-painted stylized game prop, painterly PBR textures with visible brush strokes,
> chunky readable silhouette, slightly exaggerated proportions, warm candlelit palette of smoked
> oak, brass and iron, in the spirit of Supergiant and Arcane, not photorealistic. Single object,
> whole and unobstructed, centred on a plain neutral grey background, soft even studio light,
> three-quarter view.

| # | Asset | Reference prompt (+ STYLE) | 3D route |
|---|---|---|---|
| 1 | Cask | A squat oak wine cask lying on its side on a small wooden cradle, three thick dark iron hoops, a round brass lock plate with a keyhole set into the front head, a wooden spigot below the lock | image-to-3d, smart topology `meshy-t2.5`, 12k tris, `meshy-n1` 2K |
| 2 | Barkeep | A stout friendly gnome barkeeper, full body, standing in A-pose with arms slightly away from the body, big nose, braided grey beard tucked into a leather apron over a rolled-sleeve linen shirt, red knitted cap, holding nothing, feet apart, symmetrical | image-to-3d, `meshy-t2.5`, 12k tris, `meshy-n1`, `--pose-mode a-pose`; rig; idle action |
| 3 | Lockbox | A small heavy iron strongbox with riveted bands, a domed lid, a big brass padlock hanging from the hasp, worn corners | image-to-3d, `meshy-t2`, 6k tris, `meshy-n1` 2K |
| 4 | Coin | A single thick gold doubloon coin standing on its edge, a stamped gnome-head profile on the face, worn raised rim | image-to-3d, `meshy-t2`, 2k tris, `meshy-n1` 2K |
