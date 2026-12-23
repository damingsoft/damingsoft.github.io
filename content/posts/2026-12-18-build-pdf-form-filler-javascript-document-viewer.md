---
title: "用 Dynamsoft Document Viewer 5.1 在浏览器里填写 PDF 表单：字段读写、双向同步、签名与导出"
date: "2026-12-18T14:00:00+08:00"
description: "Dynamsoft Document Viewer 5.1 新增了 PDF 表单填写能力：用 FormPlugin 与 DDV.formManager 读取和写入 AcroForm 字段，让页面上的 PDF 控件与引导面板双向同步，自动计算行金额、合计与 BMI，按条件显示或隐藏字段，手写或键入签名，最后导出可继续编辑或扁平化的 PDF——全程在浏览器内完成。"
category: "文档扫描"
tag:
  - "Dynamsoft Document Viewer"
  - "PDF"
  - "表单"
  - "签名"
  - "JavaScript"
  - "HTML5"
image: "/assets/covers/build-pdf-form-filler-javascript-document-viewer.jpg"
faq:
  - q: "在 JavaScript 里怎么用 Dynamsoft Document Viewer 读取并填写 PDF 表单字段？"
    a: "加载 5.1.0 版本的 ddv.js、注解插件和表单插件，在 DDV.Core.init() 之前调用 DDV.use(DDV.AnnotationPlugin) 与 DDV.use(DDV.FormPlugin)，然后打开文档。DDV.formManager.getFields(doc.uid) 返回每个字段的 uid、name、type、value、options、readonly 与 required，setFieldProps(uid, { value }) 负责写入。"
  - q: "为什么加载完 DDV 之后表单字段不见了，或者 FormPlugin 是 undefined？"
    a: "5.x 里插件必须在 DDV.Core.init() 之前、并且在创建任何 viewer 或文档之前注册。表单插件还依赖注解插件，所以要先加载并注册 AnnotationPlugin。如果注册顺序没问题但 PDF 仍然没有字段，它可能是 XFA 表单或已经扁平化的扫描件——DDV 5.1 只读取 AcroForm 字段。"
  - q: "怎样在浏览器里给 PDF 添加手写签名？"
    a: "先在 canvas 上画签名（或者用脚本字体把键入的姓名画到 canvas），裁掉透明边距并导出 PNG Blob；找到签名线的页面坐标，调用 DDV.annotationManager.createAnnotation(pageUid, \"stamp\", { x, y, width, height, stamp: pngBlob, opacity: 1 })。注意它返回的是 Promise，要 await；希望签名不能再拖动时，用 saveAnnotation: \"flatten\" 保存。"
  - q: "怎么让侧边面板和 PDF 上的表单控件保持同步？"
    a: "应用侧改值统一走 setFieldProps()，PDF 页面上的直接编辑通过 DDV.formManager.on(\"formFieldModified\", …) 监听。两个方向都先把复选框、单选、下拉与列表的值归一化，事件值已经等于模型时就忽略，避免事件回环。面板跳转用 editViewer.goToField(uid)，反向用 formWidgetClicked 事件，样式高亮用 getFieldElements(uid)。"
  - q: "导出的 PDF 还能不能编辑？"
    a: "saveToPdf({ saveAnnotation: \"annotation\" }) 保留 AcroForm 字段，签名仍是可移动的图章注解，适合还要二次填写的场合；saveToPdf({ saveAnnotation: \"flatten\" }) 把字段和签名一起烧进页面内容，输出文件里不再有可编辑字段，适合最终签字版。"
url: "/build-pdf-form-filler-javascript-document-viewer/"
---

![填写了患者登记表的 PDF 表单填写器工作区与引导面板](/assets/posts/build-pdf-form-filler-javascript-document-viewer/pdf-form-filler.png)

