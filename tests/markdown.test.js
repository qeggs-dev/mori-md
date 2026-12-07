import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSlugger,
  normalizeLanguage,
  slugifyHeading,
} from '../src/core/markdown.js';

test('creates readable heading slugs, including CJK', () => {
  assert.equal(slugifyHeading('Hello, 世界!'), 'hello-世界');
  assert.equal(slugifyHeading('A & B'), 'a-b');
  assert.equal(slugifyHeading('   '), 'section');
});

test('deduplicates repeated headings', () => {
  const next = createSlugger();
  assert.equal(next('Intro'), 'intro');
  assert.equal(next('Intro'), 'intro-2');
  assert.equal(next('Intro'), 'intro-3');
});

test('normalizes fenced-code language labels', () => {
  assert.equal(normalizeLanguage('JavaScript title="x"'), 'javascript');
  assert.equal(normalizeLanguage(' c++ '), 'c++');
  assert.equal(normalizeLanguage(''), '');
});
