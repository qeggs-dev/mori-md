import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const themePath = resolve(root, 'styles/theme.json');
const outputPath = resolve(root, 'styles/tokens.css');
const checkOnly = process.argv.includes('--check');

const keyPattern = /^[a-z][a-z0-9-]*$/;

function validateGroup(name, group) {
  if (!group || typeof group !== 'object' || Array.isArray(group)) {
    throw new Error('styles/theme.json: "' + name + '" must be an object');
  }
  for (const [key, value] of Object.entries(group)) {
    if (!keyPattern.test(key)) {
      throw new Error('styles/theme.json: invalid token name "' + key + '" in "' + name + '"');
    }
    if (typeof value !== 'string' || value.length === 0 || /[\r\n]/.test(value)) {
      throw new Error('styles/theme.json: token "' + key + '" in "' + name + '" must be a non-empty single-line string');
    }
  }
}

function tokenLines(group, indent) {
  return Object.entries(group).map(([key, value]) => indent + '--' + key + ': ' + value + ';');
}

const theme = JSON.parse(await readFile(themePath, 'utf8'));
validateGroup('base', theme.base);
validateGroup('light', theme.light);
validateGroup('dark', theme.dark);

const lightKeys = Object.keys(theme.light).sort();
const darkKeys = Object.keys(theme.dark).sort();
if (lightKeys.join('\n') !== darkKeys.join('\n')) {
  throw new Error('styles/theme.json: light and dark must define the same token names');
}

const lines = [
  '/* Generated from styles/theme.json by scripts/build-theme.mjs. Do not edit by hand. */',
  '/* Theme: ' + theme.name + ' v' + theme.version + ' */',
  '',
  ':root {',
  '  color-scheme: light;',
  ...tokenLines(theme.base, '  '),
  ...tokenLines(theme.light, '  '),
  '}',
  '',
  ':root[data-theme="dark"] {',
  '  color-scheme: dark;',
  ...tokenLines(theme.dark, '  '),
  '}',
  '',
];
const output = lines.join('\n');

if (checkOnly) {
  let current = '';
  try {
    current = await readFile(outputPath, 'utf8');
  } catch {
    current = '';
  }
  if (current !== output) {
    console.error('styles/tokens.css is stale. Run: npm run theme');
    process.exitCode = 1;
  } else {
    console.log('theme tokens are up to date');
  }
} else {
  await writeFile(outputPath, output, 'utf8');
  const count = Object.keys(theme.base).length + Object.keys(theme.light).length + Object.keys(theme.dark).length;
  console.log('wrote styles/tokens.css (' + count + ' tokens)');
}
