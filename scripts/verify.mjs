import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Browser verification is optional; it needs a Chromium-family browser.
// Set EDGE_PATH when the browser is not in a standard install location.

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const shots = join(root, 'screenshots');
const profile = join(root, '.tmp', 'edge-profile');
const port = Number(process.env.MORI_VERIFY_PORT || 4176);
const cdpPort = Number(process.env.MORI_CDP_PORT || 9336);
const sleep = (ms) => new Promise((resolvePromise) => setTimeout(resolvePromise, ms));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.md': 'text/markdown; charset=utf-8',
};

function browserCandidates() {
  const candidates = [];
  if (process.env.EDGE_PATH) candidates.push(process.env.EDGE_PATH);
  if (process.env.ProgramFiles) {
    candidates.push(join(process.env.ProgramFiles, 'Microsoft/Edge/Application/msedge.exe'));
  }
  if (process.env['ProgramFiles(x86)']) {
    candidates.push(join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'));
  }
  if (process.env.LOCALAPPDATA) {
    candidates.push(join(process.env.LOCALAPPDATA, 'Microsoft/Edge/Application/msedge.exe'));
  }
  candidates.push('/usr/bin/microsoft-edge', '/usr/bin/google-chrome', '/usr/bin/chromium');
  return candidates;
}

async function findBrowser() {
  for (const candidate of browserCandidates()) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      /* try the next candidate */
    }
  }
  throw new Error('No Chromium browser found. Set EDGE_PATH to a browser executable.');
}

function startServer() {
  const server = createServer(async (request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    } catch {
      response.writeHead(400).end('bad request');
      return;
    }
    if (pathname.endsWith('/')) pathname += 'index.html';
    const file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      response.writeHead(403).end('forbidden');
      return;
    }
    try {
      const data = await readFile(file);
      response.writeHead(200, {
        'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream',
        'cache-control': 'no-cache',
      });
      response.end(data);
    } catch {
      response.writeHead(404).end('not found');
    }
  });

  return new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolvePromise(server));
  });
}

async function findPage() {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    try {
      const response = await fetch('http://127.0.0.1:' + cdpPort + '/json/list');
      const targets = await response.json();
      const page = targets.find((target) => target.type === 'page' && target.webSocketDebuggerUrl);
      if (page) return page;
    } catch {
      /* browser not up yet */
    }
    await sleep(150);
  }
  throw new Error('DevTools endpoint never came up');
}

class Cdp {
  constructor(socket) {
    this.socket = socket;
    this.nextId = 0;
    this.pending = new Map();
    this.listeners = new Map();
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data);
      if (message.id && this.pending.has(message.id)) {
        const { resolve: resolvePromise, reject } = this.pending.get(message.id);
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolvePromise(message.result);
      } else if (message.method) {
        for (const handler of this.listeners.get(message.method) ?? []) handler(message.params);
      }
    });
  }

  send(method, params = {}) {
    const id = (this.nextId += 1);
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolvePromise, reject) =>
      this.pending.set(id, { resolve: resolvePromise, reject }),
    );
  }

  once(method) {
    return new Promise((resolvePromise) => {
      const handler = (params) => {
        this.listeners.set(
          method,
          (this.listeners.get(method) ?? []).filter((fn) => fn !== handler),
        );
        resolvePromise(params);
      };
      this.listeners.set(method, [...(this.listeners.get(method) ?? []), handler]);
    });
  }

  on(method, handler) {
    this.listeners.set(method, [...(this.listeners.get(method) ?? []), handler]);
  }

  async evaluate(expression) {
    const result = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) {
      throw new Error(
        result.exceptionDetails.exception?.description ?? result.exceptionDetails.text,
      );
    }
    return result.result.value;
  }
}

function check(condition, message) {
  assert.ok(condition, message);
}

function initialProbe() {
  var app = window.__mori;
  var preview = document.querySelector('#preview');
  return {
    ready: Boolean(app),
    state: app ? app.getState() : null,
    heading: preview.querySelector('h1') ? preview.querySelector('h1').textContent : '',
    codeBlocks: document.querySelectorAll('.code-block').length,
    tableWraps: document.querySelectorAll('.table-wrap').length,
    taskItems: document.querySelectorAll('.task-list-item').length,
    hljs: typeof window.hljs !== 'undefined',
    editorHighlightMatches:
      document.querySelector('#editor-highlight').textContent ===
      document.querySelector('#editor').value,
    editorHighlightSections: document.querySelectorAll('#editor-highlight .hljs-section').length,
    codeHighlightTokens: document.querySelectorAll('.code-block .hljs-keyword').length,
    formatButtons: document.querySelectorAll('#format-bar [data-format-action]').length,
    formatStatus: document.querySelector('#format-status').textContent,
    sourceBlocks: preview.querySelectorAll('[data-source-start]').length,
    syncPressed: document.querySelector('#sync-toggle').getAttribute('aria-pressed'),
    historyButtons: document.querySelectorAll('#format-bar [data-edit-command="undo"], #format-bar [data-edit-command="redo"]').length,
  };
}

