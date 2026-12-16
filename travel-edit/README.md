# Travel outing edit — "Married With Children" (Oasis)

How it plays:
1. **Intro** = your car clip with its own sound.
2. **3.9 s** — the hand turns the knob → the song comes in **muffled, like the car radio**.
3. **~6 s** — on a beat, it cuts to your clips and the song opens up to full sound.
4. Every next clip changes **on the beat** (4, 2, 2, 4, 2, 2, 1, 1, 2, 4 beats… then repeats).

## Use it
1. Put the song file at `travel-edit/music/married_with_children.mp3` (your own copy).
   No song yet? It uses a 91 BPM grid with a click so you can hear the cuts.
2. Drop your videos in `travel-edit/clips/` — they play in name order (`01_beach.mov`, `02_food.mov`…).
3. Run `python3 travel-edit/make_edit.py` → `travel-edit/out/travel_edit.mp4`
   plus `travel_edit_cut_list.txt` (the cut times, handy if you finish in CapCut).

`--plan` prints the cut list without rendering. `--demo 12` fills empty slots with numbered cards.

## Adjust it (`travel-edit/edit.json`)
| Setting | What it does |
|---|---|
| `song.start_in_song` | Start the song later (e.g. `45` to start at the chorus) |
| `intro.song_comes_in_at` | When the song starts inside the intro |
| `intro.muffled_car_radio` | `false` = song comes in clear |
| `intro.cut_at` / `snap_cut_to_beat` | When the intro ends (snaps to nearest beat) |
| `default_beats_per_clip` | The rhythm pattern (1 beat ≈ 0.66 s) |
| `default_transition` | `auto`, `cut`, `zoom`, `flash`, `shake`, `blur`, `fade` |
| `grade` | `warm`, `film`, `vivid`, `none` |
| `max_length`, `end_fade` | Length cap and fade-out at the end |

Per clip, list them in `clips` to override anything:
```json
"clips": [
  {"file": "travel-edit/clips/beach.mov", "start": 3.5, "beats": 4, "transition": "flash", "speed": 1.0},
  {"file": "travel-edit/clips/food.mov",  "beats": 2}
]
```
`start` = where in that clip to begin (empty = the middle). `speed` 0.5 = slow motion.
