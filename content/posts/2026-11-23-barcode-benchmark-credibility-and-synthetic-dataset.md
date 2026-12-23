---
title: "可复现地基准测试条码 SDK：8,000 张合成图、生成器与逐图结果"
date: "2026-11-23T00:00:00+08:00"
description: "一次条码 SDK 评测常常从一个别人测出来的数字开始。本文不发布标题数字，而是公开整套基准：8,000 张带真值标注的合成图片、生成这些图片的生成器、打分代码，以及每一张图的逐图结果——任何人都能下载、重算表格，再加入其他解码器。文中给出 Dynamsoft Barcode Reader、Scandit 与 ZXing 在 C++ 和浏览器里的完整成绩。"
category: "条码扫描"
tag:
  - "条码基准"
  - "合成数据"
  - "数据集许可"
  - "Dynamsoft Barcode Reader"
  - "Scandit"
  - "基准方法"
image: "/assets/covers/barcode-benchmark-credibility-and-synthetic-dataset.jpg"
faq:
  - q: "怎么判断一份条码基准测试可不可信？"
    a: "看四样东西和一条规则。四样东西是：输入图片、逐符号真值、打分代码、每个引擎的逐图结果（不能只有赢家的）。一条规则是「正确读出、读错、没读出」的定义。这个数据集把四样加生成器全部公开，8,000 张图的清单在两次运行之间用 SHA-256 对齐。"
  - q: "我可以验证一份条码基准吗？"
    a: "可以——但前提是图片、真值、打分代码和逐图结果都公开了。这正是这个数据集按之构建的标准。"
  - q: "公共条码数据集能用来评估商业 SDK 吗？"
    a: "内部评估通常可以，公开发布或写进合同的基准通常不行。被引用最多的 Muenster BarcodeDB 标的是 CC BY-NC-ND 4.0：非商业条款排除了商业评估服务，禁止演绎条款排除了把你裁剪、自己标注的帧再分发。许可宽松的数据集问题正相反——又小又窄。许可表见正文。"
  - q: "为什么用合成图片而不是真实照片？"
    a: "因为数据集必须可授权公开发布、宽到覆盖 24 种码制、标注到载荷而不只是框、还能从随机种子复现——真实照片很少能同时满足两条以上。合成还能一次只隔离一种拍摄效应（纯透视、纯运动模糊、纯眩光），这样才能知道解码器「在哪里失败」，而不只是「失败率多少」。代价是真实感：这个数据集是相机的模型，不是相机。"
  - q: "在这个数据集上，Dynamsoft Barcode Reader 和 Scandit 相比准确率如何？"
    a: "C++ / Linux 一轮：Dynamsoft 精确命中 6,714 / 8,000 张（83.93%），Scandit 6,025 张（75.31%），ZXing-C++ 3,852 张（48.15%）。浏览器里：Dynamsoft 6,496 张（81.20%），Scandit Web 6,156 张（76.95%），zxing-wasm 3,851 张（48.14%）。差距并不均匀：Scandit 读出的 Codabar、Code 128 与 MSI 更多，Dynamsoft 读出的 DotCode、MaxiCode、USPS Intelligent Mail 与 POSTNET 更多。所有识读器都开启了各自 SDK 支持的全部码制，每个标注都计入分母。"
url: "/barcode-benchmark-credibility-and-synthetic-dataset/"
---

![一份你可以重跑的基准测试](/assets/covers/barcode-benchmark-credibility-and-synthetic-dataset.jpg)

一次条码 SDK 评测往往从一个别人测出来的数字开始：一个准确率、一个扫描距离、一句「快 N 倍」。这种数字最有用的时刻，是你能看到它是怎么做出来的——用了哪些图片、什么流程、什么打分规则。

本文公开整套基准，而不是一个标题数字：8,000 张带真值标注的合成图片、产出它们的生成器、打分代码，以及每一张图的逐图结果。你可以下载、重算表格，再加入其他解码器。

