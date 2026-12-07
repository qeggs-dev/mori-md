import test from 'node:test';
import assert from 'node:assert/strict';
import { dataUrlToBlob, formatBytes, getImageFormat } from '../src/core/image.js';

test('returns image format metadata with a safe default', () => {
  assert.equal(getImageFormat('png').mime, 'image/png');
  assert.equal(getImageFormat('jpeg').extension, 'jpg');
  assert.equal(getImageFormat('svg').mime, 'image/svg+xml');
  assert.equal(getImageFormat('gif').id, 'png');
});

test('formats byte counts', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2.0 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.0 MB');
});

test('converts base64 and percent-encoded data URLs to blobs', async () => {
  const base64 = dataUrlToBlob('data:text/plain;base64,aGk=');
  assert.equal(base64.type, 'text/plain');
  assert.equal(await base64.text(), 'hi');

  const encoded = dataUrlToBlob('data:image/svg+xml,%3Csvg%3E%3C/svg%3E');
  assert.equal(encoded.type, 'image/svg+xml');
  assert.equal(await encoded.text(), '<svg></svg>');
});

test('rejects invalid data URLs', () => {
  assert.throws(() => dataUrlToBlob('not-a-data-url'), /无效的图片数据/);
});
