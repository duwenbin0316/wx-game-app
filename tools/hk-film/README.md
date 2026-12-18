# 香港旅行短片

微信开发版上传前运行 `bash tools/hk-film/build.sh`。本地预览视频页前，在仓库根目录执行同一命令。需要 Bash、Python 3.11–3.14、venv、curl 和网络，构建环境使用 Ubuntu。生成的 MP4 和封面仅进入 `pkg-hk-film` 分包，Git 不跟踪这两个文件。

- `sources.py` 从 Wikimedia Commons 获取原始镜头。城市延时由 Smaty SHI 拍摄，电车由 divlio 拍摄，航拍由 Bert Brothers 拍摄，均采用 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)。
- 城堡和烟花照片取自已有攻略。春节烟花为 Michael Elleray 的 [Victoria Harbour Fireworks Display](https://commons.wikimedia.org/wiki/File:Victoria_Harbour_Fireworks_Display_(6834868007).jpg)，采用 [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/)。播放器的影像与配乐页提供原作链接和许可。
- `edit.py` 负责裁切、调速和镜头排序，`titles.py` 绘制字幕和路线，`score.py` 合成配乐。按 25 fps 输出 36 秒，章节时间与 `miniprogram/pkg-hk-film/chapters.js` 同步。
- 修改成片后同步更新播放器的本地缓存版本，并执行 `node --test tests/hk-film.test.js`。
