#!/usr/bin/env bash
# Собрать всё, что показывает страница: рамы, гостей, ролики, живые картины. Ролики пишутся минут пять, остальное быстро.
# build.sh frames | people | things | video | statue | live | all
set -euo pipefail
cd "$(dirname "$0")"; R=$(cd ../.. && pwd); W=$R/works; mkdir -p a live out; ES="$R/tools/studio/node_modules/esbuild"
COMMON="marshal kotel klubok klepa pluh prishchur fyu plush skolzik bulk polus strazh baran ten smalta stirka" # обычные живые картины: новую дописать сюда и строкой в commons()
PICS="astral nadvoe rognit mona kvadrat dotyanulsya murlen shmyg raskat gravis ponchik zenit $COMMON"
bundle() { node -e "require('$ES').build({entryPoints:['$1'],bundle:true,platform:'node',format:'esm',target:'node22',outfile:'$2',logLevel:'error',alias:{'@art':'${3:-$W}'}})"; }
frames() {
  bundle "$W/ramy/src/render.ts" "$W/ramy/dist/render.mjs"
  for i in ${@:-$PICS}; do rm -rf "out/$i"; for k in 0 1 2 3; do echo "$i 32 out/$i $k 4"; done; done | xargs -P 3 -L 1 node "$W/ramy/dist/render.mjs"
  python3 pack.py out a ${@:-$PICS}
}
people() { bundle "$W/ramy/src/people.ts" "$W/ramy/dist/people.mjs"; node "$W/ramy/dist/people.mjs" a; }
things() { bundle "$W/ramy/src/things.ts" "$W/ramy/dist/things.mjs"; for k in 0 1 2 3; do node "$W/ramy/dist/things.mjs" out/things all $k 4 & done; wait; python3 things.py out/things a; }
video() { # семя, с какой секунды, сколько секунд — от исходной позы до исходной позы
  bundle "$PWD/record.ts" out/rec_astral.mjs "$W/astral"; bundle "$PWD/record.ts" out/rec_nadvoe.mjs "$W/nadvoe"; bundle "$PWD/record.ts" out/rec_mona.mjs "$W/mona"; bundle "$PWD/record.ts" out/rec_kvadrat.mjs "$W/kvadrat"
  node out/rec_astral.mjs 2 7 90 a/astral.mp4 29 & node out/rec_nadvoe.mjs 4 40 60 a/nadvoe.mp4 32 & node out/rec_mona.mjs 6 7 150 a/mona.mp4 30 & node out/rec_kvadrat.mjs 2 0 115 a/kvadrat.mp4 28 & # квадрат: круг и стук
  wait; trio; cats & # три секретные из старой мастерской
  (cd "$W/rognit" && node tools/build.mjs && node dist/render.mjs life 60 1 "$W/istina/out/rognit.mp4" 2 4) && ffmpeg -y -loglevel error -i out/rognit.mp4 -c:v libx264 -preset slow -tune animation -crf 30 -pix_fmt yuv420p -movflags +faststart a/rognit.mp4 & wait
  story; commons $COMMON; covers $PICS
}
covers() { for i in "$@"; do case $i in dotyanulsya) at=106;; murlen) at=34;; shmyg) at=22;; raskat) at=38;; gravis) at=19.8;; ponchik) at=18;; zenit) at=41;; marshal) at=0;; kotel) at=2.2;; klubok) at=4;; klepa) at=0;; pluh) at=4;; prishchur) at=20;; fyu) at=4;; plush) at=0.5;; skolzik) at=0.5;; bulk) at=0.5;; polus) at=0.5;; strazh) at=0.5;; baran) at=0.6;; ten) at=0.5;; smalta) at=0.5;; stirka) at=0.5;; fyu) at=1;; plush) at=0.5;; skolzik) at=0.5;; bulk) at=0.5;; polus) at=0.5;; strazh) at=0.5;; baran) at=0.6;; ten) at=0.5;; smalta) at=0.5;; stirka) at=0.5;; *) at=0;; esac # обложка: лучшая поза, а не первый кадр
    ffmpeg -y -loglevel error -ss $at -i "a/$i.mp4" -frames:v 1 -vf scale=iw/2:ih/2:flags=neighbor "a/$i.png"; done; }
