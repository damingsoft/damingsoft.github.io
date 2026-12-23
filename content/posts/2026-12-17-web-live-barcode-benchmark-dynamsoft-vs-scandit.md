---
title: "Web 摄像头实时条码基准：同一条 1080p 流上 Dynamsoft 与 Scandit 的对比"
date: "2026-12-17T15:30:00+08:00"
description: "一个可复现的静态浏览器对比工具，把 Dynamsoft Barcode Reader 11.6.6000 与 Scandit Data Capture 8.7.5 放在同一条 1080p 虚拟摄像头流、同一份 33 个目标的 ORVMB 真值上，覆盖图片、视频文件与实时摄像头三条管线：双方都读出了 33/33 个目标，全部读完用时 70.33 秒对 71.62 秒。文中给出实现代码、AI 合成视频的设计、报告字段定义、局限与复现步骤。"
category: "条码扫描"
tag:
  - "基准测试"
  - "Web"
  - "摄像头"
  - "实时视频流"
  - "条码识别"
  - "Dynamsoft Barcode Reader"
  - "Scandit"
image: "/assets/covers/web-live-barcode-benchmark-dynamsoft-vs-scandit.jpg"
faq:
  - q: "这次浏览器实时流基准里，哪个 SDK 更准？"
    a: "在记录的这一轮里，两个 SDK 都读出了全部 33 个 ORVMB v1.0 目标（召回率 100%），谁都没有漏掉任何一个目标。"
  - q: "哪个 SDK 读得更快？"
    a: "记录的这一轮里 Scandit 更早读到第一个目标（0.51 秒对 0.77 秒），Dynamsoft 更早读完全部 33 个目标（70.33 秒对 71.62 秒）。这些是同一次开始事件算起的单轮实际耗时里程碑；原生实时模式并不测量单帧解码延迟。"
  - q: "为什么报告里 Dynamsoft 是 252 帧、Scandit 是 975 帧？"
    a: "那是各自原生回调更新的次数，不是同步后的帧数。同一段 72.47 秒的会话里，Dynamsoft 的 CameraEnhancer + CaptureVisionRouter 交付了 252 次已捕获结果回调，Scandit 的 Camera + BarcodeBatch 发出了 975 次 didUpdateSession 更新。次数反映的是回调节奏和每帧工作量，不能当成帧率或速度比。"
  - q: "我能在我自己的机器上复现三种模式吗？"
    a: "可以。三条路径都在这个静态应用里，只需要浏览器、首次加载 CDN 上 SDK 模块的网络，以及在设置里粘贴自己的许可证密钥。单张图片用 Image 标签页，采样回放用 Video 标签页加载 orvmb.mp4，原生实时模式则用虚拟摄像头（例如 yushulx/virtual-camera）播放 orvmb.mp4。"
  - q: "凭什么相信这份基准，而不是厂商的对比图？"
    a: "不必相信，你可以重跑。每个结果都对应一个公开的静态页面、可运行源码、确切的输入视频、33 个目标的真值，以及记录每次事件时间戳与载荷的 JSON 报告。只给汇总比率、不给可复现 runner、输入素材、真值和原始记录的对比页面无法被独立核对，这份可以。两个 SDK 用同一份代码打分，文章也照实写了偏向 Scandit 的指标（本轮首个目标时间）。"
url: "/web-live-barcode-benchmark-dynamsoft-vs-scandit/"
---

![Dynamsoft vs Scandit 浏览器实时摄像头条码基准封面](/assets/covers/web-live-barcode-benchmark-dynamsoft-vs-scandit.jpg)

为了帮助开发者真正了解 Dynamsoft Barcode Reader for JavaScript 与 Scandit Barcode for JavaScript 在真实浏览器场景里的表现，我们做了这个开放、可复现的对比工具：让两个 SDK 并排跑在同一张图片、同一个视频文件、同一路实时摄像头上，代码可以查看，基准可以重跑，数字可以自己核对。

在同一个浏览器会话、同一条 1920×1080 虚拟摄像头流上，Dynamsoft Barcode Reader 11.6.6000 与 Scandit Data Capture 8.7.5 **各自读出了全部 33 个 ORVMB 真值目标**。在记录下来的 72.47 秒运行里，Scandit 更早读到第一个目标（**0.51 秒对 0.77 秒**），Dynamsoft 稍早读完全部 33 个目标（**70.33 秒对 71.62 秒**）。

