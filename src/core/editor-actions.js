function normalizeRange(value, start, end) {
  const length = value.length;
  const from = Math.max(0, Math.min(length, Math.min(Number(start) || 0, Number(end) || 0)));
  const to = Math.max(from, Math.min(length, Math.max(Number(start) || 0, Number(end) || 0)));
  return { from, to };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function getLineNumber(text, position) {
  const value = String(text);
  const index = clamp(Number(position) || 0, 0, value.length);
  let line = 1;
  for (let cursor = 0; cursor < index; cursor += 1) {
    if (value.charCodeAt(cursor) === 10) line += 1;
  }
  return line;
}

export function wrapSelection(text, start, end, before, after = before) {
  const value = String(text);
  const { from, to } = normalizeRange(value, start, end);
  const selected = value.slice(from, to);

  if (from === to) {
    const next = value.slice(0, from) + before + after + value.slice(to);
    return {
      text: next,
      selectionStart: from + before.length,
      selectionEnd: from + before.length,
    };
  }

  const outerBefore = value.slice(Math.max(0, from - before.length), from);
  const outerAfter = value.slice(to, to + after.length);
  if (outerBefore === before && outerAfter === after) {
    return {
      text: value.slice(0, from - before.length) + selected + value.slice(to + after.length),
      selectionStart: from - before.length,
      selectionEnd: to - before.length,
    };
  }

  if (
    selected.length >= before.length + after.length &&
    selected.startsWith(before) &&
    selected.endsWith(after)
  ) {
    const inner = selected.slice(before.length, selected.length - after.length);
    return {
      text: value.slice(0, from) + inner + value.slice(to),
      selectionStart: from,
      selectionEnd: from + inner.length,
    };
  }

  return {
    text: value.slice(0, from) + before + selected + after + value.slice(to),
    selectionStart: from + before.length,
    selectionEnd: to + before.length,
  };
}

export function insertLink(text, start, end, url = 'https://') {
  const value = String(text);
  const { from, to } = normalizeRange(value, start, end);
  const selected = value.slice(from, to);

  if (selected) {
    const next = value.slice(0, from) + '[' + selected + '](' + url + ')' + value.slice(to);
    const urlStart = from + 1 + selected.length + 2;
    return {
      text: next,
      selectionStart: urlStart,
      selectionEnd: urlStart + url.length,
    };
  }

  const label = '链接文字';
  const next = value.slice(0, from) + '[' + label + '](' + url + ')' + value.slice(to);
  return {
    text: next,
    selectionStart: from + 1,
    selectionEnd: from + 1 + label.length,
  };
}

function removeOneIndent(line, indent) {
  if (line.startsWith('\t')) {
    return { line: line.slice(1), delta: -1 };
  }

  let spaces = 0;
  while (spaces < indent.length && line.charAt(spaces) === ' ') spaces += 1;
  return { line: line.slice(spaces), delta: -spaces };
}

export function indentSelection(text, start, end, indent = '  ', outdent = false) {
  const value = String(text);
  const { from, to } = normalizeRange(value, start, end);
  const lineStart = value.lastIndexOf('\n', Math.max(0, from - 1)) + 1;
  const nextBreak = value.indexOf('\n', to);
  const lineEnd = nextBreak === -1 ? value.length : nextBreak;
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split('\n');

  let firstDelta = 0;
  let totalDelta = 0;
  const nextLines = lines.map(function (line, index) {
    let next = line;
    let delta = 0;

    if (outdent) {
      const result = removeOneIndent(line, indent);
      next = result.line;
      delta = result.delta;
    } else {
      next = indent + line;
      delta = indent.length;
    }

    if (index === 0) firstDelta = delta;
    totalDelta += delta;
    return next;
  });

  const nextBlock = nextLines.join('\n');
  const nextText = value.slice(0, lineStart) + nextBlock + value.slice(lineEnd);

  let selectionStart;
  if (outdent) {
    selectionStart = from === lineStart ? lineStart : Math.max(lineStart, from + firstDelta);
  } else {
    selectionStart = Math.max(lineStart, from + firstDelta);
  }

  const selectionEnd = Math.max(selectionStart, to + totalDelta);
  return {
    text: nextText,
    selectionStart: clamp(selectionStart, 0, nextText.length),
    selectionEnd: clamp(selectionEnd, 0, nextText.length),
  };
}
