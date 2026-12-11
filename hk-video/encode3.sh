#!/bin/bash
# Kiss Me: encode frames, splice in the real datamosh + bloom at 38.57 s, make a caption guide. No audio.
set -e
cd "$(dirname "$0")"; OUT=out/final3; T=out/tmp3; mkdir -p $OUT $T
F=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
V="scale=1080:1920:flags=lanczos,format=yuv420p"
# part 1: 0 .. frame 1126 (37.53 s)
ffmpeg -v error -y -framerate 30 -i out/full3/f%04d.png -frames:v 1127 -vf "$V" -c:v libx264 -preset slow -crf 15 $T/p1.mp4
# datamosh: A = 1127..1156 (the last second of fireflies), B = 1157..1244 (final kiss); B's keyframe is removed, one motion frame repeated (bloom)
ffmpeg -v error -y -framerate 30 -start_number 1127 -i out/full3/f%04d.png -frames:v 30 -c:v libx264 -crf 10 -pix_fmt yuv420p $T/A.mp4
ffmpeg -v error -y -framerate 30 -start_number 1157 -i out/full3/f%04d.png -frames:v 88 -c:v libx264 -crf 10 -pix_fmt yuv420p $T/B.mp4
python3 tools/datamosh.py $T/A.mp4 $T/B.mp4 $T/mosh_raw.mp4 --bloom 10 --bloom-at 2 --size 1080x1920 --q 2
# keep the result exactly 118 frames so the end still lands on 41.5 s
ffmpeg -v error -y -i $T/mosh_raw.mp4 -vf "trim=end_frame=118,$V" -c:v libx264 -preset slow -crf 15 $T/p2.mp4
printf "file '%s'\nfile '%s'\n" "$PWD/$T/p1.mp4" "$PWD/$T/p2.mp4" > $T/list.txt
ffmpeg -v error -y -f concat -safe 0 -i $T/list.txt -c copy -movflags +faststart $OUT/KissMe_minecraft_1080x1920.mp4
# caption guide: LINE boxes at the caption maker's preset positions, timed to the user's lines
D=""; i=1
while IFS='|' read -r s e x y; do
  D="$D,drawtext=fontfile=$F:text='LINE $i':x=$x:y=$y:fontsize=56:fontcolor=white:box=1:boxcolor=0xff2a6a@0.75:boxborderw=14:enable='between(t,$s,$e)'"; i=$((i+1))
done <<'POS'
0.00|4.84|(w-tw)/2|300
5.47|9.84|80|300
10.20|14.27|w-tw-160|300
14.78|19.04|(w-tw)/2|1380
19.40|24.07|(w-tw)/2|300
24.46|29.32|80|1380
29.60|33.55|(w-tw)/2|300
33.72|38.09|(w-tw)/2|900
39.05|41.48|(w-tw)/2|1380
POS
ffmpeg -v error -y -i $OUT/KissMe_minecraft_1080x1920.mp4 -vf "drawtext=fontfile=$F:text='%{pts\:hms}':x=40:y=240:fontsize=36:fontcolor=yellow:box=1:boxcolor=black@0.5$D" -c:v libx264 -preset medium -crf 20 $OUT/KissMe_caption_guide.mp4
