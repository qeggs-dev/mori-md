export function createExportPanel(options) {
  const root = options.root;
  const trigger = options.trigger;
  const closeButton = options.closeButton;
  const onAction = options.onAction || function () {};
  const onFormatChange = options.onFormatChange || function () {};
  const tabs = Array.from(root.querySelectorAll('[data-tab]'));
  const panels = Array.from(root.querySelectorAll('[data-panel]'));
  const formatButtons = Array.from(root.querySelectorAll('[data-format]'));
  let activeTab = 'html';
  let format = options.initialFormat || 'png';
  let lastFocus = null;
  let mode = 'markdown';

  function setTab(name, focus) {
    const requested = tabs.find(function (tab) { return tab.dataset.tab === name; });
    if (!requested || requested.hidden) {
      name = 'html';
    }

    activeTab = name;
    tabs.forEach(function (tab) {
      const active = tab.dataset.tab === name;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });
    panels.forEach(function (panel) {
      panel.hidden = panel.dataset.panel !== name;
    });

    if (focus) {
      const target = tabs.find(function (tab) { return tab.dataset.tab === name; });
      if (target) target.focus();
    }
  }

  function setFormat(name, notify) {
    if (!formatButtons.some(function (button) { return button.dataset.format === name; })) {
      return;
    }

    format = name;
    formatButtons.forEach(function (button) {
      const active = button.dataset.format === name;
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    if (notify !== false) onFormatChange(name);
  }

  function setMode(next) {
    mode = next === 'html' ? 'html' : 'markdown';
    const hiddenInHtml = mode === 'html';
    tabs.forEach(function (tab) {
      if (tab.dataset.tab === 'md' || tab.dataset.tab === 'markdown' || tab.dataset.tab === 'image') {
        tab.hidden = hiddenInHtml;
      }
    });
    if (hiddenInHtml && (activeTab === 'md' || activeTab === 'markdown' || activeTab === 'image')) {
      setTab('html', false);
    }
  }

  function open(tab) {
    lastFocus = document.activeElement;
    root.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    setTab(tab || activeTab);
    window.requestAnimationFrame(function () {
      const target = tabs.find(function (item) { return item.dataset.tab === activeTab; });
      if (target) target.focus();
    });
  }

  function close(returnFocus) {
    if (root.hidden) return;
    root.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus !== false && lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    }
  }

  function toggle() {
    if (root.hidden) open();
    else close();
  }

  trigger.addEventListener('click', toggle);
  closeButton.addEventListener('click', function () {
    close();
  });

  root.addEventListener('click', function (event) {
    const tab = event.target.closest('[data-tab]');
    if (tab) {
      setTab(tab.dataset.tab);
      return;
    }

    const formatButton = event.target.closest('[data-format]');
    if (formatButton) {
      setFormat(formatButton.dataset.format);
      return;
    }

    const action = event.target.closest('[data-export]');
    if (action) onAction(action.dataset.export, action);
  });

  root.addEventListener('keydown', function (event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight' && event.key !== 'Home' && event.key !== 'End') {
      return;
    }

    const visibleTabs = tabs.filter(function (tab) { return !tab.hidden; });
    const current = visibleTabs.indexOf(document.activeElement);
    if (current === -1) return;
    event.preventDefault();

    let next = current;
    if (event.key === 'ArrowRight') next = (current + 1) % visibleTabs.length;
    if (event.key === 'ArrowLeft') next = (current - 1 + visibleTabs.length) % visibleTabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = visibleTabs.length - 1;

    setTab(visibleTabs[next].dataset.tab, true);
  });

  document.addEventListener('pointerdown', function (event) {
    if (root.hidden) return;
    if (root.contains(event.target) || trigger.contains(event.target)) return;
    close(false);
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !root.hidden) {
      event.preventDefault();
      close();
    }
  });

  setTab('html');
  setFormat(format, false);

  return {
    open: open,
    close: close,
    toggle: toggle,
    setTab: setTab,
    setMode: setMode,
    setFormat: setFormat,
    getFormat: function () { return format; },
    getActiveTab: function () { return activeTab; },
  };
}