trio() { # каждый ролик от исходной позы до исходной и со всеми номерами
  parts murlen 1 33 8:24 32:20 52:24 76:40
  parts shmyg 2 33 40:36 12:28 128:36 164:44 76:28 104:24
  parts raskat 1 35 144:32 216:16 176:40 48:24 72:32 104:40 16:32 232:32; }
parts() { # <имя> <семя> <crf> <[другое семя/]с какой секунды:сколько>…, начало только из списка «дома»: ролик по кускам от исходной позы до исходной, по четыре сразу, потом склейка без пересжатия
  local i=$1 s=$2 q=$3 n=0; shift 3; bundle "$PWD/record.ts" "out/rec_$i.mjs" "$W/$i";
  for c in "$@"; do z=$s; case $c in */*) z=${c%/*}; c=${c#*/};; esac; echo "$z ${c%:*} ${c#*:} out/p_$i$n.mp4 $q"; n=$((n+1)); done | xargs -P 4 -L 1 node "out/rec_$i.mjs"
  for k in $(seq 0 $(($#-1))); do echo "file p_$i$k.mp4"; done > "out/$i.txt"; ffmpeg -y -loglevel error -f concat -i "out/$i.txt" -c copy -movflags +faststart "a/$i.mp4"; }
cats() { parts gravis 2 30 68:32 12:16 28:40 100:32 132:24 156:16 172:28; parts ponchik 2 30 76:28 104:36 8:16 24:36 192:16 208:40 140:16 156:36 248:16; parts zenit 1 33 208:48 16:32 48:40 256:64 88:24 2/264:32 112:40 152:16; }
commons() { for i in "$@"; do case $i in
  marshal) parts marshal 1 31 60:8 12:20 32:16 0:12;;
  kotel) parts kotel 1 31 24:12 0:16 16:8 44:12;;
  klubok) parts klubok 1 31 56:16 44:12 0:16 32:12 72:16;;
  klepa) parts klepa 1 31 24:12 0:8 8:16 36:8 52:12;;
  pluh) parts pluh 1 31 32:8 40:16 8:12 68:16 20:12 0:8;;
  prishchur) parts prishchur 1 31 68:16 12:12 24:12 36:12 48:8;;
  fyu) parts fyu 1 31 72:16 24:12 12:12 48:12 36:12;;
  plush) parts plush 1 31 44:16 12:12 0:12 24:16 72:12;;
  skolzik) parts skolzik 1 31 92:16 16:12 0:16 48:12 152:12;;
  bulk) parts bulk 1 31 12:12 28:20 0:12 60:12 172:12;;
  polus) parts polus 1 31 52:12 16:20 0:16 100:20 36:16;;
  strazh) parts strazh 1 31 68:32 0:20 20:20 40:28;;
  baran) parts baran 1 31 16:16 32:16 0:16 148:16 64:20;;
  ten) parts ten 1 31 72:16 12:16 0:12 28:12 88:12;;
  smalta) parts smalta 1 31 36:16 72:12 0:20 84:12 20:16;;
  stirka) parts stirka 1 31 16:20 36:16 0:16 52:12 64:12 292:4;;
esac; done; }
story() { # «Дотянулся» длинный, четыре минуты: круг режем на 12 долей, считаем по четыре, потом склеиваем
  bundle "$PWD/round.ts" out/round.mjs "$W/dotyanulsya"; seq 0 11 | xargs -P 4 -I{} node out/round.mjs 1 {} 12 out/d{}.mp4 32
  for k in $(seq 0 11); do echo "file d$k.mp4"; done > out/d.txt; ffmpeg -y -loglevel error -f concat -i out/d.txt -c copy -movflags +faststart a/dotyanulsya.mp4
}
statue() { bundle "$PWD/statue.ts" out/statue.mjs "$W/sfinks"; for i in story tongue stone; do node out/statue.mjs $i a; done; bundle "$PWD/still.ts" out/still.mjs "$W/sfinks"; node out/still.mjs a/x-sfinks.png; }
live() { L=${@:-$PICS sfinks}; for i in $L; do [ $i = rognit ] || node "$R/tools/studio/studio.mjs" build $i; done; for i in $L; do cp "$W/$i/dist/index.html" "live/$i.html"; done; }
if [ "${1:-all}" = all ]; then frames; people; things; video; statue; live; else "$@"; fi
