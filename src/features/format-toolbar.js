import { insertLink, wrapSelection } from '../core/editor-actions.js';
import {
  formatState,
  insertHorizontalRule,
  setHeading,
  toggleCodeBlock,
  toggleList,
  toggleQuote,
  wrapHtmlTag,
} from '../core/format-actions.js';

const TICK = String.fromCharCode(96);
const HTML_ACTIONS = new Set(['underline', 'highlight']);

const BLOCK_LABELS = {
  paragraph: '正文',
  h1: 'H1',
  h2: 'H2',
  h3: 'H3',
  h4: 'H4',
  h5: 'H5',
  h6: 'H6',
  quote: '引用',
  ul: '无序列表',
  ol: '有序列表',
  task: '任务清单',
  code: '代码块',
};

const INLINE_LABELS = {
  bold: '加粗',
  italic: '斜体',
  strike: '删除线',
  code: '行内代码',
  link: '链接',
  underline: '下划线',
  highlight: '高亮',
};

const BLOCK_ACTIONS = {
  quote: 'quote',
  unorderedList: 'ul',
  orderedList: 'ol',
  taskList: 'task',
  codeBlock: 'code',
};

const HEADING_ACTIONS = {
  heading1: 'h1',
  heading2: 'h2',
  heading3: 'h3',
};

const INLINE_ACTIONS = {
  bold: 'bold',
  italic: 'italic',
  strike: 'strike',
  inlineCode: 'code',
  link: 'link',
  underline: 'underline',
  highlight: 'highlight',
};

