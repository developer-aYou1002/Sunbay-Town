# 晴湾小镇 · Sunbay Town

手机横屏优先的田园经营游戏。从一座小院开始，种下第一片麦田，交付街坊订单，逐步建设河湾两岸。

## 0.3 养殖与加工 · WORK-036

[0.3 游戏入口](可玩版本/0.3/index.html) · [试玩说明](可玩版本/0.3/试玩说明.md) · [验收记录](可玩版本/0.3/验收记录.md) · [素材来源](可玩版本/0.3/素材来源.md)

下载后打开本地入口即可离线游玩。也可从仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，打开[本机小院](http://127.0.0.1:8000/可玩版本/0.3/index.html)。首次进入可读取同源的 0.1 或 0.2 进度，首次保存后单独续存，保留旧档。本地文件的存储可能按路径隔离。

先种 7 格免费小麦，交 4 份并扩出第 13 格。用余下的 10 金币点地图建水磨坊、鸡舍和灶台。在水磨坊把 1 份麦拌成饲料、2 份麦磨成面粉，在鸡舍喂鸡，拿鸡蛋和面粉去烙饼。排队时备料，等待中的配方可以取消并全额退料。关页后按真实经过的时间结算，产物自动入库。

## 0.2 触控与角色 · WORK-035

[0.2 游戏入口](可玩版本/0.2/index.html) · [试玩说明](可玩版本/0.2/试玩说明.md) · [验收记录](可玩版本/0.2/验收记录.md) · [素材来源](可玩版本/0.2/素材来源.md)

下载后用浏览器打开本地入口。也可在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，通过[本机小院](http://127.0.0.1:8000/可玩版本/0.2/index.html)进入。同一浏览器、同一来源下可继续 0.1 的存档。浏览器可能隔离不同路径的本地文件存储。

点草地让主角绕行，拖空地平移，双指或滚轮缩放。从空田起手拖种，从成熟作物起手滑收。主角会到田边播种、浇水和收获。松手即结算，可以连续操作。

## 0.1 河畔小院 · WORK-034

打开 [0.1 游戏入口](可玩版本/0.1/index.html)。也可在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，从浏览器访问本机服务下的游戏入口。存档保存在当前浏览器中，换地址或更换浏览器不会自动迁移。

选主角，在空田上划过四格播种小麦。等十秒后划过成熟作物收割，交付木匠订单，再花 40 金币扩出第 13 块田。

## 验证

经营单测只需 Node.js。浏览器测试请先安装 Playwright 和浏览器引擎。下面的命令从仓库根目录执行，截图和结果进入独立临时目录，脚本使用隔离的浏览器存储。

```sh
export SUNBAY_VERSION=0.3
node --test tests/farm-unit.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium webkit
checks=$(mktemp -d)
node tests/kitchen-0.3.cjs chromium "$checks/chromium"
node tests/kitchen-0.3.cjs webkit "$checks/webkit"
node tests/production-errors-0.3.cjs "$checks/exceptions"
node tests/facing-0.2.cjs . "$checks/facing"
node tests/touch-0.2.cjs . "$checks/touch"
node tests/acceptance.cjs 0.3 "$checks/first-order"
node tests/webkit-0.2.cjs "$checks/webkit-first"
unset SUNBAY_VERSION
echo "$checks"
```

生产链脚本使用真实时钟，从选角走到售出鸡蛋饼，包含关闭页面等待加工与重载去重。可在结果目录后追加离线包解压后的 `index.html` 路径。异常专项使用隔离的同源路由和可控时钟，覆盖旧档迁移、到期瞬间退料、缺料、零金币自救和写入失败回滚。

沿用的触控、朝向和 WebKit 首单脚本通过 `SUNBAY_VERSION` 选择 0.2 或 0.3，默认 0.2。触控专项覆盖两种屏幕的逐格点按、拖种滑收去重、缩放取消、角色绕行、动作中继续种植与 0.1 存档往返。首单回归包含真实成熟等待、交单、扩田、重载和离线收获。原有 `node --test tests/farm-unit.cjs` 和 `node tests/acceptance.cjs` 仍默认检查 0.1。

游戏运行无需安装第三方包。重新导入角色时需安装 sharp，运行 `node 可玩版本/0.1/导入角色.cjs`。版本历史按工作编号逐项提交。
