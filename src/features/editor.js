import { indentSelection, insertLink, wrapSelection } from '../core/editor-actions.js';

const TICK = String.fromCharCode(96);
const INDENT = '  ';

export function createEditor(options) {
  const textarea = options.textarea;
  const onChange = options.onChange || function () {};
  const onSave = options.onSave || function () {};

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
    onChange(textarea.value);
  });
  textarea.addEventListener('keydown', handleKeydown);

  return {
    setValue: function (value, notify) {
      textarea.value = String(value == null ? '' : value);
      if (notify !== false) {
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
      }
    },
    refresh: function () {},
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
