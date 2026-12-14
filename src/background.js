const OPTIONAL_MATCHES = [
  ['github', 'https://github.com/*'], ['gist', 'https://gist.github.com/*'],
  ['stackoverflow', 'https://stackoverflow.com/*'], ['discord', 'https://discord.com/*'],
  ['slack', 'https://app.slack.com/*']
];

// Sites that already get the content script; the all-sites script skips them so nothing is injected twice
// (rules.js and detector.js declare top-level constants, so a second injection would throw).
const BUILT_IN = chrome.runtime.getManifest().host_permissions;

async function syncAllSites() {
  const id = 'spendplane-all-sites';
  const granted = await chrome.permissions.contains({ origins: ['<all_urls>'] });
  const existing = await chrome.scripting.getRegisteredContentScripts({ ids: [id] });
  const excludeMatches = [...BUILT_IN, ...OPTIONAL_MATCHES.map(([, origin]) => origin)];
  if (granted && existing.length && JSON.stringify(existing[0].excludeMatches || []) !== JSON.stringify(excludeMatches)) {
    // An update added built-in sites: refresh the skip list so nothing is injected twice.
    await chrome.scripting.updateContentScripts([{ id, excludeMatches }]);
  }
  if (granted && existing.length === 0) {
    await chrome.scripting.registerContentScripts([{
      id,
      matches: ['<all_urls>'],
      excludeMatches,
      js: ['src/rules.js', 'src/detector.js', 'src/content.js'],
      runAt: 'document_start',
      persistAcrossSessions: true
    }]);
  } else if (!granted && existing.length) {
    await chrome.scripting.unregisterContentScripts({ ids: [id] });
  }
}

async function syncOptionalScripts() {
  await syncAllSites();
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
