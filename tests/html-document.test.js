import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_HTML_CONTENT,
  HTML_MODE_BASE_CSS,
  buildHtmlDocument,
} from '../src/core/html-document.js';

test('default HTML content starts with a heading', () => {
  assert.match(DEFAULT_HTML_CONTENT, /^<h1>/);
});

test('builds a standalone HTML document with content, CSS and JS', () => {
  const html = buildHtmlDocument({
    title: 'A & B',
    content: '<h1>Hello</h1>',
    css: '.sheet h1 { color: red; }',
    js: 'document.title = "run";',
  });
  assert.match(html, /^<!doctype html>/);
  assert.match(html, /<title>A &amp; B<\/title>/);
  assert.match(html, /<h1>Hello<\/h1>/);
  assert.match(html, /<style>[\s\S]*\.sheet h1 \{ color: red; \}[\s\S]*<\/style>/);
  assert.match(html, /<script>document\.title = "run";<\/script>/);
});

test('omits the script tag when there is no JavaScript', () => {
  const html = buildHtmlDocument({ title: 'Empty', content: '<p>Body</p>' });
  assert.equal(html.includes('<script>'), false);
  assert.match(html, /<article class="sheet">/);
});

test('base styles target the sheet and keep the orange accent', () => {
  assert.match(HTML_MODE_BASE_CSS, /\.sheet/);
  assert.match(HTML_MODE_BASE_CSS, /html-accent/);
});
