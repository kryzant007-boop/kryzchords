#!/usr/bin/env python3
"""Travel outing edit maker v2: intro clip -> song plugs in -> clips cut on the beat with
whip pans, zoom-throughs, spins, glitches, stutters, light leaks, speed ramps, polaroid
freeze-frames, a camcorder date stamp, sound effects and a photo-grid ending.

Usage:
  python3 travel-edit/make_edit.py              # build from travel-edit/edit.json
  python3 travel-edit/make_edit.py --demo 12    # no clips yet: 12 stand-ins cut from the intro clip
  python3 travel-edit/make_edit.py --plan       # print the cut list only

Needs ffmpeg. Beat detection needs librosa; without a song file it uses song.bpm_if_no_song
and a click track so you can hear where the cuts land.
"""
import argparse, json, math, os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VIDEO_EXT = (".mov", ".mp4", ".m4v", ".avi", ".mkv", ".webm")
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
TRANSITIONS = ["cut", "whip", "zoom", "spin", "flash", "glitch", "stutter", "leak", "fade"]
WHOOSH = {"whip", "zoom", "spin"}


def p(path):
    return path if os.path.isabs(path) else os.path.join(ROOT, path)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        sys.exit("ffmpeg failed:\n" + " ".join(cmd)[:3000] + "\n" + r.stderr[-2500:])


def duration(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                          "-of", "csv=p=0", path], capture_output=True, text=True).stdout
    return float(out.strip() or 0)


# ---------------------------------------------------------------- beats + plan
def song_beats(cfg):
    song = cfg["song"]
    f = p(song["file"]) if song.get("file") else ""
    start = song.get("start_in_song", 0.0)
    if f and os.path.exists(f):
        import librosa
        y, sr = librosa.load(f, sr=22050, offset=start)
        tempo, frames = librosa.beat.beat_track(y=y, sr=sr, units="frames")
        beats = [start + t for t in librosa.frames_to_time(frames, sr=sr)]
        bpm = float(tempo if not hasattr(tempo, "__len__") else tempo[0])
        print(f"Song: {os.path.basename(f)}, about {bpm:.0f} BPM, {len(beats)} beats")
        return beats, 60.0 / bpm, f
    bpm = song.get("bpm_if_no_song", 91)
    print(f"No song file yet ({song.get('file')}): {bpm} BPM grid + click track")
    return [start + i * 60.0 / bpm for i in range(2000)], 60.0 / bpm, None


def beat_at(beats, period, i):
    return beats[i] if i < len(beats) else beats[-1] + (i - len(beats) + 1) * period


def collect_clips(cfg, demo):
    clips = [dict(c) for c in cfg.get("clips", []) if c.get("file")]
    for c in clips:
        c["file"] = p(c["file"])
    if not clips:
        folder = p(cfg.get("clips_folder", "travel-edit/clips"))
        intro = os.path.abspath(p(cfg["intro"]["file"]))
        if os.path.isdir(folder):
            for name in sorted(os.listdir(folder)):
                full = os.path.join(folder, name)
                if name.lower().endswith(VIDEO_EXT) and os.path.abspath(full) != intro:
                    clips.append({"file": full})
    if not clips and demo:  # stand-ins: different moments of the intro clip
        src = p(cfg["intro"]["file"])
        L = duration(src)
        clips = [{"file": src, "start": (i * 1.37) % max(0.1, L - 3), "label": f"clip {i + 2}"} for i in range(demo)]
    if not clips:
        sys.exit("No clips: put videos in travel-edit/clips/, list them in edit.json, or use --demo N")
    return clips


def auto_transition(n, beats, prev_freeze, counters):
    if n == 0:
        return "whip"            # rides the intro's swing into the headrest
    if prev_freeze:
        return "flash"           # out of a polaroid
    if beats <= 1:
        seq = ["stutter", "glitch", "flash"]
    elif beats <= 2:
        seq = ["whip", "zoom", "spin", "leak", "whip", "glitch"]
    else:
        seq = ["leak", "zoom", "whip", "spin"]
    key = min(beats, 3)
    counters[key] = counters.get(key, -1) + 1
    return seq[counters[key] % len(seq)]


