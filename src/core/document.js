export const STORAGE_KEY = 'mori.workspace.v1';
export const VIEW_MODES = ['split', 'edit', 'preview'];
export const IMAGE_FORMAT_NAMES = ['png', 'jpeg', 'svg'];

const THEME_NAMES = ['system', 'light', 'dark'];
const INVALID_FILENAME_CHARS = '<>:"/\\|?*';
const RESERVED_WINDOWS_NAMES = new Set([
  'con',
  'prn',
  'aux',
  'nul',
  'com1',
  'com2',
  'com3',
  'com4',
  'com5',
  'com6',
  'com7',
  'com8',
  'com9',
  'lpt1',
  'lpt2',
  'lpt3',
  'lpt4',
  'lpt5',
  'lpt6',
  'lpt7',
  'lpt8',
  'lpt9',
]);

const numberFormatter =
  typeof Intl !== 'undefined' && typeof Intl.NumberFormat === 'function'
    ? new Intl.NumberFormat('zh-CN')
    : null;

export function formatNumber(value) {
  const number = Number(value) || 0;
  return numberFormatter ? numberFormatter.format(number) : String(number);
}

export function clampSplit(value, min = 24, max = 76) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 50;
  return Math.min(max, Math.max(min, Math.round(number * 10) / 10));
}

export function normalizeState(raw, defaults) {
  const state = Object.assign({}, defaults);
  if (!raw || typeof raw !== 'object') return state;
  if (typeof raw.markdown === 'string') state.markdown = raw.markdown;
  if (THEME_NAMES.includes(raw.theme)) state.theme = raw.theme;
  if (VIEW_MODES.includes(raw.view)) state.view = raw.view;
  if (IMAGE_FORMAT_NAMES.includes(raw.imageFormat)) state.imageFormat = raw.imageFormat;
  if (typeof raw.syncScroll === 'boolean') state.syncScroll = raw.syncScroll;
  if (raw.mode === 'html' || raw.mode === 'markdown') state.mode = raw.mode;
  if (typeof raw.htmlContent === 'string') state.htmlContent = raw.htmlContent.slice(0, 500000);
  if (typeof raw.htmlCss === 'string') state.htmlCss = raw.htmlCss.slice(0, 200000);
  if (typeof raw.htmlJs === 'string') state.htmlJs = raw.htmlJs.slice(0, 200000);
  if (Number.isFinite(raw.split)) state.split = clampSplit(raw.split);
  return state;
}

export function readStoredState(storage, key, defaults) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw), defaults);
  } catch (error) {
    return null;
  }
}

export function writeStoredState(storage, key, state) {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(state));
    return true;
  } catch (error) {
    return false;
  }
}

export function cleanInlineMarkdown(value) {
  return String(value)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/[*_~\u0060#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function truncate(value, length) {
  const characters = Array.from(String(value));
  if (characters.length <= length) return String(value);
  return characters.slice(0, length).join('') + '…';
}

export function deriveDocumentTitle(markdown, fallback = '未命名文稿') {
  const source = typeof markdown === 'string' ? markdown : '';
  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  let inFence = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (/^(\u0060{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (/^([-*_])(?:\s*\1){2,}$/.test(trimmed)) continue;

    const heading = trimmed.match(/^#{1,6}\s+(.+?)(?:\s+#+)?$/);
    let candidate = heading ? heading[1] : trimmed;
    candidate = candidate.replace(/^(?:>\s*)+/, '');
    candidate = candidate.replace(/^(?:[-*+]|\d+[.)])\s+/, '');
    candidate = cleanInlineMarkdown(candidate);

    if (candidate) return truncate(candidate, 80);
  }

  return fallback;
}

export function documentStats(markdown) {
  const source = typeof markdown === 'string' ? markdown : '';
  const lines = source.length === 0 ? 1 : source.split(/\r\n?|\n/).length;
  const glyphs = Array.from(source.replace(/\s/g, '')).length;
  const minutes = glyphs === 0 ? 0 : Math.max(1, Math.ceil(glyphs / 450));
  return { glyphs, lines, minutes };
}

export function slugifyFilename(value, fallback = 'mori-document') {
  const input = String(value == null ? '' : value).normalize('NFKC').trim();
  let cleaned = '';

  for (const character of input) {
    const code = character.charCodeAt(0);
    if (code < 32 || INVALID_FILENAME_CHARS.includes(character)) {
      cleaned += ' ';
    } else {
      cleaned += character;
    }
  }

  cleaned = cleaned
    .replace(/\s+/g, ' ')
    .replace(/^[.\s]+|[.\s]+$/g, '')
    .trim();

  if (!cleaned) return fallback;

  let name = Array.from(cleaned).slice(0, 80).join('').replace(/[.\s]+$/g, '');
  if (RESERVED_WINDOWS_NAMES.has(name.toLowerCase())) name += '-doc';
  return name || fallback;
}

export function buildExportFilename(title, extension) {
  const ext = String(extension || 'txt').replace(/^\.+/, '').toLowerCase();
  return slugifyFilename(title) + '.' + ext;
}

export function escapeHtml(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (character) {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

export function buildStandaloneHtml(options) {
  const title = escapeHtml(options.title || '未命名文稿');
  const theme = options.theme === 'dark' ? 'dark' : 'light';
  const lang = String(options.lang || 'zh-CN').replace(/[^a-zA-Z-]/g, '') || 'zh-CN';
  const css = String(options.css || '');
  const html = String(options.html || '');

  return [
    '<!doctype html>',
    '<html lang="' + lang + '" data-theme="' + theme + '">',
    '<head>',
    '<meta charset="utf-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1" />',
    '<meta name="color-scheme" content="light dark" />',
    '<meta name="generator" content="Mori" />',
    '<title>' + title + '</title>',
    '<style>',
    css,
    '</style>',
    '</head>',
    '<body class="export-body">',
    '<main class="export-page">',
    '<article class="markdown-body">',
    html,
    '</article>',
    '</main>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
