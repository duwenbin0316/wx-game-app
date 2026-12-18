#!/usr/bin/env bash
# Build only local subpackage resources. Never upload media to a third-party host or print their contents.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
output="$ROOT/miniprogram/pkg-hk-film"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cd "$work"
cp "$ROOT"/tools/hk-film/*.py .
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
ffmpeg -hide_banner -loglevel warning -y -f rawvideo -video_size 720x1280 -pixel_format yuv420p -framerate 25 -i film.yuv \
  -f rawvideo -video_size 720x1280 -pixel_format rgba -framerate 25 -i titles.rgba \
  -filter_complex "[0:v]setpts=N/(25*TB)[v];[v][1:v]overlay=shortest=1,fade=t=out:st=35.45:d=0.55,format=yuv420p[out]" \
  -map '[out]' -an -c:v libx264 -preset veryfast -crf 13 -r 25 -frames:v 900 master.mp4

# Keep the opening frame and all five chapter marks directly seekable.
encode() {
  local name="$1" size="$2" rate="$3" sound="$4"
  local opts=(-vf "scale=$size:flags=lanczos" -c:v libx264 -preset medium -pix_fmt yuv420p
    -profile:v high -level 3.1 -b:v "$rate" -g 60 -force_key_frames 2.4,7.2,14.4,21.6,28.8,33.6
    -passlogfile "$name")
  ffmpeg -v error -y -i master.mp4 -an "${opts[@]}" -pass 1 -f null /dev/null
  ffmpeg -v error -y -i master.mp4 -i score.wav "${opts[@]}" -pass 2 -c:a aac -b:a "$sound" \
    -movflags +faststart -metadata title='香港跨年 · 五天四晚' \
    -metadata copyright='CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/' \
    -metadata artist='Smaty SHI, Bert Brothers, divlio, HingWahStreet, Deror_avi, IamCristYe' "$name.mp4"
  ffmpeg -hide_banner -xerror -i "$name.mp4" -f null - 2>&1 | tail -22
  frames=$(ffmpeg -v error -i "$name.mp4" -an -f framemd5 - | grep -c '^0,')
  test "$frames" = 900
}
encode hd 720:1280 1900k 112k
encode guide 432:768 310k 64k
ffmpeg -v error -ss 1.4 -i hd.mp4 -frames:v 1 -q:v 3 poster.jpg
for rendition in hd guide; do
  ffmpeg -nostats -hide_banner -i "$rendition.mp4" -i master.mp4 -an \
    -filter_complex '[0:v]scale=720:1280:flags=lanczos[compare];[compare][1:v]ssim' -f null - 2>&1 | grep 'SSIM Y:'
done
stat -c '%n %s' hd.mp4 guide.mp4 poster.jpg
cp guide.mp4 poster.jpg "$output/"
python pack.py "$output"
