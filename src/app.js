import { DEFAULT_MARKDOWN } from './default-document.js';
import {
  STORAGE_KEY,
  VIEW_MODES,
  clampSplit,
  deriveDocumentTitle,
  documentStats,
  formatNumber,
  normalizeState,
  readStoredState,
  writeStoredState,
} from './core/document.js';
import { resolveTheme, toggledTheme } from './core/theme.js';
import { applyThemeConfig, loadThemeConfig } from './core/theme-config.js';
import { createMarkdownRenderer } from './core/markdown.js';
import { createEditor } from './features/editor.js';
import { createPreview } from './features/preview.js';
import { copyText, createExporter } from './features/export.js';
import { createExportPanel } from './features/export-panel.js';
import { createFormatToolbar } from './features/format-toolbar.js';
import { createHtmlMode } from './features/html-mode.js';
import { createToast } from './ui/toast.js';
import { createHtmlWarning } from './ui/html-warning.js';
import { DEFAULT_HTML_CONTENT } from './core/html-document.js';
import { formatBytes } from './core/image.js';

const DEFAULTS = {
  markdown: DEFAULT_MARKDOWN,
  theme: 'system',
  view: 'split',
  split: 50,
  imageFormat: 'png',
  syncScroll: true,
  mode: 'markdown',
  htmlContent: DEFAULT_HTML_CONTENT,
  htmlCss: '',
  htmlJs: '',
};

const FORMAT_NOTES = {
  png: ['PNG', '860 px 宽 · 2× 清晰度 · 跟随当前主题'],
  jpeg: ['JPEG', '860 px 宽 · 2× 清晰度 · 跟随当前主题'],
  svg: ['SVG', '860 px 画布 · 可缩放 · 跟随当前主题'],
};

const refs = {
  brandToggle: document.getElementById('brand-toggle'),
  modeTag: document.getElementById('mode-tag'),
  workspace: document.getElementById('workspace'),
  editor: document.getElementById('editor'),
  editorHighlight: document.getElementById('editor-highlight'),
  docTitle: document.getElementById('doc-title'),
  docStats: document.getElementById('doc-stats'),
  saveState: document.getElementById('save-state'),
  saveLabel: document.getElementById('save-label'),
  preview: document.getElementById('preview'),
  previewScroll: document.getElementById('preview-scroll'),
  previewEmpty: document.getElementById('preview-empty'),
  syncToggle: document.getElementById('sync-toggle'),
  readingTime: document.getElementById('reading-time'),
  viewSwitch: document.getElementById('view-switch'),
  themeToggle: document.getElementById('theme-toggle'),
  themeColor: document.getElementById('theme-color'),
  divider: document.getElementById('divider'),
  exportTrigger: document.getElementById('export-trigger'),
  exportPanel: document.getElementById('export-panel'),
  exportClose: document.getElementById('export-close'),
  imageNote: document.getElementById('image-note'),
  imageFormatLabel: document.getElementById('image-format-label'),
  formatBar: document.getElementById('format-bar'),
  formatStatus: document.getElementById('format-status'),
  contextMenu: document.getElementById('context-menu'),
  htmlWarning: document.getElementById('html-warning'),
  htmlWarningNever: document.getElementById('html-warning-never'),
  htmlWarningContinue: document.getElementById('html-warning-continue'),
  htmlWarningCancel: document.getElementById('html-warning-cancel'),
  htmlWarningClose: document.getElementById('html-warning-close'),
  htmlWorkspace: document.getElementById('html-workspace'),
  htmlToolbar: document.getElementById('html-toolbar'),
  htmlPaper: document.getElementById('html-paper'),
  htmlPreview: document.getElementById('html-preview'),
  htmlStatus: document.getElementById('html-status'),
  htmlPreviewToggle: document.getElementById('html-preview-toggle'),
  htmlImageInput: document.getElementById('html-image-input'),
  htmlEmbed: document.getElementById('html-embed'),
  htmlEmbedCss: document.getElementById('html-embed-css'),
  htmlEmbedJs: document.getElementById('html-embed-js'),
  htmlEmbedClose: document.getElementById('html-embed-close'),
  htmlEmbedCancel: document.getElementById('html-embed-cancel'),
  htmlEmbedSave: document.getElementById('html-embed-save'),
  htmlRunWarning: document.getElementById('html-run-warning'),
  htmlRunNever: document.getElementById('html-run-never'),
  htmlRunContinue: document.getElementById('html-run-continue'),
  htmlRunCancel: document.getElementById('html-run-cancel'),
  htmlRunClose: document.getElementById('html-run-close'),
  toast: document.getElementById('toast'),
};