这是一次浏览器运行、一段 AI 生成的基准视频，不是普适结论。目的不是让你相信一个标题数字：复现和审计这次运行需要的所有产物都在——静态应用、在线加载的 SDK、图片 / 视频 / 实时三条管线、输入视频、真值与原始报告 JSON。

**你会做出什么：** 一个静态、零后端的浏览器对比工具，在三条采集路径上对比两个 SDK——**图片文件**（共享一张静帧）、**视频文件**（播放并共享采样帧）与**实时摄像头**（各自原生的流管线与回调）——带并排叠加框、真值打分，以及可下载、可重跑的 HTML / JSON 报告。在线页面是 [ORVMB Compare Lab](https://dynamsoft.github.io/datasets-from-dynamsoft/synthetic-benchmark/video/)。

## 关键要点

- **本轮目标召回打平：33/33（100%）。** 两个 SDK 都没有漏掉 33 个 ORVMB v1.0 真值条码中的任何一个。
- **读到目标的里程碑**：第一个目标 **0.51 秒（Scandit）** 对 **0.77 秒（Dynamsoft）**；全部 33 个目标 **70.33 秒（Dynamsoft）** 对 **71.62 秒（Scandit）**。运行在 **72.47 秒**停止，此时双方都已读完所有目标。
- **三种模式的实现不同，但都可复现。** 图片与视频文件模式让两个 SDK 解码**同一张 canvas 快照**；实时模式跑各自**原生的摄像头管线与回调**（Dynamsoft `CameraEnhancer` + `CaptureVisionRouter`；Scandit `Camera` + `BarcodeBatch`），两边的帧并不对齐。
- **252 与 975 这两个「已分析帧数」是回调更新次数，不是同步后的帧。** 它们反映各自 SDK 在各自摄像头流上的处理/回调节奏，不能解读成 FPS 或速度比。
- **桌面端复现实时场景需要虚拟摄像头。** 用开源的 [yushulx/virtual-camera](https://github.com/yushulx/virtual-camera) 把 `orvmb.mp4` 当作摄像头设备喂给浏览器，或者用 OBS Virtual Camera。
- **许可证由用户提供。** 仓库不带 Scandit 密钥：在**设置**里粘贴你自己的 Scandit **Web 平台**密钥。内置的 Dynamsoft 密钥是 **24 小时试用**；需要 30 天试用请申请自己的密钥一并粘贴。密钥只存在浏览器 `localStorage`，从不上传。
- **示例视频是 AI 按结构化场景描述生成的**，不是真实门店录像。下面写了场景配方、载荷约定、目标数量、阶段与真值，你可以照着生成类似的基准视频。
- **可复现性是差异点。** Scandit 的对比页面给出图表和概括性比率，但不公开可运行的对比工具、确切的输入素材、真值，也不给逐次检测的原始日志，开发者无法重算它的数字。这份基准把应用源码、素材、真值与报告 JSON 全部公开，你可以在自己的机器、用自己的素材重跑。

## 什么时候用得上

当你在评估**浏览器端条码扫描**时，可以套用这套基准模式：

- Web POS、自助机、仓库工作站，或基于 `getUserMedia`、上传视频、静帧的浏览器手持扫码；
- 标签不断进入、离开、重叠的连续流里的多码实时识读；
- 视频不离开浏览器，需要一套本地、可审计的对比环境；
- 两个 SDK 用同一段视频、同一份真值的可重复评测设置。

它**不**测量物理设备的光学、自动对焦拉风箱、人体工学、扫描距离、破损标签样张、支持响应或总体拥有成本——那些要在你真正上线的设备与流程上单独测。

## 公平的浏览器对比是怎么做的

整个工具就是一个静态站点：HTML、CSS、JavaScript 模块、JSON 与媒体文件，没有后端，也没有构建步骤。两个 SDK 跑在同一个浏览器标签页、同一台机器上，面对同一路摄像头或同一帧、同一份真值与打分代码。

| 文件 | 作用 |
|---|---|
| `index.html`、`styles.css` | 静态应用外壳、CDN 引导 / import map、设置对话框 |
| `app.js` | 界面、模式标签、图片/视频/实时运行循环、叠加框、结果条、会话与报告弹窗 |
| `sdk.js` | Dynamsoft 与 Scandit 适配器：快照 `detect()` + 原生实时摄像头管线 |
| `groundtruth.js` | 解析两种 GT 格式、归一化载荷、匹配检测结果、生成报告 JSON |
| `report.js` | 生成自包含的 HTML 报告；下载在浏览器内完成 |
| `config.json` | 内置 24 小时 Dynamsoft 试用密钥 + 默认值（Scandit 密钥留空） |
| `media.json` | 静态样片列表（`orvmb.mp4` 配 `orvmb.gt.json`） |
| `orvmb.mp4`、`orvmb.gt.json`、`report.html` | AI 生成的基准视频、真值与保存下来的示例报告 |

### 1. 在线加载 SDK，让仓库保持轻量

浏览器从 jsDelivr 加载 SDK 模块，版本钉在 `index.html` 里：

```html
<script>
  window.__ORVMB_CDN__ = {
    dynamsoft: "11.6.6000",
    scandit: "8.7.5",
    jsdelivr: "https://cdn.jsdelivr.net/npm/"
  };
</script>
<script src="https://cdn.jsdelivr.net/npm/dynamsoft-barcode-reader-bundle@11.6.6000/dist/dbr.bundle.js"></script>
<script type="importmap">
{
  "imports": {
    "@scandit/web-datacapture-core": "https://cdn.jsdelivr.net/npm/@scandit/web-datacapture-core@8.7.5/build/js/index.js",
    "@scandit/web-datacapture-barcode": "https://cdn.jsdelivr.net/npm/@scandit/web-datacapture-barcode@8.7.5/build/js/index.js",
    "@scandit/web-datacapture-core/": "https://cdn.jsdelivr.net/npm/@scandit/web-datacapture-core@8.7.5/",
    "@scandit/web-datacapture-barcode/": "https://cdn.jsdelivr.net/npm/@scandit/web-datacapture-barcode@8.7.5/"
  }
}
</script>
```

适配器把 Dynamsoft 的 `engineResourcePaths.rootDirectory` 指到 jsDelivr 根路径（wasm、模型与模板从同版本包加载），把 Scandit 的 `libraryLocation` 指到 `@scandit/web-datacapture-barcode@8.7.5/sdc-lib/`。仓库里不带任何打包好的 SDK。

### 2. ORVMB 示例视频怎么生成

`orvmb.mp4` 是 **AI 生成的合成基准视频**，不是真实门店录像。它按结构化场景描述生成：每一幕出现哪些条码、几个、在什么位置、相机怎么运动、要包含哪些光学挑战，都是写明的。这样视频可以复现、可以分发，也没有隐私、商标或在售商品条码的问题。

母版规格：**1920×1080、30 fps、96.0 秒、2,880 帧**，分成三幕、**33 个目标**：

| 场景（时间轴） | 目标 / 码制 | 挑战 | 阶段与相机运动 |
|---|---:|---|---|
| `01` 货架电子价签——由远到近（`0–34 s`，种子 `101`） | 12 个：6 个 EAN-13 + 6 个 Code 128 | 小尺寸一维码、货架边缘纹理干扰、手持横移、变焦 | `FAR` 整排货架 0–8 s → `MID` 横向跟拍 8–16.5 s → `CLOSE / TOP RAIL` 16.5–25.5 s → `CLOSE / BOTTOM RAIL` 25.5–34 s |
| `02` 袋装服装——移动眩光（`34–64 s`，种子 `202`） | 9 个：4 个 EAN-13 + 3 个 Code 128 + 2 个 QR Code | 塑料膜镜面高光、膜面褶皱、局部对比度下降、推近 / 拉远 | `WIDE` 9 件同框 0–6 s → `ROW 1` 眩光扫过 6–13 s → `ROW 2` 膜面褶皱 13–20.5 s → `ROW 3` 拉远 20.5–30 s |
| `03` 暗光批量——自动对焦拉风箱（`64–96 s`，种子 `303`） | 12 个：6 个 EAN-13 + 4 个 Code 128 + 2 个 QR Code | 低照度、高 ISO 噪点、对焦呼吸、局部高光溢出 | `DARK` 对焦寻找 0–5 s → `TORCH SWEEP / TOP ROWS` 5–14 s → `AF HUNT / LOWER ROWS` 14–22 s → `LOCKED / 12-CODE BATCH` 22–32 s |

安全、可复现的 AI 视频载荷约定：

- **EAN-13** 使用 GS1 限制流通前缀 `200`（例如 `2001000000012`），生成的测试码不会和在售零售商品撞码。
- **QR** 使用保留的 `.example` 顶级域（例如 `https://orvmb.example/a/03`），不是有效链接。
- **Code 128** 使用明显的合成标识，例如 `ESL-T2`、`ORVMB-AW-02`、`ORVMB-L-05`。
- 所有帧都是合成渲染；货架底板是一张 CC0 照片。真值 JSON 记录每一幕的 `challenge`、`phases`、`seed`、目标 ID、载荷、码制与位置，以及母版时间轴。

**用 AI 生成类似视频的方法：** 为每一幕写一份提示/规格，包含（1）每个阶段的场景与相机运动，（2）确切的目标准星位置，（3）载荷清单及码制与保留值规则，（4）退化计划（眩光扫过、对焦呼吸、噪声、对比度）。用固定种子生成或渲染每一幕，把目标条码按指定位置合成进去以保证数值精确，再按时间轴裁剪拼接并导出 1080p30。逐帧对照目标清单检查，发布匹配的 GT JSON。母版保持干净；若加上合成眩光或运动，要确认 GT 里每个目标的载荷仍然可被机器读出。

### 3. 三种采集模式，三套实现

应用刻意让每种场景走与用户实际扫码方式一致的管线。三者共用同一套真值匹配与报告层，所以各自场景内的结果是可比的。

- **模式 A——图片文件**：拖入或选择图片后画到共享的快照 canvas 上，两个启用的 SDK 并行处理同一张 canvas（`Promise.allSettled`）。Dynamsoft 调 `CaptureVisionRouter.capture(canvas, template)`；Scandit 从 canvas 的 `ImageData` 创建 `ImageFrameSource`，挂一次性 `didUpdateSession` 监听。
- **模式 B——视频文件**：按选定倍速播放 `<video>`，反复把当前帧抓到同一张快照 canvas 上，再等两个 SDK 解这一帧。两个 SDK 拿到的是同一帧，所以单帧解码毫秒数可比。支持暂停/继续、停止并收尾、单帧分析、逐帧步进、0.5×–4× 倍速与 200/400/600/1000 ms 的采样间隔。
- **模式 C——实时摄像头**：两个 SDK 各自跑原生摄像头管线（`getUserMedia` + 各自的增强/批处理 API），评估的是真实推流与回调行为，帧不对齐。

```js
// app.js：把源画面抓到共享快照 canvas，再把同一张 canvas 分给两个 SDK
function captureSnapshotFrom(el, width, height) {
  const c = DOM.snapshot;
  if (c.width !== width || c.height !== height) { c.width = width; c.height = height; }
  DOM.snapshotCtx.setTransform(1, 0, 0, 1, 0, 0);
  DOM.snapshotCtx.drawImage(el, 0, 0, width, height);
  return c;
}

if (en.dynamsoft) tasks.push(state.engines.dynamsoft.detect(snap.canvas));
if (en.scandit) {
  const ctx2 = snap.canvas.getContext("2d", { willReadFrequently: true });
  const imageData = ctx2.getImageData(0, 0, snap.width, snap.height);
  tasks.push(state.engines.scandit.detect(snap.canvas, imageData));
}
const settled = await Promise.allSettled(tasks);
```

```js
// sdk.js：Dynamsoft 快照解码
const captured = await this.router.capture(canvas, this.template);
const items = typeof captured?.getItems === "function" ? captured.getItems() : captured?.items || [];

// sdk.js：Scandit 用 ImageFrameSource 做快照解码
const frameSource = await ImageFrameSource.fromImageData(data);
await this.context.setFrameSource(frameSource);
listener = {
  didUpdateSession: (_batch, session) => {
    for (const tracked of session.addedTrackedBarcodes || []) found.push(tracked);
    resolveDone();
  },
};
this.batch.addListener(listener);
await this.batch.setEnabled(true);
await frameSource.switchToDesiredState(FrameSourceState.On);
```

### 4. 实时场景用 yushulx/virtual-camera 复现

桌面端浏览器测试需要一个可重复的摄像头来源。[yushulx/virtual-camera](https://github.com/yushulx/virtual-camera) 是一个开源的 Windows 虚拟摄像头，可以把视频文件当作摄像头设备播放给 Chrome / Edge / Firefox：

1. 下载或构建 [yushulx/virtual-camera](https://github.com/yushulx/virtual-camera) 并启动。
2. 源选择 `orvmb.mp4`，勾选 **Loop video**，选 1920×1080 @ 30 fps，点 **Start virtual camera**。
3. 在基准应用的 **实时视频** 标签页刷新摄像头列表并选 **Virtual Camera**（或保留 **Default camera** 让应用自己解析）。
4. 若未加载则导入 `orvmb.gt.json`，启用两个 SDK，点 **开始实时对比**，双方都到 33/33 后点 **停止并完成**。已装 Codepool Virtual Camera 或 OBS Virtual Camera 同理。

### 5. 两个 SDK 用同一套真值打分

每一次帧或回调更新，两个适配器都归一化成同一种检测记录（`text`、`formatRaw`、`format`、可选 `confidence`、`points`）。`groundtruth.js` 对两边套用同样的规则：

- **目标读出**：某个 GT 目标第一次被检测结果匹配上载荷时算读出（也匹配 `text_alt` / `gs1_hri`，先归一化 GS1 分隔符、HRI 括号、空格与 AIM 前缀）。
- **召回率**：已读出目标数 ÷ 目标总数。
- **首个目标读出时间 / 全部目标读完时间**：从会话开始算起的实际秒数，不是参考视频的媒体时间。
- **原生实时里的「已分析帧数」**：该 SDK 记录到的回调更新次数（包括 SDK 交付的零检测更新）。
- **每次更新检测数**：解码事件总数 ÷ 回调更新次数。
- **解码延迟与首次读出延迟**：原生实时里显示为 `—`，因为没有可计时的单帧 `capture()`，直播流也没有逐帧的真值可见性映射。图片与视频文件模式会以毫秒计 `capture()` / `ImageFrameSource` 解码耗时。

只有在加载了真值时才自动生成报告；没有真值就是纯可视化。某个 SDK 未勾选或不可用（比如还没填 Scandit 密钥）时，报告照常为启用的那个生成，另一个标为 **未运行**，而不是 0% 召回。静态站点上报告弹窗显示渲染好的 HTML；用 **下载 HTML**、**下载 JSON** 或 **打开报告 ↗**（blob 地址）保存即可，不需要服务器上传。

## 记录下来的这一轮：报告数据怎么读

仓库里的示例报告（`report.html`，JSON 源文件 `reports/20261217073512_Live_Virtual_Camera_live.json`）生成于本地时间 **2026-12-17 15:35:12**，来自一次两个 SDK 都启用的自动化实时运行：

| 字段 | 记录值 |
|---|---|
| 来源 | `Live · Virtual Camera` · 1920×1080 · 30 fps |
| 浏览器 / CPU | Chromium 159.0.0.0（无头自动化运行），Windows，16 逻辑核 |
| 运行区间 | 0.00–72.47 s，结束原因：手动停止 |
| 启用的 SDK | Dynamsoft + Scandit |
| Dynamsoft | Barcode Reader Web 11.6.6000，模板 `ReadBarcodes_SpeedFirst`，`BF_ALL` |
| Scandit | Data Capture SDK Web 8.7.5，`BarcodeBatch`（MatrixScan） |
| 真值 | `orvmb.gt.json` · ORVMB v1.0.0 · 33 个目标 · 仅文本匹配 |

应用实际运行时的样子（带真值匹配标签和两个 SDK 各自的结果条）：

![ORVMB Compare Lab 实时视频对比：Dynamsoft 与 Scandit 并排](/assets/posts/web-live-barcode-benchmark-dynamsoft-vs-scandit/orvmb-web-live-app.png)

生成报告的顶部与正面对比表：

![生成的 Dynamsoft vs Scandit 实时对比报告摘要与正面对比表](/assets/posts/web-live-barcode-benchmark-dynamsoft-vs-scandit/orvmb-web-live-benchmark-report.png)

### 主要数字

| 指标 | Dynamsoft Barcode Reader | Scandit Data Capture |
|---|---:|---:|
| 读出目标 | 33 / 33 | 33 / 33 |
| 目标召回率 | 100.0% | 100.0% |
| 首个目标读出时间（运行时间） | 0.77 s | 0.51 s |
| 全部目标读完时间（运行时间） | 70.33 s | 71.62 s |
| 记录的回调更新数（卡片上的「已分析帧数」） | 252 | 975 |
| 至少有一次检测的回调更新数 | 234 | 949 |
| 解码事件总数 | 1,062 | 4,964 |
| 每次回调更新平均检测数 | 4.21 | 5.09 |
| 单次回调更新最多检测数 | 12 | 12 |
| 平均 / 中位 / P95 解码耗时 | — | — |
| 首次读出延迟中位数 | — | — |

### 分场景成绩

| 场景（GT 标签） | Dynamsoft 目标数 | Scandit 目标数 |
|---|---|---|
| 01 · 货架价签 / 由远到近 | 12 / 12（100%） | 12 / 12（100%） |
| 02 · 袋装服装 / 移动眩光 | 9 / 9（100%） | 9 / 9（100%） |
| 03 · 暗光批量 / 对焦拉风箱 | 12 / 12（100%） | 12 / 12（100%） |

累计首次读出时间线把同一个结果画成阶梯曲线：

![Dynamsoft 与 Scandit 随运行时间累计读出的唯一 ORVMB 目标数](/assets/posts/web-live-barcode-benchmark-dynamsoft-vs-scandit/orvmb-web-live-benchmark-cumulative.png)

### 正确理解这些数字

1. **原生实时里的「已分析帧数」是回调更新次数。** 报告卡片保留短标签，方法说明与注释里都叫**回调更新**。Dynamsoft 在 72.47 秒里记录了 252 次（约 3.5 次/秒），Scandit 975 次（约 13.5 次/秒）。两边都在处理各自的摄像头流，Dynamsoft 的 `SpeedFirst` 预设每帧做的 1080p 工作更重，所以更新率不同。**不要把目标数除以这些数字，也不要把比值当速度分。**
2. **单目标读出次数是曝光次数。** 一个目标被一方读出 9 次、被另一方读出 426 次，作为 GT 命中都只算一次。更新节奏更高只会产生更多重复命中，不会提高召回。
3. **「每次回调更新检测数」只是参考信息。** 一帧摄像头画面里可以出现多个条码；Dynamsoft 平均每次更新 4.21 个检测，Scandit 平均 5.09 个，双方单次更新峰值都是 12。
4. **原生实时里解码延迟故意留空。** 原生摄像头回调没有与 `capture(canvas)` 对等的单帧解码计时器；把回调间隔当解码时间，会把 SDK 处理和摄像头交付节奏混在一起。需要可比的逐帧 `decodeMs` 时请用图片或视频文件模式。
5. **实时时间戳是相对运行的，不是参考视频的媒体时间。** 会话开始时虚拟摄像头已经在循环播放，所以这一轮从场景 1 的尾部附近开始：几个价签目标在约 0.5–0.8 s 出现，服装目标在约 7–8 s，暗光目标在约 38–57 s，剩下的价签目标在循环回到开头后的约 70–72 s 出现。报告仍然按载荷清单把每个载荷归到正确的 GT 场景；场景时间窗（`0–34 s`、`34–64 s`、`64–96 s`）描述的是参考视频的时间轴，不是实时运行的边界。
6. **单轮范围。** 这是在一段 33 个目标的视频上的一次 72.47 秒运行。重复运行会让回调更新数与时间里程碑浮动；小的差异只当方向性参考，不能当成统计结论。

## 为可复现而做，不只是一个标题比率

Scandit 的对比页面和大多数厂商对比页一样，只发布汇总图表和比率，不提供可运行的对比工具、确切的输入素材、真值或逐次检测的原始记录，开发者没法打开终端跑同一个测试、看数字在自己数据上是否成立。这份基准就是为了补上这个缺口：

| 你能拿到什么 | 典型厂商对比图 | ORVMB Compare Lab |
|---|---|---|
| 可运行的对比工具 | 不公开 | 静态 Web 应用 + 源码 |
| 输入素材 | 不公开 | `orvmb.mp4` + AI 场景配方 |
| 真值 | 不公开 | `orvmb.gt.json`（33 个目标） |
| 原始结果 | 汇总图表 / 比率 | 含逐目标、逐事件记录的 JSON 报告 |
| 打分代码 | 不公开 | `groundtruth.js`（两个 SDK 同一套规则） |
| 用自己的数据试 | 不能 | 图片、视频、实时三种模式都支持导入 GT |

数据支持什么、不支持什么：

- **这次浏览器实时运行里，两个 SDK 都读出了 33/33 个目标。** Scandit 更早读到第一个目标（0.51 s 对 0.77 s），Dynamsoft 更早读完全部 33 个（70.33 s 对 71.62 s）。两头的取舍我们都照实写，不藏偏向 Scandit 的指标。
- **工具对两个 SDK 一视同仁。** 同一个浏览器会话、同一条 1080p 虚拟摄像头视频、同一份 33 目标真值、同一套载荷归一化、同一个报告生成器，以及每个 SDK 同样的三条采集路径。每个数字都能追回到随附的事件记录。
- **不必只听我们说。** 打开[在线基准页面](https://dynamsoft.github.io/datasets-from-dynamsoft/synthetic-benchmark/video/)，粘贴你自己的许可证密钥，用 `orvmb.mp4` 或自己的素材跑图片、视频或实时模式，下载 JSON 报告。这比任何厂商（包括我们）给出的单个比率都更适合作为选 Web 条码 SDK 的依据。

## 主要取舍

- **三种模式回答三个不同的问题。** 图片模式给确定的单帧准确率；视频文件模式给帧精确、带时间戳的快照和可比的解码毫秒数；实时模式反映真实摄像头推流与原生回调行为，但两个 SDK 的帧不对齐。
- **原生回调与共享快照**：原生实时最公平地代表每个 SDK 消费摄像头流的方式，但回调节奏不同。要帧精确的延迟对比，用视频文件模式，两个 SDK 拿到同一张 canvas 帧。
- **更新频率与单帧工作量**：更高的回调频率带来更多重复读出（这里 975 对 252 次更新），但目标一旦读出，重复读出不会提高召回，也不等于更低延迟。
- **CDN 加载与离线厂商包**：从 jsDelivr 在线加载 Web SDK，让仓库少了约 92 MB，版本升级也一目了然；代价是首次加载需要联网，而且测试可复现要求钉死 SDK 地址。
- **AI 视频与真实素材**：合成场景配方给出精确载荷、可复现种子和可分发真值，但替代不了真实设备光学、运动模糊和人的扫码习惯。

## 常见问题与边界情况

- **缺 Scandit 密钥**：仓库不带 Scandit 密钥。在 **设置 → Scandit license key → Save & reload** 粘贴 Web 平台密钥；在此之前 Scandit 会自动取消勾选，应用只跑 Dynamsoft。**内置 Dynamsoft 密钥** 是 24 小时试用，长跑请在设置里换成自己的 30 天试用密钥。浏览器 `localStorage` 的覆盖会盖住 `config.json`，用设置里的「重置覆盖」清掉。
- **找不到虚拟摄像头 / 实时画面黑屏**：先启动 [yushulx/virtual-camera](https://github.com/yushulx/virtual-camera)（或 Codepool / OBS Virtual Camera），选好 `orvmb.mp4` 并在推流，再点应用里的刷新摄像头按钮选 **Virtual Camera**。
- **默认摄像头没有共享**：打开两条管线前先把 Default camera 解析成具体的 `deviceId`，并把同一个 `deviceId` 传给两个 SDK；否则一个 SDK 可能选到别的设备，或在另一个已占用默认摄像头时失败。
- **只有一个摄像头流能打开**：部分摄像头驱动拒绝第二个并发的 `getUserMedia` 流。用面板复选框一次只跑一个 SDK，或者用虚拟摄像头。
- **条码离开画面后叠加框还在**：订阅 Dynamsoft 的 `onCapturedResultReceived`，它覆盖每一帧处理结果，而不只是解码结果回调；`items` 为空时必须清掉叠加框与结果条。
- **`ReadBarcodes_SpeedFirst` 超时**：错误 `-10026` /「Operation timeout.」对 SpeedFirst 来说是正常的无结果帧，应用把它当作空检测，不计入报告错误。
- **没有真值就没有报告**：无 GT 的运行只作可视化；想要报告请在结束前导入 `orvmb.gt.json`。
- **静态托管与报告**：GitHub Pages 上没有后端保存报告，用报告弹窗里的 **下载 HTML / 下载 JSON / 打开报告**。摄像头模式仍然需要 `localhost` 或 HTTPS（GitHub Pages 与 `http://127.0.0.1` 都满足）。

## 源码

[GitHub 上的完整示例源码](https://github.com/Dynamsoft/datasets-from-dynamsoft/tree/main/synthetic-benchmark/video)：目录里有静态应用、在线 SDK 引导、`orvmb.mp4`、`orvmb.gt.json` 以及本轮生成的报告产物。在线基准页面：[https://dynamsoft.github.io/datasets-from-dynamsoft/synthetic-benchmark/video/](https://dynamsoft.github.io/datasets-from-dynamsoft/synthetic-benchmark/video/)。