def plan(cfg, demo):
    fps = cfg["fps"]
    beats, period, song_file = song_beats(cfg)
    intro = cfg["intro"]
    t_in = intro["song_comes_in_at"]
    s0 = cfg["song"].get("start_in_song", 0.0)
    tl = [t_in + (b - s0) for b in beats]

    intro_len = duration(p(intro["file"])) - intro.get("trim_start", 0.0)
    cut = intro["cut_at"]
    ok = [i for i in range(len(tl)) if tl[i] <= intro_len - 0.05] or [0]
    k = min(ok, key=lambda i: abs(tl[i] - cut))
    if intro.get("snap_cut_to_beat", True):
        cut = tl[k]

    pattern = cfg.get("default_beats_per_clip", [2])
    default_tr = cfg.get("default_transition", "auto")
    segs = [{"kind": "intro", "file": p(intro["file"]), "start": intro.get("trim_start", 0.0),
             "t0": 0.0, "t1": cut, "transition": "cut", "speed": 1.0, "beats": None,
             "ramp": False, "freeze": False, "label": ""}]
    t, counters, big = cut, {}, 0
    for n, c in enumerate(collect_clips(cfg, demo)):
        nb = c.get("beats") or pattern[n % len(pattern)]
        t_next = t_in + (beat_at(beats, period, k + nb) - s0)
        if t_next > cfg.get("max_length", 1e9):
            print(f"Stopped at max_length ({cfg['max_length']} s); {n} clips used")
            break
        prev_freeze = segs[-1]["freeze"]
        tr = c.get("transition") or default_tr
        if tr == "auto":
            tr = auto_transition(n, nb, prev_freeze, counters)
        ramp, freeze = c.get("ramp"), c.get("freeze")
        if nb >= 4 and cfg.get("auto_extras", True):
            big += 1
            ramp = (big % 2 == 1) if ramp is None else ramp       # every other long clip: speed ramp
            freeze = (big % 2 == 0) if freeze is None else freeze  # the others: polaroid freeze
        segs.append({"kind": "clip", "file": c["file"], "start": c.get("start"), "speed": c.get("speed") or 1.0,
                     "t0": t, "t1": t_next, "transition": tr, "beats": nb, "ramp": bool(ramp),
                     "freeze": bool(freeze), "label": c.get("label", "")})
        t, k = t_next, k + nb
    end = cfg.get("ending", {})
    if end.get("photo_grid", True) and len(segs) > 2:
        nb = end.get("beats", 8)
        t_next = t_in + (beat_at(beats, period, k + nb) - s0)
        segs.append({"kind": "grid", "file": None, "t0": t, "t1": t_next, "transition": "flash", "beats": nb,
                     "beat_times": [t_in + (beat_at(beats, period, k + j) - s0) - t for j in range(nb)],
                     "ramp": False, "freeze": False, "label": "", "speed": 1.0, "start": 0})
    for i, s in enumerate(segs):
        s["frames"] = round(s["t1"] * fps) - round(s["t0"] * fps)
        s["in_fx"] = s["transition"]
        nxt = segs[i + 1]["transition"] if i + 1 < len(segs) else "cut"
        s["out_fx"] = "cut" if s["freeze"] else nxt
    return segs, song_file, period, tl


# ---------------------------------------------------------------- video
GRADE = {
    "none": "",
    "warm": "eq=contrast=1.06:saturation=1.18,colorbalance=rs=0.05:gs=0.01:bs=-0.06:rh=0.03:bh=-0.03",
    "film": "eq=contrast=1.08:saturation=1.05,colorbalance=rs=0.05:bs=-0.04:bh=0.04,vignette=PI/5,noise=alls=7:allf=t",
    "vivid": "eq=contrast=1.08:saturation=1.35",
}


