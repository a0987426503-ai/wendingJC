import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const INDEX_PATH = path.join(DIST_DIR, 'index.html');
const OUT_PATH = path.join(ROOT_DIR, '离线预览-首页.html');

if (!fs.existsSync(INDEX_PATH)) {
  console.error('[错误] dist/index.html 不存在，请先运行 npm run build。');
  process.exit(1);
}

let html = fs.readFileSync(INDEX_PATH, 'utf8');

// Inline built Tailwind CSS files so double-clicking via file:// renders full styles
html = html.replace(
  /<link\s+rel="stylesheet"\s+href="(\/_astro\/[^"]+\.css)"\s*\/?>/gi,
  (_match, cssHref) => {
    const cssPath = path.join(DIST_DIR, cssHref.replace(/^\//, ''));
    if (!fs.existsSync(cssPath)) return _match;
    const cssContent = fs.readFileSync(cssPath, 'utf8');
    return `<style>\n${cssContent}\n</style>`;
  },
);

fs.writeFileSync(OUT_PATH, html, 'utf8');
const stats = fs.statSync(OUT_PATH);
console.log(`[PASS] 已生成单页离线预览文件: ${OUT_PATH} (${stats.size} 字节)`);
