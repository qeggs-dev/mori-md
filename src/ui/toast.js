export function createToast(element) {
  let timer = 0;

  return function notify(message, tone) {
    const nextTone = tone === 'error' ? 'error' : 'info';
    element.textContent = String(message);
    element.dataset.tone = nextTone;
    element.classList.add('is-visible');

    window.clearTimeout(timer);
    timer = window.setTimeout(function () {
      element.classList.remove('is-visible');
    }, nextTone === 'error' ? 3600 : 2400);
  };
}
