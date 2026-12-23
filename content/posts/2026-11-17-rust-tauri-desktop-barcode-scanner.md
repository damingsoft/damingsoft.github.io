---
title: "用 Tauri 2 和 Rust 构建桌面条码扫描器：补上官方插件的桌面空白"
date: "2026-11-17T11:30:00+08:00"
description: "Tauri 官方的 barcode-scanner 插件只支持 Android 和 iOS，桌面端完全没有实现。本文用 Tauri 2 和 Rust 补上这条路径：Rust 后端通过 FFI 绑定 Dynamsoft Barcode Reader C++ SDK，解码图片、多页 PDF / TIFF 与实时摄像头画面；前端是不需要打包器的纯 HTML/CSS/JS，逐页预览文档，并在每个条码上画出定位框。"
category: "条码扫描"
tag:
  - "Rust"
  - "Tauri"
  - "FFI"
  - "桌面端"
  - "条码扫描"
  - "摄像头"
  - "跨平台"
image: "/assets/covers/rust-tauri-desktop-barcode-scanner.jpg"
faq:
  - q: "Tauri 官方的 barcode-scanner 插件能在 Windows、macOS 或 Linux 上用吗？"
    a: "不能。官方插件只支持 Android 和 iOS：手动安装命令带 --target 'cfg(any(target_os = \"android\", target_os = \"ios\"))'，初始化写在 #[cfg(mobile)] 下，capability 文件列的是 \"platforms\": [\"iOS\", \"android\"]，支持平台表里 Windows、Linux、macOS 都没有支持级别。桌面端扫码需要自己的后端，本文用 Rust 与 Dynamsoft Barcode Reader SDK 来搭。"
  - q: "在 Tauri 桌面应用中怎么解码条码？"
    a: "暴露一个标了 #[tauri::command] 的 Rust 函数，通过一层薄的 C ABI 桥去调 Dynamsoft Capture Vision Router，再从 JavaScript 用 invoke(\"decode_path\", { path }) 调用。命令返回 serde 序列化的结果，包含状态、可选预览以及格式、文本、四个角点齐全的条码列表。解码由原生 SDK 完成，Tauri 只负责跨 webview 边界传 JSON。"
  - q: "怎样在 Tauri webview 里显示实时摄像头预览？"
    a: "原生采集帧（本文在 Windows 上用 litecam 走 Media Foundation），在 Rust 里把每帧编码成 JPEG，再通过注册的自定义 URI scheme（media:）提供字节。前端让 <img> 指向 convertFileSrc(\"camera.jpg\", \"media\")，并监听携带帧序号与解码结果的 camera-frame 事件。这样每个 tick 不用把几 MB 的 base64 塞进 IPC，也不依赖 webview 的 getUserMedia。"
  - q: "怎么在 webview 里给条码画定位框？"
    a: "让 <canvas> 使用图片的原始像素尺寸，再把它和 <img> 一起拉伸到同一个信箱区域。这样 canvas 坐标系就是图片坐标系，直接用 moveTo / lineTo 画四个角点，角点本身不需要缩放换算；只有线宽按显示比例除一下，让边框保持约两个屏幕像素。"
  - q: "这个扫描器能读图片文件与 PDF，而不只是摄像头吗？"
    a: "能。decode_path 用 SDK 的 CFileFetcher 把文件逐页栅格化，JPEG、PNG、TIFF、BMP、GIF 以及多页 PDF / TIFF 都会返回可预览的页面。每页单独解码，界面显示翻页器，预览按需重新编码。SDK 无法栅格化的格式（比如 WebP）回退到 image crate。这条文件解码路径正是它和只支持摄像头的官方移动插件的关键区别。"
  - q: "构建这个 Tauri 应用需要 Node.js 或前端打包器吗？"
    a: "不需要。前端是三个静态文件（index.html、style.css、app.js），tauri.conf.json 里设置 \"withGlobalTauri\": true 与 \"frontendDist\": \"../ui\"。Tauri 把 API 注入为 window.__TAURI__ 并把文件嵌进二进制，所以 cargo run --release 就能构建并运行整个应用。Tauri CLI（npm run dev / npm run build）是可选的，只多了开发服务器编排与安装包。"
