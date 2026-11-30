import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { siteRoot, origin, loadCatalog, decode, escapeHtml as escape } from './editorial/catalog.mjs';

export function buildSitemaps() {
  const { pages } = loadCatalog();
  const read = file => fs.existsSync(path.join(siteRoot,file)) ? fs.readFileSync(path.join(siteRoot,file),'utf8') : '';
  const previous = new Map();
  for (const file of ['sitemap.xml','sitemap-wallpapers.xml']) {
    for (const match of read(file).matchAll(/<url>\s*<loc>(.*?)<\/loc>([\s\S]*?)<\/url>/g)) {
      const lastmod = match[2].match(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/)?.[1];
      previous.set(decode(match[1]),lastmod);
    }
  }
  const seen = new Set();
  function entry(url,html,image) {
    const parsed = new URL(url);
    if (parsed.origin !== origin || parsed.search || parsed.hash || seen.has(url)) throw new Error(`Invalid or duplicate sitemap URL: ${url}`);
    if (/<meta\b[^>]*(?:noindex|http-equiv=["']refresh)/i.test(html)) throw new Error(`Nonindexable sitemap page: ${url}`);
    const canonical = decode(html.match(/<link\b[^>]*rel=["']canonical["'][^>]*href=["']([^"']+)/i)?.[1] || '');
    if(canonical !== url) throw new Error(`Canonical mismatch: ${url} -> ${canonical}`);
    seen.add(url);
    const date = previous.get(url);
    return `  <url><loc>${escape(url)}</loc>${date?`<lastmod>${date}</lastmod>`:''}${image?`<image:image><image:loc>${escape(new URL(image,url).href)}</image:loc></image:image>`:''}</url>`;
  }
  const artwork = new Set(pages.map(p=>p.canonical));
  const core = [...previous.keys()].filter(url=>!artwork.has(url)).sort().map(url=>{
    const pathname = new URL(url).pathname;
    const file = pathname.endsWith('/') ? pathname+'index.html' : pathname;
    const html = read(file.replace(/^\//,''));
    if(!html) throw new Error(`Missing sitemap page: ${url}`);
    return entry(url,html);
  });
  const wallpaper = pages.sort((a,b)=>a.canonical.localeCompare(b.canonical)).map(p=>entry(p.canonical,p.html,p.preview));
  const xml = (entries,images=false)=>`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${images?' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"':''}>\n${entries.join('\n')}\n</urlset>\n`;
  for(const [file,content] of [['sitemap.xml',xml(core)],['sitemap-wallpapers.xml',xml(wallpaper,true)]]) {
    if(read(file)!==content) fs.writeFileSync(path.join(siteRoot,file),content);
  }
  console.log(`Sitemaps: ${core.length} main pages; ${wallpaper.length} wallpaper pages with public preview images.`);
}
if(process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) buildSitemaps();
