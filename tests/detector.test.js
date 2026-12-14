import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../src/rules.js';
import '../src/detector.js';

const { findSecrets, redact } = globalThis.SpendplaneDetector;
const fake = (prefix, size = 32, char = 'a') => prefix + char.repeat(size);
const uuid = '123e4567-e89b-12d3-a456-426614174000';

const positives = {
  openai_api_key: () => fake('sk-proj-'), anthropic_api_key: () => fake('sk-ant-api03-'), google_api_key: () => 'AIza' + 'A'.repeat(35),
  google_oauth_client_secret: () => fake('GOCSPX-'), aws_access_key_id: () => 'AKIA' + 'A'.repeat(16), aws_secret_access_key: () => 'AWS_SECRET_ACCESS_KEY=' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8S9t0',
  azure_sas_token: () => 'sv=2024-01-01&sig=' + 'A'.repeat(28), github_classic_token: () => fake('ghp_', 36), github_fine_grained_token: () => fake('github_pat_', 30), github_app_token: () => fake('ghs_', 36),
  gitlab_token: () => fake('glpat-', 24), bitbucket_token: () => fake('ATBB', 24), stripe_secret_key: () => fake('sk_live_', 28), stripe_restricted_key: () => fake('rk_live_', 28), stripe_webhook_secret: () => fake('whsec_', 28),
  slack_token: () => fake('xoxb-', 24), slack_webhook: () => 'https://hooks.slack.com/services/T' + 'A'.repeat(8) + '/B' + 'B'.repeat(8) + '/' + 'c'.repeat(30), discord_bot_token: () => 'M' + 'A'.repeat(25) + '.' + 'b'.repeat(6) + '.' + 'C'.repeat(27),
  discord_webhook: () => 'https://discord.com/api/webhooks/123456789012345678/' + 'a'.repeat(55), twilio_api_key: () => 'SK' + 'a'.repeat(32), sendgrid_api_key: () => 'SG.' + 'a'.repeat(22) + '.' + 'b'.repeat(22), mailgun_api_key: () => 'key-' + 'a'.repeat(32),
  mailchimp_api_key: () => 'a'.repeat(32) + '-us1', postmark_server_token: () => 'postmark token ' + uuid, huggingface_token: () => fake('hf_', 34), replicate_api_token: () => fake('r8_', 34), groq_api_key: () => fake('gsk_', 34),
  mistral_api_key: () => 'MISTRAL_API_KEY=' + 'a'.repeat(32), cohere_api_key: () => 'COHERE_API_KEY=' + 'b'.repeat(40), perplexity_api_key: () => fake('pplx-', 32), openrouter_api_key: () => 'sk-or-v1-' + 'a'.repeat(64),
  xai_api_key: () => fake('xai-', 44), deepseek_api_key: () => fake('sk-', 32, 'b'), together_api_key: () => 'TOGETHER_API_KEY=' + 'a'.repeat(44), fireworks_api_key: () => fake('fw_', 34), npm_token: () => fake('npm_', 34), pypi_token: () => fake('pypi-', 54), docker_pat: () => fake('dckr_pat_', 24),
  vercel_token: () => fake('vercel_', 24), netlify_token: () => fake('nfp_', 34), cloudflare_api_token: () => 'CLOUDFLARE_API_TOKEN=' + 'a'.repeat(40), digitalocean_token: () => 'dop_v1_' + 'a'.repeat(64), heroku_api_key: () => 'HEROKU_API_KEY=' + uuid,
  supabase_service_role: () => 'supabase service_role eyJ' + 'A'.repeat(14) + '.eyJ' + 'B'.repeat(14) + '.' + 'C'.repeat(14), firebase_server_key: () => 'AAAAaaaaaaa:' + 'b'.repeat(105), shopify_access_token: () => fake('shpat_', 32), square_access_token: () => fake('sq0atp-', 26), paypal_braintree_token: () => 'access_token$' + 'a'.repeat(24),
  notion_token: () => fake('ntn_', 44), linear_api_key: () => fake('lin_api_', 40), atlassian_token: () => fake('ATATT3', 40), figma_token: () => fake('figd_', 34), sentry_token: () => fake('sntrys_', 34), datadog_api_key: () => 'DATADOG_API_KEY=' + 'a'.repeat(32), newrelic_license_key: () => 'NEW_RELIC_LICENSE_KEY=' + 'a'.repeat(40),
  doppler_token: () => fake('dp.st.', 44), onepassword_service_account: () => fake('ops_', 36), vault_token: () => fake('hvs.', 28), terraform_cloud_token: () => fake('atlasv1.', 24), telegram_bot_token: () => '123456789:' + 'a'.repeat(35), jwt: () => 'eyJ' + 'A'.repeat(14) + '.eyJ' + 'B'.repeat(14) + '.' + 'C'.repeat(14),
  private_key: () => '-----BEGIN PRIVATE KEY-----\n' + 'a'.repeat(32) + '\n-----END PRIVATE KEY-----', database_url: () => 'postgres://user:' + fake('', 20) + '@db.local/name', env_secret: () => 'APP_SECRET=' + 'aB3dE5fG7hJ9kL2mN4pQ'
};

