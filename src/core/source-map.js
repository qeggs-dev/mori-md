export function assignSourceOffsets(tokens) {
  let offset = 0;
  return tokens.map(function (token) {
    const raw = token && typeof token.raw === 'string' ? token.raw : '';
    token.sourceStart = offset;
    offset += raw.length;
    token.sourceEnd = offset;
    return token;
  });
}

export function findSourceBlock(root, offset) {
  const blocks = Array.from(root.querySelectorAll('[data-source-start][data-source-end]'));
  if (blocks.length === 0) return null;

  let previous = blocks[0];
  for (const block of blocks) {
    const start = Number(block.getAttribute('data-source-start'));
    const end = Number(block.getAttribute('data-source-end'));
    if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
    if (offset >= start && offset <= end) return block;
    if (start <= offset) previous = block;
    else return previous;
  }
  return previous;
}