这套基准是 Dynamsoft 自己构建并运行的，所以我们用我们希望别人对我们使用的标准来要求自己：所有产物公开，包括 Dynamsoft Barcode Reader 没有领先的那些结果。下面说明为什么用合成图而不是借照片、生成器怎么做，以及数据对 Dynamsoft Barcode Reader、Scandit 与 ZXing-C++ 在 C++ 和浏览器里说明了什么。

## 关键要点

- 一份基准「可核对」，要四样产物同时交付：图片、真值、打分代码与逐图记录。少任何一样，测量就退回成了说法。
- 图片、流程与逐图记录公开时，基准最容易建立信任。这个数据集把它们全部公开。
- 公共照片集要么非商业、要么太窄：Muenster BarcodeDB（1,055 张）是 CC BY-NC-ND 4.0，BarBeR（由 12 个数据集合并的 8,748 张）是 CC BY-NC-SA 4.0，ArTe-Lab 的 430 张只覆盖 EAN-13。没有一个能撑起商业产品基准。
- 公开的数据集包含 8,000 张 JPEG、11,372 个标注符号、24 种码制、36 个背景场景、153 张混合码制帧与 200 张纯背景对照帧。生成器、清单、原生一轮的 24,000 条解码原始记录、打分器与 HTML 报告都在仓库里。
- 在这个数据集上，Dynamsoft Barcode Reader 在 C++ 里精确命中 **6,714 张（83.93%）**，浏览器里 **6,496 张（81.20%）**；Scandit 分别是 **6,025 张（75.31%）** 与 **6,156 张（76.95%）**；ZXing 在 C++ 里 **3,852 张（48.15%）**，浏览器里 **3,851 张（48.14%）**。每个识读器都开启了其 SDK 支持的全部码制。分码制看，Scandit 在 Code 128、Codabar 与 MSI 上领先，Dynamsoft 在 DotCode、MaxiCode 与邮政码上领先，所以总量并不是一边倒的胜利。

## 什么时候用得上

- **你在筛选 SDK，需要对比各家说辞**：公开数据集让你在花试用许可证做集成之前，先把两家厂商放到同一批图片上。
- **你需要验收标准**：「在我们自己的样本上命中 95% 的期望载荷，且对照帧零误报」是可测试的；「业界领先的准确率」不是。
- **你在升级钉死版本的 SDK**：在没变的图片上重跑一遍，能把真正的回归和新设备、新相机管线区分开。
- **你要公开对比结果**：把产物一起公开，读者才能检查你的数据集选择。

## 为什么基准值得进入采购决策

平均扫描表现是条码部署里最没意思的数字。弄坏流程的是特定条件下的特定码制：一张 POSTNET 信封什么都读不出，一条 Codabar 腕带被读成另一个患者，一张货架标签被读成了隔壁商品。基准有用，是因为它给出分布——按码制、按拍摄效应、按符号数量——并且把「读错」和「没读出」分开算分。

因此基准只该回答三个窄问题：

1. **引擎能不能解我实际要上线的码制？** 不是「规格书列了多少种」，而是损坏的输入上哪些码制能返回精确载荷。
2. **它在哪儿掉分？** 模糊、透视、低对比、眩光、遮挡、小模块、拥挤画面，失败原因和修法各不相同。
3. **它在变好还是变坏？** 这要求跨版本使用同一批图片、同一套打分规则、同一个分母。

单个厂商自己跑一次测试通常回答不了这些，因为输入根本看不见。

## 一份可核对的基准该公开什么

评估一份基准最快的办法，是问它公开了什么。这是我们对这套数据集用的清单：

| 问题 | 为什么重要 | 本数据集 |
|---|---|---|
| 输入图片公开吗？ | 没有输入就无法重跑对比，也无法加入其他解码器。 | 8,000 张 JPEG，24 个目录，逐图 SHA-256 |
| 真值公开吗？ | 给解码结果打分需要期望载荷，而不只是框。 | `manifest.jsonl` 里 11,372 条载荷与四边形坐标 |
| 打分代码公开吗？ | 匹配规则对结果的影响不亚于解码器本身。 | `score.py`、`validate.py`、`report.py` |
| 逐图结果公开吗？ | 总量掩盖了解码器在哪里失败，逐图记录能把它们指出来。 | 24,000 条记录，包含每一个未读出的文件名 |
| 计数规则写明了吗？ | 读错与没读出分开之前，任何比率都没有意义。 | 明确的 exact-match 规则，读错/未读分开统计 |
| 第三方能扩展吗？ | 加不进新解码器的基准只是一次性研究。 | 在 runner 里加一个解码器即可；图片与标注不变，结果仍可比较 |

