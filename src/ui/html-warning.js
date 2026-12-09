export const HTML_WARNING_KEY = 'mori.html-warning-dismissed.v1';

export function createHtmlWarning(options) {
  const dialog = options.dialog;
  const storage = options.storage;
  const never = options.never;
  const storageKey = options.key || HTML_WARNING_KEY;
  let dismissed = false;
  let pendingPromise = null;
  let pendingResolve = null;

  try {
    dismissed = Boolean(storage && storage.getItem(storageKey) === '1');
  } catch (error) {
    dismissed = false;
  }

  function settle(accepted) {
    if (!pendingResolve) return;
    const resolve = pendingResolve;
    pendingResolve = null;
    pendingPromise = null;
    if (dialog.open) dialog.close();
    resolve(accepted);
  }

  options.continueButton.addEventListener('click', function () {
    if (never.checked) {
      dismissed = true;
      try {
        if (storage) storage.setItem(storageKey, '1');
      } catch (error) {
        /* storage can be unavailable */
      }
    }
    settle(true);
  });

  options.cancelButton.addEventListener('click', function () {
    settle(false);
  });
  options.closeButton.addEventListener('click', function () {
    settle(false);
  });

  dialog.addEventListener('cancel', function (event) {
    event.preventDefault();
    settle(false);
  });
  dialog.addEventListener('close', function () {
    if (pendingResolve) {
      const resolve = pendingResolve;
      pendingResolve = null;
      pendingPromise = null;
      resolve(false);
    }
  });

  function ask() {
    if (dismissed) return Promise.resolve(true);
    if (pendingPromise) return pendingPromise;

    pendingPromise = new Promise(function (resolve) {
      pendingResolve = resolve;
      if (!dialog.open) {
        never.checked = false;
        dialog.showModal();
      }
      options.continueButton.focus();
    });
    return pendingPromise;
  }

  return {
    ask: ask,
    isDismissed: function () { return dismissed; },
  };
}
