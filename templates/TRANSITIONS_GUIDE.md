# Transition styles guide (research notes)

How each transition works and how we make it in our renderer. ✅ = already built.

## Datamosh (the "melting pixels" look)
- **How it works:** video codecs store full pictures only in keyframes (I-frames); the frames between
  (P-frames) store just motion and small changes. Delete the keyframe at a cut and the next clip's motion
  is applied to the previous clip's picture, so the old image melts and smears into the new scene's motion.
  It works best exactly at a scene cut, and with no B-frames.
- **Bloom:** repeat one P-frame several times; its motion is applied again and again, so the smear swells and swirls.
- **Other variants:** P-frame duplication "shake", motion-vector transfer (one clip's motion moving another's pixels).
- **Our tool:** `hk-video/tools/datamosh.py A.mp4 B.mp4 out.mp4 [--bloom N]` (real codec datamosh, MPEG-4, ✅).
- **Best uses:** emotional "breaking/losing control" moments, beat drops, shots with strong movement after the cut.

## Other transitions
| Name | How it looks | How it's made | Status |
|---|---|---|---|
| Hard cut on the beat | instant switch on a drum hit | cut at beat time | ✅ |
| Zoom / punch | push into the shot, cut while zooming | camera push + radial blur | ✅ |
| Object-fill (zoom into object) | push into a heart/screen until it fills the frame | camera flies into object | ✅ (payphone) |
| Whip pan | fast sideways smear | directional blur + slide | ✅ |
| Vertical fall | drop through the frame | vertical smear | ✅ |
| Spin / roll | 90–180° roll into next shot | camera roll + blur | ✅ (horizon tilt) |
| Glitch / RGB split | rows jump, colour channels split | slice offsets + channel shift | ✅ |
| Pixel mosaic | picture turns into big blocks | pixelate up then down | ✅ |
| Block wipe | squares shrink away | grid mask | ✅ |
| Shatter | the world breaks into floating blocks | instanced debris | ✅ |
| Light leak / flash | warm light or white flash over the cut | additive glow | ✅ |
| Glow wipe | a light expands from one point | radial mask + glow ring | ✅ |
| Luma fade | the new shot appears through the brightest (or darkest) areas first | mask from brightness | can add |
| Ink / smoke wipe | ink splash reveals the next shot | noise-shaped mask | can add |
| Shape wipe | a heart/star/circle grows to reveal | shape mask | can add |
| Mask / object pass | something passes the lens, scene is new behind it | foreground object covers frame | ✅ (red tarp) |
| Match cut | same shape or motion continues into new scene | plan matching shots | ✅ (horizon) |
| Speed ramp | fast → slow motion around the cut | time remap | can add |
| Stutter / echo | frames repeat with trails | frame hold + ghosting | can add |
| Dolly zoom | background stretches while subject stays | FOV change + camera move | ✅ |

## Sources
- Datamosh mechanism (I-frames, P-frames, applying motion to the wrong picture): https://github.com/ychalier/datamoshing
- Scene cuts work best for I-frame removal: https://pkg.go.dev/github.com/CrushedPixel/moshpit
- Bloom = duplicating P-frames: https://github.com/selectedacre/Datamosher-Pro
- No B-frames, few I-frames: https://github.com/GlitchTools/moshy
- Popular short-form transitions (zoom, whip, glitch, spin, fades, speed ramps, match cuts): https://www.capcut.com/help/capcut-transitions , https://clipchamp.com/en/blog/video-transitions-transform-video-editing/ , https://artlist.io/blog/essential-video-transitions-youtubers-need-to-start-using/ , https://wayin.ai/blog/tiktok-transitions/
