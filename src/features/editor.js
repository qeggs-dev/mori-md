import { highlightMarkdown } from '../core/markdown-highlight.js';
import { indentSelection, insertLink, wrapSelection } from '../core/editor-actions.js';

const TICK = String.fromCharCode(96);
const INDENT = '  ';

export function createEditor(options) {
  const textarea = options.textarea;
  const highlightElement = options.highlightElement;
  const highlighter = options.highlighter;
  const onChange = options.onChange || function () {};
  const onCursorChange = options.onCursorChange || function () {};
  const onSave = options.onSave || function () {};

  function renderHighlight() {
    if (!highlightElement) return;
    highlightElement.innerHTML = highlightMarkdown(highlighter, textarea.value);
    highlightElement.scrollTop = textarea.scrollTop;
  }

  function applyEdit(result) {
    textarea.value = result.text;
    textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function handleKeydown(event) {
    if (event.isComposing || event.keyCode === 229) return;

    const modifier = event.ctrlKey || event.metaKey;
    const key = event.key;

    if (key === 'Tab') {
      event.preventDefault();
      applyEdit(
        indentSelection(
          textarea.value,
          textarea.selectionStart,
          textarea.selectionEnd,
          INDENT,
          event.shiftKey,
        ),
      );
      return;
    }

    if (!modifier) return;

    if (key === 's' || key === 'S') {
      event.preventDefault();
      onSave();
      return;
    }

    if (key === 'b' || key === 'B') {
      event.preventDefault();
      applyEdit(
        wrapSelection(
          textarea.value,
          textarea.selectionStart,
          textarea.selectionEnd,
          '**',
          '**',
        ),
      );
      return;
    }

    if (key === 'i' || key === 'I') {
      event.preventDefault();
      applyEdit(
        wrapSelection(textarea.value, textarea.selectionStart, textarea.selectionEnd, '*', '*'),
      );
      return;
    }

    if (key === 'k' || key === 'K') {
      event.preventDefault();
      applyEdit(
        insertLink(
          textarea.value,
          textarea.selectionStart,
          textarea.selectionEnd,
          'https://',
        ),
      );
      return;
    }

    if (key === TICK) {
      event.preventDefault();
      applyEdit(
        wrapSelection(
          textarea.value,
          textarea.selectionStart,
          textarea.selectionEnd,
          TICK,
          TICK,
        ),
      );
    }
  }

  textarea.addEventListener('input', function () {
    renderHighlight();
    onChange(textarea.value);
    onCursorChange();
  });
  textarea.addEventListener('scroll', function () {
    if (highlightElement) highlightElement.scrollTop = textarea.scrollTop;
  }, { passive: true });
  textarea.addEventListener('click', onCursorChange);
  textarea.addEventListener('keyup', onCursorChange);
  textarea.addEventListener('select', onCursorChange);
  textarea.addEventListener('keydown', handleKeydown);

  renderHighlight();

  return {
    setValue: function (value, notify) {
      textarea.value = String(value == null ? '' : value);
      renderHighlight();
      if (notify !== false) {
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
      }
    },
    applyResult: function (result) {
      if (!result) return;
      textarea.value = result.text;
      textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
      textarea.focus();
    },
    getSelection: function () {
      return { start: textarea.selectionStart, end: textarea.selectionEnd };
    },
    refresh: function () {
      renderHighlight();
    },
    focus: function () {
      textarea.focus();
      const end = textarea.value.length;
      textarea.setSelectionRange(end, end);
    },
    getValue: function () {
      return textarea.value;
    },
  };
}
