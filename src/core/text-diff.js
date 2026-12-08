export function diffEdit(before, after) {
  const oldText = String(before == null ? '' : before);
  const newText = String(after == null ? '' : after);
  const oldLength = oldText.length;
  const newLength = newText.length;
  const max = Math.min(oldLength, newLength);

  let start = 0;
  while (start < max && oldText.charCodeAt(start) === newText.charCodeAt(start)) {
    start += 1;
  }

  let oldEnd = oldLength;
  let newEnd = newLength;
  while (
    oldEnd > start &&
    newEnd > start &&
    oldText.charCodeAt(oldEnd - 1) === newText.charCodeAt(newEnd - 1)
  ) {
    oldEnd -= 1;
    newEnd -= 1;
  }

  return {
    start: start,
    end: oldEnd,
    insert: newText.slice(start, newEnd),
  };
}