url: "/rust-tauri-desktop-barcode-scanner/"
---

![Tauri 桌面条码扫描器一次解出 32 个 ITF 条码，带青色定位框与结果列表](/assets/covers/rust-tauri-desktop-barcode-scanner.jpg)

Tauri 官方的 [barcode-scanner 插件](https://v2.tauri.app/plugin/barcode-scanner/)只在 **Android 和 iOS** 上运行，桌面端没有任何实现。如果你在给 Windows、macOS 或 Linux 做一个 Tauri 应用、需要读条码，官方插件帮不上忙。本文就来搭这个补空白的桌面扫描器：[Tauri 2](https://tauri.app) 应用，**Rust 后端**通过 FFI 绑定 [Dynamsoft Barcode Reader SDK](https://www.dynamsoft.com/barcode-reader/overview/) 来解码图片文件、PDF 与实时摄像头画面，**界面是纯 HTML/CSS/JS**，跑在系统 webview 里。成品能解 SDK 支持的全部码制，在每个条码上画出四边形，并列出格式、文本与四个角点坐标；多页 PDF 和 TIFF 逐页预览，用屏幕上的箭头或左右方向键翻页。

<video src="https://www.dynamsoft.com/codepool/img/2026/11/rust-tauri-desktop-barcode-scanner.mp4" poster="/assets/covers/rust-tauri-desktop-barcode-scanner.jpg" controls="controls" muted="muted" playsinline style="max-width:100%;max-height:640px;"></video>

**你会做出什么：** 一个跨平台的 Tauri 2 桌面条码扫描器，Rust 后端 + 无打包器的 Web 前端。它通过系统文件对话框或手输路径打开图片 / PDF，预览每个文档页并在每个解出的条码上叠青色框，列出格式 / 文本 / 坐标，翻页浏览多页 PDF 与 TIFF，并推流实时摄像头（Windows）——背后用的是和 [Slint 版本示例](https://www.dynamsoft.com/codepool/rust-barcode-reader-command-line.html)同一套 Dynamsoft Barcode Reader C++ 内核。

## 关键要点

- Tauri 官方 `barcode-scanner` 插件**只面向移动端**（Android、iOS）：安装命令只针对 `cfg(any(target_os = "android", target_os = "ios"))`，初始化写在 `#[cfg(mobile)]` 下。本示例补的正是缺失的**桌面**路径：Windows、macOS、Linux。
- 官方插件只扫实时摄像头帧。本示例还能解**图片文件与 PDF**、一张图返回**多个条码**、并给出每个条码的**四个角点坐标**——只扫摄像头的移动插件做不到这些。
- Tauri 应用有三条通信通道，本示例按各自擅长的活分配：**命令**（`invoke`）做请求/响应，**事件**（`emit`/`listen`）做推送，**自定义 `media:` URI scheme** 传大量像素数据。
- Rust 后端与 [Slint 界面](https://www.dynamsoft.com/codepool/rust-barcode-reader-command-line.html)共用**一套原生内核**——`scanner.rs`、`camera.rs` 与 `bridge.cpp` 通过 `#[path = "..."]` 原样编进两个应用，所以解码、授权与摄像头采集行为完全一致。
- **多页 PDF 与 TIFF 逐页预览。** SDK 的 `CFileFetcher` 把文档拆成每页一个 `CImageData`；每页解码后保留像素供预览，翻页器（与左右方向键）切换页面时不需要重新解码文件。
- 解码器跑在**真正显示出来的那张 RGB 位图**上——摄像头帧走 `decode_buffer`，文件页走 SDK 的逐页栅格——这样即使照片带 EXIF 旋转，定位框坐标也对得齐。canvas 按图片自身像素定尺寸，条码坐标不需要换算。
- 摄像头是**原生**的（Windows 上通过随仓库附带的 `litecam` 库走 Media Foundation），不是 webview 的 `getUserMedia`。一个工作线程持有自己的识读器句柄，以约 30 fps 通过 `media:` 协议推 JPEG 帧。
- 构建与运行都不需要 Node.js、打包器或 `npm install`：`"withGlobalTauri": true` 注入 `window.__TAURI__`，`"frontendDist": "../ui"` 把三个静态文件嵌进二进制。

## Tauri 条码插件的桌面空白

这是本示例存在的核心原因。Tauri 自带一个官方 [barcode-scanner 插件](https://v2.tauri.app/plugin/barcode-scanner/)，名字听起来像是任何 Tauri 条码应用的首选。其实不是——至少在桌面端不是。

官方文档把它描述为让**移动应用**用摄像头扫二维码、EAN-13 等条码的方式。官方安装说明里的三个细节确认了桌面空白：

- 依赖只为移动目标添加：`cargo add tauri-plugin-barcode-scanner --target 'cfg(any(target_os = "android", target_os = "ios"))'`。
- 插件只在移动端注册：`#[cfg(mobile)] app.handle().plugin(tauri_plugin_barcode_scanner::init());`。
- 授予权限的 capability 限定移动平台：`"platforms": ["iOS", "android"]`。

Windows、macOS、Linux 上根本没有可调用的实现。除了平台空白，插件还是**只扫摄像头**的：它打开原生扫描视图（`windowed: true` 模式让 webview 透明露出摄像头）并返回摄像头看到的内容；它不解码磁盘上已有的照片，不读 PDF，也不是为「从静帧返回一批带精确角点的条码」设计的。

本示例与官方插件是互补关系，不在移动端和它竞争，而是覆盖它没管的桌面平台，并补上文件 / PDF 解码与多码坐标输出：

| 能力 | 官方 `barcode-scanner` 插件 | 本 Tauri + Rust 示例 |
| --- | --- | --- |
| Windows / macOS / Linux | 不支持 | 支持（三个平台都能解码） |
| Android / iOS | 支持 | 不是目标平台（用官方插件） |
| 实时摄像头扫描 | 支持（原生移动扫描视图） | Windows 支持（原生 Media Foundation） |
| 解码图片文件（JPEG/PNG/TIFF/BMP/GIF/WebP） | 不支持 | 支持 |
| 解码 PDF | 不支持 | 支持（每页可预览、可翻页） |
| 一张图多个条码并给出角点坐标 | 摄像头扫描结果 | 支持，每个条码四个点 |
| 前端工具链 | 插件 JS 绑定 | 纯 HTML/CSS/JS，无打包器 |

实际结论：Tauri 应用面向桌面，或者需要读文件里的条码而不只是移动端实时画面，就需要一个原生解码后端。下面用 Rust 与 Dynamsoft Barcode Reader SDK 搭一个，并接到 Tauri webview 界面上。

## 环境准备

- Rust 工具链（Windows 用 MSVC toolchain）用于 Tauri 后端。
- Windows 上需要 WebView2 运行时（Windows 11 已预装）；macOS 与 Linux 用系统 webview。
- Dynamsoft Barcode Reader SDK 与 `litecam` 摄像头库，示例仓库已放在 `dcv/` 与 `litecam/dist/` 下。
- 一个 [30 天免费试用许可证](https://www.dynamsoft.com/customer/license/trialLicense/?product=dcv&package=cross-platform)。示例在 `examples/rust/src/scanner.rs` 里带了一个共享演示密钥；正式使用请把 `DEFAULT_LICENSE` 换成自己的。
- 可选：只有在想要 Tauri CLI（`npm run dev` / `npm run build`）做开发服务器编排与安装包时才需要 Node.js。

## 架构：一套原生内核，两个界面

示例仓库里已经有一个 Rust CLI 与 [Slint 桌面界面](https://www.dynamsoft.com/codepool/rust-barcode-reader-command-line.html)，共用一套原生解码内核。Tauri 应用是这套内核上的第三个前端，解码、授权、摄像头采集一行都没有重写——Tauri crate 直接编译同一批源文件：

```rust
// src-tauri/src/main.rs
#[path = "../../../src/scanner.rs"]
mod scanner;
#[cfg(windows)]
#[path = "../../../src/camera.rs"]
mod litecam;
```

只有表现层不同。webview 与 Rust 后端通过三条通道通信，各自适配不同性质的流量：

```text
webview (ui/app.js)                         Rust (src-tauri/src)
───────────────────                         ────────────────────
invoke("decode_path", { path })   ───────►  #[tauri::command] fn decode_path
        ◄─────── DecodeReply (JSON) ────────┘
listen("camera-frame")            ◄───────  app.emit("camera-frame", CameraFrame)
<img src="media:…/preview.jpg">   ───────►  register_uri_scheme_protocol("media")
        ◄─────── image/png bytes ──────────┘
```

- **命令**承载请求/响应：打开文件、解码路径、切换页面、开/关摄像头。
- **事件**承载推送：每一帧摄像头画面以及摄像头错误。
- **自定义 URI scheme** 承载大量像素：当前页 JPEG 与实时摄像头 JPEG，作为普通 HTTP 响应提供，而不是 base64 JSON。

项目结构小到一遍就能读完：

```text
tauri/
├── ui/                     # 前端，加载进系统 webview
│   ├── index.html          # 工具栏、预览区、结果列表、状态栏
│   ├── style.css           # 用 CSS 复刻 Slint 的观感
│   └── app.js              # invoke() 调用、事件监听、canvas 叠加框
└── src-tauri/
    ├── Cargo.toml
    ├── build.rs            # tauri_build + cc：链接 Dynamsoft/litecam，拷贝 DLL
    ├── tauri.conf.json     # 窗口、frontendDist、CSP、图标
    ├── capabilities/       # webview 被允许调用什么
    ├── icons/
    └── src/
        ├── main.rs         # Builder：状态、插件、协议、invoke_handler
        ├── commands.rs     # #[tauri::command] 处理函数 + 摄像头工作线程
        └── media.rs        # 自定义 media: URI scheme，提供页面/摄像头 JPEG
```

## 第 1 步：搭建 Tauri 项目并配置窗口

crate 依赖 Tauri 2、dialog 插件、serde（JSON）与 `image` crate（读写重编码图片），没有任何前端框架依赖。`tauri.conf.json` 里 `"withGlobalTauri": true` 把 API 挂到 `window.__TAURI__`，`"frontendDist": "../ui"` 指向三个静态文件，`"devUrl"` 留空——于是调试版与发布版都会把前端资源嵌进二进制，不需要打包器。

## 第 2 步：用 build.rs 构建原生内核

`build.rs` 做两件事：生成 Tauri 上下文，以及编译/链接 Dynamsoft 原生内核。Tauri 部分只是最后一行调用；其余是普通的 `cc` 与链接器配置，与 Slint 示例的构建一致。

Windows 上 SDK 以静态导入库加运行时 DLL 的形式发布。脚本静态链接五个 Dynamsoft 库，动态链接 `litecam`，并把所有 DLL 拷到可执行文件旁边。`refresh` 只在附带的 SDK 版本变了时才为真，普通重建不会反复覆盖文件：

```rust
// src-tauri/build.rs（Windows 分支）
"windows" => {
    let lib_dir = dcv.join("lib").join("win");
    println!("cargo:rustc-link-search=native={}", lib_dir.display());
    for lib in [
        "DynamsoftCaptureVisionRouterx64",
        "DynamsoftBarcodeReaderx64",
        "DynamsoftCorex64",
        "DynamsoftLicensex64",
        "DynamsoftUtilityx64",
    ] {
        println!("cargo:rustc-link-lib=static={lib}");
    }
    deployed &= copy_extension(&lib_dir, &bin_dir, "dll", refresh);

    let cam_dir = litecam.join("lib").join("windows").join("release");
    println!("cargo:rustc-link-search=native={}", cam_dir.display());
    println!("cargo:rustc-link-lib=dylib=litecam");
    deployed &= copy_file(&cam_dir.join("litecam.dll"), &bin_dir.join("litecam.dll"), refresh);
```

## 第 3 步：复用 FFI 解码封装

解码内核是一层扁平的 C API，包在 Dynamsoft Capture Vision Router 外面。C++ 侧（`lib/bridge.cpp`）封装 `CCaptureVisionRouter` 并返回 malloc 出来的结构体；Rust 侧（`src/scanner.rs`）用 `#[repr(C)]` 声明这些结构，拷贝后释放。

C ABI 刻意做得很小：`Barcode` 带码制字符串、文本与四个角点坐标；`PageResult` 带宽高、RGB888 像素缓冲与这一页的条码；`PageResults` 是页数组。多页 PDF 与 TIFF 就靠 `CFileFetcher` 拆页，每页一个 `PageResult`，翻页不用重新解码。

## 第 4 步：接通 Rust 后端与托管状态

`main.rs` 构建 Tauri 应用：创建识读器、注册 dialog 插件、托管共享状态、注册 `media:` 协议，并列出 webview 可以调用的命令。

```rust
// src-tauri/src/main.rs
/// `BarcodeReader` 持有一个原生 C++ 句柄，既不是 Send 也不是 Sync。
/// Tauri 的 state 必须是，所以外面套 Mutex，把所有访问串行化。
pub struct Reader(BarcodeReader);
unsafe impl Send for Reader {}

pub struct AppState {
    pub reader: Mutex<Result<Reader, String>>,
    pub media: Mutex<media::MediaStore>,
    pub camera_stop: Mutex<Option<Arc<AtomicBool>>>,
}

fn main() {
    let reader = BarcodeReader::new(DEFAULT_LICENSE).map(Reader);

    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState {
            reader: Mutex::new(reader),
            media: Mutex::new(media::MediaStore::default()),
            camera_stop: Mutex::new(None),
        })
        .register_uri_scheme_protocol("media", media::handle)
        .invoke_handler(tauri::generate_handler![
            commands::startup_status,
            commands::open_image,
            commands::decode_path,
            // ...
        ])
```

## 第 5 步：把命令暴露给 webview

命令是标了 `#[tauri::command]` 的 Rust 函数，并列在 `invoke_handler` 里。参数与返回值用 serde 序列化；结果类型统一用 `camelCase`，让 JS 侧的 JSON 更像原生写法：

```rust
// src-tauri/src/commands.rs
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BarcodeItem {
    pub format: String,
    pub text: String,
    pub location: String,
    pub points: [(i32, i32); 4],
}

#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum DecodeReply {
    /// 什么都没解出来：保留当前预览与结果。
    Message { status: String },
    /// `page`/`pages` 描述已加载文件当前预览的页；`preview: None` 表示文件根本无法栅格化。
    Decoded {
        status: String,
        preview: Option<Preview>,
        items: Vec<BarcodeItem>,
        page: u32,
        pages: u32,
    },
}
```

## 第 6 步：用自定义 media: 协议提供像素

每个摄像头 tick 都把一帧 1280×720 用 base64 塞过 IPC，等于每秒浪费几 MB。Rust 改为把已加载的页面和最新摄像头 JPEG 放在 `MediaStore` 里，通过注册的 URI scheme 提供。页面以原始 RGB 存放，**首次查看时**才 JPEG 编码并缓存：

```rust
// src-tauri/src/media.rs
pub struct PageImage {
    pub rgb: Vec<u8>,          // 首次查看前是原始 RGB888
    pub width: u32,
    pub height: u32,
    pub items: Vec<BarcodeItem>,
    pub jpeg: Option<Vec<u8>>, // 编码一次后缓存
}

#[derive(Default)]
pub struct MediaStore {
    /// `/preview.jpg` 提供 `pages[current]`；单张图片就是一页。
    pub pages: Vec<PageImage>,
    pub current: usize,
    pub preview_seq: u64,
    pub frame_jpeg: Vec<u8>,
    pub frame_seq: u64,
}

pub fn handle(ctx: UriSchemeContext<'_, Wry>, request: Request<Vec<u8>>) -> Response<Vec<u8>> {
    let state = ctx.app_handle().state::<AppState>();
    let mut store = state.media.lock().unwrap();
    let current = store.current;

    // 前端在地址后附加 ?seq=N，让每一帧新画面绕开图片缓存。
    let (body, content_type) = match request.uri().path() {
        "/preview.jpg" => match store.pages.get_mut(current) {
            Some(page) => {
                if page.jpeg.is_none() {
                    page.jpeg = encode_jpeg(&page.rgb, page.width, page.height);
                    // 缓存的 JPEG 替换原始缓冲；之后切回这一页不用重新编码。
                    page.rgb = Vec::new();
                }
                (page.jpeg.clone().unwrap_or_default(), "image/jpeg")
            }
            None => (Vec::new(), "image/jpeg"),
        },
```

## 第 7 步：构建 webview 前端

前端是三个静态文件。`index.html` 放工具栏、预览区、结果列表与状态栏；`style.css` 复刻 Slint 版本的观感；`app.js` 只做三件事：用 `invoke()` 调命令、用 `listen("camera-frame")` 收帧与解码结果、在 canvas 上画定位框。结果列表用 `textContent` 写入条码文本——条码内容来自任意文件，不能当 HTML 插进页面。

## 第 8 步：画像素对齐的条码定位框

叠加层是压在 `<img>` 上的 `<canvas>`。让坐标保持简单的诀窍：给 canvas **图片自身的像素尺寸**，再把两者一起拉伸到同一个信箱矩形。canvas 坐标空间于是等于图片坐标空间，条码角点不用换算直接画。

```js
// ui/app.js
// 把图片按信箱方式放进预览区，再让叠加 canvas 使用图片自身的像素尺寸，
// 这样条码坐标不需要换算。
function layout() {
  if (!view.hasPreview || !view.width || !view.height) return;
  const box = el.preview.getBoundingClientRect();
  const scale = Math.min(box.width / view.width, box.height / view.height);
  const width = view.width * scale;
  const height = view.height * scale;
  el.stage.style.width = `${width}px`;
  el.stage.style.height = `${height}px`;
  el.stage.style.left = `${(box.width - width) / 2}px`;
  el.stage.style.top = `${(box.height - height) / 2}px`;

  if (el.overlay.width !== view.width) el.overlay.width = view.width;
  if (el.overlay.height !== view.height) el.overlay.height = view.height;
  drawOverlay(scale);
}

function drawOverlay(scale) {
  const ctx = el.overlay.getContext("2d");
  ctx.clearRect(0, 0, el.overlay.width, el.overlay.height);
  // 等新页面/新帧真正显示出来再画；上一张图的框叠在正在解码的下一张上会显得像坏了。
```

## 第 9 步：推流原生摄像头

实时模式只在 Windows 上提供：工作线程用 `litecam` 走 Media Foundation 采集帧，自己持有一个识读器句柄，把每帧编码成 JPEG 放进 `MediaStore`，再 `app.emit("camera-frame", …)` 把帧序号和解出的条码推给前端。前端给地址追加 `?seq=N` 并配 `Cache-Control: no-store`，确保 webview 不会复用上一帧旧图。

## 第 10 步：用 capability 与 CSP 收紧权限

Tauri 默认拦截所有可能有危险的操作，需要在 capability 文件里显式授权。本应用只给主窗口 `core:default`（invoke + 事件）：

```json
// src-tauri/capabilities/default.json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "主窗口可以调用应用命令并监听事件。文件对话框由 Rust 侧打开，所以这里不需要 dialog 权限。",
  "windows": ["main"],
  "permissions": ["core:default"]
}
```

注意**没有**授予什么：没有 dialog 权限。文件选择器由 Rust 打开（`open_image` 调 `app.dialog()`），webview 从来不需要自己开对话框的能力。这是把最小权限原则用到 IPC 面上——webview 能调你的五个命令、能听事件，别的都不行。再配合 `tauri.conf.json` 里的 CSP 限制图片与连接来源，以及结果列表用 `textContent` 写入，即使渲染的是从任意文件解出来的数据，webview 侧也是安全的。

## 第 11 步：构建与运行

SDK 与 `litecam` 已随仓库提供，构建就是一条 Cargo 命令——不需要 Node.js、打包器或 `npm install`：

```bash
cd examples/rust/tauri/src-tauri
cargo run --release
```

Windows 上也可以双击 `tauri/run.bat`。首次构建要编译 Dynamsoft 桥并链接 SDK，比之后慢一些。

想要 Tauri CLI 来做开发服务器编排和安装包也可以，但它是可选的：

```bash
cd examples/rust/tauri
npm install
npm run dev      # tauri dev
npm run build    # tauri build → src-tauri/target/release/bundle/
```

因为没有 `devUrl`，**调试版与发布版**都会把前端资源嵌进二进制。改了 `ui/*.js` 或 `ui/*.css` 要重新构建（或重启 `cargo run`）才能看到，只刷新 webview 读不到磁盘上的新文件。

## 常见问题与边界情况

- **启动时状态栏报许可证错误**：`startup_status` 会在第一次解码前暴露 `InitLicense` 失败。在 `DEFAULT_LICENSE`（`examples/rust/src/scanner.rs`）里填有效密钥；随附密钥是共享演示试用。
- **摄像头预览红蓝反了**：`litecam` 的 Windows YUY2 转换器曾为了配合 GDI 的 `StretchDIBits` 写成 BGR，破坏了给所有消费者的 RGB 约定。修复后统一转成 RGB，让 GDI 预览自己换 BGR。再看到反色，重新编译 `litecam` 并把新的 `litecam.dll` 拷到可执行文件旁边。
- **重建时 DLL 拷贝失败**：正在运行的实例锁着 DLL。`build.rs` 有意跳过已存在的目标；要替换 DLL 先关掉运行中的应用。
- **手机照片上的定位框错位**：解码与显示用同一份 RGB 缓冲（第 5 步）。如果让 SDK 直接读文件、预览却用原始像素，EXIF 方向会让坐标对不上。
- **PDF 或多页 TIFF 只显示第一页**：`image` crate 的解码器只返回第一帧，router 的单图 `Capture()` 也不栅格化文档。用 `CFileFetcher` 栅格化并逐页解码（第 3 步），每页才能都预览、都解码。
- **PDF 返回「No barcode found」，可 SDK 明明支持 PDF**：单图 `Capture()` 不会栅格化多页文档。按页用 `CFileFetcher`（界面这条路径）或用 `CaptureMultiPages`（Slint 那条路径，也在第 3 步）；示例里的 `MultiPage.pdf` 每页一个，一共解出 4 个 QR 码。自己写桥时，PDF 返回空先查这里。
- **所有文件预览都偏色（橙色变蓝）**：这个 SDK 构建里 `CFileFetcher` 返回的是 BGR 字节，但 `GetImagePixelFormat()` 报的是 `IPF_RGB_888`。桥在拷贝每一页时交换红蓝（第 3 步）；用一张红绿蓝测试图最快验证。摄像头路径是独立的，保持 RGB。
- **摄像头一直停在「Starting camera...」没有画面**：设备可能被别的应用占着——带 `getUserMedia` 的浏览器标签页、Teams 或第二个扫描器实例。关掉对方再试；示例现在三秒没有帧就会给出明确错误，而不是一直等。
- **摄像头按钮提示「only wired for Windows」**：实时采集通过 `litecam` 走 Media Foundation，本示例只在 Windows 提供；图片与 PDF 解码在 macOS、Linux 上照常可用。
- **改了前端，刷新后没变化**：资源在两种 profile 下都是编译期嵌入（没有 `devUrl`），改完 `ui/` 要重新构建。
- **新解码完成后还显示旧的摄像头帧**：`?seq=N` 缓存破坏参数与 `Cache-Control: no-store` 阻止 webview 复用旧 JPEG；扩展 media 协议时把两者都保留。

## 源码

[在 GitHub 获取完整示例源码](https://github.com/yushulx/cmake-cpp-barcode-qrcode-mrz/tree/main/examples/rust/tauri)：`tauri/` 目录是上面描述的完整应用；上一级 `examples/rust/` 放着共享的原生内核（`src/scanner.rs`、`src/camera.rs`、`lib/bridge.cpp`）以及用同一套解码后端的 [Slint 界面](https://www.dynamsoft.com/codepool/rust-barcode-reader-command-line.html)。
