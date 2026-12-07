import { documentStats } from '../core/document.js';

const VISIBLE_SELECTOR = 'img, video, iframe, table, pre, hr, blockquote';

export function createPreview(options) {
  const element = options.element;
  const emptyElement = options.emptyElement;
  const readingElement = options.readingElement;
  const renderer = options.renderer;

  function render(markdown) {
    const container = renderer(markdown);
    element.replaceChildren.apply(element, Array.from(container.childNodes));

    const hasText = element.textContent.trim().length > 0;
    const hasVisual = Boolean(element.querySelector(VISIBLE_SELECTOR));
    const isEmpty = !hasText && !hasVisual;
    emptyElement.hidden = !isEmpty;

    const stats = documentStats(markdown);
    readingElement.textContent = isEmpty ? '空白页' : '约 ' + Math.max(1, stats.minutes) + ' 分钟';

    return { isEmpty, stats };
  }

  function getExportHtml() {
    const clone = element.cloneNode(true);
    clone.querySelectorAll('[data-export-ignore]').forEach(function (node) {
      node.remove();
    });
    return clone.innerHTML;
  }

  function getText() {
    return element.innerText;
  }

  return {
    render,
    getExportHtml,
    getText,
  };
}
