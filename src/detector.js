const secretRules = globalThis.SpendplaneSecretRules;

const shannonEntropy = (value) => {
  const counts = new Map();
  for (const char of value) counts.set(char, (counts.get(char) || 0) + 1);
  let entropy = 0;
  for (const count of counts.values()) {
    const probability = count / value.length;
    entropy -= probability * Math.log2(probability);
  }
  return entropy;
};

function acceptable(rule, value, text, index) {
  if (rule.id === 'env_secret') {
    const assignment = value.match(/=\s*["']?([^"'\s]+)/);
    return Boolean(assignment && assignment[1].length >= 16 && shannonEntropy(assignment[1]) >= 3.5);
  }
  if (rule.id === 'aws_secret_access_key') {
    const context = text.slice(Math.max(0, index - 100), index + value.length).toLowerCase();
    return /\b(?:aws|amazon)\b|aws_secret_access_key|secretaccesskey/i.test(context);
  }
  if (rule.keywords?.length) {
    const context = text.slice(Math.max(0, index - 100), index + value.length + 100).toLowerCase();
    if (!rule.keywords.some((keyword) => context.includes(keyword))) return false;
  }
  return true;
}

const indexedRegex = new WeakMap();
function indexed(rule) {
  if (!indexedRegex.has(rule)) {
    // Match indices are slow, so only request them for rules that have a capture group.
    const groups = new RegExp(`${rule.regex.source}|`).exec('').length - 1;
    const flags = groups > 0 && !rule.regex.flags.includes('d') ? rule.regex.flags + 'd' : rule.regex.flags;
    indexedRegex.set(rule, new RegExp(rule.regex.source, flags));
  }
  return indexedRegex.get(rule);
}

function findSecrets(text) {
  if (typeof text !== 'string' || text.length === 0) return [];
  // Every supported credential has an uppercase marker, digit, or punctuation in its format.
  if (!/[A-Z0-9_./:=+-]/.test(text)) return [];
  const matches = [];
  const lower = text.toLowerCase();
  for (const rule of secretRules) {
    if (rule.hint && !lower.includes(rule.hint.toLowerCase())) continue;
    if (rule.keywords?.length && !rule.keywords.some((keyword) => lower.includes(keyword))) continue;
    const regex = indexed(rule);
    regex.lastIndex = 0;
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (acceptable(rule, match[0], text, match.index)) {
        // When a rule has a capture group (NAME=value, user:password@host), replace only the secret part.
        const [start, end] = match.indices?.[1] ?? [match.index, match.index + match[0].length];
        const value = text.slice(start, end);
        matches.push({ ruleId: rule.id, label: rule.label, placeholder: rule.placeholder, value, index: start, specificity: rule.regex.source.length, priority: rule.id === 'env_secret' ? 0 : 1 });
      }
      if (match[0].length === 0) regex.lastIndex++;
    }
  }
  matches.sort((a, b) => b.priority - a.priority || b.value.length - a.value.length || b.specificity - a.specificity || a.index - b.index);
  const result = [];
  for (const item of matches) {
    const overlaps = result.some((accepted) => item.index < accepted.index + accepted.value.length && accepted.index < item.index + item.value.length);
    if (!overlaps) result.push(item);
  }
  return result.sort((a, b) => a.index - b.index);
}

function redact(text, existingMap = new Map()) {
  const found = findSecrets(text);
  const numbers = new Map();
  const byValue = new Map();
  for (const [placeholder, value] of existingMap) {
    if (typeof value === 'string') byValue.set(value, placeholder);
  }
  for (const placeholder of existingMap.keys()) {
    const match = /^\[([A-Z0-9_]+)_(\d+)\]$/.exec(placeholder);
    if (!match) continue;
    const ruleId = match[1].toLowerCase();
    numbers.set(ruleId, Math.max(numbers.get(ruleId) || 0, Number(match[2])));
  }
  for (const item of found) {
    if (!byValue.has(item.value)) {
      if (!numbers.has(item.ruleId)) numbers.set(item.ruleId, 0);
      numbers.set(item.ruleId, numbers.get(item.ruleId) + 1);
      byValue.set(item.value, item.placeholder.replace('_1]', `_${numbers.get(item.ruleId)}]`));
      item.replacement = byValue.get(item.value);
      // Same value under another detection rule reuses the already assigned placeholder.
    } else item.replacement = byValue.get(item.value);
  }
  let result = text;
  for (let index = found.length - 1; index >= 0; index--) {
    const item = found[index];
    result = result.slice(0, item.index) + item.replacement + result.slice(item.index + item.value.length);
  }
  return {
    text: result,
    found: found.map(({ ruleId, label, replacement, value }) => ({ ruleId, label, placeholder: replacement, value }))
  };
}

globalThis.SpendplaneDetector = { findSecrets, redact };