const notify = createToast(refs.toast);
const viewButtons = Array.from(refs.viewSwitch.querySelectorAll('[data-view]'));
const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const mobileQuery = window.matchMedia('(max-width: 860px)');

let storage = null;
try {
  storage = window.localStorage;
} catch (error) {
  storage = null;
}

const stored = readStoredState(storage, STORAGE_KEY, DEFAULTS);
let state = normalizeState(stored || null, DEFAULTS);
let resolvedTheme = resolveTheme(state.theme, systemTheme.matches);
let runtimeTheme = null;

try {
  runtimeTheme = await loadThemeConfig(new URL('../styles/theme.json', import.meta.url));
} catch (error) {
  if (window.console && typeof window.console.warn === 'function') {
    window.console.warn('theme.json unavailable; using generated token CSS', error);
  }
}

const htmlWarning = createHtmlWarning({
  dialog: refs.htmlWarning,
  storage: storage,
  never: refs.htmlWarningNever,
  continueButton: refs.htmlWarningContinue,
  cancelButton: refs.htmlWarningCancel,
  closeButton: refs.htmlWarningClose,
});

const runWarning = createHtmlWarning({
  dialog: refs.htmlRunWarning,
  storage: storage,
  never: refs.htmlRunNever,
  continueButton: refs.htmlRunContinue,
  cancelButton: refs.htmlRunCancel,
  closeButton: refs.htmlRunClose,
  key: 'mori.html-run-warning.v1',
});

const htmlMode = createHtmlMode({
  root: refs.htmlWorkspace,
  host: refs.htmlPaper,
  toolbar: refs.htmlToolbar,
  status: refs.htmlStatus,
  previewFrame: refs.htmlPreview,
  previewToggle: refs.htmlPreviewToggle,
  imageInput: refs.htmlImageInput,
  embedDialog: refs.htmlEmbed,
  embedCss: refs.htmlEmbedCss,
  embedJs: refs.htmlEmbedJs,
  notify: notify,
  requestRun: function () {
    return runWarning.ask();
  },
  initialContent: state.htmlContent,
  initialCss: state.htmlCss,
  initialJs: state.htmlJs,
  onChange: function (value) {
    state.htmlContent = value.content;
    state.htmlCss = value.css;
    state.htmlJs = value.js;
    updateHtmlMeta(value.title);
    scheduleSave();
  },
});

const renderer = createMarkdownRenderer({
  marked: window.marked,
  DOMPurify: window.DOMPurify,
  hljs: window.hljs,
  document: document,
});

const preview = createPreview({
  element: refs.preview,
  scrollElement: refs.previewScroll,
  emptyElement: refs.previewEmpty,
  readingElement: refs.readingTime,
  renderer: renderer,
});

const exporter = createExporter({
  document: document,
  window: window,
  preview: preview,
  getTitle: function () {
    return state.mode === 'html' ? htmlMode.getTitle() : deriveDocumentTitle(refs.editor.value);
  },
  getStandaloneHtml: function () {
    return state.mode === 'html' ? htmlMode.buildStandalone() : null;
  },
  getMarkdown: function () {
    return refs.editor.value;
  },
  getTheme: function () {
    return resolvedTheme;
  },
  getThemeConfig: function () {
    return runtimeTheme;
  },
});

const exportPanel = createExportPanel({
  root: refs.exportPanel,
  trigger: refs.exportTrigger,
  closeButton: refs.exportClose,
  initialFormat: state.imageFormat,
  onFormatChange: function (format) {
    state.imageFormat = format;
    updateImageNote(format);
    scheduleSave();
  },
  onAction: runExportAction,
});

const editor = createEditor({
  textarea: refs.editor,
  highlightElement: refs.editorHighlight,
  highlighter: window.hljs,
  onCursorChange: function () {
    syncPreviewToCursor();
  },
  onChange: function (value) {
    state.markdown = value;
    updateDocumentMeta(value);
    schedulePreview(value);
    scheduleSave();
  },
  onSave: function () {
    const ok = flushSave();
    notify(ok ? '已保存到本地' : '浏览器存储不可用', ok ? 'info' : 'error');
  },
});

