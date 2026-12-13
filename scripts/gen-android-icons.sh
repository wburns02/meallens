#!/usr/bin/env bash
# Regenerates Android launcher icons + splash from the iOS app icon (1024px, amber ring + fork on #131110).
# Needs ImageMagick 7 (`magick`). Run from the repo root. Idempotent.
set -euo pipefail
SRC=ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png
RES=android/app/src/main/res
BG='#131110'
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT

# Foreground art: amber on transparent, shrunk so the ring sits inside the 66/108 adaptive safe zone.
magick "$SRC" -fuzz 12% -transparent "$BG" -resize 86% -background none -gravity center -extent 1024x1024 "$tmp/fg.png"
# Monochrome (themed icons): opaque white shape from the same alpha.
magick "$tmp/fg.png" -channel RGB -fill white -colorize 100 +channel "$tmp/mono.png"

declare -A LEG=( [mdpi]=48 [hdpi]=72 [xhdpi]=96 [xxhdpi]=144 [xxxhdpi]=192 )
declare -A ADP=( [mdpi]=108 [hdpi]=162 [xhdpi]=216 [xxhdpi]=324 [xxxhdpi]=432 )
for d in mdpi hdpi xhdpi xxhdpi xxxhdpi; do
  l=${LEG[$d]}; a=${ADP[$d]}
  magick "$SRC" -resize ${l}x${l} "$RES/mipmap-$d/ic_launcher.png"
  magick "$SRC" -resize ${l}x${l} \( +clone -alpha extract -fill black -colorize 100 -draw "fill white circle $((l/2)),$((l/2)) $((l/2)),0" \) -alpha off -compose CopyOpacity -composite "$RES/mipmap-$d/ic_launcher_round.png"
  magick "$tmp/fg.png" -resize ${a}x${a} "$RES/mipmap-$d/ic_launcher_foreground.png"
  magick "$tmp/mono.png" -resize ${a}x${a} "$RES/mipmap-$d/ic_launcher_monochrome.png"
done

# Splash: dark field, icon centred at ~34% of the short side (full-bleed, drawn by Theme.SplashScreen background).
mk() { # w h out
  local w=$1 h=$2 s; s=$(( (w<h?w:h) * 34 / 100 ))
  magick -size ${w}x${h} "xc:$BG" \( "$SRC" -resize ${s}x${s} \) -gravity center -composite "$3"
}
mk 480 320 "$RES/drawable-land-mdpi/splash.png";    mk 320 480 "$RES/drawable-port-mdpi/splash.png"
mk 800 480 "$RES/drawable-land-hdpi/splash.png";    mk 480 800 "$RES/drawable-port-hdpi/splash.png"
mk 1280 720 "$RES/drawable-land-xhdpi/splash.png";  mk 720 1280 "$RES/drawable-port-xhdpi/splash.png"
mk 1600 960 "$RES/drawable-land-xxhdpi/splash.png"; mk 960 1600 "$RES/drawable-port-xxhdpi/splash.png"
mk 1920 1280 "$RES/drawable-land-xxxhdpi/splash.png"; mk 1280 1920 "$RES/drawable-port-xxxhdpi/splash.png"
mk 480 480 "$RES/drawable/splash.png"
echo ok
