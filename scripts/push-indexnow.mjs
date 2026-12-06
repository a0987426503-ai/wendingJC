import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');

function parseCliArgs(argv) {
  const args = {};
  for (const raw of argv) {
    if (!raw.startsWith('--')) continue;
    const eqIdx = raw.indexOf('=');
    if (eqIdx !== -1) {
      args[raw.slice(2, eqIdx)] = raw.slice(eqIdx + 1);
    } else {
      args[raw.slice(2)] = 'true';
    }
  }
  return args;
}

function readSiteConfig() {
  return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'src/data/site.json'), 'utf8'));
}

function detectPublicKeyFile() {
  if (!fs.existsSync(PUBLIC_DIR)) return '';
  const files = fs.readdirSync(PUBLIC_DIR);
  const match = files.find((name) => /^[0-9a-f]{32}\.txt$/i.test(name));
  if (!match) return '';
  return fs.readFileSync(path.join(PUBLIC_DIR, match), 'utf8').trim();
}

function extractUrlsFromSitemaps(targetBaseUrl) {
  const siteConfig = readSiteConfig();
  const sourceBaseUrl = siteConfig.base_url.replace(/\/$/, '');
  const normalizedTargetBase = targetBaseUrl.replace(/\/$/, '');

  const candidateFiles = [
    'sitemap.xml',
    'sitemap-main.xml',
    'sitemap-reviews.xml',
    'sitemap-compare.xml',
    'sitemap-topics.xml',
    'sitemap-guides.xml',
  ].filter((name) => fs.existsSync(path.join(DIST_DIR, name)));

  if (candidateFiles.length === 0) {
    throw new Error(`Missing sitemap XML files under ${DIST_DIR}. Please run "npm run build" first.`);
  }

  const urls = new Set();
  for (const sm of candidateFiles) {
    const xml = fs.readFileSync(path.join(DIST_DIR, sm), 'utf8');
    const locs = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1].trim());
    for (const loc of locs) {
      if (loc.endsWith('.xml')) continue;
      const adapted = loc.startsWith(sourceBaseUrl)
        ? `${normalizedTargetBase}${loc.slice(sourceBaseUrl.length)}`
        : loc;
      urls.add(adapted);
    }
  }

  return [...urls];
}

async function main() {
  const cli = parseCliArgs(process.argv.slice(2));
  const siteConfig = readSiteConfig();

  const key = cli.key ?? process.env.INDEXNOW_KEY ?? detectPublicKeyFile();
  const rawDomain =
    cli.host ??
    cli.domain ??
    process.env.INDEXNOW_HOST ??
    process.env.SITE_DOMAIN ??
    siteConfig.domain;
  const targetBaseUrl =
    cli['base-url'] ??
    process.env.SITE_URL ??
    (rawDomain.startsWith('http') ? rawDomain : `https://${rawDomain}`);
  const host = new URL(targetBaseUrl).host;
  const endpoint =
    cli.endpoint ?? process.env.INDEXNOW_ENDPOINT ?? 'https://api.indexnow.org/indexnow';
  const dryRun = cli['dry-run'] === 'true';

  if (!key) {
    console.error(
      '[IndexNow] 未找到可用的 IndexNow Key。请设置环境变量 INDEXNOW_KEY 或在 public/ 下放置 32 位十六进制 <key>.txt。',
    );
    process.exit(1);
  }

  if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
    console.error('[IndexNow] INDEXNOW_KEY 格式不合法（仅允许 8~128 位字母、数字或连字符）。');
    process.exit(1);
  }

  const urls = extractUrlsFromSitemaps(targetBaseUrl);
  console.log(`[IndexNow] 目标域名: ${host} | 使用密钥: ${key} | 提取可索引 URL: ${urls.length} 条`);

  if (!fs.existsSync(PUBLIC_DIR)) {
    fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  }
  const publicKeyFile = path.join(PUBLIC_DIR, `${key}.txt`);
  if (!fs.existsSync(publicKeyFile) || fs.readFileSync(publicKeyFile, 'utf8').trim() !== key) {
    fs.writeFileSync(publicKeyFile, key, 'utf8');
    console.log(`[IndexNow] 已更新验证文件: public/${key}.txt`);
  }

  if (fs.existsSync(DIST_DIR)) {
    const distKeyFile = path.join(DIST_DIR, `${key}.txt`);
    if (!fs.existsSync(distKeyFile) || fs.readFileSync(distKeyFile, 'utf8').trim() !== key) {
      fs.writeFileSync(distKeyFile, key, 'utf8');
      console.log(`[IndexNow] 已同步验证文件: dist/${key}.txt`);
    }
  }

  const keyLocation = `${targetBaseUrl.replace(/\/$/, '')}/${key}.txt`;
  const BATCH_SIZE = 10_000;

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const chunk = urls.slice(i, i + BATCH_SIZE);
    const payload = {
      host,
      key,
      keyLocation,
      urlList: chunk,
    };

    if (dryRun) {
      console.log(`[IndexNow DRY-RUN] 跳过网络提交，拟发送至 ${endpoint}:`);
      console.log(
        JSON.stringify(
          {
            host: payload.host,
            key: payload.key,
            keyLocation: payload.keyLocation,
            urlListPreview: chunk.slice(0, 5),
            total: chunk.length,
          },
          null,
          2,
        ),
      );
      continue;
    }

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload),
    });

    const bodyText = await res.text();
    if (!res.ok) {
      console.error(`[IndexNow ERROR] HTTP ${res.status} ${res.statusText}: ${bodyText}`);
      process.exit(1);
    }

    console.log(
      `[IndexNow SUCCESS] 批次 ${Math.floor(i / BATCH_SIZE) + 1} 提交成功 (${chunk.length} 条) -> HTTP ${res.status}`,
    );
  }
}

main().catch((err) => {
  console.error(`[IndexNow FATAL] ${err.message}`);
  process.exit(1);
});
