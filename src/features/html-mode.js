import {
  DEFAULT_HTML_CONTENT,
  HTML_MODE_BASE_CSS,
  buildHtmlDocument,
} from '../core/html-document.js';

function sanitizeContent(html) {
  const purifier = window.DOMPurify;
  if (!purifier || typeof purifier.sanitize !== 'function') {
    return String(html == null ? '' : html);
  }
  return purifier.sanitize(String(html == null ? '' : html), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'base', 'link', 'meta'],
    FORBID_ATTR: ['srcdoc'],
    ADD_ATTR: ['style', 'class', 'target', 'rel'],
    ALLOW_DATA_ATTR: false,
    KEEP_CONTENT: true,
  });
}

function safeLink(value) {
  const text = String(value == null ? '' : value).trim();
  if (!text) return '';
  if (/^(https?:|mailto:|#|\/|\.{1,2}\/)/i.test(text)) return text;
  return '';
}

function escapeAttribute(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function createHtmlMode(options) {
  const root = options.root;
  const host = options.host;
  const toolbar = options.toolbar;
  const statusElement = options.status;
  const previewFrame = options.previewFrame;
  const previewToggle = options.previewToggle;
  const imageInput = options.imageInput;
  const embedDialog = options.embedDialog;
  const embedCss = options.embedCss;
  const embedJs = options.embedJs;
  const notify = options.notify || function () {};
  const requestRun = options.requestRun || function () { return Promise.resolve(true); };
  const onChange = options.onChange || function () {};

  let content = sanitizeContent(
    options.initialContent == null ? DEFAULT_HTML_CONTENT : options.initialContent,
  );
  let css = String(options.initialCss || '');
  let js = String(options.initialJs || '');
  let previewing = false;
  let lastRange = null;

  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = [
    '<style>:host { display: block; min-height: 100%; }</style>',
    '<style>@layer mori-base { ' + HTML_MODE_BASE_CSS + ' }</style>',
    '<style data-user-css></style>',
    '<div class="sheet" contenteditable="true" spellcheck="false" role="textbox" aria-multiline="true" aria-label="HTML 文档内容"></div>',
  ].join('');
  const sheet = shadow.querySelector('.sheet');
  const userStyle = shadow.querySelector('[data-user-css]');
  sheet.innerHTML = content;
  userStyle.textContent = css;

  function getSelection() {
    try {
      if (typeof shadow.getSelection === 'function') return shadow.getSelection();
    } catch (error) {
      /* fall through */
    }
    return document.getSelection();
  }

  function rememberRange() {
    const selection = getSelection();
    if (!selection || selection.rangeCount === 0) return;
    const range = selection.getRangeAt(0);
    if (!sheet.contains(range.commonAncestorContainer)) return;
    lastRange = range.cloneRange();
  }

  function restoreRange() {
    if (!lastRange) return false;
    try {
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(lastRange);
      return true;
    } catch (error) {
      return false;
    }
  }

  function focusSheet() {
    if (previewing) return;
    sheet.focus();
    if (!lastRange) {
      const range = document.createRange();
      range.selectNodeContents(sheet);
      range.collapse(false);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      lastRange = range.cloneRange();
    }
  }

  function getTitle() {
    const first = sheet.querySelector('h1, h2, h3, p, li, blockquote');
    const text = first ? String(first.textContent || '').trim().replace(/\s+/g, ' ') : '';
    return text ? text.slice(0, 48) : '未命名文稿';
  }

  function updateStatus() {
    const text = String(sheet.textContent || '');
    const chars = Array.from(text.replace(/\s/g, '')).length;
    statusElement.textContent = 'HTML · ' + chars + ' 字';
  }

  function emit() {
    content = sanitizeContent(sheet.innerHTML);
    updateStatus();
    onChange({
      content: content,
      css: css,
      js: js,
      title: getTitle(),
    });
  }

  function commandState(command) {
    try {
      return document.queryCommandState(command);
    } catch (error) {
      return false;
    }
  }

  function commandValue(command) {
    try {
      return String(document.queryCommandValue(command) || '');
    } catch (error) {
      return '';
    }
  }

  function updateToolbarState() {
    if (previewing) return;
    Array.from(toolbar.querySelectorAll('[data-html-state]')).forEach(function (button) {
      const active = commandState(button.getAttribute('data-html-state'));
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const blockValue = commandValue('formatBlock').replace(/[<>]/g, '').toLowerCase();
    const block = document.getElementById('html-block');
    if (block) {
      block.value = Array.from(block.options).some(function (option) {
        return option.value === blockValue;
      })
        ? blockValue
        : 'p';
    }

    const size = commandValue('fontSize');
    const sizeSelect = document.getElementById('html-size');
    if (sizeSelect && size) sizeSelect.value = size;

    const font = commandValue('fontName').replace(/["']/g, '');
    const fontSelect = document.getElementById('html-font');
    if (fontSelect) {
      const match = Array.from(fontSelect.options).find(function (option) {
        return option.value.toLowerCase() === font.toLowerCase();
      });
      if (match) fontSelect.value = match.value;
    }
  }

  function applyCommand(command, value) {
    if (previewing) return false;
    focusSheet();
    restoreRange();
    let ok = false;
    try {
      if (command !== 'undo' && command !== 'redo') {
        document.execCommand('styleWithCSS', false, true);
      }
      ok = document.execCommand(command, false, value);
    } catch (error) {
      ok = false;
    }
    if (!ok) notify('这个格式在当前浏览器不可用', 'info');
    emit();
    updateToolbarState();
    return ok;
  }

  function insertHtml(html) {
    if (!html) return;
    focusSheet();
    restoreRange();
    try {
      document.execCommand('insertHTML', false, sanitizeContent(html));
    } catch (error) {
      notify('插入失败，请重试', 'error');
    }
    emit();
  }

  function insertText(text) {
    const value = String(text == null ? '' : text);
    if (!value) return;
    focusSheet();
    restoreRange();
    try {
      document.execCommand('insertText', false, value);
    } catch (error) {
      notify('插入失败，请重试', 'error');
    }
    emit();
  }

  function insertImage(file) {
    if (!file || !/^image\//.test(file.type)) return Promise.resolve(false);
    if (file.size > 8 * 1024 * 1024) {
      notify('图片过大，请选择 8 MB 以内的图片', 'error');
      return Promise.resolve(false);
    }
    return new Promise(function (resolve) {
      const reader = new FileReader();
      reader.onload = function () {
        insertHtml(
          '<img src="' + escapeAttribute(reader.result) + '" alt="' + escapeAttribute(file.name) + '" />',
        );
        resolve(true);
      };
      reader.onerror = function () {
        notify('图片读取失败', 'error');
        resolve(false);
      };
      reader.readAsDataURL(file);
    });
  }

  async function insertFiles(files) {
    for (const file of files) {
      if (/^image\//.test(file.type)) {
        await insertImage(file);
        continue;
      }
      if (file.size > 2 * 1024 * 1024) {
        notify('文件过大，请选择 2 MB 以内的文本或 HTML 文件', 'error');
        continue;
      }
      const text = await file.text();
      if (/\.html?$/i.test(file.name)) insertHtml(text);
      else insertText(text);
    }
  }

  function setDropRange(x, y) {
    let range = null;
    if (typeof document.caretRangeFromPoint === 'function') {
      try {
        range = document.caretRangeFromPoint(x, y);
      } catch (error) {
        range = null;
      }
    }
    if (range && (sheet.contains(range.startContainer) || range.startContainer === sheet)) {
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      lastRange = range.cloneRange();
      return;
    }
    focusSheet();
    restoreRange();
  }

  sheet.addEventListener('input', function () {
    rememberRange();
    updateStatus();
    emit();
    updateToolbarState();
  });
  sheet.addEventListener('mouseup', function () {
    rememberRange();
    updateToolbarState();
  });
  sheet.addEventListener('keyup', function () {
    rememberRange();
    updateToolbarState();
  });
  sheet.addEventListener('focus', function () {
    rememberRange();
    updateToolbarState();
  });
  document.addEventListener('selectionchange', function () {
    if (previewing) return;
    rememberRange();
    updateToolbarState();
  });

  sheet.addEventListener('paste', function (event) {
    const data = event.clipboardData;
    if (!data) return;
    const files = Array.from(data.files || []);
    if (files.length > 0) {
      event.preventDefault();
      insertFiles(files);
      return;
    }
    const html = data.getData('text/html');
    if (html) {
      event.preventDefault();
      insertHtml(html);
      return;
    }
    const text = data.getData('text/plain');
    if (text) {
      event.preventDefault();
      insertText(text);
    }
  });

  sheet.addEventListener('dragover', function (event) {
    event.preventDefault();
  });
  sheet.addEventListener('drop', function (event) {
    event.preventDefault();
    const data = event.dataTransfer;
    if (!data) return;
    setDropRange(event.clientX, event.clientY);
    const files = Array.from(data.files || []);
    if (files.length > 0) {
      insertFiles(files);
      return;
    }
    const html = data.getData('text/html');
    if (html) {
      insertHtml(html);
      return;
    }
    const text = data.getData('text/plain');
    if (text) insertText(text);
  });

  toolbar.addEventListener('mousedown', function (event) {
    if (event.target.closest('button')) event.preventDefault();
  });

  toolbar.addEventListener('click', function (event) {
    const button = event.target.closest('[data-html-command]');
    if (button) {
      applyCommand(button.getAttribute('data-html-command'));
      return;
    }
    const action = event.target.closest('[data-html-action]');
    if (!action) return;
    const name = action.getAttribute('data-html-action');
    rememberRange();
    if (name === 'paste') {
      pasteClipboard();
      return;
    }
    if (name === 'selectAll') {
      focusSheet();
      const range = document.createRange();
      range.selectNodeContents(sheet);
      const selection = getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      lastRange = range.cloneRange();
      updateToolbarState();
      return;
    }
    if (name === 'cut' || name === 'copy') {
      focusSheet();
      restoreRange();
      let ok = false;
      try {
        ok = document.execCommand(name);
      } catch (error) {
        ok = false;
      }
      if (!ok) notify('这个剪贴板操作在当前浏览器不可用', 'info');
      if (name === 'cut') emit();
      updateToolbarState();
      return;
    }
    if (name === 'link') {
      const rawUrl = window.prompt('链接地址', 'https://');
      if (rawUrl === null) return;
      const url = safeLink(rawUrl);
      if (!url) {
        notify('链接地址需要 http(s)、mailto、# 或相对路径', 'info');
        return;
      }
      focusSheet();
      restoreRange();
      const selected = getSelection();
      if (selected && selected.rangeCount && !selected.isCollapsed) {
        applyCommand('createLink', url);
      } else {
        insertHtml(
          '<a href="' + escapeAttribute(url) + '" target="_blank" rel="noopener">链接</a>',
        );
      }
      return;
    }
    if (name === 'image') {
      imageInput.click();
      return;
    }
    if (name === 'table') {
      insertHtml(
        '<table><thead><tr><th>列 1</th><th>列 2</th><th>列 3</th></tr></thead><tbody><tr><td>内容</td><td>内容</td><td>内容</td></tr><tr><td>内容</td><td>内容</td><td>内容</td></tr></tbody></table><p><br></p>',
      );
      return;
    }
    if (name === 'embed') {
      openEmbed();
    }
  });

  toolbar.addEventListener('change', function (event) {
    const block = event.target.closest('#html-block');
    if (block) {
      applyCommand('formatBlock', block.value);
      return;
    }
    const font = event.target.closest('#html-font');
    if (font) {
      applyCommand('fontName', font.value);
      return;
    }
    const size = event.target.closest('#html-size');
    if (size) {
      applyCommand('fontSize', size.value);
      return;
    }
    const color = event.target.closest('#html-color');
    if (color) {
      applyCommand('foreColor', color.value);
      return;
    }
    const highlight = event.target.closest('#html-highlight');
    if (highlight) {
      applyCommand('hiliteColor', highlight.value);
    }
  });

  imageInput.addEventListener('change', function () {
    const file = imageInput.files && imageInput.files[0];
    if (file) insertImage(file);
    imageInput.value = '';
  });

  async function pasteClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text) insertText(text);
    } catch (error) {
      notify('无法读取剪贴板，请使用 Ctrl+V', 'error');
    }
  }

  function openEmbed() {
    embedCss.value = css;
    embedJs.value = js;
    if (!embedDialog.open) embedDialog.showModal();
    embedCss.focus();
  }

  function saveEmbed() {
    css = embedCss.value;
    js = embedJs.value;
    userStyle.textContent = css;
    emit();
    embedDialog.close();
    notify('CSS / JS 已保存', 'info');
  }

  embedDialog.addEventListener('cancel', function () {
    embedDialog.close();
  });
  document.getElementById('html-embed-close').addEventListener('click', function () {
    embedDialog.close();
  });
  document.getElementById('html-embed-cancel').addEventListener('click', function () {
    embedDialog.close();
  });
  document.getElementById('html-embed-save').addEventListener('click', saveEmbed);

  function setPreview(active) {
    if (active) {
      const documentHtml = buildHtmlDocument({
        title: getTitle(),
        content: getContent(),
        css: css,
        js: js,
      });
      previewFrame.srcdoc = documentHtml;
      previewFrame.hidden = false;
      host.hidden = true;
      previewing = true;
      root.dataset.preview = 'true';
      previewToggle.textContent = '编辑';
      previewToggle.setAttribute('aria-pressed', 'true');
    } else {
      previewFrame.hidden = true;
      previewFrame.srcdoc = '';
      host.hidden = false;
      previewing = false;
      root.dataset.preview = 'false';
      previewToggle.textContent = '运行';
      previewToggle.setAttribute('aria-pressed', 'false');
      focusSheet();
    }
  }

  previewToggle.addEventListener('click', async function () {
    if (previewing) {
      setPreview(false);
      return;
    }
    if (js.trim()) {
      const accepted = await requestRun();
      if (!accepted) return;
    }
    setPreview(true);
  });

  function getContent() {
    return sanitizeContent(sheet.innerHTML);
  }

  function setContent(value) {
    content = sanitizeContent(value);
    sheet.innerHTML = content;
    updateStatus();
    updateToolbarState();
  }

  function setCss(value) {
    css = String(value == null ? '' : value);
    userStyle.textContent = css;
  }

  function setJs(value) {
    js = String(value == null ? '' : value);
  }

  function getCss() {
    return css;
  }

  function getJs() {
    return js;
  }

  function buildStandalone() {
    return buildHtmlDocument({
      title: getTitle(),
      content: getContent(),
      css: css,
      js: js,
    });
  }

  function suspend() {
    if (previewing) setPreview(false);
  }

  updateStatus();

  return {
    root: root,
    focus: focusSheet,
    getContent: getContent,
    setContent: setContent,
    getCss: getCss,
    setCss: setCss,
    getJs: getJs,
    setJs: setJs,
    getTitle: getTitle,
    buildStandalone: buildStandalone,
    suspend: suspend,
    setPreview: setPreview,
  };
}
