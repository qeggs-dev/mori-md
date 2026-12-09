import { assignSourceOffsets } from './source-map.js';

export const MARKDOWN_OPTIONS = {
  gfm: true,
  breaks: true,
};

const SANITIZE_CONFIG = {
  USE_PROFILES: { html: true },
  FORBID_TAGS: ['style', 'iframe', 'object', 'embed', 'form', 'base', 'link', 'meta'],
  FORBID_ATTR: ['formaction', 'xlink:href', 'action', 'method'],
  ADD_ATTR: ['target', 'rel', 'loading', 'decoding', 'data-source-start', 'data-source-end'],
  ALLOW_DATA_ATTR: false,
  KEEP_CONTENT: true,
};

export function slugifyHeading(value) {
  const slug = String(value)
    .toLowerCase()
    .replace(/<[^>]*>/g, '')
    .replace(/[*~_^\u0060]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'section';
}

export function createSlugger() {
  const used = new Map();
  return function next(text) {
    const base = slugifyHeading(text);
    const count = used.get(base) || 0;
    used.set(base, count + 1);
    return count === 0 ? base : base + '-' + (count + 1);
  };
}

export function normalizeLanguage(value) {
  const language = String(value || '')
    .trim()
    .split(/\s+/)[0]
    .toLowerCase()
    .replace(/[^a-z0-9+#.-]/g, '')
    .slice(0, 24);
  return language;
}

function cleanStyles(root) {
  root.querySelectorAll('[style]').forEach(function (element) {
    const tag = element.tagName;
    const style = element.getAttribute('style') || '';
    const match = style.match(/^\s*text-align\s*:\s*(left|right|center)\s*;?\s*$/i);
    if (match && (tag === 'TH' || tag === 'TD')) {
      element.setAttribute('style', 'text-align:' + match[1].toLowerCase());
    } else {
      element.removeAttribute('style');
    }
  });
}

function enhanceLinks(root) {
  root.querySelectorAll('a[href]').forEach(function (link) {
    const href = link.getAttribute('href') || '';
    if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    } else {
      link.removeAttribute('target');
    }
  });
}

function enhanceImages(root) {
  root.querySelectorAll('img').forEach(function (image) {
    image.setAttribute('loading', 'lazy');
    image.setAttribute('decoding', 'async');
    image.setAttribute('referrerpolicy', 'no-referrer');
  });
}

function enhanceTables(root, document) {
  root.querySelectorAll('table').forEach(function (table) {
    if (table.parentElement && table.parentElement.classList.contains('table-wrap')) return;
    const wrap = document.createElement('div');
    wrap.className = 'table-wrap';
    table.replaceWith(wrap);
    wrap.append(table);
  });
}

function enhanceCodeBlocks(root, document, hljs) {
  root.querySelectorAll('pre > code').forEach(function (code) {
    const pre = code.parentElement;
    if (!pre || pre.parentElement.classList.contains('code-block')) return;

    const languageClass = Array.from(code.classList).find(function (name) {
      return name.indexOf('language-') === 0;
    });
    const language = normalizeLanguage(languageClass ? languageClass.slice(9) : '');

    const wrapper = document.createElement('div');
    wrapper.className = 'code-block';

    const bar = document.createElement('div');
    bar.className = 'code-bar';

    const label = document.createElement('span');
    label.className = 'code-lang';
    label.textContent = language ? language.toUpperCase() : 'CODE';

    const copy = document.createElement('button');
    copy.type = 'button';
    copy.className = 'code-copy';
    copy.textContent = '复制';
    copy.setAttribute('aria-label', '复制代码');
    copy.dataset.exportIgnore = 'true';

    bar.append(label, copy);
    pre.replaceWith(wrapper);
    wrapper.append(bar, pre);
    pre.setAttribute('tabindex', '0');

    if (
      hljs &&
      language &&
      typeof hljs.highlight === 'function' &&
      (!hljs.getLanguage || hljs.getLanguage(language))
    ) {
      try {
        const source = code.textContent || '';
        code.innerHTML = hljs.highlight(source, {
          language: language,
          ignoreIllegals: true,
        }).value;
        code.classList.add('hljs');
      } catch (error) {
        /* keep plain code when the grammar fails */
      }
    }
  });
}

function enhanceTaskLists(root) {
  root.querySelectorAll('li > input[type="checkbox"]').forEach(function (input) {
    const item = input.closest('li');
    if (!item) return;
    item.classList.add('task-list-item');
    const list = item.closest('ul');
    if (list) list.classList.add('contains-task-list');
  });
}

export function enhanceMarkdown(root, document, hljs) {
  cleanStyles(root);
  enhanceLinks(root);
  enhanceImages(root);
  enhanceTables(root, document);
  enhanceCodeBlocks(root, document, hljs);
  enhanceTaskLists(root);

  const nextSlug = createSlugger();
  root.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach(function (heading) {
    heading.id = nextSlug(heading.textContent || '');
  });
}

export function createMarkdownRenderer(options) {
  const marked = options.marked;
  const DOMPurify = options.DOMPurify;
  const hljs = options.hljs;
  const document = options.document;

  if (!marked || typeof marked.parse !== 'function') {
    throw new Error('Markdown 渲染器未加载');
  }
  if (!DOMPurify || typeof DOMPurify.sanitize !== 'function') {
    throw new Error('HTML 清理器未加载');
  }

  const blockTypes = ['heading', 'paragraph', 'list', 'blockquote', 'code', 'table', 'hr'];

  return function renderMarkdown(source) {
    const input = String(source == null ? '' : source);
    const tokens = assignSourceOffsets(marked.lexer(input, MARKDOWN_OPTIONS));
    const renderer = new marked.Renderer();

    for (const type of blockTypes) {
      const original = renderer[type].bind(renderer);
      renderer[type] = function renderBlock(token) {
        const html = original(token);
        if (
          token &&
          Number.isFinite(token.sourceStart) &&
          Number.isFinite(token.sourceEnd) &&
          typeof html === 'string'
        ) {
          return html.replace(
            /^<([a-zA-Z][\w-]*)/,
            '<$1 data-source-start="' +
              token.sourceStart +
              '" data-source-end="' +
              token.sourceEnd +
              '"',
          );
        }
        return html;
      };
    }

    const raw = marked.parser(tokens, {
      ...MARKDOWN_OPTIONS,
      renderer: renderer,
    });
    const clean = String(DOMPurify.sanitize(String(raw), SANITIZE_CONFIG));
    const container = document.createElement('div');
    container.innerHTML = clean;
    enhanceMarkdown(container, document, hljs);
    return container;
  };
}
