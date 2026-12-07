import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyThemeConfig,
  loadThemeConfig,
  themeVariables,
} from '../src/core/theme-config.js';

const config = {
  base: { 'font-ui': 'Example Sans', 'grid-size': '30px' },
  light: { paper: '#eef3fb', accent: '#1e63f0' },
  dark: { paper: '#050a13', accent: '#5b9dff' },
};

test('builds CSS variables from base and the active mode only', () => {
  assert.deepEqual(themeVariables(config, 'light'), {
    '--font-ui': 'Example Sans',
    '--grid-size': '30px',
    '--paper': '#eef3fb',
    '--accent': '#1e63f0',
  });
  assert.deepEqual(themeVariables(config, 'dark'), {
    '--font-ui': 'Example Sans',
    '--grid-size': '30px',
    '--paper': '#050a13',
    '--accent': '#5b9dff',
  });
});

test('applies variables through a style root', () => {
  const values = {};
  const root = {
    style: {
      setProperty(key, value) {
        values[key] = value;
      },
    },
  };
  applyThemeConfig(root, config, 'dark');
  assert.equal(values['--paper'], '#050a13');
  assert.equal(values['--font-ui'], 'Example Sans');
});

test('loads and validates a theme JSON response', async () => {
  const fakeFetch = async () => ({ ok: true, json: async () => config });
  assert.equal(await loadThemeConfig('/theme.json', fakeFetch), config);

  await assert.rejects(
    loadThemeConfig('/missing.json', async () => ({ ok: false, json: async () => ({}) })),
    /主题配置加载失败/,
  );
  await assert.rejects(
    loadThemeConfig('/invalid.json', async () => ({ ok: true, json: async () => ({}) })),
    /主题配置格式无效/,
  );
});
