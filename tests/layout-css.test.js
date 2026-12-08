import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const css = await readFile(new URL('../styles/app.css', import.meta.url), 'utf8');

test('edit and preview modes collapse the workspace to one full-width pane', () => {
  assert.match(
    css,
    /\.workspace\[data-view="edit"\],\s*\.workspace\[data-view="preview"\]\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/,
    'single-pane view modes must replace the split grid with one full-width column',
  );
  assert.match(
    css,
    /\.workspace\[data-view="edit"\]\s+\.preview-pane,\s*\.workspace\[data-view="preview"\]\s+\.editor-pane/,
    'edit must hide preview and preview must hide the editor',
  );
  assert.match(
    css,
    /\.workspace\[data-view="edit"\]\s+\.divider,\s*\.workspace\[data-view="preview"\]\s+\.divider/,
    'the split divider must be hidden in single-pane modes',
  );
});