def camera_chain(s, D, W, H):
    """Per-frame zoom / pan / rotate / blur for the in- and out-transition of one segment."""
    Ti = To = 0.24
    ui = f"max(0,1-t/{Ti})"
    uo = f"max(0,1-({D:.4f}-t)/{To})"
    win_in, win_out = f"lt(t,{Ti * 0.75:.3f})", f"gt(t,{D - To * 0.75:.4f})"
    Z, DX, A, post = ["1"], ["0"], [], []
    if s["kind"] != "intro" and s.get("drift", True):
        Z.append(f"0.06*t/{D:.4f}")               # slow push-in so no shot is static
    for fx, u, win, side in [(s["in_fx"], ui, win_in, "in"), (s["out_fx"], uo, win_out, "out")]:
        sign = 1 if side == "out" else -1
        if fx == "whip":
            Z.append(f"0.32*min(1,{u}*5)")
            DX.append(f"{sign}*{0.15 * W:.0f}*pow({u},1.3)")
            post.append(f"avgblur=sizeX=70:sizeY=1:enable='{win}'")
        elif fx == "zoom":
            Z.append(f"0.7*pow({u},2)")
            post.append(f"avgblur=sizeX=9:sizeY=9:enable='{win}'")
        elif fx == "spin":
            A.append(f"{-sign}*0.32*pow({u},2)")
            Z.append(f"0.62*pow({u},2)")
            post.append(f"avgblur=sizeX=7:sizeY=7:enable='{win}'")
        elif fx == "glitch":
            Z.append(f"0.06*gt({u},0)")
            DX.append(f"36*sin(t*140)*gt({u},0)")
            post.append(f"rgbashift=rh=26:bh=-26:gv=8:enable='{win}'")
            post.append(f"noise=alls=45:allf=t:enable='{win}'")
        elif fx == "flash" and side == "in":
            post.append("fade=in:st=0:d=0.22:color=white")
        elif fx == "fade":
            post.append("fade=in:st=0:d=0.25" if side == "in" else f"fade=out:st={D - 0.25:.4f}:d=0.25")
    z = "(" + "+".join(Z) + ")"
    chain = []
    if A:
        chain.append(f"rotate=a='{'+'.join(A)}':c=black")
    chain.append(f"scale=w='2*trunc({W}*{z}/2)':h='2*trunc({H}*{z}/2)':eval=frame")
    chain.append(f"crop={W}:{H}:x='clip((in_w-out_w)/2+{'+'.join(DX)},0,in_w-out_w)':y='(in_h-out_h)/2'")
    return chain + post


def source_chain(s, D, n, fps, W, H):
    cover = f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H}"
    if s["ramp"]:  # 2x speed for 40 %, then slow motion 0.5x, landing on the beat
        a = 0.8 * D
        speed = f"setpts='if(lt(T,{a:.4f}),T/2,{0.4 * D:.4f}+(T-{a:.4f})*2)/TB'"
    else:
        speed = f"setpts=PTS/{s['speed']}"
    chain = [speed, cover, f"fps={fps}"]
    if s["in_fx"] == "stutter":
        chain += ["loop=loop=2:size=3:start=0", f"setpts=N/({fps}*TB)"]
    hold = n
    if s["freeze"]:
        hold = n - round(0.75 * fps)
    chain += [f"trim=end_frame={hold}", "setpts=PTS-STARTPTS",
              f"tpad=stop_mode=clone:stop={n + fps}", f"trim=end_frame={n}"]
    return chain


def source_needed(s, D):
    return (1.1 * D) if s["ramp"] else D * s["speed"]


