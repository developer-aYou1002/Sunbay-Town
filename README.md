# 晴湾小镇 · Sunbay Town

手机横屏优先的田园经营游戏。从一座小院开始，种下第一片麦田，交付街坊订单，逐步建设河湾两岸。

## 先选择小院

从 0.3 起，每次打开或刷新都先显示标题页。**继续游戏**才读取存档、恢复建筑和结算到期产物。**重新开始**先选主角，新档从 20 金币和 12 块空田起步，三座工坊都要自己建。有本版进度时，点「搬进小院」后还需确认替换。其他版本的存档保留。游戏中可点「设置 → 返回首页」。

## 0.5 家园布置 · WORK-038

[0.5 游戏入口](可玩版本/0.5/index.html) · [试玩说明](可玩版本/0.5/试玩说明.md) · [家园布局说明](可玩版本/0.5/家园布局说明.md) · [验收记录](可玩版本/0.5/验收记录.md) · [素材来源](可玩版本/0.5/素材来源.md)

横屏打开入口即可离线玩。需要在多个版本间继续游戏时，在仓库根目录执行 `python3 -m http.server 8000 --bind 127.0.0.1`，使用同一浏览器打开[本机小院](http://127.0.0.1:8000/可玩版本/0.5/index.html)。点「继续游戏」依次查找 0.5、0.4、0.3、0.1 / 0.2 的同源进度。首次成功保存后只更新 0.5。浏览器可能隔离直接打开的本地文件。

新档住红瓦小院。点「布置」选择石井或春风亭，再点空地预览。可以拖住建筑微调、拖空地看南坡，确认才扣金币。住宅、花房、石井、亭子及建成的三座工坊可免费搬迁。点选多格铺路、摆花，按原价收回。可两次扩地、升级住宅。工坊仍要满足原建造门槛，搬迁后点新位置继续加工。

保留 0.4 修订版的三类换单、分档价格、备货提醒和账本。两种 0.4 存档都保留在手报价、建筑和队列。旧档保留现代住宅。主角收工后留在田边，建筑挡住人物时会淡化。旧桥位置固定，本版只到桥头。

## 0.4 街坊订单与经济 · WORK-037 修订版

[0.4 游戏入口](可玩版本/0.4/index.html) · [订单设计](可玩版本/0.4/街坊订单与经济设计.md) · [试玩说明](可玩版本/0.4/试玩说明.md) · [验收记录](可玩版本/0.4/验收记录.md) · [素材来源](可玩版本/0.4/素材来源.md)

横屏打开本地入口即可离线游玩。也可在仓库根目录执行 `python3 -m http.server 8000 --bind 127.0.0.1`，打开[本机小院](http://127.0.0.1:8000/可玩版本/0.4/index.html)。点「继续游戏」且本版尚未存档时，优先读取同源 0.3 进度，再尝试 0.1 / 0.2。保存后独立续存。浏览器可能按路径隔离本地文件的存储。

交木匠首单后扩出第 13 格。点街坊头像查看库存缺口、交单奖励和直售价。缺货旁的按钮会选好种子或打开供应货物的工坊。普通单可免费换一次。三张卡片对照原单、备料时间和报酬，近期委托会减少出现。交货才领奖，街坊会回话。仓库可只卖多余量，动用备货先确认。原版 0.4 在手单按接单时的报酬结算。工坊建成后再接加工单，筛麦、转磨、30 秒接蛋和控火烙饼都需要动手。

## 0.3 养殖与加工 · WORK-036

[0.3 游戏入口](可玩版本/0.3/index.html) · [玩法设计](可玩版本/0.3/建造与小游戏设计.md) · [开发计划](晴湾小镇开发计划.md) · [试玩说明](可玩版本/0.3/试玩说明.md) · [验收记录](可玩版本/0.3/验收记录.md) · [素材来源](可玩版本/0.3/素材来源.md)

下载后打开本地入口即可离线游玩。也可从仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，打开[本机小院](http://127.0.0.1:8000/可玩版本/0.3/index.html)。点「继续游戏」且本版尚未存档时可读取同源的 0.1 或 0.2 进度，首次保存后单独续存，保留旧档。本地文件的存储可能按路径隔离。

新档只有三块建造木牌。先种满 12 格免费小麦，交 4 份给木匠，开第 13 格。再收 9 份，卖 11 份，留下 32 金币和 6 份麦。

1. 河边水磨坊花 10 金币和 2 份小麦。筛麦两次备饲料，顺时针转磨三圈做面粉。
2. 左下鸡舍花 12 金币和 1 份饲料。留 1 份饲料进鸡舍，移动竹篮接蛋 30 秒，避开炸弹。满 3、7、12 分分别得 1、2、3 枚蛋。
3. 备齐鸡蛋和面粉后花 10 金币建灶。跟着火候指针下糊、翻面和出锅。第一张饼可卖 15 金币。

两位主角走路时抿嘴，停步后微笑、眨眼。农活做完就留在田边，下次点按从原地出发。连续点按时，新的种收操作在松手时生效。

每局过关才扣原料。鸡舍仅通过接蛋发奖，离开页面自动暂停。水磨坊与灶台后续加工可离线完成，未开工的配方可取消并全额退料。旧 0.3 保留已建工坊，未结算的自动产蛋任务退回饲料。

## 0.2 触控与角色 · WORK-035

[0.2 游戏入口](可玩版本/0.2/index.html) · [试玩说明](可玩版本/0.2/试玩说明.md) · [验收记录](可玩版本/0.2/验收记录.md) · [素材来源](可玩版本/0.2/素材来源.md)

下载后用浏览器打开本地入口。也可在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，通过[本机小院](http://127.0.0.1:8000/可玩版本/0.2/index.html)进入。同一浏览器、同一来源下可继续 0.1 的存档。浏览器可能隔离不同路径的本地文件存储。

点草地让主角绕行，拖空地平移，双指或滚轮缩放。从空田起手拖种，从成熟作物起手滑收。主角会到田边播种、浇水和收获。松手即结算，可以连续操作。

0.2 的两位主角在转弯时会侧身，收获前先俯身再下蹲。安装下方列出的 Playwright 和 Chromium 后，运行 `node tests/motion-0.2.cjs` 可检查换步时头部的位移、转身顺序和收获中途改道。

## 0.1 河畔小院 · WORK-034

打开 [0.1 游戏入口](可玩版本/0.1/index.html)。也可在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，从浏览器访问本机服务下的游戏入口。存档保存在当前浏览器中，换地址或更换浏览器不会自动迁移。

选主角，在空田上划过四格播种小麦。等十秒后划过成熟作物收割，交付木匠订单，再花 40 金币扩出第 13 块田。

## 验证

### 复测 0.5

在仓库根目录执行。运行游戏不需要测试依赖。所有浏览器脚本都使用隔离存储，运行时请把输出目录放在仓库以外。

```sh
export SUNBAY_VERSION=0.5
node --test tests/farm-unit.cjs tests/order-unit-0.4.cjs tests/yard-unit-0.5.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium webkit
checks=$(mktemp -d)
for engine in chromium webkit; do
  node tests/yard-0.5.cjs "$engine" "$checks/yard-$engine"
  node tests/title-screen.cjs "$engine" "$checks/title-$engine"
  node tests/orders-0.4.cjs "$engine" "$checks/orders-$engine"
done
node tests/orders-compat-0.4.cjs "$checks/compat"
node tests/production-errors-0.3.cjs "$checks/errors"
node tests/touch-0.2.cjs . "$checks/touch"
node tests/motion-0.2.cjs . "$checks/motion"
node tests/rest-0.3.cjs . "$checks/rest"
node tests/facing-0.2.cjs . "$checks/facing"
node tests/acceptance.cjs 0.5 "$checks/first"
node tests/webkit-0.2.cjs "$checks/webkit-first"
node tests/safe-area-0.5.cjs "$checks/safe-area"
unset SUNBAY_VERSION
echo "$checks"
```

家园专项先用真实新档的 20 金币摆井，再预置 160 金币、工坊与食材，检查扩地、升级、搬迁、通路和实际绘制透明度。三条经营路线从零开始，使用真实时钟。家园、经营与安全区脚本的输出目录后可追加完整解压后的 `index.html` 路径，浏览器会断网加载。迁移测试用本地拦截的同源地址打开 0.4 和 0.5，检查旧档原文、队列、换单、零金币恢复和误售确认。

### 复测 0.4

在仓库根目录执行。经营单测仅需 Node.js。触屏回归使用 Playwright 的隔离浏览器，截图和结果写入临时目录。

```sh
export SUNBAY_VERSION=0.4
node --test tests/farm-unit.cjs tests/order-unit-0.4.cjs
npm install --no-save --no-package-lock playwright
npx playwright install chromium webkit
checks=$(mktemp -d)
node tests/title-screen.cjs chromium "$checks/title"
node tests/title-screen.cjs webkit "$checks/title-webkit"
node tests/orders-0.4.cjs chromium "$checks/chromium"
node tests/orders-0.4.cjs webkit "$checks/webkit"
node tests/orders-compat-0.4.cjs "$checks/compat"
node tests/production-errors-0.3.cjs "$checks/exceptions"
node tests/kitchen-0.3.cjs chromium "$checks/kitchen"
node tests/kitchen-0.3.cjs webkit "$checks/kitchen-webkit"
node tests/touch-0.2.cjs . "$checks/touch"
node tests/facing-0.2.cjs . "$checks/facing"
node tests/motion-0.2.cjs . "$checks/motion"
node tests/rest-0.3.cjs . "$checks/rest"
node tests/acceptance.cjs 0.4 "$checks/first"
node tests/webkit-0.2.cjs "$checks/webkit-first"
unset SUNBAY_VERSION
echo "$checks"
```

启动专项同时覆盖 0.3 和 0.4，检查标题页无存储读写、旧档兼容、取消与确认重开、同一存档被其他页面更新及保存失败。可在结果目录后指定含两版子目录的解压根目录。

三条收益路线各开新档，按真实时钟收获 25 份麦，核对直售、交三张基础单和建造后交三张饼单的余额、库存、经验及重载结果。仓库专项另验只卖多余量、取消误售和写入失败回滚。接蛋测试根据画面上的落物位置点按篮子，目标为 12 分以上。结果目录后可追加离线包解压后的 `index.html` 路径。旧档专项在同一来源运行 0.3 和 0.4，控制作物和队列时间，接蛋仍用真实 30 秒。小游戏异常专项另用可控时钟覆盖暂停与失败。

### 复测早期版本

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
node tests/motion-0.2.cjs . "$checks/motion"
node tests/rest-0.3.cjs . "$checks/rest"
node tests/touch-0.2.cjs . "$checks/touch"
node tests/acceptance.cjs 0.3 "$checks/first-order"
node tests/webkit-0.2.cjs "$checks/webkit-first"
unset SUNBAY_VERSION
echo "$checks"
```

生产链脚本使用真实时钟和触控输入，从选角走到售出鸡蛋饼。脚本读取画布上落物的位置来移动篮子，实测命中炸弹后继续接蛋、关页等待加工及重载去重。可在结果目录后追加离线包解压后的 `index.html` 路径。异常专项使用隔离的同源路由和可控时钟，覆盖旧档迁移、空接、暂停与退出、筛麦或控火失败、保存重试、缺料和到期瞬间退料。

沿用的触控、朝向、动作连续性和 WebKit 首单脚本通过 `SUNBAY_VERSION` 选择 0.2 或 0.3，默认 0.2。触控专项覆盖两种屏幕的逐格点按、拖种滑收去重、缩放取消、角色绕行、动作中继续种植与 0.1 存档往返。首单回归包含真实成熟等待、交单、扩田、重载和离线收获。原有 `node --test tests/farm-unit.cjs` 和 `node tests/acceptance.cjs` 仍默认检查 0.1。

游戏运行无需安装第三方包。重新导入角色时需安装 sharp，运行 `node 可玩版本/0.1/导入角色.cjs`。版本历史按工作编号逐项提交。
