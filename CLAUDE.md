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
