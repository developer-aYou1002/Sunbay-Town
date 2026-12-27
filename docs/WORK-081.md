# WORK-081 · 水磨坊同场景试验

运行 node tools/phase1/build.cjs 外部空目录 可生成离线 Canvas 样板。再传入本地有权使用的 Cocos Engine 3.8.0 核心 IIFE（全局 ccm，包含 Node）可启用节点按钮。此次使用前期磨坊样板的 cc.js，SHA-256 为 9e3ad21311ccadb363b6897cdbc8190f45e84433062ad6abc7a7b78a5cc94608。引擎和游戏资源均不重复提交。打开 scene.html。执行 node tests/phase1.cjs 外部目录/scene.html --nodes，纯 Canvas 测试省去最后一个参数。

两条路径同用 production.png 二级磨坊、900×500 逻辑视口、同一台相机与同一个 [080 会话](WORK-080.md)。一条直接设置矩阵，一条用真实引擎父子节点的 worldMatrix。像素均由 Canvas 2D 绘制，不以节点开销推断 Creator 的 GPU 性能。加工按钮代送三圈输入，离开按钮向前推进 15 秒。试验中使用页签会话存储，独立于正式档。

初玩核对拖图、放大、归位、点击、连续两份、离开、切换节点。发现拖动能丢失主体、刷新会丢在制单。加镜头边界、同页签重放和实际离开时间补偿，文字变化才更新界面。复玩两条路径，拖动后位置均为 (533.33,275.23)，倍率 1.15，重载和重复离开后都是 6 麦 2 粉，队列空。主线实际转磨、退第二单、重载回订单仍为 10 麦 1 粉。复用 [079](WORK-079.md) 同版本回归，另验证工作区、解压包单测。

## Creator 构建探针

[MillProbe.ts](../tools/phase1/MillProbe.ts) 提供 3.8 组件候选，已做 TypeScript 语法转译。目标工程在场景挂载组件并绑定同一磨坊 Sprite、Label、拖动区与按钮，启动时 bind 会话和毫秒时钟。尚无编辑器生成的场景、类型验证或可运行的原生包。此机没有 Creator 可执行文件，以下两个目标在启动 CLI 前均报文件不存在，退出码 127。补齐编辑器、场景、Android SDK 与 NDK 后方能验证。

```sh
CREATOR=/Applications/Cocos/Creator/3.8.0/CocosCreator.app/Contents/MacOS/CocosCreator
"$CREATOR" --project "$PROJECT" --build "platform=web-mobile"
"$CREATOR" --project "$PROJECT" --build "platform=android"
```

当前 Android 路径仍为 python3 tools/android.py 打包 game/ 的 WebView。079 隔离壳验证的是 WebView。此次按计划记录候选构建失败，原生迁移门槛未通过。
