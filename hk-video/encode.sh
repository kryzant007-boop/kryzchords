#!/bin/bash
# Encode rendered frames into the final videos.
set -e
cd "$(dirname "$0")"
SONG="$1"; OUT=out/final; mkdir -p $OUT
F=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf
V="scale=1080:1080:flags=lanczos,format=yuv420p"
# 1) clean video, no audio (for CapCut)
ffmpeg -v error -y -framerate 30 -i out/full/f%04d.png -vf "$V" -c:v libx264 -preset slow -crf 15 -movflags +faststart $OUT/HK_minecraft_clean_noaudio.mp4
# 2) with the song
ffmpeg -v error -y -i $OUT/HK_minecraft_clean_noaudio.mp4 -t 35 -i "$SONG" -map 0:v -map 1:a -c:v copy -af "afade=t=out:st=34.2:d=0.8" -c:a aac -b:a 256k -shortest -movflags +faststart $OUT/HK_minecraft_with_song.mp4
# 3) caption guide: shows where/when each lyric line goes (no lyrics)
D=""
i=1
while IFS='|' read -r s e x y; do
  D="$D,drawtext=fontfile=$F:text='LINE $i':x=$x:y=$y:fontsize=40:fontcolor=white:box=1:boxcolor=0xff2a6a@0.75:boxborderw=10:enable='between(t,$s,$e)'"
  i=$((i+1))
done <<'POS'
0.3|3.8|60|h-140
4.1|5.0|w-260|70
5.0|7.6|40|300
10.9|13.1|60|70
14.0|16.6|(w-tw)/2|h-220
16.6|20.1|w-240|320
20.8|24.4|60|(h-th)/2
24.5|27.3|(w-tw)/2|h-140
28.0|30.4|(w-tw)/2|160
30.4|34.4|w-330|440
POS
ffmpeg -v error -y -i $OUT/HK_minecraft_with_song.mp4 -vf "drawtext=fontfile=$F:text='%{pts\:hms}':x=w-tw-20:y=20:fontsize=28:fontcolor=yellow:box=1:boxcolor=black@0.5$D" -c:v libx264 -preset medium -crf 20 -c:a copy $OUT/HK_minecraft_caption_guide.mp4
