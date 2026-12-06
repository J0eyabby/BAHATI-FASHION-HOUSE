import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';

const publicDir = path.resolve('public');
const configuredUrl = process.env.PUBLIC_SITE_URL?.replace(/\/+$/, '');
const robotsPath = path.join(publicDir, 'robots.txt');
const urls = [
  '/', '/shop', '/about', '/gallery', '/reviews', '/contact',
  '/faq', '/delivery', '/returns', '/privacy', '/terms',
];
const robotsBase = 'User-agent: *\nDisallow: /admin\nDisallow: /account\nDisallow: /checkout\n';
fs.mkdirSync(publicDir, { recursive: true });

if (!configuredUrl) {
  fs.writeFileSync(robotsPath, robotsBase);
  if (fs.existsSync(path.join(publicDir, 'sitemap.xml'))) fs.rmSync(path.join(publicDir, 'sitemap.xml'));
  console.warn('PUBLIC_SITE_URL is not set; sitemap generation skipped.');
  process.exit(0);
}

let site;
try {
  site = new URL(configuredUrl);
  if (site.protocol !== 'https:') throw new Error('Production site URL must use HTTPS.');
} catch (error) {
  console.error(`Invalid PUBLIC_SITE_URL: ${error.message}`);
  process.exit(1);
}

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>${new URL(url, site).href}</loc></url>`).join('\n')}\n</urlset>\n`;
fs.writeFileSync(path.join(publicDir, 'sitemap.xml'), sitemap);
fs.writeFileSync(robotsPath, `${robotsBase}Sitemap: ${new URL('/sitemap.xml', site).href}\n`);
console.log(`Generated sitemap for ${site.origin}`);
