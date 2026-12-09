import test from 'node:test';
import assert from 'node:assert/strict';
import { MARKDOWN_OPTIONS } from '../src/core/markdown.js';

await import(new URL('../vendor/marked.umd.js', import.meta.url));
const marked = globalThis.marked;

test('soft line breaks render as br outside code blocks', () => {
  const html = marked.parse('first line\nsecond line', MARKDOWN_OPTIONS);
  assert.match(html, /first line<br>second line/);
});

test('line breaks inside fenced code stay in the pre block', () => {
  const fence = String.fromCharCode(96).repeat(3);
  const html = marked.parse(fence + 'js\nconst a = 1;\nconst b = 2;\n' + fence, MARKDOWN_OPTIONS);
  assert.match(html, /<pre><code class="language-js">const a = 1;\nconst b = 2;\n<\/code><\/pre>/);
  assert.equal(html.includes('<br>'), false);
});