公开数据集成本很高，还会暴露你输掉的那些行，所以很多基准停在标题数字。我们对[自家 C++](https://www.dynamsoft.com/codepool/benchmark-barcode-reading-cpp-zxing-dynamsoft-barcode-reader.html)、[Python](https://www.dynamsoft.com/codepool/benchmark-barcode-reading-python-zxing-dynamsoft-barcode-reader.html) 与 [JavaScript](https://www.dynamsoft.com/codepool/benchmark-barcode-reading-javascript-zxing-wasm-dynamsoft-barcode-reader.html) 的基准文章用的是同一标准，所以它们的未读列表是按文件名公开的，而不是给个汇总。

## 为什么公共条码数据集撑不起厂商基准

借一个公共数据集是显而易见的第一步。我们之前的基准系列用的是 [BarBeR](https://ditto.ing.unimore.it/barber/)，它把 12 个公开数据集合并成 8,748 张带多边形标注的真实图片。障碍在条款。

| 数据集 | 图片数 | 码制 | 页面所列条款 | 挡住了什么 |
|---|---:|---|---|---|
| [Muenster BarcodeDB](https://www.uni-muenster.de/PRIA/en/forschung/index.html) | 1,055 | EAN-13、UPC-A | CC BY-NC-ND 4.0 | 商业使用，以及再分发裁剪或重新标注的帧 |
| [ArTe-Lab Medium 1D](https://artelab.dista.uninsubria.it/downloads/datasets/barcode/medium_barcode_1d/medium_barcode_1d.html) | 430 | EAN-13 | CC BY 3.0 | 什么都不挡，但只有一种码制、一代拍摄设备 |
| [BarBeR](https://ditto.ing.unimore.it/barber/) | 8,748 张图，9,818 个条码 | 18 种（14 种一维、4 种二维） | CC BY-NC-SA 4.0；需要注册账号并引用 | 商业使用，且任何衍生帧都要相同方式共享 |

条款以数据集页面与[社区索引](https://github.com/BenSouchet/barcode-datasets)所列为准，依赖之前请自己再核对。三个里两个是非商业的，唯一宽松的那个只覆盖一种码制。模式就是这样：大到足以说明问题的集合没有商业基准授权，授权宽松的那个又太窄——只有一种码制，而且标注的是定位框，不是解码真值。

## 合成数据集必须做对的五件事

生成条码很容易。生成一个衡量「解码」而不是衡量「渲染」的数据集才是难的部分，归结为五条规则：

1. **编码的是码制，不是像素。** 每个载荷必须对其格式合法、在数据集内唯一，校验位用与打印机相同的规则算出。
2. **按合理的尺度合成。** 把一张 512 像素的二维码满帧贴上去什么都测不出；模块间距要落在手机在 20 到 40 厘米处实际看到的范围内。
3. **按物理顺序叠加拍摄效应。** 先光学，再几何，再传感器，最后重采样。在缩放之前加模糊，和之后加模糊，测的是两回事。
4. **淘汰图案没能活过渲染的帧。** 门槛要量最终 JPEG，而不是矢量源文件。
5. **冻结来源信息。** 种子、效应参数和每个符号的四边形都写进清单，审阅者才能指着一张图说「问题出在这」。

实现这五条规则的管线在 `generate_by_format.py`、`expand_corpus.py`、`rendering.py`、`capture_effects.py` 与 `barcode_quality.py` 里。

![合成数据集管线与样张](/assets/posts/barcode-benchmark-credibility-and-synthetic-dataset/barcode-benchmark-pipeline.png)

## 第 1 步：用合法载荷编码 24 种码制

编码走 [BWIPP via bwip-js](https://github.com/metafloor/bwip-js/)：一次进程级渲染，把 JSON 计划变成 base64 PNG。Python 侧决定载荷，Node 负责渲染。

```javascript
// encode.mjs —— 为计划中的每个符号生成一张 PNG
const image = await bwip.toBuffer({
  bcid: encoder,          // "code128", "gs1-128", "postnet", "microqrcode" ...
  text,                   // 已经对该码制合法的载荷
  scale: 4,
  backgroundcolor: 'ffffff',
  ...options,             // 高度、校验位、MaxiCode mode 4
});
```

载荷构造是多数合成数据集出错的地方。一串随机字符的 Code 128 能被编码，但校验位不合法的 EAN-13 生成出来的图片任何解码器都不该接受——生成器若不知道这一点，真值就会和所有识读器对不上。数据集显式计算校验位：

```python
def with_check_digit(body):
    total = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(body)))
    return f"{body}{-total % 10}"
```

围绕这个核心，规划器还要处理那些别扭的情况：UPC-E 展开、MSI 追加校验位、GS1-128 应用标识符、POSTNET 与 Royal Mail 的邮政载荷宽度、MaxiCode mode 4，以及 IATA 2 of 5 的偶数长度约束。载荷按码制去重，同一帧里的两个符号绝不会同值——否则重复的预测会被误判成正确匹配。

## 第 2 步：把标签合成在像样的表面上

条码不是贴在空白画布上的。每一帧从 36 张背景贴图里取一张——瓦楞纸箱、揉皱的小票、拉丝金属、行李箱面料、塑料袋、仓库货架——裁剪、旋转、缩放到画面尺寸。贴图来自三张 4x3 图集，由图像模型按描述包装、纸张、织物与作业面的提示词生成；生成器逐帧改变裁剪、方向和光照梯度。然后把标签块叠上去，标签有自己的底材、墨色、明暗渐变与空白区。

| 维度 | 取值 |
|---|---|
| 背景场景 | 36（12 张材质样本、24 张包装与作业面场景） |
| 标签外观 | 纸质标签、零售贴纸、直接喷印、吊牌、覆膜贴纸 |
| 布局 | 特写、中景、远景、贴边、堆叠、并排、错落、成簇、散落、密集网格 |
| 画面尺寸 | 12 种，从 512x512 到 2048x1365 |
| 每张正样本的符号数 | 1 到 16 |

空白区按码制而不是按标签计算：一维码 44 x 22 个模块，网格码 20 x 20，吊牌和零售贴纸再多留一些。标签被透视变换成凸四边形，生成器拒绝非凸投影——弯成蝴蝶结的条码不是难题，是不可能印出来的东西。

## 第 3 步：按物理顺序叠加拍摄效应

`capture_frame` 按相机产生画面的顺序施加效应：先光照与眩光，再画面几何，再传感器，最后重采样。

```python
def capture_frame(canvas, truth, settings, rng, seed):
    parameters, geometry = dict(settings), {}
    canvas = apply_optics(canvas, truth, parameters, rng)          # 不均匀光照、眩光、对比度
    if "frame_rotation" in parameters or "frame_perspective" in parameters:
        canvas, geometry["homography"] = warp_frame(canvas, truth, parameters, rng)
    if "frame_crop" in parameters:
        canvas, geometry["crop"] = crop_frame(canvas, truth, parameters["frame_crop"], rng)
    pitch = max(.1, min(module_pitch(symbol) for symbol in truth))
    canvas = apply_sensor(canvas, parameters, rng, seed, pitch)    # 模糊、噪声、JPEG
    if "low_resolution" in parameters:
        canvas = cv2.resize(canvas, size, interpolation=cv2.INTER_AREA)
```

关键的一行是 `pitch`。模糊与降采样都按当前帧里量到的模块间距做钳制，3 像素的高斯模糊在 4 像素模块和 12 像素模块上含义不同。没有这层钳制，合成数据集里的「运动模糊」会悄悄变成「毁掉条码」，所有识读器都接近零分，原因却和解码能力毫无关系。

参数阶梯分三档严重程度，从合理到苛刻：

| 效应 | 三档范围 |
|---|---|
| 画面旋转 | 4° 到 25° |
| 画面透视 | 画面的 0.06 到 0.30 |
| 画面裁剪 | 保留画面的 40% 到 88% |
| JPEG 质量 | 84 降到 15 |
| 对比度 | 0.92 降到 0.30 |
| 不均匀光照 | 14% 到 66% 衰减 |
| 眩光 | 12% 到 57% 叠加泛光 |
| 运动模糊 | 3 到 17 px |
| 模糊栈 | 0.55σ 到 2.0σ，外加 3 到 26 px 运动 |
| 噪声 | σ 4 到 15 |
| 降采样 | 0.85 降到 0.50 |

四种组合把效应按真实拍摄的方式叠起来：旋转 + 不均匀光照 + 眩光 + 低分辨率；透视 + 裁剪 + 留白 + 低对比；JPEG + 运动模糊 + 噪声 + 降采样；以及六种效应叠加的最坏情况。十二种单效应档位与四种组合驱动拍摄阶段；基础数据集再补上七种孤立效应——透视、旋转、模糊、低分辨率、低对比、噪声与遮挡——让清单里一共出现 22 个场景标签。

## 第 4 步：淘汰图案没能活下来的帧

每一张渲染完成的帧在写盘之前还要过一道检查——不是跑识读器，而是量它本该包含的图案。检查把编码器自己的墨迹掩模按记录的透视矩阵重新投影，在最终 JPEG 上采样边缘跃变。如果条纹已经和底材分不开，这一帧就重新渲染。某个解码器读不出的载荷仍然是合法样本：门槛评的是图案，不是识读器。

```python
if module_pitch(symbol) < 0.75 or (requested is not None and requested < 2 - .015):
    return "subpixel_pattern"
if symbol["occluded_fraction"] > 0.22:
    return "oversized_occlusion"
...
if (np.median(luma) < 12 or
        np.mean(luma >= 6) < 0.58):
    return "weak_pattern"
```

| 门槛 | 阈值 | 为什么 |
|---|---|---|
| 请求的模块间距 | 至少 2 px/模块 | 再小就是重采样噪声 |
| 实测水平间距 | 至少 0.75 px/模块 | 一维码需要能分辨的条纹，不只是「存在」 |
| 遮挡面积 | 不超过符号的 22% | 再大，「难题」就变成了「毁掉的样本」 |
| QR / Micro QR 定位图案 | 永不遮挡 | 遮住定位图案考的是几何，不是解码 |
| 边缘亮度中位数 | 至少 12 | 对比度必须活过 JPEG，而不只是矢量阶段 |
| 保留边缘比例 | 至少 58% 的边缘在 6 亮度以上 | 防止大面积平坦的图靠少量强边缘蒙混过关 |

正是这道门槛阻止数据集滑向不可读的噪声：没过的帧用更弱的效应重渲染，而不是作为难题发布。因为检查是光度与几何的，它对每个引擎一视同仁。

## 第 5 步：冻结清单

每张通过检查的图片写一行 JSON，各字段就是审计轨迹：

```json
{
  "sample_id": "syn3-00103",
  "relative_path": "images/POSTNET/syn3-00103.jpg",
  "image_sha256": "…",
  "scenario": "high_density",
  "severity": 2,
  "effects": ["high_density"],
  "seed": 4771,
  "composition": "dense-grid",
  "appearance": "paper-label",
  "background": "clear-clamshell",
  "frame_transform": [[…]],
  "ground_truth": [
    {"format": "POSTNET", "text": "…", "polygon": [[x, y], …], "label_polygon": [[x, y], …]}
  ]
}
```

两条来源规则让数据集可复现。第一，背景图集有哈希：三张图集 PNG 的 SHA-256 记在 `inventory.json` 里，同一图集换了裁剪也能被发现。第二，入库前用感知哈希筛掉近似重复——pHash 汉明距离 8、dHash 5，外加 24x24 RGB 缩略图平均绝对误差 10——这样数据集里不会出现同一个标签带着不同 JPEG 噪声重复十几次。

公开的清点结果就是：

| 数据集阶段 | 数量 | 作用 |
|---|---:|---|
| JPEG 图片 | 8,000 | 每个识读器的分母，包括对照帧 |
| 标注符号 | 11,372 | 真值码制与载荷 |
| 码制 | 24 | 13 种一维、4 种邮政、7 种二维 |
| 背景场景 | 36 | 可复用的材质、包装与作业面 |
| 纯背景对照帧 | 200 | 空结果才是正确答案 |
| 混合码制帧 | 153 | 一帧里多种格式 |
| 原生解码原始记录 | 24,000 | 8,000 张 × 3 个识读器 × 1 轮 |

## 8,000 张图上的结果

每个识读器对每张图拿到同一份 RGB 帧，并开启各自 SDK 支持的全部码制。Dynamsoft 用 `ReadBarcodes_Default` + `BF_ALL`；ZXing-C++ 3.1.1 用完整原生格式列表加 `tryHarder`；Scandit Linux 8.7.1 跑高精度多扫描模式。计时只覆盖解码调用，图片加载单独记录。每个识读器测一轮。

**C++ / Linux，WSL2 下的 Ubuntu 24.04**

| 解码器 | 精确命中张数 | 整图准确率 | 读错张数 | 未读出 | 不完整 | 平均 | 中位 | P95 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Dynamsoft Barcode Reader 11.6.50.29329 | **6,714 / 8,000** | **83.93%** | 107 | 820 | 359 | 39.11 ms | 22.99 ms | 114.04 ms |
| Scandit Linux SDK 8.7.1 | 6,025 / 8,000 | 75.31% | 459 | 1,305 | 211 | 57.28 ms | 57.95 ms | 94.47 ms |
| ZXing-C++ 3.1.1 | 3,852 / 8,000 | 48.15% | 56 | 3,829 | 263 | **8.60 ms** | **6.11 ms** | **27.19 ms** |

**JavaScript / WebAssembly，无头 Chrome 156**

| 解码器 | 精确命中张数 | 整图准确率 | 读错张数 | 未读出 | 不完整 | 平均 | 中位 | P95 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Dynamsoft Barcode Reader for Web 11.6.5000 | **6,496 / 8,000** | **81.20%** | 67 | 1,050 | 387 | 118.28 ms | 43.95 ms | 330.70 ms |
| Scandit Data Capture SDK for Web 8.7.1 | 6,156 / 8,000 | 76.95% | 5 | 1,480 | 359 | **64.91 ms** | **57.70 ms** | **124.90 ms** |
| zxing-wasm 3.1.2 | 3,851 / 8,000 | 48.14% | 54 | 3,832 | 263 | 25.63 ms | 19.90 ms | 72.20 ms |

![基准测试结果：精确命中整图数与符号召回率](/assets/posts/barcode-benchmark-credibility-and-synthetic-dataset/barcode-benchmark-results.png)

三个 SDK 都集成在公开的 runner 里，所以你可以重跑这份对比、核对每一个数字，包括我们的。所谓「精确命中整图」，是指所有期望载荷都匹配上，且没有多余预测。

<video src="https://www.dynamsoft.com/codepool/img/2026/11/barcode-benchmark-credibility.mp4" poster="https://www.dynamsoft.com/codepool/img/2026/11/barcode-benchmark-credibility-poster.png" controls="controls" muted="muted" style="max-height:640px; min-height:200px; max-width:100%;"></video>

## 主要取舍

| 方案 | 擅长 | 盲区 |
|---|---|---|
| **合成静态图（本数据集）** | 码制覆盖广、载荷级真值、回归测试、可授权再分发、单效应隔离 | 没有真实光学、去马赛克、卷帘快门或手抖；构图与效应参数编码的是作者心里对「难」的定义；绝对分数描述的是这个数据集，而不是真实标签的总体 |
| **公共照片数据集** | 真实传感器噪声与真实标签磨损；与公开研究做健康检查 | 单个集合偏小，或聚合集要注册账号；多边形级真值；几个是 NC-ND 许可；存在标注错误 |
| **厂商流程测试** | 实时相机表现、手感、扫描距离、人工耗时 | 输入与记录通常不公开；样本量小；只有一台设备一种光照 |

实际做法是三者结合：合成数据集管覆盖与回归，公共集合做真实感对照，自己采的图做最终决定。三个里只有合成数据集能不做逐帧授权清理就公开发布——这也正是它承载可复现结果的原因。

## 在你自己的图片上跑这套基准

数据集只是产物的一半，runner 是另一半。克隆[基准仓库](https://github.com/Dynamsoft/datasets-from-dynamsoft/tree/main/synthetic-benchmark)，装好 Python 与 Node 依赖，从种子重新生成数据集：

```sh
python -m pip install -r requirements.txt
npm ci
python generate_by_format.py --output .runs/grouped-base
python expand_corpus.py --base .runs/grouped-base --output .runs/generated-8000
python validate.py --dataset .runs/generated-8000 --expected-images 8000
```

`validate.py` 会在任何识读器运行之前核对清单哈希、图片数、标注数与效应覆盖。然后给一轮结果打分并生成 HTML 报告——Python runner 是最短路径，因为它不需要容器：

```sh
python -m pip install -r python/requirements.txt
python python/run_benchmark.py --dataset dataset-by-format --output results/python
python python/score.py --run results/python --output review/python/summary.json
python report.py --python-run results/python
```

C++ 与浏览器 runner 在仓库 README 里有说明，包括 Linux SDK 的 Docker 构建。要测自己的图片，把 Python runner 指向一个目录，并提供带 `relative_path` 与 `ground_truth` 的清单；打分器会像对待其他数据集一样处理它。一个 [30 天试用许可证](https://www.dynamsoft.com/customer/license/trialLicense/?product=dcv&package=cross-platform)就够跑完整一轮——8,000 张图在单进程 Python 里大约九分钟。

![C++ 一轮运行生成的 HTML 报告](/assets/posts/barcode-benchmark-credibility-and-synthetic-dataset/barcode-benchmark-report.png)

报告按识读器列出每一个未读出与不完整的文件名，链接到原始 JPEG，并把标注和返回的值并排显示。这才是让分歧有产出的产物：觉得分数不对，就打开图片看看谁对。

## 常见问题与边界情况

- **JPEG 质量会改变结果。** 帧以质量 94 写出，因为数据集要测的是解码，不是压缩伪影；全局质量调低会让每个识读器的数字漂移，也就和公开的数据集没法比了。
- **OpenCV 与 NumPy 版本会挪动像素。** 清点文件钉死 OpenCV 5.0.0、NumPy 2.5.4、Python 3.14.4 与 bwip-js 4.11.4。换个 OpenCV 构建重生成，插值与重采样的细微变化足以改变边缘帧的结果。
- **重复预测不是错误载荷。** Scandit 的 Linux 多扫描在关掉时间重复过滤时会把同一个符号返回多次。打分器把每个未匹配的预测都算到该图头上，这是严格规则；看精度列时请记住这一点。
- **空白对照帧是真测试。** 200 张图里没有条码。对它们的任何预测都是误报；Dynamsoft 在原生一轮里出了 1 个，Scandit 与 ZXing 一个都没有。

## 可复现性

- **数据集与代码**：[Dynamsoft 合成条码基准](https://github.com/Dynamsoft/datasets-from-dynamsoft/tree/main/synthetic-benchmark) —— 生成器、清单、runner、打分器与三份 HTML 报告。
- **清单**：`dataset-by-format/manifest.jsonl`，SHA-256 `588e834e2343ce69eb8ceaba0995898d2b51d0f42f66eac8868652c30040e077`，8,000 张图、11,372 条标注。
- **原始记录**：`results/` 下的原生、浏览器与 Python 各轮结果；每个 `run.json` 带着清单哈希、解码器版本、预热次数与打乱种子。
- **环境**：C++ 一轮在 WSL2 的 Ubuntu 24.04；浏览器一轮在 Windows 11 的无头 Chrome 156（Intel Core i5-13400F）；Python 一轮在 Windows 11 + Python 3.14.4。
- **基准日期**：2026-11-19。Dynamsoft Barcode Reader 11.6.50.29329（C++）、11.6.5000（Web）、3.6.5000（Python）；Scandit Linux 与 Web 8.7.1；ZXing-C++ 3.1.1；zxing-wasm 3.1.2。
