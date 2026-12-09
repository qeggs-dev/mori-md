# 主题与 design token

## 单一来源

所有颜色、字体、圆角、阴影、网格、语法高亮与动效 token 都在：

```
styles/theme.json
```

[`styles/tokens.css`](../styles/tokens.css) 是由它生成的 CSS 变量文件，文件头会标注「不要手改」。页面启动时还会读取一次 `theme.json` 并把变量写到 `<html>` 上，因此改完 JSON 刷新页面即可看到效果；`tokens.css` 负责首屏 fallback。

建议每次改完 JSON 都同步生成一次：

```bash
npm run theme
```

检查生成文件是否最新：

```bash
npm run theme:check
```

## JSON 结构

```json
{
  "name": "mori-azure",
  "version": 1,
  "base": {
    "font-ui": "...",
    "font-display": "...",
    "font-mono": "...",
    "radius-xl": "28px",
    "grid-size": "30px"
  },
  "light": {
    "paper": "#eef3fb",
    "accent": "#1e63f0",
    "accent-gradient": "linear-gradient(...)"
  },
  "dark": {
    "paper": "#050a13",
    "accent": "#5b9dff",
    "accent-gradient": "linear-gradient(...)"
  }
}
```

- `base`：浅色与深色共用的字体、圆角、尺寸、动效曲线。
- `light` / `dark`：两套必须拥有完全相同的 token 名称；构建脚本会校验这一点。
- 每个 key 会变成 CSS 变量 `--<key>`。例如 `accent-gradient` → `--accent-gradient`。
- token 名称只允许小写字母、数字和连字符；值必须是单行字符串。

## 当前配色：Mori Azure

- 浅色：雾蓝纸面、电子蓝主色、青色辅助色、细网格背景。
- 深色：近黑海军蓝、亮蓝主色、青色高光、低对比网格。
- 界面层使用半透明玻璃质感；正文使用无衬线阅读字体，标题使用更紧凑的 display 字体。
- 预览区域保留轻网格，强调「工作台」而非普通文档页面。

## 增改 token

1. 在 `base` 或两套颜色里增加 key。
2. 运行 `npm run theme`。
3. 在 CSS 里通过 `var(--your-token)` 使用。
4. 运行 `npm test`，会同时检查 JSON 与生成 CSS 是否一致。

## 换一套配色

把 `light` / `dark` 里的颜色替换成新值即可。若要从蓝色科技风切到其他方向，建议先改这几个关键 token：

- `paper` / `surface-strong` / `ink`
- `accent` / `accent-ink` / `accent-gradient`
- `cyan` / `glow-a` / `glow-b`
- `grid-line` / `grid-size`
- `syntax-*`（编辑区 Markdown 高亮）与 `code-syntax-*`（代码块高亮）
- `html-*`（HTML 白纸模式的亮橙色、纸张与文字）

其余阴影与线条会跟随这些基础值逐渐调整。
