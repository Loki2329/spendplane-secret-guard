(() => {
  // Content scripts share one scope with rules.js and detector.js, so avoid redeclaring their names.
  const { redact } = globalThis.SpendplaneDetector;
  const site = location.hostname;
  const disabledKey = `disabled:${site}`;
  const redactionsByEditor = new WeakMap();
  const badges = new Map();
  const markUrl = chrome.runtime.getURL('icons/mark.svg');
  const openMarkUrl = chrome.runtime.getURL('icons/mark-open.svg');
  let enabled = true;
  let disabledSites = [];
  let toastRoot;
  let cleanupObserver;

  chrome.storage.local.get(['enabled', 'disabledSites'], (data) => {
    enabled = data.enabled !== false;
    disabledSites = Array.isArray(data.disabledSites) ? data.disabledSites : [];
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.enabled) enabled = changes.enabled.newValue !== false;
    if (changes.disabledSites) disabledSites = changes.disabledSites.newValue || [];
  });

  const active = () => enabled && !disabledSites.includes(site) && !disabledSites.includes(disabledKey);
  const isEditor = (node) => {
    if (!(node instanceof Element)) return null;
    const target = node.closest('textarea,input,[contenteditable="true"],[contenteditable=""],[role="textbox"]');
    if (!target || target.isContentEditable) return target;
    return /^(TEXTAREA|INPUT)$/.test(target.tagName) && !['password', 'hidden', 'button', 'submit'].includes(target.type) ? target : null;
  };

  function editorText(editor) {
    return /^(TEXTAREA|INPUT)$/.test(editor.tagName) ? editor.value : editor.textContent || '';
  }

  function insert(editor, text) {
    editor.focus();
    if (/^(TEXTAREA|INPUT)$/.test(editor.tagName)) {
      const start = editor.selectionStart ?? editor.value.length;
      const end = editor.selectionEnd ?? start;
      editor.setRangeText(text, start, end, 'end');
      editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: text }));
    } else {
      document.execCommand('insertText', false, text);
    }
  }

  let allowUntil = 0;

  function toast(result) {
    if (!toastRoot) {
      const host = document.createElement('div');
      host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:18px;bottom:18px';
      toastRoot = host.attachShadow({ mode: 'closed' });
      document.documentElement.append(host);
    }
    toastRoot.replaceChildren();
    const style = document.createElement('style');
    style.textContent = `div{display:flex;align-items:center;gap:8px;font:13px/1.4 system-ui,sans-serif;color:#fff;background:#21143f;border:1px solid #7c3aed;border-radius:10px;padding:12px 14px;box-shadow:0 6px 24px #0005;max-width:380px}img{width:18px;height:18px}button{margin-left:8px;border:0;border-radius:6px;padding:6px 9px;background:#7c3aed;color:white;font:inherit;cursor:pointer}`;
    const box = document.createElement('div');
    const mark = document.createElement('img');
    mark.src = markUrl;
    mark.alt = '';
    const labels = [...new Set(result.found.map((item) => item.label))];
    const description = labels.length === 1
      ? `Masked ${result.found.length} ${labels[0]}${result.found.length === 1 ? '' : 's'}`
      : `Masked ${result.found.length} secrets`;
    box.append(mark, document.createTextNode(description));
    const allow = document.createElement('button');
    allow.type = 'button';
    allow.textContent = 'Allow next paste';
    allow.addEventListener('click', () => {
      // One-time bypass: the next paste within 30 seconds goes through unchanged.
      allowUntil = Date.now() + 30000;
      box.replaceChildren(mark, document.createTextNode('Paste again within 30 seconds to use the original.'));
    }, { once: true });
    box.append(allow);
    toastRoot.append(style, box);
    setTimeout(() => toastRoot?.replaceChildren(), 9000);
  }

  function closeBadge(editor) {
    const badge = badges.get(editor);
    if (!badge) return;
    badge.resizeObserver?.disconnect();
    window.removeEventListener('scroll', badge.onScroll, true);
    window.removeEventListener('resize', badge.onScroll);
    clearTimeout(badge.timer);
    badge.host.remove();
    badges.delete(editor);
    if (!badges.size && cleanupObserver) {
      cleanupObserver.disconnect();
      cleanupObserver = null;
    }
  }

  function updateBadgePosition(editor, badge) {
    if (!editor.isConnected) return;
    const rect = editor.getBoundingClientRect();
    badge.host.style.left = `${Math.max(0, rect.right - badge.host.getBoundingClientRect().width - 4)}px`;
    badge.host.style.top = `${Math.max(0, rect.top + 4)}px`;
  }

  function updateBadge(editor) {
    const valueMap = redactionsByEditor.get(editor);
    if (!valueMap) return;
    const text = editorText(editor);
    for (const placeholder of valueMap.keys()) {
      if (!text.includes(placeholder)) valueMap.delete(placeholder);
    }
    if (!valueMap.size) {
      redactionsByEditor.delete(editor);
      closeBadge(editor);
      return;
    }
    // Only count values Secret Guard masked, not placeholders someone typed by hand.
    const masked = [...valueMap.values()].filter((value) => typeof value === 'string').length;
    if (!masked) {
      redactionsByEditor.delete(editor);
      closeBadge(editor);
      return;
    }
    const badge = badges.get(editor);
    if (badge) {
      badge.button.setAttribute('aria-label', `Spendplane: ${masked} ${masked === 1 ? 'value' : 'values'} masked`);
      badge.count.textContent = String(masked);
      badge.host.style.width = `${Math.max(34, 33 + badge.count.textContent.length * 8)}px`;
      updateBadgePosition(editor, badge);
    }
  }

  function makeBadge(editor) {
    if (badges.has(editor)) return badges.get(editor);
    const host = document.createElement('div');
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483646;width:34px;height:27px';
    const root = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = `:host{font-family:system-ui,-apple-system,sans-serif}button{width:100%;height:27px;display:flex;align-items:center;justify-content:center;gap:3px;padding:2px 5px;border:1px solid #6d28d9;border-radius:7px;background:#7c3aed;color:#fff;box-shadow:0 2px 7px #0004;cursor:pointer}button:focus-visible{outline:2px solid #c4b5fd;outline-offset:2px}img{width:17px;height:17px;filter:brightness(0) invert(1)}.count{font-size:11px;font-weight:700;line-height:1}.popover{position:absolute;top:32px;right:0;width:280px;padding:9px;background:#21143f;color:white;border:1px solid #7c3aed;border-radius:9px;box-shadow:0 6px 24px #0005;font:12px/1.4 system-ui,sans-serif}.row{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:5px 2px;border-bottom:1px solid #ffffff24}.row:last-child{border-bottom:0}.value{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#ddd}`;
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Spendplane: 1 value masked');
    button.setAttribute('aria-expanded', 'false');
    const eye = document.createElement('img');
    eye.src = markUrl;
    eye.alt = '';
    const count = document.createElement('span');
    count.className = 'count';
    count.textContent = '1';
    button.append(eye, count);
    const popover = document.createElement('div');
    popover.className = 'popover';
    popover.hidden = true;
    button.addEventListener('click', () => {
      const open = popover.hidden;
      popover.hidden = !open;
      button.setAttribute('aria-expanded', String(open));
      eye.src = open ? openMarkUrl : markUrl;
      // An open popover sits above other fields' badges.
      host.style.zIndex = open ? '2147483647' : '2147483646';
      if (open) renderValues(editor, popover);
    });
    root.append(style, button, popover);
    document.documentElement.append(host);
    const badge = { host, button, eye, count, popover, resizeObserver: null, timer: null };
    badge.resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => updateBadgePosition(editor, badge)) : null;
    badge.resizeObserver?.observe(editor);
    badge.onScroll = () => updateBadgePosition(editor, badge);
    window.addEventListener('scroll', badge.onScroll, true);
    window.addEventListener('resize', badge.onScroll, { passive: true });
    badges.set(editor, badge);
    updateBadgePosition(editor, badge);
    ensureCleanupObserver();
    return badge;
  }

  function renderValues(editor, popover) {
    const valueMap = redactionsByEditor.get(editor);
    popover.replaceChildren();
    if (!valueMap) return;
    for (const [placeholder, value] of valueMap) {
      if (typeof value !== 'string') continue;
      const row = document.createElement('div');
      row.className = 'row';
      const name = document.createElement('span');
      name.textContent = placeholder;
      const realValue = document.createElement('span');
      realValue.className = 'value';
      realValue.textContent = value;
      realValue.title = value;
      row.append(name, realValue);
      popover.append(row);
    }
  }

  function ensureCleanupObserver() {
    if (cleanupObserver || typeof MutationObserver !== 'function') return;
    cleanupObserver = new MutationObserver(() => {
      for (const editor of badges.keys()) {
        if (!editor.isConnected) {
          redactionsByEditor.delete(editor);
          closeBadge(editor);
        }
      }
    });
    cleanupObserver.observe(document.documentElement, { childList: true, subtree: true });
  }

  document.addEventListener('input', (event) => {
    const editor = isEditor(event.target);
    if (!editor || !badges.has(editor)) return;
    const badge = badges.get(editor);
    clearTimeout(badge.timer);
    badge.timer = setTimeout(() => updateBadge(editor), 120);
  }, true);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    for (const badge of badges.values()) {
      if (!badge.popover.hidden) {
        badge.popover.hidden = true;
        badge.button.setAttribute('aria-expanded', 'false');
        badge.eye.src = markUrl;
        badge.host.style.zIndex = '2147483646';
      }
    }
  }, true);

  function intercept(event, text) {
    if (!active()) return;
    const editor = isEditor(event.target);
    if (!editor || !text) return;
    if (Date.now() < allowUntil) {
      allowUntil = 0;
      return;
    }
    let valueMap = redactionsByEditor.get(editor);
    if (!valueMap) {
      valueMap = new Map();
      redactionsByEditor.set(editor, valueMap);
    }
    // Keep numbering aligned with placeholders that were already present in this editor.
    for (const match of editorText(editor).matchAll(/\[[A-Z0-9_]+_\d+\]/g)) {
      if (!valueMap.has(match[0])) valueMap.set(match[0], null);
    }
    const result = redact(text, valueMap);
    if (!result.found.length) {
      if (!valueMap.size) redactionsByEditor.delete(editor);
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    for (const item of result.found) valueMap.set(item.placeholder, item.value);
    insert(editor, result.text);
    const badge = makeBadge(editor);
    updateBadge(editor);
    toast(result);
    chrome.storage.local.get(['caughtTotal', 'caughtByType'], (data) => {
      const caughtByType = { ...(data.caughtByType || {}) };
      for (const item of result.found) caughtByType[item.ruleId] = (caughtByType[item.ruleId] || 0) + 1;
      chrome.storage.local.set({ caughtTotal: (data.caughtTotal || 0) + result.found.length, caughtByType });
    });
    updateBadgePosition(editor, badge);
  }

  document.addEventListener('paste', (event) => intercept(event, event.clipboardData?.getData('text/plain') || ''), true);
  document.addEventListener('drop', (event) => intercept(event, event.dataTransfer?.getData('text/plain') || ''), true);
})();