患者拿到一张可填写的 PDF 登记表，打印出来、签字，再交给前台扫描归档——这是很多诊所和机构的日常。用 [Dynamsoft Document Viewer](https://www.dynamsoft.com/document-viewer/docs/introduction/index.html)（DDV）5.1，这张表可以直接在浏览器里填完。

5.1 版本引入了内置的 PDF 表单填写能力。本文带你做一个完整的 PDF 表单填写器：加载真实的 AcroForm 文档，既可以直接在 PDF 页面上填写，也可以通过引导式侧边面板填写；自动计算行金额、合计与 BMI，按条件显示或隐藏字段，收集手写或键入的签名，最后导出成品 PDF。它还带一个通用模式，可以打开你自己的可填写 PDF。

## 在线演示

[在线 PDF 表单填写器](https://www.dynamsoft.com/codepool/demos/pdf-form-filler/)（英文名 Free Online PDF Form Filler）：打开示例表单或你自己的可填写 PDF，填好、签名并导出，所有处理都留在浏览器里，不需要注册。

配合本文验证时可以这样走一遍：选一张示例采购订单，直接在 PDF 上把某一行的数量改掉，看行金额、小计、税额和合计在页面与面板里同时重算；勾选「Ship to company HQ」，四个送货地址字段随之隐藏，必填项从 21 个降到 17 个；再画一个签名，分别导出「可编辑」和「扁平化」两个版本。

<video src="https://www.dynamsoft.com/codepool/img/2026/12/pdf-form-filler-demo.mp4" poster="/assets/posts/build-pdf-form-filler-javascript-document-viewer/pdf-form-filler-demo-poster.png" controls="controls" muted="muted" playsinline style="max-height:640px; min-height:200px; max-width:100%;"></video>

## 关键要点

- PDF 表单填写是 Dynamsoft Document Viewer 5.1 的新特性。加载表单插件后用户就能在浏览器里填写 AcroForm PDF，代码侧用 `DDV.formManager` 读写字段。
- 5.1 通过 `FormPlugin` 与 `DDV.formManager` 提供表单能力：`getFields()`、`getFieldByUid()`、`setFieldProps()`，以及 `formFieldModified` 事件和 `EditViewer` 上的 `goToField()`、`getFieldElements()`、`formWidgetClicked`。
- 先装 `AnnotationPlugin` 再装 `FormPlugin`（表单插件依赖注解插件），而且都要在 `DDV.Core.init()` 之前、创建任何 viewer 或文档之前完成。
- 应用侧只保留一份值模型，改值时调用 `setFieldProps()`；页面上的直接编辑用 `formFieldModified` 接住。写之前先比较归一化后的值，可以避免事件回环。
- 计算字段就是 PDF 里的只读字段，由你的代码重新计算后再用 `setFieldProps()` 写回去；条件字段用 `visible` 和 `required` 两个属性控制显示、隐藏与必填。
- 手写或键入的签名会变成一张 PNG，用 `DDV.annotationManager.createAnnotation(pageUid, "stamp", { … })` 作为图章注解放上去。这个调用返回 `Promise`，要 await。
- `saveToPdf({ saveAnnotation: "annotation" })` 同时保留 AcroForm 字段和签名，二者都可继续编辑；`saveToPdf({ saveAnnotation: "flatten" })` 把它们一起烧进页面并移除字段。

## 导出与签名方式怎么选

| 需求 | DDV 5.1 的做法 | 代价 |
| --- | --- | --- |
| 填写文本框、复选框、单选、下拉框与列表 | `FormPlugin` + `DDV.formManager` | 只支持 AcroForm；不支持 XFA 表单和 PDF JavaScript 动作 |
| 填完还要留作下一轮编辑 | `saveToPdf({ saveAnnotation: "annotation" })` | AcroForm 字段保留；签名仍是可移动的图章注解 |
| 发出最终签字版 | `saveToPdf({ saveAnnotation: "flatten" })` | 字段和签名变成页面内容，输出文件不再有可编辑字段 |
| 收集手写或键入的可见签名 | Canvas → PNG → 图章注解，盖在画好的签名线上 | 只是可见签名，不是基于证书的数字签名 |
| 用 PKI 证书加可信时间戳签章 | DDV 5.1 不提供 | 需要另配数字签名或认证服务 |

## 环境准备

- Dynamsoft Document Viewer 5.1.0 —— PDF 表单填写是 5.1 随 `FormPlugin` 一起引入的
- 基本的 HTML、CSS 与 JavaScript 知识
- 支持 WebAssembly 的现代浏览器（Chrome、Edge、Firefox 或 Safari），以及一个本地静态服务器用于开发
- 一个 [30 天免费试用许可证](https://www.dynamsoft.com/customer/license/trialLicense/?product=dcv&package=cross-platform)

## 第 1 步：加载 DDV 5.1 与注解、表单插件

引入 DDV 样式表、核心脚本和两个插件脚本。版本钉死在 5.1.0，保证表单 API 与引擎文件版本一致。

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/dynamsoft-document-viewer@5.1.0/dist/ddv.css">
<script src="https://cdn.jsdelivr.net/npm/dynamsoft-document-viewer@5.1.0/dist/ddv.js"></script>
<script src="https://cdn.jsdelivr.net/npm/dynamsoft-document-viewer@5.1.0/dist/plugins/ddv-plugin-annotation.js"></script>
<script src="https://cdn.jsdelivr.net/npm/dynamsoft-document-viewer@5.1.0/dist/plugins/ddv-plugin-form.js"></script>
<div id="viewer"></div>
```

初始化 SDK，按依赖顺序注册两个插件，然后创建 `EditViewer`：

```javascript
const DDV = Dynamsoft.DDV;

DDV.Core.license = "YOUR_LICENSE_KEY";
DDV.Core.engineResourcePath =
  "https://cdn.jsdelivr.net/npm/dynamsoft-document-viewer@5.1.0/dist/engine";

DDV.use(DDV.AnnotationPlugin);
DDV.use(DDV.FormPlugin);

await DDV.Core.init();

const viewer = new DDV.EditViewer({
  container: "viewer",
  uiConfig: DDV.getDefaultUiConfig("editViewer"),
});
viewer.displayMode = "single";
```

表单插件声明了 `requires: ["annotation"]`。在 `AnnotationPlugin` 之前注册它，或者在 viewer 创建之后再注册，要么直接抛错，要么表单功能静默不可用。示例页面把默认工具栏换成了由 `DDV.Elements.Pagination`、`FitMode`、`Zoom`、`Pan` 和 `Print` 拼出的精简布局；用默认 UI 效果完全一样。

## 第 2 步：打开可填写 PDF，建立字段模型

创建文档，把 PDF 作为 `PdfSource` 载入并在 viewer 里打开，然后向 `formManager` 要字段列表：

```javascript
const doc = DDV.documentManager.createDocument();

await doc.loadSource(
  {
    fileData: pdfBlob,
    convertMode: DDV.EnumConvertMode.CM_AUTO,
    password: "",
    renderOptions: { renderAnnotations: DDV.EnumAnnotationRenderMode.LOAD_ANNOTATIONS },
  },
  0
);

viewer.openDocument(doc.uid);
const rawFields = DDV.formManager.getFields(doc.uid);
```

每个 `FormField` 的 `type` 是 `text`、`checkbox`、`radio`、`combobox`、`listbox`、`signature` 或 `unknown` 之一。复选框和单选组用字符串数组暴露 `options`（其中包含表示未勾选的 `"Off"`）；下拉框与列表用 `{ value, label }` 对象数组。把这些统一归一化成简单的模型值，后面的代码就不用到处按 PDF 类型分支：

```javascript
function normalizeRaw(field, raw) {
  switch (field.type) {
    case "checkbox":
      return !(raw === null || raw === "" || raw === "Off");
    case "radio":
      return raw && raw !== "Off" ? String(raw) : "";
    case "combobox":
      return raw ?? "";
    case "listbox":
      return Array.isArray(raw) ? raw.map(String) : raw ? [String(raw)] : [];
    default:
      return raw ?? "";
  }
}
```

如果 PDF 来自 `<input type="file">`，载入前先包一层。DDV 5.1 校验 `Source.fileData` 必须是 `Blob`，直接传 `File` 对象会被拒绝并报 `IDocument.loadSource: 'sources' is invalid`：

```javascript
const blob = new Blob([await file.arrayBuffer()], { type: "application/pdf" });
```

示例为每张表单保留一份小 schema（`scenarios.js`），把 PDF 字段名映射到标签、分组、条件规则、计算函数、示例数据和签名位置。字段类型、选项、只读与必填标记仍然以 PDF 本身为准。

## 第 3 步：让 PDF 控件与引导面板双向同步

写值只有一个调用。复选框要写它的某个状态选项（或 `"Off"` 清空），单选写选项值或 `"Off"`，下拉框接受值或 `null`，列表接受数组或 `null`：

```javascript
function writeField(meta, value) {
  let raw;
  if (meta.type === "checkbox") raw = value ? (meta.options.find((o) => o !== "Off") || "Yes") : "Off";
  else if (meta.type === "radio") raw = value || "Off";
  else if (meta.type === "combobox") raw = value === "" ? null : value;
  else if (meta.type === "listbox") raw = value.length ? value : null;
  else raw = value ?? "";

  DDV.formManager.setFieldProps(meta.uid, { value: raw });
}
```

用户直接在 PDF 控件里输入时，SDK 会发出 `formFieldModified`。更新同一份模型，刷新侧边控件，再重算合计：

```javascript
DDV.formManager.on("formFieldModified", (event) => {
  const name = uidToName[event.fieldUid];
  const meta = fields[name];
  const next = normalizeRaw(meta, event.newFieldProps?.value);
  if (sameValue(model[name], next)) return; // 我们自己 setFieldProps 写入的回声
  model[name] = next;
  syncSidebarControls();
  recompute();
});
```

**写之前一定要比较**：每次改变值的 `setFieldProps()` 都会再次触发 `formFieldModified`，所以先更新模型，事件值已经等于模型时直接返回。

页面与面板之间的跳转也是双向的。点击侧边栏的一行会调用 `viewer.goToField(uid)`，它会翻到对应页、把控件滚到视野中央并聚焦；点击页面上的控件会触发 `formWidgetClicked`，带来 `fieldUid`、`style` 矩形和 DOM 元素，用它可以滚动并高亮对应的面板行。`viewer.getFieldElements(uid)` 返回渲染出的 `container` 与 `content` 节点，用来加聚焦或错误样式：

```javascript
viewer.on("formWidgetClicked", (event) => {
  highlightPanelRow(uidToName[event.fieldUid]);
});

function focusFieldFromPanel(name) {
  const meta = fields[name];
  viewer.goToField(meta.uid);
  const elements = viewer.getFieldElements(meta.uid);
  elements.forEach((el) => el.container.classList.add("is-target"));
}
```

两类规则让表单真正像一套业务流程：

- **计算字段**：在 PDF 里本身就是只读字段（行金额、小计、税额、合计、应付金额、BMI）。每次改动后在 JavaScript 里重算并用 `setFieldProps()` 写入——用户不能手输，但 API 可以程序化更新只读字段。
- **条件字段**：用 `setFieldProps(uid, { visible, required })` 切换。采购订单里勾选「Ship to company HQ」会隐藏四个送货地址字段并清掉它们的必填标记；患者登记表里选「Self-pay」会隐藏会员 ID 与投保人字段，并把付款安排设为必填，勾选「Currently taking medications」会展开用药列表；报销单里选「Bank transfer」会显示银行信息并设为必填。

校验留在应用代码里：必填检查只针对可见且当前有效的必填字段，格式规则校验日期（`YYYY-MM-DD`）、邮箱与金额，行级校验器抓半截的行项目，`signatures[key]` 缺失时签名块也算未填。点击错误列表里的某一条，会调用 `goToField()` 并把焦点放到对应的面板输入框。

在页面上直接修改第一行项目的数量并回车，行金额、小计、税额和合计会在 PDF 与面板里同时重算：

![采购订单：行金额、小计与合计 1061.21 已重算，送货地址字段被条件开关隐藏](/assets/posts/build-pdf-form-filler-javascript-document-viewer/pdf-form-filler-calculated-totals.png)

## 第 4 步：添加手写或键入的签名

签名分两半：一块产出透明 PNG 的签名板，和它在 PDF 上的落点。对内置表单来说，签名区是画出来的一条线而不是 AcroForm 字段——DDV 把实时表单控件渲染成盖在页面之上的交互盒子，图章放在可见的签名控件下面会被遮住。示例把每条签名线的页面矩形存在 `scenarios.js` 里，PDF 生成脚本（`samples/generate-samples.cjs`，用 pdf-lib）负责画出对应的线与标签。

手写用 `<canvas>` 加指针事件，笔画存成点数组，重绘时用中点间的二次曲线让墨迹顺滑；键入则用脚本字体栈把姓名画到 canvas 上。两种情况都要裁掉透明边距，让 PNG 紧贴签名线：

```javascript
function trimCanvas(source, padding = 16) {
  const ctx = source.getContext("2d");
  const { width, height } = source;
  const data = ctx.getImageData(0, 0, width, height).data;
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
    }
  }
  if (maxX < minX) return null;
  const x0 = Math.max(0, minX - padding), y0 = Math.max(0, minY - padding);
  const out = document.createElement("canvas");
  out.width = Math.min(width, maxX + 1 + padding) - x0;
  out.height = Math.min(height, maxY + 1 + padding) - y0;
  out.getContext("2d").drawImage(source, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}
```

把 PNG 按原始宽高比放进签名矩形，作为图章注解贴上。`goToField` 与 `formWidgetClicked` 的 `style` 矩形用的是以左上角为原点的页面坐标；以 US Letter 页面为例，尺寸是 612 × 792 点：

```javascript
const pngBlob = await new Promise((resolve) => trimmed.toBlob(resolve, "image/png"));
const aspect = trimmed.width / trimmed.height;

let width = anchor.width;
let height = width / aspect;
if (height > anchor.height) {
  height = anchor.height;
  width = height * aspect;
}
const x = anchor.x + (anchor.width - width) / 2;
const y = anchor.y + (anchor.height - height) / 2;

const stamp = await DDV.annotationManager.createAnnotation(anchor.pageUid, "stamp", {
  x, y, width, height,
  stamp: pngBlob,
  opacity: 1,
});
```

`createAnnotation(pageUid, "stamp", …)` 虽然其他注解类型是同步返回，图章却返回 `Promise<Stamp>`——读 `stamp.uid` 或保存之前都要 await。再次调用前先 `DDV.annotationManager.deleteAnnotations([oldUid])` 删掉旧图章。也可以监听 `viewer.on("click", (e) => { … })`，用 `e.pageUid`、`e.imageX`、`e.imageY`（同一套页面坐标）判断是否点中了签名线，从而直接打开签名对话框。

对于用户自己打开、且已经有 `signature` 字段的 PDF：在 `formWidgetClicked` 里捕获 `event.style`，用 `setFieldProps(uid, { visible: false })` 隐藏实时控件，再把图章贴到捕获的矩形上。示例还为没有签名字段的 PDF 提供了**放置签名**模式：点按钮之后的下一次 `click` 事件给出页面位置，图章居中贴上去。

签名对话框收集手写或键入的名字，预览裁好的 PNG，再盖到 `scenarios.js` 记录的矩形里：

![在签名板上手写签名的对话框](/assets/posts/build-pdf-form-filler-javascript-document-viewer/pdf-form-filler-signature-pad.png)

这是**可见签名**：它把墨迹或键入的姓名留在页面上，不生成 PKI 数字签名，也没有可信时间戳，适合内部表单与演示场合。

## 第 5 步：导出可编辑或扁平化的 PDF

`IDocument.saveToPdf()` 把填好的 AcroForm 值与注解写回 PDF。`saveAnnotation` 选项决定注解（包括签名图章）的去留：

```javascript
// 保留 AcroForm 字段，图章注解仍可编辑
const editable = await doc.saveToPdf({ saveAnnotation: "annotation" });

// 把字段和签名烧进页面内容，不留下可编辑字段
const flattened = await doc.saveToPdf({ saveAnnotation: "flatten" });

const url = URL.createObjectURL(flattened);
const link = document.createElement("a");
link.href = url;
link.download = "PO-2026-0148-flattened.pdf";
link.click();
setTimeout(() => URL.revokeObjectURL(url), 5000);
```

用 `annotation` 导出的 PDF 再放回示例里打开，每个字段的值都能还原，签名仍是图章注解。用 `flatten` 时，DDV 会把表单字段和注解合并进页面，保存后的文件报告 0 个 AcroForm 字段，因此它适合最终签字版。示例先校验再导出，有未通过项时不开下载；点击问题项会滚动并聚焦到对应字段或打开签名对话框。`Clear` 用载入后的快照恢复 PDF 默认值，并用 `deleteAnnotations()` 清掉签名图章。

![导出菜单：Editable PDF 与 Flattened PDF 两种选择](/assets/posts/build-pdf-form-filler-javascript-document-viewer/pdf-form-filler-export-menu.png)

## 第 6 步：用通用面板支持任意可填写 PDF

`Open PDF` 按钮走同一条 `loadSource` 路径载入本地文件。对没有 scenario schema 的文档，直接按字段建分组——按第一个控件的页码归并：

```javascript
const pageGroups = new Map();
for (const field of rawFields) {
  const pageIndex = doc.pages.indexOf(field.widgets[0]?.pageUid);
  const label = field.alternateName || prettifyName(field.name);
  if (!pageGroups.has(pageIndex)) pageGroups.set(pageIndex, []);
  pageGroups.get(pageIndex).push({ field, label });
}
```

`signature` 类型的字段变成签名卡片，其他类型渲染成对应的控件（复选框、单选标签、下拉、多选标签、文本输入）。必填标记驱动校验；没有字段的 PDF 也照样显示空状态与**放置签名**工具，扫描件也能签。注意 DDV 的表单控件只在 `pan` 模式下响应指针操作，所以要保证用户点页面字段时 viewer 处于平移模式。

![由用户打开的可填写 PDF 的字段自动生成的通用面板](/assets/posts/build-pdf-form-filler-javascript-document-viewer/pdf-form-filler-custom-pdf.png)

## 常见问题与边界情况

- **`Cannot read properties of undefined (reading 'FormPlugin')` 或表单方法报错**：插件脚本没加载，或者 `DDV.use()` 跑在 `Core.init()`、创建 viewer 之后。按 `ddv-plugin-annotation.js` → `ddv-plugin-form.js` 的顺序加载并注册，最后再初始化。
- **打开本地文件时报 `IDocument.loadSource: 'sources' is invalid.`**：DDV 5.1 不接受把 `File` 放进 `Source.fileData`，先用 `new Blob([await file.arrayBuffer()], { type: "application/pdf" })` 转成 `Blob`。
- **点击 PDF 控件没反应**：表单控件只在 `pan` 模式下接受交互，先退出注解或文字选择模式；程序化的 `getFields()` 与 `setFieldProps()` 在任何模式下都可用。
- **用户的编辑不在 Ctrl+Z 撤销栈里**：表单字段的更改（包括 `setFieldProps()`）不会进入 DDV 的撤销/重做栈。载入时快照初始值，提供显式的 Clear/Reset，而不要指望撤销。
- **签名图章被签名区挡住**：实时的 AcroForm 控件渲染在页面画布之上。把图章贴到应用坐标记录的签名线上，或者先用 `visible: false` 隐藏 `signature` 字段控件再创建注解。
- **`createAnnotation()` 之后 `stamp.uid` 是 undefined**：图章注解返回 Promise，务必 await；其他注解类型才是同步返回。
- **扁平化之后 PDF 没有可填字段了**：这正是 `saveAnnotation: "flatten"` 的作用。还要收件人继续编辑就用 `"annotation"`，只对最终版本扁平化。
- **被条件隐藏的字段仍然挡住导出**：按可见性计算有效的必填状态，并把 `visible` 与 `required` 一起写入 `setFieldProps()`；藏在未勾选开关后面的字段不应让校验失败。
- **XFA 表单或带 JavaScript 动作的 PDF 读不到字段**：DDV 5.1 只支持 AcroForm，PDF JavaScript 写出的表单动作不会执行。
- **CDN 上 `ddv.js` 与引擎资源版本不一致**：主脚本、插件和 `DDV.Core.engineResourcePath` 钉在同一版本（这里是 5.1.0），版本错配会在 `loadSource()` 时报资源版本错误。
- **自托管时的许可证**：Codepool 页面在 dynamsoft.com 上激活的是域名绑定许可证，拷贝到别处会自动退回试用密钥。在 Codepool 之外部署时请换成自己的 Dynamsoft 许可证或新的试用密钥。

## 总结

Dynamsoft Document Viewer 5.1 把 PDF 从「表单的一张图片」变成了能用的表单：用 `formManager.getFields()` 读字段树，`setFieldProps()` 写值，`formFieldModified` 接住页面上的直接编辑，用 `goToField()` 与 `formWidgetClicked` 在页面和引导面板之间互跳，再用图章注解贴上可见签名。本文覆盖了示例用到的完整流程——校验、计算字段、条件显隐、自定义 PDF 与两种导出模式——你可以把这套模式套到患者登记、知情同意、保险理赔等任何 AcroForm 文档上。

## 源码

[在 GitHub 获取完整示例源码](https://github.com/yushulx/web-twain-document-scan-management/tree/main/examples/pdf-form-filler)：`examples/pdf-form-filler` 下有页面（`index.html`、`styles.css`）、DDV 集成（`app.js`）、字段 schema 与规则（`scenarios.js`）、四张示例 PDF 以及基于 pdf-lib 的生成脚本（`samples/generate-samples.cjs`）。