const formatToolbar = createFormatToolbar({
  toolbar: refs.formatBar,
  contextMenu: refs.contextMenu,
  statusElement: refs.formatStatus,
  editor: editor,
  textarea: refs.editor,
  requestHtml: function () {
    return htmlWarning.ask();
  },
  notify: notify,
});

let saveTimer = 0;
let previewTimer = 0;
let themeColor = '';

function setSaveState(kind) {
  if (!refs.saveState || !refs.saveLabel) return;
  refs.saveState.dataset.state = kind;
  refs.saveLabel.textContent =
    kind === 'saving' ? '保存中…' : kind === 'error' ? '未能保存' : '已自动保存';
}

function flushSave() {
  window.clearTimeout(saveTimer);
  if (state.mode === 'html') {
    state.htmlContent = htmlMode.getContent();
    state.htmlCss = htmlMode.getCss();
    state.htmlJs = htmlMode.getJs();
  } else {
    state.markdown = refs.editor.value;
  }
  const ok = writeStoredState(storage, STORAGE_KEY, state);
  setSaveState(ok ? 'saved' : 'error');
  return ok;
}

function scheduleSave() {
  setSaveState('saving');
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(flushSave, 420);
}

function updateDocumentMeta(markdown) {
  const title = deriveDocumentTitle(markdown);
  const stats = documentStats(markdown);
  refs.docTitle.textContent = title;
  refs.docTitle.title = title;
  refs.docStats.textContent =
    formatNumber(stats.glyphs) + ' 字 · ' + formatNumber(stats.lines) + ' 行';
  if (state.mode !== 'html') document.title = title + ' · Mori';
}

function updateHtmlMeta(title) {
  const name = title || (htmlMode ? htmlMode.getTitle() : '未命名文稿');
  if (state.mode === 'html') document.title = name + ' · Mori · HTML';
}

function applyMode(mode, persist) {
  const next = mode === 'html' ? 'html' : 'markdown';
  const isHtml = next === 'html';
  state.mode = next;
  document.documentElement.dataset.mode = next;
  refs.workspace.hidden = isHtml;
  refs.htmlWorkspace.hidden = !isHtml;
  refs.brandToggle.setAttribute('aria-pressed', isHtml ? 'true' : 'false');
  refs.brandToggle.title = isHtml
    ? '切换到 Markdown 模式'
    : '切换到 HTML 白纸模式';
  refs.modeTag.textContent = isHtml ? 'HTML / Canvas' : 'Markdown / Local';
  exportPanel.setMode(next);

  if (isHtml) {
    updateHtmlMeta();
    htmlMode.focus();
  } else {
    htmlMode.suspend();
    updateDocumentMeta(state.markdown);
  }

  if (persist !== false) scheduleSave();
}

function syncPreviewToCursor() {
  if (!state.syncScroll) return;
  if (refs.workspace.dataset.view === 'edit') return;
  preview.scrollToSource(refs.editor.selectionStart);
}

function applySyncState() {
  const enabled = state.syncScroll !== false;
  refs.syncToggle.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  refs.syncToggle.title = enabled
    ? '同步预览到光标位置（点击关闭）'
    : '同步已关闭（点击开启）';
}

function schedulePreview(markdown) {
  window.clearTimeout(previewTimer);
  previewTimer = window.setTimeout(function () {
    preview.render(markdown);
    syncPreviewToCursor();
  }, 42);
}

function applyTheme(preference, persist) {
  if (persist !== false) state.theme = preference;
  resolvedTheme = resolveTheme(preference, systemTheme.matches);
  document.documentElement.dataset.theme = resolvedTheme;
  document.documentElement.style.colorScheme = resolvedTheme;
  if (runtimeTheme) applyThemeConfig(document.documentElement, runtimeTheme, resolvedTheme);
  themeColor = resolvedTheme === 'dark' ? '#050a13' : '#eef3fb';
  if (refs.themeColor) refs.themeColor.setAttribute('content', themeColor);
  const nextLabel = resolvedTheme === 'dark' ? '浅色' : '深色';
  refs.themeToggle.setAttribute('aria-label', '切换到' + nextLabel + '主题');
  refs.themeToggle.title = '当前：' + (resolvedTheme === 'dark' ? '深色' : '浅色') + ' · 点击切换';
  if (persist !== false) scheduleSave();
}

