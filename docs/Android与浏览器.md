# 晴湾小镇 2.0.5 · Android 与浏览器

**[2.0.5 · WORK-067 · 站前街六项工程精修](WORK-067.md)**　站前街新增双盘育苗、合并送麦、面粉单、旅客纪念照、常用货运线路与工坊节能排程。繁荣上限仍为 13。

**2.0.4 · WORK-066**　[花桥集市与店铺成长](集市街景.md)已交付。点小满查看双窗店条件，点店面试穿。穿过三套不同的免费新装也可扩店。其他工作暂缓。

**2.0.3 · WORK-065**　[生产建筑与花房升级](生产建筑升级.md)已实装。水磨坊、鸡舍、灶台、早餐摊和玻璃花房各有三级。保留原有队列和已付费成长节点，其余任务暂缓。

**2.0.2 · 住宅与庭院升级（WORK-064）**　新档启用宽庭院，旧档可在「布置」里选择迁入。详见[住宅等级、迁入和试玩记录](庭院升级.md)。其余工作暂缓。

[浏览器入口](../game/index.html) · [从第一单到通车](试玩说明.md) · [存档与恢复](手册与存档.md) · [验收记录](主线验收.md)

## 安装和续玩

- Android 交付文件为「晴湾小镇-2.0.5.apk」。首次安装后横屏打开，点「重新开始」选主角。本版要求 Android 8.0（API 26）或以上，并使用支持现代网页功能的系统 WebView。实测环境见验收记录。
- 已装过同一签名的本游戏时，先在存档簿导出重要进度，再打开新版 APK，选择系统的「更新」。**保留原应用及其数据**。更新完点「继续游戏」。若系统提示签名冲突或版本太低，停止安装，核对来源和版本。不要通过卸载解决冲突。
- 在小院按系统返回键会退到后台。小游戏中按返回先暂停。存档预览页按返回只取消预览。关闭进程后重进会先到标题页，点「继续游戏」再结算。游戏不需要网络或账号。
- 浏览器可直接打开完整解压目录的 `index.html`。继续使用相同浏览器与原入口，尤其注意本地文件移动、地址或端口变更。1.0 已交付的是浏览器版，原离线包和源码包保持原样。

## 换端时带上小院

浏览器和应用各自保存。两端没有云同步，也不会合并两份进度。

1. 在原端从标题页或设置打开「存档簿」，点当前进度旁的「导出」。应用中选保存位置，浏览器中查看下载目录。
2. 把 JSON 文件带到另一端，打开存档簿，点「导入文件」。支持 v1 至 v9 原始 JSON，最多 512 KB。损坏文件不能覆盖主档。
3. 核对两份进度的主角、等级、田块、金币、仓库件数和田间种植格数。点「确认导入」才会搬入小院。需要撤回时，可先导出当前进度，再恢复「替换前自动备份」。手动备份独立保留。

## 构建更新包

在仓库根目录操作。工具使用 JDK 17、Android SDK Platform 36、Build Tools 36.0.0 和 Python 3。无需 Gradle、在线服务或第三方运行库。指定本机 JDK 的 `JAVA_HOME`，并将其 `bin` 放到 PATH 前面。设 `ANDROID_HOME` 为 SDK 根目录。分开安装的工具可直接设 `ANDROID_JAR` 为平台的 android.jar 文件、`BUILD_TOOLS` 为含 aapt2、d8、zipalign 和 apksigner 的目录。

签名依赖发行人保管的 `~/.codex/sunbay-town-signing/`，仅所有者可访问。目录权限 700，原 PKCS12 文件 `sunbay.p12` 和口令文件 `passphrase` 均为 600。原证书别名为 `sunbay`。迁机前应通过独立安全渠道备份和恢复整套材料。工具不会新建或轮换证书，缺失或指纹不符时停止。构建日志不得打印口令。

```sh
export PATH="$JAVA_HOME/bin:$PATH"
python3 tools/package.py
python3 tools/android.py
```

应用源码在 `tools/android/`，发行配置在 `tools/android.py`。APK 默认写入 `dist/`，可指定 `--output`。保留包名 `com.developerayou1002.sunbaytown` 和原证书，发布新版时把 CODE 提高到大于已交付最大值的整数，同时更新 VERSION 和游戏设置。本次为 2.0.5 / 10009，可覆盖 2.0.4 / 10008、 2.0.3 / 10007、 2.0.2 / 10006、 2.0.1 / 10005、 2.0.0 / 10004、 1.0.1 / 10001 和两个 2.0 预览版。工具检查包名、证书、权限、对齐及每个运行文件。签名包与签名材料均不进入 Git。

内置页固定使用 `https://appassets.androidplatform.net/game/index.html`。WebView 在本地读取 APK 内的同源资源，禁止网络、任意文件与内容网址访问。系统选取的文件只传文本，页面不会收到文件路径，导入仍由存档簿校验。浏览器版依然使用标准文件输入和下载。参考 [Android 本地内容说明](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) 和 [Android 16 大屏适配说明](https://developer.android.com/about/versions/16/behavior-changes-16)。

## 覆盖与双端验收

在隔离设备上测试。已有上次正式包时优先安装上次的包。本轮使用 1.0.1 正式包建立进度并保存三份存档。`--upgrade-base` 仅供隔离测试，使用工作区游戏和 CODE 减一，不能作为正式旧版分发。

```sh
python3 tools/android.py --upgrade-base --output dist/trial.apk
adb install dist/trial.apk
# 在试验包内经营，建立手动与自动备份，导出三个位置，修改声音开关。
adb install -r dist/Sunbay-Town-1.0.1.apk
adb shell dumpsys package com.developerayou1002.sunbaytown
```

核对版本、应用 ID 和初次安装时间。断网冷启动，确认三份导出文件逐字节一致、偏好保留。再测试两端互导、文件过大、坏文件、取消、返回键、切后台、横屏切口和重进。浏览器专项 `tests/dual.cjs` 模拟消息端口与资源加载故障，须另在 Android 中亲手操作系统文件选择器。发布前以本地验收包和远端导出的 ZIP 校验 APK 的全部 `assets/game/` 文件。
