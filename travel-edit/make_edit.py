#!/usr/bin/env python3
"""Travel outing edit maker: intro clip -> song plugs in -> clips cut on the beat.

Usage:
  python3 travel-edit/make_edit.py              # build from travel-edit/edit.json
  python3 travel-edit/make_edit.py --demo 12    # no clips yet: fill with 12 numbered placeholder cards
  python3 travel-edit/make_edit.py --plan       # only print the cut list, render nothing

Needs ffmpeg. Beat detection needs librosa (pip install librosa); without a song file it uses
song.bpm_if_no_song and adds a click track so you can hear where the cuts land.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VIDEO_EXT = (".mov", ".mp4", ".m4v", ".avi", ".mkv", ".webm")
AUTO_CYCLE = ["zoom", "cut", "flash", "cut", "shake", "cut", "blur", "cut"]


def p(path):
    return path if os.path.isabs(path) else os.path.join(ROOT, path)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit("ffmpeg failed:\n" + " ".join(cmd) + "\n" + r.stderr[-2000:])


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", path], capture_output=True, text=True).stdout
    return float(out.strip() or 0)


def song_beats(cfg):
    """Beat times measured in song seconds, from start_in_song onward."""
    song = cfg["song"]
    f = p(song["file"]) if song.get("file") else ""
    start = song.get("start_in_song", 0.0)
    if f and os.path.exists(f):
        import librosa
        y, sr = librosa.load(f, sr=22050, offset=start)
        tempo, frames = librosa.beat.beat_track(y=y, sr=sr, units="frames")
        beats = [start + t for t in librosa.frames_to_time(frames, sr=sr)]
        bpm = float(tempo if not hasattr(tempo, "__len__") else tempo[0])
        print(f"Song found: {os.path.basename(f)}, about {bpm:.0f} BPM, {len(beats)} beats detected")
        return beats, 60.0 / bpm, f
    bpm = song.get("bpm_if_no_song", 91)
    print(f"No song file yet ({song.get('file')}): using a {bpm} BPM grid + click track")
    return [start + i * 60.0 / bpm for i in range(2000)], 60.0 / bpm, None


def beat_at(beats, period, i):
    return beats[i] if i < len(beats) else beats[-1] + (i - len(beats) + 1) * period


def collect_clips(cfg, demo):
    clips = [c for c in cfg.get("clips", []) if c.get("file")]
    if not clips:
        folder = p(cfg.get("clips_folder", "travel-edit/clips"))
        intro = os.path.abspath(p(cfg["intro"]["file"]))
        if os.path.isdir(folder):
            for name in sorted(os.listdir(folder)):
                full = os.path.join(folder, name)
                if name.lower().endswith(VIDEO_EXT) and os.path.abspath(full) != intro:
                    clips.append({"file": full})
    if not clips and demo:
        clips = [{"file": None, "demo": i + 2} for i in range(demo)]
    if not clips:
        sys.exit("No clips: put videos in travel-edit/clips/ (sorted by name), list them in edit.json, or use --demo N")
    return clips


def plan(cfg, demo):
    fps = cfg["fps"]
    beats, period, song_file = song_beats(cfg)
    intro = cfg["intro"]
    t_in = intro["song_comes_in_at"]
    s0 = cfg["song"].get("start_in_song", 0.0)
    tl = [t_in + (b - s0) for b in beats]  # beat times on the video timeline

    intro_len = duration(p(intro["file"])) - intro.get("trim_start", 0.0)
    cut = intro["cut_at"]
    k = 0
    if intro.get("snap_cut_to_beat", True):
        ok = [i for i in range(len(tl)) if tl[i] <= intro_len - 0.05] or [0]
        k = min(ok, key=lambda i: abs(tl[i] - cut))
        cut = tl[k]
    else:
        k = min(range(len(tl)), key=lambda i: abs(tl[i] - cut))

    pattern = cfg.get("default_beats_per_clip", [2])
    default_tr = cfg.get("default_transition", "auto")
    segs = [{"kind": "intro", "file": p(intro["file"]), "start": intro.get("trim_start", 0.0),
             "t0": 0.0, "t1": cut, "transition": "cut", "speed": 1.0, "beats": None}]
    t = cut
    for n, c in enumerate(collect_clips(cfg, demo)):
        nb = c.get("beats") or pattern[n % len(pattern)]
        t_next = t_in + (beat_at(beats, period, k + nb) - s0)
        if t_next > cfg.get("max_length", 1e9):
            print(f"Stopped at max_length ({cfg['max_length']} s); {n} clips used")
            break
        tr = c.get("transition") or default_tr
        if tr == "auto":
            tr = "zoom" if n == 0 else AUTO_CYCLE[n % len(AUTO_CYCLE)]
        segs.append({"kind": "demo" if c.get("file") is None else "clip", "file": c.get("file"),
                     "demo": c.get("demo"), "start": c.get("start"), "speed": c.get("speed") or 1.0,
                     "t0": t, "t1": t_next, "transition": tr, "beats": nb})
        t, k = t_next, k + nb
    # frame-accurate boundaries (no drift)
    for s in segs:
        s["frames"] = round(s["t1"] * fps) - round(s["t0"] * fps)
    return segs, song_file, period, tl


EFFECT = {
    "cut": "",
    "flash": "fade=in:st=0:d=0.2:color=white",
    "fade": "fade=in:st=0:d=0.3:color=black",
    "zoom": "scale=w='{W}*(1+0.22*pow(max(0,1-t/0.35),2))':h='{H}*(1+0.22*pow(max(0,1-t/0.35),2))':eval=frame,crop={W}:{H}",
    "shake": "scale={W2}:{H2},crop={W}:{H}:x='(in_w-out_w)/2+if(lt(t,0.35),28*sin(t*80)*(1-t/0.35),0)'"
             ":y='(in_h-out_h)/2+if(lt(t,0.35),22*cos(t*95)*(1-t/0.35),0)'",
    "blur": "boxblur=24:2:enable='lt(t,0.1)',scale=w='{W}*(1+0.12*max(0,1-t/0.25))':h='{H}*(1+0.12*max(0,1-t/0.25))':eval=frame,crop={W}:{H}",
}
GRADE = {
    "none": "",
    "warm": "eq=contrast=1.06:saturation=1.18,colorbalance=rs=0.05:gs=0.01:bs=-0.06:rh=0.03:bh=-0.03",
    "film": "eq=contrast=1.1:saturation=0.9,colorbalance=rs=0.04:bs=-0.02:bh=0.04,noise=alls=6:allf=t",
    "vivid": "eq=contrast=1.08:saturation=1.35",
}
DEMO_COLORS = ["0x2E86AB", "0xE07A5F", "0x3D405B", "0x81B29A", "0xF2CC8F", "0x9B5DE5", "0x00BBF9", "0xF15BB5"]
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def render_segment(s, i, cfg, tmp):
    W, H = cfg["size"]
    fps, n = cfg["fps"], s["frames"]
    dur = n / fps
    out = os.path.join(tmp, f"seg{i:03d}.mp4")
    fx = EFFECT.get(s["transition"], "").format(W=W, H=H, W2=int(W * 1.08) // 2 * 2, H2=int(H * 1.08) // 2 * 2)
    grade = GRADE.get(cfg.get("grade", "none"), "")
    if s["kind"] == "demo":
        col = DEMO_COLORS[(s["demo"] - 2) % len(DEMO_COLORS)]
        txt = (f"drawtext=fontfile={FONT}:text='CLIP {s['demo']}':fontsize=150:fontcolor=white:x=(w-tw)/2:y=h*0.36,"
               f"drawtext=fontfile={FONT}:text='{s['beats']} beats  {dur:.2f} s':fontsize=64:fontcolor=white@0.85:x=(w-tw)/2:y=h*0.47,"
               f"drawtext=fontfile={FONT}:text='{s['transition']}':fontsize=64:fontcolor=yellow:x=(w-tw)/2:y=h*0.53")
        chain = [txt, fx]
        cmd = ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color={col}:s={W}x{H}:r={fps}:d={dur + 1}"]
    else:
        src = s["file"]
        start = s["start"]
        if start is None:  # auto: take the middle of the clip
            need = dur * s["speed"]
            start = max(0.0, (duration(src) - need) / 2)
        cover = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}"
        chain = [f"setpts=PTS/{s['speed']}", cover, f"fps={fps}", f"tpad=stop_mode=clone:stop_duration={dur + 1}",
                 f"trim=end_frame={n}", "setpts=PTS-STARTPTS", fx, grade]
        if s["kind"] == "intro":
            chain = [c for c in chain if c != fx]
        cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{start:.3f}", "-i", src]
    vf = ",".join(c for c in chain + [f"trim=end_frame={n}", "setsar=1", "format=yuv420p"] if c)
    run(cmd + ["-vf", vf, "-an", "-r", str(fps), "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", out])
    return out


def build_audio(cfg, segs, song_file, tl, total, tmp):
    intro = cfg["intro"]
    t_in, cut = intro["song_comes_in_at"], segs[0]["t1"]
    s0 = cfg["song"].get("start_in_song", 0.0)
    vol = cfg["song"].get("volume", 1.0)
    out = os.path.join(tmp, "audio.wav")
    inputs = ["-ss", str(intro.get("trim_start", 0.0)), "-t", f"{cut:.3f}", "-i", p(intro["file"])]
    if song_file:
        inputs += ["-ss", f"{s0:.3f}", "-t", f"{total - t_in + 0.5:.3f}", "-i", song_file]
        song = f"[1:a]aresample=48000,volume={vol}[s]"
    else:  # click track on the beat grid so the timing can be heard
        clicks = "+".join(f"between(t,{b - t_in:.3f},{b - t_in + 0.03:.3f})" for b in tl if t_in <= b <= total)
        inputs += ["-f", "lavfi", "-t", f"{total - t_in:.3f}", "-i",
                   f"aevalsrc='0.5*sin(2*PI*1500*t)*({clicks or 0})':s=48000"]
        song = "[1:a]anull[s]"
    d = int(t_in * 1000)
    muffle = intro.get("muffled_car_radio", True)
    lo = cut - t_in  # song time (from its entry) when the intro cut opens it up
    fc = [song,
          f"[0:a]aresample=48000,volume={intro.get('own_sound_volume', 1.0)},afade=t=out:st={max(0, cut - 0.25):.3f}:d=0.25[a0]",
          "[s]asplit[s1][s2]",
          # muffled 'car radio' until the cut, full song after it
          f"[s1]lowpass=f=700,lowpass=f=700,volume='if(lt(t,{lo:.3f}),{0.85 if muffle else 0},0)':eval=frame,afade=t=in:d=0.6[m]",
          f"[s2]volume='if(lt(t,{lo:.3f}),{0 if muffle else 1},1)':eval=frame{',afade=t=in:d=0.6' if not muffle else ''}[f]",
          f"[m][f]amix=inputs=2:normalize=0,adelay={d}|{d},afade=t=out:st={total - cfg.get('end_fade', 1.0):.3f}:d={cfg.get('end_fade', 1.0)}[mus]",
          "[a0][mus]amix=inputs=2:normalize=0:duration=longest,alimiter=limit=0.95[out]"]
    run(["ffmpeg", "-v", "error", "-y"] + inputs + ["-filter_complex", ";".join(fc), "-map", "[out]",
         "-t", f"{total:.3f}", "-ac", "2", out])
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default=os.path.join(HERE, "edit.json"))
    ap.add_argument("--demo", type=int, default=0, help="placeholder cards if no clips are found")
    ap.add_argument("--plan", action="store_true", help="print the cut list only")
    a = ap.parse_args()
    cfg = json.load(open(a.config))
    segs, song_file, period, tl = plan(cfg, a.demo)
    fps = cfg["fps"]
    total = sum(s["frames"] for s in segs) / fps

    lines = [f"{'#':>3}  {'start':>7}  {'end':>7}  {'len':>5}  beats  transition  file"]
    for i, s in enumerate(segs):
        name = os.path.basename(s["file"]) if s["file"] else f"(placeholder CLIP {s.get('demo')})"
        lines.append(f"{i + 1:>3}  {s['t0']:7.2f}  {s['t1']:7.2f}  {s['t1'] - s['t0']:5.2f}  {str(s['beats'] or '-'):>5}  {s['transition']:<10}  {name}")
    lines.append(f"Song comes in at {cfg['intro']['song_comes_in_at']:.2f} s, full song from {segs[0]['t1']:.2f} s. Total {total:.2f} s")
    report = "\n".join(lines)
    print(report)
    os.makedirs(os.path.dirname(p(cfg["output"])), exist_ok=True)
    with open(os.path.splitext(p(cfg["output"]))[0] + "_cut_list.txt", "w") as fh:
        fh.write(report + "\n")
    if a.plan:
        return

    tmp = tempfile.mkdtemp(prefix="travel_edit_")
    try:
        parts = [render_segment(s, i, cfg, tmp) for i, s in enumerate(segs)]
        with open(os.path.join(tmp, "list.txt"), "w") as fh:
            fh.writelines(f"file '{x}'\n" for x in parts)
        video = os.path.join(tmp, "video.mp4")
        ef = cfg.get("end_fade", 1.0)
        run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"),
             "-vf", f"fade=out:st={total - ef:.3f}:d={ef}" if ef else "null",
             "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", video])
        audio = build_audio(cfg, segs, song_file, tl, total, tmp)
        run(["ffmpeg", "-v", "error", "-y", "-i", video, "-i", audio, "-map", "0:v", "-map", "1:a",
             "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", p(cfg["output"])])
        print("Saved", p(cfg["output"]))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
