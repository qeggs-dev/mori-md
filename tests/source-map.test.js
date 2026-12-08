import test from 'node:test';
import assert from 'node:assert/strict';
import { assignSourceOffsets, findSourceBlock } from '../src/core/source-map.js';

test('assigns cumulative source ranges to top-level tokens', () => {
  const tokens = [{ raw: '# Title' }, { raw: '\n\n' }, { raw: 'Paragraph' }];
  assignSourceOffsets(tokens);
  assert.deepEqual(
    tokens.map((token) => [token.sourceStart, token.sourceEnd]),
    [
      [0, 7],
      [7, 9],
      [9, 18],
    ],
  );
});

test('finds the containing or nearest preceding rendered block', () => {
  const makeBlock = (start, end) => ({
    getAttribute(name) {
      return name === 'data-source-start' ? String(start) : String(end);
    },
  });
  const blocks = [makeBlock(0, 10), makeBlock(20, 40), makeBlock(50, 70)];
  const root = { querySelectorAll: () => blocks };

  assert.equal(findSourceBlock(root, 25), blocks[1]);
  assert.equal(findSourceBlock(root, 45), blocks[1]);
  assert.equal(findSourceBlock(root, 5), blocks[0]);
  assert.equal(findSourceBlock(root, 99), blocks[2]);
});
