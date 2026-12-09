# 开发与验证

## 项目结构

```
index.html              页面骨架
styles/theme.json       设计 token 单一来源
styles/tokens.css       由 theme.json 生成
styles/document.css     Markdown 阅读样式 / 导出网页样式
styles/app.css          应用外壳、编辑器、预览、导出面板
src/app.js              状态、主题、视图、事件接线
src/core/               document、theme、markdown、markdown-highlight、format-actions、source-map、text-diff、html-document 等纯逻辑
src/features/           editor、preview、export、export-panel、format-toolbar、html-mode
src/ui/                 toast、html-warning
src/default-document.js 示例文稿
vendor/                 marked、DOMPurify、highlight.js、html-to-image 及许可证
scripts/serve.js        零依赖静态服务器
scripts/build-theme.mjs JSON → CSS token 生成器
scripts/verify.mjs      无头浏览器验收脚本（可选）
tests/                  node:test 单元测试
docs/                   使用、主题、开发文档
```

## 本地开发

```bash
npm run serve        # http://127.0.0.1:4174
npm run theme        # 从 styles/theme.json 生成 styles/tokens.css
npm test             # theme:check + node:test
```

项目没有运行时依赖，`node_modules/` 不需要存在。

## 单元测试

```bash
npm test
```

覆盖：

- Markdown 标题提取、字数 / 行数统计；
- 文件名清洗与 HTML 转义；
- 编辑器选区包裹、链接插入、缩进；
- 图片格式与 data URL 转换；
- 浅色 / 深色主题解析；
- `theme.json` 与生成的 `tokens.css` 是否一致。

## 浏览器验收（可选）

`scripts/verify.mjs` 会启动一个 Chromium 系浏览器，检查编辑、主题、视图、HTML 导出与 PNG / JPEG / SVG 图片导出，并写入 `screenshots/`。

```bash
# 浏览器不在常见安装位置时，先把 EDGE_PATH 指向本机的 msedge.exe / chrome.exe
npm run verify
```

如果浏览器在受限沙箱中无法启动（Mojo IPC 被拒绝），需要在正常桌面会话中运行该脚本。

## 发布到 GitHub Pages

部署时没有构建步骤；把仓库根目录作为 Pages 源即可。只有修改主题 token 时需要运行 `npm run theme`。需要保留：

- `.nojekyll`
- `vendor/` 与 `styles/tokens.css`
- 相对路径资源（不要改成以 `/` 开头的绝对路径）

## 隐私

文稿只保存在浏览器 `localStorage`。页面没有后端、没有统计脚本、没有远程字体与 CDN 请求。
