# Mori

一个偏蓝色调、轻量极简的静态 Markdown 工作台。左边写，右边看，然后把结果带走。

**在线预览：** https://qeggs-dev.github.io/mori-md/

![Mori 浅色界面](screenshots/light.png)

![Mori 深色界面](screenshots/dark.png)

![HTML 白纸模式](screenshots/html-mode.png)

## 特性

- 左写右看，实时渲染，支持 GFM 表格、任务清单、代码块与链接。单换行会渲染为 `<br>`，代码块保留原始换行。
- 点击左上角 Logo 在 Markdown 与 HTML 白纸模式之间切换；HTML 模式使用亮橙色关键色，支持 Word 式格式、拖入内容和 CSS / JS 嵌入。
- 编辑区 Markdown 语法高亮，围栏代码块按语言高亮。
- 顶栏工具栏 + 右键菜单：标题、粗体、斜体、删除线、代码、引用、列表、任务、链接、分隔线等。
- 工具栏和右键菜单插入的格式、列表、HTML 都进入浏览器原生编辑历史，支持撤销 / 重做（Ctrl+Z / Ctrl+Y）。
- 光标状态实时显示行号、列号、选区和当前格式；下划线 / 高亮等非标准格式会提示插入内嵌 HTML，并可选择不再提示。
- 预览可跟随光标同步滚动，也可以一键关闭。
- 浅色 / 深色主题，默认跟随系统偏好，手动切换后记住选择。
- 编辑区与预览区可拖拽分栏，双栏比例会保存。
- 内容自动保存在浏览器本地，不上传任何服务器。
- 导出为完整 HTML、Markdown 原文，或 PNG / JPEG / SVG 图片。
- 图片可保存或复制；SVG 在浏览器不支持图片剪贴板时会自动复制 SVG 代码。
- 纯静态、相对路径、无前端框架、无 CDN 依赖，直接放进 GitHub Pages 即可。
- 设计 token 集中在一个可导入的 JSON 文件里，换配色不需要逐条翻 CSS。

## 快速开始

仓库本身就是一个静态站点。用任意静态文件服务器打开即可：

```bash
npm run serve
# http://127.0.0.1:4174
```

也可以直接用 Python：

```bash
python -m http.server 4174
```

> 不要直接双击 `index.html`：ES 模块需要通过 HTTP 访问。

## 部署到 GitHub Pages

1. 把仓库推到 GitHub。
2. 打开 **Settings → Pages**。
3. **Source** 选 **Deploy from a branch**，分支选 `main`，目录选 `/ (root)`。
4. 站点地址为 `https://<username>.github.io/<repo>/`。

项目没有构建产物依赖，`.nojekyll` 已包含在根目录。

## 导出

| 格式 | 说明 |
| --- | --- |
| HTML | 自带排版与配色的单文件网页，样式已内嵌 |
| Markdown | 原始 Markdown 文本，不含样式 |
| PNG / JPEG | 2× 清晰度，860 px 画布宽，跟随当前主题 |
| SVG | 含内嵌样式的可缩放 SVG，适合继续排版或嵌入网页 |

图片和 HTML 都在浏览器本地生成，不会上传。

[查看 PNG 导出示例](screenshots/sample-export.png)

## 主题

设计 token 位于 [`styles/theme.json`](styles/theme.json)。修改后运行：

```bash
npm run theme
```

它会生成 [`styles/tokens.css`](styles/tokens.css)。`npm run theme:check` 用来检查生成文件是否过期。

## 文档

- [使用说明](docs/usage.md)
- [主题与 design token](docs/theme.md)
- [开发与验证](docs/development.md)

## 环境

推荐使用当前版本的 Chromium 系浏览器（Edge / Chrome）。图片导出依赖浏览器的 SVG foreignObject 与 Canvas 能力；Firefox / Safari 可以正常编辑和导出 HTML / Markdown，但复制图片可能不可用。

## License

MIT © 2026 Qeggs. 第三方库许可信息见 [`vendor/README.md`](vendor/README.md)。
