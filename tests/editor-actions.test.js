import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLineNumber,
  indentSelection,
  insertLink,
  wrapSelection,
} from '../src/core/editor-actions.js';

test('wraps and unwraps a selected range', () => {
  const wrapped = wrapSelection('hello world', 6, 11, '**', '**');
  assert.equal(wrapped.text, 'hello **world**');
  assert.equal(wrapped.selectionStart, 8);
  assert.equal(wrapped.selectionEnd, 13);

  const unwrapped = wrapSelection(wrapped.text, 8, 13, '**', '**');
  assert.equal(unwrapped.text, 'hello world');
  assert.equal(unwrapped.selectionStart, 6);
  assert.equal(unwrapped.selectionEnd, 11);
});

test('unwraps when the markers themselves are selected', () => {
  const result = wrapSelection('hello **world**', 6, 15, '**', '**');
  assert.equal(result.text, 'hello world');
  assert.equal(result.selectionStart, 6);
  assert.equal(result.selectionEnd, 11);
});

test('inserts an empty pair and places the caret inside', () => {
  const result = wrapSelection('ab', 1, 1, '**', '**');
  assert.equal(result.text, 'a****b');
  assert.equal(result.selectionStart, 3);
  assert.equal(result.selectionEnd, 3);
});

test('builds links with and without a selection', () => {
  const selected = insertLink('hello', 0, 5, 'https://x.test');
  assert.equal(selected.text, '[hello](https://x.test)');
  assert.equal(selected.text.slice(selected.selectionStart, selected.selectionEnd), 'https://x.test');

  const empty = insertLink('', 0, 0);
  assert.equal(empty.text, '[链接文字](https://)');
  assert.equal(empty.text.slice(empty.selectionStart, empty.selectionEnd), '链接文字');
});

test('indents and outdents selected lines', () => {
  const indented = indentSelection('a\nb', 0, 3, '  ', false);
  assert.equal(indented.text, '  a\n  b');
  assert.equal(indented.selectionStart, 2);
  assert.equal(indented.selectionEnd, 7);

  const outdented = indentSelection(indented.text, 0, indented.text.length, '  ', true);
  assert.equal(outdented.text, 'a\nb');
  assert.equal(outdented.selectionStart, 0);
  assert.equal(outdented.selectionEnd, 3);
});

test('reports one-based caret line numbers', () => {
  assert.equal(getLineNumber('a\nb\nc', 0), 1);
  assert.equal(getLineNumber('a\nb\nc', 2), 2);
  assert.equal(getLineNumber('a\nb\nc', 4), 3);
});
