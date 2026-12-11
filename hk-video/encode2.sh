#!/bin/bash
# Encode the portrait v2 frames: clean (no audio), with song, and caption guide.
set -e
cd "$(dirname "$0")"
SONG="$1"; OUT=out/final2; mkdir -p $OUT
F=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
ffmpeg -v error -y -framerate 30 -i out/full2/f%04d.png -vf "scale=1080:1920:flags=lanczos,format=yuv420p" -c:v libx264 -preset slow -crf 15 -movflags +faststart $OUT/HK_v2_portrait_clean_noaudio.mp4
ffmpeg -v error -y -i $OUT/HK_v2_portrait_clean_noaudio.mp4 -t 35 -i "$SONG" -map 0:v -map 1:a -c:v copy -af "afade=t=out:st=34.2:d=0.8" -c:a aac -b:a 256k -ar 48000 -shortest -movflags +faststart $OUT/HK_v2_portrait_with_song.mp4
# caption guide: boxes stay inside the 9:16 safe zone (clear of top 220 px, bottom 420 px, right 140 px)
D=""; i=1
while IFS='|' read -r s e x y; do
  D="$D,drawtext=fontfile=$F:text='LINE $i':x=$x:y=$y:fontsize=56:fontcolor=white:box=1:boxcolor=0xff2a6a@0.75:boxborderw=14:enable='between(t,$s,$e)'"; i=$((i+1))
done <<'POS'
0.3|3.8|(w-tw)/2|1250
4.1|5.0|80|300
5.0|7.6|80|380
10.9|13.1|(w-tw)/2-60|320
14.0|16.6|80|1180
16.6|20.1|(w-tw)/2-60|1300
20.8|24.4|80|420
24.5|27.3|(w-tw)/2-60|1350
28.0|30.4|(w-tw)/2-60|360
30.4|34.4|90|1150
POS
ffmpeg -v error -y -i $OUT/HK_v2_portrait_with_song.mp4 -vf "drawtext=fontfile=$F:text='%{pts\:hms}':x=40:y=240:fontsize=36:fontcolor=yellow:box=1:boxcolor=black@0.5$D" -c:v libx264 -preset medium -crf 20 -c:a copy $OUT/HK_v2_portrait_caption_guide.mp4
