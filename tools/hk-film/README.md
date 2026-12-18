# 香港跨年 · 五天四晚

在 Ubuntu 仓库根目录运行 `bash tools/hk-film/build.sh` 后，用开发者工具打开视频页。需要 Python 3.11–3.14、venv、curl、网络和约 7 GB 临时空间。微信开发版构建自动执行。媒体文件留在打包目录，Git 只跟踪源码。构建会用实际文件摘要和长度覆盖 manifest.js 的开发占位值。

- 从 Wikimedia Commons 下载实拍视频。Smaty SHI 的城市延时、divlio 的电车及 Bert Brothers 的两段航拍采用 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。HingWahStreet 的 2025 年春节烟花采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。Deror_avi 的矿车及小镇大街采用 [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)，IamCristYe 的机场日落采用 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)。
- 经节选、分屏、裁切、调速、调色、字幕及配乐合成的短片按 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 提供。许可范围为成片。播放器下方可复制每个原作的完整标题、作者、网址与许可。
- 全片 36 秒、25 fps。五个章节与 chapters.js 对齐。720×1280 版按字节顺序存放在五个按需加载的资源分包，各段不能单独播放。打开播放页才异步读取并在本地合并，生成文件通过长度校验后才写入缓存。加载超时、设备不兼容或存储空间不足时使用随播放页提供的流畅版。
- 执行 `node --test tests/hk-film.test.js`。真机需验证冷启动、二次打开、断网回退、点按章节、返回暂停及全屏播放。
