import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const INDEX_URL = new URL('https://developer.civitai.com/llms.txt');
const OFFICIAL_HOST = 'developer.civitai.com';

function parseArgs(argv) {
  const args = new Map();
  for (let index = 0; index < argv.length; index += 2) {
    const key = argv[index];
    const value = argv[index + 1];
    if (!key?.startsWith('--') || value === undefined) throw new Error(`Invalid argument near ${key ?? '<end>'}.`);
    args.set(key, value);
  }
  return args;
}

function retryDelay(response, attempt) {
  const retryAfter = response.headers.get('retry-after');
  if (retryAfter) {
    const seconds = Number.parseInt(retryAfter, 10);
    if (Number.isFinite(seconds)) return Math.min(Math.max(seconds, 1), 30) * 1000;
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) return Math.min(Math.max(date - Date.now(), 1000), 30000);
  }
  return Math.min(2 ** attempt, 30) * 1000;
}

function sleep(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function fetchOfficialText(url, maxRetries, timeoutMs) {
  if (url.protocol !== 'https:' || url.hostname !== OFFICIAL_HOST) throw new Error(`Refusing non-official URL: ${url}`);

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetch(url, {
        headers: { accept: 'text/plain', 'user-agent': 'Codex-Civitai-Site-Docs-Refresh/0.2' },
        signal: controller.signal,
      });
    } catch (error) {
      if (error?.name === 'AbortError') throw new Error(`Documentation request timed out after ${timeoutMs / 1000} seconds: ${url}`);
      throw new Error(`Documentation request failed for ${url}: ${error?.message ?? error}`);
    } finally {
      clearTimeout(timer);
    }

    const finalUrl = new URL(response.url);
    if (finalUrl.protocol !== 'https:' || finalUrl.hostname !== OFFICIAL_HOST) {
      await response.body?.cancel();
      throw new Error(`Official documentation redirected outside ${OFFICIAL_HOST}: ${response.url}`);
    }

    const retryable = response.status === 429 || response.status >= 500;
    if (retryable && attempt < maxRetries) {
      const delay = retryDelay(response, attempt);
      await response.body?.cancel();
      process.stderr.write(`Documentation returned HTTP ${response.status}; retrying in ${delay / 1000} second(s).\n`);
      await sleep(delay);
      continue;
    }

    const text = await response.text();
    if (!response.ok) throw new Error(`Documentation returned HTTP ${response.status}: ${url}`);
    return { text: text.replace(/\r\n/g, '\n'), response, finalUrl };
  }

  throw new Error(`Documentation request exhausted its retry budget: ${url}`);
}

function safeTarget(root, url) {
  const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const target = path.resolve(root, relative);
  const prefix = `${path.resolve(root)}${path.sep}`;
  if (!target.startsWith(prefix)) throw new Error(`Unsafe documentation path: ${url.pathname}`);
  return { relative: relative.replaceAll('\\', '/'), target };
}

try {
  const args = parseArgs(process.argv.slice(2));
  const destinationArg = args.get('--destination');
  if (!destinationArg) throw new Error('Missing --destination.');
  const destination = path.resolve(destinationArg);
  const maxRetries = Number.parseInt(args.get('--max-retries') ?? '4', 10);
  const timeoutMs = Number.parseInt(args.get('--timeout-sec') ?? '30', 10) * 1000;

  fs.mkdirSync(destination, { recursive: true });
  const index = await fetchOfficialText(INDEX_URL, maxRetries, timeoutMs);
  fs.writeFileSync(path.join(destination, 'llms.txt'), index.text, 'utf8');

  const matches = index.text.match(/(?:https:\/\/developer\.civitai\.com)?\/site[^\s)\]>"']*\.md/g) ?? [];
  const urls = [...new Set(matches.map((value) => new URL(value.replace(/[.,]+$/, ''), INDEX_URL).href))].sort();
  if (urls.length === 0) throw new Error('No /site Markdown URLs were found in the official llms.txt.');

  const pages = [];
  for (const value of urls) {
    const url = new URL(value);
    const result = await fetchOfficialText(url, maxRetries, timeoutMs);
    const { relative, target } = safeTarget(destination, result.finalUrl);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, result.text, 'utf8');
    const bytes = fs.statSync(target).size;
    const sha256 = crypto.createHash('sha256').update(fs.readFileSync(target)).digest('hex').toUpperCase();
    pages.push({
      url: result.finalUrl.href,
      status: result.response.status,
      contentType: result.response.headers.get('content-type'),
      bytes,
      sha256,
      path: relative,
    });
  }

  const manifest = {
    fetchedAt: new Date().toISOString(),
    source: INDEX_URL.href,
    tlsTrust: 'Node --use-system-ca using the system certificate store',
    pageCount: pages.length,
    pages,
  };
  const manifestPath = path.join(destination, 'manifest.json');
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  process.stdout.write(`${JSON.stringify({ destination, pageCount: pages.length, manifest: manifestPath }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${error?.message ?? error}\n`);
  process.exitCode = 1;
}
