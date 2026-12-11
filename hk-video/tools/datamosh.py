#!/usr/bin/env python3
"""Real codec datamosh for a cut between two clips (MPEG-4 Part 2 I-frame removal + P-frame bloom).

Usage:
  python3 datamosh.py A.mp4 B.mp4 out.mp4 [--bloom N] [--bloom-at K] [--size 1080x1920] [--q 3]
    A, B       clips (or image sequences via ffmpeg patterns) on each side of the cut
    --bloom N  repeat one P-frame of clip B N extra times (motion 'blooms' and swirls); 0 = off
    --bloom-at frame index inside clip B to repeat (default 2)
How it works: both clips are encoded as MPEG-4 with no B-frames and one keyframe each; the keyframe that
starts clip B is deleted, so B's motion vectors are applied to A's last picture (the 'melt').
"""
import argparse, subprocess, tempfile, os, sys

def run(args):
    r = subprocess.run(args, capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr[-2000:])

def encode(src, dst, size, q):
    w, h = size.split('x')
    run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-an', '-vf', f'scale={w}:{h}', '-c:v', 'mpeg4', '-q:v', str(q),
         '-g', '100000', '-bf', '0', '-sc_threshold', '1000000000', '-f', 'm4v', dst])

def split_vops(data):
    """Return (header, [(type, bytes)]) where type 0=I, 1=P, 2=B."""
    marks = []; i = data.find(b'\x00\x00\x01\xb6')
    while i != -1: marks.append(i); i = data.find(b'\x00\x00\x01\xb6', i + 4)
    if not marks: sys.exit('no VOPs found')
    vops = []
    for n, s in enumerate(marks):
        e = marks[n + 1] if n + 1 < len(marks) else len(data)
        vops.append(((data[s + 4] >> 6) & 3, data[s:e]))
    return data[:marks[0]], vops

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('a'); ap.add_argument('b'); ap.add_argument('out')
    ap.add_argument('--bloom', type=int, default=0); ap.add_argument('--bloom-at', type=int, default=2)
    ap.add_argument('--size', default='1080x1920'); ap.add_argument('--q', type=int, default=3); ap.add_argument('--fps', default='30')
    o = ap.parse_args()
    with tempfile.TemporaryDirectory() as d:
        ea, eb = os.path.join(d, 'a.m4v'), os.path.join(d, 'b.m4v')
        encode(o.a, ea, o.size, o.q); encode(o.b, eb, o.size, o.q)
        ha, va = split_vops(open(ea, 'rb').read()); hb, vb = split_vops(open(eb, 'rb').read())
        frames = [v for _, v in va]
        bframes = [(t, v) for t, v in vb if t != 0]          # delete clip B's keyframe(s)
        for k, (t, v) in enumerate(bframes):
            frames.append(v)
            if o.bloom and k == o.bloom_at: frames.extend([v] * o.bloom)   # repeat one motion frame
        mo = os.path.join(d, 'mosh.m4v'); open(mo, 'wb').write(ha + b''.join(frames))
        run(['ffmpeg', '-v', 'error', '-y', '-r', o.fps, '-f', 'm4v', '-i', mo, '-c:v', 'libx264', '-crf', '16',
             '-pix_fmt', 'yuv420p', '-r', o.fps, o.out])
    print(f'wrote {o.out}  ({len(va)} + {len(bframes)} frames, bloom {o.bloom})')

if __name__ == '__main__': main()
