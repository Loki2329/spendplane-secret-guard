(() => {
  // Content scripts share one scope with rules.js and detector.js, so avoid redeclaring their names.
  const { redact } = globalThis.SpendplaneDetector;
  const site = location.hostname;
  const disabledKey = `disabled:${site}`;
  let enabled = true;
  let disabledSites = [];
  let toastRoot;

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

  function summary(found) {
    const labels = [...new Set(found.map((item) => item.label))];
    if (labels.length === 1) {
      return `Secret Guard replaced ${found.length} ${labels[0]}${found.length === 1 ? '' : 's'} with ${found[0].placeholder}`;
    }
    return `Secret Guard replaced ${found.length} secrets (${labels.join(', ')}) with placeholders`;
  }

  function toast(result) {
    if (!toastRoot) {
      const host = document.createElement('div');
      host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;right:18px;bottom:18px';
      toastRoot = host.attachShadow({ mode: 'closed' });
      document.documentElement.append(host);
    }
    toastRoot.replaceChildren();
    const style = document.createElement('style');
    style.textContent = `div{font:13px/1.4 system-ui,sans-serif;color:#fff;background:#21143f;border:1px solid #7c3aed;border-radius:10px;padding:12px 14px;box-shadow:0 6px 24px #0005;max-width:360px}button{margin-left:10px;border:0;border-radius:6px;padding:6px 9px;background:#7c3aed;color:white;font:inherit;cursor:pointer}`;
    const box = document.createElement('div');
    box.append(document.createTextNode(summary(result.found)));
    const allow = document.createElement('button');
    allow.type = 'button';
    allow.textContent = 'Allow next paste';
    allow.addEventListener('click', () => {
      // One-time bypass: the next paste within 30 seconds goes through unchanged.
      allowUntil = Date.now() + 30000;
      box.replaceChildren(document.createTextNode('Paste again within 30 seconds to use the original.'));
    }, { once: true });
    box.append(allow);
    toastRoot.append(style, box);
    setTimeout(() => toastRoot?.replaceChildren(), 9000);
  }

  function intercept(event, text) {
    if (!active()) return;
    const editor = isEditor(event.target);
    if (!editor || !text) return;
    if (Date.now() < allowUntil) {
      allowUntil = 0;
      return;
    }
    const result = redact(text);
    if (!result.found.length) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    insert(editor, result.text);
    toast(result);
    chrome.storage.local.get(['caughtTotal', 'caughtByType'], (data) => {
      const caughtByType = { ...(data.caughtByType || {}) };
      for (const item of result.found) caughtByType[item.ruleId] = (caughtByType[item.ruleId] || 0) + 1;
      chrome.storage.local.set({ caughtTotal: (data.caughtTotal || 0) + result.found.length, caughtByType });
    });
  }

  document.addEventListener('paste', (event) => intercept(event, event.clipboardData?.getData('text/plain') || ''), true);
  document.addEventListener('drop', (event) => intercept(event, event.dataTransfer?.getData('text/plain') || ''), true);
})();
