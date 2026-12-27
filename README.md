# 微信小程序游戏合集

基于微信小程序云开发实现的游戏合集，包含八款游戏：联机五子棋、俄罗斯方块、推箱子、跑酷、苍穹之翼、贪吃蛇、2048、木螺母归色。全部使用原生微信 API，无第三方 UI 库。

## 游戏列表

| 游戏 | 说明 |
|------|------|
| **五子棋** | 15×15 棋盘，支持本地双人与联机对战、悔棋、音效 |
| **俄罗斯方块** | SRS 标准旋转系统，支持分模式或全部重置纪录 |
| **推箱子** | 24 关四档难度，点地走位、动态提示、分关续玩 |
| **跑酷** | 像素风横版跑酷，双跳 + 障碍物闪避 |
| **苍穹之翼** | 竖版射击，关卡 Boss、战机升级与勋章 |
| **贪吃蛇** | 木质像素风，吃 Bug 成长与金色奖励 |
| **2048** | 滑动合并染色木块，支持继续挑战 |
| **木螺母归色** | 同色螺母归柱，30 关、撤销、提示与本地进度 |

## 功能概览

- **[私人教练](docs/coach.md)**：28 天工作日午晚分练和周末室内计划、三档跟练、体感反馈、打卡和本机体重趋势。
- **联机大厅**：创建/加入房间、房间列表实时刷新
- **邀请好友**：创建房间后可直接邀请好友加入
- **五子棋对局**：交叉点落子、星位标记、悔棋（每人最多 3 次，需对方确认）
- **音效反馈**：自己/对手落子音效区分
- **云函数后端**：统一入口处理房间创建、加入、落子、修复与清理

## 目录结构

```
miniprogram/          小程序前端
  pages/
    home/             游戏合集首页
    gomoku/           五子棋（含联机）
    online/           联机大厅
    tetris/           俄罗斯方块
    sokoban/          推箱子
    runner/           跑酷
    skywing/          苍穹之翼
    snake/            贪吃蛇
    game2048/         2048
    nut-sort/         木螺母归色
  components/
    cloudTipModal/    云开发提示弹窗组件
cloudfunctions/
  quickstartFunctions/  云函数统一入口
```

## 快速开始

1. 使用微信开发者工具导入项目根目录
2. 配置云环境 ID（`miniprogram/envList.js`）
3. 部署云函数  
   在开发者工具中右键 `cloudfunctions/quickstartFunctions` → "上传并部署-云端安装依赖"
4. 启动模拟器，从首页选择游戏体验

## 木螺母归色

从大厅进入「木螺母归色」，点选柱子顶端的一枚，再点空柱或顶端同色的柱子放下。每种颜色各占满一根柱子即可过关。30 个固定关卡由可解状态逆推生成，前 10 关每柱 4 枚，中间 10 关 5 枚，最后 10 关 6 枚。

支持撤销、重开、路线提示、逐关解锁、最佳步数与音效开关。进度保存在本机 `nut_sort_save_v1`，无需部署云函数。规则、关卡和生命周期检查：

```bash
node --test tests/nut-sort.test.js
```

原生端验收步骤见 [木螺母归色开发说明](docs/nut-sort.md)。

## 云函数说明

云函数统一入口：`cloudfunctions/quickstartFunctions/index.js`

常用 `type`：

| type | 说明 |
|------|------|
| `createRoom` | 创建房间 |
| `getRoomList` | 获取房间列表 |
| `joinRoom` | 加入房间 |
| `makeMove` | 落子 |
| `getRoomInfo` | 获取房间信息 |
| `requestUndo` | 申请悔棋 |
| `respondUndo` | 响应悔棋 |
| `closeRoom` | 关闭房间 |
| `clearAllRooms` | 清空所有房间 |
| `repairRooms` | 修复历史房间字段异常 |

## 本地调试与多账号

使用"云开发本地调试" + 多账号模拟器可进行联机测试。  
若加入房间异常，先确保**云函数已重新部署**，必要时调用 `repairRooms` 修复历史数据。

## CI/CD

推送到 `master` 分支自动触发：
- `cloudfunctions/**` 变更 → 自动部署云函数到 TCB
- `miniprogram/**`、`project.config.json`、`tools/hk-film/**` 或上传工作流变更 → 自动上传小程序 v1.3.0

上传任务复用离线视频和发布工具缓存。更改视频生成脚本、章节或影片清单会触发重新生成。微信工具在压缩包超过 5 MiB 时自动切到 COS 上传，工作流会在达到 95% 时警告并在摘要中显示字节数。若需使用旧模板图片，请先移除对应的 `packOptions.ignore` 规则。

## 文档

- **`.mini-wiki/wiki/`** — 架构文档与 Mermaid 流程图
- **`CLAUDE.md`** — AI 助手代码库指南
- **`AGENTS.md`** — 开发规范与常用代码片段

## 参考文档

- [微信云开发文档](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/basis/getting-started.html)
- [微信小程序开发文档](https://developers.weixin.qq.com/miniprogram/dev/framework/)