test('one runtime-built positive and negative fixture per rule', () => {
  const rules = globalThis.SpendplaneSecretRules;
  assert.equal(Object.keys(positives).length, rules.length);
  for (const rule of rules) {
    const sample = positives[rule.id]();
    assert.ok(findSecrets(sample).some((item) => item.ruleId === rule.id), `${rule.id} should match its fixture: ${sample}`);
    assert.equal(findSecrets('ordinary prose with an example value and nothing secret-like').some((item) => item.ruleId === rule.id), false, `${rule.id} should ignore prose`);
  }
});

test('reuses placeholders for duplicate values and numbers distinct values', () => {
  const secret = fake('sk-proj-');
  const next = fake('sk-proj-', 32, 'b');
  const result = redact(`${secret} ${secret} ${next}`);
  assert.match(result.text, /^\[OPENAI_API_KEY_1\] \[OPENAI_API_KEY_1\] \[OPENAI_API_KEY_2\]$/);
  assert.equal(result.found.length, 3);
});

test('continues placeholder numbering from values already in the same field', () => {
  const existingMap = new Map([['[OPENAI_API_KEY_1]', fake('sk-proj-')]]);
  const result = redact(fake('sk-proj-', 32, 'b'), existingMap);
  assert.equal(result.text, '[OPENAI_API_KEY_2]');
  assert.equal(result.found[0].value, fake('sk-proj-', 32, 'b'));
});

test('does not redact common false positives or examples', () => {
  const text = `UUID ${uuid} SHA ${'abcdef1234567890'.repeat(2)} data:image/png;base64,${'A'.repeat(80)} color #7c3aed integrity sha512-${'a'.repeat(64)} sk-... YOUR_API_KEY`;
  assert.deepEqual(findSecrets(text), []);
});

test('1 MB paste completes within 200 ms', () => {
  const text = 'ordinary sentence '.repeat(Math.ceil(1024 * 1024 / 18)).slice(0, 1024 * 1024);
  // Best of three runs, so a busy CI machine doesn't fail the build on one slow run.
  let best = Infinity;
  for (let run = 0; run < 3; run++) {
    const start = performance.now();
    assert.deepEqual(findSecrets(text), []);
    best = Math.min(best, performance.now() - start);
  }
  assert.ok(best < 200, `scan took ${best.toFixed(1)} ms`);
});

test('src contains no network API identifiers', () => {
  const source = fs.readdirSync(new URL('../src/', import.meta.url)).map((file) => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8')).join('\n');
  assert.doesNotMatch(source, /fetch|XMLHttpRequest|WebSocket|sendBeacon/i);
});

test('assignment and URL rules replace only the secret part', () => {
  const env = redact('OPENAI_KEY=' + ['k3Jf9Qz2', 'Lm8Vx1Rt', '7Bn4'].join(''));
  assert.match(env.text, /^OPENAI_KEY=\[ENV_SECRET_1\]$/);
  const db = redact('postgres://app:' + 'Pw9x'.repeat(4) + '@db.example.com/main');
  assert.equal(db.text, 'postgres://app:[DATABASE_PASSWORD_1]@db.example.com/main');
  const mistral = redact('MISTRAL_API_KEY=' + 'a'.repeat(32));
  assert.equal(mistral.text, 'MISTRAL_API_KEY=[MISTRAL_API_KEY_1]');
});

test('content scripts load together in one shared scope, as Chrome injects them', async () => {
  const vm = await import('node:vm');
  const listeners = {};
  const context = vm.createContext({
    location: { hostname: 'chatgpt.com' },
    chrome: { runtime: { getURL: (path) => path }, storage: { local: { get: (_k, cb) => cb({}), set: () => {} }, onChanged: { addListener: () => {} } } },
    document: { addEventListener: (type, fn) => { listeners[type] = fn; } },
    Element: class {}, setTimeout, console
  });
  context.globalThis = context;
  for (const file of ['rules.js', 'detector.js', 'content.js']) {
    vm.runInContext(fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), context, { filename: file });
  }
  assert.equal(typeof listeners.paste, 'function');
  assert.equal(typeof listeners.drop, 'function');
});

test('the per-editor value map is never passed to chrome.storage', () => {
  const source = fs.readFileSync(new URL('../src/content.js', import.meta.url), 'utf8');
  const storageCalls = source.match(/chrome\.storage[^\n]*/g)?.join('\n') || '';
  assert.doesNotMatch(storageCalls, /redactionsByEditor|valueMap/);
});

test('the same value pasted again into a field keeps its placeholder', () => {
  const key = 'sk-' + 'proj-' + 'Ab3dE5gH7jK9mN1pQ3sT5vX7zB9';
  const existing = new Map([['[OPENAI_API_KEY_1]', key]]);
  assert.equal(redact(`again ${key}`, existing).text, 'again [OPENAI_API_KEY_1]');
  const other = 'sk-' + 'proj-' + 'Zz9yX8wV7uT6sR5qP4oN3mL2kJ1';
  assert.equal(redact(other, existing).text, '[OPENAI_API_KEY_2]');
});
