# Project notes for Claude

## Lyric video workflow (always)
- Before generating any lyric video animation, first give the user the planning template
  `templates/LYRIC_VIDEO_TEMPLATE.md` (whole-video questions, then per-line scene + transition to the
  next line, plus my own questions in Part C). Wait for their answers before building or rendering.
- Measure each lyric line's timing from the user's clip and fill the Time fields for them.
- Do not put song lyrics into the video; the user adds captions (CapCut or the Caption video maker).
- Show sample frames and get approval before the full render.
- Keep replies short and simple.

## What the user wants (learned from feedback)
- Default format: portrait 1080×1920 for TikTok / Reels / Shorts; keep captions clear of the platform UI.
- Worlds built from real Minecraft block types (planks, stone bricks, concrete, glowstone, sea lanterns…),
  drawn as original pixel textures; real Hong Kong places rebuilt in blocks.
- Use the user's own original girl and boy characters (never Steve/Alex); faces never change.
- Make it eye-catching: strong first frame, beat-synced transitions, camera moves, effects.
- The user may choose the transitions themselves; when they hand over decisions, decide and say what was chosen.
- Characters must really walk: walk cycle locked to distance travelled (no sliding/floating feet), body bob;
  anything a character stands on (escalator steps) moves with them.
- Before sending, scan every frame for black/dark or broken frames (camera inside objects) and fix them.
- Explain simply, keep replies short.

## Style lessons from reference 2 (Mine-imator lyric edit, studied frame by frame)
Learn the techniques, never copy its characters, lyrics or shots.
- Tell the story through Minecraft game mechanics as metaphors: the heart health bar draining
  (full → half a heart → empty) as heartbreak, arrows hitting, mobs crowding in, lava/nether for pain,
  bedrock walls for "shutting people out", empty liminal rooms for loneliness, a flower meadow for love found.
- Game HUD overlays (heart bar, hotbar) are part of the storytelling, not decoration.
- Very fast rhythm: a new micro-shot or camera move on almost every word/beat (about 0.5–1 s each).
- Object-fill transitions: push into an object until it fills the frame (a giant pixel heart → solid red → next scene).
- Props carry emotion: a character holds or offers a pixel heart; it cracks or pops.
- Shattering shards (triangles/glass) on a dark background for "breaking/giving up".
- Every shot leaves a big clear area for kinetic captions, which pass in front of and behind characters (occlusion);
  the user adds the words themselves.
- Mix close-ups / over-the-shoulder shots with wide scenery; warm, soft, golden ending.
- Opening title card in pixel font over scenery (song / animation credit), then straight into the hook.

## Transitions knowledge
- Full guide: `templates/TRANSITIONS_GUIDE.md` (how each transition works + which ones are built).
- Datamosh = real codec effect: render a HARD cut at that moment, then run `hk-video/tools/datamosh.py`
  on the clips either side (keyframe removed; `--bloom N` repeats a motion frame so the smear swells).
  Best at cuts into strong motion; offer it in the transition menu as "Datamosh" and "Datamosh + bloom".

## Minecraft fidelity rule (at least 95% real Minecraft)
- Build at least 95% of everything on screen from things that exist in Minecraft, on the 1-block grid:
  full blocks, slabs, stairs, fences/walls, glass panes, iron bars, trapdoors, doors, carpets, signs,
  banners, lanterns, chains, item frames, flower pots, plants, mobs/boats/minecarts in Minecraft shapes,
  Minecraft particles (rain, smoke, hearts, block-break bits).
- Not allowed (unless Minecraft can't do it): smooth meshes, cones, cylinders, curved roofs, thin
  free-form poles/wires, flat painted "fake" building facades, non-grid scaling of blocks, flat cloth planes.
  Buildings are built block by block (windows = glass panes/glowstone, signs = blocks + sign/banner text).
- The ≤5% exceptions are things Minecraft animation can't do: camera moves, lighting/shaders, bloom, depth of
  field, motion blur, transitions, datamosh, colour grade, text the user adds.
- Textures: draw original pixel textures that match each real block type (never copy Mojang's texture files).
- Characters keep exact Minecraft proportions (original skins, never Steve/Alex).

## Camera style: drone shots (user preference)
- Default to drone-style camera work, learned from the user's drone sample (64 s Minecraft edit):
  - One continuous flight: the camera never stops, each shot flows into the next (no static frames).
  - Vertical rises: start tiny on the ground, then fly straight up a skyscraper facade into the sky.
  - Top-down (bird's-eye) shots looking straight down, then dive down onto an object or the character.
  - Fly through gaps: into a tall atrium/tunnel looking up (kaleidoscope), through windows, between floating objects.
  - Descending crane over a city at night toward a landmark; orbit around the landmark.
  - Low fast tracking shots alongside a running character; fly-alongs past rows of objects.
  - Steady and smooth (no handheld shake unless asked); speed ramps into each new idea.

## Scenes match the words (user preference, learned from the drone sample)
- Each lyric line gets a scene that shows its key word literally, built in Minecraft:
  a countdown → a giant clock face; a number of days → an LED display; being alone → an empty street sign;
  memories → floating framed pictures; reckless → sprinting through a painting; in love → a pink heart pool with cherry trees;
  work → an office floor; a party → balloons, cake and fireworks; time running out → floating clocks.
- Switch scene whenever the meaning changes (often every 1–3 s); the camera flies from one literal scene into the next.
- In the planning template, ask the user for each line's key word(s) and the literal picture they want.

## Deep study of the 3 reference edits (watched at 2.5 fps, every frame read)
Numbers and patterns to copy (techniques only):
- **No hard cuts.** Scene-change detection finds ~0 cuts in all three; every video is one continuous camera
  journey. A new idea every 2–4 s, but the camera flies/pushes/rotates INTO it (window, screen, painting, chest,
  top of a block, a character's head) instead of cutting.
- **Characters always perform a verb.** Never idle or just spinning: walk out of a door, look around in rain,
  carry a box, climb steps, run with a torch, get hit by arrows and stagger, fall backwards into a pool, lie
  down, sit hugging knees, peek through a window, reach for a phone (first-person arm in frame), hold out a
  heart, pull a heart from the chest, wave, carry the world. Every shot = one clear action with a beginning
  and end, in sync with the line.
- **Props in hands and everywhere.** Items held (torch, box, heart, phone, pan, globe); scenes packed with
  small props (posters, stickers, keypads, monitors, lamps, cake, candles, presents, balloons, fireworks,
  signs, chairs, flowers). Detail density is the "realism".
- **Built as dioramas.** Behind-the-scenes shows each scene is a compact floating set piece (island, room,
  dome), not an open world; the camera travels set to set. Small, dense, fully decorated sets.
- **Scale tricks.** Tiny character under a giant skyscraper; giant clock floor; character as a giant holding a
  block planet; a block that turns out to be a giant character's head; giant pixel heart filling the screen.
- **Paintings / screens become worlds.** Camera enters a framed picture or a screen and the picture becomes the
  next scene; text becomes architecture.
- **Lighting = shader look.** Soft sun shadows, ambient occlusion in corners, warm lamps vs cool sky, lit
  windows, reflections on water/floors, blocky clouds, volumetric glow. Bright and colourful, never washed out.
- **Game-world logic as story:** HUD hearts, arrows, mobs, lava, bedrock, liminal rooms, inventory items.
- **Me, not just the user:** before the template, pitch my own concept with surprises (a twist, a callback
  ending, a scale trick, a pun made literal), then let the user edit.
