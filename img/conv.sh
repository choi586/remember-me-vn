#!/bin/sh
# img/raw/*.png → img/*.jpg : 가장자리 종이 테두리를 4%씩 잘라 내고 너비 1600으로 줄인다
cd "$(dirname "$0")"
for f in raw/*.png; do n=$(basename "$f" .png)
  ffmpeg -y -loglevel error -i "$f" -vf "crop=iw*0.92:ih*0.92,scale=1600:-2" -q:v 4 "$n.jpg"
done
ls *.jpg | wc -l; du -sh .
