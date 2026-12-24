#!/usr/bin/env bash
# framed.sh <имя> <цвет стены> <куда.mp4> [crf]: ролик картины в своей раме, чтобы показать владельцу
set -euo pipefail; cd "$(dirname "$0")"; i=$1
read -r W H X Y < <(python3 -c "import json;q=json.load(open('out/$i/size.json'));print(q['w']*2,q['h']*2,int(q['art'][0]*2),int(q['art'][1]*2))")
ffmpeg -y -loglevel error -i "a/$i.mp4" -framerate 8 -stream_loop -1 -i "out/$i/%03d.png" -f lavfi -i "color=$2:s=${W}x$H:r=24" -filter_complex "[1]scale=iw*2:ih*2:flags=neighbor[f];[2][0]overlay=$X:$Y:shortest=1[a];[a][f]overlay=0:0:shortest=1,format=yuv420p" -c:v libx264 -preset fast -tune animation -crf "${4:-27}" -movflags +faststart "$3"