function applySplit(value) {
  state.split = clampSplit(value);
  refs.workspace.style.setProperty('--split', state.split + '%');
}

function effectiveView() {
  return mobileQuery.matches && state.view === 'split' ? 'edit' : state.view;
}

function applyView() {
  const view = effectiveView();
  refs.workspace.dataset.view = view;
  viewButtons.forEach(function (button) {
    const active = button.dataset.view === view;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
  if (view !== 'edit' && state.syncScroll) {
    window.requestAnimationFrame(syncPreviewToCursor);
  }
}

function setView(view, persist) {
  if (!VIEW_MODES.includes(view)) return;
  state.view = view;
  applyView();
  if (persist !== false) scheduleSave();
}

function updateImageNote(format) {
  const note = FORMAT_NOTES[format] || FORMAT_NOTES.png;
  refs.imageFormatLabel.textContent = note[0];
  refs.imageNote.innerHTML = '<strong>' + note[0] + '</strong> · ' + note[1];
}

function formatSavedMessage(result) {
  if (!result) return '已保存';
  if (typeof result.bytes === 'number' && typeof result.filename === 'string') {
    return result.filename + ' · ' + formatBytes(result.bytes);
  }
  if (typeof result.width === 'number' && typeof result.height === 'number') {
    return result.width + ' × ' + result.height + ' px · ' + formatBytes(result.bytes);
  }
  return '已保存';
}

const exportActions = {
  'html-download': function () {
    return exporter.downloadHtml().then(function (result) {
      return 'HTML 已保存 · ' + formatSavedMessage(result);
    });
  },
  'html-copy': function () {
    return exporter.copyHtml().then(function (result) {
      return result.message;
    });
  },
  'md-download': function () {
    return exporter.downloadMarkdown().then(function (result) {
      return 'Markdown 已保存 · ' + formatSavedMessage(result);
    });
  },
  'md-copy': function () {
    return exporter.copyMarkdown().then(function (result) {
      return result.message;
    });
  },
  'image-download': function () {
    const format = exportPanel.getFormat();
    return exporter.downloadImage(format).then(function (result) {
      return result.format.toUpperCase() + ' 已保存 · ' + formatSavedMessage(result);
    });
  },
  'image-copy': function () {
    const format = exportPanel.getFormat();
    return exporter.copyImage(format).then(function (result) {
      return result.message;
    });
  },
};

async function runExportAction(action, button) {
  const task = exportActions[action];
  if (!task || button.dataset.busy === 'true') return;

  const previousText = button.textContent;
  button.dataset.busy = 'true';
  button.disabled = true;
  button.textContent = action.indexOf('image-') === 0 ? '生成中…' : '处理中…';

  try {
    const message = await task();
    notify(message, 'info');
  } catch (error) {
    if (window.console && typeof window.console.error === 'function') console.error(error);
    notify(error && error.message ? error.message : '导出失败，请重试', 'error');
  } finally {
    button.disabled = false;
    delete button.dataset.busy;
    button.textContent = previousText;
  }
}

refs.brandToggle.addEventListener('click', function () {
  applyMode(state.mode === 'html' ? 'markdown' : 'html');
});

refs.themeToggle.addEventListener('click', function () {
  applyTheme(toggledTheme(resolvedTheme), true);
});

refs.viewSwitch.addEventListener('click', function (event) {
  const button = event.target.closest('button[data-view]');
  if (!button) return;
  setView(button.dataset.view);
});

refs.syncToggle.addEventListener('click', function () {
  state.syncScroll = !state.syncScroll;
  applySyncState();
  scheduleSave();
  if (state.syncScroll) syncPreviewToCursor();
});

refs.exportTrigger.setAttribute('aria-expanded', 'false');

refs.divider.addEventListener('pointerdown', function (event) {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  const rect = refs.workspace.getBoundingClientRect();
  const drag = { rect: rect, pointerId: event.pointerId };

  function move(moveEvent) {
    if (moveEvent.pointerId !== drag.pointerId) return;
    applySplit(((moveEvent.clientX - drag.rect.left) / drag.rect.width) * 100);
  }

  function finish(finishEvent) {
    if (finishEvent && finishEvent.pointerId !== drag.pointerId) return;
    refs.divider.removeEventListener('pointermove', move);
    refs.divider.removeEventListener('pointerup', finish);
    refs.divider.removeEventListener('pointercancel', finish);
    document.body.classList.remove('is-resizing');
    scheduleSave();
  }

  try {
    refs.divider.setPointerCapture(event.pointerId);
  } catch (error) {
    /* pointer capture is best-effort */
  }
  document.body.classList.add('is-resizing');
  refs.divider.addEventListener('pointermove', move);
  refs.divider.addEventListener('pointerup', finish);
  refs.divider.addEventListener('pointercancel', finish);
});

refs.divider.addEventListener('dblclick', function () {
  applySplit(50);
  scheduleSave();
});

refs.divider.addEventListener('keydown', function (event) {
  let next = null;
  if (event.key === 'ArrowLeft') next = state.split - 2;
  if (event.key === 'ArrowRight') next = state.split + 2;
  if (event.key === 'Home') next = 30;
  if (event.key === 'End') next = 70;
  if (next === null) return;
  event.preventDefault();
  applySplit(next);
  scheduleSave();
});

refs.preview.addEventListener('click', function (event) {
  const button = event.target.closest('.code-copy');
  if (!button) return;
  const block = button.closest('.code-block');
  const code = block ? block.querySelector('code') : null;
  if (!code) return;
  copyText(code.innerText)
    .then(function () {
      notify('代码已复制', 'info');
    })
    .catch(function () {
      notify('复制失败，请手动选择代码', 'error');
    });
});

function handleSystemThemeChange() {
  if (state.theme === 'system') applyTheme('system', false);
}

if (typeof systemTheme.addEventListener === 'function') {
  systemTheme.addEventListener('change', handleSystemThemeChange);
} else if (typeof systemTheme.addListener === 'function') {
  systemTheme.addListener(handleSystemThemeChange);
}

function handleViewportChange() {
  applyView();
}

if (typeof mobileQuery.addEventListener === 'function') {
  mobileQuery.addEventListener('change', handleViewportChange);
} else if (typeof mobileQuery.addListener === 'function') {
  mobileQuery.addListener(handleViewportChange);
}

window.addEventListener('resize', handleViewportChange);

document.addEventListener('keydown', function (event) {
  if (event.defaultPrevented) return;
  if (!(event.ctrlKey || event.metaKey) || (event.key !== 's' && event.key !== 'S')) return;
  event.preventDefault();
  const ok = flushSave();
  notify(ok ? '已保存到本地' : '浏览器存储不可用', ok ? 'info' : 'error');
});

window.addEventListener('beforeunload', flushSave);
window.addEventListener('pagehide', flushSave);
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') flushSave();
});

