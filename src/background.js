const OPTIONAL_MATCHES = [
  ['github', 'https://github.com/*'], ['gist', 'https://gist.github.com/*'],
  ['stackoverflow', 'https://stackoverflow.com/*'], ['discord', 'https://discord.com/*'],
  ['slack', 'https://app.slack.com/*']
];

async function syncOptionalScripts() {
  for (const [name, origin] of OPTIONAL_MATCHES) {
    const id = `spendplane-${name}`;
    const granted = await chrome.permissions.contains({ origins: [origin] });
    const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
    if (granted && existing.length === 0) {
      await chrome.scripting.registerContentScripts([{
        id,
        matches: [origin],
        js: ['src/rules.js', 'src/detector.js', 'src/content.js'],
        runAt: 'document_start',
        persistAcrossSessions: true
      }]);
    } else if (!granted && existing.length) {
      await chrome.scripting.unregisterContentScripts({ ids: [id] });
    }
  }
}

chrome.runtime.onInstalled.addListener(() => syncOptionalScripts().catch(() => {}));
chrome.runtime.onStartup.addListener(() => syncOptionalScripts().catch(() => {}));
chrome.permissions.onAdded.addListener(() => syncOptionalScripts().catch(() => {}));
chrome.permissions.onRemoved.addListener(() => syncOptionalScripts().catch(() => {}));
