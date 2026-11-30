import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { siteRoot, origin, decode } from './editorial/catalog.mjs';
import { buildSitemaps } from './build-sitemaps.mjs';

const read=file=>fs.readFileSync(path.join(siteRoot,file),'utf8');
const files=['sitemap.xml','sitemap-wallpapers.xml'];
const before=files.map(read);
buildSitemaps();
assert.deepEqual(files.map(read),before,'Sitemap generation must be repeatable');
const urls=before.map(xml=>[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>decode(m[1])));
assert.equal(new Set(urls.flat()).size,urls.flat().length,'Sitemaps overlap or contain duplicates');
const context={window:{}};vm.runInNewContext(read('wallpaper-pages.js'),context);
assert.deepEqual(new Set(urls[1]),new Set(Object.values(context.window.PMW_WALLPAPER_PAGES).map(file=>origin+'/'+file)),'Wallpaper map coverage');
assert(!urls[0].some(url=>urls[1].includes(url)));
assert.equal((before[1].match(/<image:loc>/g)||[]).length,urls[1].length);
for(const xml of before)assert(Buffer.byteLength(xml)<50*1024*1024);
for(const match of before[1].matchAll(/<image:loc>(.*?)<\/image:loc>/g)) {
  const image=new URL(decode(match[1]));assert.equal(image.protocol,'https:');
  if(image.origin===origin)assert(fs.existsSync(path.join(siteRoot,decodeURIComponent(image.pathname))),`Missing image: ${image}`);
}
for(const file of files)assert(read('robots.txt').includes(`Sitemap: ${origin}/${file}`));
assert(!read('js/platform-footer.js').includes('sitemap.xml'),'Visible sitemap footer link returned');
console.log(`Verified ${urls[0].length} main URLs and ${urls[1].length} wallpaper URLs, images, robots directives, and repeatable generation.`);
