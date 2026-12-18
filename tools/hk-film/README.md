# 香港跨年 · 五天四晚

在 Ubuntu 仓库根目录运行 `bash tools/hk-film/build.sh` 后，用开发者工具打开视频页。需要 Python 3.11–3.14、venv、curl、网络和约 7 GB 临时空间。微信开发版构建自动执行。流畅版和封面进入视频分包。构建时写入微信云文件标识，未配置标识的本地预览使用流畅版。

- 从 Wikimedia Commons 下载实拍视频。Smaty SHI 的城市延时、divlio 的电车及 Bert Brothers 的两段航拍采用 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。HingWahStreet 的 2025 年春节烟花采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。Deror_avi 的矿车及小镇大街采用 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，IamCristYe 的机场日落采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。
- 经节选、分屏、裁切、调速、调色、字幕及配乐合成的短片按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 提供。许可范围为成片。播放器下方可复制每个原作的完整标题、作者、网址与许可。
- 全片 36 秒、25 fps。五个章节与 chapters.js 对齐。720×1280 高清版保存在微信云存储。打开视频页时按需下载，校验长度后缓存。可手动切到流畅版，网络超时或下载失败时自动回退。
- 执行 `node --test tests/hk-film.test.js`。真机需验证冷启动、二次打开、断网回退、点按章节、返回暂停及全屏播放。

本地复现高清片可执行 `HK_HD_OUTPUT="$PWD/guide-hd.mp4" bash tools/hk-film/build.sh`。常规开发版构建只解析已有云文件的标识，不会上传视频。更换成片时需同步更新云端文件、manifest.js 中的 SHA-256 前 16 位和字节数。