def render_grid(s, segs, cfg, out):
    W, H = cfg["size"]
    fps, n = cfg["fps"], s["frames"]
    D = n / fps
    tiles = [x for x in segs if x["kind"] == "clip"][:9]
    tw, th, gap = (W - 4 * 24) // 3 // 2 * 2, (H - 4 * 24) // 3 // 2 * 2, 24
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=0xF4EFE6:s={W}x{H}:r={fps}:d={D + 1}"]
    fc, last = [], "[0:v]"
    bt = s["beat_times"]
    step = max(1, (len(bt) - 2)) / max(1, len(tiles))
    for i, c in enumerate(tiles):
        st = c["start"] if c["start"] is not None else max(0, (duration(c["file"]) - D) / 2)
        cmd += ["-ss", f"{st:.3f}", "-t", f"{D + 1:.3f}", "-i", c["file"]]
        appear = bt[min(len(bt) - 1, int(i * step))]
        fc.append(f"[{i + 1}:v]scale={tw}:{th}:force_original_aspect_ratio=increase,crop={tw}:{th},fps={fps},"
                  f"tpad=stop_mode=clone:stop={n + fps},setpts=PTS-STARTPTS,{GRADE.get(cfg.get('grade', 'none'), '') or 'null'}[t{i}]")
        x, y = gap + (i % 3) * (tw + gap), gap + (i // 3) * (th + gap)
        drop = f"{y}-60*max(0,1-(t-{appear:.3f})/0.18)"
        fc.append(f"{last}[t{i}]overlay=x={x}:y='{drop}':enable='gte(t,{appear:.3f})'[g{i}]")
        last = f"[g{i}]"
    fc.append(f"{last}fade=in:st=0:d=0.2:color=white,trim=end_frame={n},setsar=1,format=yuv420p[v]")
    run(cmd + ["-filter_complex", ";".join(fc), "-map", "[v]", "-r", str(fps),
               "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", out])


def render_segment(s, i, segs, cfg, tmp):
    W, H = cfg["size"]
    fps, n = cfg["fps"], s["frames"]
    D = n / fps
    out = os.path.join(tmp, f"seg{i:03d}.mp4")
    if s["kind"] == "grid":
        render_grid(s, segs, cfg, out)
        return out
    src, start = s["file"], s["start"]
    if start is None:
        start = max(0.0, (duration(src) - source_needed(s, D)) / 2)
    grade = GRADE.get(cfg.get("grade", "none"), "")
    s["drift"] = cfg.get("style", {}).get("slow_push_in", True)
    chain = source_chain(s, D, n, fps, W, H) + camera_chain(s, D, W, H) + ([grade] if grade else [])
    fc = ["[0:v]" + ",".join(chain) + "[base]"]
    cmd = ["ffmpeg", "-v", "error", "-y", "-ss", f"{start:.3f}", "-i", src]
    last = "[base]"

    # light leak: warm glowing blob sweeping across the frame around the cut
    if "leak" in (s["in_fx"], s["out_fx"]):
        e = []
        if s["in_fx"] == "leak":
            e.append("max(0,1-T/0.45)")
        if s["out_fx"] == "leak":
            e.append(f"max(0,1-({D:.4f}-T)/0.45)")
        env = e[0] if len(e) == 1 else f"max({e[0]},{e[1]})"
        blob = (f"exp(-((X-W*(0.2+0.9*{env}))*(X-W*(0.2+0.9*{env}))+(Y-H*0.35)*(Y-H*0.35))/(W*W*0.25))")
        cmd += ["-f", "lavfi", "-i", f"color=black:s=120x214:r={fps}:d={D + 1}"]
        fc.append(f"[1:v]format=rgb24,geq=r='255*{env}*{blob}':g='150*{env}*{blob}':b='50*{env}*{blob}',"
                  f"scale={W}:{H},gblur=sigma=40,setsar=1,format=gbrp[leak]")
        fc.append(f"{last}format=gbrp[lb];[lb][leak]blend=all_mode=screen:shortest=1,format=yuv420p[lk]")
        last = "[lk]"

    # polaroid freeze-frame: shutter flash, photo with a white border drops onto a blurred copy
    if s["freeze"]:
        tf = (n - round(0.75 * fps)) / fps
        label = (s.get("label") or "").replace("'", "").replace(":", " ")
        pw = int(W * 0.78) // 2 * 2
        fc.append(f"{last}split[pa][pb]")
        fc.append(f"[pa]boxblur=28:2:enable='gte(t,{tf:.3f})',eq=brightness=-0.12:enable='gte(t,{tf:.3f})'[pbg]")
        txt = (f",drawtext=fontfile={FONT}:text='{label}':fontsize=54:fontcolor=0x333333:x=(w-tw)/2:y=h-130"
               if label else "")
        fc.append(f"[pb]scale={pw}:-2,pad=iw+56:ih+210:28:28:white{txt},format=rgba,"
                  f"rotate=a=-0.05:c=none:ow=rotw(-0.05):oh=roth(-0.05)[pfg]")
        fc.append(f"[pbg][pfg]overlay=x=(W-w)/2:y='(H-h)/2-40+90*max(0,1-(t-{tf:.3f})/0.2)':"
                  f"enable='gte(t,{tf:.3f})'[pz]")
        fc.append(f"[pz]drawbox=color=white@0.95:t=fill:enable='between(t,{tf:.3f},{tf + 0.07:.3f})'[pf]")
        last = "[pf]"

    fc.append(f"{last}trim=end_frame={n},setsar=1,format=yuv420p[v]")
    run(cmd + ["-filter_complex", ";".join(fc), "-map", "[v]", "-an", "-r", str(fps),
               "-c:v", "libx264", "-preset", "veryfast", "-crf", "18", out])
    return out


# ---------------------------------------------------------------- audio
def sfx_events(segs, fps):
    ev = []
    for s in segs[1:]:
        t = round(s["t0"] * fps) / fps
        if s["transition"] in WHOOSH:
            ev.append(("whoosh", t))
        elif s["transition"] == "glitch":
            ev.append(("static", t))
        if s["freeze"]:
            ev.append(("shutter", (round(s["t0"] * fps) + s["frames"] - round(0.75 * fps)) / fps))
    return ev


SFX = {  # (generator, filters, seconds before the cut)
    "whoosh": ("anoisesrc=d=0.5:c=pink:a=0.9", "highpass=f=500,lowpass=f=5000,"
               "afade=t=in:d=0.3:curve=exp,afade=t=out:st=0.3:d=0.2,volume=0.55", 0.3),
    "static": ("anoisesrc=d=0.18:c=white:a=0.5", "bandpass=f=3000:w=2500,afade=t=out:st=0.1:d=0.08,volume=0.35", 0.0),
    "shutter": ("anoisesrc=d=0.14:c=white:a=1", "highpass=f=1800,"
                "volume='if(lt(t,0.025),1,if(between(t,0.08,0.11),0.8,0))':eval=frame,volume=0.6", 0.0),
}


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
    else:
        clicks = "+".join(f"between(t,{b - t_in:.3f},{b - t_in + 0.03:.3f})" for b in tl if t_in <= b <= total)
        inputs += ["-f", "lavfi", "-t", f"{total - t_in:.3f}", "-i",
                   f"aevalsrc='0.4*sin(2*PI*1500*t)*({clicks or 0})':s=48000"]
        song = "[1:a]anull[s]"
    d = int(t_in * 1000)
    muffle = intro.get("muffled_car_radio", True)
    lo = cut - t_in
    ef = cfg.get("end_fade", 1.0)
    fc = [song,
          f"[0:a]aresample=48000,volume={intro.get('own_sound_volume', 1.0)},afade=t=out:st={max(0, cut - 0.25):.3f}:d=0.25[a0]",
          "[s]asplit[s1][s2]",
          f"[s1]lowpass=f=700,lowpass=f=700,volume='if(lt(t,{lo:.3f}),{0.85 if muffle else 0},0)':eval=frame,afade=t=in:d=0.6[m]",
          f"[s2]volume='if(lt(t,{lo:.3f}),{0 if muffle else 1},1)':eval=frame{',afade=t=in:d=0.6' if not muffle else ''}[f]",
          f"[m][f]amix=inputs=2:normalize=0,adelay={d}|{d},afade=t=out:st={total - ef:.3f}:d={ef}[mus]"]
    mix = ["[a0]", "[mus]"]
    if cfg.get("style", {}).get("sound_effects", True):
        for j, (kind, t) in enumerate(sfx_events(segs, cfg["fps"])):
            src, rest, lead = SFX[kind]
            st = max(0.0, t - lead)
            inputs += ["-f", "lavfi", "-i", src]
            ms = int(st * 1000)
            fc.append(f"[{j + 2}:a]aresample=48000,aformat=channel_layouts=stereo,{rest},adelay={ms}|{ms}[x{j}]")
            mix.append(f"[x{j}]")
    fc.append(f"{''.join(mix)}amix=inputs={len(mix)}:normalize=0:duration=first,alimiter=limit=0.95[out]")
    # [a0] is short; pad it so duration=first covers the whole edit
    fc[1] = fc[1].replace("[a0]", f",apad=whole_dur={total:.3f}[a0]")
    run(["ffmpeg", "-v", "error", "-y"] + inputs + ["-filter_complex", ";".join(fc), "-map", "[out]",
         "-t", f"{total:.3f}", "-ac", "2", out])
    return out


# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", default=os.path.join(HERE, "edit.json"))
    ap.add_argument("--demo", type=int, default=0)
    ap.add_argument("--plan", action="store_true")
    a = ap.parse_args()
    cfg = json.load(open(a.config))
    segs, song_file, period, tl = plan(cfg, a.demo)
    fps = cfg["fps"]
    W, H = cfg["size"]
    total = sum(s["frames"] for s in segs) / fps

    lines = [f"{'#':>3}  {'start':>6}  {'end':>6}  {'len':>5}  beats  transition  extras        file"]
    for i, s in enumerate(segs):
        name = "(photo grid ending)" if s["kind"] == "grid" else os.path.basename(s["file"])
        extra = ("ramp " if s["ramp"] else "") + ("polaroid" if s["freeze"] else "")
        lines.append(f"{i + 1:>3}  {s['t0']:6.2f}  {s['t1']:6.2f}  {s['t1'] - s['t0']:5.2f}  "
                     f"{str(s['beats'] or '-'):>5}  {s['transition']:<10}  {extra:<12}  {name}")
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
        parts = []
        for i, s in enumerate(segs):
            print(f"  rendering {i + 1}/{len(segs)} ({s['transition']})", flush=True)
            parts.append(render_segment(s, i, segs, cfg, tmp))
        with open(os.path.join(tmp, "list.txt"), "w") as fh:
            fh.writelines(f"file '{x}'\n" for x in parts)
        video = os.path.join(tmp, "video.mp4")
        ef = cfg.get("end_fade", 1.0)
        vf = []
        stamp = cfg.get("style", {}).get("date_stamp", "")
        if stamp:  # camcorder date, after the song kicks in
            st = stamp.replace(":", "\\:").replace("'", "")
            grid_t = segs[-1]["t0"] if segs[-1]["kind"] == "grid" else total
            vf.append(f"drawtext=fontfile={MONO}:text='{st}':fontsize=50:fontcolor=0xFFA733:"
                      f"shadowcolor=0x000000@0.5:shadowx=3:shadowy=3:x=w-tw-70:y=h*0.115:"
                      f"enable='between(t,{segs[0]['t1']:.3f},{grid_t:.3f})'")
        if ef:
            vf.append(f"fade=out:st={total - ef:.3f}:d={ef}")
        run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", os.path.join(tmp, "list.txt"),
             "-vf", ",".join(vf) or "null", "-c:v", "libx264", "-preset", "medium", "-crf", "18",
             "-pix_fmt", "yuv420p", video])
        audio = build_audio(cfg, segs, song_file, tl, total, tmp)
        run(["ffmpeg", "-v", "error", "-y", "-i", video, "-i", audio, "-map", "0:v", "-map", "1:a",
             "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", "-shortest", p(cfg["output"])])
        print("Saved", p(cfg["output"]))
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
