#!/usr/bin/env bash
# Build only local subpackage resources. Never upload media to a third-party host or print their contents.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
output="$ROOT/miniprogram/pkg-hk-film"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"
cp "$ROOT"/tools/hk-film/*.py .
mkdir -p miniprogram/pkg-hk-trip/images
cp "$ROOT"/miniprogram/pkg-hk-trip/images/{disneyland,fireworks}.jpg miniprogram/pkg-hk-trip/images/
python3 -m venv venv
source venv/bin/activate
python -m pip install --quiet imageio-ffmpeg==0.6.0 numpy==2.4.2 Pillow==12.1.1
ln -s "$(python -c 'import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())')" "$VIRTUAL_ENV/bin/ffmpeg"
for font in Sans-Regular Serif-Bold; do
  dir=${font%-*}
  curl --max-time 90 --retry 3 -fsSL "https://raw.githubusercontent.com/notofonts/noto-cjk/main/$dir/OTF/SimplifiedChinese/Noto${dir}CJKsc-${font#*-}.otf" -o "$dir.otf"
done
python sources.py
python score.py
python edit.py
python titles.py > titles.rgba
ffmpeg -hide_banner -loglevel warning -y -f rawvideo -video_size 540x960 -pixel_format yuv420p -framerate 25 -i film.yuv \
  -f rawvideo -video_size 540x960 -pixel_format rgba -framerate 25 -i titles.rgba \
  -filter_complex "[0:v]setpts=N/(25*TB)[v];[v][1:v]overlay=shortest=1,fade=t=in:d=0.28,fade=t=out:st=35.45:d=0.55,format=yuv420p[out]" \
  -map '[out]' -an -c:v libx264 -preset veryfast -crf 13 -r 25 -frames:v 900 master.mp4

# Keep the video under 1.49 MB so the app stays within the direct upload budget.
for pass in 1 2; do
  if [ $pass = 1 ]; then
    ffmpeg -v error -y -i master.mp4 -vf scale=432:768 -an -c:v libx264 -preset slow -b:v 265k -g 60 -pass 1 -f null /dev/null
  else
    ffmpeg -v error -y -i master.mp4 -i score.wav -vf scale=432:768 -c:v libx264 -preset slow -b:v 265k -g 60 -pass 2 -pix_fmt yuv420p -profile:v high -level 3.1 -c:a aac -b:a 48k -movflags +faststart -metadata title='香港跨年 · 五天四晚' -metadata artist='Footage credits in the guide' guide.mp4
  fi
done
ffmpeg -hide_banner -i guide.mp4 -f null - 2>&1 | tail -25
ffmpeg -v error -ss 1.45 -i guide.mp4 -frames:v 1 -q:v 4 poster.jpg
test "$(stat -c %s guide.mp4)" -lt 1490000
ffmpeg -xerror -v error -i guide.mp4 -f null -
frames=$(ffmpeg -v error -i guide.mp4 -an -f framemd5 - | grep -c '^0,')
echo "Frame count: $frames"
test "$frames" = 900
sha256sum guide.mp4 poster.jpg
stat -c '%n %s' guide.mp4 poster.jpg
cp guide.mp4 poster.jpg "$output/"
