// Assignment-style prefixes (NAME=value) capture only the value, so the variable name stays readable.
const token = (id, label, prefix, body = '[A-Za-z0-9_\\-]{20,}') => {
  const valueOnly = prefix.endsWith('=\\s*');
  const hint = /^([A-Za-z0-9_-]{3,})/.exec(prefix)?.[1];
  return {
    id, label, placeholder: `[${id.toUpperCase()}_1]`,
    ...(hint ? { hint } : {}),
    regex: new RegExp(`\\b${prefix}${valueOnly ? `(${body})` : body}\\b`, 'g')
  };
};

const rules = [
  token('openai_api_key', 'OpenAI API key', 'sk-(?!ant-|or-v1-|live_|test_|[a-f0-9]{32}\\b)(?:proj-|admin-)?'),
  token('anthropic_api_key', 'Anthropic API key', 'sk-ant-(?:api03-|admin01-)?'),
  token('google_api_key', 'Google API key', 'AIza', '[A-Za-z0-9_\\-]{35}'),
  { id: 'google_oauth_client_secret', label: 'Google OAuth client secret', placeholder: '[GOOGLE_OAUTH_CLIENT_SECRET_1]', regex: /\bGOCSPX-[A-Za-z0-9_-]{20,}\b/g },
  { id: 'aws_access_key_id', label: 'AWS access key ID', placeholder: '[AWS_ACCESS_KEY_ID_1]', regex: /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g },
  { id: 'aws_secret_access_key', label: 'AWS secret access key', placeholder: '[AWS_SECRET_ACCESS_KEY_1]', keywords: ['aws', 'amazon'], regex: /\b(?:aws_secret_access_key|secretAccessKey)\s*[:=]\s*["']?([A-Za-z0-9/+]{40})["']?/gi },
  { id: 'azure_sas_token', label: 'Azure SAS token', placeholder: '[AZURE_SAS_TOKEN_1]', keywords: ['sv='], regex: /\bsig=[A-Za-z0-9%+/=_-]{20,}/gi },
  token('github_classic_token', 'GitHub token', 'gh[pousr]_', '[A-Za-z0-9]{30,}'),
  token('github_fine_grained_token', 'GitHub fine-grained token', 'github_pat_', '[A-Za-z0-9_]{20,}'),
  token('github_app_token', 'GitHub app token', '(?:ghs_|ghr_)', '[A-Za-z0-9]{30,}'),
  token('gitlab_token', 'GitLab token', 'gl(?:pat|sap|ptt|rt|cbt|agent)-', '[A-Za-z0-9_-]{20,}'),
  token('bitbucket_token', 'Bitbucket token', 'ATBB', '[A-Za-z0-9]{20,}'),
  token('stripe_secret_key', 'Stripe secret key', 'sk_(?:live|test)_', '[A-Za-z0-9]{20,}'),
  token('stripe_restricted_key', 'Stripe restricted key', 'rk_(?:live|test)_', '[A-Za-z0-9]{20,}'),
  token('stripe_webhook_secret', 'Stripe webhook secret', 'whsec_', '[A-Za-z0-9]{20,}'),
  token('slack_token', 'Slack token', 'xox[baprs]-', '[A-Za-z0-9-]{10,}'),
  { id: 'slack_webhook', label: 'Slack webhook URL', placeholder: '[SLACK_WEBHOOK_1]', regex: /\bhttps:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]{8,}\/B[A-Z0-9]{8,}\/[A-Za-z0-9]{20,}\b/g },
  { id: 'discord_bot_token', label: 'Discord bot token', placeholder: '[DISCORD_BOT_TOKEN_1]', regex: /\b[MNO][A-Za-z\d_-]{23,27}\.[A-Za-z\d_-]{6,7}\.[A-Za-z\d_-]{27,40}\b/g },
  { id: 'discord_webhook', label: 'Discord webhook URL', placeholder: '[DISCORD_WEBHOOK_1]', regex: /\bhttps:\/\/(?:canary\.|ptb\.)?discord(?:app)?\.com\/api\/webhooks\/\d{17,20}\/[A-Za-z0-9_-]{50,}\b/g },
  token('twilio_api_key', 'Twilio API key', 'SK', '[a-f0-9]{32}'),
  token('sendgrid_api_key', 'SendGrid API key', 'SG\.', '[A-Za-z0-9_-]{20,}\\.[A-Za-z0-9_-]{20,}'),
  token('mailgun_api_key', 'Mailgun API key', 'key-', '[A-Za-z0-9]{32}'),
  token('mailchimp_api_key', 'Mailchimp API key', '[a-f0-9]{32}-us\\d{1,2}', ''),
  { ...token('postmark_server_token', 'Postmark server token', '', '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}'), keywords: ['postmark'] },
  token('huggingface_token', 'Hugging Face token', 'hf_', '[A-Za-z0-9]{30,}'),
  token('replicate_api_token', 'Replicate API token', 'r8_', '[A-Za-z0-9]{30,}'),
  token('groq_api_key', 'Groq API key', 'gsk_', '[A-Za-z0-9]{30,}'),
  token('mistral_api_key', 'Mistral API key', 'MISTRAL_API_KEY\\s*=\\s*', '[A-Za-z0-9]{32}'),
  token('cohere_api_key', 'Cohere API key', 'COHERE_API_KEY\\s*=\\s*', '[A-Za-z0-9]{40}'),
  token('perplexity_api_key', 'Perplexity API key', 'pplx-', '[A-Za-z0-9]{30,}'),
  token('openrouter_api_key', 'OpenRouter API key', 'sk-or-v1-', '[a-f0-9]{64}'),
  token('xai_api_key', 'xAI API key', 'xai-', '[A-Za-z0-9]{40,}'),
  token('deepseek_api_key', 'DeepSeek API key', 'sk-', '[a-f0-9]{32}'),
  token('together_api_key', 'Together API key', 'TOGETHER_API_KEY\\s*=\\s*', '[A-Za-z0-9]{40,}'),
  token('fireworks_api_key', 'Fireworks API key', 'fw_', '[A-Za-z0-9]{30,}'),
  token('npm_token', 'npm access token', 'npm_', '[A-Za-z0-9]{30,}'),
  token('pypi_token', 'PyPI token', 'pypi-', '[A-Za-z0-9_-]{50,}'),
  token('docker_pat', 'Docker Hub personal access token', 'dckr_pat_', '[A-Za-z0-9_-]{20,}'),
  token('vercel_token', 'Vercel token', 'vercel_', '[A-Za-z0-9]{20,}'),
  token('netlify_token', 'Netlify token', 'nfp_', '[A-Za-z0-9_-]{30,}'),
  token('cloudflare_api_token', 'Cloudflare API token', 'CLOUDFLARE_API_TOKEN\\s*=\\s*', '[A-Za-z0-9_-]{40}'),
  token('digitalocean_token', 'DigitalOcean token', 'dop_v1_', '[a-f0-9]{64}'),
  token('heroku_api_key', 'Heroku API key', 'HEROKU_API_KEY\\s*=\\s*', '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}'),
  { id: 'supabase_service_role', label: 'Supabase service role JWT', placeholder: '[SUPABASE_SERVICE_ROLE_1]', regex: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, keywords: ['supabase', 'service_role'] },
  token('firebase_server_key', 'Firebase/FCM server key', 'AAAA[A-Za-z0-9_-]{7}:', '[A-Za-z0-9_-]{100,}'),
  token('shopify_access_token', 'Shopify access token', 'shpat_', '[A-Fa-f0-9]{32}'),
  token('square_access_token', 'Square access token', 'sq0(?:atp|csp)-', '[A-Za-z0-9_-]{22,}'),
  token('paypal_braintree_token', 'PayPal/Braintree token', 'access_token\\$', '[A-Za-z0-9_-]{20,}'),
  token('notion_token', 'Notion integration token', 'ntn_', '[A-Za-z0-9]{40,}'),
  token('linear_api_key', 'Linear API key', 'lin_api_', '[A-Za-z0-9]{40}'),
  token('atlassian_token', 'Atlassian API token', 'ATATT3', '[A-Za-z0-9_-]{30,}'),
  token('figma_token', 'Figma personal access token', 'figd_', '[A-Za-z0-9_-]{30,}'),
  token('sentry_token', 'Sentry auth token', 'sntrys_', '[A-Za-z0-9_]{30,}'),
  token('datadog_api_key', 'Datadog API key', 'DATADOG_API_KEY\\s*=\\s*', '[a-f0-9]{32}'),
  token('newrelic_license_key', 'New Relic license key', 'NEW_RELIC_LICENSE_KEY\\s*=\\s*', '[A-Fa-f0-9]{40}'),
  token('doppler_token', 'Doppler token', 'dp\.st\.', '[A-Za-z0-9_-]{40,}'),
  token('onepassword_service_account', '1Password service account token', 'ops_'),
  token('vault_token', 'HashiCorp Vault token', 'hvs\.', '[A-Za-z0-9]{24,}'),
  token('terraform_cloud_token', 'Terraform Cloud token', '(?:atlasv1|tfe)\\.[A-Za-z0-9-]{20,}', ''),
  { id: 'telegram_bot_token', label: 'Telegram bot token', placeholder: '[TELEGRAM_BOT_TOKEN_1]', regex: /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/g },
  { id: 'jwt', label: 'JSON Web Token', placeholder: '[JWT_1]', regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { id: 'private_key', label: 'Private key block', placeholder: '[PRIVATE_KEY_1]', regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]{24,}?-----END (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
  { id: 'database_url', label: 'Database URL password', placeholder: '[DATABASE_PASSWORD_1]', regex: /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqp):\/\/[^\s:/@]+:([^\s/@]{8,})@[^\s]+/gi },
  { id: 'env_secret', label: 'Environment secret', placeholder: '[ENV_SECRET_1]', regex: /\b[A-Z0-9_]*(?:KEY|SECRET|TOKEN|PASSWORD)\s*=\s*["']?([A-Za-z0-9_+/=-]{16,})["']?/g }
];

// Cheap pre-check: skip a rule unless its required marker appears in the text.
const hints = { mailchimp_api_key: '-us', env_secret: '=', huggingface_token: 'hf_', database_url: '://', discord_webhook: 'discord', slack_webhook: 'hooks.slack', private_key: 'PRIVATE KEY', telegram_bot_token: ':', slack_token: 'xox', twilio_api_key: 'SK' };
for (const rule of rules) if (hints[rule.id]) rule.hint = hints[rule.id];

// Match the complete credential for password-bearing URLs and AWS assignments.
for (const rule of rules) rule.regex.lastIndex = 0;
globalThis.SpendplaneSecretRules = rules;
