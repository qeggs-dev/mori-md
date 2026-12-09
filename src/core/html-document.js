import { escapeHtml } from './document.js';

export const DEFAULT_HTML_CONTENT = [
  '<h1>一页自己的纸</h1>',
  '<p>这是 HTML 模式。直接在这张白纸上写、粘贴、拖入图片，像使用文字处理软件一样排版。</p>',
  '<h2>从这里开始</h2>',
  '<ul>',
  '<li>用上方的格式工具栏修改字体、颜色和段落。</li>',
  '<li>把图片、文本或 HTML 文件直接拖进纸面。</li>',
  '<li>需要更自由的效果时，用「CSS / JS」加入样式和交互。</li>',
  '</ul>',
  '<blockquote>HTML 模式的关键色是亮橙色。内容区和 Markdown 模式各自保存，互不覆盖。</blockquote>',
  '<h3>一块空白，留给你的下一句</h3>',
  '<p>写到一半可以随时点左上角 Logo 回到 Markdown。</p>',
].join('\n');

export const HTML_MODE_BASE_CSS = String.raw`
:root {
  --html-accent: #ff6a00;
  --html-accent-ink: #a63d00;
  --html-accent-soft: rgba(255, 106, 0, 0.14);
  --html-paper: #fffdf9;
  --html-ink: #241b12;
  --html-muted: #866f5c;
  --html-line: rgba(124, 82, 43, 0.18);
}

.sheet {
  min-height: 100%;
  padding: 70px clamp(34px, 8vw, 104px) 110px;
  background: var(--html-paper);
  color: var(--html-ink);
  font-family: "Segoe UI Variable Text", "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  font-size: 16px;
  line-height: 1.8;
  word-break: break-word;
  outline: none;
}

.sheet:empty::before {
  content: "在空白纸上写下第一句…";
  color: #b9a897;
  pointer-events: none;
}

.sheet > :first-child {
  margin-top: 0;
}

.sheet h1,
.sheet h2,
.sheet h3,
.sheet h4,
.sheet h5,
.sheet h6 {
  margin: 1.5em 0 0.55em;
  color: #1d140c;
  font-family: "Bahnschrift", "Segoe UI Variable Display", "PingFang SC", "Microsoft YaHei", sans-serif;
  line-height: 1.22;
  letter-spacing: -0.025em;
}

.sheet h1 {
  padding-bottom: 0.3em;
  border-bottom: 2px solid var(--html-accent);
  font-size: 2.15em;
}

.sheet h2 {
  font-size: 1.55em;
}

.sheet h3 {
  font-size: 1.22em;
}

.sheet p {
  margin: 0 0 1em;
}

.sheet a {
  color: var(--html-accent-ink);
  text-decoration-color: rgba(255, 106, 0, 0.45);
  text-underline-offset: 0.16em;
}

.sheet ul,
.sheet ol {
  margin: 0.7em 0 1em;
  padding-left: 1.6em;
}

.sheet li {
  margin: 0.24em 0;
}

.sheet blockquote {
  margin: 1.2em 0;
  padding: 0.7em 1.1em;
  border-left: 3px solid var(--html-accent);
  background: rgba(255, 106, 0, 0.07);
  color: #68503d;
}

.sheet code,
.sheet pre {
  font-family: "Cascadia Code", "SFMono-Regular", Consolas, monospace;
}

.sheet code {
  padding: 0.12em 0.3em;
  border-radius: 4px;
  background: rgba(255, 106, 0, 0.1);
  color: #9c3e00;
  font-size: 0.9em;
}

.sheet pre {
  margin: 1.1em 0;
  padding: 14px 16px;
  overflow: auto;
  border: 1px solid var(--html-line);
  border-radius: 10px;
  background: #fff8ef;
}

.sheet pre code {
  padding: 0;
  background: transparent;
  color: inherit;
}

.sheet mark {
  padding: 0.04em 0.2em;
  border-radius: 3px;
  background: rgba(255, 184, 0, 0.38);
  color: inherit;
}

.sheet hr {
  height: 1px;
  margin: 2em 0;
  border: 0;
  background: var(--html-line);
}

.sheet table {
  width: 100%;
  margin: 1.2em 0;
  border-collapse: collapse;
  font-size: 0.95em;
}

.sheet th,
.sheet td {
  padding: 0.52em 0.66em;
  border: 1px solid var(--html-line);
  text-align: left;
}

.sheet th {
  background: rgba(255, 106, 0, 0.08);
}

.sheet img {
  max-width: 100%;
  height: auto;
  border-radius: 8px;
}

.sheet ::selection {
  background: rgba(255, 106, 0, 0.28);
}

.html-mode-body {
  margin: 0;
  background: #efe7dc;
}

.html-mode-body .html-page {
  min-height: 100vh;
  padding: 28px;
  box-sizing: border-box;
}

.html-mode-body .sheet {
  width: min(900px, 100%);
  min-height: calc(100vh - 56px);
  margin: 0 auto;
  box-shadow: 0 18px 60px rgba(83, 49, 15, 0.12);
  border-radius: 4px;
}

@media (max-width: 640px) {
  .sheet {
    padding: 38px 24px 72px;
  }

  .html-mode-body .html-page {
    padding: 0;
  }

  .html-mode-body .sheet {
    min-height: 100vh;
    border-radius: 0;
  }
}
`.trim();

export function buildHtmlDocument(options) {
  const title = escapeHtml(options.title || '未命名文稿');
  const content = String(options.content || '');
  const css = String(options.css || '');
  const js = String(options.js || '');

  return [
    '<!doctype html>',
    '<html lang="zh-CN">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<meta name="color-scheme" content="light" />',
    '<meta name="generator" content="Mori" />',
    '<title>' + title + '</title>',
    '<style>',
    '@layer mori-base {',
    HTML_MODE_BASE_CSS,
    '}',
    css,
    '</style>',
    '</head>',
    '<body class="html-mode-body">',
    '<main class="html-page">',
    '<article class="sheet">',
    content,
    '</article>',
    '</main>',
    js ? '<script>' + js + '</script>' : '',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
