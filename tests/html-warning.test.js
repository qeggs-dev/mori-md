import test from 'node:test';
import assert from 'node:assert/strict';
import { createHtmlWarning, HTML_WARNING_KEY } from '../src/ui/html-warning.js';

function makeTarget() {
  const handlers = {};
  return {
    checked: false,
    addEventListener(type, handler) {
      handlers[type] = handlers[type] || [];
      handlers[type].push(handler);
    },
    fire(type, event) {
      (handlers[type] || []).forEach((handler) => handler(event || { preventDefault() {} }));
    },
    focus() {},
  };
}

function makeStorage() {
  const map = new Map();
  return {
    getItem(key) { return map.has(key) ? map.get(key) : null; },
    setItem(key, value) { map.set(key, String(value)); },
  };
}

test('asks before inline HTML and remembers never-show', async () => {
  const dialog = makeTarget();
  dialog.open = false;
  dialog.showModal = function () { dialog.open = true; };
  dialog.close = function () { dialog.open = false; dialog.fire('close'); };
  const never = makeTarget();
  const continueButton = makeTarget();
  const cancelButton = makeTarget();
  const closeButton = makeTarget();
  const storage = makeStorage();
  const warning = createHtmlWarning({
    dialog,
    storage,
    never,
    continueButton,
    cancelButton,
    closeButton,
  });

  const first = warning.ask();
  assert.equal(dialog.open, true);
  never.checked = true;
  continueButton.fire('click');
  assert.equal(await first, true);
  assert.equal(dialog.open, false);
  assert.equal(storage.getItem(HTML_WARNING_KEY), '1');

  const second = warning.ask();
  assert.equal(await second, true);
  assert.equal(dialog.open, false);
  assert.equal(warning.isDismissed(), true);
});

test('cancel resolves false and leaves the dialog closed', async () => {
  const dialog = makeTarget();
  dialog.open = false;
  dialog.showModal = function () { dialog.open = true; };
  dialog.close = function () { dialog.open = false; dialog.fire('close'); };
  const never = makeTarget();
  const continueButton = makeTarget();
  const cancelButton = makeTarget();
  const closeButton = makeTarget();
  const warning = createHtmlWarning({
    dialog,
    storage: makeStorage(),
    never,
    continueButton,
    cancelButton,
    closeButton,
  });

  const pending = warning.ask();
  assert.equal(dialog.open, true);
  cancelButton.fire('click');
  assert.equal(await pending, false);
  assert.equal(dialog.open, false);
});
