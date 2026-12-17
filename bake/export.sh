#!/bin/sh
# Turns bake/out pictures into the web files in public/room
cd "$(dirname "$0")/out" || exit 1
R=../../public/room
for m in day night; do
  [ -f room-$m.png ] || continue
  ffmpeg -v error -y -i room-$m.png -c:v libwebp -quality 84 -compression_level 6 $R/$m.webp
  ffmpeg -v error -y -i room-$m.png -vf "scale=1440:-2" -c:v libwebp -quality 78 $R/$m-small.webp
  ffmpeg -v error -y -i room-$m.png -vf "scale=480:-2,gblur=sigma=11" -c:v libwebp -quality 88 $R/$m-blur.webp
done
ffmpeg -v error -y -i tex/wallpaper.png -vf scale=924:600 -c:v libwebp -quality 85 $R/wallpaper.webp
ls -la $R