function viewProbe() {
  var workspace = document.querySelector('#workspace');
  var editor = document.querySelector('.editor-pane');
  var preview = document.querySelector('.preview-pane');
  var divider = document.querySelector('.divider');
  var wsRect = workspace.getBoundingClientRect();
  return {
    view: workspace.dataset.view,
    workspaceWidth: Math.round(wsRect.width),
    editorDisplay: getComputedStyle(editor).display,
    previewDisplay: getComputedStyle(preview).display,
    dividerDisplay: getComputedStyle(divider).display,
    editorWidth: Math.round(editor.getBoundingClientRect().width),
    previewWidth: Math.round(preview.getBoundingClientRect().width),
  };
}

function panelProbe() {
  var panel = document.querySelector('#export-panel');
  return {
    open: !panel.hidden,
    expanded: document.querySelector('#export-trigger').getAttribute('aria-expanded'),
    tab: document.querySelector('[data-tab].is-active').dataset.tab,
    format: document.querySelector('[data-format].is-active').dataset.format,
  };
}

function openImageTab() {
  document.querySelector('#export-trigger').click();
  document.querySelector('[data-tab="image"]').click();
  return true;
}

async function inkStats(blob) {
  var bitmap = await createImageBitmap(blob);
  var scale = Math.min(1, 480 / bitmap.width);
  var canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  var context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  var pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  var min = 255;
  var max = 0;
  for (var index = 0; index < pixels.length; index += 4) {
    var value = (pixels[index] + pixels[index + 1] + pixels[index + 2]) / 3;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  if (typeof bitmap.close === 'function') bitmap.close();
  return { min: min, max: max, contrast: max - min };
}

async function imageProbe() {
  var formats = ['png', 'jpeg', 'svg'];
  var result = {};
  for (var index = 0; index < formats.length; index += 1) {
    var format = formats[index];
    var rendered = await window.__mori.exportImage(format);
    result[format] = {
      prefix: rendered.dataUrl.slice(0, 32),
      width: rendered.width,
      height: rendered.height,
      bytes: rendered.bytes,
      type: rendered.blob.type,
      ink: format === 'svg' ? null : await inkStats(rendered.blob),
    };
  }
  return result;
}

async function htmlProbe() {
  var html = await window.__mori.buildHtml();
  return {
    doctype: html.slice(0, 15),
    hasTheme: html.indexOf('data-theme="dark"') !== -1,
    hasStyle: html.indexOf('.markdown-body') !== -1,
    hasArticle: html.indexOf('<article class="markdown-body">') !== -1,
    hasTitle: html.indexOf('写作') !== -1,
    hasCodeHighlight: html.indexOf('hljs-keyword') !== -1,
    length: html.length,
  };
}

function editProbe() {
  var tick = String.fromCharCode(96);
  var nl = String.fromCharCode(10);
  window.__mori.setContent(
    '# 测试标题' + nl + nl + '这是**加粗**和 ' + tick + '代码' + tick + '。' + nl + nl + '- 一' + nl + '- 二',
  );
  return true;
}

function editedProbe() {
  var preview = document.querySelector('#preview');
  return {
    title: document.querySelector('#doc-title').textContent,
    heading: preview.querySelector('h1') ? preview.querySelector('h1').textContent : '',
    strong: preview.querySelector('strong') ? preview.querySelector('strong').textContent : '',
    code: preview.querySelector('p code') ? preview.querySelector('p code').textContent : '',
    editorHighlightMatches:
      document.querySelector('#editor-highlight').textContent ===
      document.querySelector('#editor').value,
    editorHighlightSections: document.querySelectorAll('#editor-highlight .hljs-section').length,
  };
}

function clickPreview() {
  document.querySelector('[data-view="preview"]').click();
  return true;
}

function clickEdit() {
  document.querySelector('[data-view="edit"]').click();
  return true;
}

function clickSplit() {
  document.querySelector('[data-view="split"]').click();
  return true;
}

function mobileSetup() {
  window.dispatchEvent(new Event('resize'));
  window.__mori.setView('preview');
  return true;
}

function mobileProbe() {
  return {
    width: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    view: document.querySelector('#workspace').dataset.view,
    topbar: document.querySelector('.topbar').getBoundingClientRect().width,
  };
}

let server;
let browser;
let failed = false;

try {
  await mkdir(shots, { recursive: true });
  await mkdir(profile, { recursive: true });
  server = await startServer();
  const edge = await findBrowser();
  console.log('browser:', edge);

  browser = spawn(
    edge,
    [
      '--headless=new',
      '--remote-debugging-port=' + cdpPort,
      '--user-data-dir=' + profile,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      '--window-size=1440,960',
      '--no-sandbox',
      '--disable-dev-shm-usage',
    ],
    { stdio: 'ignore' },
  );

  const target = await findPage();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolvePromise, reject) => {
    socket.addEventListener('open', resolvePromise, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  const cdp = new Cdp(socket);
  const errors = [];
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Log.enable');
  cdp.on('Runtime.exceptionThrown', (params) => {
    errors.push(
      params.exceptionDetails?.exception?.description ??
        params.exceptionDetails?.text ??
        'exception',
    );
  });
  cdp.on('Runtime.consoleAPICalled', (params) => {
    if (params.type === 'error') {
      errors.push(
        'console.error: ' +
          params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '),
      );
    }
  });
  cdp.on('Log.entryAdded', (params) => {
    if (params.entry?.level === 'error') errors.push('log: ' + params.entry.text);
  });

  const loaded = cdp.once('Page.loadEventFired');
  await cdp.send('Page.navigate', { url: 'http://127.0.0.1:' + port + '/' });
  await loaded;
  await sleep(900);
  await cdp.evaluate('document.fonts.ready.then(function () { return true; })');

  const initial = await cdp.evaluate('(' + initialProbe.toString() + ')()');
  check(initial.ready, 'window.__mori is missing');
  check(initial.heading.includes('写作'), 'default document heading did not render');
  check(initial.codeBlocks >= 1, 'code block was not enhanced');
  check(initial.tableWraps >= 1, 'table was not wrapped');
  check(initial.taskItems >= 2, 'task list items were not enhanced');
  check(initial.hljs, 'highlight.js was not loaded');
  check(initial.editorHighlightMatches, 'editor highlight overlay does not match the textarea');
  check(initial.editorHighlightSections >= 1, 'Markdown headings were not highlighted in the editor');
  check(initial.codeHighlightTokens >= 1, 'fenced code was not syntax-highlighted');
  check(initial.formatButtons >= 12, 'formatting toolbar is missing');
  check(initial.formatStatus.includes('行'), 'cursor status is missing');
  check(initial.sourceBlocks >= 1, 'preview blocks are missing source offsets');
  check(initial.syncPressed === 'true', 'sync scroll is not enabled by default');
  check(initial.historyButtons === 2, 'undo / redo buttons are missing');

  await cdp.evaluate("window.__mori.setTheme('light'); true");
  await sleep(260);
  check((await cdp.evaluate("document.documentElement.dataset.theme")) === 'light', 'light theme failed');
  const lightShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(shots, 'light.png'), Buffer.from(lightShot.data, 'base64'));

  await cdp.evaluate("document.querySelector('#theme-toggle').click(); true");
  await sleep(260);
  check((await cdp.evaluate("document.documentElement.dataset.theme")) === 'dark', 'dark theme failed');
  const darkShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(shots, 'dark.png'), Buffer.from(darkShot.data, 'base64'));

  await cdp.evaluate('(' + openImageTab.toString() + ')()');
  await sleep(220);
  const panel = await cdp.evaluate('(' + panelProbe.toString() + ')()');
  check(panel.open, 'export panel did not open');
  check(panel.expanded === 'true', 'export trigger aria-expanded was not updated');
  check(panel.tab === 'image', 'image export tab did not activate');
  check(panel.format === 'png', 'default image format was not png');
  const exportShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(shots, 'export.png'), Buffer.from(exportShot.data, 'base64'));

  const images = await cdp.evaluate('(' + imageProbe.toString() + ')()');
  console.log('images:', JSON.stringify(images));
  check(images.png.prefix.indexOf('data:image/png') === 0, 'PNG data URL missing');
  check(images.png.type === 'image/png', 'PNG blob type missing');
  check(images.png.width >= 1600, 'PNG was not exported at 2x width');
  check(images.png.height >= 640, 'PNG height looks collapsed');
  check(images.png.ink && images.png.ink.contrast > 40, 'PNG export looks blank');
  check(images.jpeg.prefix.indexOf('data:image/jpeg') === 0, 'JPEG data URL missing');
  check(images.jpeg.type === 'image/jpeg', 'JPEG blob type missing');
  check(images.jpeg.ink && images.jpeg.ink.contrast > 40, 'JPEG export looks blank');
  check(images.svg.prefix.indexOf('data:image/svg+xml') === 0, 'SVG data URL missing');
  check(images.svg.type === 'image/svg+xml', 'SVG blob type missing');
  check(images.svg.width === 860, 'SVG canvas width is wrong');
  check(images.svg.bytes > 1000, 'SVG output is unexpectedly small');

  const htmlResult = await cdp.evaluate('(' + htmlProbe.toString() + ')()');
  console.log('html:', JSON.stringify(htmlResult));
  check(htmlResult.doctype === '<!doctype html>', 'standalone HTML doctype missing');
  check(htmlResult.hasTheme, 'standalone HTML did not keep the dark theme');
  check(htmlResult.hasStyle, 'standalone HTML did not embed CSS');
  check(htmlResult.hasArticle, 'standalone HTML article missing');
  check(htmlResult.hasTitle, 'standalone HTML lost the document title');
  check(htmlResult.hasCodeHighlight, 'standalone HTML lost code highlighting');
  check(htmlResult.length > 10000, 'standalone HTML looks too small');

  await cdp.evaluate('(' + editProbe.toString() + ')()');
  await sleep(260);
  const edited = await cdp.evaluate('(' + editedProbe.toString() + ')()');
  console.log('edited:', JSON.stringify(edited));
  check(edited.title === '测试标题', 'document title did not follow the edit');
  check(edited.heading === '测试标题', 'edited heading did not render');
  check(edited.strong === '加粗', 'bold text did not render');
  check(edited.code === '代码', 'inline code did not render');
  check(edited.editorHighlightMatches, 'editor highlight did not follow the edit');
  check(edited.editorHighlightSections >= 1, 'edited heading was not highlighted');

  await cdp.evaluate('(' + clickPreview.toString() + ')()');
  await sleep(160);
  const previewLayout = await cdp.evaluate('(' + viewProbe.toString() + ')()');
  console.log('preview layout:', JSON.stringify(previewLayout));
  check(previewLayout.view === 'preview', 'preview view mode failed');
  check(previewLayout.editorDisplay === 'none', 'preview mode did not hide the editor');
  check(previewLayout.dividerDisplay === 'none', 'preview mode kept the split divider');
  check(
    previewLayout.previewWidth >= previewLayout.workspaceWidth - 4,
    'preview pane did not fill the workspace',
  );

  await cdp.evaluate('(' + clickEdit.toString() + ')()');
  await sleep(160);
  const editLayout = await cdp.evaluate('(' + viewProbe.toString() + ')()');
  console.log('edit layout:', JSON.stringify(editLayout));
  check(editLayout.view === 'edit', 'edit view mode failed');
  check(editLayout.previewDisplay === 'none', 'edit mode did not hide the preview');
  check(editLayout.dividerDisplay === 'none', 'edit mode kept the split divider');
  check(
    editLayout.editorWidth >= editLayout.workspaceWidth - 4,
    'editor pane did not fill the workspace',
  );

  await cdp.evaluate('(' + clickSplit.toString() + ')()');
  await sleep(160);
  const splitLayout = await cdp.evaluate('(' + viewProbe.toString() + ')()');
  console.log('split layout:', JSON.stringify(splitLayout));
  check(splitLayout.view === 'split', 'split view mode failed');
  check(splitLayout.editorWidth > 100 && splitLayout.previewWidth > 100, 'split panes collapsed');
  check(splitLayout.dividerDisplay !== 'none', 'split divider is missing');

  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true,
  });
  await cdp.evaluate('(' + mobileSetup.toString() + ')()');
  await sleep(320);
  const mobile = await cdp.evaluate('(' + mobileProbe.toString() + ')()');
  console.log('mobile:', JSON.stringify(mobile));
  check(mobile.view === 'preview', 'mobile preview view failed');
  check(mobile.scrollWidth <= mobile.width + 1, 'mobile layout overflows horizontally');
  const mobileShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(shots, 'mobile.png'), Buffer.from(mobileShot.data, 'base64'));
  await cdp.send('Emulation.clearDeviceMetricsOverride');

  if (errors.length) {
    console.error('browser errors:', errors);
    failed = true;
  } else {
    console.log('browser errors: none');
  }

  socket.close();
} catch (error) {
  failed = true;
  console.error('verify failed:', error.message);
} finally {
  if (browser) {
    if (process.platform === 'win32') {
      spawn('taskkill', ['/pid', String(browser.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      browser.kill('SIGKILL');
    }
  }
  if (server) server.close();
  await sleep(250);
}

if (failed) process.exit(1);
console.log('verification passed');
