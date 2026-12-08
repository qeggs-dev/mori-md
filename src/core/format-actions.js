import { wrapSelection } from './editor-actions.js';

const TICK = String.fromCharCode(96);
const FENCE = TICK.repeat(3);
const HTML_TAGS = new Set(['u', 'mark', 'sup', 'sub']);

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeRange(text, start, end) {
  const length = text.length;
  const from = clamp(Math.min(Number(start) || 0, Number(end) || 0), 0, length);
  const to = clamp(Math.max(Number(start) || 0, Number(end) || 0), 0, length);
  return { from, to };
}

function lineStartAt(text, index) {
  return text.lastIndexOf('\n', Math.max(0, index - 1)) + 1;
}

function lineEndAt(text, index) {
  const next = text.indexOf('\n', index);
  return next === -1 ? text.length : next;
}

function lineBlock(text, start, end) {
  const { from, to } = normalizeRange(text, start, end);
  const lineStart = lineStartAt(text, from);
  const probe = to > from && text.charAt(to - 1) === '\n' ? to - 1 : to;
  const lineEnd = lineEndAt(text, probe);
  return {
    from,
    to,
    lineStart,
    lineEnd,
    block: text.slice(lineStart, lineEnd),
  };
}

function blockResult(text, range, nextBlock) {
  return {
    text: text.slice(0, range.lineStart) + nextBlock + text.slice(range.lineEnd),
    selectionStart: range.lineStart,
    selectionEnd: range.lineStart + nextBlock.length,
  };
}

export function setHeading(text, start, end, level) {
  const value = String(text);
  const range = lineBlock(value, start, end);
  const lines = range.block.split('\n');
  const first = lines[0] || '';
  const existing = first.match(/^(#{1,6})\s+/);
  const remove = Boolean(existing && existing[1].length === level);
  const prefix = '#'.repeat(level) + ' ';

  const nextLines = lines.map(function (line) {
    const content = line.replace(/^#{1,6}\s+/, '');
    return remove ? content : prefix + content;
  });

  return blockResult(value, range, nextLines.join('\n'));
}

export function toggleQuote(text, start, end) {
  const value = String(text);
  const range = lineBlock(value, start, end);
  const lines = range.block.split('\n');
  const remove = lines.every(function (line) {
    return line === '' || /^>\s?/.test(line);
  });
  const nextLines = lines.map(function (line) {
    return remove ? line.replace(/^>\s?/, '') : '> ' + line;
  });
  return blockResult(value, range, nextLines.join('\n'));
}

export function toggleList(text, start, end, kind) {
  const value = String(text);
  const range = lineBlock(value, start, end);
  const lines = range.block.split('\n');
  const marker = /^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/;
  const target =
    kind === 'task'
      ? /^[-*+]\s+\[[ xX]\]\s+/
      : kind === 'ordered'
        ? /^\d+[.)]\s+/
        : /^[-*+]\s+(?!\[[ xX]\])/;
  const contentLines = lines.filter(function (line) {
    return line.trim().length > 0;
  });
  const remove = contentLines.length > 0 && contentLines.every(function (line) {
    return target.test(line);
  });
  const prefix = kind === 'task' ? '- [ ] ' : kind === 'ordered' ? '1. ' : '- ';

  const nextLines = lines.map(function (line) {
    if (!line.trim()) return line;
    const content = line.replace(marker, '');
    return remove ? content : prefix + content;
  });

  return blockResult(value, range, nextLines.join('\n'));
}

export function toggleCodeBlock(text, start, end) {
  const value = String(text);
  const range = lineBlock(value, start, end);
  const lines = range.block.split('\n');
  const first = lines[0] || '';
  const last = lines[lines.length - 1] || '';
  const fenced = lines.length >= 2 && first.indexOf(FENCE) === 0 && last.indexOf(FENCE) === 0;

  if (fenced) {
    const inner = lines.slice(1, -1).join('\n');
    return {
      text: value.slice(0, range.lineStart) + inner + value.slice(range.lineEnd),
      selectionStart: range.lineStart,
      selectionEnd: range.lineStart + inner.length,
    };
  }

  const inner = range.block;
  const nextBlock = FENCE + '\n' + inner + (inner.endsWith('\n') ? '' : '\n') + FENCE;
  const selectionStart = range.lineStart + FENCE.length + 1;
  return {
    text: value.slice(0, range.lineStart) + nextBlock + value.slice(range.lineEnd),
    selectionStart: selectionStart,
    selectionEnd: selectionStart + inner.length,
  };
}

export function wrapHtmlTag(text, start, end, tag) {
  if (!HTML_TAGS.has(tag)) return null;
  return wrapSelection(text, start, end, '<' + tag + '>', '</' + tag + '>');
}

export function insertHorizontalRule(text, start, end) {
  const value = String(text);
  const { from, to } = normalizeRange(value, start, end);
  const snippet = (from > 0 ? '\n\n' : '') + '---\n\n';
  return {
    text: value.slice(0, from) + snippet + value.slice(to),
    selectionStart: from + snippet.length,
    selectionEnd: from + snippet.length,
  };
}

function countToken(value, token) {
  return value.split(token).length - 1;
}

export function formatState(text, position, selectionEnd) {
  const value = String(text);
  const index = clamp(Number(position) || 0, 0, value.length);
  const lineStart = lineStartAt(value, index);
  const lineEnd = lineEndAt(value, index);
  const lineText = value.slice(lineStart, lineEnd);
  const line = countToken(value.slice(0, index), '\n') + 1;
  const column = index - lineStart + 1;
  const before = lineText.slice(0, column - 1);
  const selected = Math.abs((Number(selectionEnd) || index) - index);

  let block = 'paragraph';
  const heading = lineText.match(/^(#{1,6})\s+/);
  if (lineText.trimStart().indexOf(FENCE) === 0) block = 'code';
  else if (heading) block = 'h' + heading[1].length;
  else if (/^\s*[-*+]\s+\[[ xX]\]\s+/.test(lineText)) block = 'task';
  else if (/^\s*>\s?/.test(lineText)) block = 'quote';
  else if (/^\s*\d+[.)]\s+/.test(lineText)) block = 'ol';
  else if (/^\s*[-*+]\s+(?!\[[ xX]\])/.test(lineText)) block = 'ul';

  const inline = [];
  const bold =
    countToken(before, '**') % 2 === 1 || countToken(before, '__') % 2 === 1;
  const italicSource = before.replace(/\*\*/g, '').replace(/__/g, '');
  const italic =
    countToken(italicSource, '*') % 2 === 1 || countToken(italicSource, '_') % 2 === 1;
  const strike = countToken(before, '~~') % 2 === 1;
  const code = countToken(before, TICK) % 2 === 1;

  if (bold) inline.push('bold');
  if (italic) inline.push('italic');
  if (strike) inline.push('strike');
  if (code) inline.push('code');

  const linkPattern = /\[[^\]]*\]\([^)]*\)/g;
  let link = null;
  while ((link = linkPattern.exec(lineText))) {
    if (column - 1 > link.index && column - 1 < link.index + link[0].length) {
      inline.push('link');
      break;
    }
  }

  const underOpen = value.lastIndexOf('<u>', index);
  const underClose = value.lastIndexOf('</u>', index);
  if (underOpen !== -1 && underOpen > underClose) inline.push('underline');

  const markOpen = value.lastIndexOf('<mark>', index);
  const markClose = value.lastIndexOf('</mark>', index);
  if (markOpen !== -1 && markOpen > markClose) inline.push('highlight');

  return { block, inline, line, column, selected };
}