applyTheme(state.theme, false);
applySplit(state.split);
applyView();
applySyncState();
applyMode(state.mode, false);
updateImageNote(state.imageFormat);
exportPanel.setFormat(state.imageFormat, false);
editor.setValue(state.markdown, false);
refs.editor.setSelectionRange(0, 0);
updateDocumentMeta(state.markdown);
formatToolbar.updateState();
preview.render(state.markdown);
syncPreviewToCursor();
setSaveState(storage ? 'saved' : 'error');

window.__mori = {
  getState: function () {
    return {
      markdown: state.markdown,
      theme: state.theme,
      resolvedTheme: resolvedTheme,
      view: state.view,
      effectiveView: refs.workspace.dataset.view,
      split: state.split,
      imageFormat: exportPanel.getFormat(),
      syncScroll: state.syncScroll,
      mode: state.mode,
      htmlContent: state.htmlContent,
      htmlCss: state.htmlCss,
      htmlJs: state.htmlJs,
      storage: Boolean(storage),
    };
  },
  setContent: function (value) {
    editor.setValue(value);
  },
  setTheme: function (preference) {
    applyTheme(preference, true);
  },
  setView: function (view) {
    setView(view);
  },
  buildHtml: function () {
    return exporter.buildHtml();
  },
  buildMarkdown: function () {
    return editor.getValue();
  },
  exportImage: function (format) {
    return exporter.renderImage(format);
  },
  openExport: function (tab) {
    exportPanel.open(tab);
  },
  closeExport: function () {
    exportPanel.close(false);
  },
  getPreviewText: function () {
    return preview.getText();
  },
  getStats: function () {
    return documentStats(editor.getValue());
  },
  syncPreview: syncPreviewToCursor,
  setMode: applyMode,
  getHtmlMode: function () {
    return htmlMode;
  },
  getDemo: function () {
    return DEFAULT_MARKDOWN;
  },
  flushSave: flushSave,
};
