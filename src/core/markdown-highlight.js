import { escapeHtml } from './document.js';

export function highlightMarkdown(highlighter, text) {
  const source = String(text == null ? '' : text);
  if (!highlighter || typeof highlighter.highlight !== 'function') {
    return escapeHtml(source);
  }

  try {
    const result = highlighter.highlight(source, {
      language: 'markdown',
      ignoreIllegals: true,
    });
    return String(result && result.value != null ? result.value : escapeHtml(source));
  } catch (error) {
    return escapeHtml(source);
  }
}
