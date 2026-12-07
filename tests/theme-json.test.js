import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const themeUrl = new URL('../styles/theme.json', import.meta.url);
const cssUrl = new URL('../styles/tokens.css', import.meta.url);
const theme = JSON.parse(await readFile(themeUrl, 'utf8'));
const css = await readFile(cssUrl, 'utf8');

test('theme JSON exposes base, light and dark token groups', () => {
  assert.equal(theme.name, 'mori-azure');
  assert.equal(theme.version, 1);
  assert.equal(typeof theme.base, 'object');
  assert.equal(typeof theme.light, 'object');
  assert.equal(typeof theme.dark, 'object');
  assert.equal(theme.base['font-display'].includes('Bahnschrift'), true);
  assert.equal(theme.light.accent, '#1e63f0');
  assert.equal(theme.dark.accent, '#5b9dff');
  assert.deepEqual(Object.keys(theme.light).sort(), Object.keys(theme.dark).sort());
});

test('generated tokens CSS contains every JSON token', () => {
  const groups = [theme.base, theme.light, theme.dark];
  for (const group of groups) {
    for (const [key, value] of Object.entries(group)) {
      assert.equal(
        css.includes('--' + key + ': ' + value + ';'),
        true,
        'missing generated token --' + key,
      );
    }
  }
  assert.equal(css.includes('--font-reading'), false);
  assert.equal(css.includes('data-theme="dark"'), true);
});
