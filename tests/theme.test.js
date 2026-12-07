import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_PREFERENCES,
  isThemePreference,
  resolveTheme,
  themeLabel,
  toggledTheme,
} from '../src/core/theme.js';

test('resolves explicit and system theme preferences', () => {
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
});

test('recognizes only supported theme preferences', () => {
  assert.deepEqual(THEME_PREFERENCES, ['system', 'light', 'dark']);
  assert.equal(isThemePreference('dark'), true);
  assert.equal(isThemePreference('sepia'), false);
  assert.equal(isThemePreference(undefined), false);
});

test('toggles between light and dark and labels the result', () => {
  assert.equal(toggledTheme('light'), 'dark');
  assert.equal(toggledTheme('dark'), 'light');
  assert.equal(themeLabel('light'), '浅色');
  assert.equal(themeLabel('dark'), '深色');
});