export function createFormatToolbar(options) {
  const toolbar = options.toolbar;
  const contextMenu = options.contextMenu;
  const statusElement = options.statusElement;
  const editor = options.editor;
  const textarea = options.textarea;
  const requestHtml = options.requestHtml || function () { return Promise.resolve(true); };
  const notify = options.notify || function () {};
  const toolbarButtons = Array.from(toolbar.querySelectorAll('[data-format-action]'));
  const menuButtons = Array.from(contextMenu.querySelectorAll('[data-format-action]'));
  const allButtons = toolbarButtons.concat(menuButtons);
  let busy = false;

  allButtons.forEach(function (button) {
    if (!button.getAttribute('aria-label')) {
      button.setAttribute('aria-label', button.title || button.textContent.trim());
    }
  });

  function closeMenu(returnFocus) {
    if (contextMenu.hidden) return;
    contextMenu.hidden = true;
    if (returnFocus) textarea.focus();
  }

  function openMenu(x, y) {
    updateState();
    contextMenu.hidden = false;
    contextMenu.style.left = '0px';
    contextMenu.style.top = '0px';

    const rect = contextMenu.getBoundingClientRect();
    const left = Math.max(8, Math.min(x, window.innerWidth - rect.width - 8));
    const top = Math.max(8, Math.min(y, window.innerHeight - rect.height - 8));
    contextMenu.style.left = left + 'px';
    contextMenu.style.top = top + 'px';

    const first = contextMenu.querySelector('button');
    if (first) first.focus({ preventScroll: true });
  }

  function updateState() {
    const selection = editor.getSelection();
    const state = formatState(textarea.value, selection.start, selection.end);
    const block = BLOCK_LABELS[state.block] || '正文';
    const inline = state.inline.map(function (name) { return INLINE_LABELS[name]; }).filter(Boolean);
    const location =
      state.selected > 0
        ? '选中 ' + state.selected + ' 字'
        : '第 ' + state.line + ' 行，第 ' + state.column + ' 列';
    statusElement.textContent = [location, block].concat(inline).join(' · ');

    allButtons.forEach(function (button) {
      const action = button.getAttribute('data-format-action');
      let active = false;
      if (HEADING_ACTIONS[action]) active = state.block === HEADING_ACTIONS[action];
      else if (BLOCK_ACTIONS[action]) active = state.block === BLOCK_ACTIONS[action];
      else if (INLINE_ACTIONS[action]) active = state.inline.includes(INLINE_ACTIONS[action]);
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  function applyAction(name) {
    const selection = editor.getSelection();
    const text = textarea.value;
    const start = selection.start;
    const end = selection.end;

    if (name === 'bold') return wrapSelection(text, start, end, '**', '**');
    if (name === 'italic') return wrapSelection(text, start, end, '*', '*');
    if (name === 'strike') return wrapSelection(text, start, end, '~~', '~~');
    if (name === 'inlineCode') return wrapSelection(text, start, end, TICK, TICK);
    if (name === 'link') return insertLink(text, start, end, 'https://');
    if (name === 'underline') return wrapHtmlTag(text, start, end, 'u');
    if (name === 'highlight') return wrapHtmlTag(text, start, end, 'mark');
    if (name === 'heading1') return setHeading(text, start, end, 1);
    if (name === 'heading2') return setHeading(text, start, end, 2);
    if (name === 'heading3') return setHeading(text, start, end, 3);
    if (name === 'quote') return toggleQuote(text, start, end);
    if (name === 'unorderedList') return toggleList(text, start, end, 'unordered');
    if (name === 'orderedList') return toggleList(text, start, end, 'ordered');
    if (name === 'taskList') return toggleList(text, start, end, 'task');
    if (name === 'codeBlock') return toggleCodeBlock(text, start, end);
    if (name === 'horizontalRule') return insertHorizontalRule(text, start, end);
    return null;
  }

  async function copySelection() {
    const selection = editor.getSelection();
    if (selection.start === selection.end) return false;
    const selected = textarea.value.slice(selection.start, selection.end);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(selected);
        return true;
      }
    } catch (error) {
      /* fall through to the legacy copy command */
    }
    textarea.focus();
    textarea.setSelectionRange(selection.start, selection.end);
    try {
      return document.execCommand('copy');
    } catch (error) {
      return false;
    }
  }

  async function runEditCommand(command) {
    const selection = editor.getSelection();
    const value = textarea.value;

    if (command === 'undo' || command === 'redo') {
      const before = textarea.value;
      textarea.focus();
      let handled = false;
      try {
        handled = document.execCommand(command);
      } catch (error) {
        handled = false;
      }
      if (!handled && textarea.value === before) {
        notify(command === 'undo' ? '没有可撤销的操作' : '没有可重做的操作', 'info');
      } else {
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
      }
      updateState();
      closeMenu(false);
      return;
    }

    if (command === 'selectAll') {
      textarea.focus();
      textarea.select();
      updateState();
      closeMenu(false);
      return;
    }

    if (command === 'copy') {
      const copied = await copySelection();
      if (!copied) notify('没有可复制的内容', 'info');
      closeMenu(false);
      textarea.focus();
      return;
    }

    if (command === 'cut') {
      if (selection.start === selection.end) {
        notify('请先选中要剪切的内容', 'info');
      } else {
        const copied = await copySelection();
        if (copied) {
          editor.applyResult({
            text: value.slice(0, selection.start) + value.slice(selection.end),
            selectionStart: selection.start,
            selectionEnd: selection.start,
          });
        } else {
          notify('剪切失败，请使用 Ctrl+X', 'error');
        }
      }
      closeMenu(false);
      return;
    }

    if (command === 'paste') {
      try {
        const text = await navigator.clipboard.readText();
        editor.applyResult({
          text: value.slice(0, selection.start) + text + value.slice(selection.end),
          selectionStart: selection.start + text.length,
          selectionEnd: selection.start + text.length,
        });
      } catch (error) {
        notify('无法读取剪贴板，请使用 Ctrl+V', 'error');
      }
      closeMenu(false);
    }
  }

  async function runAction(name, source) {
    if (busy) return;
    busy = true;
    if (source) source.blur();

    try {
      if (HTML_ACTIONS.has(name)) {
        closeMenu(false);
        const accepted = await requestHtml();
        if (!accepted) {
          textarea.focus();
          return;
        }
      }

      const result = applyAction(name);
      if (result) editor.applyResult(result);
      updateState();
    } catch (error) {
      console.error(error);
      notify('格式操作失败，请重试', 'error');
    } finally {
      busy = false;
      closeMenu(false);
      textarea.focus();
    }
  }

  toolbar.addEventListener('mousedown', function (event) {
    if (event.target.closest('[data-format-action], [data-edit-command]')) event.preventDefault();
  });

  toolbar.addEventListener('click', function (event) {
    const command = event.target.closest('[data-edit-command]');
    if (command) {
      runEditCommand(command.getAttribute('data-edit-command'));
      return;
    }
    const button = event.target.closest('[data-format-action]');
    if (!button) return;
    runAction(button.getAttribute('data-format-action'), button);
  });

  contextMenu.addEventListener('mousedown', function (event) {
    if (event.target.closest('[data-format-action], [data-edit-command]')) event.preventDefault();
  });

  contextMenu.addEventListener('click', function (event) {
    const command = event.target.closest('[data-edit-command]');
    if (command) {
      runEditCommand(command.getAttribute('data-edit-command'));
      return;
    }
    const button = event.target.closest('[data-format-action]');
    if (!button) return;
    runAction(button.getAttribute('data-format-action'), button);
  });

  textarea.addEventListener('contextmenu', function (event) {
    event.preventDefault();
    openMenu(event.clientX, event.clientY);
  });

  textarea.addEventListener('scroll', function () {
    closeMenu(false);
  }, { passive: true });

  textarea.addEventListener('input', updateState);
  textarea.addEventListener('click', updateState);
  textarea.addEventListener('keyup', updateState);
  textarea.addEventListener('select', updateState);
  textarea.addEventListener('focus', updateState);

  document.addEventListener('pointerdown', function (event) {
    if (contextMenu.hidden) return;
    if (contextMenu.contains(event.target)) return;
    closeMenu(false);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !contextMenu.hidden) {
      event.preventDefault();
      closeMenu(true);
    }
  });

  window.addEventListener('blur', function () {
    closeMenu(false);
  });

  updateState();

  return {
    updateState: updateState,
    closeMenu: closeMenu,
  };
}
