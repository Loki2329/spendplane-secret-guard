# Spendplane Secret Guard

**Never paste an API key into an AI chat again.**

Secret Guard checks pasted and dropped text in your browser and replaces recognized credentials with readable placeholders before insertion. For example, an OpenAI project key becomes `[OPENAI_API_KEY_1]`; a small notice shows what was replaced. If you really meant to paste the original, click **Allow next paste** and paste again within 30 seconds.

When a field contains masked values, click the Spendplane eye to see the real values on your screen; they are never sent. The reveal stays in memory and disappears when the field is cleared or the page reloads.

<!-- demo.gif -->

## Supported sites

ChatGPT, Claude, Gemini, Perplexity, Poe, Microsoft Copilot, Mistral Le Chat, and DeepSeek Chat. Optional protection is available for GitHub, GitHub Gist, Stack Overflow, Discord, and Slack after you turn on each site in the popup.

## Install

- Chrome Web Store: coming soon
- Or open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select this folder.

## How to verify it's local

Inspect `manifest.json` and the readable files under `src/`. This extension has no network code. Run `grep -rE 'fetch|XMLHttpRequest|WebSocket|sendBeacon' src` to confirm no network API identifiers appear in its source.

Run the test suite with `npm test`. To print the current rule count, run:

```sh
node --input-type=module -e "import('./src/rules.js').then(() => console.log(globalThis.SpendplaneSecretRules.length))"
```

## For teams

Protect your whole team with company keyword lists and an audit log at [spendplane.com](https://spendplane.com/pricing?utm_source=secret-guard&utm_medium=extension). Browser extensions protect browser pastes; for Claude Code or Cursor, use [Spendplane Gateway](https://spendplane.com/docs/quickstart?utm_source=secret-guard&utm_medium=extension).
