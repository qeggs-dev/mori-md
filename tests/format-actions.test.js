import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatState,
  insertHorizontalRule,
  setHeading,
  toggleCodeBlock,
  toggleList,
  toggleQuote,
  wrapHtmlTag,
} from '../src/core/format-actions.js';

const tick = String.fromCharCode(96);
const fence = tick.repeat(3);

test('sets and unsets headings for the current line', () => {
  const heading = setHeading('Title\nBody', 0, 5, 2);
  assert.equal(heading.text, '## Title\nBody');
  const cleared = setHeading(heading.text, 0, heading.text.length, 2);
  assert.equal(cleared.text, 'Title\nBody');
});

test('toggles quote and list prefixes for selected lines', () => {
  assert.equal(toggleQuote('a\nb', 0, 3).text, '> a\n> b');
  assert.equal(toggleQuote('> a\n> b', 0, 7).text, 'a\nb');
  assert.equal(toggleList('a\nb', 0, 3, 'unordered').text, '- a\n- b');
  assert.equal(toggleList('- a\n- b', 0, 7, 'unordered').text, 'a\nb');
  assert.equal(toggleList('a\nb', 0, 3, 'task').text, '- [ ] a\n- [ ] b');
  assert.equal(toggleList('1. a\n2. b', 0, 8, 'ordered').text, 'a\nb');
});

test('wraps and unwraps fenced code blocks', () => {
  const wrapped = toggleCodeBlock('const x = 1;', 0, 12);
  assert.equal(wrapped.text, fence + '\nconst x = 1;\n' + fence);
  assert.equal(wrapped.selectionStart, fence.length + 1);
  assert.equal(toggleCodeBlock(wrapped.text, 0, wrapped.text.length).text, 'const x = 1;');
});

test('wraps only supported inline HTML tags', () => {
  assert.equal(wrapHtmlTag('hello', 0, 5, 'u').text, '<u>hello</u>');
  assert.equal(wrapHtmlTag('hello', 0, 5, 'script'), null);
});

test('inserts a horizontal rule with surrounding spacing', () => {
  const result = insertHorizontalRule('abc', 3, 3);
  assert.equal(result.text, 'abc\n\n---\n\n');
});

test('reports block, inline format, line and column at the caret', () => {
  const inlineCode = tick + 'code' + tick;
  const text = '## Title\n\n**bold** and ' + inlineCode;
  const headingState = formatState(text, 3, 3);
  assert.equal(headingState.block, 'h2');
  assert.equal(headingState.line, 1);
  assert.equal(headingState.column, 4);

  const state = formatState(text, 15, 15);
  assert.equal(state.block, 'paragraph');
  assert.equal(state.line, 3);
  assert.equal(state.column, 6);
  assert.deepEqual(state.inline, ['bold']);

  const codeState = formatState('**bold** and ' + inlineCode, 17, 17);
  assert.equal(codeState.block, 'paragraph');
  assert.equal(codeState.inline.includes('code'), true);
});
