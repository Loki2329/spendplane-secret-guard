const OPTIONAL = [
  ['All websites', '<all_urls>'],
  ['github.com', 'https://github.com/*'], ['gist.github.com', 'https://gist.github.com/*'],
  ['stackoverflow.com', 'https://stackoverflow.com/*'], ['discord.com', 'https://discord.com/*'],
  ['app.slack.com', 'https://app.slack.com/*']
];
const $ = (id) => document.getElementById(id);
let currentHost = '';

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try { currentHost = new URL(tab.url).hostname; } catch { currentHost = ''; }
}

async function draw() {
  const data = await chrome.storage.local.get(['enabled', 'disabledSites', 'caughtTotal', 'caughtByType']);
  $('enabled').checked = data.enabled !== false;
  $('total').textContent = String(data.caughtTotal || 0);
  $('site-disabled').disabled = !currentHost;
  $('site-disabled').checked = (data.disabledSites || []).includes(currentHost);
  $('counts').replaceChildren();
  for (const [id, count] of Object.entries(data.caughtByType || {}).sort((a, b) => b[1] - a[1]).slice(0, 5)) {
    const li = document.createElement('li'); li.textContent = `${id.replaceAll('_', ' ')}: ${count}`; $('counts').append(li);
  }
  const optional = $('optional-sites'); optional.replaceChildren();
  for (const [name, origin] of OPTIONAL) {
    const label = document.createElement('label'); const text = document.createElement('span'); text.textContent = name;
    const input = document.createElement('input'); input.type = 'checkbox'; input.checked = await chrome.permissions.contains({ origins: [origin] });
    input.addEventListener('change', async () => {
      if (input.checked) {
        const ok = await chrome.permissions.request({ origins: [origin] });
        if (!ok) input.checked = false;
      } else await chrome.permissions.remove({ origins: [origin] });
    });
    label.append(text, input); optional.append(label);
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  await activeTab();
  $('enabled').addEventListener('change', () => chrome.storage.local.set({ enabled: $('enabled').checked }));
  $('site-disabled').addEventListener('change', async () => {
    const data = await chrome.storage.local.get('disabledSites');
    const sites = new Set(data.disabledSites || []);
    $('site-disabled').checked ? sites.add(currentHost) : sites.delete(currentHost);
    await chrome.storage.local.set({ disabledSites: [...sites] });
  });
  await draw();
});
