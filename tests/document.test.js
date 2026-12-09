import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExportFilename,
  buildStandaloneHtml,
  clampSplit,
  deriveDocumentTitle,
  documentStats,
  escapeHtml,
  normalizeState,
  readStoredState,
  slugifyFilename,
  writeStoredState,
} from '../src/core/document.js';

test('derives a readable title from the first meaningful Markdown line', () => {
  assert.equal(deriveDocumentTitle('# Hello **world**'), 'Hello world');
  assert.equal(deriveDocumentTitle('\n\nA plain first line'), 'A plain first line');
  assert.equal(deriveDocumentTitle('> A quoted thought'), 'A quoted thought');
  assert.equal(deriveDocumentTitle('- A list item'), 'A list item');
  assert.equal(deriveDocumentTitle('', '未命名文稿'), '未命名文稿');
});

test('skips fenced code when deriving the title', () => {
  const fence = String.fromCharCode(96).repeat(3);
  const markdown = [fence + 'js', 'const hidden = true;', fence, '# Real title'].join('\n');
  assert.equal(deriveDocumentTitle(markdown), 'Real title');
});

test('counts glyphs, lines and reading time', () => {
  assert.deepEqual(documentStats(''), { glyphs: 0, lines: 1, minutes: 0 });
  assert.deepEqual(documentStats('你好\nworld'), { glyphs: 7, lines: 2, minutes: 1 });
  assert.deepEqual(documentStats('a\r\nb\r\nc'), { glyphs: 3, lines: 3, minutes: 1 });
});

test('clamps split percentages', () => {
  assert.equal(clampSplit(50), 50);
  assert.equal(clampSplit(-10), 24);
  assert.equal(clampSplit(99), 76);
  assert.equal(clampSplit('bad'), 50);
});

test('normalizes stored state and ignores invalid values', () => {
  const defaults = {
    markdown: 'default',
    theme: 'system',
    view: 'split',
    split: 50,
    imageFormat: 'png',
  };
  const state = normalizeState(
    {
      markdown: '# Hi',
      theme: 'sepia',
      view: 'preview',
      split: 10,
      imageFormat: 'gif',
      syncScroll: false,
      mode: 'html',
      htmlContent: '<p>x</p>',
      htmlCss: '.x{}',
      htmlJs: 'void 0;',
    },
    defaults,
  );
  assert.equal(state.markdown, '# Hi');
  assert.equal(state.syncScroll, false);
  assert.equal(state.mode, 'html');
  assert.equal(state.htmlContent, '<p>x</p>');
  assert.equal(state.htmlCss, '.x{}');
  assert.equal(state.htmlJs, 'void 0;');
  assert.equal(state.theme, 'system');
  assert.equal(state.view, 'preview');
  assert.equal(state.split, 24);
  assert.equal(state.imageFormat, 'png');
});

test('reads and writes state through a storage adapter', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
  };
  const defaults = { markdown: '', theme: 'system', view: 'split', split: 50, imageFormat: 'png' };
  assert.equal(readStoredState(storage, 'mori', defaults), null);
  assert.equal(writeStoredState(storage, 'mori', Object.assign({}, defaults, { markdown: 'x' })), true);
  assert.equal(readStoredState(storage, 'mori', defaults).markdown, 'x');
  assert.equal(writeStoredState({ setItem: () => { throw new Error('blocked'); } }, 'mori', defaults), false);
});

test('creates safe filenames and extensions', () => {
  assert.equal(slugifyFilename('Hello / World: draft'), 'Hello World draft');
  assert.equal(slugifyFilename('CON'), 'CON-doc');
  assert.equal(slugifyFilename('  ..  '), 'mori-document');
  assert.equal(buildExportFilename('Hello / World', '.md'), 'Hello World.md');
});

test('escapes HTML and builds a standalone document', () => {
  assert.equal(escapeHtml('<a & "b">'), '&lt;a &amp; &quot;b&quot;&gt;');
  const html = buildStandaloneHtml({
    title: '<script>alert(1)</script>',
    html: '<p>hello</p>',
    css: '.markdown-body { color: red; }',
    theme: 'dark',
    lang: 'zh-CN',
  });
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /data-theme="dark"/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /<article class="markdown-body">/);
  assert.match(html, /<p>hello<\/p>/);
  assert.doesNotMatch(html, /<script>alert/);
});
