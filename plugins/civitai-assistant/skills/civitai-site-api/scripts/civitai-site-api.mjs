import fs from 'node:fs';

const BASE_URL = new URL('https://civitai.com/api/v1/');

function parseArgs(argv) {
  const args = new Map();
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith('--') || value === undefined) {
      throw new Error('Expected --request-file <path>.');
    }
    args.set(key, value);
  }
  return args;
}

function buildUrl(request) {
  const input = String(request.path ?? '');
  if (!input) throw new Error('A Site API path is required.');

  const url = /^https?:\/\//i.test(input)
    ? new URL(input)
    : new URL(input.replace(/^\/+/, ''), BASE_URL);

  const validPath = url.pathname === '/api/v1' || url.pathname.startsWith('/api/v1/');
  if (url.protocol !== 'https:' || url.host !== 'civitai.com' || url.username || url.password || !validPath) {
    throw new Error('Absolute URLs must use https://civitai.com/api/v1/.');
  }

  const query = request.query ?? {};
  for (const key of Object.keys(query).sort()) {
    const rawValues = Array.isArray(query[key]) ? query[key] : [query[key]];
    for (const value of rawValues) {
      if (value === null || value === undefined) continue;
      url.searchParams.append(key, value instanceof Date ? value.toISOString() : String(value));
    }
  }

  const method = String(request.method ?? 'GET').toUpperCase();
  const normalizedPath = url.pathname.replace(/\/+$/, '');
  if (method === 'GET' && normalizedPath === '/api/v1/models' && !url.searchParams.has('nsfw')) {
    url.searchParams.set('nsfw', 'true');
  }
  return url;
}

const HASH_READS = new Set(['/api/v1/model-versions/by-hash', '/api/v1/model-versions/by-hash/ids']);
const MAX_WAIT_MS = 30_000;

function retryDelay(response, attempt) {
  const raw = response.headers.get('retry-after');
  if (raw === null) return Math.min(2 ** attempt * 1000, MAX_WAIT_MS);
  const value = raw.trim();
  let delay;
  if (/^\d+$/.test(value)) {
    delay = Number(value) * 1000;
  } else {
    // Reject partial parses (e.g. "1.5" or "120 seconds") and impossible calendar dates.
    const date = Date.parse(value);
    if (!Number.isFinite(date) || new Date(date).toUTCString() !== value) {
      throw new Error('Retry deferred: invalid Retry-After. Verify the server delay before retrying.');
    }
    const server = Date.parse(response.headers.get('date'));
    delay = date - (Number.isFinite(server) ? Math.min(Date.now(), server) : Date.now());
  }
  if (delay > MAX_WAIT_MS) {
    const wait = Number.isSafeInteger(delay) && delay <= 8e15
      ? 'retry no earlier than ' + new Date(Date.now() + delay).toISOString()
      : 'delay exceeds the supported range';
    throw new Error('Retry deferred: ' + wait + '. The automatic wait limit is 30 seconds.');
  }
  return Math.max(1000, delay);
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function requestJson(request) {
  const url = buildUrl(request);
  const method = String(request.method ?? 'GET').toUpperCase();
  if (!['GET', 'POST'].includes(method)) throw new Error(`Unsupported method: ${method}`);

  const headers = {
    accept: 'application/json',
    'user-agent': 'Codex-Civitai-Site-API-Skill/0.2',
  };

  if (request.useToken) {
    const token = process.env.CIVITAI_TOKEN || process.env.CIVITAI_API_KEY;
    if (!token?.trim()) {
      throw new Error('UseToken was requested, but CIVITAI_TOKEN and CIVITAI_API_KEY are empty in the current process.');
    }
    headers.authorization = `Bearer ${token}`;
  }

  let body;
  if (request.hasBody) {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(request.body);
  }

  const maxRetries = Number(request.maxRetries ?? 4);
  const timeoutMs = Number(request.timeoutSec ?? 30) * 1000;

  if (!Number.isInteger(maxRetries) || maxRetries < 0 || maxRetries > 8 ||
      !Number.isInteger(timeoutMs) || timeoutMs < 1000 || timeoutMs > 300000) {
    throw new Error('Invalid retry or timeout budget.');
  }

  const route = url.pathname.replace(/\/+$/, '');
  const safe = method === 'GET' || (method === 'POST' && HASH_READS.has(route));
  const toggle = method === 'POST' && route === '/api/v1/vault/toggle-version';
  const budget = safe ? maxRetries : 0;
  const uncertain = (reason) => new Error('Write outcome unknown (' + reason +
    '). Do not repeat the request. Verify the resulting state with an authorized read first.');

  for (let attempt = 0; attempt <= budget; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    let text;
    let retry;
    try {
      // Do not let a redirect replay a POST outside this operation's retry policy.
      response = await fetch(url, { method, headers, body, signal: controller.signal, redirect: 'error' });
      retry = response.status === 429 || (response.status >= 500 && response.status <= 599);
      if (retry && attempt < budget) await response.body?.cancel();
      else text = await response.text();
    } catch (error) {
      const timedOut = error?.name === 'AbortError';
      if (!safe) throw uncertain(timedOut ? 'timeout' : 'transport failure');
      if (timedOut) throw new Error('Civitai request timed out after ' + timeoutMs / 1000 + ' seconds.');
      throw new Error('Civitai request failed: ' + (error?.message ?? error));
    } finally {
      clearTimeout(timer);
    }
    if (retry && attempt < budget) {
      const delay = retryDelay(response, attempt);
      process.stderr.write('Civitai returned HTTP ' + response.status + ', retrying in ' + delay / 1000 + 's.\n');
      await sleep(delay);
      continue;
    }
    if (!response.ok) {
      if (!safe && (retry || response.status === 408 || response.status < 400)) {
        throw uncertain('HTTP ' + response.status);
      }
      const detail = text.replace(/\s+/g, ' ').slice(0, 500);
      throw new Error('Civitai returned HTTP ' + response.status + (detail ? ': ' + detail : '.'));
    }
    if (!text.trim()) {
      if (!safe) throw uncertain('empty response');
      return null;
    }
    let result;
    try {
      result = JSON.parse(text);
    } catch (error) {
      if (!safe) throw uncertain('invalid JSON');
      throw new Error('Civitai returned invalid JSON: ' + error.message);
    }
    if (toggle && (result?.success !== true ||
        ('vaultId' in result && !(Number.isSafeInteger(result.vaultId) && result.vaultId > 0)))) {
      throw uncertain('unrecognized Vault response');
    }
    return result;
  }

  throw new Error('Civitai request exhausted its retry budget.');
}

try {
  const args = parseArgs(process.argv.slice(2));
  const requestFile = args.get('--request-file');
  if (!requestFile) throw new Error('Missing --request-file.');
  const request = JSON.parse(fs.readFileSync(requestFile, 'utf8'));
  const result = await requestJson(request);
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${error?.message ?? error}\n`);
  process.exitCode = 1;
}
