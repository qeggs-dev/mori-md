import test from 'node:test';
import assert from 'node:assert/strict';
import { diffEdit } from '../src/core/text-diff.js';

test('finds a minimal insertion', () => {
  assert.deepEqual(diffEdit('abc', 'abXc'), { start: 2, end: 2, insert: 'X' });
});

test('finds a minimal deletion', () => {
  assert.deepEqual(diffEdit('hello', 'heo'), { start: 2, end: 4, insert: '' });
});

test('finds a replacement across lines', () => {
  assert.deepEqual(diffEdit('a\nb', 'a\nB'), { start: 2, end: 3, insert: 'B' });
});

test('returns an empty edit for identical text', () => {
  assert.deepEqual(diffEdit('same', 'same'), { start: 4, end: 4, insert: '' });
});

test('keeps the common suffix out of the replacement', () => {
  assert.deepEqual(diffEdit('prefix-old-suffix', 'prefix-new-suffix'), {
    start: 7,
    end: 10,
    insert: 'new',
  });
});
