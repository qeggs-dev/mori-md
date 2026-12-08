import test from 'node:test';
import assert from 'node:assert/strict';
import { highlightMarkdown } from '../src/core/markdown-highlight.js';

test('highlights Markdown with a provided highlighter', () => {
  const highlighter = {
    highlight(source, options) {
      assert.equal(source, '# Title');
      assert.equal(options.language, 'markdown');
      return { value: '<span class="hljs-section"># Title</span>' };
    },
  };
  assert.equal(
    highlightMarkdown(highlighter, '# Title'),
    '<span class="hljs-section"># Title</span>',
  );
});

test('falls back to escaped text when highlighting is unavailable', () => {
  assert.equal(highlightMarkdown(null, '<b>raw</b>'), '&lt;b&gt;raw&lt;/b&gt;');
  assert.equal(
    highlightMarkdown({ highlight() { throw new Error('bad grammar'); } }, '<tag>'),
    '&lt;tag&gt;',
  );
});
