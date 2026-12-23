#!/usr/bin/env bash
# Собрать всё, что показывает страница: рамы, гостей, ролики, живые картины. Ролики пишутся минут пять, остальное быстро.
# build.sh frames | people | things | video | statue | live | all
set -euo pipefail
cd "$(dirname "$0")"; R=$(cd ../.. && pwd); W=$R/works; mkdir -p a live out; ES="$R/tools/studio/node_modules/esbuild"
bundle() { node -e "require('$ES').build({entryPoints:['$1'],bundle:true,platform:'node',format:'esm',target:'node22',outfile:'$2',logLevel:'error',alias:{'@art':'${3:-$W}'}})"; }
frames() {
  bundle "$W/ramy/src/render.ts" "$W/ramy/dist/render.mjs"
  for i in astral nadvoe rognit mona kvadrat dotyanulsya murlen shmyg raskat gravis ponchik zenit; do rm -rf "out/$i"; for k in 0 1 2 3; do echo "$i 32 out/$i $k 4"; done; done | xargs -P 3 -L 1 node "$W/ramy/dist/render.mjs"
  python3 pack.py out a
}
people() { bundle "$W/ramy/src/people.ts" "$W/ramy/dist/people.mjs"; node "$W/ramy/dist/people.mjs" a; }
things() { bundle "$W/ramy/src/things.ts" "$W/ramy/dist/things.mjs"; for k in 0 1 2 3; do node "$W/ramy/dist/things.mjs" out/things all $k 4 & done; wait; python3 things.py out/things a; }
video() { # семя, с какой секунды, сколько секунд — от исходной позы до исходной позы
  bundle "$PWD/record.ts" out/rec_astral.mjs "$W/astral"; bundle "$PWD/record.ts" out/rec_nadvoe.mjs "$W/nadvoe"; bundle "$PWD/record.ts" out/rec_mona.mjs "$W/mona"; bundle "$PWD/record.ts" out/rec_kvadrat.mjs "$W/kvadrat"
  node out/rec_astral.mjs 2 7 90 a/astral.mp4 29 & node out/rec_nadvoe.mjs 4 40 60 a/nadvoe.mp4 32 & node out/rec_mona.mjs 6 7 150 a/mona.mp4 30 & node out/rec_kvadrat.mjs 2 0 115 a/kvadrat.mp4 28 & # квадрат: круг и стук
  wait; trio; cats & # три секретные из старой мастерской
  (cd "$W/rognit" && node tools/build.mjs && node dist/render.mjs life 60 1 "$W/istina/out/rognit.mp4" 2 4) && ffmpeg -y -loglevel error -i out/rognit.mp4 -c:v libx264 -preset slow -tune animation -crf 30 -pix_fmt yuv420p -movflags +faststart a/rognit.mp4 & wait
  story; for i in astral nadvoe rognit mona kvadrat dotyanulsya murlen shmyg raskat gravis ponchik zenit; do case $i in dotyanulsya) at=106;; murlen) at=36;; shmyg) at=22;; raskat) at=25.6;; gravis) at=0;; ponchik) at=0;; zenit) at=41;; *) at=0;; esac # обложка: лучшая поза, а не первый кадр
    ffmpeg -y -loglevel error -ss $at -i "a/$i.mp4" -frames:v 1 -vf scale=iw/2:ih/2:flags=neighbor "a/$i.png"; done
}
trio() { for i in murlen shmyg raskat; do bundle "$PWD/record.ts" out/rec_$i.mjs "$W/$i"; done
  # каждый ролик от исходной позы до исходной и со всеми номерами; Раскат длинный, пишем половинами
  node out/rec_murlen.mjs 1 23 58 a/murlen.mp4 25 & node out/rec_shmyg.mjs 2 11 110 a/shmyg.mp4 25 & node out/rec_raskat.mjs 2 15 60 out/r0.mp4 26 & node out/rec_raskat.mjs 2 79 60 out/r1.mp4 26 & wait
  printf 'file r0.mp4\nfile r1.mp4\n' > out/r.txt; ffmpeg -y -loglevel error -f concat -i out/r.txt -c:v libx264 -preset medium -tune animation -crf 29 -pix_fmt yuv420p -movflags +faststart a/raskat.mp4; }
parts() { # <имя> <семя> <crf> <[другое семя/]с какой секунды:сколько>…, начало только из списка «дома»: ролик по кускам от исходной позы до исходной, по четыре сразу, потом склейка без пересжатия
  local i=$1 s=$2 q=$3 n=0; shift 3; bundle "$PWD/record.ts" "out/rec_$i.mjs" "$W/$i";
  for c in "$@"; do z=$s; case $c in */*) z=${c%/*}; c=${c#*/};; esac; echo "$z ${c%:*} ${c#*:} out/p_$i$n.mp4 $q"; n=$((n+1)); done | xargs -P 4 -L 1 node "out/rec_$i.mjs"
  for k in $(seq 0 $(($#-1))); do echo "file p_$i$k.mp4"; done > "out/$i.txt"; ffmpeg -y -loglevel error -f concat -i "out/$i.txt" -c copy -movflags +faststart "a/$i.mp4"; }
cats() { parts gravis 1 28 12:24 36:16 52:32 84:16 100:28; parts ponchik 1 29 8:16 24:36 60:24 84:16 100:36 136:20 156:36; parts zenit 1 33 208:48 16:32 48:40 256:64 88:24 2/264:32 112:40 152:16; }
story() { # «Дотянулся» длинный, четыре минуты: круг режем на 12 долей, считаем по четыре, потом склеиваем
  bundle "$PWD/round.ts" out/round.mjs "$W/dotyanulsya"; seq 0 11 | xargs -P 4 -I{} node out/round.mjs 1 {} 12 out/d{}.mp4 32
  for k in $(seq 0 11); do echo "file d$k.mp4"; done > out/d.txt; ffmpeg -y -loglevel error -f concat -i out/d.txt -c copy -movflags +faststart a/dotyanulsya.mp4
}
statue() { bundle "$PWD/statue.ts" out/statue.mjs "$W/sfinks"; for i in story tongue stone; do node out/statue.mjs $i a; done; bundle "$PWD/still.ts" out/still.mjs "$W/sfinks"; node out/still.mjs a/x-sfinks.png; }
live() { for i in astral nadvoe mona kvadrat dotyanulsya sfinks murlen shmyg raskat gravis ponchik zenit; do node "$R/tools/studio/studio.mjs" build $i; done; for i in astral nadvoe rognit mona kvadrat dotyanulsya sfinks murlen shmyg raskat gravis ponchik zenit; do cp "$W/$i/dist/index.html" "live/$i.html"; done; }
if [ "${1:-all}" = all ]; then frames; people; things; video; statue; live; else "$@"; fi
